// Servidor do Mosaico: entrega a tela, empurra o estado dos terminais e liga o navegador ao tmux.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import { homedir } from 'node:os';
import net, { isIPv4 } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pty from 'node-pty';
import { WebSocketServer } from 'ws';
import { criarAcesso } from './acesso.mjs';
import { criarFalar } from './falar.mjs';
import { frases } from './ouvir.mjs';
import { criarVoz } from './voz.mjs';
import { guardar } from './anexo.mjs';
import { SALVAR_CONTEXTO } from './instruir.mjs';
import { criarApps, ehApp } from './apps.mjs';
import { criarBots } from './bots.mjs';
import { criarArquivos } from './arquivos.mjs';
import { configChat } from './chat.mjs';
import { criarPreferencias } from './preferencias.mjs';
import { criarNumeros } from './numeros.mjs';
import { criarDepois, criarOk, criarPrioridade, temIdentidade } from './depois.mjs';
import { criarCotasCodex } from './codex.mjs';
import { canais } from './canais.mjs';
import { criarRecuperacao } from './recuperar.mjs';
import { criarFechados, criarPrazos } from './fechados.mjs';
import { lerHistoricos } from './historico.mjs';
import { portasNoAr } from './portas.mjs';
import { contaCodex, criarSistema, criarVigias, detalheRobo, paraLista, robos } from './fundo.mjs';
import { Aviso, acharConversa, alvoDe, PROJETOS, SOQUETE, ambienteGrafico, ambienteTmux, cartaoDe, chat, contas, conversaDe, conversas, encerrar, encerrarSozinho, fecharVazias, focar, instruir, mosaico, nomeDeConta, novo, ondeEsta, ouvir, pararLeitor, pastaCurta, processos, projetos, reabrir, seguraAberto, tmux, todasAsSessoes, trazer } from './fontes.mjs';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const PORTA = Number(process.env.MOSAICO_PORTA || 8796);
const RITMO = 2500;
const VERSAO = JSON.parse(fs.readFileSync(path.join(aqui, 'package.json'), 'utf8')).version;
const ESTADO = process.env.MOSAICO_ESTADO || path.join(aqui, '.state');
const acesso = criarAcesso(ESTADO), voz = criarVoz();
const escuta = criarFalar(ESTADO, (m) => { throw new Aviso(m); });

const prefs = criarPreferencias(ESTADO, (m) => { throw new Aviso(m); });
// o desktop em uso: o do programa que fica aberto enquanto a sessão existe (MOSAICO_DESKTOP=:10|/caminho/.Xauthority aponta outro)
const SESSOES = ['gnome-shell', 'xfce4-session', 'mate-session', 'cinnamon', 'plasmashell', 'lxqt-session', 'lxsession', 'gnome-terminal-server'];
const desktop = () => { if (process.env.MOSAICO_DESKTOP === 'nenhum') return null; if (process.env.MOSAICO_DESKTOP) { const [DISPLAY, XAUTHORITY] = process.env.MOSAICO_DESKTOP.split('|'); return { DISPLAY, XAUTHORITY }; } const e = ambienteGrafico(SESSOES, true); return e.DISPLAY ? e : null; };
const apps = criarApps(ESTADO, (m) => { throw new Aviso(m); }, desktop);
const arquivos = criarArquivos(PROJETOS, (m) => { throw new Aviso(m); });
// identidade deste boot: mudou, a máquina reiniciou (MOSAICO_INICIO é só para os testes)
const caiu = criarRecuperacao(ESTADO, process.env.MOSAICO_INICIO || fs.readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim());
// um minuto (MOSAICO_MINUTO encurta, só para os testes)
const MINUTO = Number(process.env.MOSAICO_MINUTO) || 60_000;
const prazos = criarPrazos(ESTADO, { minuto: MINUTO }), fechados = criarFechados(ESTADO);
async function anotar() {
  const l = await conversas(), t = Date.now(), sumiram = caiu.sumidas(l, t);
  const vivos = sumiram.length ? await processos() : null;            // depois de um /clear a conversa muda no mesmo terminal: isso não é fechar
  for (const { visto, trabalhando, ...c } of sumiram) if (!vivos.has(c.proc) && !(fechados.achar(c.id)?.em >= visto - 60_000)) fechados.registrar({ ...c, em: visto, quem: 'fora', visto: !trabalhando, cortou: trabalhando });
  fechados.abertas(l); caiu.anotar(l, t);       // por último: se não deu para guardar, tenta de novo na próxima volta
  if (sumiram.length) lerFaltas();
}
const anotarSempre = () => anotar().catch((e) => console.error('anotar:', e.message));
anotarSempre(); setInterval(anotarSempre, 20_000).unref();

