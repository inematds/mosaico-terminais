// Ver depois: a regra pura e o caminho inteiro, com casa, tmux e sessão de mentira.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { criarDepois, criarOk, criarPrioridade } from '../depois.mjs';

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
  // prioridade: marcada, não muda com o estado e só sai a pedido
  const prio = async () => (await fetch(U + '/api/estado', { headers: cab }).then((r) => r.json())).cartoes.find((c) => c.id === 't:um')?.prioridade;
  const marca = (o) => fetch(U + '/api/prioridade', { method: 'POST', headers: cab, body: JSON.stringify(o) }).then((r) => r.status);
  for (const ruim of [{ id: 't:um' }, { id: 't:um', sim: 'x' }, { id: 't:nada', sim: true }]) assert.equal(await marca(ruim), 409);
  assert.equal(await prio(), undefined); assert.equal(await marca({ id: 't:um', sim: true }), 200); assert.equal(await prio(), true); assert.equal(await estado(), 'esperando');
  await pede({ id: 't:um', sim: true }); sessao('busy', 2); assert.equal(await prio(), true); assert.equal(await marca({ id: 't:um', sim: false }), 200); assert.equal(await prio(), undefined); assert.equal(await estado(), 'trabalhando'); assert.equal(await pede({ id: 't:um', sim: true }), 409);
  sessao('idle', 3); assert.equal(await estado(), 'esperando');
});

test('quem terminou fica em Pronto até o OK, e o OK acaba quando a conversa volta a trabalhar', () => {
  const d = path.join(tmp, 'ok'); fs.mkdirSync(d); let p = criarOk(d);
  const ver = (estado, desde) => { const c = { id: 'a', estado, desde }; p.aplicar([c], (x) => x.id); return c.estado; };
  assert.equal(ver('fechar', 1), 'pronto'); p.dar('a', { desde: 1 }); assert.equal(ver('fechar', 1), 'fechar');
  p = criarOk(d); assert.equal(ver('fechar', 1), 'fechar');          // sobrevive ao reinício
  assert.equal(ver('trabalhando', 2), 'trabalhando'); assert.equal(ver('fechar', 1), 'pronto');
});

test('prioridade só sai a pedido: segue o terminal no /clear e a conversa em outro terminal', () => {
  const d = path.join(tmp, 'prio'); fs.mkdirSync(d); let p = criarPrioridade(d);
  const ver = (...l) => { const c = l.map(([id, sid, estado = 'parado']) => ({ id, sid, estado })); p.aplicar(c); return c.filter((x) => x.prioridade).map((x) => x.id).join(); };
  assert.equal(ver(['t:a', 's1'], ['t:b', 's2']), ''); p.mudar({ id: 't:a', sid: 's1' }, true); p.mudar({ id: 't:a', sid: 's1' }, true);
  for (const e of ['esperando', 'pronto', 'trabalhando', 'fechar', 'livre']) assert.equal(ver(['t:a', 's1', e], ['t:b', 's2']), 't:a');
  assert.equal(ver(['t:a', null], ['t:b', 's1']), 't:a');                 // Claude fechado ali: vale o terminal, e só ele
  assert.equal(ver(['t:a', 's3']), 't:a'); p = criarPrioridade(d);        // /clear troca a conversa; e o serviço reinicia
  assert.equal(ver(['t:b', 's2']), ''); assert.equal(ver(['t:c', 's3'], ['t:b', 's2']), 't:c');   // recuperada em outro terminal
  p.mudar({ id: 't:c', sid: 's3' }, false); assert.equal(ver(['t:c', 's3']), ''); p = criarPrioridade(d); assert.equal(ver(['t:c', 's3']), '');
  fs.writeFileSync(path.join(d, 'prioridade.json'), '[null,{"id":1},{"id":"t:z"}]'); p = criarPrioridade(d); assert.equal(ver(['t:z', null]), 't:z');
});

test('prioridade numa aba do RDP segue o Claude dela, nunca a posição, e o limite não expulsa quem está aberto', () => {
  const d = path.join(tmp, 'prio-rdp'); fs.mkdirSync(d); const p = criarPrioridade(d), aba = (id, sid, proc) => ({ id, sid, proc, tipo: 'rdp' });
  const ver = (...c) => { for (const x of c) delete x.prioridade; p.aplicar(c); return c.filter((x) => x.prioridade).map((x) => x.id).join(); };
  p.mudar(aba('s:1', '1', '50:7'), true); assert.equal(ver(aba('s:2', '2', '50:7'), aba('s:9', '9', '51:7')), 's:2');   // /clear: outra conversa, mesmo processo
  assert.equal(ver(aba('s:3', '3', '50:8')), '');                         // mesmo número de processo, outro programa
  assert.equal(ver(aba('a:x:0', null, null), { id: 't:n', sid: '2', proc: '60:1', tipo: 'tmux' }), 't:n');   // trazida para o Mosaico
  fs.writeFileSync(path.join(d, 'prioridade.json'), '[{"id":"a:x:1"}]'); const q = criarPrioridade(d), c = [aba('a:x:0', null, null), aba('a:x:1', null, null)]; q.aplicar(c); assert.ok(!c.some((x) => x.prioridade));
  const t = (i) => ({ id: 't:' + i, sid: null, proc: null, tipo: 'tmux' }), aberto = t('fica'); p.mudar(aberto, true, [aberto]);
  for (let i = 0; i < 320; i++) p.mudar(t(i), true, [aberto, t(i)]);
  assert.equal(ver(aberto), 't:fica'); assert.ok(JSON.parse(fs.readFileSync(path.join(d, 'prioridade.json'), 'utf8')).length <= 300);
});
