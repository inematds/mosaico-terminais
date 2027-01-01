// Bots na grade: um cartão para cada bot do dono, com os últimos pedidos. Só lê: abre o banco, pergunta e fecha.
// MOSAICO_BOTS aponta um JSON: [{ id, nome, cor, banco, consulta }]. A `consulta` é um SELECT com LIMIT, os em andamento antes e o resto do mais novo para o mais antigo, com as colunas
// id, pedido, resposta, erro, estado (fila | rodando | travado | feito | falhou | cancelado), criado, inicio e fim (em segundos).
import fs from 'node:fs';
import { homedir } from 'node:os';

const ESTADOS = new Set(['fila', 'rodando', 'travado', 'feito', 'falhou', 'cancelado']), ANDANDO = ['rodando', 'travado', 'fila'], NA_LISTA = 40, TETO = 200, NO_CARTAO = 3, GUARDA = 5000;
const curto = (t, n) => { const s = String(t ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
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
  estado: ESTADOS.has(r.estado) ? r.estado : 'feito', criado: ms(r.criado), inicio: ms(r.inicio), fim: ms(r.fim) });

/** Os em andamento ficam todos; dos outros, os mais novos. Lê linha a linha e para no teto: a consulta é do dono e pode vir sem LIMIT. */
function colher(linhas) {
  const l = []; let n = 0, prontos = 0;
  for (const r of linhas) { const i = arrumar(r); if (ANDANDO.includes(i.estado) || prontos++ < NA_LISTA) l.push(i); if (++n >= TETO) break; }
  return l.sort((a, b) => b.criado - a.criado || Number(b.id) - Number(a.id) || 0);
}
const inteiro = (t, n) => (t && t.length > n ? `${t.slice(0, n)}\n\n[cortado aqui: o texto tem ${t.length} letras]` : t);

/** O estado do bot: o que está em andamento vence; sem nada em andamento, vale como acabou o último. */
export function estadoDoBot(itens) {
  for (const e of ANDANDO) if (itens.some((i) => i.estado === e)) return e;
  return itens[0]?.estado === 'falhou' ? 'falhou' : 'parado';
}

export function criarBots(arquivo) {
  const bots = configBots(arquivo), lidos = new Map();
  let Banco;
  async function ler(b) {
    const antes = lidos.get(b.id);
    if (antes && Date.now() < antes.ate) return antes;
    const t = performance.now(); let novo;
    try {
      Banco ??= (await import('node:sqlite')).DatabaseSync;
      if (!fs.existsSync(b.banco)) throw new Error('o banco dele não está no lugar');
      const d = new Banco(b.banco, { readOnly: true, timeout: 200 });
      try { novo = { itens: colher(d.prepare(b.consulta).iterate()) }; } finally { d.close(); }
    } catch (e) { novo = { itens: antes?.itens ?? [], erro: curto(e.message, 160) }; }
    novo.ate = Date.now() + Math.max(GUARDA, (performance.now() - t) * 100);      // a leitura segura o painel: consulta pesada é feita menos vezes
    lidos.set(b.id, novo);
    return novo;
  }
  return {
    /** O que vai no cartão: pouco texto, porque segue no retrato de todo aparelho. */
    async cartoes(agora = Date.now()) {
      const dia = new Date(agora).setHours(0, 0, 0, 0);
      return Promise.all(bots.map(async (b) => {
        const { itens, erro } = await ler(b), conta = (e) => itens.filter((i) => i.estado === e).length, u = itens[0];
        // o que roda vem antes da fila, e a fila antes do que acabou; na tela, o mais antigo em cima
        const fim = itens.find((i) => !ANDANDO.includes(i.estado) && (i.resposta || i.erro)), peso = (i) => (ANDANDO.includes(i.estado) ? ANDANDO.indexOf(i.estado) : ANDANDO.length), mostra = [...itens].sort((x, y) => peso(x) - peso(y)).slice(0, NO_CARTAO).sort((x, y) => x.criado - y.criado);
        return { id: b.id, nome: b.nome, cor: b.cor, estado: erro ? 'sem-leitura' : estadoDoBot(itens), erro: erro ?? null, rodando: conta('rodando'), fila: conta('fila'), hoje: itens.filter((i) => i.criado >= dia).length, ultimo: u?.criado ?? null,
          itens: mostra.map((i) => ({ id: i.id, estado: i.estado, criado: i.criado, pedido: curto(i.pedido, 90) })), frase: fim ? curto((fim.estado === 'falhou' && fim.erro) || fim.resposta || fim.erro, 260) : null };
      }));
    },
    /** A lista inteira de um bot, com pedido e resposta completos. */
    async detalhe(id) {
      const b = bots.find((x) => x.id === id); if (!b) return null;
      const { itens, erro } = await ler(b);
      return { id, nome: b.nome, erro: erro ?? null, itens: itens.map((i) => ({ ...i, pedido: inteiro(i.pedido, 20000), resposta: inteiro(i.resposta, 60000), erro: inteiro(i.erro, 20000) })) };
    },
  };
}
