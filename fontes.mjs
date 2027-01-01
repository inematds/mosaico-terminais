// De onde vêm os dados: sessões do Claude, retrato da statusline, abas do GNOME Terminal e tmux.
import { PASTA_CHAT, prepararPasta } from './chat.mjs';
import { pendenciaGit } from './git.mjs';
import { escrever, limparPedido } from './instruir.mjs';
import { aDaTela, itens, mensagemCodexEm, semRodape, ultimaMensagem } from './ouvir.mjs';
import { execFile, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, existsSync, promises as fs, readFileSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { casar, ehCodex, escritoNaCaixa, estadoDoTerminal, limparTitulo, mesmaTela, pastaDoTranscript, pergunta, perguntaCodex, podeFechar, respostaCodex, resumoDaTela, soAgentes, sugestoes, temInterrogacao, trecho } from './logica.mjs';
import { atividadeClaude, atividadeCodex, codexDosPaineis, registrosCodex, semSinal } from './sinal.mjs';
import { criarLeitor } from './projeto.mjs';
import { portasDe, rodaMais } from './portas.mjs';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const casa = homedir();
const roda = promisify(execFile);
export const SOQUETE = process.env.MOSAICO_TMUX || 'inema';
export const PROJETOS = process.env.MOSAICO_PROJETOS || path.join(casa, 'projetos');
const RETRATOS = path.join(process.env.TERMINAIS_DIR || path.join(casa, '.local/share/inema/terminais'), 'estado');
const LER_ABAS = process.env.MOSAICO_ABAS !== '0';
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
export class Aviso extends Error {}           // erro com texto feito para a tela

const lerJson = async (f) => { try { return JSON.parse(await fs.readFile(f, 'utf8')); } catch { return null; } };

// ── processos ──────────────────────────────────────────────────────────────
/** Campos de /proc/<pid>/stat depois do nome: [1] = pai, [19] = início. */
function stat(pid) {
  try { const s = readFileSync(`/proc/${pid}/stat`, 'utf8'); return s.slice(s.lastIndexOf(')') + 2).split(' '); } catch { return null; }
}
/** Mesmo processo de quando o arquivo foi gravado (pid pode ser reaproveitado). */
const procDe = (s) => `${s.pid}:${s.procStart ?? s.startedAt ?? ''}`;
const vivo = (s) => { const c = stat(s.pid); return !!c && c[0] !== 'Z' && (!s.procStart || c[19] === String(s.procStart)); };

/** DISPLAY do RDP atual, se houver: o do programa pedido. Com `soUma`, havendo mais de uma, dá nada em vez de adivinhar. */
export function ambienteGrafico(programas = ['gnome-terminal-server'], soUma = false) {
  const achados = new Map(), rdp = new Map();
  for (const p of readdirSync('/proc')) {
    if (!/^\d+$/.test(p)) continue;
    try {
      if (!programas.includes(path.basename(readFileSync(`/proc/${p}/cmdline`, 'utf8').split('\0')[0]))) continue;
      const e = readFileSync(`/proc/${p}/environ`, 'utf8').split('\0');
      if (!e.some((l) => /^DISPLAY=./.test(l))) continue;
      const amb = Object.fromEntries(e.filter((l) => /^(DISPLAY|XAUTHORITY)=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
      const m = e.some((l) => /^XRDP_(SESSION|SOCKET_PATH)=./.test(l)) ? rdp : achados;        // a do RDP vence a do monitor
      if (!m.has(amb.DISPLAY)) m.set(amb.DISPLAY, amb);
    } catch { /* processo de outro usuário ou que já saiu */ }
  }
  const vale = rdp.size ? rdp : achados;
  return vale.size > 1 && soUma ? {} : vale.values().next().value ?? {};
}

// ── sessões do Claude (todas as contas) ────────────────────────────────────
const contas = () => readdirSync(casa).filter((d) => d === '.claude' || /^\.claude-(?!empty)/.test(d)).map((d) => path.join(casa, d));

async function sessoes() {
  const out = [];
  for (const conta of contas()) {
    let nomes = [];
    try { nomes = (await fs.readdir(path.join(conta, 'sessions'))).filter((f) => /^\d+\.json$/.test(f)); } catch { continue; }
    for (const f of nomes) {
      const s = await lerJson(path.join(conta, 'sessions', f));
      if (!s?.sessionId || !vivo(s)) continue;
      const retrato = /^[\w-]{8,64}$/.test(s.sessionId) ? await lerJson(path.join(RETRATOS, s.sessionId + '.json')) : null;
      out.push({ ...s, conta, retrato, pastaAtual: retrato?.cwd });
    }
  }
  return out;
}

const historico = (conta, pasta, sid) => path.join(conta, 'projects', pastaDoTranscript(pasta), sid + '.jsonl');
const temHistorico = (...c) => existsSync(historico(...c));
/** Os processos do Claude abertos agora: depois de um /clear a conversa muda, mas o processo é o mesmo. */
export const processos = async () => new Set((await sessoes()).map(procDe));
/** Onde está o histórico de uma conversa, e em que conta. */
export const ondeEsta = (c) => ({ arq: historico(c.conta, c.pasta, c.id), existe: temHistorico(c.conta, c.pasta, c.id) });
export { contas, nomeDaConta as nomeDeConta, curto as pastaCurta };
const SAIDAS = (process.env.MOSAICO_SAIDAS ?? 'output').split(',').filter(Boolean);
const projetosDe = criarLeitor({ raiz: PROJETOS, casa, saidas: SAIDAS });
/** Conversas abertas agora que dá para retomar (sem robôs nem janela vazia), do jeito que a recuperação guarda. */
export async function conversas() {
  return (await sessoes()).filter((s) => s.kind === 'interactive' && s.entrypoint === 'cli' && temHistorico(s.conta, s.cwd, s.sessionId)).map((s) => ({
    id: s.sessionId, proc: procDe(s), nome: s.name || path.basename(s.cwd), pasta: s.cwd, projeto: curto(s.cwd), conta: s.conta, nomeConta: nomeDaConta(s), trabalhando: s.status === 'busy' || s.status === 'shell',
  }));
}

/** A pasta de uma conversa, lida do histórico: a primeira que corresponde à pasta onde ele está guardado. Para no achado, sem carregar o arquivo. */
async function pastaDoHistorico(arq, p) {
  const f = createReadStream(arq), linhas = createInterface({ input: f, crlfDelay: Infinity });
  try {
    for await (const l of linhas) for (const [, cru] of l.matchAll(/"cwd":("(?:[^"\\]|\\.)*")/g)) { try { const pasta = JSON.parse(cru); if (pastaDoTranscript(pasta) === p) return pasta; } catch { /* trecho de texto, não é o campo */ } }
  } finally { linhas.close(); f.destroy(); }
  return null;
}
/** Onde está uma conversa de que só se sabe o número. `livre`: todas as contas com login nesta máquina veem o mesmo histórico, então vale a conta ativa, como num terminal novo. */
export async function acharConversa(sid) {
  const l = [], comLogin = contas().filter((c) => existsSync(path.join(c, '.credentials.json')));
  for (const conta of contas()) {
    let pastas = []; try { pastas = await fs.readdir(path.join(conta, 'projects')); } catch { continue; }
    for (const p of pastas) { const arq = path.join(conta, 'projects', p, sid + '.jsonl'); try { l.push({ conta, p, arq: await fs.realpath(arq), em: (await fs.stat(arq)).mtimeMs }); } catch { /* não é nesta pasta */ } }
  }
  // conta com login primeiro: a pasta de outro programa pode enxergar o mesmo histórico, e sem login não abre
  l.sort((a, b) => comLogin.includes(b.conta) - comLogin.includes(a.conta) || b.em - a.em);
  for (const { conta, p, arq } of l) { const pasta = await pastaDoHistorico(arq, p); if (pasta) return { pasta, conta, livre: comLogin.length > 1 && comLogin.every((c) => l.some((x) => x.conta === c && x.arq === arq)) }; }
  return null;
}

/** O terminal que já está abrindo esta conversa, com o Claude ainda sem se registrar: um segundo clique não abre outro. */
async function ondeAbre(sid) {
  const [txt, lista] = await Promise.all([tmux('list-panes', '-a', '-F', '#{pane_pid} #{session_name}').catch(() => ''), sessoes()]);   // todos os painéis, também os de janela que não está na frente
  const tm = txt.split('\n').filter(Boolean).map((l) => ({ pid: Number(l.slice(0, l.indexOf(' '))), nome: l.slice(l.indexOf(' ') + 1) }));
  const abre = (p) => { try { const l = readFileSync(`/proc/${p.pid}/cmdline`, 'utf8'); return l.includes('--resume') && l.includes(sid); } catch { return false; } };   // o programa saiu: sobra um bash comum
  return tm.find((p) => abre(p) && !sessaoDoPainel(p, lista))?.nome ?? null;
}
/** Reabre no tmux uma conversa que caiu, parada: nenhuma mensagem é enviada. `confere` roda por último, colado na abertura, e pode desistir com um Aviso. */
export async function reabrir(c, confere) {
  if ((await sessoes()).some((s) => s.sessionId === c.id)) throw new Aviso('Esta conversa já está aberta.');
  const antes = await ondeAbre(c.id);
  if (antes) throw new Aviso(`Esta conversa ainda está abrindo no terminal “${antes}”, na grade.`);
  if (!contas().includes(c.conta)) throw new Aviso('A conta desta conversa não existe mais nesta máquina.');
  if (!temHistorico(c.conta, c.pasta, c.id)) throw new Aviso('O histórico desta conversa não está mais em disco.');
  if (!existsSync(c.pasta)) throw new Aviso('A pasta desta conversa não existe mais.');
  await confere?.();
  const r = await retomar({ base: limparTitulo(c.nome) || path.basename(c.pasta), pasta: c.pasta, conta: c.livre ? null : c.conta, sid: c.id });
  // abrir o terminal não prova nada: só vale quando o Claude registra a sessão
  for (const ate = Date.now() + ESPERA_VOLTA; Date.now() < ate; await espera(300)) if ((await sessoes()).some((s) => s.sessionId === c.id)) return r;
  throw new Aviso(`O Claude não confirmou a volta. Veja o motivo no terminal “${r.id.slice(2)}”, na grade.${confere ? '' : ` Para tentar à mão: cd ${c.pasta} && claude --resume ${c.id}`}`);
}
const ESPERA_VOLTA = Number(process.env.MOSAICO_ESPERA || 25_000);

// ── abas do GNOME Terminal ─────────────────────────────────────────────────
let leitor = null, seq = 0;
const pedidos = new Map();
function pedirAoLeitor(corpo) {
  if (!leitor) {
    const p = spawn('/usr/bin/python3', [process.env.MOSAICO_LEITOR || path.join(aqui, 'leitor_abas.py')], { env: { ...process.env, ...ambienteGrafico() }, stdio: ['pipe', 'pipe', 'inherit'] });
    leitor = p;
    createInterface({ input: p.stdout }).on('line', (l) => { try { const r = JSON.parse(l); pedidos.get(r.id)?.(r); } catch { /* linha solta */ } });
    const caiu = () => { if (leitor !== p) return; leitor = null; for (const f of [...pedidos.values()]) f({ ok: false, erro: 'O leitor das abas parou.' }); };
    p.on('exit', caiu); p.on('error', caiu); p.stdin.on('error', () => {});
  }
  const id = ++seq;
  return new Promise((ok) => {
    const fim = (r) => { clearTimeout(t); pedidos.delete(id); ok(r); };
    const t = setTimeout(() => { leitor?.kill('SIGKILL'); fim({ ok: false, erro: 'A tela do RDP demorou a responder.' }); }, 8000);
    pedidos.set(id, fim);
    leitor.stdin.write(JSON.stringify({ id, ...corpo }) + '\n');
  });
}
export function pararLeitor() {
  const p = leitor; leitor = null; p?.kill();
  for (const f of [...pedidos.values()]) f({ ok: false, interrompida: true, erro: 'Lendo as abas do RDP…' });
}

/**
 * Abas de agora. O RDP nunca segura o resto: passou de 1,5 s, vale a última leitura (até 30 s atrás)
 * e a resposta fica para a próxima volta. Leitor que falhou descansa antes de tentar de novo.
 */
let boas = { em: 0, abas: [] }, emCurso = null, descanso = { ate: 0, r: null };
async function lerAbas() {
  if (!LER_ABAS) return { ok: true, abas: [] };
  const guardadas = (erro) => ({ ok: false, erro, abas: Date.now() - boas.em < 30_000 ? boas.abas : [] });
  if (Date.now() < descanso.ate) return descanso.r.ok ? descanso.r : guardadas(descanso.r.erro);
  emCurso ??= pedirAoLeitor({ cmd: 'ler' }).then((r) => {
    if (r.ok && r.abas.length) boas = { em: Date.now(), abas: r.abas };
    else if (!r.interrompida) { descanso = { ate: Date.now() + (r.ok ? 10_000 : 20_000), r }; if (r.ok) { boas.em = 0; pararLeitor(); } }   // sem abas: o RDP pode ter reiniciado
    return r.ok ? r : guardadas(r.erro);
  }).finally(() => { emCurso = null; });
  return Promise.race([emCurso, espera(1500).then(() => guardadas('Lendo as abas do RDP…'))]);
}

// ── tmux ───────────────────────────────────────────────────────────────────
export const ambienteTmux = { ...process.env, LANG: process.env.LANG || 'C.UTF-8', TERM: 'xterm-256color' };
delete ambienteTmux.TMUX;
export const tmux = async (...args) => (await roda('tmux', ['-u', '-L', SOQUETE, ...args], { env: ambienteTmux, timeout: 4000, maxBuffer: 4e6 })).stdout;

async function paineis() {
  let txt;
  try { txt = await tmux('list-panes', '-a', '-f', '#{&&:#{window_active},#{pane_active}}', '-F', ['session_name', 'pane_id', 'pane_pid', 'session_created', 'pane_current_command', 'pane_current_path', 'pane_title'].map((c) => `#{${c}}`).join('\t')); } catch { return []; }
  return Promise.all(txt.split('\n').filter(Boolean).map(async (l) => {
    const [nome, alvo, pid, criado, comando, pasta, titulo] = l.split('\t');
    let texto = '';
    try { texto = await tmux('capture-pane', '-p', '-t', alvo); } catch { /* fechou agora */ }
    return { nome, alvo, pid: Number(pid), criado: Number(criado) * 1000, comando, pasta, titulo, texto };
  }));
}

/** A sessão do Claude que roda dentro deste painel do tmux (sobe pelos pais do processo). */
function sessaoDoPainel(painel, lista) {
  return lista.find((s) => {
    for (let p = s.pid, i = 0; p > 1 && i < 8; i++) { if (p === painel.pid) return true; p = Number(stat(p)?.[1] || 0); }
    return false;
  }) ?? null;
}

// ── o mosaico ──────────────────────────────────────────────────────────────
const curto = (p) => (p || '').replace(PROJETOS + '/', '').replace(casa, '~');

/** A chave diz qual é a pergunta: a conversa, o quadro inteiro e quando ela parou. Com agentes no fundo a hora muda sozinha, então fica de fora. */
function comChave(s, sessao) {
  if (!s) return null;
  const { quadro, ...resto } = s;
  return { ...resto, chave: createHash('sha256').update(JSON.stringify([sessao.sessionId, sessao.status === 'idle' ? sessao.statusUpdatedAt ?? null : null, quadro])).digest('hex').slice(0, 24) };
}
function cartao({ id, tipo, nome, titulo, texto, sessao, extra, codex }) {
  const r = sessao?.retrato, parou = sessao && (sessao.status !== 'busy' || soAgentes(texto));
  // no terminal completo quem diz é o processo; na aba do RDP, só a tela
  const cx = !sessao && (!!codex || (tipo === 'rdp' && ehCodex(texto)));
  return {
    id, tipo, sid: sessao?.sessionId ?? null, proc: sessao ? procDe(sessao) : null,
    nome: sessao?.name || nome || limparTitulo(titulo) || 'Terminal',
    estado: estadoDoTerminal({ status: sessao?.status, titulo, texto, temSessao: !!sessao, codex: cx }),
    codex: cx,
    projeto: curto(sessao?.cwd || extra?.pasta), ativo: sessao?.trabalhaEm ?? (SAIDAS.includes(r?.ativo) ? null : r?.ativo) ?? null,
    pasta: r?.cwd || sessao?.cwd || extra?.pasta || null,
    linhas: resumoDaTela(texto), tela: texto.replace(/\s+$/, ''),
    pergunta: sessao ? (parou ? pergunta(texto) : null) : cx ? perguntaCodex(titulo, texto) : null,
    sugestao: parou && tipo === 'tmux' ? comChave(sugestoes(texto), sessao) : null,
    situacao: parou ? trecho(texto, 'Situação:') : null,
    desde: sessao?.statusUpdatedAt ?? extra?.criado ?? null, aberto: sessao?.startedAt ?? extra?.criado ?? 0,
    conta: sessao ? nomeDaConta(sessao) : null,
    info: r ? { modelo: r.modelo, esforco: r.esforco, ctx: r.ctx_pct, ctxTokens: r.ctx_tokens, custo: r.custo_usd, mais: r.linhas_mais, menos: r.linhas_menos } : null,
  };
}
const nomeDaConta = (s) => s.retrato?.contas?.match(/cc:(\S+)/)?.[1] ?? (path.basename(s.conta) === '.claude' ? 'principal' : path.basename(s.conta).replace('.claude-', ''));

let ultimo = { porId: new Map(), em: 0, lista: [], mostradas: new Set() };
/** Todas as sessões do Claude abertas, com quem não tem cartão marcado, para a janela Robôs e vigias. */
export async function todasAsSessoes() {
  if (Date.now() - ultimo.em > 4000) await mosaico();
  const nomes = new Map(ultimo.lista.filter((s) => s.retrato?.contas).map((s) => [s.conta, nomeDaConta(s)]));   // robô não tem retrato: o nome vem de outra conversa da mesma conta
  return ultimo.lista.map((s) => ({ sid: s.sessionId, pid: s.pid, nome: s.name ?? null, pasta: s.cwd, conta: nomes.get(s.conta) ?? nomeDaConta(s), status: s.status, inicio: s.startedAt ?? null, modelo: s.retrato?.modelo ?? null, arq: temHistorico(s.conta, s.cwd, s.sessionId) ? historico(s.conta, s.cwd, s.sessionId) : null, semTela: !ultimo.mostradas.has(s.sessionId) }));
}
/** `semAbas`: só o tmux, para olhar os terminais com a página fechada sem ligar o leitor do RDP. */
export async function mosaico({ semAbas = false } = {}) {
  const [lista, tm, abas] = await Promise.all([sessoes(), paineis(), semAbas ? { ok: true, abas: [] } : lerAbas()]);
  const emQue = await projetosDe(lista.map((s) => historico(s.conta, s.cwd, s.sessionId)));
  lista.forEach((s, i) => { s.trabalhaEm = emQue[i]; });
  const cartoes = [], porId = new Map(), noTmux = new Set();
  const codex = codexDosPaineis(tm.map((p) => p.pid));
  for (const p of tm) {
    const sessao = sessaoDoPainel(p, lista);
    if (sessao) noTmux.add(sessao.sessionId);
    const c = cartao({ id: 't:' + p.nome, tipo: 'tmux', nome: p.nome, titulo: p.titulo, texto: p.texto, sessao, extra: p, codex: !sessao && codex.get(p.pid) });
    c.tmux = p.nome;
    cartoes.push(c); porId.set(c.id, { cartao: c, sessao, painel: p, cx: codex.get(p.pid) });
  }
  const livres = lista.filter((s) => !noTmux.has(s.sessionId));
  const pares = casar(abas.abas || [], livres);
  const repetidos = new Map();
  for (const { aba, sessao } of pares) {
    if (!sessao && tm.some((p) => mesmaTela(aba.texto, p.texto) || (limparTitulo(p.titulo).length > 3 && limparTitulo(p.titulo) === limparTitulo(aba.titulo)))) continue;
    const nome = limparTitulo(aba.titulo), n = repetidos.get(nome) || 0;
    repetidos.set(nome, n + 1);
    const c = cartao({ id: sessao ? 's:' + sessao.sessionId : `a:${nome}:${n}`, tipo: 'rdp', titulo: aba.titulo, texto: aba.texto, sessao });
    c.visivel = aba.visivel;
    cartoes.push(c); porId.set(c.id, { cartao: c, sessao, aba });
  }
  // "Trabalhando" sem gravar nada há muito tempo: pode ter travado
  await Promise.all(cartoes.filter((c) => c.estado === 'trabalhando' || c.codex).map(async (c) => {
    const { sessao: s, painel: p } = porId.get(c.id), cx = p && codex.get(p.pid);
    const ultimo = s ? await atividadeClaude(historico(s.conta, s.cwd, s.sessionId)) : cx ? await atividadeCodex(cx) : null;
    if (c.codex && ultimo) c.desde = ultimo;   // no Codex, "há X" conta da última gravação
    if (c.estado !== 'trabalhando') return;
    // acabou de começar: o registro ainda pode ser o da vez anterior
    c.semSinal = ultimo ? semSinal(Math.max(ultimo, s?.statusUpdatedAt ?? 0)) : null;
  }));
  // a pasta em que cada conversa mais mexe está no git?
  await Promise.all(cartoes.filter((c) => c.sid).map(async (c) => {
    const emUso = c.ativo && path.join(PROJETOS, c.ativo);
    c.git = await pendenciaGit(emUso && existsSync(emUso) ? emUso : c.pasta);
  }));
  // cota por conta: vale o retrato mais novo de cada uma; conversa que ainda não recebeu a cota não apaga a de outra
  const cotas = {}, comCota = (h5, semana) => h5 != null || semana != null;
  for (const s of lista) {
    const r = s.retrato, n = nomeDaConta(s);
    const c = cotas[n], tem = r && comCota(r.cota_5h, r.cota_semana), tinha = c && comCota(c.h5, c.semana);
    if (r && (!c || (tem === tinha ? r.em > c.em : tem))) cotas[n] = { conta: n, em: r.em, h5: r.cota_5h, h5Zera: r.cota_5h_reset, semana: r.cota_semana, semanaZera: r.cota_semana_reset, modelo: r.cota_modelo };
  }
  const mostradas = new Set([...noTmux, ...pares.filter((p) => p.sessao).map((p) => p.sessao.sessionId)]);
  ultimo = { porId, em: Date.now(), lista, mostradas };
  return {
    cartoes: cartoes.sort((a, b) => a.aberto - b.aberto || a.id.localeCompare(b.id)),
    cotas: Object.values(cotas).sort((a, b) => a.conta.localeCompare(b.conta)),
    semTela: lista.filter((s) => !mostradas.has(s.sessionId)).length,
    avisoRdp: abas.ok ? null : abas.erro,
    vivas: lista.map((s) => s.sessionId),
  };
}

export const cartaoDe = (id) => ultimo.porId.get(id)?.cartao ?? null;
/** A conversa por trás de um cartão, do jeito que a lista Fechados guarda. */
export const conversaDe = (id) => { const s = ultimo.porId.get(id)?.sessao; return s ? { id: s.sessionId, proc: procDe(s), pasta: s.cwd, conta: s.conta } : null; };
const achar = async (id) => { if (!ultimo.porId.has(id)) await mosaico(); const x = ultimo.porId.get(id); if (!x) throw new Aviso('Este terminal não está mais aberto.'); return x; };

// ── ações ──────────────────────────────────────────────────────────────────
export async function projetos() {
  const d = (await fs.readdir(PROJETOS, { withFileTypes: true })).filter((x) => x.isDirectory() && !x.name.startsWith('.'));
  const com = await Promise.all(d.map(async (x) => ({ nome: x.name, em: (await fs.stat(path.join(PROJETOS, x.name)).catch(() => ({ mtimeMs: 0 }))).mtimeMs })));
  return com.sort((a, b) => b.em - a.em).map((x) => x.nome);
}

const aspas = (s) => `'${String(s).replaceAll("'", `'\\''`)}'`;
/** Lançador próprio na pasta dos projetos (cc.sh, cx.sh), se existir; senão, o comando puro. */
const lancador = (f) => { const p = path.join(PROJETOS, f); return existsSync(p) ? `bash ${aspas(p)}` : null; };
const COMANDOS = {
  claude: () => process.env.MOSAICO_CLAUDE || lancador('cc.sh') || 'claude',
  codex: () => process.env.MOSAICO_CODEX || lancador('cx.sh') || 'codex',
  bash: () => '',
};

/** Abre no tmux, fora do cgroup deste serviço: reiniciar o Mosaico não derruba terminal nenhum. */
async function abrirNoTmux({ base, pasta, comando, ambiente = {} }) {
  const nome = `${base.replace(/[^\w-]/g, '-').slice(0, 40)}-${Date.now().toString(36).slice(-5)}`;
  const conf = [path.join(casa, '.config/inema/tmux-cc.conf'), path.join(aqui, 'deploy/tmux.conf')].find(existsSync);
  const env = { ...ambienteGrafico(), ...ambiente };
  // ao sair do programa, sobra um bash na mesma pasta em vez de a janela sumir
  const linha = comando ? `bash -lic ${aspas(`${comando}; exec bash -i`)}` : 'bash -li';
  await roda('systemd-run', ['--user', '--scope', '--quiet', '--collect', `--unit=mosaico-${nome}`,
    'tmux', '-u', '-L', SOQUETE, '-f', conf, 'new-session', '-d', '-s', nome, '-c', pasta, '-x', '160', '-y', '45',
    ...Object.entries(env).flatMap(([k, v]) => ['-e', `${k}=${v}`]), linha], { env: ambienteTmux, timeout: 10000 });
  return { id: 't:' + nome };
}

/**
 * Continua uma conversa salva, na conta de antes. A conta é posta na linha, e não com -e: o tmux e o .bashrc
 * podem trazer a de outra aba. A marca impede o claude-conta.sh de trocar para a conta ativa.
 * Sem conta (histórico comum a todas), vale a conta ativa, como num terminal novo.
 */
const retomar = ({ base, pasta, conta, sid }) => abrirNoTmux({
  base, pasta, comando: `unset CC_CONTA_FORCE CLAUDE_CONFIG_DIR CLAUDE_CONTA_AUTO; ${conta ? `export CLAUDE_CONTA_AUTO=mosaico${path.basename(conta) === '.claude' ? '' : ` CLAUDE_CONFIG_DIR=${aspas(conta)}`}; ` : ''}${COMANDOS.claude()} --resume ${aspas(sid)}`,
});

/** Pasta nova direto na pasta de projetos: um nome só, sem caminho nem ponto na frente. */
async function criarPasta(nome) {
  if (typeof nome !== 'string' || !/^[\p{L}\p{N}][\p{L}\p{N}._-]{0,79}$/u.test(nome)) throw new Aviso('Nome de pasta: letras, números, ponto, traço ou sublinhado, sem espaço.');
  try { await fs.mkdir(path.join(PROJETOS, nome)); } catch (e) { throw new Aviso(e.code === 'EEXIST' ? 'Já existe algo com esse nome.' : `Não consegui criar a pasta (${e.code}).`); }
}

export async function novo({ projeto, tipo, criar }) {
  if (!Object.hasOwn(COMANDOS, tipo)) throw new Aviso('Escolha Claude, Codex ou Bash.');
  if (criar === true) await criarPasta(projeto);
  else if (typeof projeto !== 'string' || !(await projetos()).includes(projeto)) throw new Aviso('Escolha um projeto da lista.');
  return abrirNoTmux({ base: projeto, pasta: path.join(PROJETOS, projeto), comando: COMANDOS[tipo]() });
}

/** Chat: sempre na pasta `chat`, com o modelo escolhido (vazio = o padrão do programa). */
export async function chat({ tipo, modelo }) {
  const pasta = prepararPasta(PROJETOS);
  return abrirNoTmux({ base: PASTA_CHAT, pasta, comando: COMANDOS[tipo]() + (modelo ? ` --model ${aspas(modelo)}` : '') });
}

export async function focar(id) {
  const { aba } = await achar(id);
  if (!aba) throw new Aviso('Este terminal não é uma aba do RDP.');
  const r = await pedirAoLeitor({ cmd: 'focar', titulo: aba.titulo });
  if (!r.ok) throw new Aviso(r.erro);
  return {};
}

/** Manda um pedido para o Claude de um terminal do Mosaico. Sem Claude não vai: num bash, o texto viraria comando. */
export async function instruir(id, sid, pedido, { soParado = false, confere } = {}) {
  const texto = limparPedido(pedido, (m) => { throw new Aviso(m); });
  await mosaico();                                          // leitura nova: o Claude pode ter fechado e deixado um bash
  const { cartao: c, painel, sessao } = await achar(id);
  if (!painel || !sessao) throw new Aviso('Só dá para enviar a um terminal completo com o Claude aberto.');
  if (sessao.sessionId !== sid) throw new Aviso('A conversa deste terminal mudou. Abra o menu de novo e confira para quem vai.');
  if (soParado && c.estado === 'trabalhando') throw new Aviso('Espere a resposta terminar para salvar o contexto.');
  confere?.(c);
  // o processo desta conversa ainda é o deste painel?
  const vivo = async () => (await tmux('display-message', '-p', '-t', painel.alvo, '#{pane_pid}')).trim() === String(painel.pid) && !!sessaoDoPainel(painel, [sessao]) && (!confere || (confere((await mosaico()).cartoes.find((x) => x.id === id)), true));
  await escrever(tmux, painel.alvo, texto, (m) => { throw new Aviso(m); }, vivo);
  return {};
}

/** A resposta do Codex: a inteira, do registro que bate com a tela; na dúvida, só o trecho que aparece. */
async function respostaDoCodex(c, cx) {
  const regs = cx ? await registrosCodex(cx) : [];
  const certa = aDaTela(await Promise.all(regs.map((r) => ultimaMensagem(r.arq, mensagemCodexEm))), c.tela);
  return certa ? { texto: certa } : { texto: semRodape(respostaCodex(c.tela)), trecho: true };
}
/** A última mensagem em itens de frases, para falar. */
export async function ouvir(id, parte) {
  if (!['resumo', 'terminei'].includes(parte)) throw new Aviso('Pedido inválido.');
  await mosaico();
  const { cartao: c, sessao: s, cx } = await achar(id);
  if (!s && !c.codex) throw new Aviso('Não há Claude nem Codex aberto neste terminal.');
  if (c.estado === 'trabalhando') throw new Aviso('Espere a resposta terminar para ouvir.');
  const { texto, trecho: soTrecho } = s ? { texto: await ultimaMensagem(historico(s.conta, s.cwd, s.sessionId)) } : await respostaDoCodex(c, cx);
  if (!texto?.trim()) throw new Aviso('Ainda não há mensagem para ouvir nesta conversa.');
  const f = itens(texto, parte);
  if (!f.length) throw new Aviso(parte === 'terminei' ? 'A última mensagem não tem avisos (Terminei, Próximo, Situação). Use Ouvir resumo.' : 'A última mensagem só tem os avisos do fim. Use Ouvir Terminei.');
  if (soTrecho) f[0].splice(f[0][0].endsWith(':') ? 1 : 0, 0, 'Só o que está na tela.');
  return { itens: f };
}

/** O que impede de fechar sozinho este terminal agora, ou null. Leitura na hora: é a última antes de encerrar. `visto`: o dono deu OK. */
export async function seguraAberto(id, sid, visto) {
  const { painel, sessao } = await achar(id);
  if (!painel || sessao?.sessionId !== sid) return 'a conversa mudou';
  const s = await lerJson(path.join(sessao.conta, 'sessions', sessao.pid + '.json'));
  if (!s || s.sessionId !== sid || s.status !== 'idle' || !vivo(s)) return 'a conversa mudou';
  const alvo = '=' + painel.nome;
  if ((await tmux('list-panes', '-s', '-t', alvo, '-F', '#{pane_id}')).trim().split('\n').length > 1) return 'há outro painel aberto nele';
  if (portasDe(painel.pid).length) return 'há um servidor rodando nele';
  if (rodaMais(painel.pid, sessao.pid)) return 'há um comando rodando nele';
  if ((await tmux('list-clients', '-t', alvo, '-F', '#{client_pid}')).trim()) return 'está aberto numa tela';
  const cores = await tmux('capture-pane', '-e', '-p', '-t', painel.alvo), texto = cores.replace(/\x1b\[[\d;:]*m/g, ''), caixa = escritoNaCaixa(cores);
  if (!podeFechar(texto)) return 'a conversa mudou';
  if (!visto && temInterrogacao(texto)) return 'parece haver uma pergunta; dê OK se já viu';
  return caixa === null ? 'há uma escolha aberta nele' : caixa ? 'há um texto escrito e não enviado' : null;
}

export async function alvoDe(id) {
  const { painel } = await achar(id), n = painel && (await tmux('display-message', '-p', '-t', painel.alvo, '#{session_id}')).trim();
  return /^\$\d+$/.test(n ?? '') ? { painel: painel.alvo, n } : null;
}
/**
 * Fecha só se ninguém estiver olhando: a conferência e o fechamento são uma ordem só, dentro do tmux, e pelo número da
 * sessão, que não se repete como o nome. `alvo` vem do `alvoDe`, lido antes. Devolve se fechou.
 */
export async function encerrarSozinho({ painel, n }) {
  await tmux('if-shell', '-F', '-t', painel, `#{&&:#{==:#{session_id},${n}},#{&&:#{==:#{session_attached},0},#{&&:#{==:#{session_windows},1},#{==:#{window_panes},1}}}}`, `kill-session -t '${n}'`);
  return !(await tmux('list-sessions', '-F', '#{session_id}').catch(() => '')).split('\n').includes(n);
}

export async function encerrar(id) {
  const { painel, sessao, aba } = await achar(id);
  if (painel) {
    // aba do RDP que só mostra este terminal: sem isto ela ficaria para trás, vazia
    const abas = (await tmux('list-clients', '-t', '=' + painel.nome, '-F', '#{client_pid}')).split('\n').filter(Boolean).map((p) => shellDaAba(Number(p))).filter(Boolean);
    await tmux('kill-session', '-t', '=' + painel.nome);
    for (let i = 0; i < 25 && abas.some((p) => !vazio(p) && stat(p)); i++) await espera(200);
    for (const p of abas.filter(vazio)) fecharShell(p);
  }
  else if (aba && sessao) await encerrarAba(sessao);
  else throw new Aviso('Sem Claude nesta aba, não dá para saber qual terminal é. Feche a aba no RDP.');
  return {};
}

/** O shell de uma aba do GNOME Terminal: o antepassado do processo que é filho direto do gnome-terminal-server. */
export function shellDaAba(pid) {
  for (let p = pid, i = 0; p > 1 && i < 12; i++) {
    const pai = Number(stat(p)?.[1] || 0);
    try { if (path.basename(readFileSync(`/proc/${pai}/cmdline`, 'utf8').split('\0')[0]) === 'gnome-terminal-server') return p; } catch { return null; }
    p = pai;
  }
  return null;
}

const filhos = (p) => { try { return readFileSync(`/proc/${p}/task/${p}/children`, 'utf8').trim(); } catch { return null; } };
const vazio = (p) => filhos(p) === '';
const fecharShell = (p) => { try { process.kill(p, 'SIGHUP'); } catch (e) { if (e.code !== 'ESRCH') throw e; } };

/** Abas do RDP sem nada rodando: o shell é filho direto do gnome-terminal-server e não tem filho nenhum. */
export async function fecharVazias() {
  let n = 0;
  for (const d of readdirSync('/proc')) {
    const p = Number(d);
    if (!p || shellDaAba(p) !== p || !vazio(p)) continue;
    let nome = '';
    try { nome = readFileSync(`/proc/${p}/comm`, 'utf8').trim(); } catch { continue; }
    if (!['bash', 'zsh', 'fish'].includes(nome)) continue;
    fecharShell(p); n++;
  }
  return { fechadas: n };
}

/** Fecha o Claude e depois o shell da aba, e a aba some. Só com a conversa parada. */
async function encerrarAba(velha) {
  const s = await lerJson(path.join(velha.conta, 'sessions', velha.pid + '.json'));
  if (!s || s.sessionId !== velha.sessionId || !vivo(s)) throw new Aviso('Esta conversa já fechou ou mudou. Atualize e tente de novo.');
  if (s.status !== 'idle') throw new Aviso('Ela ainda está trabalhando ou tem comando rodando. Espere parar para encerrar.');
  const shell = shellDaAba(s.pid);
  if (!shell) throw new Aviso('Não achei o shell desta aba, então não fechei nada. Feche a aba no RDP.');
  process.kill(s.pid, 'SIGTERM');
  for (let i = 0; i < 50 && vivo(s); i++) await espera(200);
  if (vivo(s)) throw new Aviso('O Claude da aba não fechou em 10 segundos. Feche a aba no RDP.');
  // bash interativo ignora SIGTERM; o SIGHUP é o mesmo aviso de quando a janela fecha
  if (shell !== s.pid) fecharShell(shell);
}

/** Tira a conversa da aba do RDP e continua a mesma conversa no tmux (claude --resume). */
const trazendo = new Set();
export async function trazer(id) {
  const { sessao: velha, aba } = await achar(id);
  if (!aba || !velha) throw new Aviso('Só dá para trazer uma conversa do Claude que está numa aba do RDP.');
  const sid = velha.sessionId;
  if (trazendo.has(sid)) throw new Aviso('Esta conversa já está sendo trazida.');
  trazendo.add(sid);
  try {
    const s = await lerJson(path.join(velha.conta, 'sessions', velha.pid + '.json'));
    if (!s || s.sessionId !== sid || !vivo(s)) throw new Aviso('Esta conversa já fechou ou mudou. Atualize e tente de novo.');
    if (s.status !== 'idle') throw new Aviso('Ela ainda está trabalhando ou tem comando rodando. Espere parar para trazer.');
    const conversa = path.join(velha.conta, 'projects', pastaDoTranscript(s.cwd), sid + '.jsonl');
    if (!existsSync(conversa)) throw new Aviso('Não achei a conversa salva em disco, então não fechei a aba.');
    if (!existsSync(s.cwd)) throw new Aviso('A pasta desta conversa não existe mais, então não fechei a aba.');
    process.kill(s.pid, 'SIGTERM');
    for (let i = 0; i < 50 && vivo(s); i++) await espera(200);
    if (vivo(s)) throw new Aviso(`O Claude da aba não fechou em 10 segundos, então nada foi aberto aqui, para não duplicar. Se a aba fechar, retome com: cd ${s.cwd} && claude --resume ${sid}`);
    const abrir = retomar({ base: limparTitulo(s.name) || path.basename(s.cwd), pasta: s.cwd, conta: velha.conta, sid });
    return await abrir.catch((e) => {
      console.error('trazer:', e.message);
      throw new Aviso(`A aba fechou, mas não consegui abrir aqui. A conversa está salva. Para retomar no terminal: cd ${s.cwd} && claude --resume ${sid}`);
    });
  } finally { trazendo.delete(sid); }
}