// ── fechados: a lista do que fechou, e o que o histórico de cada um conta ──
let lendo = null, semeando = false;
const umDeCadaVez = (f) => { const p = (lendo ?? Promise.resolve()).then(f).catch((e) => console.error('fechados:', e.message)).finally(() => { if (lendo === p) lendo = null; }); lendo = p; return p; };
/** Completa quem fechou e ainda não teve o histórico lido. */
const lerFaltas = () => umDeCadaVez(async () => {
  const faltam = fechados.tudo().filter((x) => !x.lido); if (!faltam.length) return;
  await new Promise((r) => setTimeout(r, 1500));             // o Claude ainda grava as últimas linhas ao sair
  const com = faltam.map((x) => ({ id: x.id, arq: ondeEsta(x).arq, projeto: x.projeto && path.basename(x.projeto), existe: ondeEsta(x).existe })).filter((x) => x.existe);
  if (com.length) await lerHistoricos({ conversas: com }, ({ id, resumo: { nome: _n, pasta: _p, fim: _f, pergunta, ...r } }) => fechados.completar(id, { ...r, ...(pergunta ? { pergunta } : {}), lido: true }));
  for (const x of faltam) if (!fechados.achar(x.id)?.lido) fechados.completar(x.id, { lido: true });
});
/** Na primeira vez que a lista é aberta, entram as conversas que fecharam antes de ela existir. */
function semear() {
  if (semeando || fechados.semeado()) return;
  semeando = true;
  umDeCadaVez(async () => {
    const abertas = (await todasAsSessoes()).map((s) => s.sid), l = [];
    await lerHistoricos({ contas: contas(), pular: [...abertas, ...fechados.tudo().map((x) => x.id), ...caiu.ver().map((x) => x.id)] }, ({ id, conta, em, resumo: { pasta, nome, fim: _f, ...r } }) => {
      if (pasta && fs.existsSync(pasta) && ondeEsta({ id, conta, pasta }).existe) l.push({ id, conta, pasta, em, nome: nome || path.basename(pasta), projeto: pastaCurta(pasta), nomeConta: nomeDeConta({ conta }), quem: 'antes', visto: true, lido: true, ...r });
    });
    fechados.semear(l);
  }).finally(() => { semeando = false; });
}
const registroDe = (c, conversa, quem) => ({ ...conversa, nome: c.nome, projeto: c.ativo ?? c.projeto, nomeConta: c.conta, numero: c.numero ?? null, em: Date.now(), quem, pergunta: c.pergunta ?? null, ficou: c.situacao ?? null, git: c.git ?? null, ctx: c.info?.ctx || null, ctxTokens: c.info?.ctxTokens || null });
/** Anota e só então fecha. Sem conseguir anotar, não fecha; se não fechou, a anotação sai. */
const fechando = new Set();
async function encerrarAnotando(c, conversa, quem, visto, fecha) {
  if (fechando.has(conversa.id)) throw new Aviso('Este terminal já está fechando.');
  fechando.add(conversa.id);
  const antes = fechados.achar(conversa.id), desfazer = () => (antes ? fechados.registrar(antes) : fechados.tirar(conversa.id));   // segundo clique em quem já fechou: fica a anotação boa
  try {
    fechados.registrar({ ...registroDe(c, conversa, quem), visto });
    try { if (await fecha() === false) { desfazer(); return false; } } catch (e) { desfazer(); throw e; }
    lerFaltas(); return true;
  } finally { fechando.delete(conversa.id); }
}
async function listaFechados() {
  semear();
  const abertas = new Set((await conversas()).map((c) => c.id)), noAr = portasNoAr(), vig = new Set((await vigias.lista() ?? []).filter((v) => v.fim === null).map((v) => v.id));
  const link = ({ local, ...l }) => { if (!local) return l; try { return { ...l, local: true, em: arquivos.achar(l.em, []).em }; } catch { return null; } };   // só o que ainda existe na pasta de projetos
  const itens = fechados.tudo().filter((x) => !abertas.has(x.id)).map(({ conta, proc, pasta, links, portas, vigias: v, ...x }) => ({
    ...x, pasta: pastaCurta(pasta), reabre: fs.existsSync(pasta) && ondeEsta({ id: x.id, conta, pasta }).existe, links: (links ?? []).map(link).filter(Boolean),
    portas: (portas ?? []).filter((p) => p !== PORTA).map((porta) => ({ porta, noAr: noAr.has(porta) })), vigias: v?.length ? { total: v.length, ativos: v.filter((n) => vig.has(n)).length, nomes: v } : null,
  }));
  return { itens, lendo: semeando };
}

