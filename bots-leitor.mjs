// Processo à parte que lê o banco de um bot: consulta lenta não segura os terminais, e dá para encerrar no meio (uma thread não para dentro do SQLite). Só leitura.
import fs from 'node:fs';

const ANDANDO = ['rodando', 'travado', 'fila'];
/** Os em andamento ficam todos; dos outros, só os primeiros. Lê linha a linha e para no teto: a consulta é do dono e pode vir sem LIMIT. */
function colher(linhas, naLista, teto) {
  const l = []; let n = 0, prontos = 0;
  for (const r of linhas) { if (ANDANDO.includes(r.estado) || prontos++ < naLista) l.push({ ...r }); if (++n >= teto) break; }
  return l;
}
process.on('disconnect', () => process.exit());
process.on('message', async ({ banco, consulta, naLista, teto }) => {
  try {
    const { DatabaseSync } = await import('node:sqlite');
    if (!fs.existsSync(banco)) throw new Error('o banco dele não está no lugar');
    const d = new DatabaseSync(banco, { readOnly: true, timeout: 200 });
    try { process.send({ linhas: colher(d.prepare(consulta).iterate(), naLista, teto) }); } finally { d.close(); }
  } catch (e) { process.send({ erro: e.message }); }
});
