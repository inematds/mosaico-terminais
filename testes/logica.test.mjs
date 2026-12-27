import assert from 'node:assert/strict';
import test from 'node:test';
import { casar, estadoDoTerminal, limparTitulo, mesmaTela, miolo, pastaDoTranscript, pergunta, podeFechar, resumoDaTela, trecho, perguntaCodex } from '../logica.mjs';

const risco = '─'.repeat(60);
const tela = (corpo, pasta = '/p/wifi') => `${corpo}\n\n${risco}\n❯ \n${risco}\n  eu@pc:${pasta} Opus ctx 10%\n  ⏵⏵ bypass permissions on`;

test('título sem o símbolo do Claude', () => { assert.equal(limparTitulo('✳ Alemão no v3'), 'Alemão no v3'); assert.equal(limparTitulo('◐ /prime x'), 'prime x'); });
test('miolo corta a caixa de digitação e a statusline', () => { assert.deepEqual(resumoDaTela(tela('a\n\n\n\nb')), ['a', '', 'b']); assert.ok(!miolo(tela('a')).join().includes('bypass')); });
test('pergunta aberta vira "esperando"; respondida, não', () => {
  const p = '  ! Sua resposta: publico hoje?\n  Sem resposta, assumo: não.\n  ! Situação: terminei.';
  assert.equal(estadoDoTerminal({ status: 'idle', texto: tela(p), temSessao: true }), 'esperando');
  assert.equal(pergunta(tela(p)), 'publico hoje? Sem resposta, assumo: não.');
  const r = tela(`${p}\n\n❯ sim, publica\n\n⏺ Publicado.`);
  assert.equal(estadoDoTerminal({ status: 'idle', texto: r, temSessao: true }), 'parado'); assert.equal(pergunta(r), null);
});
test('trabalhando vence pergunta velha; menu de escolha espera; shell é fundo', () => {
  assert.equal(estadoDoTerminal({ status: 'busy', texto: tela('! Sua resposta: x?'), temSessao: true }), 'trabalhando');
  assert.equal(estadoDoTerminal({ status: 'idle', texto: 'Do you want to proceed?\n ❯ 1. Yes\n   2. No', temSessao: true }), 'esperando');
  assert.equal(estadoDoTerminal({ status: 'shell', texto: tela('ok'), temSessao: true }), 'fundo');
  assert.equal(estadoDoTerminal({ texto: '$ ', titulo: 'bash', temSessao: false }), 'livre');
});
test('duas perguntas numeradas aparecem as duas', () => {
  const t = tela('! Sua resposta 1: refaço?\n! Sua resposta 2: posso mandar?\n+ Situação: terminei.');
  assert.equal(pergunta(t), 'refaço? · posso mandar?'); assert.equal(estadoDoTerminal({ status: 'idle', texto: t, temSessao: true }), 'esperando');
});
test('resposta numerada do usuário não é menu', () => {
  assert.equal(estadoDoTerminal({ status: 'idle', texto: tela('! Sua resposta: 1 ou 2?\n\n❯ 1. sim, publica\n\n⏺ Feito.'), temSessao: true }), 'parado');
});
test('pode fechar só com a frase e sem o "não feche"', () => {
  assert.ok(podeFechar(tela('+ Situação: terminei. Pode fechar o\n  terminal.'))); assert.ok(!podeFechar(tela('! Situação: NÃO feche o terminal.')));
  assert.equal(trecho(tela('+ Situação: terminei.'), 'Situação:'), 'terminei.');
});
test('com pergunta espera você, mesmo dizendo que pode fechar; sem pergunta, pode fechar', () => {
  const e = (t, status = 'idle') => estadoDoTerminal({ status, texto: tela(t), temSessao: true }), fim = '+ Situação: terminei. Pode fechar o terminal.';
  assert.equal(e(`! Sua resposta: publico?\n${fim}`), 'esperando'); assert.equal(e(fim), 'fechar'); assert.equal(e(`! 🧠 precisa de você: abrir o link\n${fim}`), 'fechar');
  assert.equal(e('! 🧠 precisa de você: abrir o link'), 'esperando'); assert.equal(e('! Situação: NÃO feche o terminal'), 'parado'); assert.equal(e(fim, 'shell'), 'fundo'); assert.equal(e(fim, 'busy'), 'trabalhando');
  assert.equal(e(`! Sua resposta: publico?\n${fim}\n\n❯ sim\n\n⏺ Feito.\n${fim}`), 'fechar');
});
test('casar: nome único casa; repetido desempata pela pasta; na dúvida, nada', () => {
  const s = [{ sessionId: '1', name: 'A', cwd: '/p/x' }, { sessionId: '2', name: 'B', cwd: '/p/x' }, { sessionId: '3', name: 'B', cwd: '/p/y' }];
  const ids = (abas) => casar(abas, s).map((r) => r.sessao?.sessionId ?? null);
  assert.deepEqual(ids([{ titulo: '✳ A', texto: '' }, { titulo: '✳ B', texto: tela('', '/p/y') }, { titulo: '✳ B', texto: tela('', '/p/x') }]), ['1', '3', '2']);
  assert.deepEqual(ids([{ titulo: 'B', texto: tela('', '/p/x') }, { titulo: 'B', texto: tela('', '/p/x') }]), [null, null]);
  assert.deepEqual(ids([{ titulo: '', texto: '' }]), [null]);
});
test('mesma tela e pasta do transcript', () => {
  assert.ok(mesmaTela('a\nb\nc\nd', 'a\n\nb\nc\nd\n')); assert.ok(!mesmaTela('a\nb\nc', 'x\ny\nz')); assert.ok(!mesmaTela('$', '$'));
  assert.equal(pastaDoTranscript('/home/n/projetos/a_b.c'), '-home-n-projetos-a-b-c');
});

test('Codex: aprovação pelo título, pergunta pela tela', () => {
  const cx = (meio) => `› faça\n\n${meio}\n\n  Worked for 1s\n${'─'.repeat(40)}\n› Ask Codex to do anything\n${'─'.repeat(40)}\n  GPT-6.2 Sol low · Context 95% left · weekly 94% left\n`;
  const e = (titulo, texto, codex = true) => estadoDoTerminal({ titulo, texto, temSessao: false, codex });
  assert.equal(e('[ . ] Action Required | x', ''), 'esperando'); assert.equal(e('[ ! ] Action Required | x', ''), 'esperando');
  assert.equal(e('⠙ x', ''), 'trabalhando');
  assert.equal(e('x', cx('• Sua resposta: azul ou verde?')), 'esperando');
  assert.equal(perguntaCodex('x', cx('• Sua resposta: azul ou verde?')), 'azul ou verde?');
  assert.equal(e('x', cx('• Feito.')), 'parado');
  assert.equal(e('x', cx('• Sua resposta: 1?\n\n› sim\n\n• Feito.')), 'parado');
  assert.equal(e('x', cx('• Sua resposta: ficou na tela?'), false), 'livre');
  assert.equal(perguntaCodex('[ . ] Action Required | x', '  Reason: Posso criar\n  o arquivo?\n  $ touch x\n› 1. Yes, proceed (y)'), 'Posso criar o arquivo?');
});
