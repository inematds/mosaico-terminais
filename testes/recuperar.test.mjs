// Uma queda de mentira: casa, tmux e "claude" próprios. Não toca nas conversas do dono.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { criarRecuperacao } from '../recuperar.mjs';

const raiz = path.resolve(import.meta.dirname, '..'), PORTA = 8797, U = `http://127.0.0.1:${PORTA}`, SOQ = `mosaico-queda-${process.pid}`;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mosaico-queda-')), casa = path.join(tmp, 'casa'), estado = path.join(tmp, 'e');
const tmux = (...a) => execFileSync('tmux', ['-L', SOQ, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const ate = async (f, ms = 8000) => { for (const t = Date.now(); Date.now() - t < ms;) { const r = await f(); if (r) return r; await new Promise((x) => setTimeout(x, 100)); } throw new Error('passou do tempo'); };
const filhos = [];
/** Servidor tmux que nasceu de uma aba em outra conta, como depois de um reinício. */
const tmuxSujo = () => execFileSync('tmux', ['-L', SOQ, 'new-session', '-d', '-s', 'aba', 'sleep 60'], { env: { ...process.env, CLAUDE_CONFIG_DIR: '/conta/errada', CLAUDE_CONTA_AUTO: '/conta/errada', CC_CONTA_FORCE: 'errada' } });
after(() => { for (const f of filhos) f.kill(); try { tmux('kill-server'); } catch { /* já fechou */ } fs.rmSync(tmp, { recursive: true, force: true }); });

test('só o reinício da máquina transforma as abertas em caídas', () => {
  const d = path.join(tmp, 'u'); fs.mkdirSync(d); let t = 1e6; const c = (id) => ({ id: id.repeat(8), nome: id, pasta: '/p', conta: '/c' }), ids = (r) => r.ver().map((x) => x.nome);
  const a = criarRecuperacao(d, 'b1', () => t); a.anotar([c('a'), c('b'), c('c')]);
  t += 61_000; a.anotar([c('a'), c('b')]);     // c foi fechada há mais de um minuto: não volta
  t += 5_000; a.anotar([c('a')]);              // b sumiu agora mesmo (desligamento em curso): volta
  assert.deepEqual(ids(criarRecuperacao(d, 'b1', () => t)), []);
  const b = criarRecuperacao(d, 'b2', () => t); assert.deepEqual(ids(b).sort(), ['a', 'b']);
  b.anotar([c('a'), c('d')]); assert.deepEqual(ids(b), ['b']);        // reaberta por fora sai da lista
  assert.deepEqual(ids(criarRecuperacao(d, 'b3', () => t)).sort(), ['a', 'b', 'd']);   // segunda queda não perde a primeira
  b.esquecer(); assert.deepEqual(ids(b), []);
  fs.writeFileSync(path.join(d, 'abertas.json'), '{"abertas":1'); assert.deepEqual(ids(criarRecuperacao(d, 'b4')), []);
  fs.writeFileSync(path.join(d, 'abertas.json'), JSON.stringify({ inicio: 'x', abertas: [null, 7, { id: 'curto' }, { id: 'e'.repeat(8) }, c('f')], caidas: [null] })); assert.deepEqual(ids(criarRecuperacao(d, 'b5')), ['f']);
});

test('cai, volta, mostra a lista e reabre a conversa certa, na conta certa, uma vez só', async () => {
  const pasta = path.join(tmp, 'p/projeto-a'), outra = path.join(casa, '.claude-outra'); fs.mkdirSync(pasta, { recursive: true });
  const sessao = (conta, id, extra = {}) => {
    const p = spawn('sleep', ['60']); filhos.push(p);
    fs.mkdirSync(path.join(conta, 'sessions'), { recursive: true });
    const h = path.join(conta, 'projects', pasta.replace(/[^A-Za-z0-9]/g, '-')); fs.mkdirSync(h, { recursive: true });
    if (!extra.vazia) fs.writeFileSync(path.join(h, id + '.jsonl'), '{}\n');
    fs.writeFileSync(path.join(conta, 'sessions', p.pid + '.json'), JSON.stringify({ pid: p.pid, sessionId: id, cwd: pasta, name: 'Conversa ' + id.slice(0, 3), kind: 'interactive', entrypoint: 'cli', status: 'busy', ...extra }));
    return p;
  };
  const ps = [sessao(path.join(casa, '.claude'), 'aaaa-1111'), sessao(outra, 'bbbb-2222', { status: 'idle' }), sessao(outra, 'cccc-3333', { entrypoint: 'sdk-cli' }), sessao(outra, 'dddd-4444', { vazia: true })];
  const falso = path.join(tmp, 'claude-falso.sh'); 
  // registra a sessão como o Claude faz; com o arquivo "quebra" ao lado, falha sem registrar
  fs.writeFileSync(falso, `echo "ABRI $* conta=\${CLAUDE_CONFIG_DIR:-padrao} auto=$CLAUDE_CONTA_AUTO"
[ -e ${tmp}/quebra ] && exit 1
echo "{\\"pid\\":$$,\\"sessionId\\":\\"$2\\",\\"cwd\\":\\"$PWD\\",\\"kind\\":\\"interactive\\",\\"entrypoint\\":\\"cli\\",\\"status\\":\\"idle\\"}" > "\${CLAUDE_CONFIG_DIR:-${casa}/.claude}/sessions/$$.json"
sleep 30; :
`);
  tmuxSujo();
  const subir = async (inicio) => {
    const s = spawn('node', ['servidor.mjs'], { cwd: raiz, stdio: 'inherit', env: { ...process.env, HOME: casa, CLAUDE_CONFIG_DIR: '', MOSAICO_CLAUDE: `bash ${falso}`, MOSAICO_INICIO: inicio, MOSAICO_ESPERA: '2500', MOSAICO_PORTA: PORTA, MOSAICO_REDE: 'local', MOSAICO_ABAS: '0', MOSAICO_TMUX: SOQ, MOSAICO_ESTADO: estado, MOSAICO_PROJETOS: path.join(tmp, 'p') } });
    filhos.push(s); await ate(() => fetch(U).then((r) => r.ok, () => false)); return s;
  };
  let srv = await subir('boot-1');
  await ate(() => { try { return JSON.parse(fs.readFileSync(path.join(estado, 'abertas.json'))).abertas.length === 2; } catch { return false; } });
  srv.kill('SIGKILL'); for (const p of ps) p.kill(); await ate(() => fetch(U).then(() => false, () => true));
  srv = await subir('boot-2');
  const semLogin = await fetch(U + '/api/recuperar', { method: 'POST', headers: { Origin: U }, body: '{"id":"aaaa-1111"}' }); assert.equal(semLogin.status, 401);
  const entrada = await fetch(U + '/entrar', { method: 'POST', headers: { Origin: U }, body: JSON.stringify({ codigo: fs.readFileSync(path.join(estado, 'codigo'), 'utf8') }) });
  const cab = { Origin: U, Cookie: entrada.headers.get('set-cookie').split(';')[0] };
  const caidas = () => fetch(U + '/api/estado', { headers: cab }).then((r) => r.json()).then((j) => j.caidas), pede = (rota, corpo) => fetch(U + rota, { method: 'POST', headers: cab, body: JSON.stringify(corpo) });
  assert.deepEqual((await caidas()).map((c) => [c.id, c.projeto, c.conta, c.trabalhando]).sort(), [['aaaa-1111', 'projeto-a', 'principal', true], ['bbbb-2222', 'projeto-a', 'outra', false]]);
  assert.equal((await pede('/api/recuperar', { id: 'nao-existe' })).status, 409);
  const dois = await Promise.all([1, 2].map(() => pede('/api/recuperar', { id: 'bbbb-2222' }))); assert.deepEqual(dois.map((r) => r.status).sort(), [200, 409]);
  const { id } = await dois.find((r) => r.status === 200).json(); assert.match(id, /^t:Conversa-bbb-/);
  const tela = await ate(() => { const t = tmux('capture-pane', '-p', '-J', '-t', `=${id.slice(2)}:`); return t.includes('ABRI') && t; });
  assert.ok(tela.includes(`ABRI --resume bbbb-2222 conta=${outra} auto=mosaico`), tela); assert.equal(tmux('list-sessions').trim().split('\n').length, 2);
  fs.renameSync(pasta, pasta + '-x'); assert.equal((await pede('/api/recuperar', { id: 'aaaa-1111' })).status, 409);
  assert.deepEqual((await caidas()).map((c) => c.id), ['aaaa-1111']);         // deu errado: continua na lista
  fs.renameSync(pasta + '-x', pasta); fs.writeFileSync(path.join(tmp, 'quebra'), '');
  const ruim = await pede('/api/recuperar', { id: 'aaaa-1111' }); assert.equal(ruim.status, 409); assert.match((await ruim.json()).erro, /não confirmou.*--resume aaaa-1111/);
  assert.deepEqual((await caidas()).map((c) => c.id), ['aaaa-1111']);         // o terminal abriu, mas o Claude não: continua na lista
  fs.rmSync(path.join(tmp, 'quebra')); const boa = await pede('/api/recuperar', { id: 'aaaa-1111' }); assert.equal(boa.status, 200);
  assert.ok(tmux('capture-pane', '-p', '-J', '-t', `=${(await boa.json()).id.slice(2)}:`).includes('conta=padrao auto=mosaico')); assert.deepEqual(await caidas(), []);
  assert.equal((await pede('/api/esquecer', {})).status, 200); assert.deepEqual(await caidas(), []);
});
