// Enviar instrução: um tmux próprio com um Claude de mentira. Não toca nos terminais do dono.
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { promisify } from 'node:util';
import { ehOPedido, escrever, limparPedido } from '../instruir.mjs';
import { escritoNaCaixa } from '../logica.mjs';

const R = '─'.repeat(40), tela = (caixa, antes = '● Feito.') => `${antes}\n\x1b[2m${R}\x1b[0m\n${caixa}\n\x1b[2m${R}\x1b[0m\n  ⏵⏵ bypass permissions on`;
test('caixa do Claude: livre, sugestão apagada, rascunho e escolha aberta', () => {
  assert.equal(escritoNaCaixa(tela('\x1b[39m❯\u00a0')), '');
  assert.equal(escritoNaCaixa(tela('\x1b[39m❯\u00a0\x1b[2mfaz o playbook também\x1b[0m')), '');
  assert.equal(escritoNaCaixa(tela('\x1b[39m❯\u00a0\x1b[2;3mlinha um\n  linha dois\x1b[22m')), '');
  assert.equal(escritoNaCaixa(tela('\x1b[39m❯\u00a0rascunho meu')), 'rascunho meu');
  assert.equal(escritoNaCaixa(tela('❯\u00a0\x1b[38;2;200;2;90mcolorido\x1b[39m')), 'colorido');   // o 2 da cor não é "apagado"
  assert.equal(escritoNaCaixa(tela('❯\u00a0um\n  dois')), 'um\n  dois');
  for (const t of ['', '$ ls\n$ ', `${R}\n Bash command\n Do you want to proceed?\n ❯ 1. Yes\n   2. No`, `${R}\n❯ 1. Azul\n  2. Verde\n${R}\n Esc`, `${R}\n❯ sem fecho`]) assert.equal(escritoNaCaixa(t), null, t);
});
test('pedido: vazio, grande demais ou com tecla de controle é recusado', () => {
  const erro = (m) => { throw new Error(m); };
  assert.equal(limparPedido('  a\r\nb\t ', erro), 'a\nb');
  for (const t of [undefined, 7, '', ' \n ', 'x'.repeat(4001), 'a\x1b[A', 'a\x03']) assert.throws(() => limparPedido(t, erro));
});

test('só vale Enter se a caixa tem o pedido, e nada mais', () => {
  for (const c of ['faz isto agora', 'faz isto\n  agora', '[Pasted text #2 +9 lines]']) assert.ok(ehOPedido(c, 'faz isto agora'), c);
  for (const c of ['', null, 'isto agora', 'meu faz isto agora', 'faz isto agora mesmo', 'x [Pasted text #1]']) assert.ok(!ehOPedido(c, 'faz isto agora'), String(c));
});

const SOQ = `mosaico-instruir-${process.pid}`, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mos-ins-')), roda = promisify(execFile);
const env = { ...process.env, LANG: 'C.UTF-8' }; delete env.TMUX;
const tmux = async (...a) => (await roda('tmux', ['-u', '-L', SOQ, '-f', path.resolve(import.meta.dirname, '../deploy/tmux.conf'), ...a], { env })).stdout;
after(() => { try { execFileSync('tmux', ['-L', SOQ, 'kill-server'], { env, stdio: 'ignore' }); } catch { /* já fechou */ } fs.rmSync(tmp, { recursive: true, force: true }); });
// desenha a caixa, recebe colagem marcada e grava cada mensagem enviada; "menu" abre uma escolha quando chega texto
const FALSO = `const fs = require('fs'), [, , reg, modo, inicio = ''] = process.argv; let t = inicio, menu = modo === 'escolha';
const R = '─'.repeat(40), des = () => process.stdout.write('\\x1b[2J\\x1b[H' + (menu ? 'Pode?\\r\\n ❯ 1. Yes\\r\\n   2. No' : R + '\\r\\n❯\\u00a0' + (t ? t.replace(/\\n/g, '\\r\\n  ') : '\\x1b[2msugestão\\x1b[0m') + '\\r\\n' + R + '\\r\\n  rodapé'));
process.stdin.setRawMode(true); process.stdout.write('\\x1b[?2004h'); des();
process.stdin.on('data', (d) => { d = String(d); const c = /\\x1b\\[200~([\\s\\S]*?)\\x1b\\[201~/.exec(d);
  if (c) { if (modo === 'abre') menu = true; else t += (modo === 'junto' ? 'digitado por outro ' : '') + c[1].replace(/\\r/g, '\\n'); }
  else if (d === '\\r') { fs.appendFileSync(reg, JSON.stringify(menu ? 'APROVOU' : t) + '\\n'); t = ''; menu = false; } else fs.appendFileSync(reg, JSON.stringify('SOLTO ' + d) + '\\n');
  des(); });`;
