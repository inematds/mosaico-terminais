// mosaico.sh projeto [número] <nome|auto> — corrige, pelo terminal, o nome do projeto que o Mosaico mostra.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const sair = (m) => { console.error(m); process.exit(1); };
const args = process.argv.slice(2), numero = /^#?\d+$/.test(args[0] || '') && args.length > 1 ? Number(args.shift().replace('#', '')) : null, nome = args.join(' ').trim();
if (!nome) sair('Uso: mosaico.sh projeto [número] <nome>   (auto = volta ao automático; sem número, vale para o terminal onde você está)');
const estado = process.env.MOSAICO_ESTADO || path.join(import.meta.dirname, '.state'), U = `http://127.0.0.1:${process.env.MOSAICO_PORTA || 8796}`;
let terminal = null;
if (numero === null) {
  if (!process.env.TMUX) sair('Este terminal não está no Mosaico. Diga o número: mosaico.sh projeto 12 nome');
  try { terminal = execFileSync('tmux', ['display-message', '-p', ...(process.env.TMUX_PANE ? ['-t', process.env.TMUX_PANE] : []), '#S'], { encoding: 'utf8' }).trim(); } catch { sair('Não consegui saber em que terminal você está. Diga o número.'); }
}
const pede = (rota, corpo, cookie) => fetch(U + rota, { method: 'POST', headers: { Origin: U, ...(cookie && { Cookie: cookie }) }, body: JSON.stringify(corpo) }).catch(() => sair('O Mosaico não está no ar. Veja: mosaico.sh estado'));
const e = await pede('/entrar', { codigo: fs.readFileSync(path.join(estado, 'codigo'), 'utf8') });
if (!e.ok) sair((await e.json()).erro);
const cookie = e.headers.get('set-cookie').split(';')[0];
const r = await pede('/api/projeto', { ...(numero === null ? { id: 't:' + terminal } : { numero }), nome: nome === 'auto' ? null : nome }, cookie), j = await r.json();
await pede('/api/sair', {}, cookie);
if (!r.ok) sair(j.erro);
console.log(`Terminal ${j.numero} (${j.titulo}): projeto ${j.projeto ?? 'sem nome'}${nome === 'auto' ? ', no automático' : ''}`);
