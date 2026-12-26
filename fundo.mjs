// O que roda sem tela: robôs (claude -p, codex exec), vigias, horários e serviços do usuário. Só leitura.
import { execFile } from 'node:child_process';
import { promises as fs, readFileSync, readdirSync, readlinkSync } from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

const roda = promisify(execFile), DIA = 86_400_000;
const curto = (t, n) => { const s = String(t ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const proc = (pid, f) => { try { return readFileSync(`/proc/${pid}/${f}`, 'utf8'); } catch { return ''; } };
const argv = (pid) => proc(pid, 'cmdline').split('\0').filter(Boolean);
const pai = (pid) => { const s = proc(pid, 'stat'); return s ? Number(s.slice(s.lastIndexOf(')') + 2).split(' ')[1]) : 0; };
const lerJsonl = (t) => t.split('\n').flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });   // a primeira e a última linha podem vir cortadas

async function pedaco(arq, tamanho, doFim) {
  const f = await fs.open(arq).catch(() => null);
  if (!f) return '';
  try { const { size } = await f.stat(), n = Math.min(size, tamanho), b = Buffer.alloc(n); await f.read(b, 0, n, doFim ? size - n : 0); return b.toString('utf8'); } catch { return ''; } finally { await f.close(); }
}

// ── histórico: serve para o Claude e para o Codex ───────────────────────────
const textoDe = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.map((x) => x?.text ?? '').join('\n') : '').trim();
/** O primeiro pedido da conversa. */
export function pedidoDe(linhas) {
  for (const l of linhas) {
    const p = l.payload;
    const t = l.type === 'user' ? textoDe(l.message?.content) : p?.type === 'user_message' ? textoDe(p.message) : '';
    if (t) return t;
  }
  return null;
}
/** As últimas ações: o que disse e que ferramenta usou, da mais nova para a mais velha. */
export function acoesDe(linhas, n = 12) {
  const out = [];
  const breve = (i) => { const o = typeof i === 'string' ? (() => { try { return JSON.parse(i); } catch { return { x: i }; } })() : i ?? {}; return curto(o.description || o.command || o.cmd || o.file_path || o.pattern || o.query || o.url || Object.values(o).find((v) => typeof v === 'string') || '', 200); };
  for (const l of linhas) {
    const em = Date.parse(l.timestamp) || null, p = l.payload;
    if (l.type === 'assistant') for (const c of Array.isArray(l.message?.content) ? l.message.content : []) {
      if (c.type === 'text' && c.text.trim()) out.push({ em, fala: curto(c.text, 400) }); else if (c.type === 'tool_use') out.push({ em, usa: c.name, com: breve(c.input) });
    }
    else if (p?.type === 'agent_message') out.push({ em, fala: curto(textoDe(p.message), 400) });
    else if (p?.type === 'function_call' || p?.type === 'custom_tool_call') out.push({ em, usa: p.name, com: breve(p.arguments ?? p.input) });
  }
  return out.slice(-n).reverse();
}

// ── de onde veio ────────────────────────────────────────────────────────────
const CASCA = /^(ba|da|z)?sh$|^timeout$|^env$|^systemd$|^tmux/, INTERPRETE = /^(python[\d.]*|node|bash|sh)$/;
/** O programa por trás de uma linha de comando: "bash x/inema-traduz -o a" → "inema-traduz". Casca pura não conta. */
export function programa(a) {
  const i = a[0] === 'timeout' ? 2 : 0, b = path.basename(a[i] ?? '');
  if (INTERPRETE.test(b)) return a[i + 1] && !a[i + 1].startsWith('-') ? path.basename(a[i + 1]) : null;
  return !b || CASCA.test(b) || /^(claude|codex)$/.test(b) ? null : b;
}
/** Quem disparou: o programa mais perto, a unidade do systemd e a conversa de cima, se houver. */
function origem(pid, sessoes) {
  const o = { programa: null, unidade: proc(pid, 'cgroup').trim().split('/').at(-1).match(/^(.+)\.service$/)?.[1] ?? null, sid: null };
  for (let p = pai(pid), i = 0; p > 1 && i < 14; p = pai(p), i++) {
    const s = sessoes.get(p);
    if (s) { o.sid = s; break; }
    o.programa ??= programa(argv(p));
  }
  if (/^(user@|gnome-|tmux)/.test(o.unidade ?? '')) o.unidade = null;
  return o;
}
const opcao = (a, nome) => { const i = a.indexOf(nome); return i > 0 ? a[i + 1] ?? null : null; };

const pedidos = new Map();                     // histórico → pedido: ele não muda, lê uma vez
async function pedidoEm(arq) {
  if (!arq) return null;
  if (!pedidos.has(arq)) { const p = pedidoDe(lerJsonl(await pedaco(arq, 256 * 1024))); if (!p) return null; pedidos.set(arq, p.slice(0, 6000)); if (pedidos.size > 400) pedidos.delete(pedidos.keys().next().value); }
  return pedidos.get(arq);
}

