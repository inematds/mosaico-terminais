// Entrada por código: quem entra aqui digita em terminais da máquina, então nada responde sem login.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DIAS = 30;
export function criarAcesso(pasta) {
  fs.mkdirSync(pasta, { recursive: true, mode: 0o700 });
  const arqCodigo = path.join(pasta, 'codigo'), arqLogins = path.join(pasta, 'logins.json');
  if (!fs.existsSync(arqCodigo)) fs.writeFileSync(arqCodigo, crypto.randomBytes(15).toString('base64url') + '\n', { mode: 0o600 });
  const codigo = fs.readFileSync(arqCodigo, 'utf8').trim();
  const marca = (v) => crypto.createHmac('sha256', codigo).update(v).digest('hex');   // trocar o código derruba todos
  let logins = {};
  try { logins = JSON.parse(fs.readFileSync(arqLogins, 'utf8')); } catch { /* primeiro uso */ }
  const salvar = () => { for (const [k, v] of Object.entries(logins)) if (v <= Date.now()) delete logins[k]; fs.writeFileSync(arqLogins + '.tmp', JSON.stringify(logins), { mode: 0o600 }); fs.renameSync(arqLogins + '.tmp', arqLogins); };
  const chave = (req) => { const c = /(?:^|;\s*)mosaico=([\w-]+)/.exec(req.headers.cookie || '')?.[1]; return c ? marca(c) : ''; };
  let erros = 0, bloqueio = 0;
  return {
    chave,
    vale: (k) => (logins[k] || 0) > Date.now(),
    /** Devolve o cookie, 'errado' ou 'espere'. */
    entrar(tentativa) {
      if (Date.now() < bloqueio) return { erro: 'espere' };
      const a = Buffer.from(marca(String(tentativa ?? '').trim())), b = Buffer.from(marca(codigo));
      if (!crypto.timingSafeEqual(a, b)) { if (++erros >= 8) { erros = 0; bloqueio = Date.now() + 60_000; } return { erro: 'errado' }; }
      erros = 0;
      const v = crypto.randomBytes(32).toString('base64url');
      logins[marca(v)] = Date.now() + DIAS * 864e5; salvar();
      return { cookie: `mosaico=${v}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${DIAS * 86400}` };
    },
    sair(k) { delete logins[k]; salvar(); },
  };
}
