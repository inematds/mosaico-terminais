// Sinais de vida: qual painel roda o Codex e há quanto tempo cada conversa não grava nada. Só leitura.
import { promises as fs, readFileSync, readdirSync, readlinkSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

/** Minutos sem registro, "Trabalhando", para avisar. O comando mais longo do Claude em primeiro plano dura 10. */
export const SILENCIO_MIN = Number(process.env.MOSAICO_SILENCIO_MIN) || 12;

/** Minutos sem sinal, ou null quando ainda está dentro do normal. */
export function semSinal(ultimo, agora = Date.now(), limite = SILENCIO_MIN) {
  if (!ultimo) return null;
  const min = Math.floor((agora - ultimo) / 60_000);
  return min >= limite ? min : null;
}

const mtime = async (f) => (await fs.stat(f).catch(() => ({ mtimeMs: 0 }))).mtimeMs;

/** Última gravação de uma conversa do Claude: o histórico e o que os subagentes dela escrevem. */
export async function atividadeClaude(historico) {
  const extras = await fs.readdir(historico.replace(/\.jsonl$/, ''), { recursive: true }).catch(() => []);
  const pasta = historico.replace(/\.jsonl$/, '');
  const horas = await Promise.all([historico, ...extras.filter((f) => f.endsWith('.jsonl')).map((f) => path.join(pasta, f))].map(mtime));
  return Math.max(0, ...horas) || null;
}

/** O processo do Codex que roda dentro de cada painel: pid do painel → { pasta, casa }. */
export function codexDosPaineis(pids) {
  const achados = new Map();
  if (!pids.length) return achados;
  const quero = new Set(pids);
  for (const d of readdirSync('/proc')) {
    if (!/^\d+$/.test(d)) continue;
    try {
      const args = readFileSync(`/proc/${d}/cmdline`, 'utf8').split('\0');
      if (path.basename(args[0]) !== 'codex' && path.basename(args[1] || '') !== 'codex') continue;
      for (let p = Number(d), i = 0; p > 1 && i < 8; i++) {
        if (quero.has(p)) {
          const casa = readFileSync(`/proc/${d}/environ`, 'utf8').split('\0').find((l) => l.startsWith('CODEX_HOME='))?.slice(11);
          achados.set(p, { pasta: readlinkSync(`/proc/${d}/cwd`), casa: casa || path.join(homedir(), '.codex') });
          break;
        }
        const s = readFileSync(`/proc/${p}/stat`, 'utf8');
        p = Number(s.slice(s.lastIndexOf(')') + 2).split(' ')[1]);
      }
    } catch { /* processo de outro usuário ou que já saiu */ }
  }
  return achados;
}

const pastas = new Map();                    // registro → pasta em que a conversa abriu (não muda)
async function pastaDoRegistro(arq) {
  if (!pastas.has(arq)) {
    const f = await fs.open(arq).catch(() => null);
    if (!f) return null;
    try {
      const b = Buffer.alloc(4096), { bytesRead } = await f.read(b, 0, b.length, 0);
      const m = /"cwd":("(?:[^"\\]|\\.)*")/.exec(b.toString('utf8', 0, bytesRead));
      if (!m) return null;
      pastas.set(arq, JSON.parse(m[1]));
    } catch { return null; } finally { await f.close(); }
  }
  return pastas.get(arq);
}

/**
 * Os registros do Codex naquela pasta (sessions/ano/mês/dia, os 3 dias mais novos), do mais novo para o mais velho.
 */
export async function registrosCodex({ casa, pasta }) {
  let dias = [path.join(casa, 'sessions')];
  for (let nivel = 0; nivel < 3; nivel++) {
    const d = [];
    for (const p of dias) {
      const itens = await fs.readdir(p, { withFileTypes: true }).catch(() => []);
      d.push(...itens.filter((e) => e.isDirectory()).map((e) => path.join(p, e.name)).sort().reverse());
      if (d.length >= 3) break;
    }
    dias = d.slice(0, 3);
  }
  const achados = [];
  for (const dia of dias) {
    for (const nome of await fs.readdir(dia).catch(() => [])) {
      if (!nome.endsWith('.jsonl')) continue;
      const arq = path.join(dia, nome), em = await mtime(arq);
      if (em && (await pastaDoRegistro(arq)) === pasta) achados.push({ arq, em });
    }
  }
  return achados.sort((a, b) => b.em - a.em);
}
/** Última gravação do Codex naquela pasta. Duas conversas na mesma pasta: vale a mais nova, então na dúvida não avisa. */
export const atividadeCodex = async (cx) => (await registrosCodex(cx))[0]?.em ?? null;
