// A tela de arquivos: só a pasta de projetos, sem ocultos, e página do usuário nunca roda como se fosse o Mosaico.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test, { after, before } from 'node:test';

const raiz = path.resolve(import.meta.dirname, '..'), PORTA = 8792, U = `http://127.0.0.1:${PORTA}`, SOQ = `mosaico-auto-arq-${process.pid}`;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mosaico-')), p = path.join(tmp, 'p');
let srv, cookie;
const pede = (rota, { corpo, bruto, cab = {} } = {}) => fetch(U + rota, { method: corpo || bruto ? 'POST' : 'GET', headers: { ...(corpo || bruto ? { Origin: U } : {}), ...(cookie ? { Cookie: cookie } : {}), ...cab }, body: bruto ?? (corpo && JSON.stringify(corpo)) });
const j = async (r) => (await r).json(), em = (x) => encodeURIComponent(x);
before(async () => {
  fs.mkdirSync(path.join(p, 'loja/src'), { recursive: true }); fs.mkdirSync(path.join(p, 'loja/.git')); fs.mkdirSync(path.join(p, 'loja/node_modules')); fs.mkdirSync(path.join(p, 'antigo'));
  for (const [f, t] of Object.entries({ 'loja/LEIA.md': '# Olá', 'loja/a.html': '<script>1</script>', 'loja/x.svg': '<svg xmlns="http://www.w3.org/2000/svg"/>', 'loja/.env': 'SENHA=1', 'loja/.git/config': 'x', 'loja/src/Preço novo.txt': 'é', 'loja/node_modules/preço.txt': 'x', 'loja/v.mp4': '0123456789' })) fs.writeFileSync(path.join(p, f), t);
  fs.writeFileSync(path.join(p, 'loja/bin.dat'), Buffer.from([1, 0, 2])); fs.writeFileSync(path.join(tmp, 'fora.txt'), 'segredo');
  fs.symlinkSync(path.join(tmp, 'fora.txt'), path.join(p, 'loja/atalho.txt')); fs.symlinkSync(path.join(p, 'loja/.env'), path.join(p, 'loja/env.txt')); fs.utimesSync(path.join(p, 'antigo'), 1, 1);
  srv = spawn('node', ['servidor.mjs'], { cwd: raiz, stdio: 'inherit', env: { ...process.env, MOSAICO_PORTA: PORTA, MOSAICO_REDE: 'local', MOSAICO_ENDERECOS: '', MOSAICO_ABAS: '0', MOSAICO_TMUX: SOQ, MOSAICO_APPS: SOQ, MOSAICO_ESTADO: path.join(tmp, 'e'), MOSAICO_PROJETOS: p } });
  for (let i = 0; i < 80 && !(await pede('/').then((r) => r.ok, () => false)); i++) await new Promise((x) => setTimeout(x, 100));
  cookie = (await pede('/entrar', { corpo: { codigo: fs.readFileSync(path.join(tmp, 'e/codigo'), 'utf8') } })).headers.get('set-cookie').split(';')[0];
});
after(() => { srv.kill(); fs.rmSync(tmp, { recursive: true, force: true }); });

