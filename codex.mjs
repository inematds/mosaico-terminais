// Cota do Codex, lida do que ele mesmo grava em ~/.codex*/sessions. Sem API: do login só sai o e-mail, para dar nome à conta.
import { promises as fs } from 'node:fs';
import path from 'node:path';

const FIM = 96 * 1024, SEMANA = 7 * 86400;
const lista = async (p) => fs.readdir(p, { withFileTypes: true }).catch(() => []);

/** Os blocos "rate_limits" do fim de um registro, do mais novo para o mais velho. A primeira linha pode vir cortada. */
export function blocos(texto) {
  const out = [];
  for (const l of texto.split('\n').reverse()) {
    if (!l.includes('"rate_limits"')) continue;
    try { const r = JSON.parse(l), b = r.payload?.rate_limits; if (b && typeof b === 'object') out.push({ ...b, em: Date.parse(r.timestamp) / 1000 || null }); } catch { /* linha cortada */ }
  }
  return out;
}

const dois = (n) => String(n).padStart(2, '0');
/** Hoje: "04:00"; outro dia: "31/12 11:00". Igual às cotas do Claude. */
export function quando(s, agora) {
  const d = new Date(s * 1000), h = `${dois(d.getHours())}:${dois(d.getMinutes())}`;
  return d.toDateString() === new Date(agora * 1000).toDateString() ? h : `${dois(d.getDate())}/${dois(d.getMonth() + 1)} ${h}`;
}

/** Cota de uma conta pelos registros, do mais novo para o mais velho; null se nenhum deles diz. */
export function cotaDe(textos, agora) {
  for (const t of textos) {
    const b = blocos(t);
    if (typeof b[0]?.rate_limit_reached_type === 'string' && !b[0].primary) return { em: b[0].em, semCredito: true };   // barrada: a leitura de antes não vale mais
    const r = b.find((x) => typeof x.primary?.used_percent === 'number');
    if (!r) continue;                          // sessão recém-aberta, ou só o bloco "premium", que vem vazio
    const c = { em: r.em };
    for (const j of [r.primary, r.secondary]) {   // no plano Business a primeira janela já é a semana
      if (typeof j?.used_percent !== 'number') continue;
      const k = j.window_minutes >= 1440 ? 'semana' : 'h5', zerou = j.resets_at < agora;
      c[k] = zerou ? 0 : Math.round(j.used_percent); c[k + 'Zera'] = zerou || !j.resets_at ? null : quando(j.resets_at, agora);
    }
    return c;
  }
  return null;
}

async function fimDe(arq) {
  const f = await fs.open(arq).catch(() => null);
  if (!f) return '';
  try { const { size } = await f.stat(), n = Math.min(size, FIM), b = Buffer.alloc(n); await f.read(b, 0, n, size - n); return b.toString('utf8'); } catch { return ''; } finally { await f.close(); }
}

/** Registros mais novos dos 3 últimos dias com uso (sessions/ano/mês/dia). */
async function registros(raiz) {
  let dias = [raiz];
  for (let i = 0; i < 3; i++) {
    const d = [];
    for (const p of dias) { d.push(...(await lista(p)).filter((e) => e.isDirectory() && /^\d+$/.test(e.name)).map((e) => path.join(p, e.name)).sort().reverse()); if (d.length >= 3) break; }
    dias = d.slice(0, 3);
  }
  const arqs = (await Promise.all(dias.map(async (d) => (await lista(d)).filter((e) => e.name.endsWith('.jsonl')).map((e) => path.join(d, e.name))))).flat();
  const com = await Promise.all(arqs.map(async (a) => ({ a, m: (await fs.stat(a).catch(() => ({ mtimeMs: 0 }))).mtimeMs })));
  return com.sort((x, y) => y.m - x.m).slice(0, 30);
}

async function login(pasta) {
  try {
    const t = JSON.parse(await fs.readFile(path.join(pasta, 'auth.json'), 'utf8')).tokens;
    const email = JSON.parse(Buffer.from(t.id_token.split('.')[1], 'base64url').toString('utf8')).email;
    return { nome: email.split('@')[0].split('.')[0], chave: `${email}|${t.account_id ?? ''}` };
  } catch { return { nome: path.basename(pasta).replace(/^\.codex-?/, '') || 'principal', chave: pasta }; }
}

export function criarCotasCodex(casa, validade = 60_000) {
  let em = 0, valor = [], curso = null;
  async function ler() {
    const agora = Date.now() / 1000, contas = new Map();
    for (const e of (await lista(casa)).filter((x) => /^\.codex(-[\w-]+)?$/.test(x.name))) {
      const pasta = path.join(casa, e.name);
      if (!(await fs.stat(path.join(pasta, 'auth.json')).catch(() => null))) continue;
      const { nome, chave } = await login(pasta);
      let c = null;
      for (const { a, m } of await registros(path.join(pasta, 'sessions'))) { if (agora - m / 1000 > SEMANA) break; c = cotaDe([await fimDe(a)], agora); if (c) break; }
      const velha = contas.get(chave), nova = { servico: 'Codex', conta: nome, em: null, ...(c ?? { semUso: true }) };
      if (!velha || (nova.em ?? 0) > (velha.em ?? 0)) contas.set(chave, nova);   // duas pastas com o mesmo login: vale a leitura mais nova
    }
    return [...contas.values()].sort((a, b) => a.conta.localeCompare(b.conta));
  }
  /** Nunca atrasa a tela: devolve o que já tem e relê por trás, no máximo uma vez por minuto. */
  return async () => {
    if (!curso && Date.now() - em > validade) curso = ler().then((v) => { valor = v; }, (e) => console.error('cota do Codex:', e.message)).finally(() => { em = Date.now(); curso = null; });
    if (!em) await curso;
    return valor;
  };
}
