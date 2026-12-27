// Ver depois: a regra pura e o caminho inteiro, com casa, tmux e sessão de mentira.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { criarDepois, criarOk } from '../depois.mjs';

const raiz = path.resolve(import.meta.dirname, '..'), PORTA = 18795, U = `http://127.0.0.1:${PORTA}`, SOQ = `mosaico-depois-${process.pid}`;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mosaico-depois-')), casa = path.join(tmp, 'casa'), pasta = path.join(tmp, 'p/projeto-a');
const tmux = (...a) => execFileSync('tmux', ['-L', SOQ, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const ate = async (f, ms = 8000) => { for (const t = Date.now(); Date.now() - t < ms;) { const r = await f(); if (r) return r; await new Promise((x) => setTimeout(x, 100)); } throw new Error('passou do tempo'); };
let srv; after(() => { srv?.kill(); try { tmux('kill-server'); } catch { /* já fechou */ } fs.rmSync(tmp, { recursive: true, force: true }); });

test('a separação vale para aquela pergunta e acaba quando a conversa anda', () => {
  const d = path.join(tmp, 'u'); fs.mkdirSync(d); const p = criarDepois(d), k = (c) => c.id;
  const ver = (estado, desde, pergunta, q = p) => { const c = { id: 'a', estado, desde, pergunta }; q.aplicar([c], k); return c.estado; };
  assert.equal(ver('esperando', 1, 'x?'), 'esperando'); p.separar('a', { desde: 1, pergunta: 'x?' });
  assert.equal(ver('esperando', 1, 'x?'), 'depois'); assert.equal(ver('esperando', 1, 'x? · y?'), 'depois');   // a tela rolou: mesma parada
  assert.equal(ver('parado', 1, null), 'parado'); assert.equal(ver('esperando', 1, 'x?', criarDepois(d)), 'depois');   // sobrevive ao reinício
  assert.equal(ver('esperando', 2, 'x?'), 'depois');                       // conversa reaberta, mesma pergunta
  assert.equal(ver('trabalhando', 3, null), 'trabalhando'); assert.equal(ver('esperando', 4, 'x?'), 'esperando');
  p.separar('a', { desde: 4, pergunta: 'x?' }); assert.equal(ver('esperando', 9, 'outra?'), 'esperando');            // andou sem ninguém olhando
  p.separar('a', { desde: 9, pergunta: null }); assert.equal(ver('esperando', 9, null), 'depois'); assert.equal(ver('esperando', 10, null), 'esperando');   // menu novo
  p.separar('a', { desde: 9, pergunta: 'x?' }); p.voltar('a'); assert.equal(ver('esperando', 9, 'x?'), 'esperando');
  fs.writeFileSync(path.join(d, 'depois.json'), '[null,[1],["a",null]]'); assert.equal(ver('esperando', 9, 'x?', criarDepois(d)), 'esperando');
});

test('separa, guarda, volta a pedido e volta sozinha quando pergunta de novo', async () => {
  fs.mkdirSync(pasta, { recursive: true }); fs.mkdirSync(path.join(casa, '.claude/sessions'), { recursive: true });
  tmux('new-session', '-d', '-s', 'um', '-x', '100', '-y', '20', "printf '! Sua resposta: publico?\\n'; exec sleep 60");
  const pid = Number(tmux('display', '-p', '-t', '=um:', '#{pane_pid}').trim());
  const sessao = (status, t) => fs.writeFileSync(path.join(casa, `.claude/sessions/${pid}.json`), JSON.stringify({ pid, sessionId: 'aaaa-1111', cwd: pasta, name: 'Um', status, statusUpdatedAt: t }));
  sessao('idle', 1);
  srv = spawn('node', ['servidor.mjs'], { cwd: raiz, stdio: 'inherit', env: { ...process.env, HOME: casa, CLAUDE_CONFIG_DIR: '', MOSAICO_PORTA: PORTA, MOSAICO_REDE: 'local', MOSAICO_ABAS: '0', MOSAICO_TMUX: SOQ, MOSAICO_ESTADO: path.join(tmp, 'e'), MOSAICO_PROJETOS: path.join(tmp, 'p') } });
  await ate(() => fetch(U).then((r) => r.ok, () => false));
  const corpo = JSON.stringify({ id: 't:um', sim: true }); assert.equal((await fetch(U + '/api/depois', { method: 'POST', headers: { Origin: U }, body: corpo })).status, 401);
  const e = await fetch(U + '/entrar', { method: 'POST', headers: { Origin: U }, body: JSON.stringify({ codigo: fs.readFileSync(path.join(tmp, 'e/codigo'), 'utf8') }) });
  const cab = { Origin: U, Cookie: e.headers.get('set-cookie').split(';')[0] };
  const estado = () => fetch(U + '/api/estado', { headers: cab }).then((r) => r.json()).then((j) => j.cartoes.find((c) => c.id === 't:um')?.estado);
  const pede = (o) => fetch(U + '/api/depois', { method: 'POST', headers: cab, body: JSON.stringify(o) }).then((r) => r.status);
  await ate(async () => (await estado()) === 'esperando');
  for (const ruim of [{ id: 't:um' }, { id: 't:um', sim: 1 }, { id: 't:nada', sim: true }]) assert.equal(await pede(ruim), 409);
  assert.equal(await pede({ id: 't:um', sim: true }), 200); assert.equal(await estado(), 'depois'); assert.equal(await pede({ id: 't:um', sim: true }), 200);
  assert.equal(await pede({ id: 't:um', sim: false }), 200); assert.equal(await estado(), 'esperando');
  await pede({ id: 't:um', sim: true }); sessao('busy', 2); assert.equal(await estado(), 'trabalhando'); assert.equal(await pede({ id: 't:um', sim: true }), 409);
  sessao('idle', 3); assert.equal(await estado(), 'esperando');
});

test('quem terminou fica em Pronto até o OK, e o OK acaba quando a conversa volta a trabalhar', () => {
  const d = path.join(tmp, 'ok'); fs.mkdirSync(d); let p = criarOk(d);
  const ver = (estado, desde) => { const c = { id: 'a', estado, desde }; p.aplicar([c], (x) => x.id); return c.estado; };
  assert.equal(ver('fechar', 1), 'pronto'); p.dar('a', { desde: 1 }); assert.equal(ver('fechar', 1), 'fechar');
  p = criarOk(d); assert.equal(ver('fechar', 1), 'fechar');          // sobrevive ao reinício
  assert.equal(ver('trabalhando', 2), 'trabalhando'); assert.equal(ver('fechar', 1), 'pronto');
});