// ── fechar sozinho: quem terminou e passou do prazo ──
const aplicarEstados = (cartoes) => { oks.aplicar(cartoes, chaveDe); prioridade.aplicar(cartoes); prazos.aplicar(cartoes, prefs.ver()); return cartoes; };
const lerTerminais = async () => aplicarEstados((await mosaico({ semAbas: !vendo.size })).cartoes);
async function fecharSozinho(antes) {
  const c = (await lerTerminais()).find((x) => x.id === antes.id);      // leitura nova: pode ter mudado enquanto outro fechava
  if (!c || c.sid !== antes.sid || c.desde !== antes.desde || !prazos.vencidos([c]).length) return;
  const visto = c.estado === 'fechar', alvo = await alvoDe(c.id), motivo = await seguraAberto(c.id, c.sid, visto);
  prazos.travar(c.sid, motivo);
  if (motivo || !alvo || fechando.has(c.sid)) return;
  // o dono pode ter clicado em Prioridade ou Manter aberto durante a conferência: daqui até anotar nada espera,
  // e depois disso os dois botões respondem que já está fechando
  const { prioridade: _p, fechaEm: _f, mantido: _m, naoFecha: _n, ...cru } = c, [de] = aplicarEstados([{ ...cru, estado: 'fechar' }]), conversa = conversaDe(c.id);
  if (!conversa || conversa.id !== c.sid || de.estado !== c.estado || !prazos.vencidos([de]).length) return;
  if (!await encerrarAnotando(c, conversa, 'automatico', visto, () => encerrarSozinho(alvo))) prazos.travar(c.sid, await seguraAberto(c.id, c.sid, visto) ?? 'mudou agora mesmo');
}
let vigiando = false;
async function vigiar() {
  const p = prefs.ver();
  if (vigiando || (!p.fecharComOk && !p.fecharSemOk)) return;
  vigiando = true;
  try { for (const c of prazos.vencidos(await lerTerminais())) await fecharSozinho(c).catch((e) => { prazos.travar(c.sid, 'não consegui fechar'); console.error('fechar sozinho:', c.id, e.message); }); } catch (e) { console.error('fechar sozinho:', e.message); }
  vigiando = false; if (vendo.size) agora();
}
setInterval(vigiar, MINUTO / 2).unref();

const numerar = criarNumeros(ESTADO), depois = criarDepois(ESTADO), oks = criarOk(ESTADO), prioridade = criarPrioridade(ESTADO), cotasCodex = criarCotasCodex(homedir()), vigias = criarVigias(process.env.MOSAICO_VIGIAS), bots = criarBots(process.env.MOSAICO_BOTS), sistema = criarSistema(), chaveDe = (c) => c.sid ?? c.id;
async function retrato() {
  const [{ vivas, ...m }, abertos] = await Promise.all([mosaico(), apps.lista()]);
  numerar(m.cartoes, new Set(caiu.ver().map((c) => c.id)));
  for (const c of m.cartoes) { const nome = prefs.nomeDe(chaveDe(c)); c.corrigido = nome !== null; c.ativo = nome ?? c.ativo; }
  depois.aplicar(m.cartoes, chaveDe);
  aplicarEstados(m.cartoes);
  prefs.colorir(m.cartoes.map((c) => c.projeto));
  const caidas = caiu.ver(new Set(vivas)).map(({ id, nome, projeto, nomeConta, trabalhando, visto }) => ({ id, nome, projeto, conta: nomeConta, trabalhando, visto }));
  const cotas = [...m.cotas.map((q) => ({ servico: 'Claude', ...q })), ...await cotasCodex()];
  return { ...m, apps: abertos, semTela: m.semTela + contaCodex(), cotas, vigias: await vigias.conta(), bots: await bots.cartoes(), versao: VERSAO, falar: escuta.ligado(), caidas, fechados: fechados.tudo().filter((x) => !x.visto && !vivas.includes(x.id)).length, prefs: prefs.ver() };
}

/** Tudo o que roda sem tela; com `tipo` e `id`, os detalhes de um só. */
async function fundo(tipo, id) {
  if (tipo === 'vigia') { const v = await vigias.detalhe(id); if (!v) throw new Aviso('Este vigia não está mais na lista.'); return v; }
  const r = await robos(await todasAsSessoes());
  if (tipo === 'robo') { const x = r.find((y) => y.id === id); if (!x) throw new Aviso('Este robô já terminou.'); return detalheRobo(x); }
  return { robos: r.map(paraLista), vigias: await vigias.lista(), ...await sistema() };
}

// ── endereços aceitos: esta máquina, a rede Tailscale e os que o dono puser em MOSAICO_ENDERECOS. Nunca 0.0.0.0. ──
const PRIVADO = /^(127|10|192\.168|172\.(1[6-9]|2\d|3[01]))\./;
const extras = [...new Set((process.env.MOSAICO_ENDERECOS || '').split(',').map((i) => i.trim()).filter(Boolean))].filter((i) => {
  const ok = isIPv4(i) && PRIVADO.test(i) && i !== '127.0.0.1';
  if (!ok) console.error(`MOSAICO_ENDERECOS: ignorei ${i}, só vale IP de rede privada`);
  return ok;
});
const hosts = new Set(['127.0.0.1', 'localhost', ...extras, ...(process.env.MOSAICO_HOSTS || '').split(',').filter(Boolean)]);
function enderecoTailscale() {
  if (process.env.MOSAICO_REDE === 'local') return null;
  try {
    const eu = JSON.parse(execFileSync('tailscale', ['status', '--json', '--peers=false'], { timeout: 4000, stdio: ['ignore', 'pipe', 'ignore'] })).Self;
    const ip = eu.TailscaleIPs?.find((i) => /^100\./.test(i));
    if (ip) { const nome = eu.DNSName.replace(/\.$/, ''); hosts.add(ip); hosts.add(nome); hosts.add(nome.split('.')[0]); }
    return ip ?? null;
  } catch { return null; }
}
const hostDe = (v) => { try { return new URL('http://' + v).hostname; } catch { return ''; } };
const hostOk = (req) => hosts.has(hostDe(req.headers.host || ''));
const origemOk = (req) => { try { return new URL(req.headers.origin).host === req.headers.host; } catch { return false; } };

