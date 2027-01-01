// Bots na grade: um cartão para cada bot do dono, com os últimos pedidos. Só lê: abre o banco, pergunta e fecha.
// MOSAICO_BOTS aponta um JSON: [{ id, nome, cor, banco, consulta }]. A `consulta` é um SELECT com LIMIT, os em andamento antes e o resto do mais novo para o mais antigo, com as colunas
// id, pedido, resposta, erro, estado (fila | rodando | travado | feito | falhou | cancelado), criado, inicio e fim (em segundos).
// Coluna opcional `sessao`: o número da conversa do Claude daquele pedido; com ela, a lista ganha Abrir no terminal.
import { fork } from 'node:child_process';
import fs from 'node:fs';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

const ESTADOS = new Set(['fila', 'rodando', 'travado', 'feito', 'falhou', 'cancelado']), ANDANDO = ['rodando', 'travado', 'fila'], NA_LISTA = 40, TETO = 1000, NO_CARTAO = 3, GUARDA = 5000;
const curto = (t, n) => { const s = String(t ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
/** Vai parar numa linha de comando: só letra, número, traço e sublinhado, e nunca começando com traço. */
const sid = (s) => (/^[A-Za-z0-9][\w-]{7,63}$/.test(s ?? '') ? String(s) : null);
/** O nome do terminal só aceita letra simples: "Título (v3)" vira "Titulo-v3", e não "T-tulo--v3-". */
const semAcento = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '');
const ms = (s) => (Number(s) > 0 ? Number(s) * 1000 : null);

export function configBots(arquivo) {
  if (!arquivo) return [];
  try {
    const l = JSON.parse(fs.readFileSync(arquivo, 'utf8')), vistos = new Set();
    if (!Array.isArray(l)) throw new Error('esperava uma lista');
    return l.filter((b) => b && ['id', 'nome', 'banco', 'consulta'].every((k) => typeof b[k] === 'string' && b[k]) && !vistos.has(b.id) && vistos.add(b.id))
      .map((b) => ({ id: b.id, nome: b.nome, cor: /^[a-z]+$/.test(b.cor ?? '') ? b.cor : 'cinza', banco: b.banco.replace(/^~(?=\/)/, homedir()), consulta: b.consulta }));
  } catch (e) { console.error(`MOSAICO_BOTS: ${e.message}`); return []; }
}
const arrumar = (r) => ({ id: String(r.id), pedido: String(r.pedido ?? '').trim() || 'pedido sem texto', resposta: String(r.resposta ?? '').trim() || null, erro: String(r.erro ?? '').trim() || null,
  estado: ESTADOS.has(r.estado) ? r.estado : 'feito', criado: ms(r.criado), inicio: ms(r.inicio), fim: ms(r.fim), sessao: sid(r.sessao) });

/** O estado do bot: o que está em andamento vence; sem nada em andamento, vale como acabou o último. */
export function estadoDoBot(itens) {
  for (const e of ANDANDO) if (itens.some((i) => i.estado === e)) return e;
  return itens[0]?.estado === 'falhou' ? 'falhou' : 'parado';
}

/** Há trabalho nesta conversa? Pedido em andamento que ainda não diz a conversa conta também: pode ser nela. */
const ocupada = (itens, s) => itens.some((i) => ANDANDO.includes(i.estado) && (!i.sessao || i.sessao === s));

const ordenar = (l) => l.map(arrumar).sort((a, b) => b.criado - a.criado || Number(b.id) - Number(a.id) || 0);

/** `espera`: quanto o cartão aguarda uma leitura antes de seguir com a anterior. `prazo`: quando a leitura é abandonada. */
export function criarBots(arquivo, { espera = 300, prazo = 10_000 } = {}) {
  const bots = configBots(arquivo), lidos = new Map(), indo = new Map(), leitores = new Map();
  const soltar = (b) => { leitores.get(b.id)?.kill('SIGKILL'); leitores.delete(b.id); };
  const perguntar = (b) => new Promise((ok) => {
    let w = leitores.get(b.id);
    if (!w) { w = fork(fileURLToPath(new URL('./bots-leitor.mjs', import.meta.url)), { execArgv: ['--no-warnings'], stdio: ['ignore', 'ignore', 'ignore', 'ipc'] }); w.unref(); w.channel.unref(); leitores.set(b.id, w); }
    const fim = (r, solta) => { clearTimeout(t); w.removeAllListeners(); if (solta) { w.on('error', () => {}); soltar(b); } ok(r); };
    const t = setTimeout(() => fim({ erro: `a consulta passou de ${Math.round(prazo / 1000)} s` }, true), prazo);
    w.once('message', (r) => fim(r)).once('error', (e) => fim({ erro: e.message }, true)).once('exit', () => fim({ erro: 'a leitura parou no meio' }, true));
    w.send({ banco: b.banco, consulta: b.consulta, naLista: NA_LISTA, teto: TETO }, (e) => e && fim({ erro: e.message }, true));
  });
  /** Uma leitura por vez para cada bot; quem chega no meio espera a mesma. */
  function ler(b) {
    const antes = lidos.get(b.id);
    if (antes && Date.now() < antes.ate) return Promise.resolve(antes);
    if (!indo.has(b.id)) indo.set(b.id, (async () => {
      const t = performance.now(), r = await perguntar(b), novo = r.erro ? { itens: antes?.itens ?? [], erro: curto(r.erro, 160) } : { itens: ordenar(r.linhas) };
      novo.ate = Date.now() + Math.max(GUARDA, (performance.now() - t) * 10);      // consulta pesada é feita menos vezes
      lidos.set(b.id, novo); indo.delete(b.id); return novo;
    })());
    return indo.get(b.id);
  }
  const semEsperar = (b) => { let t; return Promise.race([ler(b), new Promise((ok) => { t = setTimeout(() => ok(lidos.get(b.id) ?? { itens: [], lendo: true }), espera); })]).finally(() => clearTimeout(t)); };
  return {
    /** O que vai no cartão: pouco texto, porque segue no retrato de todo aparelho. */
    async cartoes(agora = Date.now()) {
      const dia = new Date(agora).setHours(0, 0, 0, 0);
      return Promise.all(bots.map(async (b) => {
        const { itens, erro, lendo } = await semEsperar(b), conta = (e) => itens.filter((i) => i.estado === e).length, u = itens[0];
        // o que roda vem antes da fila, e a fila antes do que acabou; na tela, o mais antigo em cima
        const fim = itens.find((i) => !ANDANDO.includes(i.estado) && (i.resposta || i.erro)), peso = (i) => (ANDANDO.includes(i.estado) ? ANDANDO.indexOf(i.estado) : ANDANDO.length), mostra = [...itens].sort((x, y) => peso(x) - peso(y)).slice(0, NO_CARTAO).sort((x, y) => x.criado - y.criado);
        return { id: b.id, nome: b.nome, cor: b.cor, estado: erro ? 'sem-leitura' : lendo ? 'lendo' : estadoDoBot(itens), erro: erro ?? null, rodando: conta('rodando'), fila: conta('fila'), hoje: itens.filter((i) => i.criado >= dia).length, ultimo: u?.criado ?? null,
          itens: mostra.map((i) => ({ id: i.id, estado: i.estado, criado: i.criado, pedido: curto(i.pedido, 90) })), frase: fim ? curto((fim.estado === 'falhou' && fim.erro) || fim.resposta || fim.erro, 260) : null };
      }));
    },
    /** A lista inteira de um bot, com pedido e resposta completos. O número da conversa não sai daqui: `terminal` diz só se dá para abrir. */
    async detalhe(id) {
      const b = bots.find((x) => x.id === id); if (!b) return null;
      const { itens, erro } = await ler(b);
      return { id, nome: b.nome, erro: erro ?? null, itens: itens.map(({ sessao, ...i }) => ({ ...i, terminal: sessao ? (ocupada(itens, sessao) ? 'ocupado' : 'livre') : null })) };
    },
    /** A conversa de um pedido, conferida no banco agora, e não na leitura guardada: { sid, nome } ou { erro }. */
    async conversa(id, pedido) {
      const b = bots.find((x) => x.id === id); if (!b) return { erro: 'Este bot não está na configuração.' };
      await indo.get(b.id); lidos.has(b.id) && (lidos.get(b.id).ate = 0);
      const { itens, erro } = await ler(b), i = itens.find((x) => x.id === pedido);
      if (erro) return { erro: `Não consegui conferir se ele está trabalhando: ${erro}` };
      if (!i) return { erro: 'Este pedido não está mais na lista.' };
      if (!i.sessao) return { erro: 'Este pedido não guardou a conversa.' };
      return ocupada(itens, i.sessao) ? { erro: `${b.nome} está trabalhando agora. Abra quando ele terminar.` } : { sid: i.sessao, nome: semAcento(`${b.nome} ${curto(i.pedido, 30)}`) };
    },
  };
}