test('sem login nada; lista sem ocultos e com o projeto recente primeiro', async () => {
  const c = cookie; cookie = null; try { for (const r of ['/api/arquivos', '/api/arquivo?em=loja/a.html', '/api/arquivo-ver?em=loja/a.html', '/api/menu']) assert.equal((await pede(r)).status, 401, r); } finally { cookie = c; }
  assert.deepEqual((await j(pede('/api/arquivos?em='))).itens.map((i) => i.nome), ['loja', 'antigo']);
  const n = (await j(pede('/api/arquivos?em=loja'))).itens.map((i) => i.nome); assert.ok(n.includes('LEIA.md') && !n.includes('.env') && !n.includes('.git') && !n.includes('atalho.txt') && !n.includes('env.txt')); assert.equal(n[0], 'node_modules');
});
test('fora da pasta, oculto e atalho para fora são recusados em toda rota', async () => {
  for (const x of ['../fora.txt', path.join(tmp, 'fora.txt'), 'loja/atalho.txt', 'loja/.env', 'loja/env.txt', 'loja/.git/config', 'loja/../../fora.txt', 'nao-existe', 'a\0b'])
    for (const r of [`/api/arquivo?em=${em(x)}`, `/api/arquivo-ver?em=${em(x)}`, `/api/arquivos?em=${em(x)}`]) assert.equal((await pede(r)).status, 409, r);
  assert.equal((await pede('/api/app', { corpo: { arquivo: '../fora.html' } })).status, 409); assert.match((await j(pede('/api/app', { corpo: { arquivo: 'loja/LEIA.md' } }))).erro, /\.html/);
});
test('página é baixada, nunca exibida; imagem abre isolada; pedaço de vídeo funciona', async () => {
  const h = await pede('/api/arquivo?em=loja/a.html'); assert.match(h.headers.get('content-disposition'), /^attachment/); assert.equal(h.headers.get('content-type'), 'application/octet-stream');
  const s = await pede('/api/arquivo?em=loja/x.svg'); assert.equal(s.headers.get('content-type'), 'image/svg+xml'); assert.match(s.headers.get('content-security-policy'), /default-src 'none'.*sandbox/);
  const v = await pede('/api/arquivo?em=loja/v.mp4', { cab: { Range: 'bytes=2-4' } }); assert.equal(v.status, 206); assert.equal(await v.text(), '234'); assert.equal(v.headers.get('content-range'), 'bytes 2-4/10');
  assert.equal((await pede('/api/arquivo?em=loja/v.mp4', { cab: { Range: 'bytes=50-' } })).status, 416);
  assert.deepEqual([(await j(pede('/api/arquivo-ver?em=loja/LEIA.md'))).tipo, (await j(pede('/api/arquivo-ver?em=loja/bin.dat'))).tipo, (await j(pede('/api/arquivo-ver?em=loja'))).pasta], ['md', 'outro', true]);
});
test('busca ignora maiúscula e node_modules', async () => {
  const r = await j(pede(`/api/arquivos?em=loja&q=${em('preço')}`)); assert.deepEqual(r.itens.map((i) => i.nome), ['src/Preço novo.txt']);
  assert.equal((await pede('/api/arquivos?em=loja&q=a')).status, 409);
});
test('enviar: guarda, não substitui, recusa nome torto e outra origem, e não deixa pedaço', async () => {
  const manda = (nome, cab) => pede(`/api/arquivo-enviar?em=antigo&nome=${em(nome)}`, { bruto: 'dados', cab });
  assert.equal((await j(manda('nota é.txt'))).em, 'antigo/nota é.txt'); assert.equal(fs.readFileSync(path.join(p, 'antigo/nota é.txt'), 'utf8'), 'dados');
  assert.match((await j(manda('nota é.txt'))).erro, /Já existe/); for (const n of ['../x', '.env', '', 'a/b']) assert.equal((await manda(n)).status, 409, n);
  assert.equal((await manda('b.txt', { Origin: 'http://mal.com' })).status, 403);
  await new Promise((ok) => { const r = http.request(`${U}/api/arquivo-enviar?em=antigo&nome=meio.txt`, { method: 'POST', headers: { Origin: U, Cookie: cookie, 'Content-Length': 1000 } }); r.on('error', ok).on('close', ok); r.write('x'); setTimeout(() => r.destroy(), 200); });
  await new Promise((x) => setTimeout(x, 300)); assert.ok(!fs.existsSync(path.join(p, 'antigo/meio.txt'))); assert.equal(srv.exitCode, null);
});
test('caminho do terminal: relativo ao projeto, com linha, absoluto e file://', async () => {
  const { j: t } = { j: await j(pede('/api/novo', { corpo: { projeto: 'loja', tipo: 'bash' } })) };
  const acha = (texto) => j(pede('/api/caminho', { corpo: { id: t.id, texto } }));
  for (const x of ['LEIA.md', './LEIA.md:12', 'LEIA.md:3:4', path.join(p, 'loja/LEIA.md'), 'file://' + path.join(p, 'loja/LEIA.md'), 'loja/LEIA.md']) assert.equal((await acha(x)).em, 'loja/LEIA.md', x);
  assert.match((await acha('nada.md')).erro, /Não achei/); assert.match((await acha(path.join(tmp, 'fora.txt'))).erro, /fora da pasta/);
  await pede('/api/encerrar', { corpo: { id: t.id } });
});
test('sem a pasta de projetos o Mosaico sobe assim mesmo e avisa', async () => {
  const { criarArquivos } = await import('../arquivos.mjs'); const a = criarArquivos(path.join(tmp, 'sumiu'), (m) => { throw new Error(m); });
  assert.throws(() => a.listar(''), /não existe/); fs.mkdirSync(path.join(tmp, 'sumiu')); assert.deepEqual(a.listar('').itens, []);
});
