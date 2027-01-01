// Abrir no terminal a conversa de um bot. Casa, tmux, banco e "claude" de mentira: não toca em nada do dono.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test, { after } from 'node:test';

const raiz = path.resolve(import.meta.dirname, '..'), PORTA = 8791, U = `http://127.0.0.1:${PORTA}`, SOQ = `mosaico-bot-${process.pid}`;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mosaico-abrir-')), casa = path.join(tmp, 'casa'), estado = path.join(tmp, 'e'), pasta = path.join(tmp, 'p/projeto-a'), arq = path.join(tmp, 'bot.db');
const tmux = (...a) => execFileSync('tmux', ['-L', SOQ, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const ate = async (f, ms = 8000) => { for (const t = Date.now(); Date.now() - t < ms;) { const r = await f(); if (r) return r; await new Promise((x) => setTimeout(x, 100)); } throw new Error('passou do tempo'); };
let srv; after(() => { srv?.kill(); try { tmux('kill-server'); } catch { /* já fechou */ } fs.rmSync(tmp, { recursive: true, force: true }); });

const historico = (conta, sid, cwd = pasta, antes = '') => { const h = path.join(casa, conta, 'projects', cwd.replace(/[^A-Za-z0-9]/g, '-')); fs.mkdirSync(h, { recursive: true }); fs.writeFileSync(path.join(h, sid + '.jsonl'), `{"type":"queue"}\n${antes}{"cwd":"/outra/pasta"}\n${JSON.stringify({ cwd })}\n`); };
const nasce = (sql, ...v) => { const d = new DatabaseSync(arq); try { d.prepare(sql).run(...v); } finally { d.close(); } };

test('abre a conversa certa, uma vez só; trabalhando, sem conversa ou número torto não abre', async () => {
  for (const d of [pasta, estado, path.join(casa, '.claude/sessions'), path.join(casa, '.claude-outra/sessions')]) fs.mkdirSync(d, { recursive: true });
  for (const c of ['.claude', '.claude-outra']) fs.writeFileSync(path.join(casa, c, '.credentials.json'), '{}');
  historico('.claude', 'comum-0001', pasta, `${JSON.stringify({ x: 'y'.repeat(2 << 20) })}\n`); historico('.claude', 'quebra-0007'); fs.symlinkSync('../.claude/projects', path.join(casa, '.claude-outra/projects'));
  const d = new DatabaseSync(arq); d.exec('CREATE TABLE t (id INTEGER PRIMARY KEY, pedido TEXT, estado TEXT, sessao TEXT)'); d.close();
  for (const l of [[1, 'pedido um', 'feito', 'comum-0001'], [2, 'sem conversa', 'feito', null], [3, 'torto', 'feito', '--x; touch /tmp/x'], [4, 'sumiu', 'feito', 'sumiu-0004'], [5, 'mesma conversa', 'feito', 'comum-0001'], [7, 'não abre', 'feito', 'quebra-0007']]) nasce('INSERT INTO t VALUES (?,?,?,?)', ...l);
  const bots = path.join(tmp, 'bots.json'); fs.writeFileSync(bots, JSON.stringify([{ id: 'b', nome: 'Robô', banco: arq, consulta: 'SELECT id, pedido, NULL resposta, NULL erro, estado, sessao, 1000 + id criado, NULL inicio, NULL fim FROM t ORDER BY id DESC LIMIT 50' }]));
  const falso = path.join(tmp, 'claude-falso.sh');
  fs.writeFileSync(falso, `echo "ABRI $* conta=\${CLAUDE_CONFIG_DIR:-padrao} auto=\${CLAUDE_CONTA_AUTO:-livre}"
[ "$2" = quebra-0007 ] && exit 1
echo "{\\"pid\\":$$,\\"sessionId\\":\\"$2\\",\\"cwd\\":\\"$PWD\\",\\"kind\\":\\"interactive\\",\\"entrypoint\\":\\"cli\\",\\"status\\":\\"idle\\"}" > "${casa}/.claude/sessions/$$.json"
sleep 30; :
`);
  srv = spawn('node', ['servidor.mjs'], { cwd: raiz, stdio: 'inherit', env: { ...process.env, HOME: casa, CLAUDE_CONFIG_DIR: '', CLAUDE_CONTA_AUTO: '/conta/errada', MOSAICO_BOTS: bots, MOSAICO_CLAUDE: `bash ${falso}`, MOSAICO_ESPERA: '3000', MOSAICO_PORTA: PORTA, MOSAICO_REDE: 'local', MOSAICO_ABAS: '0', MOSAICO_TMUX: SOQ, MOSAICO_ESTADO: estado, MOSAICO_PROJETOS: path.join(tmp, 'p') } });
  await ate(() => fetch(U).then((r) => r.ok, () => false));
  const corpo = (pedido) => JSON.stringify({ bot: 'b', pedido });
  assert.equal((await fetch(U + '/api/bot-abrir', { method: 'POST', headers: { Origin: U }, body: corpo('1') })).status, 401);
  const entrada = await fetch(U + '/entrar', { method: 'POST', headers: { Origin: U }, body: JSON.stringify({ codigo: fs.readFileSync(path.join(estado, 'codigo'), 'utf8') }) });
  const cab = { Origin: U, Cookie: entrada.headers.get('set-cookie').split(';')[0] }, lista = () => fetch(U + '/api/bot?id=b', { headers: cab }).then((r) => r.json());
  const abre = async (pedido) => { const r = await fetch(U + '/api/bot-abrir', { method: 'POST', headers: cab, body: corpo(pedido) }); return { status: r.status, ...await r.json() }; };

  const l = await lista(); assert.deepEqual(l.itens.map((i) => [i.id, i.terminal]), [['7', 'livre'], ['5', 'livre'], ['4', 'livre'], ['3', null], ['2', null], ['1', 'livre']]);
  assert.ok(!JSON.stringify(l).includes('comum-0001'));                       // o número da conversa não vai para a página
  for (const [p, motivo] of [['2', /não guardou/], ['3', /não guardou/], ['4', /não está mais em disco/], ['99', /não está mais na lista/], [null, /não está mais na lista/]]) { const r = await abre(p); assert.equal(r.status, 409); assert.match(r.erro, motivo); }
  // a fila mudou depois da última leitura: vale o banco de agora. Sem dizer a conversa, o que roda trava todas; em outra conversa, não trava
  nasce("INSERT INTO t VALUES (6, 'novo', 'rodando', NULL)"); assert.match((await abre('1')).erro, /trabalhando agora/);
  nasce("UPDATE t SET sessao = 'comum-0001', estado = 'fila' WHERE id = 6"); assert.match((await abre('1')).erro, /trabalhando agora/);
  assert.throws(() => tmux('list-sessions'));                                 // até aqui nenhum terminal nasceu
  nasce("UPDATE t SET sessao = 'alheia-0006' WHERE id = 6");
  const dois = await Promise.all([abre('1'), abre('5')]); assert.deepEqual(dois.map((r) => r.status).sort(), [200, 409]);
  const { id } = dois.find((r) => r.status === 200); assert.match(id, /^t:Robo-(?:pedido-um|mesma-conversa)-/);
  assert.match(tmux('capture-pane', '-p', '-J', '-t', `=${id.slice(2)}:`), /ABRI --resume comum-0001 conta=padrao auto=livre/);   // histórico comum às contas: nenhuma é forçada
  const outra = await abre('5'); assert.equal(outra.status, 200); assert.equal(outra.id, id);                                     // já aberta: leva ao mesmo terminal
  assert.equal(tmux('list-sessions').trim().split('\n').length, 1);
  // entre o clique e a abertura o pedido passou para outra conversa: não abre a antiga. Um histórico enorme dá tempo de trocar
  historico('.claude', 'lenta-0008', pasta, `${JSON.stringify({ x: 'y'.repeat(1 << 20) })}\n`.repeat(150)); nasce("INSERT INTO t VALUES (8, 'troca', 'feito', 'lenta-0008')");
  // com a máquina cheia a troca pode chegar antes da primeira leitura: aí vai ao terminal já aberto da conversa nova, e tenta outra vez
  let mudou = null;
  for (let n = 0; n < 6 && !mudou; n++) {
    nasce("UPDATE t SET sessao = 'lenta-0008' WHERE id = 8"); const troca = abre('8'); await new Promise((ok) => setTimeout(ok, 60 + n * 30)); nasce("UPDATE t SET sessao = 'comum-0001' WHERE id = 8");
    const r = await troca; if (r.erro) mudou = r.erro; else assert.equal(r.id, id);
  }
  assert.match(mudou, /mudou a conversa/);
  const ruim = await abre('7'); assert.equal(ruim.status, 409); assert.match(ruim.erro, /não confirmou a volta/); assert.ok(!ruim.erro.includes('quebra-0007'));
});
test('a conta: a ativa só quando todas veem o mesmo histórico; senão, a que tem a conversa', async () => {
  const c = path.join(tmp, 'contas'), h = (conta) => path.join(c, conta, 'projects'), P = pasta.replace(/[^A-Za-z0-9]/g, '-');
  for (const x of ['.claude', '.claude-b', '.claude-c', '.claude-programa']) { fs.mkdirSync(path.join(c, x, 'sessions'), { recursive: true }); if (x !== '.claude-programa') fs.writeFileSync(path.join(c, x, '.credentials.json'), '{}'); }
  fs.mkdirSync(path.join(h('.claude-b'), P), { recursive: true }); fs.writeFileSync(path.join(h('.claude-b'), P, 'duas-0001.jsonl'), JSON.stringify({ cwd: pasta })); fs.symlinkSync('../.claude-b/projects', h('.claude-c'));
  const onde = () => JSON.parse(execFileSync('node', ['-e', "import('./fontes.mjs').then(async (m) => { console.log(JSON.stringify(await m.acharConversa('duas-0001'))); process.exit(); })"], { cwd: raiz, env: { ...process.env, HOME: c }, encoding: 'utf8' }));
  const a = onde(); assert.equal(a.pasta, pasta); assert.match(a.conta, /\.claude-[bc]$/); assert.equal(a.livre, false);      // a principal não tem a conversa: nada de deixar por conta do lançador
  fs.symlinkSync('../.claude-b/projects', h('.claude')); assert.equal(onde().livre, true);
  // um login só, e a pasta de outro programa enxergando o mesmo histórico: vale a que tem login
  for (const x of ['.claude', '.claude-b']) fs.rmSync(path.join(c, x, '.credentials.json')); fs.symlinkSync('../.claude-b/projects', h('.claude-programa'));
  const um = onde(); assert.match(um.conta, /\.claude-c$/); assert.equal(um.livre, false);
});
test('a conferência final roda colada na abertura: se o bot começou, nenhum terminal nasce', () => {
  const c = path.join(tmp, 'contas'), soq = SOQ + '-n';
  const r = execFileSync('node', ['-e', "import('./fontes.mjs').then(async (m) => { await m.reabrir({ id: 'duas-0001', nome: 'x', ...await m.acharConversa('duas-0001') }, async () => { throw new m.Aviso('começou agora'); }).catch((e) => console.log(e.message)); process.exit(); })"], { cwd: raiz, env: { ...process.env, HOME: c, MOSAICO_TMUX: soq }, encoding: 'utf8' });
  assert.equal(r.trim(), 'começou agora'); assert.throws(() => execFileSync('tmux', ['-L', soq, 'list-sessions'], { stdio: 'ignore' }));
});
