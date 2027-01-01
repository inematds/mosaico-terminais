// Bots na grade: um cartão para cada bot do dono, com os últimos pedidos. Só lê: abre o banco, pergunta e fecha.
// MOSAICO_BOTS aponta um JSON: [{ id, nome, cor, banco, consulta }]. A `consulta` é um SELECT do mais novo para o mais antigo, com as colunas
// id, pedido, resposta, erro, estado (fila | rodando | travado | feito | falhou | cancelado), criado, inicio e fim (em segundos).
import fs from 'node:fs';
import { homedir } from 'node:os';

const ESTADOS = new Set(['fila', 'rodando', 'travado', 'feito', 'falhou', 'cancelado']), NA_LISTA = 40, NO_CARTAO = 3, GUARDA = 5000;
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

/** O estado do bot: o que está em andamento vence; sem nada em andamento, vale como acabou o último. */
export function estadoDoBot(itens) {
  for (const e of ['rodando', 'travado', 'fila']) if (itens.some((i) => i.estado === e)) return e;
  return itens[0]?.estado === 'falhou' ? 'falhou' : 'parado';
}

export function criarBots(arquivo) {
  const bots = configBots(arquivo), lidos = new Map();
  let Banco;
  async function ler(b) {
    const antes = lidos.get(b.id);
    if (antes && Date.now() - antes.em < GUARDA) return antes;
    let novo;
    try {
      Banco ??= (await import('node:sqlite')).DatabaseSync;
      if (!fs.existsSync(b.banco)) throw new Error('o banco dele não está no lugar');
      const d = new Banco(b.banco, { readOnly: true, timeout: 200 });
      try { novo = { em: Date.now(), itens: d.prepare(b.consulta).all().slice(0, NA_LISTA).map(arrumar) }; } finally { d.close(); }
    } catch (e) { novo = { em: Date.now(), itens: antes?.itens ?? [], erro: curto(e.message, 160) }; }
    lidos.set(b.id, novo);
    return novo;
  }
  return {
    /** O que vai no cartão: pouco texto, porque segue no retrato de todo aparelho. */
    async cartoes(agora = Date.now()) {
      const dia = new Date(agora).setHours(0, 0, 0, 0);
      return Promise.all(bots.map(async (b) => {
        const { itens, erro } = await ler(b), conta = (e) => itens.filter((i) => i.estado === e).length, u = itens[0];
        // em andamento primeiro, para não sumir atrás de pedidos mais novos; na tela, o mais antigo em cima
        const ativos = itens.filter((i) => ['rodando', 'travado', 'fila'].includes(i.estado)), mostra = [...ativos, ...itens.filter((i) => !ativos.includes(i))].slice(0, NO_CARTAO).sort((x, y) => x.criado - y.criado);
        return { id: b.id, nome: b.nome, cor: b.cor, estado: erro ? 'sem-leitura' : estadoDoBot(itens), erro: erro ?? null, rodando: conta('rodando'), fila: conta('fila'), hoje: itens.filter((i) => i.criado >= dia).length, ultimo: u?.criado ?? null,
          itens: mostra.map((i) => ({ id: i.id, estado: i.estado, criado: i.criado, pedido: curto(i.pedido, 90) })), frase: u ? curto(u.erro && u.estado === 'falhou' ? u.erro : u.resposta, 260) || null : null };
      }));
    },
    /** A lista inteira de um bot, com pedido e resposta completos. */
    async detalhe(id) {
      const b = bots.find((x) => x.id === id); if (!b) return null;
      const { itens, erro } = await ler(b);
      return { id, nome: b.nome, erro: erro ?? null, itens: itens.map((i) => ({ ...i, pedido: i.pedido.slice(0, 6000), resposta: i.resposta?.slice(0, 12000) ?? null, erro: i.erro?.slice(0, 2000) ?? null })) };
    },
  };
}
