// Aceitar sugestão com um "claude" de mentira, casa e tmux próprios: o "1 ok" só chega se a pergunta for a mesma que a pessoa leu.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';

const raiz = path.resolve(import.meta.dirname, '..'), PORTA = 8789, U = `http://127.0.0.1:${PORTA}`, SOQ = `mosaico-aceitar-${process.pid}`;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mosaico-aceitar-')), casa = path.join(tmp, 'casa'), estado = path.join(tmp, 'e');
const ate = async (f, ms = 8000) => { for (const t = Date.now(); Date.now() - t < ms;) { const r = await f(); if (r) return r; await new Promise((x) => setTimeout(x, 100)); } throw new Error('passou do tempo'); };
let srv; after(() => { srv?.kill(); try { execFileSync('tmux', ['-L', SOQ, 'kill-server'], { stdio: 'ignore' }); } catch { /* já fechou */ } fs.rmSync(tmp, { recursive: true, force: true }); });

// desenha o arquivo "tela" e a caixa; grava o que recebe; redesenha quando a tela muda
const FALSO = `const fs = require('fs'), T = ${JSON.stringify(tmp)}, R = '─'.repeat(60); let t = '', antes = '';
fs.writeFileSync('${casa}/.claude/sessions/' + process.pid + '.json', JSON.stringify({ pid: process.pid, sessionId: 'sessao-0001', cwd: process.cwd(), name: 'Teste', kind: 'interactive', entrypoint: 'cli', status: 'idle' }));
const des = () => process.stdout.write('\\x1b[2J\\x1b[H' + (antes + '\\n\\n' + R + '\\n❯\\u00a0' + t + '\\n' + R + '\\n  rodapé').replace(/\\n/g, '\\r\\n'));
process.stdin.setRawMode(true); process.stdout.write('\\x1b[?2004h'); setInterval(() => { const x = fs.readFileSync(T + '/tela', 'utf8'); if (x !== antes) { antes = x; des(); } }, 50);
process.stdin.on('data', (d) => { d = String(d); const c = /\\x1b\\[200~([\\s\\S]*?)\\x1b\\[201~/.exec(d); if (c) t += c[1]; else if (d === '\\r') { fs.appendFileSync(T + '/recebeu', t + '\\n'); t = ''; } des(); });`;
const quadro = (...l) => fs.writeFileSync(path.join(tmp, 'tela'), `❯ vai\n\n⏺ Feito.\n\n${l.map(([n, x, q = 'qual título?']) => `  P${n}: Sua resposta ${n}: ${q}\n  ⏸ PARO E ESPERO a resposta ${n}: parado. RESPONDA, estou esperando. Para aceitar o\n  padrão (${x}), digite: ${n} ok`).join('\n\n')}\n\n  ! Situação (17:40): NÃO feche o terminal`);

test('um clique responde "1 ok"; pergunta trocada, número errado, outra conversa ou mais de uma pergunta não passam', async () => {
  for (const d of [estado, path.join(casa, '.claude/sessions'), path.join(tmp, 'p/projeto-a')]) fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(tmp, 'falso.cjs'), FALSO); fs.writeFileSync(path.join(tmp, 'recebeu'), ''); quadro([1, 'publicar com o primeiro']);
  srv = spawn('node', ['servidor.mjs'], { cwd: raiz, stdio: 'inherit', env: { ...process.env, HOME: casa, CLAUDE_CONFIG_DIR: '', MOSAICO_BOTS: '', MOSAICO_CLAUDE: `${process.execPath} ${path.join(tmp, 'falso.cjs')}`, MOSAICO_PORTA: PORTA, MOSAICO_REDE: 'local', MOSAICO_ABAS: '0', MOSAICO_TMUX: SOQ, MOSAICO_ESTADO: estado, MOSAICO_PROJETOS: path.join(tmp, 'p') } });
  await ate(() => fetch(U).then((r) => r.ok, () => false));
  assert.equal((await fetch(U + '/api/aceitar', { method: 'POST', headers: { Origin: U }, body: '{}' })).status, 401);
  const entrada = await fetch(U + '/entrar', { method: 'POST', headers: { Origin: U }, body: JSON.stringify({ codigo: fs.readFileSync(path.join(estado, 'codigo'), 'utf8') }) });
  const cab = { Origin: U, Cookie: entrada.headers.get('set-cookie').split(';')[0] }, pede = (rota, corpo) => fetch(U + rota, { method: 'POST', headers: cab, body: JSON.stringify(corpo) });
  const { id } = await (await pede('/api/novo', { projeto: 'projeto-a', tipo: 'claude' })).json();
  const cartao = () => fetch(U + '/api/estado', { headers: cab }).then((r) => r.json()).then((e) => e.cartoes.find((c) => c.id === id)), recebeu = () => fs.readFileSync(path.join(tmp, 'recebeu'), 'utf8');
  const c = await ate(async () => { const x = await cartao(); return x?.sugestao && x; }); assert.equal(c.estado, 'esperando');
  const { chave, ...visto } = c.sugestao; assert.deepEqual(visto, { itens: [{ n: 1, texto: 'publicar com o primeiro' }], sozinha: true });
  const certo = { id, sid: c.sid, chave }, espera = (f) => ate(async () => { const s = (await cartao()).sugestao; return s && f(s) && s; }), erro = async (rota, corpo) => { const r = await pede(rota, corpo); assert.equal(r.status, 409); return (await r.json()).erro; };
  for (const x of [{ chave: 'outra' }, { chave: '' }, { chave: undefined }, { chave: 1 }, { sid: 'sessao-9999' }, { id: 't:nao-existe' }]) await erro('/api/aceitar', { ...certo, ...x });
  // outra pergunta com a mesma sugestão: nem o clique, nem a resposta já escrita em Enviar instrução
  quadro([1, 'publicar com o primeiro', 'apago o antigo?']); await espera((s) => s.chave !== chave);
  assert.match(await erro('/api/aceitar', certo), /A pergunta mudou/); assert.match(await erro('/api/instruir', { ...certo, texto: '1 ok' }), /A pergunta mudou/);
  quadro([1, 'publicar com o primeiro'], [2, 'sim']); const duas = await espera((s) => s.itens.length === 2); assert.match(await erro('/api/aceitar', { ...certo, chave: duas.chave }), /mais de uma/);
  assert.equal(recebeu(), '');
  assert.equal((await pede('/api/instruir', { ...certo, chave: duas.chave, texto: '1 ok, 2 não' })).status, 200);
  // a tela demora a mudar depois do envio: o segundo clique, de qualquer aba, não repete
  quadro([1, 'publicar com o primeiro']); await espera((s) => s.chave === chave);
  const dois = await Promise.all([1, 2].map(() => pede('/api/aceitar', certo))); assert.deepEqual(dois.map((r) => r.status).sort(), [200, 409]);
  assert.match(await erro('/api/aceitar', certo), /já foi respondida/); assert.equal(recebeu(), '1 ok, 2 não\n1 ok\n');
});
