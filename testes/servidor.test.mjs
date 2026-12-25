// Sobe o servidor de verdade, com tmux e estado próprios. Não toca nos terminais do dono.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test, { after, before } from 'node:test';
import WebSocket from 'ws';

const raiz = path.resolve(import.meta.dirname, '..'), PORTA = 8798, U = `http://127.0.0.1:${PORTA}`, SOQ = `mosaico-auto-${process.pid}`;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mosaico-')); fs.mkdirSync(path.join(tmp, 'p/projeto-a'), { recursive: true });
const tmux = (...a) => execFileSync('tmux', ['-L', SOQ, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
let srv, cookie;
const pede = (rota, { corpo, cab = {}, metodo = corpo ? 'POST' : 'GET' } = {}) => new Promise((ok, no) => {
  const r = http.request(U + rota, { method: metodo, headers: { ...(corpo ? { Origin: U } : {}), ...(cookie ? { Cookie: cookie } : {}), ...cab } }, (res) => { let t = ''; res.on('data', (d) => { t += d; }).on('end', () => ok({ status: res.statusCode, cab: res.headers, j: (() => { try { return JSON.parse(t); } catch { return t; } })() })); });
  r.on('error', no); r.end(corpo && JSON.stringify(corpo));
});
const ate = async (f, ms = 8000) => { for (const t = Date.now(); Date.now() - t < ms;) { const r = await f(); if (r) return r; await new Promise((x) => setTimeout(x, 100)); } throw new Error('passou do tempo'); };
before(async () => {
  srv = spawn('node', ['servidor.mjs'], { cwd: raiz, env: { ...process.env, MOSAICO_PORTA: PORTA, MOSAICO_REDE: 'local', MOSAICO_ABAS: '0', MOSAICO_TMUX: SOQ, MOSAICO_ESTADO: path.join(tmp, 'e'), MOSAICO_PROJETOS: path.join(tmp, 'p') }, stdio: 'inherit' });
  await ate(() => pede('/').then((r) => r.status === 200, () => false));
});
after(() => { srv.kill(); try { tmux('kill-server'); } catch { /* já fechou */ } fs.rmSync(tmp, { recursive: true, force: true }); });

test('sem login nada responde, nem o terminal', async () => {
  assert.equal((await pede('/api/estado')).status, 401); assert.equal((await pede('/api/novo', { corpo: {} })).status, 401);
  await assert.rejects(new Promise((ok, no) => { const w = new WebSocket(`ws://127.0.0.1:${PORTA}/ws/terminal?nome=x`, { origin: U }); w.on('open', ok).on('error', no); }));
});
test('código errado, host e origem estranhos são recusados; o certo entra', async () => {
  assert.equal((await pede('/entrar', { corpo: { codigo: 'x' } })).status, 401);
  assert.equal((await pede('/', { cab: { Host: 'mal.com' } })).status, 403);
  const codigo = fs.readFileSync(path.join(tmp, 'e/codigo'), 'utf8');
  assert.equal((await pede('/entrar', { corpo: { codigo }, cab: { Origin: 'http://mal.com' } })).status, 403);
  const r = await pede('/entrar', { corpo: { codigo } }); assert.equal(r.status, 200); assert.match(r.cab['set-cookie'][0], /HttpOnly; SameSite=Strict/); cookie = r.cab['set-cookie'][0].split(';')[0];
  assert.equal(fs.statSync(path.join(tmp, 'e/codigo')).mode & 0o777, 0o600);
});
test('caminho torto e ajuste de tamanho depois do fim não derrubam o painel', async () => {
  await new Promise((ok) => { const r = http.request({ port: PORTA, path: '//', headers: { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==', 'Sec-WebSocket-Version': 13 } }); r.on('error', ok).on('response', ok).on('close', ok); r.end(); });
  const { j } = await pede('/api/novo', { corpo: { projeto: 'projeto-a', tipo: 'bash' } });
  const w = new WebSocket(`ws://127.0.0.1:${PORTA}/ws/terminal?nome=${j.id.slice(2)}`, { origin: U, headers: { Cookie: cookie } }); w.on('error', () => {});
  let saida = ''; w.on('message', (d) => { saida += d; }); await ate(() => saida.includes('$'));
  w.send(JSON.stringify({ d: 'exit\r' })); for (let i = 0; i < 150 && w.readyState === 1; i++) { w.send(JSON.stringify({ c: 80 + (i % 9), l: 30 })); await new Promise((x) => setTimeout(x, 5)); }
  assert.equal(srv.exitCode, null); assert.equal((await pede('/api/estado')).status, 200);
});
test('abre, digita, sobrevive ao servidor e encerra', async () => {
  assert.equal((await pede('/api/novo', { corpo: { projeto: '../..', tipo: 'bash' } })).status, 409);
  assert.equal((await pede('/api/novo', { corpo: { projeto: 'projeto-a', tipo: 'constructor' } })).status, 409);
  const { j } = await pede('/api/novo', { corpo: { projeto: 'projeto-a', tipo: 'bash' } }); assert.match(j.id ?? j.erro, /^t:projeto-a-/);
  const nome = j.id.slice(2);
  await assert.rejects(new Promise((ok, no) => { const w = new WebSocket(`ws://127.0.0.1:${PORTA}/ws/terminal?nome=${nome}`, { origin: 'http://mal.com', headers: { Cookie: cookie } }); w.on('open', ok).on('error', no); }));
  const w = new WebSocket(`ws://127.0.0.1:${PORTA}/ws/terminal?nome=${nome}&c=100&l=30`, { origin: U, headers: { Cookie: cookie } });
  let saida = ''; w.on('message', (d) => { saida += d; }); await new Promise((ok, no) => w.on('open', ok).on('error', no));
  await ate(() => saida.includes('$')); w.send(JSON.stringify({ d: 'pwd; echo n-$((6*7))\r' })); await ate(() => saida.includes('n-42')); assert.ok(saida.includes('/p/projeto-a'));
  w.close();
  const pid = tmux('display', '-p', '#{pid}').trim();   // o tmux não pode estar no cgroup do serviço
  assert.match(fs.readFileSync(`/proc/${pid}/cgroup`, 'utf8'), /mosaico-projeto-a.*\.scope/);
  const e = (await pede('/api/estado')).j; assert.ok(e.cartoes.some((c) => c.id === j.id && c.tipo === 'tmux'));
  assert.equal((await pede('/api/trazer', { corpo: { id: j.id } })).status, 409);
  assert.equal((await pede('/api/encerrar', { corpo: { id: j.id } })).status, 200); assert.throws(() => tmux('has-session', '-t', '=' + nome));
});
