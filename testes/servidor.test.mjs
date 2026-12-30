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
  srv = spawn('node', ['servidor.mjs'], { cwd: raiz, env: { ...process.env, MOSAICO_PORTA: PORTA, MOSAICO_REDE: 'local', MOSAICO_ENDERECOS: '127.0.0.2, 0.0.0.0,8.8.8.8,x', MOSAICO_ABAS: '0', MOSAICO_TMUX: SOQ, MOSAICO_ESTADO: path.join(tmp, 'e'), MOSAICO_PROJETOS: path.join(tmp, 'p') }, stdio: 'inherit' });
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
test('rede local só no endereço pedido, e com login', async () => {
  const em = (ip, rota) => fetch(`http://${ip}:${PORTA}${rota}`).then((r) => r.status, () => 0);
  assert.equal(await em('127.0.0.2', '/'), 200); assert.equal(await em('127.0.0.2', '/api/estado'), 401);
  assert.equal(await em('127.0.0.3', '/'), 0);          // 0.0.0.0 foi ignorado
});
test('caminho torto e ajuste de tamanho depois do fim não derrubam o painel', async () => {
  await new Promise((ok) => { const r = http.request({ port: PORTA, path: '//', headers: { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==', 'Sec-WebSocket-Version': 13 } }); r.on('error', ok).on('response', ok).on('close', ok); r.end(); });
  const { j } = await pede('/api/novo', { corpo: { projeto: 'projeto-a', tipo: 'bash' } });
  const w = new WebSocket(`ws://127.0.0.1:${PORTA}/ws/terminal?nome=${j.id.slice(2)}`, { origin: U, headers: { Cookie: cookie } }); w.on('error', () => {});
  let saida = ''; w.on('message', (d) => { saida += d; }); await ate(() => saida.includes('$'));
  w.send(JSON.stringify({ d: 'exit\r' })); for (let i = 0; i < 150 && w.readyState === 1; i++) { w.send(JSON.stringify({ c: 80 + (i % 9), l: 30 })); await new Promise((x) => setTimeout(x, 5)); }
  assert.equal(srv.exitCode, null); assert.equal((await pede('/api/estado')).status, 200);
});
test('preferências: guardam ordem, informações e cores; inválido é recusado sem mudar nada', async () => {
  const muda = (corpo) => pede('/api/preferencias', { corpo }).then((r) => r.status);
  assert.equal(await muda({ ordem: ['b', 'a', 'b'], campos: { conta: false }, terminal: { id: 'b', cor: 'roxo' } }), 200);
  const certo = (await pede('/api/estado')).j.prefs; assert.deepEqual(certo.ordem, ['b', 'a']); assert.equal(certo.campos.conta, false); assert.equal(certo.campos.tela, true); assert.deepEqual(certo.terminais, [['b', 'roxo']]);
  for (const ruim of [[1], { ordem: [1] }, { ordem: Array(301).fill('x') }, { campos: { __proto__x: true } }, { campos: { tela: 1 } }, { usarCores: 'sim' }, { projeto: { nome: 'nao-existe', cor: 'azul' } }, { terminal: { id: 'b', cor: 'url(x)' } }, { ordem: ['z'], usarCores: 0 }]) assert.equal(await muda(ruim), 409, JSON.stringify(ruim));
  assert.deepEqual((await pede('/api/estado')).j.prefs, certo);
  assert.equal(await muda({ terminal: { id: 'b', cor: null } }), 200); assert.deepEqual((await pede('/api/estado')).j.prefs.terminais, []);
});
test('cor: projeto novo ganha a menos usada e a conversa trazida leva lugar e cor', async () => {
  const { criarPreferencias } = await import('../preferencias.mjs'); const d = path.join(tmp, 'q'); fs.mkdirSync(d);
  const p = criarPreferencias(d, (m) => { throw new Error(m); }); p.colorir(['x', 'y', 'x', null]); p.mudar({ ordem: ['s:1', 'k'], terminal: { id: 's:1', cor: 'rosa' } }); p.trocarId('s:1', 't:1');
  const v = criarPreferencias(d).ver(); assert.deepEqual(v.projetos, [['x', 'azul'], ['y', 'verde']]); assert.deepEqual(v.ordem, ['t:1', 'k']); assert.deepEqual(v.terminais, [['t:1', 'rosa']]);
});
test('nome do projeto: corrige pela página e pelo comando, e volta ao automático', async () => {
  const { j } = await pede('/api/novo', { corpo: { projeto: 'projeto-a', tipo: 'bash' } }), acha = async () => (await pede('/api/estado')).j.cartoes.find((c) => c.id === j.id);
  const c = await acha(); assert.ok(Number.isInteger(c.numero)); assert.equal(c.ativo, null);
  assert.equal((await pede('/api/projeto', { corpo: { id: j.id, nome: ' Loja nova ' } })).j.projeto, 'Loja nova'); assert.equal((await acha()).corrigido, true);
  for (const nome of ['', ' ', 'x'.repeat(61), 7, 'a\nb', {}]) assert.equal((await pede('/api/projeto', { corpo: { id: j.id, nome } })).status, 409);
  assert.equal((await pede('/api/projeto', { corpo: { numero: 999, nome: 'x' } })).status, 409); assert.equal((await acha()).ativo, 'Loja nova');
  const env = { ...process.env, MOSAICO_PORTA: PORTA, MOSAICO_ESTADO: path.join(tmp, 'e') }; delete env.TMUX;
  const roda = (a, mais = {}) => new Promise((ok) => { let t = ''; const p = spawn('bash', [path.join(raiz, 'mosaico.sh'), 'projeto', ...a], { env: { ...env, ...mais } }); p.stdout.on('data', (d) => { t += d; }); p.stderr.on('data', (d) => { t += d; }); p.on('close', (cod) => ok([cod, t])); });
  const certo = await roda([String(c.numero), 'outro-nome']); assert.equal(certo[0], 0, certo[1]); assert.match(certo[1], /projeto outro-nome/); assert.equal((await acha()).ativo, 'outro-nome');
  const dentro = { TMUX: tmux('display', '-p', '-t', `=${j.id.slice(2)}:`, '#{socket_path},#{pid},0').trim(), TMUX_PANE: tmux('display', '-p', '-t', `=${j.id.slice(2)}:`, '#{pane_id}').trim() };
  assert.equal((await roda(['auto'], dentro))[0], 0); assert.equal((await acha()).ativo, null); assert.equal((await acha()).corrigido, false);
  assert.equal((await roda(['nome'])).at(0), 1); await pede('/api/encerrar', { corpo: { id: j.id } });
});
test('pasta nova: cria na pasta de projetos; nome com caminho ou repetido é recusado', async () => {
  for (const projeto of ['../fora', '.oculta', 'a b', 'projeto-a']) assert.equal((await pede('/api/novo', { corpo: { projeto, tipo: 'bash', criar: true } })).status, 409, projeto);
  const { j } = await pede('/api/novo', { corpo: { projeto: 'pasta-nova', tipo: 'bash', criar: true } }); assert.match(j.id ?? j.erro, /^t:pasta-nova-/);
  assert.ok((await pede('/api/projetos')).j.includes('pasta-nova'));
  await pede('/api/encerrar', { corpo: { id: j.id } });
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
test('menu do cartão: instrução não entra num bash, e documentos são só os que existem no projeto', async () => {
  const { j } = await pede('/api/novo', { corpo: { projeto: 'projeto-a', tipo: 'bash' } }), nome = j.id.slice(2);
  for (const corpo of [{ id: j.id, texto: 'touch nao-devia' }, { id: j.id, contexto: true }, { id: 't:nao-existe', texto: 'x' }, { id: j.id, texto: '' }]) assert.equal((await pede('/api/instruir', { corpo })).status, 409);
  assert.ok(!tmux('capture-pane', '-p', '-t', `=${nome}:`).includes('nao-devia'));
  for (const corpo of [{ id: j.id, parte: 'resumo' }, { id: j.id, parte: 'x' }, { id: 't:nao-existe', parte: 'terminei' }]) assert.equal((await pede('/api/ouvir', { corpo })).status, 409);
  const p = path.join(tmp, 'p/projeto-a'), docs = async () => (await pede('/api/documentos', { corpo: { id: j.id } })).j;
  assert.deepEqual((await docs()).documentos, []);
  fs.writeFileSync(path.join(p, 'FALHAS.md'), 'x'); fs.writeFileSync(path.join(tmp, 'fora.md'), 'x'); fs.symlinkSync(path.join(tmp, 'fora.md'), path.join(p, 'CLAUDE.md'));   // atalho para fora não aparece
  const d = await docs(); assert.equal(d.projeto, 'projeto-a'); assert.deepEqual(d.documentos, [{ nome: 'FALHAS.md', em: 'projeto-a/FALHAS.md' }]);
  assert.equal((await pede('/api/documentos', { corpo: { id: 't:nao-existe' } })).status, 409);
  await pede('/api/encerrar', { corpo: { id: j.id } });
});
test('anexo: PDF e zip são guardados com nome limpo; outro tipo, grande demais, sem login ou de fora são recusados', async () => {
  const manda = (nome, body, cab = {}) => fetch(`${U}/api/anexo?nome=${encodeURIComponent(nome)}`, { method: 'POST', body, headers: { Origin: U, Cookie: cookie, ...cab } }).then(async (r) => ({ status: r.status, j: await r.json() }));
  const r = await manda('../../meu arquivo; rm $(x).pdf', 'conteudo'); assert.equal(r.status, 200);
  assert.ok(r.j.caminho.startsWith(path.join(tmp, 'e/anexos') + path.sep)); assert.match(path.basename(r.j.caminho), /^[\w.-]+\.pdf$/);
  assert.equal(fs.readFileSync(r.j.caminho, 'utf8'), 'conteudo'); assert.equal(fs.statSync(r.j.caminho).mode & 0o777, 0o600);
  const zip = Buffer.from([0x50, 0x4b, 3, 4, 0, 0xff, 0x0a]), z = await manda('Meu Projeto.ZIP', zip); assert.equal(z.status, 200);
  assert.equal(path.basename(z.j.caminho), 'Meu_Projeto.ZIP'); assert.deepEqual(fs.readFileSync(z.j.caminho), zip);
  assert.equal((await manda('a.sh', 'x')).status, 409); assert.equal((await manda('a.png', '')).status, 409);
  assert.equal((await manda('a.png', Buffer.alloc(25 * 1024 * 1024 + 1))).status, 409);
  assert.equal((await manda('a.pdf', 'x', { Cookie: '' })).status, 401); assert.equal((await manda('a.pdf', 'x', { Origin: 'http://mal.com' })).status, 403);
});
