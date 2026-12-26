// Sobe o servidor com unidades, estado e perfis próprios, e um "navegador" de mentira. Não toca nos apps do dono.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after, before } from 'node:test';
import WebSocket from 'ws';
import { ehApp, endereco } from '../apps.mjs';

const raiz = path.resolve(import.meta.dirname, '..'), PORTA = 8794, U = `http://127.0.0.1:${PORTA}`, PRE = `mosaico-auto-app-${process.pid}`;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mosaico-')), e = path.join(tmp, 'e');
let srv, cookie;
const ate = async (f, ms = 10000) => { for (const t = Date.now(); Date.now() - t < ms;) { const r = await f(); if (r) return r; await new Promise((x) => setTimeout(x, 100)); } throw new Error('passou do tempo'); };
const pede = (rota, corpo, cab = {}) => fetch(U + rota, { method: corpo ? 'POST' : 'GET', headers: { ...(corpo ? { Origin: U } : {}), ...(cookie ? { Cookie: cookie } : {}), ...cab }, body: corpo && JSON.stringify(corpo) });
const abrir = (corpo = {}) => pede('/api/app', corpo).then(async (r) => ({ status: r.status, j: await r.json() }));
const apps = () => pede('/api/estado').then((r) => r.json()).then((j) => j.apps.map((a) => a.id));
const subir = async () => {
  srv = spawn('node', ['servidor.mjs'], { cwd: raiz, stdio: 'inherit', env: { ...process.env, MOSAICO_PORTA: PORTA, MOSAICO_REDE: 'local', MOSAICO_ENDERECOS: '', MOSAICO_ABAS: '0', MOSAICO_TMUX: PRE, MOSAICO_ESTADO: e, MOSAICO_PROJETOS: tmp, MOSAICO_APPS: PRE, MOSAICO_PERFIS: path.join(tmp, 'perfis'), MOSAICO_NAVEGADOR: path.join(tmp, 'nav') } });
  await ate(() => pede('/').then((r) => r.ok, () => false));
};
const socket = (id, cab = { Cookie: cookie }, origin = U) => new Promise((ok, no) => { const w = new WebSocket(`ws://127.0.0.1:${PORTA}/ws/app?id=${id}`, { origin, headers: cab }); w.on('message', (d) => { ok(d.toString()); w.close(); }).on('close', (c) => no(new Error('fechou ' + c))).on('error', no); });
before(async () => {
  fs.writeFileSync(path.join(tmp, 'nav'), `#!/bin/bash\nprintf '%s\\n' "$@" > '${tmp}/args'\nexec -a "$0 $1" sleep 300\n`, { mode: 0o755 });
  await subir();
  cookie = (await pede('/entrar', { codigo: fs.readFileSync(path.join(e, 'codigo'), 'utf8') })).headers.get('set-cookie').split(';')[0];
});
after(() => { srv.kill(); try { execFileSync('systemctl', ['--user', 'stop', `${PRE}-*.service`]); } catch { /* nenhum aberto */ } fs.rmSync(tmp, { recursive: true, force: true }); });

test('endereço: só http e https, com o começo posto sozinho', () => {
  assert.equal(endereco(' inema.club '), 'https://inema.club/'); assert.equal(endereco('localhost:8796'), 'http://localhost:8796/'); assert.equal(endereco(''), ''); assert.equal(endereco(undefined), '');
  for (const ruim of ['file:///etc/passwd', 'javascript://x', 'chrome://settings', 'a b', 7, null, 'x'.repeat(2001)]) assert.equal(endereco(ruim), null, String(ruim));
  assert.ok(ehApp('a:1') && ehApp('a:20')); for (const ruim of ['a:0', 'a:21', 'a:../1', 't:1', '', null]) assert.ok(!ehApp(ruim));
});
test('sem login nada de app; módulo do noVNC só da pasta dele', async () => {
  const c = cookie; cookie = null;
  try { assert.equal((await abrir()).status, 401); assert.equal((await pede('/api/app-foto?id=a:1')).status, 401); await assert.rejects(socket('a:1', {})); } finally { cookie = c; }
  assert.equal((await pede('/v/novnc/core/rfb.js')).status, 200); assert.equal((await pede('/v/novnc/core/nao.js')).status, 404); assert.equal((await pede('/v/novnc/package.json')).status, 404); assert.equal((await pede('/v/novnc/core/%2e%2e/%2e%2e/x.js')).status, 404);
});
test('máximo: vem 5, muda, recusa inválido e segura os pedidos juntos', async () => {
  const max = (v) => pede('/api/preferencias', { maximoApps: v }).then((r) => r.status);
  assert.equal((await (await pede('/api/estado')).json()).prefs.maximoApps, 5);
  for (const v of [0, 21, 2.5, '3', null]) assert.equal(await max(v), 409, String(v));
  assert.equal(await max(2), 200);
  const r = await Promise.all([abrir({ endereco: 'inema.club' }), abrir(), abrir()]);
  assert.deepEqual(r.map((x) => x.status), [200, 200, 409]); assert.match(r[2].j.erro, /máximo de apps abertos é 2/); assert.deepEqual(await apps(), ['a:1', 'a:2']);
  assert.equal((await abrir({ endereco: 'file:///etc/passwd' })).status, 409);
});
test('a tela chega pelo Mosaico, sem porta de rede, e o app sobrevive ao servidor', async () => {
  assert.match(await socket('a:1'), /^RFB 003/); await assert.rejects(socket('a:9')); await assert.rejects(socket('a:1', { Cookie: cookie }, 'http://mal.com'));
  assert.equal(fs.statSync(path.join(e, 'apps/1')).mode & 0o777, 0o700);
  const f = await pede('/api/app-foto?id=a:1'); assert.equal(f.headers.get('content-type'), 'image/jpeg'); assert.ok((await f.arrayBuffer()).byteLength > 500);
  srv.kill(); await new Promise((x) => srv.once('exit', x)); await subir();
  assert.deepEqual(await apps(), ['a:1', 'a:2']); assert.match(await socket('a:1'), /^RFB 003/);
});
test('copiar e colar: texto com acento e emoji vai e volta; app fechado é recusado', async () => {
  const texto = 'maçã — “aspas” 🙂\n' + 'é'.repeat(100000);
  assert.equal((await pede('/api/app-colar', { id: 'a:1', texto })).status, 200); assert.equal((await (await pede('/api/app-copiado', { id: 'a:1' })).json()).texto, texto);
  for (const c of [{ id: 'a:9', texto: 'x' }, { id: '../1', texto: 'x' }, { id: 'a:1', texto: 7 }]) assert.equal((await pede('/api/app-colar', c)).status, 409);
});
test('fechar acaba com tudo e devolve a vaga', async () => {
  const tela = fs.readFileSync(path.join(e, 'apps/1/tela'), 'utf8').trim();
  assert.equal((await pede('/api/app-encerrar', { id: 'a:1' })).status, 200); assert.deepEqual(await apps(), ['a:2']);
  assert.throws(() => execFileSync('pgrep', ['-f', `x11vnc -display ${tela} `])); assert.throws(() => execFileSync('pgrep', ['-f', path.join(tmp, 'perfis/navegador-1')]));
  assert.equal((await pede('/api/app-encerrar', { id: '../x' })).status, 409);
  assert.equal((await abrir()).j.id, 'a:1');
});