// ── http ────────────────────────────────────────────────────────────────────
const nm = 'node_modules/';
const ARQUIVOS = {
  '/': ['publico/index.html', 'text/html; charset=utf-8'],
  '/app.js': ['publico/app.js', 'text/javascript; charset=utf-8'],
  '/arquivos.js': ['publico/arquivos.js', 'text/javascript; charset=utf-8'],
  '/falar.js': ['publico/falar.js', 'text/javascript; charset=utf-8'],
  '/ouvir.js': ['publico/ouvir.js', 'text/javascript; charset=utf-8'],
  '/estilo.css': ['publico/estilo.css', 'text/css; charset=utf-8'],
  '/icone.svg': ['publico/icone.svg', 'image/svg+xml'],
  '/v/xterm.js': [nm + '@xterm/xterm/lib/xterm.js', 'text/javascript'],
  '/v/fit.js': [nm + '@xterm/addon-fit/lib/addon-fit.js', 'text/javascript'],
  '/v/md.js': [nm + 'markdown-it/dist/markdown-it.min.js', 'text/javascript; charset=utf-8'],
  '/v/xterm.css': [nm + '@xterm/xterm/css/xterm.css', 'text/css'],
  '/v/sora.woff2': [nm + '@fontsource-variable/sora/files/sora-latin-wght-normal.woff2', 'font/woff2'],
  '/v/inter.woff2': [nm + '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2', 'font/woff2'],
  '/v/mono.woff2': [nm + '@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2', 'font/woff2'],
};
// o noVNC é uma árvore de módulos: só os .js dele, e só destas duas pastas
const NOVNC = /^\/v\/novnc\/((?:core|vendor)\/(?:[\w-]+\/)*[\w-]+\.js)$/;
function arquivoDe(rota) {
  if (Object.hasOwn(ARQUIVOS, rota)) return ARQUIVOS[rota];
  const mod = NOVNC.exec(rota)?.[1], arq = mod && `${nm}@novnc/novnc/${mod}`;
  return arq && fs.existsSync(path.join(aqui, arq)) ? [arq, 'text/javascript; charset=utf-8'] : null;
}
const json = (res, status, corpo, cab = {}) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cab }); res.end(JSON.stringify(corpo)); };
async function corpoDe(req, max = 20000) { req.setEncoding('utf8'); let t = ''; for await (const p of req) { t += p; if (t.length > max) throw new Aviso('Pedido grande demais.'); } try { return JSON.parse(t || '{}') ?? {}; } catch { throw new Aviso('Pedido inválido.'); } }

