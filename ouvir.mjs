// Ouvir: a última mensagem do Claude ou do Codex, em duas partes, limpa para a voz do navegador ler. Sem IA.
import { promises as fs } from 'node:fs';

/**
 * A última mensagem do Claude num pedaço do histórico (a primeira linha pode vir cortada); null se não houver.
 * `inteira`: o pedaço mostra também a mensagem de antes, então nada desta ficou de fora.
 */
export function mensagemEm(texto) {
  let id, achado = null;
  for (const l of texto.split('\n').reverse()) {
    if (!l.includes('"assistant"')) continue;
    let d; try { d = JSON.parse(l); } catch { continue; }
    if (d.type !== 'assistant' || d.isSidechain || !Array.isArray(d.message?.content)) continue;
    if (achado !== null && d.message.id !== id) return { texto: achado, inteira: true };   // uma mensagem pode ocupar várias linhas
    const t = d.message.content.filter((b) => b.type === 'text' && b.text?.trim()).map((b) => b.text).join('\n\n');
    if (!t || t === 'No response requested.') continue;
    id = d.message.id; achado = achado === null ? t : `${t}\n\n${achado}`;
  }
  return achado === null ? null : { texto: achado, inteira: false };
}
/** O mesmo no registro do Codex, em que cada mensagem é uma linha só. */
export function mensagemCodexEm(texto) {
  for (const l of texto.split('\n').reverse()) {
    if (!l.includes('"assistant"')) continue;
    let p; try { p = JSON.parse(l).payload; } catch { continue; }
    if (p?.type !== 'message' || p.role !== 'assistant' || !Array.isArray(p.content)) continue;
    const t = p.content.map((b) => b.text || '').join('\n\n').trim();
    if (t) return { texto: t, inteira: true };
  }
  return null;
}

/** Lê do fim para o começo: o histórico passa de 100 MB, e a última mensagem quase sempre está no fim. */
export async function ultimaMensagem(arq, extrair = mensagemEm) {
  const f = await fs.open(arq).catch(() => null);
  if (!f) return null;
  try {
    const { size } = await f.stat();
    for (const quanto of [256 * 1024, 4 << 20, 64 << 20]) {
      const n = Math.min(size, quanto), b = Buffer.alloc(n);
      await f.read(b, 0, n, size - n);
      const m = extrair(b.toString('utf8'));
      if (m?.inteira || n === size) return m?.texto ?? null;
    }
    return null;                                                         // sem ver o começo dela, não vale: seria uma mensagem pela metade
  } finally { await f.close(); }
}

const soLetras = (t) => t.replace(/[^\p{L}\p{N}]/gu, '');
/** A mensagem é a que está na tela? O fim dela tem de aparecer lá: duas conversas na mesma pasta não se misturam (250 letras: um rodapé igual não basta). */
export const estaNaTela = (mensagem, tela) => { const fim = soLetras(mensagem).slice(-250); return fim.length > 0 && soLetras(tela).includes(fim); };
/** De várias conversas do Codex na mesma pasta, a que está na tela; null se nenhuma ou mais de uma servir. */
export function aDaTela(mensagens, tela) { const l = [...new Set(mensagens.filter((m) => m && estaNaTela(m, tela)))]; return l.length === 1 ? l[0] : null; }
/** Só com a tela do Codex: sem o rodapé dele. */
export const semRodape = (resposta) => resposta.split('\n').filter((l) => !/^[\s─•]*Worked for \d/.test(l)).join('\n');

const AVISO = /^\s*(?:\d+\s+)?(?:[-+!*•]\s+)?(?:P\d+:\s+)?(?:\*\*|`)?(?:Terminei|Falhou|Próximo|Situação(?: \(\d{1,2}:\d{2}\))?|Pendências|Sua resposta(?: \d+)?|⚙️?\s*sozinho|📱\s*no bot|🖥️?\s*no terminal|🧠\s*precisa de você|⏸️?\s*PARO E ESPERO a resposta \d+|▶️?\s*CONTINUO sem a resposta \d+)(?:\*\*)?\s*:/u;

/** Uma linha como se fala: sem marcação, emoji, endereço nem caminho comprido. */
export function limparLinha(l) {
  // tamanhos com limite: numa linha enorme, uma busca sem fim seguraria o painel inteiro
  return l
    .replace(/^\s*P\d+:\s+(?=Sua resposta)/, '').replace(/^\s*(?:#{1,6}|>|[-+*•!]|\[[ x]\])\s+/i, '').replace(/^\[[ x]\]\s+/i, '')
    .replace(/!\[[^\][]{0,300}\]\([^()\s]{0,2000}\)/g, '').replace(/\[([^\][]{0,300})\]\([^()\s]{0,2000}\)/g, '$1').replace(/<\/?[a-z][^<>]{0,500}>/gi, (c) => (/^<https?:/i.test(c) ? c : ' '))
    .replace(/<?https?:\/\/[^\s)>\]]{0,2000}[^\s)>\].,;:!?]>?/g, 'link')
    .replace(/(?<![\w/.~])(?:~|\.{1,2})?(?:\/[\p{L}\p{N}_.@-]{1,120}){2,40}\/?/gu, (c) => c.replace(/\/$/, '').split('/').at(-1))      // /home/eu/projetos/x → x
    .replace(/(?<![\p{L}\p{N}_/.@-])(?:[\p{L}\p{N}_.@-]{1,120}\/){1,40}([\p{L}\p{N}_@-][\p{L}\p{N}_.@-]{0,120}\.[a-z][a-z0-9]{0,4})(?![\p{L}\p{N}/])/gu, '$1')   // publico/app.js → app.js; PT/EN fica
    .replace(/(\.[a-z][a-z0-9]{0,4}):\d+(?::\d+)?\b/g, '$1')
    .replace(/\*\*|__|`+|~~/g, '').replace(/(?<![\p{L}\p{N}])[*_]([^*_]{1,300})[*_](?![\p{L}\p{N}])/gu, '$1')
    .replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\u{FE0F}\u{200D}\u{20E3}]/gu, '')
    .replace(/\s+/g, ' ').replace(/ ?[→·] ?/g, ', ').replace(/ ([.,;:!?])(?= |$)/g, '$1').trim();
}

