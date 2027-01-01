// Ouvir: achar a última mensagem, separar em duas partes e limpar para a voz.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { aDaTela, anunciar, estaNaTela, frases, itens, limparLinha, mensagemCodexEm, mensagemEm, partes, semRodape, ultimaMensagem } from '../ouvir.mjs';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mos-ouv-')); after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const fala = (id, texto, mais = {}) => JSON.stringify({ type: 'assistant', message: { id, content: [{ type: 'text', text: texto }] }, ...mais });
const outra = (n = 10) => JSON.stringify({ type: 'user', message: { content: [{ type: 'tool_result', content: 'x"assistant"'.repeat(n) }] } });

test('última mensagem: junta as linhas da mesma, pula subagente, ferramenta e linha cortada', () => {
  const uso = JSON.stringify({ type: 'assistant', message: { id: 'c', content: [{ type: 'tool_use', name: 'Bash' }] } });
  assert.deepEqual(mensagemEm(['tada"assistant"}', fala('a', 'velha'), fala('b', 'um'), outra(), fala('b', 'dois'), fala('z', 'sub', { isSidechain: true }), uso, outra(), ''].join('\n')), { texto: 'um\n\ndois', inteira: true });
  assert.deepEqual(mensagemEm([fala('a', 'certa'), fala('b', 'No response requested.')].join('\n')), { texto: 'certa', inteira: false });
  assert.equal(mensagemEm(outra()), null);
});
test('acha a mensagem mesmo com muita saída de ferramenta depois dela', async () => {
  const f = path.join(tmp, 'a.jsonl'); fs.writeFileSync(f, [fala('a', 'olá'), outra(60_000), ''].join('\n'));
  assert.ok(fs.statSync(f).size > 600_000); assert.equal(await ultimaMensagem(f), 'olá');
  assert.equal(await ultimaMensagem(path.join(tmp, 'nao-existe')), null);
});
test('duas partes: o texto de um lado, os avisos do outro; código e tabela só são citados', () => {
  const p = partes(['## Pronto', 'Mudei `publico/app.js:12`.', '', '| a | b |', '|---|---|', '| 1 | 2 |', '', '```js', 'x = 1', '```', '- item **forte**', '', '```diff', '- Terminei: o botão', '+ Próximo: testar', '! Sua resposta: pode? Sem resposta, assumo: não.', '+ ⚙️ sozinho: nada', '+ Situação: pronto.', '```'].join('\n'));
  assert.deepEqual(p.resumo, ['Pronto', 'Mudei app.js.', 'Há uma tabela na tela.', 'Há um código na tela.', 'item forte']);
  assert.deepEqual(p.terminei, ['Terminei: o botão', 'Próximo: testar', 'Sua resposta: pode? Sem resposta, assumo: não.', 'sozinho: nada', 'Situação: pronto.']);
  assert.deepEqual(partes('```diff\n- velho\n+ novo\n```').terminei, []);               // diff de código não é aviso
});
test('avisos em blocos: a pergunta P1, o destino em azul e a Situação com hora são falados', () => {
  const p = partes('Fiz.\n\n```diff\n- Terminei: o guia\n```\n```bat\nP1: Sua resposta 1: qual título?\n```\n`⏸ PARO E ESPERO a resposta 1: o vídeo`\n\n```bat\nP2: Sua resposta 2: tiro os casos?\n```\n`▶ CONTINUO sem a resposta 2: ficam`\n\n```diff\n+ Próximo: publicar\n```\n`🧠 precisa de você: resposta 1`\n```diff\n! Situação (17:40): NÃO feche\n```');
  assert.deepEqual(p.resumo, ['Fiz.']);
  assert.deepEqual(p.terminei, ['Terminei: o guia', 'Sua resposta 1: qual título?', 'PARO E ESPERO a resposta 1: o vídeo', 'Sua resposta 2: tiro os casos?', 'CONTINUO sem a resposta 2: ficam', 'Próximo: publicar', 'precisa de você: resposta 1', 'Situação (17:40): NÃO feche']);
  assert.deepEqual(anunciar(p.terminei).at(-1), ['Situação (17:40):', 'NÃO feche']);
  assert.deepEqual(partes('```bat\necho oi\n```'), { resumo: ['Há um código na tela.'], terminei: [] });
});
test('sem bloco (Codex, na tela): o aviso quebrado em duas linhas fica inteiro', () => {
  const p = partes('• Fiz a troca.\n\n  - Terminei: a página com\n    o menu novo\n  + Situação: pronto.\n\n  Fim.');
  assert.deepEqual(p.terminei, ['Terminei: a página com o menu novo', 'Situação: pronto.']); assert.deepEqual(p.resumo, ['Fiz a troca.', 'Fim.']);
});
test('parágrafo quebrado em linhas é uma frase só; título e item não se juntam', () => {
  assert.deepEqual(partes('# Título\nPrimeira parte\nda frase.\n- um\n  resto\n- dois\n\nFim').resumo, ['Título', 'Primeira parte da frase.', 'um resto', 'dois', 'Fim']);
});
test('linha falada: sem endereço, caminho comprido, marcação nem emoji', () => {
  for (const [a, b] of [
    ['Veja https://a.com/b?c=1, e siga.', 'Veja link, e siga.'], ['[o guia](https://x.y/z) está no ar', 'o guia está no ar'],
    ['Gravei em /home/eu/projetos/x/README.md.', 'Gravei em README.md.'], ['em ~/projetos/loja/ agora', 'em loja agora'],
    ['PT/EN/ES em 30/12/2026, 24/7', 'PT/EN/ES em 30/12/2026, 24/7'], ['✅ **Feito** 🔊', 'Feito'], ['versão 1.32.18 às 10:30', 'versão 1.32.18 às 10:30'],
    ['meu_arquivo_novo e *isto*', 'meu_arquivo_novo e isto'], ['A → B', 'A, B'], ['[![capa](a.jpg)](https://x.y) <b>oi</b> 🇧🇷', 'oi'], ['se 3 < 5 e 7 > 2', 'se 3 < 5 e 7 > 2'], ['3. terceiro', '3. terceiro'],
  ]) assert.equal(limparLinha(a), b, a);
});
test('avisos: a ação é anunciada sozinha, antes do conteúdo, e uma vez só quando repete', () => {
  assert.deepEqual(anunciar(['Terminei: a página', 'Terminei: o guia', 'sozinho: fila', 'precisa de você: ouvir', 'depois disso: plano', 'Sua resposta: pode?', 'Situação: pronto.']),
    [['Terminei:', 'a página'], ['o guia'], ['Roda sozinho:', 'fila'], ['Precisa de você:', 'ouvir'], ['depois disso: plano'], ['Sua resposta:', 'pode?'], ['Situação:', 'pronto.']]);
  const m = 'Um. Dois.\n\n- três\n\n```diff\n- Terminei: x. Y\n+ Situação: z\n```';
  assert.deepEqual(itens(m, 'resumo'), [['Resumo:', 'Um.', 'Dois.'], ['três']]); assert.deepEqual(itens('```diff\n- Terminei: x\n```', 'resumo'), []); assert.deepEqual(itens(m, 'terminei'), [['Terminei:', 'x.', 'Y'], ['Situação:', 'z']]);
});
test('frases: curtas, na ordem e sem perder nada', () => {
  assert.deepEqual(frases(['Um. Dois? Versão 1.2 pronta', '—']), ['Um.', 'Dois?', 'Versão 1.2 pronta']); assert.deepEqual(frases(['Faço o ep. 6 da Lia? Sem resposta, não.']), ['Faço o ep. 6 da Lia?', 'Sem resposta, não.']);
  const longa = Array(60).fill('palavra comprida').join(', '), f = frases([longa, 'x'.repeat(500)]);
  assert.ok(f.every((x) => x.length <= 221)); assert.equal(f.join('').replace(/\s/g, ''), longa.replace(/\s/g, '') + 'x'.repeat(500));
});
test('mensagem cortada pela janela de leitura: continua lendo até ter o começo dela', async () => {
  const f = path.join(tmp, 'b.jsonl'); fs.writeFileSync(f, [fala('a', 'velha'), fala('b', 'o resumo'), outra(60_000), fala('b', 'os avisos'), ''].join('\n'));
  assert.equal(await ultimaMensagem(f), 'o resumo\n\nos avisos');
});
test('código com "Terminei:" de exemplo é código, não aviso', () => {
  assert.deepEqual(partes('```diff-output\nTerminei: exemplo\n```').terminei, []);
  assert.deepEqual(partes('Veja:\n\n```text\nTerminei: exemplo\noutra linha\n```'), { resumo: ['Veja:', 'Há um código na tela.'], terminei: [] });
});
test('Codex: a resposta do registro só vale se o fim dela está na tela', async () => {
  const msg = (role, t) => JSON.stringify({ type: 'response_item', payload: { type: 'message', role, content: [{ type: 'output_text', text: t }] } });
  const f = path.join(tmp, 'c.jsonl'); fs.writeFileSync(f, [msg('assistant', 'velha'), msg('assistant', 'Começo.\n\n**Fim** da `resposta`.'), msg('user', '"assistant"'), '{"payload":{"type":"token_count"}}'].join('\n'));
  const t = await ultimaMensagem(f, mensagemCodexEm); assert.equal(t, 'Começo.\n\n**Fim** da `resposta`.');
  assert.ok(estaNaTela(t, 'Começo.\n\n  Fim da\n  resposta.\n› ')); assert.ok(!estaNaTela(t, 'outra conversa')); assert.ok(!estaNaTela('…', 'x'));
  const fim = '\n+ Situação: ' + 'terminei minha parte, pode fechar o terminal. '.repeat(3), longo = fim.repeat(4);
  assert.equal(aDaTela(['outra', null, 'A' + fim], 'A' + fim), 'A' + fim); assert.equal(aDaTela(['A' + fim], 'B' + fim), null); assert.equal(aDaTela(['A' + longo, 'B' + longo], 'B' + longo), null);   // mesmo rodapé em duas conversas: não adivinha
  assert.deepEqual(partes(semRodape('• Feito.\n─ Worked for 1m 2s ─────\n')).resumo, ['Feito.']);
});
test('linha enorme e torta não segura o painel', () => {
  for (const x of ['[', '![', '[a](', '<a', '*a', '_', 'a.', 'a/', '/a', '~/', 'https://', '`', 'é-', '- ', '[ ] ', 'a, ', ' ', '\t', '| ', '. ', '→ ', '1 ']) {
    const t = performance.now(); frases(partes('A' + x.repeat(100_000) + 'B').resumo); partes(x.repeat(100_000)); const ms = performance.now() - t;
    assert.ok(ms < 1500, `${x}: ${Math.round(ms)} ms`);
  }
});
test('os arquivos da página dividem o mesmo espaço de nomes: função repetida passaria por cima da outra, calada', () => {
  const onde = new Map(), dois = [];
  for (const f of ['app.js', 'arquivos.js', 'ouvir.js', 'falar.js']) for (const [, n] of fs.readFileSync(path.resolve(import.meta.dirname, '../publico', f), 'utf8').matchAll(/^(?:async )?(?:function|const|let) ([\w$]+)/gm)) { if (onde.has(n) && onde.get(n) !== f) dois.push(n); onde.set(n, f); }
  assert.deepEqual(dois, []);
});