function paginaDe(rel) { const f = arquivos.dentro(rel); if (!/\.html?$/i.test(f)) throw new Aviso('Só página .html abre no navegador.'); return f; }
const reabrindo = new Set();
/** Resposta a uma sugestão. `chave` é a pergunta que estava no cartão: se a da tela for outra, ou se já foi respondida há pouco (outra aba, clique repetido), não vai. */
const respondidas = new Map();                               // chave → quando
async function aceitar({ id, sid, chave }, resposta) {
  if (typeof chave !== 'string' || !chave) throw new Aviso('Pedido inválido.');
  const c = (await mosaico()).cartoes.find((x) => x.id === id);
  for (const [k, em] of respondidas) if (Date.now() - em > 60_000) respondidas.delete(k);
  const confere = (x) => { if (x?.sugestao?.chave !== chave || x.estado === 'trabalhando') throw new Aviso('A pergunta mudou, então não enviei. Leia o cartão de novo.'); };
  confere(c); const texto = resposta(c.sugestao);
  if (respondidas.has(chave)) throw new Aviso('Esta pergunta já foi respondida agora há pouco.');
  respondidas.set(chave, Date.now());
  try { return await instruir(id, sid, texto, { confere }); } catch (e) { respondidas.delete(chave); throw e; }
}
const DOCUMENTOS = ['CONTINUAR.md', 'FALHAS.md', 'LESSONS.md', 'CLAUDE.md'];
const ACOES = {
  '/api/novo': (b) => novo(b),
  // só abre o que está na lista: o modelo vai para a linha de comando
  '/api/chat': (b) => {
    const m = configChat(process.env.MOSAICO_CHAT).modelos[b.escolha];
    if (!Number.isInteger(b.escolha) || !m) throw new Aviso('Escolha um modelo da lista.');
    return chat(m);
  },
  '/api/app': (b) => apps.novo({ endereco: b.endereco, programa: b.programa, arquivo: b.arquivo === undefined ? undefined : paginaDe(b.arquivo) }, prefs.ver().maximoApps),
  '/api/desktop': () => apps.espelhar(),
  // caminho clicado num terminal: vale a pasta em que ele está, o projeto em que mexe e onde abriu
  '/api/caminho': async (b) => {
    const c = (await retrato()).cartoes.find((x) => x.id === b.id);
    const agora = c?.tmux && await tmux('display-message', '-p', '-t', `=${c.tmux}:`, '#{pane_current_path}').then((t) => t.trim(), () => null);
    return arquivos.achar(b.texto, [agora, c?.pasta, c?.ativo && path.join(PROJETOS, c.ativo)]);
  },
  // no menu do cartão: os documentos do projeto em que ele mexe ou, se não houver nenhum lá, os da pasta onde abriu
  '/api/documentos': async (b) => {
    const c = (await retrato()).cartoes.find((x) => x.id === b.id);
    if (!c) throw new Aviso('Este terminal não está mais aberto.');
    for (const p of [c.ativo && path.join(PROJETOS, c.ativo), c.pasta]) {
      const l = !p ? [] : DOCUMENTOS.flatMap((nome) => { try { return [{ nome, ...arquivos.achar(path.join(p, nome), []) }]; } catch { return []; } });
      if (l.length) return { projeto: path.basename(p), documentos: l };
    }
    return { projeto: null, documentos: [] };
  },
  '/api/instruir': (b) => (b.contexto === true ? instruir(b.id, b.sid, SALVAR_CONTEXTO, { soParado: true }) : b.chave === undefined ? instruir(b.id, b.sid, b.texto) : aceitar(b, () => b.texto)),
  // um clique no cartão responde "1 ok", mas só à pergunta que a pessoa leu
  '/api/aceitar': (b) => aceitar(b, (s) => { if (!s.sozinha) throw new Aviso('Há mais de uma pergunta. Confira antes de responder.'); return `${s.itens[0].n} ok`; }),
  // `audio`: a chave do som feito aqui; sem o Piper vem null, e a página fala as frases com a voz do navegador
  '/api/ouvir': async (b) => { const r = await ouvir(b.id, b.parte); return { ...r, audio: voz.preparar(r.itens, (m) => { throw new Aviso(m); }) }; },
  '/api/falar-aquecer': () => escuta.aquecer(),
  // o que a pessoa falou, lido de volta antes de enviar
  '/api/ler': (b) => {
    if (typeof b.texto !== 'string' || !b.texto.trim() || b.texto.length > 8000) throw new Aviso('Não há texto para ler.');
    const l = b.texto.split('\n').map((x) => frases([x.trim()])).filter((x) => x.length); if (!l.length) throw new Aviso('Não há texto para ler.');
    l[0].unshift('Entendi:'); return { audio: voz.preparar(l, (m) => { throw new Aviso(m); }) };
  },
  '/api/app-encerrar': (b) => apps.encerrar(b.id),
  '/api/app-colar': (b) => apps.colar(b),
  '/api/app-copiado': (b) => apps.copiado(b),
  '/api/focar': (b) => focar(b.id),
  // quem veio do RDP continua no mesmo lugar da grade
  '/api/trazer': async (b) => { const r = await trazer(b.id); prefs.trocarId(b.id, r.id); return r; },
  '/api/preferencias': (b) => { const r = prefs.mudar(b); if ('fecharComOk' in b || 'fecharSemOk' in b) prazos.recomecar(); return r; },
  '/api/manter': async (b) => {
    if (typeof b.sim !== 'boolean') throw new Aviso('Pedido inválido.');
    const c = (await retrato()).cartoes.find((x) => x.id === b.id);
    if (!c?.sid) throw new Aviso('Este terminal não está mais aberto.');
    if (fechando.has(c.sid)) throw new Aviso('Este terminal já está fechando. Ele fica em Fechados, e dali você reabre.');
    if (c.estado === 'pronto' || c.estado === 'fechar') prazos.manter(c, b.sim);
    return {};
  },
  '/api/projeto': async (b) => {
    const acha = async () => (await retrato()).cartoes.find((c) => (b.numero !== undefined ? c.numero === b.numero : c.id === b.id));
    const c = await acha();
    if (!c) throw new Aviso(b.numero !== undefined ? 'Não há terminal aberto com esse número.' : 'Este terminal não está mais aberto.');
    prefs.corrigir(chaveDe(c), b.nome ?? null);
    return { numero: c.numero, titulo: c.nome, projeto: (await acha())?.ativo ?? null };
  },
  '/api/depois': async (b) => {
    if (typeof b.sim !== 'boolean') throw new Aviso('Pedido inválido.');
    const c = (await retrato()).cartoes.find((x) => x.id === b.id);
    if (!c) throw new Aviso('Este terminal não está mais aberto.');
    if (!b.sim) depois.voltar(chaveDe(c));
    else if (c.estado === 'esperando') depois.separar(chaveDe(c), c);
    else if (c.estado !== 'depois') throw new Aviso('Este terminal não está mais esperando você.');
    return {};
  },
  '/api/prioridade': async (b) => {
    if (typeof b.sim !== 'boolean') throw new Aviso('Pedido inválido.');
    const { cartoes } = await retrato(), c = cartoes.find((x) => x.id === b.id);
    if (!c) throw new Aviso('Este terminal não está mais aberto.');
    if (b.sim && !temIdentidade(c)) throw new Aviso('Esta aba do RDP não tem Claude aberto, e sem ele não dá para reconhecê-la depois.');
    if (c.sid && fechando.has(c.sid)) throw new Aviso('Este terminal já está fechando. Ele fica em Fechados, e dali você reabre.');
    prioridade.mudar(c, b.sim, cartoes);
    return {};
  },
  '/api/ok': async (b) => {
    const c = (await retrato()).cartoes.find((x) => x.id === b.id);
    if (!c) throw new Aviso('Este terminal não está mais aberto.');
    if (c.sid && fechando.has(c.sid)) throw new Aviso('Este terminal já está fechando. Ele fica em Fechados, e dali você reabre.');
    if (c.estado === 'pronto') oks.dar(chaveDe(c), c);
    return {};
  },
  '/api/encerrar': async (b) => { const conversa = conversaDe(b.id), c = cartaoDe(b.id); if (!conversa) return encerrar(b.id); await encerrarAnotando(c, conversa, 'voce', true, () => encerrar(b.id)); return {}; },
  '/api/abas-vazias': () => fecharVazias(),
  // uma por pedido: a página chama em sequência, e cada erro fica na sua linha
  '/api/recuperar': async (b) => {
    const c = caiu.achar(b.id);
    if (!c) throw new Aviso('Esta conversa não está mais na lista.');
    if (reabrindo.has(c.id)) throw new Aviso('Esta conversa já está sendo aberta.');
    reabrindo.add(c.id);
    try { const r = await reabrir(c); caiu.tirar(c.id); return r; } finally { reabrindo.delete(c.id); }   // só sai da lista quem voltou
  },
  '/api/reabrir': async (b) => {
    const c = fechados.achar(b.id);
    if (!c) throw new Aviso('Esta conversa não está mais na lista.');
    if (reabrindo.has(c.id)) throw new Aviso('Esta conversa já está sendo aberta.');
    reabrindo.add(c.id);
    try { const r = await reabrir(c); fechados.tirar(c.id); return r; } finally { reabrindo.delete(c.id); }
  },
  // a página manda só o bot e o pedido; o número da conversa sai do banco dele
  '/api/bot-abrir': async (b) => {
    const livre = async () => { const r = await bots.conversa(b.bot, b.pedido); if (r.erro) throw new Aviso(r.erro); return r; }, r = await livre();
    const confere = async () => { if ((await livre()).sid !== r.sid) throw new Aviso('O bot mudou a conversa deste pedido agora mesmo. Clique de novo.'); };
    const ja = (await lerTerminais()).find((c) => c.sid === r.sid); if (ja) return { id: ja.id };
    if (reabrindo.has(r.sid)) throw new Aviso('Esta conversa já está sendo aberta.');
    reabrindo.add(r.sid);
    try {
      const onde = await acharConversa(r.sid); if (!onde) throw new Aviso('O histórico desta conversa não está mais em disco.');
      return await reabrir({ id: r.sid, nome: r.nome, ...onde }, confere);      // confere de novo na hora de abrir: o bot pode ter começado enquanto se procurava
    } finally { reabrindo.delete(r.sid); }
  },
  '/api/fechado-visto': (b) => { fechados.visto(b.id); return {}; },
  '/api/esquecer': () => { caiu.esquecer(); return {}; },
};