/** Separa a mensagem: `resumo` é o texto; `terminei`, os avisos do fim (Terminei, Próximo, Sua resposta, Situação). */
export function partes(texto) {
  const resumo = [], terminei = [];
  let bloco = null, tabela = false, aberta = null;                          // aberta: a lista cuja última linha ainda pode continuar
  const por = (l) => {
    if (!l.trim()) { aberta = null; return; }
    const titulo = /^\s*#{1,6}\s/.test(l);
    if (AVISO.test(l)) aberta = terminei;
    else if (aberta && !titulo && !/^\s*(?:[-+!*•>]|\d+[.)])\s/.test(l)) { aberta[aberta.length - 1] += ' ' + limparLinha(l); return; }   // mesma frase, quebrada em duas linhas
    else aberta = resumo;
    aberta.push(limparLinha(l));
    if (titulo) aberta = null;
  };
  const fecharBloco = () => {
    // só os blocos ```diff e ```bat (a pergunta "P1: Sua resposta 1:") trazem avisos; o resto é código, mesmo que tenha "Terminei:" de exemplo
    if (bloco.diff && bloco.linhas.some((l) => AVISO.test(l))) { for (const l of bloco.linhas) { if (l.trim() && !/^@@/.test(l)) { if (AVISO.test(l) || !terminei.length || /^[-+!]\s/.test(l)) terminei.push(limparLinha(l)); else terminei[terminei.length - 1] += ' ' + limparLinha(l); } } } else if (bloco.linhas.some((l) => l.trim())) resumo.push('Há um código na tela.');
    bloco = null; aberta = null;
  };
  for (const l of texto.split('\n')) {
    const cerca = /^\s*(`{3,}|~{3,})/.exec(l)?.[1];
    if (bloco) { if (cerca && cerca[0] === bloco.cerca[0] && cerca.length >= bloco.cerca.length) fecharBloco(); else bloco.linhas.push(l); continue; }
    if (cerca) { bloco = { cerca, diff: /^\s*[`~]+\s*(?:diff|bat)\s*$/.test(l), linhas: [] }; tabela = false; continue; }
    if (/^\s*\|.*\|\s*$/.test(l)) { if (!tabela) resumo.push('Há uma tabela na tela.'); tabela = true; aberta = null; continue; }
    tabela = false;
    if (/^\s*(?:[-*_─]\s*){3,}$/.test(l)) { aberta = null; continue; }
    por(l);
  }
  if (bloco) fecharBloco();
  return { resumo: resumo.filter(Boolean), terminei: terminei.filter(Boolean) };
}

const NOMES = { sozinho: 'Roda sozinho', 'no bot': 'No bot', 'no terminal': 'No terminal', 'precisa de você': 'Precisa de você' };
/** Cada aviso é um item: primeiro a ação, sozinha ("Terminei:"), depois o conteúdo. Ação repetida é dita uma vez. */
export function anunciar(avisos) {
  let antes = null;
  return avisos.map((l) => {
    const m = /^(Terminei|Falhou|Próximo|Situação(?: \(\d{1,2}:\d{2}\))?|Pendências|Sua resposta(?: \d+)?|sozinho|no bot|no terminal|precisa de você)\s*:\s*(.*)$/u.exec(l);
    if (!m) return [l];
    const acao = NOMES[m[1]] ?? m[1], nova = acao !== antes; antes = acao;
    return [nova && `${acao}:`, m[2]].filter(Boolean);
  });
}

/** O que se fala, em itens de frases curtas: entre um item e outro há uma pausa, e o Voltar para no começo de cada um. */
export function itens(texto, parte) {
  const p = partes(texto), l = (parte === 'terminei' ? anunciar(p.terminei) : p.resumo.map((x) => [x])).map((i) => frases(i)).filter((i) => i.length);
  if (parte === 'resumo' && l.length) l[0].unshift('Resumo:');
  return l;
}

/** Frases curtas: dá para pausar e mudar a velocidade entre uma e outra, e o navegador não corta no meio. */
export function frases(linhas, max = 220) {
  const out = [];
  for (const l of linhas) {
    for (let f of l.split(/(?<=[.!?…])\s+(?=[^\s\p{Ll}\p{N}])/u)) {
      while (f.length > max) {
        const p = Math.max(f.lastIndexOf(', ', max), f.lastIndexOf(' (', max)), corte = p > max / 3 ? p + 1 : f.lastIndexOf(' ', max) > 0 ? f.lastIndexOf(' ', max) : max;
        out.push(f.slice(0, corte).trim()); f = f.slice(corte).trim();
      }
      if (/[\p{L}\p{N}]/u.test(f)) out.push(f);
    }
  }
  return out;
}
