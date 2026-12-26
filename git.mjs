// A pasta da conversa está atualizada? "sem commit" (há alteração fora do git) ou "sem push" (commit que não subiu).
import { execFile } from 'node:child_process';
import os from 'node:os';
import { promisify } from 'node:util';

const roda = promisify(execFile), guardado = new Map();
async function ler(pasta) {
  const git = async (...a) => (await roda('git', ['-C', pasta, ...a], { env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' }, timeout: 3000, maxBuffer: 4e6 })).stdout;
  try {
    if ((await git('rev-parse', '--show-toplevel')).trim() === os.homedir()) return null;   // a pasta pessoal não é projeto
    const [cab, ...sujos] = (await git('status', '--porcelain', '--branch')).trim().split('\n');
    return sujos.length ? 'sem commit' : /\[ahead /.test(cab) ? 'sem push' : null;
  } catch { return null; }                                    // não é repositório
}
export function pendenciaGit(pasta, validade = 15_000) {
  let g = guardado.get(pasta);
  if (!g || Date.now() - g.em >= validade) guardado.set(pasta, g = { em: Date.now(), r: ler(pasta) });
  return g.r;
}
