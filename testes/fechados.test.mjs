// Fechar sozinho e a lista Fechados, com casa, tmux e "claude" próprios. Não toca nos terminais do dono.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { criarFechados, criarPrazos } from '../fechados.mjs';
import { configEtiquetas, criarResumo, lerHistoricos, linkDe } from '../historico.mjs';
import { temInterrogacao } from '../logica.mjs';
import { criarRecuperacao } from '../recuperar.mjs';

const raiz = path.resolve(import.meta.dirname, '..'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mosaico-fechados-'));
const pasta = (n) => { const d = path.join(tmp, n); fs.mkdirSync(d, { recursive: true }); return d; };
const filhos = [], SOQ = `mosaico-fecha-${process.pid}`, tmux = (...a) => execFileSync('tmux', ['-L', SOQ, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
after(() => { for (const f of filhos) f.kill('SIGKILL'); try { tmux('kill-server'); } catch { /* já fechou */ } fs.rmSync(tmp, { recursive: true, force: true }); });

test('prazo: conta de quando foi visto, recomeça no OK e nunca fecha de uma vez ao ligar', () => {
  let t = 1e9; const d = pasta('u1'), P = { fecharComOk: 30, fecharSemOk: 120 }, min = 60_000, abre = () => criarPrazos(d, { agora: () => t });
  const c = (mais) => ({ id: 't:a', sid: 'aaaa-1111', tipo: 'tmux', estado: 'pronto', desde: 5, ...mais }), ve = (p, x, pr = P) => { p.aplicar([x], pr); return x; };
  let p = abre(); assert.equal(ve(p, c()).fechaEm, t + 120 * min);      // parado desde sempre (desde: 5): o prazo começa agora
  t += 50 * min; const ok = ve(p, c({ estado: 'fechar' })); assert.equal(ok.fechaEm, t + 30 * min); assert.deepEqual(p.vencidos([ok]), []);
  t += 31 * min; assert.equal(p.vencidos([ve(p, c({ estado: 'fechar' }))]).length, 1);
  p = abre(); assert.equal(ve(p, c({ estado: 'fechar' })).fechaEm, t + 5 * min);   // serviço reiniciou com o prazo vencido: ainda dá a folga
  for (const x of [{ prioridade: true }, { tipo: 'rdp' }, { sid: null }, ...['esperando', 'trabalhando', 'fundo', 'depois', 'parado', 'livre'].map((estado) => ({ estado }))]) assert.equal(ve(abre(), c({ estado: 'fechar', ...x })).fechaEm, undefined, JSON.stringify(x));
  assert.equal(ve(p, c(), {}).fechaEm, undefined);                       // desligado
  assert.equal(ve(p, c({ desde: 6 })).fechaEm, t + 120 * min);           // trabalhou e parou de novo
  t += 300 * min; p.recomecar(); assert.equal(ve(p, c({ desde: 6 })).fechaEm, t + 120 * min);   // mudou o prazo: todos recomeçam
});

test('manter aberto: vale no OK e depois de reiniciar, e acaba quando volta a trabalhar', () => {
  let t = 1e9; const d = pasta('u2'), P = { fecharComOk: 10, fecharSemOk: 10 }, c = (mais) => ({ id: 't:a', sid: 'aaaa-1111', tipo: 'tmux', estado: 'pronto', desde: 5, ...mais });
  const p = criarPrazos(d, { agora: () => t }), ve = (q, x) => { q.aplicar([x], P); return x; };
  ve(p, c()); p.manter(c(), true); assert.equal(ve(p, c()).mantido, true); assert.equal(ve(p, c({ estado: 'fechar' })).mantido, true);
  const q = criarPrazos(d, { agora: () => t }); assert.equal(ve(q, c({ estado: 'fechar' })).mantido, true); assert.equal(ve(q, c({ estado: 'fechar' })).fechaEm, undefined);
  q.manter(c({ estado: 'fechar' }), false); assert.equal(ve(q, c({ estado: 'fechar' })).fechaEm, t + 10 * 60_000);
  q.manter(c(), true); ve(q, c({ estado: 'trabalhando' })); assert.equal(ve(q, c({ desde: 9 })).mantido, undefined);
});

test('lista: grava antes de valer, não repete, e quem reabriu sai', () => {
  const d = pasta('u3'), x = (id, em, mais) => ({ id: id.repeat(8), nome: id, pasta: '/p', conta: '/c', em, quem: 'voce', visto: true, proc: '1:1', ...mais }), f = criarFechados(d), nomes = (l = f) => l.tudo().map((y) => y.nome).join('');
  f.registrar(x('a', 1)); f.registrar(x('b', 2, { quem: 'automatico', visto: false })); f.registrar(x('a', 3)); assert.equal(nomes(), 'ab');
  f.completar('b'.repeat(8), { ficou: 'Terminei: tudo', pergunta: null, lido: true }); assert.equal(f.achar('b'.repeat(8)).ficou, 'Terminei: tudo'); assert.equal('pergunta' in f.achar('b'.repeat(8)), false);
  f.semear([x('b', 9, { quem: 'antes' }), x('c', 0, { quem: 'antes' })]); assert.equal(nomes(), 'abc'); assert.equal(f.semeado(), true); assert.equal(f.achar('b'.repeat(8)).quem, 'automatico');
  f.visto('b'.repeat(8)); assert.equal(f.achar('b'.repeat(8)).visto, true);
  f.abertas([{ id: 'a'.repeat(8), proc: '1:1' }]); assert.equal(nomes(), 'abc');       // o mesmo processo: ainda está fechando
  f.abertas([{ id: 'a'.repeat(8), proc: '2:2' }]); assert.equal(nomes(criarFechados(d)), 'bc');
  assert.throws(() => f.registrar({ id: 'curto' })); assert.throws(() => f.registrar(x('d', 4, { quem: 'outro' })));
  fs.chmodSync(d, 0o500); try { if (process.getuid()) { assert.throws(() => f.registrar(x('e', 9))); assert.equal(nomes(), 'bc'); } } finally { fs.chmodSync(d, 0o700); }
  fs.writeFileSync(path.join(d, 'fechados.json'), '{"itens":[null,{"id":"x"}],"semeado":1}'); assert.equal(nomes(criarFechados(d)), ''); assert.equal(criarFechados(d).semeado(), false);
});

test('por fora: some com a máquina de pé é fechamento; num reinício, não', () => {
  let t = 1e6; const d = pasta('u4'), c = (id) => ({ id: id.repeat(8), proc: '7:7', nome: id, pasta: '/p', conta: '/c' }), nomes = (l) => l.map((x) => x.nome);
  const a = criarRecuperacao(d, 'b1', () => t); const passa = (r, l) => { const s = r.sumidas(l); r.anotar(l); return s; }; assert.deepEqual(passa(a, [c('a'), c('b')]), []);
  t += 20_000; assert.deepEqual(passa(a, [c('b')]), []);                 // pode ser o Trazer para cá: espera um minuto
  t += 45_000; assert.deepEqual(nomes(a.sumidas([c('b')])), ['a']);   // não deu para guardar: continua lá
  const s = passa(a, [c('b')]); assert.deepEqual(nomes(s), ['a']); assert.equal(s[0].proc, '7:7'); assert.deepEqual(passa(a, [c('b')]), []);
  t += 59_999; const agora = t; assert.deepEqual(a.sumidas([], agora), []); t += 5; a.anotar([], agora); assert.deepEqual(nomes(a.sumidas([])), ['b']);   // venceu o minuto entre os dois: não se perde
  assert.deepEqual(criarRecuperacao(d, 'b2', () => t + 9e5).sumidas([]), []);
});

test('resumo do histórico: pedido, como ficou, pergunta, links, etiquetas, portas e vigias', () => {
  const cfg = path.join(pasta('u5'), 'e.json'), lista = path.join(tmp, 'u5/lista.txt'); fs.writeFileSync(lista, 'x /projeto-a/ y');
  fs.writeFileSync(cfg, JSON.stringify({ vigias: 'vigia\\.py.*--add', etiquetas: [{ nome: 'bot', resultado: 'HTTP 200' }, { nome: 'site', arquivo: lista, contem: '/{projeto}/' }, { nome: 'nao', comando: 'nunca' }, { nome: 'ruim', resultado: '(' }, { nome: '<b>' }, null] }));
  const r = criarResumo(configEtiquetas(cfg), new Set(['meu-vigia', 'outro'])), l = (o) => r.linha(JSON.stringify(o)), eu = (content, mais) => l({ type: 'user', cwd: '/p/projeto-a', timestamp: '2027-01-01T10:00:00Z', message: { content }, ...mais }), ele = (content, mais) => l({ type: 'assistant', timestamp: '2027-01-01T11:00:00Z', message: { model: 'm', content, usage: { input_tokens: 2, cache_read_input_tokens: 150_000, cache_creation_input_tokens: 1000, output_tokens: 500 } }, ...mais });
  eu('publica o vídeo'); eu('aviso do sistema', { isMeta: true }); eu('<command-name>/x</command-name>'); eu('de um agente', { isSidechain: true });
  ele([{ type: 'tool_use', id: 't1', name: 'Bash', input: { command: 'vigia.py --add p --nome meu-vigia; curl localhost:4321' } }, { type: 'tool_use', id: 't2', name: 'Read', input: { file_path: '/x' } }]);
  eu([{ type: 'tool_result', tool_use_id: 't1', content: [{ type: 'text', text: 'ok HTTP 200' }] }]); ele([{ type: 'tool_use', id: 't3', name: 'Bash', input: { command: 'vigia.py --status outro' } }]);
  ele([{ type: 'text', text: 'Veja https://youtu.be/abc, https://docs.exemplo.com/x e /p/projeto-a/fim.mp4.\n\n```diff\n- Terminei: vídeo no ar\n! Sua resposta: publico no outro canal?\n+ Situação (11:00): pode fechar o terminal\n```' }]);
  ele([{ type: 'text', text: 'No response requested.' }], { message: { model: '<synthetic>', content: [{ type: 'text', text: 'No response requested.' }] } }); r.linha('{quebrada'); l({ type: 'ai-title', aiTitle: 'Meu título' });
  const f = r.fim();
  assert.equal(f.nome, 'Meu título'); assert.equal(f.pediu, 'publica o vídeo'); assert.equal(f.mensagens, 1); assert.equal(f.ficou, 'Terminei: vídeo no ar'); assert.equal(f.falhou, false); assert.equal(f.pergunta, 'publico no outro canal?'); assert.equal(f.modelo, 'm'); assert.equal(f.ctxTokens, 151_502);
  assert.deepEqual(f.etiquetas, ['bot', 'site']); assert.deepEqual(f.portas, [4321]); assert.deepEqual(f.vigias, ['meu-vigia']); assert.deepEqual(f.links.map((x) => x.em).sort(), ['/p/projeto-a/fim.mp4', 'https://youtu.be/abc']); assert.equal(f.fim - f.inicio, 3_600_000);
  const g = criarResumo(); g.linha(JSON.stringify({ type: 'assistant', message: { content: [{ type: 'text', text: '/a/' + 'x'.repeat(100_000) + '.mp4' }] } })); assert.ok(JSON.stringify(g.fim()).length < 2000);
  for (const u of ['javascript:alert(1)', 'https://a:b@youtu.be/x', 'https://exemplo.com/', 'x']) assert.equal(linkDe(u), null, u);
});

test('disco cheio ao guardar o resumo vira erro tratado, e não queda do painel', async () => {
  const arq = path.join(pasta('u6'), 'x.jsonl'); fs.writeFileSync(arq, '{"type":"user","message":{"content":"oi"}}\n');
  await assert.rejects(lerHistoricos({ conversas: [{ id: 'a', arq }, { id: 'b', arq }] }, () => { throw new Error('ENOSPC'); }), /ENOSPC/);
});
test('pergunta sem rótulo: linha que termina em "?" na última resposta', () => {
  const t = (x) => `⏺ antiga?\n\n❯ vai\n\n⏺ ${x}\n\n${'─'.repeat(20)}\n❯ \n${'─'.repeat(20)}`;
  assert.equal(temInterrogacao(t('Quer que eu publique?… Pode fechar o terminal.')), true); assert.equal(temInterrogacao(t('Quer que eu publique? Pode fechar o terminal.')), true); assert.equal(temInterrogacao(t('Quer que eu publique?\n  Pode fechar o terminal.')), true); assert.equal(temInterrogacao(t('Abra site.com/?a=1 agora. Pode fechar o terminal.')), false);
});

test('de verdade: fecha no prazo com OK, segura o que não pode fechar, anota quem fechou e reabre', async () => {
  const PORTA = 8793, U = `http://127.0.0.1:${PORTA}`, casa = pasta('casa'), proj = pasta('p/projeto-a'), estado = path.join(tmp, 'e'), conta = path.join(casa, '.claude');
  const hist = path.join(conta, 'projects', proj.replace(/[^A-Za-z0-9]/g, '-')); fs.mkdirSync(hist, { recursive: true }); pasta('casa/.claude/sessions');
  const ate = async (f, ms = 12000) => { for (const t = Date.now(); Date.now() - t < ms;) { const r = await f(); if (r) return r; await new Promise((x) => setTimeout(x, 80)); } throw new Error('passou do tempo: ' + f); };
  const linhasDe = (id, fala) => ['{"type":"user","entrypoint":"cli","cwd":' + JSON.stringify(proj) + ',"timestamp":"2027-01-01T10:00:00Z","message":{"content":"faz ' + id + '"}}', JSON.stringify({ type: 'assistant', timestamp: '2027-01-01T10:05:00Z', message: { model: 'm', content: [{ type: 'text', text: fala }] } })].join('\n') + '\n';
  // um "claude" que se registra, mostra a tela de quem terminou e espera
  const falso = path.join(tmp, 'claude-falso.sh'), T = '─'.repeat(40);
  fs.writeFileSync(falso, `while [ -e ${tmp}/lento ]; do sleep 0.2; done; id=$1; [ "$1" = --resume ] && id=$2; fala="\${FALA:-Terminei: $id. Pode fechar o terminal.}"
echo "{\\"pid\\":$$,\\"sessionId\\":\\"$id\\",\\"cwd\\":\\"$PWD\\",\\"name\\":\\"Conversa $id\\",\\"kind\\":\\"interactive\\",\\"entrypoint\\":\\"cli\\",\\"status\\":\\"\${ST:-idle}\\",\\"statusUpdatedAt\\":5}" > "${conta}/sessions/$$.json"
printf '\\n⏺ %s\\n\\n${T}\\n❯ %s\\n${T}\\n  pe\\n' "$fala" "$CAIXA"
sleep 300; :
`);
  const abre = (id, amb = {}) => { fs.writeFileSync(path.join(hist, id + '.jsonl'), linhasDe(id, amb.FALA || `Terminei: ${id}. Pode fechar o terminal.`)); tmux('new-session', '-d', '-s', id, '-c', proj, '-x', '100', '-y', '20', ...Object.entries(amb).flatMap(([k, v]) => ['-e', `${k}=${v}`]), `bash ${falso} ${id}`); };
  fs.writeFileSync(path.join(hist, 'velha-0000.jsonl'), linhasDe('velha-0000', 'Falhou: a velha')); fs.writeFileSync(path.join(hist, 'robo-00000.jsonl'), linhasDe('robo-00000', 'x').replace('"cli"', '"sdk-cli"'));
  abre('comok-111'); abre('semok-222'); abre('prio-3333'); abre('manter-44'); abre('texto-555', { CAIXA: 'rascunho meu' }); abre('pergunta-6', { FALA: 'Sua resposta: faço? Pode fechar o terminal.' }); abre('fundo-7777', { ST: 'shell' }); abre('tela-88888'); abre('dois-99999'); abre('manual-aa'); abre('porta-bbb'); abre('solta-cccc', { FALA: 'Quer que eu publique?\n  Pode fechar o terminal.' });
  tmux('split-window', '-d', '-t', '=dois-99999:', 'sleep 300');
  const srv = spawn('node', ['servidor.mjs'], { cwd: raiz, stdio: 'inherit', env: { ...process.env, HOME: casa, CLAUDE_CONFIG_DIR: '', MOSAICO_ETIQUETAS: '', MOSAICO_VIGIAS: '', MOSAICO_ENDERECOS: '', MOSAICO_MINUTO: '150', MOSAICO_CLAUDE: `bash ${falso}`, MOSAICO_INICIO: 'b', MOSAICO_ESPERA: '3000', MOSAICO_PORTA: PORTA, MOSAICO_REDE: 'local', MOSAICO_ABAS: '0', MOSAICO_TMUX: SOQ, MOSAICO_ESTADO: estado, MOSAICO_PROJETOS: path.join(tmp, 'p') } });
  filhos.push(srv); await ate(() => fetch(U).then((r) => r.ok, () => false));
  const entrada = await fetch(U + '/entrar', { method: 'POST', headers: { Origin: U }, body: JSON.stringify({ codigo: fs.readFileSync(path.join(estado, 'codigo'), 'utf8') }) });
  const cab = { Origin: U, Cookie: entrada.headers.get('set-cookie').split(';')[0] }, pede = (rota, corpo) => fetch(U + rota, { method: 'POST', headers: cab, body: JSON.stringify(corpo) }), le = (rota) => fetch(U + rota, { headers: cab }).then((r) => r.json());
  const cartao = async (id) => (await le('/api/estado')).cartoes.find((c) => c.id === 't:' + id), vivos = () => tmux('list-sessions', '-F', '#{session_name}').trim().split('\n').sort();
  assert.equal((await fetch(U + '/api/fechados')).status, 401);
  // de fábrica, desligado: nada fecha
  assert.equal((await cartao('comok-111')).estado, 'pronto'); assert.equal((await cartao('comok-111')).fechaEm, undefined); await new Promise((r) => setTimeout(r, 1000)); assert.equal(vivos().length, 12);
  assert.equal((await pede('/api/preferencias', { fecharComOk: 7 })).status, 409);
  // segura: prioridade, manter aberto, aberto numa tela (um cliente anexado), servidor rodando dentro
  await pede('/api/prioridade', { id: 't:prio-3333', sim: true }); await pede('/api/manter', { id: 't:manter-44', sim: true });
  filhos.push(spawn('script', ['-qc', `tmux -L ${SOQ} attach -t =tela-88888`, '/dev/null'], { stdio: 'ignore', env: { ...process.env, TERM: 'xterm' } })); await ate(() => tmux('list-clients').trim());
  tmux('kill-session', '-t', '=porta-bbb'); await new Promise((r) => setTimeout(r, 200));
  tmux('new-session', '-d', '-s', 'porta-bbb', '-c', proj, '-x', '100', '-y', '20', `node -e "require('net').createServer().listen(0,'127.0.0.1')" & bash ${falso} porta-bbb`); tmux('kill-session', '-t', '=manter-44'); tmux('new-session', '-d', '-s', 'comando-d', '-c', proj, '-x', '100', '-y', '20', `sleep 200 & bash ${falso} comando-d`); abre('manter-44'); await ate(() => cartao('comando-d').then((c) => c?.estado === 'pronto')); await ate(() => cartao('manter-44').then((c) => c?.estado === 'pronto')); await pede('/api/manter', { id: 't:manter-44', sim: true }); await ate(() => cartao('porta-bbb').then((c) => c?.estado === 'pronto'));
  // encerrado pelo dono
  const dobro = await Promise.all([1, 2].map(() => pede('/api/encerrar', { id: 't:manual-aa' }))); assert.ok(dobro.some((x) => x.status === 200)); assert.ok(!vivos().includes('manual-aa'));
  assert.notEqual((await pede('/api/encerrar', { id: 't:manual-aa' })).status, 200);   // e de novo, com ele já fechado
  await ate(async () => (await le('/api/fechados')).itens.some((x) => x.id === 'manual-aa' && x.quem === 'voce'));
  for (const id of ['comok-111', 'prio-3333', 'texto-555', 'tela-88888', 'dois-99999', 'porta-bbb', 'manter-44', 'comando-d']) await pede('/api/ok', { id: 't:' + id });
  assert.equal((await pede('/api/preferencias', { fecharComOk: 10 })).status, 200);
  const c = await cartao('comok-111'); assert.equal(c.estado, 'fechar'); assert.ok(c.fechaEm > Date.now()); assert.equal((await cartao('semok-222')).fechaEm, undefined);
  await ate(() => !vivos().includes('comok-111')); await ate(async () => (await cartao('porta-bbb')).naoFecha && (await cartao('dois-99999')).naoFecha && (await cartao('tela-88888')).naoFecha && (await cartao('texto-555')).naoFecha && (await cartao('comando-d')).naoFecha);
  assert.deepEqual(await Promise.all(['texto-555', 'tela-88888', 'dois-99999', 'porta-bbb', 'comando-d'].map(async (i) => (await cartao(i)).naoFecha)), ['há um texto escrito e não enviado', 'está aberto numa tela', 'há outro painel aberto nele', 'há um servidor rodando nele', 'há um comando rodando nele']);
  await new Promise((r) => setTimeout(r, 1500)); assert.deepEqual(vivos(), ['comando-d', 'dois-99999', 'fundo-7777', 'manter-44', 'pergunta-6', 'porta-bbb', 'prio-3333', 'semok-222', 'solta-cccc', 'tela-88888', 'texto-555']);
  // sem OK, com o prazo próprio: entra como não visto
  await pede('/api/preferencias', { fecharSemOk: 10 }); await ate(() => !vivos().includes('semok-222')); assert.match((await ate(async () => { const c = await cartao('solta-cccc'); return c.naoFecha && c; })).naoFecha, /parece haver uma pergunta/);
  const lista = await ate(async () => { const r = await le('/api/fechados'); return !r.lendo && r.itens.length === 4 && r.itens.every((x) => x.lido) && r.itens; }), de = (id) => lista.find((x) => x.id === id);
  assert.deepEqual(['comok-111', 'semok-222', 'manual-aa', 'velha-0000'].map((i) => [de(i).quem, de(i).visto, de(i).reabre]), [['automatico', true, true], ['automatico', false, true], ['voce', true, true], ['antes', true, true]]);
  assert.equal(de('comok-111').pediu, 'faz comok-111'); assert.match(de('comok-111').ficou, /^Terminei: comok-111/); assert.equal(de('velha-0000').falhou, true); assert.equal(JSON.stringify(lista).includes(conta), false);
  assert.equal((await le('/api/estado')).fechados, 1); await pede('/api/fechado-visto', { id: 'semok-222' }); assert.equal((await le('/api/estado')).fechados, 0);
  // reabrir: volta à grade, parada, e sai da lista
  assert.equal((await pede('/api/reabrir', { id: 'nao-existe' })).status, 409); const volta = await pede('/api/reabrir', { id: 'comok-111' }); assert.equal(volta.status, 200, await volta.clone().text());
  assert.ok((await le('/api/estado')).cartoes.some((x) => x.sid === 'comok-111')); assert.equal((await le('/api/fechados')).itens.some((x) => x.id === 'comok-111'), false);
  // reabrir devagar: o Claude demora a se registrar, e o segundo clique não abre outro
  fs.writeFileSync(path.join(tmp, 'lento'), ''); const n = () => vivos().filter((x) => x.startsWith('Conversa-manual')).length;
  assert.equal((await pede('/api/reabrir', { id: 'manual-aa' })).status, 409); assert.equal(n(), 1); const de2 = await pede('/api/reabrir', { id: 'manual-aa' }); assert.equal(de2.status, 409); assert.match((await de2.json()).erro, /ainda está abrindo/); assert.equal(n(), 1);
  tmux('new-window', '-t', `=${vivos().find((x) => x.startsWith('Conversa-manual'))}:`, 'sleep 60'); assert.match((await (await pede('/api/reabrir', { id: 'manual-aa' })).json()).erro, /ainda está abrindo/); assert.equal(n(), 1); fs.rmSync(path.join(tmp, 'lento'));   // com outra janela na frente, também não
  // sem conseguir anotar, não fecha
  fs.chmodSync(estado, 0o500); try { if (process.getuid()) { assert.equal((await pede('/api/encerrar', { id: 't:fundo-7777' })).status, 500); assert.ok(vivos().includes('fundo-7777')); } } finally { fs.chmodSync(estado, 0o700); }
});
