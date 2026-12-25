// Um número curto e fixo para cada terminal: não muda com a ordem da grade nem com o aparelho.
import fs from 'node:fs';
import path from 'node:path';

const GUARDA = 60 * 60_000;                    // quem fechou segura o número por uma hora, para ele não trocar de dono logo

export function criarNumeros(pasta, agora = Date.now) {
  const arq = path.join(pasta, 'numeros.json');
  let l = [];                                  // { n, id do cartão, sid da conversa, visto }
  try { l = JSON.parse(fs.readFileSync(arq, 'utf8')).filter((r) => Number.isInteger(r?.n) && r.n > 0 && typeof r.id === 'string').map((r) => ({ n: r.n, id: r.id, sid: r.sid ?? null, visto: agora() })); } catch { /* primeiro uso */ }
  const texto = () => JSON.stringify(l.map(({ n, id, sid }) => ({ n, id, sid })));
  let gravado = texto();
  /** Põe c.numero em cada cartão. `presas`: conversas que caíram e ainda podem voltar. */
  return function numerar(cartoes, presas = new Set()) {
    const t = agora(), donos = new Map(), usados = new Set();
    const tomar = (c, r) => { if (!r || usados.has(r)) return false; donos.set(c, r); usados.add(r); return true; };
    for (const c of cartoes) tomar(c, l.find((r) => r.id === c.id));
    for (const c of cartoes) if (!donos.has(c) && c.sid) tomar(c, l.find((r) => r.sid === c.sid && !usados.has(r)));   // a mesma conversa, em outro terminal
    l = l.filter((r) => usados.has(r) || t - r.visto < GUARDA || presas.has(r.sid));
    for (const c of cartoes) {
      let r = donos.get(c);
      if (!r) { const ocupados = new Set(l.map((x) => x.n)); let n = 1; while (ocupados.has(n)) n++; r = { n }; l.push(r); }
      Object.assign(r, { id: c.id, sid: c.sid ?? r.sid ?? null, visto: t }); c.numero = r.n;
    }
    const txt = texto();
    if (txt !== gravado) { fs.writeFileSync(arq + '.tmp', txt, { mode: 0o600 }); fs.renameSync(arq + '.tmp', arq); gravado = txt; }
  };
}
