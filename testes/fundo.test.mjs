import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { acoesDe, criarVigias, detalheRobo, fichas, paraLista, pedidoDe, programa, robos } from '../fundo.mjs';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mosaico-fundo-')), filhos = []; after(() => { for (const f of filhos) f.kill(); fs.rmSync(tmp, { recursive: true, force: true }); });
const J = (l) => l.map((x) => JSON.stringify(x)).join('\n');

test('pedido e últimas ações, do Claude e do Codex', () => {
  const c = [{ type: 'system' }, { type: 'user', message: { content: [{ type: 'text', text: 'Traduza isto' }] } }, { type: 'user', message: { content: 'outro' } }, { type: 'assistant', timestamp: '2026-12-25T06:00:00Z', message: { content: [{ type: 'text', text: 'Vou ler' }, { type: 'tool_use', name: 'Bash', input: { command: 'ls', description: 'Listar' } }] } }];
  assert.equal(pedidoDe(c), 'Traduza isto'); assert.deepEqual(acoesDe(c).map((a) => a.fala ?? `${a.usa}: ${a.com}`), ['Bash: Listar', 'Vou ler']);
  const x = [{ payload: { type: 'user_message', message: 'Faça a capa' } }, { payload: { type: 'agent_message', message: 'Feito' } }, { payload: { type: 'function_call', name: 'shell', arguments: '{"cmd":"ls -a"}' } }];
  assert.equal(pedidoDe(x), 'Faça a capa'); assert.deepEqual(acoesDe(x).map((a) => a.fala ?? `${a.usa}: ${a.com}`), ['shell: ls -a', 'Feito']); assert.equal(pedidoDe([]), null);
});
test('programa por trás do comando; casca não conta', () => {
  assert.equal(programa(['bash', '/x/inema-traduz', '-o', 'a']), 'inema-traduz'); assert.equal(programa(['timeout', '560', 'python3', '/x/revisor.py']), 'revisor.py');
  for (const a of [['bash', '-c', 'x'], ['/usr/lib/systemd/systemd', '--user'], ['claude', '-p'], []]) assert.equal(programa(a), null);
  assert.equal(fichas('Id=a.service\nDescription=x=y\n\nId=b.service\n').get('a.service').Description, 'x=y');
});
test('robô: acha o pedido, quem disparou e o que roda agora; o caminho do histórico não sai', async () => {
  const arq = path.join(tmp, 'h.jsonl'), sh = path.join(tmp, 'meu-robo.sh'); fs.writeFileSync(arq, J([{ type: 'user', message: { content: 'Confira a página' } }])); fs.writeFileSync(sh, `bash -c 'tail -f /dev/null & wait' & echo $!; wait\n`);
  const p = spawn('bash', [sh], { detached: true }); filhos.push({ kill: () => { try { process.kill(-p.pid); } catch { /* já saiu */ } } });
  const pid = Number(await new Promise((ok) => p.stdout.once('data', (d) => ok(String(d).trim())))); await new Promise((r) => setTimeout(r, 200));
  const l = await robos([{ sid: 'mae', pid: process.pid, semTela: false }, { sid: 'r1', pid, semTela: true, arq, status: 'busy', pasta: '/p' }]), r = l.find((x) => x.id === 'r1');
  assert.equal(l.some((x) => x.id === 'mae'), false); assert.equal(r.programa, 'meu-robo.sh'); assert.equal(r.sid, 'mae');
  assert.equal(paraLista(r).resumo, 'Confira a página'); assert.equal('arq' in paraLista(r), false);
  const d = await detalheRobo(r); assert.equal(d.pedido, 'Confira a página'); assert.ok(d.agora.some((x) => x.startsWith('tail -f')), JSON.stringify(d.agora));
});
test('vigias: abertos e os do último dia, com bilhete; sem arquivo, nada', async () => {
  const arq = path.join(tmp, 'estado.json'), T = new Date(2026, 11, 25, 12).getTime(); fs.writeFileSync(path.join(tmp, 'CONTINUAR.md'), 'Falta publicar');
  fs.writeFileSync(arq, JSON.stringify({ a: { estado: 'esperando', desde: '2026-12-25 11:00', teto_h: 2, pasta: tmp }, b: { estado: 'feito', desde: '2026-12-20 10:00', fim: '2026-12-20 11:00' }, c: { estado: 'falhou', desde: '2026-12-25 09:00', fim: '2026-12-25 10:00', resultado: 'FALHOU: x' }, d: { estado: 'esperando', desde: '2026-12-25 11:00', nao_antes: T / 1000 + 60 }, e: null }));
  const v = criarVigias(arq), l = await v.lista(T); assert.deepEqual(l.map((x) => [x.id, x.estado, x.resultado]), [['a', 'esperando', null], ['c', 'falhou', 'FALHOU: x'], ['d', 'esperando', null]]);
  assert.equal(l[0].desiste, new Date(2026, 11, 25, 13).getTime()); assert.deepEqual(l[2].pausa, { ate: T + 60_000 }); assert.deepEqual(await v.conta(), { esperando: 2, rodando: 0 });
  assert.equal((await v.detalhe('a')).bilhete, 'Falta publicar'); assert.equal(await v.detalhe('__proto__'), null); assert.equal(await v.detalhe('nada'), null);
  assert.equal(await criarVigias(undefined).lista(), null); assert.deepEqual(await criarVigias(path.join(tmp, 'nao')).lista(), []);
});