async function atender(req, res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' ws: wss:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  try {
    if (!hostOk(req)) return json(res, 403, { erro: 'Endereço não permitido.' });
    const { pathname: rota, searchParams: busca } = new URL(req.url, 'http://x');
    const arq = arquivoDe(rota);
    if (req.method === 'GET' && arq) {
      res.writeHead(200, { 'Content-Type': arq[1], 'Cache-Control': rota.startsWith('/v/') ? 'max-age=86400' : 'no-cache' });
      return fs.createReadStream(path.join(aqui, arq[0])).pipe(res);
    }
    if (req.method === 'POST' && !origemOk(req)) return json(res, 403, { erro: 'Origem não permitida.' });
    if (req.method === 'POST' && rota === '/entrar') {
      const r = acesso.entrar((await corpoDe(req)).codigo);
      if (r.erro === 'espere') return json(res, 429, { erro: 'Muitas tentativas. Espere um minuto.' });
      if (r.erro) return json(res, 401, { erro: 'Código errado.' });
      return json(res, 200, { ok: true }, { 'Set-Cookie': r.cookie });
    }
    const chave = acesso.chave(req);
    if (!acesso.vale(chave)) return json(res, 401, { erro: 'Entre com o código.' });
    if (req.method === 'GET' && rota === '/api/estado') return json(res, 200, await retrato());
    if (req.method === 'GET' && rota === '/api/app-foto') {
      const id = busca.get('id');
      const f = ehApp(id) ? await Promise.resolve().then(() => apps.foto(id)).catch(() => null) : null;   // o app pode estar abrindo ou fechando
      if (!f) return json(res, 404, { erro: 'Sem imagem deste app.' });
      res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'no-store' });
      return res.end(f);
    }
    if (req.method === 'GET' && rota === '/api/ouvir-audio') return voz.entregar(req, res, busca.get('k')) || json(res, 404, { erro: 'Este áudio não está mais aqui.' });
    if (req.method === 'GET' && rota === '/api/ouvir-marcas') { const marcas = await voz.marcas(busca.get('k')); return marcas ? json(res, 200, { marcas }) : json(res, 404, { erro: 'Este áudio não está mais aqui.' }); }
    if (req.method === 'GET' && rota === '/api/chat') return json(res, 200, configChat(process.env.MOSAICO_CHAT));
    if (req.method === 'GET' && rota === '/api/menu') return json(res, 200, apps.menu());
    if (req.method === 'GET' && rota === '/api/icone') {
      const f = apps.iconeDe(busca.get('id')); if (!f) return json(res, 404, { erro: 'Sem ícone.' });
      res.writeHead(200, { 'Content-Type': f.endsWith('.svg') ? 'image/svg+xml' : 'image/png', 'Cache-Control': 'max-age=86400', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox" });
      return fs.createReadStream(f).on('error', () => res.destroy()).pipe(res);
    }
    if (req.method === 'GET' && rota === '/api/arquivos') return json(res, 200, busca.get('q') ? await arquivos.buscar(busca.get('em'), busca.get('q')) : arquivos.listar(busca.get('em')));
    if (req.method === 'GET' && rota === '/api/arquivo-ver') return json(res, 200, arquivos.ver(busca.get('em')));
    if (req.method === 'GET' && rota === '/api/arquivo') return await arquivos.entregar(req, res, busca.get('em'), busca.get('baixar') === '1');
    if (req.method === 'POST' && rota === '/api/arquivo-enviar') return json(res, 200, { ok: true, ...await arquivos.receber(req, busca.get('em'), busca.get('nome')) });
    if (req.method === 'GET' && rota === '/api/fundo') return json(res, 200, await fundo(busca.get('tipo'), busca.get('id')));
    if (req.method === 'GET' && rota === '/api/fechados') return json(res, 200, await listaFechados());
    if (req.method === 'GET' && rota === '/api/bot') { const b = await bots.detalhe(busca.get('id')); return b ? json(res, 200, b) : json(res, 404, { erro: 'Este bot não está na configuração.' }); }
    if (req.method === 'GET' && rota === '/api/canais') return json(res, 200, await canais());
    if (req.method === 'GET' && rota === '/api/projetos') return json(res, 200, await projetos());
    if (req.method === 'POST' && rota === '/api/sair') {
      acesso.sair(chave);
      for (const c of wss.clients) if (c.chave === chave) c.close(1008);
      return json(res, 200, { ok: true });
    }
    if (req.method === 'POST' && rota === '/api/falar') return json(res, 200, { ok: true, ...await escuta.transcrever(req) });
    if (req.method === 'POST' && rota === '/api/anexo') return json(res, 200, { ok: true, caminho: await guardar(ESTADO, busca.get('nome'), req, (m) => { throw new Aviso(m); }) });
    if (req.method === 'POST' && Object.hasOwn(ACOES, rota)) {
      const r = await ACOES[rota](await corpoDe(req, rota === '/api/app-colar' ? 1e6 : undefined));
      agora();
      return json(res, 200, { ok: true, ...r });
    }
    return json(res, 404, { erro: 'Não encontrado.' });
  } catch (e) {
    if (e instanceof Aviso) return json(res, 409, { erro: e.message });
    console.error(e);
    if (!res.headersSent) json(res, 500, { erro: 'Falhou aqui no servidor. Veja: journalctl --user -u mosaico-terminais' });
  }
}

