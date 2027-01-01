// O que roda dentro de um terminal: as portas que ele abriu e os comandos além do Claude. Lê só o /proc.
import { readFileSync, readdirSync, readlinkSync } from 'node:fs';

/** inode do socket → porta, de tudo o que está em escuta nesta máquina. */
function escutando() {
  const m = new Map();
  for (const f of ['/proc/net/tcp', '/proc/net/tcp6']) {
    let t = ''; try { t = readFileSync(f, 'utf8'); } catch { continue; }
    for (const l of t.split('\n').slice(1)) { const c = l.trim().split(/\s+/); if (c[3] === '0A') m.set(c[9], parseInt(c[1].slice(c[1].lastIndexOf(':') + 1), 16)); }
  }
  return m;
}
export const portasNoAr = () => new Set(escutando().values());

const filhosDe = (p) => { try { return readdirSync(`/proc/${p}/task`).flatMap((t) => readFileSync(`/proc/${p}/task/${t}/children`, 'utf8').split(' ').filter(Boolean).map(Number)); } catch { return []; } };
const sessaoDe = (p) => { try { const s = readFileSync(`/proc/${p}/stat`, 'utf8'); return s.slice(s.lastIndexOf(')') + 2).split(' ')[3]; } catch { return null; } };
const linhaDe = (p) => { try { return readFileSync(`/proc/${p}/cmdline`, 'utf8'); } catch { return ''; } };
/**
 * Há algo rodando neste terminal além do Claude parado? Conta o que não é caminho até o Claude (um comando solto com &)
 * e, dentro dele, o que a ferramenta Bash abriu: ela põe cada comando numa sessão própria do sistema. Os servidores MCP,
 * que o Claude deixa ligados, ficam na sessão dele e não contam.
 */
export function rodaMais(painel, claude) {
  const caminho = new Set(), pais = new Map(), fila = [painel], dentro = new Set();
  for (let p; (p = fila.pop()) !== undefined;) for (const f of filhosDe(p)) if (!pais.has(f)) { pais.set(f, p); fila.push(f); }
  for (let p = claude; p !== undefined; p = pais.get(p)) caminho.add(p);
  for (const p of pais.keys()) { let q = p; while (q !== undefined && q !== claude) q = pais.get(q); if (q === claude) dentro.add(p); }
  return [...pais.keys()].some((p) => (dentro.has(p) ? linhaDe(p).includes('/shell-snapshots/') || sessaoDe(p) !== sessaoDe(claude) : !caminho.has(p) && !!linhaDe(p)));
}

/** As portas abertas por programas que nasceram neste processo. O Claude abre uma para si mesmo: ela não conta. */
export function portasDe(pid) {
  const no = escutando(), out = new Set(), fila = [pid];
  for (let p; (p = fila.pop()) !== undefined;) {
    let nome = ''; try { nome = readFileSync(`/proc/${p}/comm`, 'utf8').trim(); } catch { continue; }
    fila.push(...filhosDe(p));
    if (nome === 'claude') continue;
    try { for (const f of readdirSync(`/proc/${p}/fd`)) { const i = /^socket:\[(\d+)\]$/.exec((() => { try { return readlinkSync(`/proc/${p}/fd/${f}`); } catch { return ''; } })())?.[1]; if (i && no.has(i)) out.add(no.get(i)); } } catch { /* de outro usuário */ }
  }
  return [...out];
}