fs.writeFileSync(path.join(tmp, 'falso.cjs'), FALSO);
async function abrir(nome, ...args) {
  const reg = path.join(tmp, nome); fs.writeFileSync(reg, '');
  const alvo = (await tmux('new-session', '-d', '-P', '-F', '#{pane_id}', '-s', nome, '-x', '100', '-y', '24', process.execPath, path.join(tmp, 'falso.cjs'), reg, ...args)).trim();
  for (let i = 0; i < 50 && !(await tmux('capture-pane', '-p', '-t', alvo)).includes('❯'); i++) await new Promise((r) => setTimeout(r, 100));
  return { alvo, enviados: () => fs.readFileSync(reg, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) };
}
const manda = (alvo, t) => escrever(tmux, alvo, t, (m) => { throw new Error(m); });
test('envia uma vez, inteiro, mesmo com a tela dividida, rolada ou com várias linhas', async () => {
  const a = await abrir('livre', 'normal');
  await tmux('set-buffer', '-b', 'do-dono', 'copiado antes');
  await manda(a.alvo, '-oi; $(rm x) "ação"\nsegunda linha');
  await tmux('split-window', '-t', a.alvo, 'cat'); await tmux('copy-mode', '-t', a.alvo);   // o outro painel fica ativo
  await manda(a.alvo, 'de novo');
  assert.deepEqual(a.enviados(), ['-oi; $(rm x) "ação"\nsegunda linha', 'de novo']);
  assert.equal((await tmux('list-buffers', '-F', '#{buffer_name}')).trim(), 'do-dono');
});
test('com rascunho, escolha aberta ou escolha que abre no meio, nada é enviado nem aprovado', async () => {
  const j = await abrir('junto', 'junto'), v = await abrir('trocou', 'normal');
  await assert.rejects(manda(j.alvo, 'x y'), /mais texto/); await assert.rejects(escrever(tmux, v.alvo, 'x', (t) => { throw new Error(t); }, () => false), /mudou/);
  assert.deepEqual([...j.enviados(), ...v.enviados()], []); assert.ok(!(await tmux('capture-pane', '-p', '-t', v.alvo)).includes('❯\u00a0x'));
  assert.ok(!(await tmux('list-buffers', '-F', '#{buffer_name}')).includes('mosaico-'));   // nem sobra cópia no tmux
  const [r, e, m] = await Promise.all([abrir('rascunho', 'normal', 'meu texto'), abrir('escolha', 'escolha'), abrir('abre', 'abre')]);
  await Promise.all([assert.rejects(manda(r.alvo, 'x'), /não enviado/), assert.rejects(manda(e.alvo, 'x'), /escolha aberta/), assert.rejects(manda(m.alvo, 'x'), /não enviei/)]);
  for (const t of [r, e, m]) assert.deepEqual(t.enviados(), []);
});

test('a conferência que desiste com aviso não deixa o texto guardado no tmux, e antes do Enter não envia', async () => {
  const a = await abrir('desiste', 'normal'), nao = (m) => { throw new Error(m); }, guardas = async () => (await tmux('list-buffers', '-F', '#{buffer_name}').catch(() => '')).split('\n').filter((x) => x.startsWith('mosaico-'));
  await assert.rejects(escrever(tmux, a.alvo, '1 ok', nao, async () => { throw new Error('mudou'); }), /^Error: mudou$/); assert.deepEqual(await guardas(), []); assert.deepEqual(a.enviados(), []);
  let n = 0; await assert.rejects(escrever(tmux, a.alvo, '1 ok', nao, async () => { if (n++) throw new Error('mudou'); return true; }), /antes do Enter/); assert.deepEqual(a.enviados(), []);
});