// ── ao vivo ─────────────────────────────────────────────────────────────────
const wss = new WebSocketServer({ noServer: true, maxPayload: 1 << 20 });
const vendo = new Set();                       // sem ninguém olhando, nada é lido
let rodando = false, relogio = null, anterior = '';
async function tique() {
  if (rodando || !vendo.size) return;
  rodando = true;
  try {
    const txt = JSON.stringify(await retrato());
    if (txt !== anterior) { anterior = txt; for (const ws of vendo) if (ws.readyState === 1) ws.send(txt); }
  } catch (e) { console.error('leitura:', e.message); }
  rodando = false;
}
const agora = () => setTimeout(tique, 150);

function ligarMosaico(ws) {
  vendo.add(ws);
  if (anterior) ws.send(anterior);
  relogio ??= setInterval(tique, RITMO);
  tique();
  ws.on('close', () => { vendo.delete(ws); if (!vendo.size) { clearInterval(relogio); relogio = null; anterior = ''; pararLeitor(); } });
}

const lim = (v, min, max, pad) => (Number.isInteger(v) ? Math.min(max, Math.max(min, v)) : pad);
async function ligarTerminal(ws, nome, cols, rows) {
  const fila = [];
  let t = null, aberto = true;
  const receber = (m) => {
    try {
      if (typeof m.d === 'string') t.write(m.d);
      else if (m.c) t.resize(lim(m.c, 20, 400, 120), lim(m.l, 5, 200, 32));
    } catch { /* o terminal acabou de fechar: resize depois do fim lança EBADF */ }
  };
  ws.on('message', (cru) => { let m; try { m = JSON.parse(cru); } catch { return; } if (!m) return; if (t) receber(m); else fila.push(m); });
  ws.on('close', () => { aberto = false; try { t?.kill(); } catch { /* já saiu */ } });
  try { await tmux('has-session', '-t', '=' + nome); } catch { return ws.close(4004, 'fechado'); }
  if (!aberto) return;
  t = pty.spawn('tmux', ['-u', '-L', SOQUETE, 'attach-session', '-t', '=' + nome], { name: 'xterm-256color', cols, rows, env: ambienteTmux });
  t.onData((d) => {
    if (ws.readyState !== 1) return;
    if (ws.bufferedAmount > 4e6) return ws.close(1013, 'rede lenta');
    ws.send(d);
  });
  t.onExit(() => { if (ws.readyState === 1) ws.close(4004, 'fechado'); });
  fila.forEach(receber);
}

