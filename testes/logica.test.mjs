import assert from 'node:assert/strict';
import test from 'node:test';
import { casar, estadoDoTerminal, limparTitulo, mesmaTela, miolo, pastaDoTranscript, pergunta, podeFechar, resumoDaTela, trecho, perguntaCodex, sugestoes } from '../logica.mjs';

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
test('"🧠 precisa de você" com pergunta também espera, mesmo dizendo que pode fechar', () => {
  const e = (t, status = 'idle') => estadoDoTerminal({ status, texto: tela(t), temSessao: true }), fim = '  + Situação: aguardando sua resposta. Pode fechar o terminal: a pergunta espera aqui.';
  const real = `  ! 🧠 precisa de você: as vozes e o visual aprovam, e libera até 16.000 créditos\n  para o resto? Sem resposta, assumo: não gero mais nada.\n  ! 🧠 em aberto: faltam o Roadmap e o Playbook.\n${fim}`;
  assert.equal(e(real), 'esperando'); assert.equal(e(real, 'shell'), 'esperando'); assert.equal(e(real, 'busy'), 'trabalhando');
  assert.equal(pergunta(tela(real)), 'as vozes e o visual aprovam, e libera até 16.000 créditos para o resto? Sem resposta, assumo: não gero mais nada.');
  assert.equal(e(`! 🧠 precisa de você: escolher a capa. Sem resposta,\n  assumo: a primeira.\n${fim}`), 'esperando');
  const duas = `! 🧠 precisa de você: publico hoje?\n! 🧠 precisa de você: abrir o link\n${fim}`;
  assert.equal(e(duas), 'esperando'); assert.equal(pergunta(tela(duas)), 'publico hoje?');
  assert.equal(e(`! 🧠 precisa de você: abrir https://x.y/z?a=1\n${fim}`), 'fechar');        // "?" de endereço não é pergunta
  assert.equal(e(`! 🧠 precisa de você: abrir o link\n+ Próximo: publicar?\n${fim}`), 'fechar'); // o "?" é de outra linha
  assert.equal(e(`${real}\n\n❯ sim, libera\n\n⏺ Feito.\n  + Situação: terminei. Pode fechar o terminal.`), 'fechar');
});
test('pergunta quebrada pela tela: rótulo partido, número no começo da linha, parênteses e endereço', () => {
  const fim = '+ Situação: Pode fechar o terminal.', e = (t) => estadoDoTerminal({ status: 'idle', texto: tela(`${t}\n${fim}`), temSessao: true }), q = (t) => pergunta(tela(`${t}\n${fim}`));
  assert.equal(e('! 🧠 precisa de\n  você: você aprova?'), 'esperando'); assert.equal(q('! 🧠 precisa de\n  você: você aprova?'), 'você aprova?');
  assert.equal(e('! 🧠 precisa de você: posso publicar (com a capa atual?)'), 'esperando');
  assert.equal(q('! 🧠 precisa de você: libero até\n  16.000 créditos?'), 'libero até 16.000 créditos?'); assert.equal(q('! Sua resposta: libero até\n  16.000 créditos?'), 'libero até 16.000 créditos?');
  assert.equal(e('! 🧠 precisa de você: revisar https://x.y/relatorio?\n  ano=2026'), 'fechar'); assert.equal(e('! 🧠 precisa de você: publico em https://x.y?'), 'esperando');
  assert.equal(e('! 🧠 precisa de você: aprova a prévia (https://x.y/guia?tema=ia)?'), 'esperando');
});
test('agentes ou fluxo de trabalho no fundo: "busy" com a vez encerrada é fundo, e pergunta aberta espera', () => {
  const e = (t) => estadoDoTerminal({ status: 'busy', texto: `${tela(t)}\n  ● main\n  ◯ general-purpose  Sleep 40   5s · ↓ 54.4k tokens`, temSessao: true });
  const dois = '✻ Waiting for 2 background agents to finish', fluxo = '✻ Waiting for 1 dynamic workflow to finish';   // telas reais do 2.1.358
  assert.equal(e(`❯ lance dois\n\n● lancei os dois.\n\n${dois}`), 'fundo'); assert.equal(e(`● ok\n  ! Situação: NÃO feche o terminal\n\n${fluxo}`), 'fundo');
  assert.equal(e(`● ! Sua resposta: publico hoje?\n\n${fluxo}\n  ⎿  Tip: x`), 'esperando'); assert.equal(e(`● ok\n  Pode fechar o terminal\n\n${dois}`), 'fundo');
  assert.equal(e(`● lancei.\n\n${dois}\n\n❯ e agora?\n\n· Drizzling… (3s)`), 'trabalhando');   // voltou a responder com os agentes ainda rodando
  assert.equal(e('● lancei os dois.\n\n✻ Waiting for 2 background\n  agents to finish'), 'fundo'); assert.equal(e('● ! Sua resposta: publico hoje?\n\n✻ Waiting for 1 dynamic\n  workflow to finish'), 'esperando');
  assert.equal(e('● O texto "Waiting for 2 background agents to finish" aparece na tela.\n\n· Drizzling… (3s)'), 'trabalhando');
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

test('pergunta numerada: 🛑 espera você; 🔵 mostra a pergunta e continua podendo fechar', () => {
  const tela = (x) => `❯ vai\n\n${x}\n\n${'─'.repeat(30)}\n❯ \n${'─'.repeat(30)}`;
  const convite = tela('⏺ Feito.\n\n  P1: Sua resposta 1: qual título?\n  ⏸ PARO E ESPERO a resposta 1: o vídeo não sai. RESPONDA, estou esperando. Para aceitar o\n  padrão (o primeiro), digite: 1 ok\n\n  P2: Sua resposta 2: tiro?\n  ▶ CONTINUO sem a resposta 2: ficam. Responda só se quiser mudar\n\n  + Situação (17:40): terminei.');
  assert.equal(pergunta(convite), 'qual título? ⏸ PARO E ESPERO a resposta 1: o vídeo não sai · tiro? ▶ CONTINUO sem a resposta 2: ficam');
  const azul = tela('⏺ 1 · Casos sem fonte — 🔵 CONTINUO sem esta resposta: ficam no guia,\n  com o aviso — tiro do\n  guia?\n\n  + Situação (17:40): terminei. Pode fechar o terminal.'), para = tela('⏺ Feito.\n\n  2 · Título — 🛑 PARO E ESPERO esta resposta: o vídeo não sai — qual dos dois?\n\n  - Situação (17:40): NÃO feche o terminal.');
  assert.equal(pergunta(azul), 'Casos sem fonte: tiro do guia?'); assert.equal(estadoDoTerminal({ status: 'idle', texto: azul, temSessao: true }), 'fechar');
  assert.equal(pergunta(para), 'Título: qual dos dois?'); assert.equal(estadoDoTerminal({ status: 'idle', texto: para, temSessao: true }), 'esperando');
  assert.equal(pergunta(tela('⏺ 1 · um item comum — sem marca?')), null);
  assert.equal(pergunta('**2 · Título** — **🛑 PARO E ESPERO esta resposta: parado** — qual?'), 'Título: qual?');
});

test('a sugestão que dá para aceitar: inteira, do número certo, e sozinha só quando é a única que segura o trabalho', () => {
  const p = (n, t) => `  P${n}: Sua resposta ${n}: qual?\n  ⏸ PARO E ESPERO a resposta ${n}: ${t}`, padrao = (n, x) => `parado. RESPONDA, estou esperando. Para aceitar o\n  padrão (${x}), digite: ${n} ok`;
  const s = (...l) => { const r = sugestoes(tela(`❯ vai\n\n⏺ Feito.\n\n${l.join('\n\n')}\n\n  ! Situação (17:40): NÃO feche`)); if (!r) return r; const { quadro, ...resto } = r; assert.ok(quadro.includes('Sua resposta') && quadro.includes('Situação')); return resto; }, segue = (n) => `  P${n}: Sua resposta ${n}: tiro?\n  ▶ CONTINUO sem a resposta ${n}: ficam. Responda só se quiser mudar`;
  assert.deepEqual(s(p(1, padrao(1, 'publicar com o\n  primeiro (o azul)'))), { itens: [{ n: 1, texto: 'publicar com o primeiro (o azul)' }], sozinha: true });
  assert.deepEqual(s(segue(1), p(2, padrao(2, 'sim'))), { itens: [{ n: 2, texto: 'sim' }], sozinha: true });               // a que continua não segura
  assert.deepEqual(s(p(1, padrao(1, 'a')), p(2, padrao(2, 'b'))), { itens: [{ n: 1, texto: 'a' }, { n: 2, texto: 'b' }], sozinha: false });
  assert.deepEqual(s(p(1, 'parado. RESPONDA, estou esperando'), p(2, padrao(2, 'b'))), { itens: [{ n: 2, texto: 'b' }], sozinha: false });   // a 1 só a pessoa sabe
  assert.equal(s(p(2, padrao(2, 'b'))).sozinha, false); assert.equal(s('  ⏸ PARO E ESPERO a resposta 1: parado', p(2, padrao(2, 'b'))).sozinha, false);   // a 1 rolou para fora da tela, inteira ou pela metade
  assert.equal(s(p(1, padrao(1, 'usar ▶ e `arquivo  novo.txt` no ⏸'))).itens[0].texto, 'usar ▶ e `arquivo  novo.txt` no ⏸');
  assert.equal(s(p(1, padrao(1, 'use Sua resposta 2: assim'))).itens[0].texto, 'use Sua resposta 2: assim');
  assert.equal(s(p(1, padrao(1, 'escreva Sua resposta: no formulário'))).sozinha, true);
  for (const mais of ['  ⏸ PARO E ESPERO esta resposta: outra pergunta', '  2 · Título — 🛑 PARO E ESPERO esta resposta: parado — qual?', '  Sua resposta: pode?', '  16 ! Sua resposta: publico?', '  16 ! Sua resposta 2: publico?\n  17 ! ⏸ PARO E ESPERO a resposta 2: x', '  🧠 precisa de você: libero\n  o crédito?']) assert.equal(s(p(1, padrao(1, 'a')), mais).sozinha, false, mais);   // outra pergunta, escrita de outro jeito
  assert.equal(s(p(1, padrao(1, 'a')), '  Sua resposta 999999999999: x?').sozinha, false);                                   // número absurdo não derruba a grade
  assert.equal(s(p(1, padrao(2, 'a'))), null); assert.equal(s(p(1, 'parado')), null); assert.equal(s(segue(1)), null);      // número trocado, sem sugestão, ou que continua
  assert.equal(s(p(1, padrao(1, 'a')), p(1, padrao(1, 'b'))), null);                                                        // número repetido
  assert.equal(s('  Exemplo: ⏸ PARO E ESPERO a resposta 3: x. Para aceitar o padrão (y), digite: 3 ok'), null);              // sem a pergunta
  assert.equal(sugestoes(tela(`⏺ Feito.\n\n${p(1, padrao(1, 'a'))}\n\n❯ 1 ok\n\n⏺ Certo.`)), null);                         // já respondida
});