/** Processos "codex exec". O registro da conversa é o arquivo que ele mantém aberto. */
// vai no retrato de todo aparelho: guarda por 4 s para não varrer o /proc a cada pedido
let codex = { em: 0, n: 0 };
export const contaCodex = () => (Date.now() - codex.em > 4000 ? (codex = { em: Date.now(), n: codexSemTela().length }) : codex).n;
function codexSemTela() {
  const achados = new Map();
  for (const p of readdirSync('/proc')) {
    if (!/^\d+$/.test(p)) continue;
    const a = argv(p), i = a.findIndex((x) => path.basename(x) === 'codex' || /\/codex(\.js)?$/.test(x));
    if (i >= 0 && i < 2 && a.includes('exec')) achados.set(Number(p), a);
  }
  return [...achados].filter(([p]) => ![...achados.keys()].some((q) => pai(q) === p)).map(([pid, a]) => {   // o lançador e o programa: vale o de dentro
    let arq = null; try { for (const f of readdirSync(`/proc/${pid}/fd`)) { const l = readlinkSync(`/proc/${pid}/fd/${f}`); if (/\/rollout-.*\.jsonl$/.test(l)) arq = l; } } catch { /* já saiu */ }
    let inicio = null; try { inicio = Number(execInicio(pid)); } catch { /* já saiu */ }
    return { pid, a, arq, inicio, conta: arq?.match(/\/\.codex-?([^/]*)\//)?.[1] || null };
  });
}
const boot = Number(readFileSync('/proc/stat', 'utf8').match(/^btime (\d+)/m)[1]) * 1000;
const execInicio = (pid) => { const s = proc(pid, 'stat'); return boot + Number(s.slice(s.lastIndexOf(')') + 2).split(' ')[19]) * 10; };

/** `sessoes`: todas as do Claude, com `semTela` marcado e o caminho do histórico. */
export async function robos(sessoes) {
  const porPid = new Map(sessoes.map((s) => [s.pid, s.sid]));
  const claude = sessoes.filter((s) => s.semTela).map(async (s) => {
    const a = argv(s.pid);
    return { id: s.sid, servico: 'Claude', conta: s.conta, nome: s.nome, pasta: s.pasta, modelo: s.modelo ?? opcao(a, '--model'), estado: s.status, desde: s.inicio, pid: s.pid, arq: s.arq, pedido: await pedidoEm(s.arq), ...origem(s.pid, porPid) };
  });
  const codex = codexSemTela().map(async (c) => ({ id: `codex-${c.pid}`, servico: 'Codex', conta: c.conta, nome: 'codex exec', pasta: (() => { try { return readlinkSync(`/proc/${c.pid}/cwd`); } catch { return null; } })(), modelo: opcao(c.a, '-m') ?? opcao(c.a, '--model'), estado: 'busy', desde: c.inicio, pid: c.pid, arq: c.arq, pedido: await pedidoEm(c.arq), ...origem(c.pid, porPid) }));
  return (await Promise.all([...claude, ...codex])).sort((x, y) => (y.desde || 0) - (x.desde || 0));
}
export const paraLista = ({ arq, pedido, ...r }) => ({ ...r, resumo: pedido ? curto(pedido, 220) : null });
/** O que os processos abaixo dele estão rodando agora, sem as cascas. */
function rodandoEm(pid) {
  const filhos = new Map(); for (const p of readdirSync('/proc')) if (/^\d+$/.test(p)) { const q = pai(p); if (!filhos.has(q)) filhos.set(q, []); filhos.get(q).push(Number(p)); }
  const out = [], fila = [...(filhos.get(pid) ?? [])];
  while (fila.length && out.length < 6) { const p = fila.shift(), a = argv(p); if (/\/plugins\/|\bmcp\b/i.test(a.join(' '))) continue; if (programa(a) || /^(claude|codex)$/.test(path.basename(a[0] ?? ''))) out.push(curto(a.join(' '), 220)); fila.push(...(filhos.get(p) ?? [])); }
  return out;
}
export async function detalheRobo(r) {
  return { agora: rodandoEm(r.pid), pedido: r.pedido, acoes: r.arq ? acoesDe(lerJsonl(await pedaco(r.arq, 256 * 1024, true))) : [], comando: curto(argv(r.pid).join(' '), 600) };
}

// ── vigias: uma lista em JSON { nome: { estado, pasta, desde, teto_h, resultado, … } } ──
const hora = (t) => { const d = Date.parse(String(t ?? '').replace(' ', 'T')); return Number.isNaN(d) ? null : d; };
export function criarVigias(arq) {
  let em = 0, itens = {};
  async function ler() {
    if (!arq) return null;
    const m = (await fs.stat(arq).catch(() => null))?.mtimeMs;
    if (m && m !== em) try { itens = JSON.parse(await fs.readFile(arq, 'utf8')) ?? {}; em = m; } catch { /* no meio de uma gravação: fica o de antes */ }
    return itens;
  }
  return {
    /** Os abertos e os que terminaram no último dia. */
    async lista(agora = Date.now()) {
      const d = await ler();
      return d && Object.entries(d).filter(([, v]) => v && typeof v === 'object').map(([id, v]) => {
        const desde = hora(v.desde), fim = hora(v.fim), aberto = v.estado === 'esperando' || v.estado === 'rodando';
        return { id, estado: v.estado, desde, inicio: hora(v.inicio), fim: aberto ? null : fim, desiste: v.estado === 'esperando' && desde && v.teto_h ? desde + v.teto_h * 3_600_000 : null, tentativa: v.tentativa ?? 1, fila: v.fila ?? null,
          pausa: v.estado !== 'esperando' ? null : v.nao_antes * 1000 > agora ? { ate: v.nao_antes * 1000 } : v.guardado_em ? { ate: null } : null, resultado: aberto ? null : curto(v.resultado, 260) };
      }).filter((v) => v.fim === null ? v.estado === 'esperando' || v.estado === 'rodando' : agora - v.fim < DIA);
    },
    async conta() { const c = { esperando: 0, rodando: 0 }, d = await ler(); if (!d) return null; for (const v of Object.values(d)) if (v?.estado in c) c[v.estado]++; return c; },
    async detalhe(id) {
      const d = await ler(), v = d && Object.hasOwn(d, id) ? d[id] : null;
      if (!v) return null;
      const bilhete = typeof v.pasta === 'string' ? await pedaco(path.join(v.pasta, 'CONTINUAR.md'), 8000) : '';
      return { pasta: v.pasta ?? null, bilhete: bilhete || null, confere: v.confere ?? null, resultado: v.resultado ?? null };
    },
  };
}

// ── horários e serviços do systemd do usuário ───────────────────────────────
const systemctl = async (...a) => (await roda('systemctl', ['--user', '--no-pager', ...a], { timeout: 8000, maxBuffer: 8e6 })).stdout;
export const fichas = (txt) => new Map(txt.split('\n\n').map((b) => Object.fromEntries(b.split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]))).filter((f) => f.Id).map((f) => [f.Id, f]));
export function criarSistema(validade = 15_000) {
  let em = 0, valor = { horarios: [], servicos: [] }, curso = null;
  async function ler() {
    const [timers, unidades, cron] = await Promise.all([systemctl('list-timers', '--all', '--output=json').then(JSON.parse), systemctl('list-units', '--type=service', '--state=running,failed', '--output=json').then(JSON.parse), roda('crontab', ['-l'], { timeout: 3000 }).then((r) => r.stdout, () => '')]);
    const nomes = [...new Set([...timers.map((t) => t.activates), ...unidades.map((u) => u.unit)].filter(Boolean))];
    const f = nomes.length ? fichas(await systemctl('show', '-p', 'Id,Description,Result,ActiveState,FragmentPath,ActiveEnterTimestamp', '--timestamp=unix', '--', ...nomes)) : new Map();
    const ms = (us) => (us ? Math.round(us / 1000) : null), nome = (u) => u.replace(/\.(service|timer)$/, ''), falhou = (x) => !!x && x.Result !== 'success';
    const horarios = timers.map((t) => { const x = f.get(t.activates); return { id: t.unit, nome: nome(t.unit), oque: curto(x?.Description, 200), proximo: ms(t.next), ultimo: ms(t.last), falhou: falhou(x), rodando: /^activ/.test(x?.ActiveState ?? '') }; });
    for (const [i, l] of cron.split('\n').entries()) { const m = l.match(/^\s*(@\w+|(?:\S+\s+){4}\S+)\s+(.+)$/); if (m && !/^\s*(#|\w+\s*=)/.test(l)) horarios.push({ id: 'cron-' + i, nome: 'cron ' + m[1].replace(/\s+/g, ' '), oque: curto(m[2], 200), proximo: null, ultimo: null, falhou: false, rodando: false }); }
    // só o que o dono criou: os do sistema (som, área de trabalho) ficam de fora
    const servicos = unidades.filter((u) => /\/(\.config\/systemd\/user|transient)\//.test(f.get(u.unit)?.FragmentPath ?? '')).map((u) => { const x = f.get(u.unit); return { id: u.unit, nome: nome(u.unit), oque: curto(x.Description, 200), falhou: u.active === 'failed', desde: Number(x.ActiveEnterTimestamp?.replace('@', '')) * 1000 || null, avulso: /\/transient\//.test(x.FragmentPath) }; });
    return { horarios, servicos };
  }
  return async () => {
    if (!curso && Date.now() - em > validade) curso = ler().then((v) => { valor = v; }, (e) => { console.error('systemd:', e.message); }).finally(() => { em = Date.now(); curso = null; });
    if (!em) await curso;
    return valor;
  };
}