/** Liga a página à tela virtual do app. Rede lenta segura a leitura, sem derrubar. */
function ligarApp(ws, id) {
  const s = net.connect(apps.socketDe(id));
  s.on('data', (d) => {
    if (ws.readyState !== 1) return;
    ws.send(d, () => { if (s.isPaused() && ws.bufferedAmount < 1e6) s.resume(); });
    if (ws.bufferedAmount > 4e6) s.pause();
  });
  s.on('error', () => {}); s.on('close', () => { if (ws.readyState === 1) ws.close(4004, 'fechado'); });
  ws.on('message', (d) => s.write(d)); ws.on('close', () => s.destroy());
}

function subirWs(req, soq, cabeca) {
  let u; try { u = new URL(req.url, 'http://x'); } catch { return soq.destroy(); }   // caminho torto não pode derrubar o painel
  const chave = acesso.chave(req);
  const nome = u.searchParams.get('nome') || '';
  const rota = u.pathname === '/ws/mosaico' || (u.pathname === '/ws/terminal' && /^[\w-]{1,80}$/.test(nome)) || (u.pathname === '/ws/app' && ehApp(u.searchParams.get('id')));
  if (!hostOk(req) || !origemOk(req) || !acesso.vale(chave) || !rota) { soq.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n'); return soq.destroy(); }
  wss.handleUpgrade(req, soq, cabeca, (ws) => {
    ws.chave = chave; ws.vivo = true;
    ws.on('pong', () => { ws.vivo = true; }); ws.on('error', () => {});
    if (u.pathname === '/ws/mosaico') ligarMosaico(ws);
    else if (u.pathname === '/ws/app') ligarApp(ws, u.searchParams.get('id'));
    else ligarTerminal(ws, nome, lim(Number(u.searchParams.get('c') ?? NaN), 20, 400, 120), lim(Number(u.searchParams.get('l') ?? NaN), 5, 200, 32)).catch((e) => { console.error(e); ws.close(1011); });
  });
}
setInterval(() => { for (const ws of wss.clients) { if (!ws.vivo || !acesso.vale(ws.chave)) { ws.terminate(); continue; } ws.vivo = false; ws.ping(); } }, 30_000).unref();

// ── escuta ──────────────────────────────────────────────────────────────────
function escutar(ip) {
  const s = http.createServer(atender);
  s.on('upgrade', subirWs);
  return new Promise((ok) => {
    s.once('error', (e) => { console.error(`não abri em ${ip}:${PORTA}: ${e.code}`); ok(false); });
    s.listen(PORTA, ip, () => { console.log(`Mosaico em http://${ip}:${PORTA}`); ok(true); });
  });
}
if (!(await escutar('127.0.0.1'))) process.exit(1);
(async function rede() {                       // o Tailscale pode subir depois deste serviço
  if (process.env.MOSAICO_REDE === 'local') return;
  const ip = enderecoTailscale();
  if (!ip || !(await escutar(ip))) setTimeout(rede, 30_000).unref();
})();
for (const ip of extras) (async function casa() { if (!(await escutar(ip))) setTimeout(casa, 30_000).unref(); })();   // a rede pode subir depois
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { pararLeitor(); process.exit(0); });
