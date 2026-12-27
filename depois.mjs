// "Ver depois": o dono separa uma pergunta para responder mais tarde. Vale para aquela pergunta, em todos os aparelhos.
import fs from 'node:fs';
import path from 'node:path';

export function criarDepois(pasta) {
  const arq = path.join(pasta, 'depois.json');
  let m = new Map();                           // conversa → { desde, pergunta } de quando foi separada
  try { m = new Map(JSON.parse(fs.readFileSync(arq, 'utf8')).filter((r) => typeof r?.[0] === 'string' && r[1] && typeof r[1] === 'object')); } catch { /* primeiro uso */ }
  const salvar = () => { fs.writeFileSync(arq + '.tmp', JSON.stringify([...m]), { mode: 0o600 }); fs.renameSync(arq + '.tmp', arq); };
  const foto = (c) => ({ desde: c.desde ?? null, pergunta: c.pergunta ?? null });
  /** Voltou a trabalhar, ou (sem ninguém olhando) já é outra pergunta: a separação acabou. */
  const acabou = (c, r) => c.estado === 'trabalhando' || (c.estado === 'esperando' && (c.codex || r.desde !== (c.desde ?? null)) && (!c.pergunta || r.pergunta !== c.pergunta));
  return {
    /** Troca "esperando" por "depois" nos cartões separados. */
    aplicar(cartoes, chaveDe) {
      let mudou = false;
      for (const c of cartoes) {
        const k = chaveDe(c), r = m.get(k);
        if (!r) continue;
        if (acabou(c, r)) { m.delete(k); mudou = true; } else if (c.estado === 'esperando') c.estado = 'depois';
      }
      if (mudou) salvar();
    },
    separar(k, c) { m.delete(k); m.set(k, foto(c)); while (m.size > 300) m.delete(m.keys().next().value); salvar(); },
    voltar(k) { if (m.delete(k)) salvar(); },
  };
}
