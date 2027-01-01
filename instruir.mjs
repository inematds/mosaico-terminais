// Escreve um pedido na caixa do Claude sem abrir o terminal: confere, cola, confirma na tela e só então dá Enter.
import { randomBytes } from 'node:crypto';
import { escritoNaCaixa } from './logica.mjs';

export const SALVAR_CONTEXTO = 'Salve agora o contexto desta conversa para outra sessão continuar: o que foi feito, as decisões, o que falta e a próxima ação. Use a skill session-handoff, se existir; se não, grave em handoffs/latest.md na pasta do projeto. Só isso: não continue nenhuma outra tarefa.';
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

/** O pedido como vai para o terminal: sem controle (Esc, Ctrl+C) no meio; quebra de linha pode. */
export function limparPedido(texto, erro) {
  const t = typeof texto === 'string' ? texto.replace(/\r\n?/g, '\n').replace(/\t/g, '  ').trim() : '';
  if (!t) erro('Escreva a instrução.');
  if (t.length > 4000) erro('Instrução grande demais: o limite é 4.000 letras.');
  if (/[\x00-\x09\x0b-\x1f\x7f-\x9f]/.test(t)) erro('A instrução tem caracteres de controle. Escreva só texto.');
  return t;
}

/** O que está na caixa é o pedido inteiro, e nada mais? Colagem grande vira "[Pasted text #1 +9 lines]". */
const soLetras = (t) => t.replace(/\s+/g, '');
export const ehOPedido = (caixa, texto) => !!caixa && (/^\[Pasted text #\d+(?: \+\d+ lines?)?\]$/.test(caixa) || soLetras(texto) === soLetras(caixa));

const emUso = new Set();
/** `alvo` é o painel (%12), e não a sessão: numa tela dividida, o ativo pode ser outro. */
export async function escrever(tmux, alvo, texto, erro, vivo = () => true) {
  if (emUso.has(alvo)) erro('Já estou enviando uma instrução a este terminal.');
  emUso.add(alvo);
  try {
    const ler = async () => escritoNaCaixa(await tmux('capture-pane', '-e', '-p', '-t', alvo));
    const ate = async (ok, ms) => { for (const fim = Date.now() + ms; ;) { const x = await ler(); if (ok(x)) return true; if (Date.now() > fim) return false; await espera(120); } };
    const antes = await ler();
    if (antes === null) erro('O Claude está com uma escolha aberta, ou sem a linha de digitar. Abra o terminal para responder.');
    if (antes) erro('Há um texto escrito e não enviado neste terminal. Abra e envie ou apague antes.');
    if ((await tmux('display-message', '-p', '-t', alvo, '#{pane_in_mode}')).trim() !== '0') await tmux('copy-mode', '-q', '-t', alvo);   // rolado para cima, o tmux ficaria com as teclas
    const guarda = `mosaico-${randomBytes(4).toString('hex')}`;           // nome próprio: não mexe no que o dono copiou no tmux
    await tmux('set-buffer', '-b', guarda, '--', texto);
    // a última conferência fica colada na colagem: o Claude pode ter fechado e deixado um bash
    let motivo = null; const igual = await ler() === '' && await Promise.resolve(vivo()).catch((e) => { motivo = e; });
    if (!igual) { await tmux('delete-buffer', '-b', guarda); if (motivo) throw motivo; erro('O terminal mudou agora mesmo, então não enviei. Abra e confira.'); }
    await tmux('paste-buffer', '-p', '-d', '-b', guarda, '-t', alvo);
    // sem ver o texto na caixa não há Enter: ele poderia confirmar uma escolha que abriu no meio
    if (!await ate(Boolean, 3000)) erro('Não vi o texto entrar na linha de digitar, então não enviei. Abra o terminal e confira.');
    await espera(200);
    const caixa = await ler();
    if (!caixa) erro('A tela mudou antes do envio, então não enviei. Abra o terminal e confira.');
    if (!ehOPedido(caixa, texto)) erro('Há mais texto na linha de digitar além da instrução, então não enviei. Abra o terminal e confira.');
    if (!await Promise.resolve(vivo()).catch(() => false)) erro('A conversa mudou antes do Enter, então não enviei. O texto ficou escrito no terminal: abra e confira.');
    await tmux('send-keys', '-t', alvo, 'Enter');
    if (!await ate((x) => !x, 4000)) erro('O texto está escrito no terminal, mas não consegui confirmar o envio. Abra e confira.');
  } finally { emUso.delete(alvo); }
}
