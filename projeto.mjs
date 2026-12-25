// Em que projeto cada conversa trabalha de verdade. A pasta só diz onde ela abriu; aqui vale onde ela mais mexe.
import { promises as fs } from 'node:fs';

const USOS = 150, LER = 2_000_000, DESCANSO = 30_000;
const escapar = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Pontos por projeto nos últimos usos de ferramenta. Editar vale o dobro; pasta de saídas vale para o projeto do nome. */
export function pontuar(texto, { raiz, casa, projetos, saidas = [] }) {
  const inicios = [escapar(raiz), ...(raiz.startsWith(casa + '/') ? [`(?:~|\\$HOME)${escapar(raiz.slice(casa.length))}`] : [])];
  const caminho = new RegExp(`(?:${inicios.join('|')})/([\\w.-]+)(?:/([\\w.-]+))?`, 'g'), nomes = [...projetos].sort((a, b) => b.length - a.length);
  const pontos = {}; let usos = 0;
  for (const linha of texto.split('\n').reverse()) {
    if (usos >= USOS) break;
    if (!linha.includes('"tool_use"')) continue;
    let j; try { j = JSON.parse(linha); } catch { continue; }
    if (!Array.isArray(j.message?.content)) continue;
    for (const u of j.message.content) {
      if (u?.type !== 'tool_use') continue;
      usos++;
      const vistos = new Set();
      for (const [, p, sub] of (JSON.stringify(u.input) ?? '').matchAll(caminho)) {
        if (!saidas.includes(p)) { if (projetos.has(p)) vistos.add(p); continue; }
        // output/ev-hora-da-troca → hora-da-troca; sem projeto com esse nome, fica o da própria saída
        if (sub && !/\.\w{2,4}$/.test(sub)) vistos.add(nomes.find((n) => n.length > 3 && !saidas.includes(n) && `-${sub}-`.includes(`-${n}-`)) ?? sub);
      }
      for (const v of vistos) pontos[v] = (pontos[v] || 0) + (u.name === 'Edit' || u.name === 'Write' ? 2 : 1);
    }
  }
  return pontos;
}

/** O projeto de cada conversa. O que aparece em mais da metade delas é apoio (anotações, scripts) e pesa menos. */
export function escolher(lista) {
  const em = {}; for (const p of lista) for (const n of Object.keys(p)) em[n] = (em[n] || 0) + 1;
  const peso = (n) => (lista.length >= 5 && em[n] > lista.length / 2 ? 0.4 : 1);
  return lista.map((p) => Object.entries(p).map(([n, v]) => [n, v * peso(n)]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null);
}

/** Lê só o fim do histórico, e só quando ele mudou. */
export function criarLeitor(opcoes) {
  const guardado = new Map(); let pastas = { em: 0, nomes: new Set() };
  const projetos = async () => {
    if (Date.now() - pastas.em > 60_000) pastas = { em: Date.now(), nomes: new Set((await fs.readdir(opcoes.raiz, { withFileTypes: true }).catch(() => [])).filter((d) => d.isDirectory() || d.isSymbolicLink()).map((d) => d.name)) };
    return pastas.nomes;
  };
  async function pontosDe(arq) {
    const g = guardado.get(arq);
    if (g && Date.now() - g.em < DESCANSO) return g.pontos;
    let h;
    try {
      const { size, mtimeMs } = await fs.stat(arq);
      if (g?.mtimeMs === mtimeMs) { g.em = Date.now(); return g.pontos; }
      h = await fs.open(arq); const b = Buffer.alloc(Math.min(size, LER)); await h.read(b, 0, b.length, size - b.length);
      const pontos = pontuar(b.toString(), { ...opcoes, projetos: await projetos() });
      guardado.set(arq, { em: Date.now(), mtimeMs, pontos });
      return pontos;
    } catch { return g?.pontos ?? {}; } finally { await h?.close(); }
  }
  return async (arquivos) => {
    const pontos = []; for (const a of arquivos) pontos.push(await pontosDe(a));
    for (const a of guardado.keys()) if (!arquivos.includes(a)) guardado.delete(a);
    return escolher(pontos);
  };
}
