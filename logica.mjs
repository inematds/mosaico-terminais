// Regras puras: o que cada terminal está fazendo e qual sessão é qual aba. Sem disco e sem processo.

/** Tira o símbolo que o Claude põe na frente do título ("✳ ", "◐ "). */
export const limparTitulo = (t) => (t || '').replace(/^[^\p{L}\p{N}]+/u, '').trim();

const CAIXA = /─{10,}/;
const PROMPT = /^\s*❯/;

/** Onde começa a caixa de digitação do Claude; -1 quando não há (menu de escolha ou outro programa). */
function caixaEm(linhas) {
  for (let i = linhas.length - 1; i > 0; i--) if (PROMPT.test(linhas[i]) && CAIXA.test(linhas[i - 1])) return i - 1;
  return -1;
}
const emLinhas = (texto) => (texto || '').replace(/\u00a0/g, ' ').split('\n').map((l) => l.trimEnd());

/** Uma linha lida com as cores, sem o que está apagado (a sugestão do Claude). `apagado` vem da linha de cima. */
function semApagado(linha, apagado) {
  let fora = '';
  for (const [, sgr, letra] of linha.matchAll(/\x1b\[([\d;:]*)m|([^\x1b])/g)) {
    if (letra !== undefined) { if (!apagado) fora += letra; continue; }
    const n = (sgr || '0').split(/[;:]/).map(Number);
    for (let i = 0; i < n.length; i++) {
      if (n[i] === 38 || n[i] === 48) i += n[i + 1] === 2 ? 4 : 2;   // cor por extenso: o 2 dela não é "apagado"
      else if (n[i] === 2) apagado = true; else if (n[i] === 0 || n[i] === 22) apagado = false;
    }
  }
  return { fora, apagado };
}

/**
 * O que está escrito na caixa do Claude, numa tela lida com as cores (capture-pane -e): '' quando está livre,
 * null quando não há caixa (escolha aberta, permissão ou outro programa).
 */
export function escritoNaCaixa(cores) {
  const cruas = (cores || '').replace(/\u00a0/g, ' ').split('\n'), limpas = cruas.map((l) => l.replace(/\x1b\[[\d;:]*m/g, '').trimEnd());
  const topo = caixaEm(limpas), pe = topo < 0 ? -1 : limpas.findIndex((l, i) => i > topo + 1 && CAIXA.test(l));
  if (pe < 0 || /^\s*❯\s*\d+\.\s/.test(limpas[topo + 1])) return null;
  let apagado = false; const dentro = [];
  cruas.forEach((l, i) => { const r = semApagado(l, apagado); apagado = r.apagado; if (i > topo && i < pe) dentro.push(r.fora); });
  return dentro.join('\n').replace(PROMPT, '').trim();
}

/** Só a conversa: corta a caixa de digitação e a statusline do pé da tela do Claude. */
export function miolo(texto) {
  const linhas = emLinhas(texto), corte = caixaEm(linhas);
  return corte < 0 ? linhas : linhas.slice(0, corte);
}

/** As últimas linhas com conteúdo, sem buracos em branco seguidos. */
export function resumoDaTela(texto, n = 14) {
  const out = [];
  for (const l of miolo(texto)) if (l.trim() || (out.length && out.at(-1).trim())) out.push(l);
  while (out.length && !out.at(-1).trim()) out.pop();
  return out.slice(-n);
}

/** Texto depois de um rótulo ("Situação:"), juntando a quebra de linha da tela. Vale o último. */
export function trecho(texto, rotulo) {
  const linhas = ultimaResposta(texto).split('\n');
  for (let i = linhas.length - 1; i >= 0; i--) {
    const p = linhas[i].indexOf(rotulo);
    if (p < 0) continue;
    const partes = [linhas[i].slice(p + rotulo.length)];
    for (let j = i + 1; j < linhas.length && j < i + 4; j++) {
      const l = semNumero(linhas[j]);
      if (!l || /^[-+!✻⏺●]/.test(l)) break;
      partes.push(l);
    }
    return partes.join(' ').replace(/\s+/g, ' ').trim().slice(0, 260);
  }
  return null;
}

/** O convite do fim da linha ("RESPONDA, estou esperando…", "Responda só se quiser mudar") serve na tela do terminal; no cartão, tomaria o lugar da pergunta seguinte. */
const semConvite = (t) => t?.replace(/\.? *(?:RESPONDA, estou esperando|Responda só se quiser mudar).*$/, '');

/** Tudo o que ele perguntou na última resposta ("Sua resposta:", "Sua resposta 2:"). */
export function pergunta(texto) {
  const resp = ultimaResposta(texto), rotulos = [...new Set(resp.match(/Sua resposta(?: \d+)?:/g) ?? [])];
  return rotulos.map((r) => semConvite(trecho(texto, r))).filter(Boolean).join(' · ').slice(0, 400)
    || perguntasNumeradas(resp).map((p) => p.texto).join(' · ').slice(0, 400)
    || perguntasDoCerebro(resp).join(' · ').slice(0, 400) || trecho(texto, '🧠 precisa de você:');
}

/**
 * As sugestões que dá para aceitar: "⏸ PARO E ESPERO a resposta 1: …. Para aceitar o padrão (publicar hoje), digite: 1 ok".
 * `sozinha`: um clique responde tudo. Só quando é a única que segura o trabalho e todas as perguntas, da 1 em diante, estão na tela: o começo da resposta pode ter rolado.
 * `quadro`: as perguntas inteiras, para saber se ainda são as que a pessoa leu.
 */
export function sugestoes(texto) {
  // cada aviso começa uma linha; no meio dela, "Sua resposta 2:" ou "▶" é só texto da sugestão
  const INICIO = /^(?:[⏺●] *)?(?:\d+ +(?=[-+!]))?(?:[-+!] +)?(?:P\d+: *)?(?=(?:Sua resposta \d+:|⏸\uFE0F? *PARO E ESPERO a resposta \d+:|▶\uFE0F? *CONTINUO sem a resposta \d+:))/u;
  const resp = ultimaResposta(texto), avisos = resp.split('\n').map((l) => l.trim().replace(INICIO, '\0')).join(' ').split('\0').slice(1);
  const comeca = (re) => avisos.flatMap((a) => { const m = re.exec(a); return m ? [{ n: Number(m[1]), t: a.slice(m[0].length) }] : []; });
  const numeros = new Set(comeca(/^Sua resposta (\d+):/).map((x) => x.n)), paradas = comeca(/^⏸\uFE0F? *PARO E ESPERO a resposta (\d+):/u);
  if (new Set(paradas.map((p) => p.n)).size !== paradas.length) return null;      // número repetido: não dá para saber qual o "ok" responde
  const itens = paradas.flatMap(({ n, t }) => { const m = numeros.has(n) && /Para aceitar o padrão \((.+)\), digite: (\d+) ok\b/u.exec(t); return m && Number(m[2]) === n ? [{ n, texto: m[1].trim() }] : []; });
  if (!itens.length) return null;
  const quadro = avisos.join('\n'), so = (resp.match(/PARO E\s+ESPERO/g) ?? []).length === 1 && !/^[\W\d]*Sua resposta:/mu.test(resp) && !perguntasDoCerebro(resp).length;   // outro jeito de perguntar também segura; na dúvida, a pessoa confere antes
  return { itens, sozinha: so && !numeros.has(0) && numeros.size === Math.max(...numeros), quadro };
}

/** Linha de tela sem recuo nem o número de linha do bloco diff; número do próprio texto ("16.000") fica. */
const semNumero = (l) => l.replace(/^\s*(?:\d+\s+(?=[-+!]))?/, '');

/**
 * "1 · Assunto — 🔵 CONTINUO sem esta resposta: … — pergunta?" ou "2 · Assunto — 🛑 PARO E ESPERO esta resposta: … — pergunta?".
 * Uma por parágrafo; `para` diz se o trabalho ficou parado esperando.
 */
function perguntasNumeradas(resp) {
  return resp.split(/\n\s*\n/).flatMap((p) => {
    const t = p.replace(/\s+/g, ' ').replace(/\*\*|`/g, '').replace(/^\s*[⏺●]\s*/, '').trim();
    if (!/^\d+ · .+(?:🔵 CONTINUO|🛑 PARO)/u.test(t)) return [];
    const partes = t.split(' — ');
    return [{ para: t.includes('🛑 PARO'), texto: partes.length > 2 ? `${partes[0].replace(/^\d+ · /, '')}: ${partes.at(-1)}` : t }];
  });
}

/** Os "🧠 precisa de você" que são pergunta (têm "?" ou "Sem resposta, assumo"), e não só uma tarefa para depois. */
function perguntasDoCerebro(resp) {
  // Junta antes as linhas que a tela quebrou: numa tela estreita a quebra cai até no meio do rótulo.
  const itens = [];
  let aberto = false;
  for (const l of resp.split('\n').map(semNumero)) {
    if (!l) aberto = false;
    else if (aberto && !/^[-+!✻⏺●]/.test(l)) itens[itens.length - 1] += ` ${l}`;
    else { itens.push(l); aberto = true; }
  }
  return itens.flatMap((x) => {
    const t = /🧠 precisa de você:?(.*)/.exec(x.replace(/\s+/g, ' '))?.[1].trim();
    if (!t) return [];
    const semSite = t.replace(/https?:\/\/\S*?\?\s?[\w%.-]+=[^\s?)\]"'”’]*/g, '');                       // "?" de endereço, inteiro ou quebrado, não é pergunta
    return /\?(?![\p{L}\p{N}=&%/])|sem resposta, assumo/iu.test(semSite) ? [t] : [];
  });
}

/** Só o que veio depois da última mensagem do usuário: pergunta antiga já respondida não conta. */
function ultimaResposta(texto) {
  const l = miolo(texto), comCaixa = caixaEm(emLinhas(texto)) >= 0;   // com a caixa na tela, "❯ 1." é mensagem do usuário
  for (let i = l.length - 1; i >= 0; i--) if (PROMPT.test(l[i]) && (comCaixa || !/^\s*❯\s*\d+\./.test(l[i]))) return l.slice(i + 1).join('\n');
  return l.join('\n');
}

/**
 * Com agentes ou fluxo de trabalho no fundo o Claude grava "busy" mesmo depois de responder.
 * Quem diz que a vez dele acabou é a última linha da conversa: "✻ Waiting for 2 background agents to finish".
 */
export function soAgentes(texto) {
  const l = miolo(texto).filter((x) => x.trim() && !/^\s*⎿/.test(x)), i = l.findLastIndex((x) => /^\s*\S\s+Waiting\b/.test(x));
  return i >= 0 && /^\S\s+Waiting for \d+ [^●❯]+ to finish(?: · \d+ .+)?$/.test(l.slice(i).map((x) => x.trim()).join(' '));   // tela estreita quebra o aviso
}

/**
 * esperando  = parou e quer uma resposta: pergunta ou escolha na tela
 * trabalhando = o Claude está respondendo
 * fundo      = o Claude parou, mas um comando ou agentes dele seguem rodando
 * fechar     = terminou, não perguntou nada e disse que pode fechar
 * parado     = parou sem dizer isso; livre = bash ou programa sem sessão do Claude
 */
export function estadoDoTerminal({ status, titulo, texto, temSessao, codex }) {
  if (!temSessao) {
    if (pedeAprovacao(titulo)) return 'esperando';
    if (/^[◐◑◒◓⠀-⣿]/u.test(titulo || '')) return 'trabalhando';
    if (!codex) return 'livre';
    return /Sua resposta(?: \d+)?:/.test(respostaCodex(texto)) ? 'esperando' : 'parado';
  }
  if (status === 'busy' && !soAgentes(texto)) return 'trabalhando';
  const resp = ultimaResposta(texto);
  const escolha = caixaEm(emLinhas(texto)) < 0 && /^\s*❯\s*\d+\.\s/m.test(texto || '');
  if (escolha || /Sua resposta(?: \d+)?:/.test(resp) || perguntasNumeradas(resp).some((p) => p.para) || perguntasDoCerebro(resp).length) return 'esperando';
  if (status === 'shell' || status === 'busy') return 'fundo';
  if (status === 'idle' && podeFechar(texto)) return 'fechar';   // um "🧠 precisa de você" sem pergunta não segura o terminal
  if (/🧠 precisa de você/.test(resp)) return 'esperando';
  if (status === 'idle') return 'parado';
  return 'esperando';
}

// ── Codex ──────────────────────────────────────────────────────────────────
// Ele não grava estado: quem diz é o título (giro = trabalhando, "Action Required" = aprovação) e a tela.
const pedeAprovacao = (titulo) => /^\[ [.!] \] Action Required/.test(titulo || '');
/** Rodapé do Codex, para as abas do RDP, onde não se vê o processo. */
export const ehCodex = (texto) => /^\s*GPT-\S+.*· Context \d+% left/m.test(texto || '');

/** A última resposta do Codex: depois da última mensagem "› " e antes da caixa de digitação. */
export function respostaCodex(texto) {
  const l = emLinhas(texto);
  for (let i = l.length - 1; i > 0; i--) if (/^›/.test(l[i]) && CAIXA.test(l[i - 1])) { l.length = i - 1; break; }
  for (let i = l.length - 1; i >= 0; i--) if (/^› (?!\d+\.)/.test(l[i])) return l.slice(i + 1).join('\n');
  return l.join('\n');
}

/** O que o Codex está perguntando: o motivo da aprovação, ou o "Sua resposta:" do fim. */
export function perguntaCodex(titulo, texto) {
  if (pedeAprovacao(titulo)) {
    const t = emLinhas(texto).join('\n'), m = /Reason:\s*([\s\S]*?)\n\s*(?:\$ |›|\n)/.exec(t);
    return (m?.[1] || 'Pede aprovação para continuar.').replace(/\s+/g, ' ').trim().slice(0, 400);
  }
  const m = /Sua resposta(?: \d+)?:([\s\S]*?)(?:\n\s*\n|\n\s*Worked for|$)/.exec(respostaCodex(texto));
  return m ? m[1].replace(/\s+/g, ' ').trim().slice(0, 400) : null;
}

/** A última resposta tem um "?" que não é de endereço: pode ser pergunta escrita sem o rótulo. Na dúvida, não fecha sem o dono ver. */
export const temInterrogacao = (texto) => /\?(?![\p{L}\p{N}=&%/])/u.test(ultimaResposta(texto));

export const podeFechar = (texto) => {
  const s = ultimaResposta(texto).replace(/\s+/g, ' ');
  return /pode fechar (o|este) terminal/i.test(s) && !/não feche/i.test(s);
};

/** Pasta que aparece na statusline da própria tela: "usuario@maquina:/pasta → outro". */
const pastaNaTela = (texto) => [...(texto || '').matchAll(/\S+@\S+?:(\/\S+)/g)].at(-1)?.[1] ?? null;

/**
 * Liga cada aba à sua sessão pelo nome. Nome repetido desempata pela pasta que está na tela;
 * se ainda sobrar dúvida, a aba fica sem sessão: melhor não dizer do que mostrar o dado errado.
 */
export function casar(abas, sessoes) {
  const usadas = new Set();
  const nomes = new Map();
  for (const a of abas) { const n = limparTitulo(a.titulo); nomes.set(n, (nomes.get(n) || 0) + 1); }
  return abas.map((aba) => {
    const nome = limparTitulo(aba.titulo);
    let c = nome ? sessoes.filter((s) => limparTitulo(s.name) === nome && !usadas.has(s.sessionId)) : [];
    if (c.length > 1 || nomes.get(nome) > 1) {
      const pasta = pastaNaTela(aba.texto);
      c = c.filter((s) => pasta && (pasta === s.cwd || pasta === s.pastaAtual));
      const gemeas = abas.filter((b) => limparTitulo(b.titulo) === nome && pastaNaTela(b.texto) === pasta);
      if (gemeas.length > 1) c = [];
    }
    if (c.length !== 1) return { aba, sessao: null };
    usadas.add(c[0].sessionId);
    return { aba, sessao: c[0] };
  });
}

/** Duas telas iguais: a aba do RDP que só está mostrando um tmux que já tem cartão próprio. */
export function mesmaTela(a, b) {
  const f = (t) => (t || '').split('\n').map((l) => l.trim()).filter(Boolean).slice(-12);
  const x = f(a), y = new Set(f(b));
  return x.length >= 3 && x.filter((l) => y.has(l)).length >= x.length * 0.8;
}

export const pastaDoTranscript = (cwd) => cwd.replace(/[^A-Za-z0-9]/g, '-');
