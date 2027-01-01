'use strict';
const $ = (id) => document.getElementById(id);
const ESTADOS = [['prioridade', 'Prioridade'], ['esperando', 'Esperando você'], ['pronto', 'Pronto'], ['trabalhando', 'Trabalhando'], ['fundo', 'Rodando no fundo'], ['separado', 'Em outra janela'], ['depois', 'Ver depois'], ['parado', 'Parado'], ['fechar', 'Pode fechar'], ['livre', 'Sem Claude']];
const NOMES = Object.fromEntries(ESTADOS);
let dados = { cartoes: [], cotas: [] }, filtro = null, aberto = null, palco = null, projetos = [], escolhido = null;
let criando = null;   // nome da pasta a criar
const PRAZOS = [[0, 'nunca'], [10, '10 minutos'], [30, '30 minutos'], [60, '1 hora'], [120, '2 horas'], [240, '4 horas'], [480, '8 horas'], [1440, '1 dia']];

// ── ferramentas ─────────────────────────────────────────────────────────────
function el(tag, props = {}, ...filhos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (v == null) continue; if (k in n && k !== 'style') n[k] = v; else n.setAttribute(k, v); }
  n.append(...filhos.filter((f) => f != null && f !== false));
  return n;
}
function icone(estado) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  s.setAttribute('aria-hidden', 'true'); s.setAttribute('viewBox', '0 0 24 24'); u.setAttribute('href', '#i-' + estado); s.append(u);
  return s;
}
const numero = (c) => el('span', { className: 'num', title: `Terminal ${c.numero}` }, String(c.numero));
const selo = (e) => el('span', { className: 'est e-' + e }, icone(e), NOMES[e]);
async function api(rota, corpo) {
  const r = await fetch(rota, corpo ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) } : {});
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && rota !== '/entrar') mostrarEntrada();
  if (!r.ok) throw new Error(j.erro || 'Sem resposta do Mosaico.');
  return j;
}
function ha(ms) {
  if (!ms) return '';
  const m = Math.max(0, Math.floor((Date.now() - ms) / 60000));
  return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.floor(m / 60)} h` : `há ${Math.floor(m / 1440)} d`;
}
const projetoDe = (c) => [c.ativo, c.projeto && `pasta ${c.projeto}`].filter(Boolean).join(' · ');
function pintar(linhas) {
  return linhas.map((l) => {
    const t = l.replace(/^\s*(\d+\s+)?/, '');
    return el('span', { className: /^!/.test(t) ? 'l-perg' : /^\+ /.test(t) ? 'l-mais' : /^- (Terminei|Falhou)/.test(t) ? 'l-menos' : '' }, l);
  });
}
function ctx(c) {
  const v = c.info?.ctx;
  return v == null ? null : el('span', { className: 'ctx' + (v >= 70 ? ' cheio' : ''), title: 'Contexto usado', style: `--v:${Math.min(100, v)}%` }, el('i'), `contexto ${Math.round(v)}%`);
}
const modelo = (c) => (c.info?.modelo ? [c.info.modelo, c.info.esforco].filter(Boolean).join('/') : null);

// ── entrada ─────────────────────────────────────────────────────────────────
function mostrarEntrada() { fecharFoco(); $('painel').hidden = true; $('entrada').hidden = false; $('codigo').focus(); }
$('form-entrada').onsubmit = async (e) => {
  e.preventDefault(); $('erro-entrada').textContent = '';
  try { await api('/entrar', { codigo: $('codigo').value }); $('codigo').value = ''; iniciar(); } catch (x) { $('erro-entrada').textContent = x.message; }
};

// ── estado ao vivo ──────────────────────────────────────────────────────────
let canal = null, volta = null;
const wsUrl = (r) => `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${r}`;
function ligar() {
  clearTimeout(volta);
  if (canal && canal.readyState < 2) return;
  const ws = canal = new WebSocket(wsUrl('/ws/mosaico'));
  ws.onmessage = (m) => { dados = JSON.parse(m.data); if (mudando && prefsLocais) dados.prefs = prefsLocais; aviso(dados.avisoRdp); desenhar(); };
  ws.onclose = async () => {
    if (canal !== ws) return;
    const r = await fetch('/api/projetos').catch(() => null);
    if (r?.status === 401) return mostrarEntrada();
    if (!r) aviso('Sem ligação com a máquina. Tentando de novo…');
    volta = setTimeout(ligar, 2000);
  };
}
function aviso(t) { $('aviso').hidden = !t; $('aviso').textContent = t || ''; }
document.addEventListener('visibilitychange', () => {        // aba escondida não fica pedindo leitura
  if ($('painel').hidden) return;
  if (document.hidden) { const c = canal; canal = null; clearTimeout(volta); c?.close(); } else ligar();
});

// ── preferências (guardadas na máquina, iguais em todos os aparelhos) ────────
const CAMPOS = { ativo: 'Projeto', projeto: 'Pasta onde abriu', tela: 'Tela ao vivo', pergunta: 'Pergunta ou situação', contexto: 'Contexto usado', modelo: 'Modelo', conta: 'Conta', custo: 'Custo estimado', linhas: 'Linhas mudadas', tempo: 'Há quanto tempo', etiqueta: 'Etiqueta (completo, aba do RDP)' };
const CORES = ['azul', 'verde', 'laranja', 'roxo', 'ciano', 'rosa', 'vermelho', 'oliva', 'marrom', 'cinza'];
const prefs = () => dados.prefs || { ordem: [], campos: {}, usarCores: false, projetos: [], terminais: [] };
const mostra = (campo) => prefs().campos[campo] !== false;
const doPar = (pares, k) => pares.find(([n]) => n === k)?.[1];
const corDe = (c) => (prefs().usarCores ? doPar(prefs().terminais, c.id) || doPar(prefs().projetos, c.projeto) || 'cinza' : null);
let mudando = 0, prefsLocais = null;
/** Muda na tela na hora e guarda; se não guardar, volta como estava. */
async function preferir(pedido, muda) {
  const antes = prefs(), p = structuredClone(antes); muda(p); dados.prefs = prefsLocais = p; mudando++; desenhar();
  try { await api('/api/preferencias', pedido); } catch (e) { dados.prefs = prefsLocais = antes; throw e; } finally { mudando--; desenhar(); }
}
function bolinhas(atual, nome, escolher) {
  return el('div', { className: 'bolinhas', role: 'group', 'aria-label': `Cor de ${nome}` }, ...CORES.map((c) => {
    const b = el('button', { type: 'button', className: `bola cor-${c}`, title: c, 'aria-label': c }); b.setAttribute('aria-pressed', c === atual); b.onclick = () => escolher(c); return b;
  }));
}
function desenharAjustes() {
  const tenta = (f) => f.catch((e) => { $('ajustes-erro').textContent = e.message; }).finally(desenharAjustes);
  $('campos').replaceChildren(...Object.entries(CAMPOS).map(([k, nome]) => {
    const i = el('input', { type: 'checkbox', checked: mostra(k), id: 'campo-' + k }); i.onchange = () => tenta(preferir({ campos: { [k]: i.checked } }, (p) => { p.campos[k] = i.checked; }));
    return el('label', { className: 'marca' }, i, nome);
  }));
  for (const [id, campo] of [['fechar-com-ok', 'fecharComOk'], ['fechar-sem-ok', 'fecharSemOk']]) {
    const s = $(id); s.replaceChildren(...PRAZOS.map(([v, nome]) => el('option', { value: String(v) }, nome))); s.value = String(prefs()[campo] ?? 0);
    s.onchange = () => { $('ajustes-erro').textContent = ''; const v = Number(s.value); tenta(preferir({ [campo]: v }, (p) => { p[campo] = v; })); };
  }
  const maximo = $('maximo-apps'); maximo.value = prefs().maximoApps ?? 5;
  maximo.onchange = () => { $('ajustes-erro').textContent = ''; const v = Number(maximo.value); tenta(preferir({ maximoApps: v }, (p) => { p.maximoApps = v; })); };
  $('usar-cores').checked = prefs().usarCores;
  $('usar-cores').onchange = (e) => tenta(preferir({ usarCores: e.target.checked }, (p) => { p.usarCores = e.target.checked; }));
  const abertos = [...new Set(dados.cartoes.map((c) => c.projeto).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  $('cores-projetos').hidden = !prefs().usarCores;
  $('cores-projetos').replaceChildren(...abertos.map((nome) => el('div', { className: 'cor-linha' }, el('span', { className: `tag cor-${doPar(prefs().projetos, nome) || 'cinza'}` }, nome),
    bolinhas(doPar(prefs().projetos, nome), nome, (cor) => tenta(preferir({ projeto: { nome, cor } }, (p) => { p.projetos = [...p.projetos.filter(([n]) => n !== nome), [nome, cor]]; }))))));
}
$('abrir-ajustes').onclick = () => { $('ajustes-erro').textContent = ''; desenharAjustes(); $('ajustes').showModal(); };
function escolherCor(c) {
  const pinta = (cor) => { $('cor').close(); preferir({ terminal: { id: c.id, cor } }, (p) => { p.terminais = p.terminais.filter(([i]) => i !== c.id); if (cor) p.terminais.push([c.id, cor]); if (cor) p.usarCores = true; })
    .then(() => (cor && !prefs().usarCores ? preferir({ usarCores: true }, (p) => { p.usarCores = true; }) : null)).catch((e) => alerta(e.message)); };
  $('cor-opcoes').replaceChildren(bolinhas(corDe(c), c.nome, pinta)); $('cor-projeto').onclick = () => pinta(null); $('cor').showModal();
}

// ── ordem ───────────────────────────────────────────────────────────────────
const alfabeto = (f) => (a, b) => f(a).localeCompare(f(b), 'pt-BR', { sensitivity: 'base' });
const ORDENS = {
  numero: (a, b) => a.numero - b.numero,
  recente: (a, b) => (b.desde || 0) - (a.desde || 0),
  nome: alfabeto((c) => c.nome),
  projeto: alfabeto((c) => c.ativo || c.projeto || '\uffff'),
  ctx: (a, b) => (b.info?.ctx ?? -1) - (a.info?.ctx ?? -1),
};
let ordenar = 'estado'; try { ordenar = localStorage.mosaicoOrdem || 'estado'; } catch { /* sem armazenamento */ }
if (ordenar !== 'estado' && ordenar !== 'minha' && !ORDENS[ordenar]) ordenar = 'estado';
function escolherOrdem(o) { ordenar = o; $('ordenar').value = o; document.body.dataset.ordem = o; try { localStorage.mosaicoOrdem = o; } catch { /* sem armazenamento */ } }
escolherOrdem(ordenar);
$('ordenar').onchange = (e) => { escolherOrdem(e.target.value); desenhar(); };
/** Todos os cartões na ordem escolhida; em "minha ordem", terminal novo entra no fim. */
function emOrdem() {
  if (ordenar === 'estado') return ESTADOS.flatMap(([e]) => dados.cartoes.filter((c) => grupoDe(c) === e));
  if (ORDENS[ordenar]) return [...dados.cartoes].sort(ORDENS[ordenar]);
  const lugar = new Map((prefs().ordem || []).map((id, i) => [id, i]));
  return [...dados.cartoes].sort((a, b) => (lugar.get(a.id) ?? 1e6) - (lugar.get(b.id) ?? 1e6));
}
/** Guarda a ordem que está na tela. Cada grupo só troca os próprios lugares: Prioridade e Chats não passam à frente do resto, e os escondidos ficam onde estavam. */
async function guardarOrdem() {
  const doGrupo = new Map();
  for (const s of document.querySelectorAll('#grade section')) { const l = [...s.querySelectorAll('.cartao[data-id]')].map((n) => n.dataset.id); for (const id of [...l]) doGrupo.set(id, l); }
  const ids = emOrdem().map((c) => doGrupo.get(c.id)?.shift() ?? c.id);
  try { await preferir({ ordem: ids }, (p) => { p.ordem = ids; }); } catch (e) { alerta(`Não guardei a ordem: ${e.message}`); }
}

// arrastar: com o mouse, pelo cartão inteiro; com o dedo, pela alça (o resto rola a página)
let pega = null, soltouAgora = false;
function comecar(e) {
  if (e.button !== 0 || pega || ordenar !== 'minha') return;                 // só se arrasta em "minha ordem", escolhida no menu
  if (e.pointerType !== 'mouse' && !e.target.closest('.alca')) return;
  const n = e.currentTarget;
  pega = { n, id: e.pointerId, x: e.clientX, y: e.clientY, movendo: false };
}
function mover(e) {
  if (!pega || e.pointerId !== pega.id) return;
  if (!pega.movendo) {
    if (Math.hypot(e.clientX - pega.x, e.clientY - pega.y) < 8) return;
    const r = pega.n.getBoundingClientRect();
    pega.movendo = true; pega.dx = pega.x - r.left; pega.dy = pega.y - r.top;
    pega.sombra = pega.n.cloneNode(true); pega.sombra.className += ' sombra';
    Object.assign(pega.sombra.style, { width: r.width + 'px', height: r.height + 'px' });
    document.body.append(pega.sombra); pega.n.classList.add('vaga'); document.body.classList.add('arrastando');
    getSelection()?.removeAllRanges();
  }
  e.preventDefault();
  pega.sombra.style.transform = `translate(${e.clientX - pega.dx}px, ${e.clientY - pega.dy}px)`;
  pega.ponto = [e.clientX, e.clientY]; rolarNaBorda();
  encaixar();
}
function encaixar() {
  const alvo = document.elementFromPoint(...pega.ponto)?.closest('#grade .cartao');
  if (!alvo || alvo === pega.n || alvo.closest('section') !== pega.n.closest('section')) return;   // Prioridade e Chats não se misturam com o resto
  const todos = [...document.querySelectorAll('#grade .cartao')];
  const depois = todos.indexOf(pega.n) < todos.indexOf(alvo);
  alvo[depois ? 'after' : 'before'](pega.n);
}
function rolarNaBorda() {
  if (pega.rolando) return;
  const passo = () => {
    if (!pega?.movendo) return;
    const y = pega.ponto[1], v = y < 90 ? -14 : y > innerHeight - 70 ? 14 : 0;
    if (!v) { pega.rolando = false; return; }
    scrollBy(0, v); encaixar(); requestAnimationFrame(passo);
  };
  pega.rolando = true; requestAnimationFrame(passo);
}
function soltar(e) {
  if (!pega || e.pointerId !== pega.id) return;
  const p = pega; pega = null;
  if (!p.movendo) return;
  p.sombra.remove(); p.n.classList.remove('vaga'); document.body.classList.remove('arrastando');
  soltouAgora = true; setTimeout(() => { soltouAgora = false; }, 50);       // o clique que vem do soltar não abre o terminal
  $('grade').ordem = null;
  if (e.type === 'pointerup') guardarOrdem(); else desenhar();
}
addEventListener('pointermove', mover, { passive: false }); addEventListener('pointerup', soltar); addEventListener('pointercancel', soltar);
function moverTecla(e) {                                     // Alt+setas move o cartão em foco
  const passo = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
  if (!e.altKey || !passo || ordenar !== 'minha') return;
  e.preventDefault();
  const n = e.currentTarget, todos = [...document.querySelectorAll('#grade .cartao')], alvo = todos[todos.indexOf(n) + passo];
  if (!alvo || alvo.closest('section') !== n.closest('section')) return;
  alvo[passo > 0 ? 'after' : 'before'](n); $('grade').ordem = null; guardarOrdem(); n.focus();
}

// ── ver depois ──────────────────────────────────────────────────────────────
const DEPOIS = { esperando: ['Ver depois', 'Separa esta pergunta. Ela volta sozinha se a conversa andar e perguntar de novo.'], depois: ['Voltar à fila', 'Devolve para Esperando você'] };
async function separar(id) {
  const c = acharCartao(id), antes = c?.estado;
  if (!DEPOIS[antes]) return;
  c.estado = antes === 'esperando' ? 'depois' : 'esperando'; desenhar();
  try { await api('/api/depois', { id, sim: antes === 'esperando' }); } catch (e) { const x = acharCartao(id); if (x && x.estado === c.estado) x.estado = antes; desenhar(); alerta(e.message); }
}

const podePriorizar = (c) => c.tipo === 'tmux' || !!c.sid;       // aba do RDP sem Claude não dá para reconhecer depois
/** Prioridade: grupo do dono. O cartão só entra e só sai por aqui, em qualquer estado. */
async function priorizar(id) {
  const c = acharCartao(id), sim = !c?.prioridade; if (!c) return;
  c.prioridade = sim; desenhar();
  try { await api('/api/prioridade', { id, sim }); } catch (e) { const x = acharCartao(id); if (x) x.prioridade = !sim; desenhar(); alerta(e.message); }
}
// ── aceitar a sugestão que o Claude deixou na pergunta ("1 ok") ──────────────
const aceitando = new Set();
const temSugestao = (c) => !!c?.sugestao && !!c.sid && ['esperando', 'depois'].includes(c.estado);
const listaSugestoes = (s) => s.itens.map((i) => `${i.n}: ${i.texto}`).join(' · ');
/** O texto inteiro fica à vista: é com ele que a pessoa concorda. */
function faixaSugestao(c) {
  if (!temSugestao(c) || fora.has(c.id)) return null;
  const s = c.sugestao, indo = aceitando.has(c.id);
  return el('span', { className: 'c-aceita' }, el('span', { className: 'c-depois c-sim', title: s.sozinha ? `Responde “${s.itens[0].n} ok” no terminal` : 'Há mais de uma pergunta: confira a resposta antes de enviar' }, indo ? 'Enviando…' : s.sozinha ? 'Aceitar sugestão' : 'Conferir e aceitar'), el('span', {}, s.sozinha ? s.itens[0].texto : listaSugestoes(s)));
}
async function aceitar(id) {
  const c = acharCartao(id); if (!temSugestao(c) || aceitando.has(id)) return;
  if (!c.sugestao.sozinha) return conferirSugestoes(id);
  const [{ n }] = c.sugestao.itens; aceitando.add(id); desenhar();
  try { await api('/api/aceitar', { id, sid: c.sid, chave: c.sugestao.chave }); dizer(`Resposta enviada: ${n} ok.`); } catch (e) { alerta(e.message); }
  aceitando.delete(id); desenhar();
}
/** Com várias perguntas, ou pelo menu: a resposta já vem escrita, e a pessoa completa e envia. */
function conferirSugestoes(id) {
  const c = acharCartao(id); if (!temSugestao(c)) return;
  const s = c.sugestao, resposta = s.itens.map((i) => `${i.n} ok`).join(', '); pedirInstrucao(id); $('instruir').dataset.chave = s.chave;
  $('instruir-dica').textContent = `Sugestão ${listaSugestoes(s)}.${s.sozinha ? '' : ' Confira se falta responder outra pergunta dele.'}`;
  if (!rascunhos.get(id)) $('instruir-texto').value = resposta;
}
async function darOk(id) {
  const c = acharCartao(id);
  if (c?.estado !== 'pronto') return;
  c.estado = 'fechar'; desenhar();
  try { await api('/api/ok', { id }); } catch (e) { const x = acharCartao(id); if (x?.estado === 'fechar') x.estado = 'pronto'; desenhar(); alerta(e.message); }
}

// ── fechar sozinho ──────────────────────────────────────────────────────────
const relogio = (ms) => new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const fechaSozinho = (c) => (c.naoFecha ? `Não fechou sozinho: ${c.naoFecha}` : c.fechaEm ? `Fecha sozinho às ${relogio(c.fechaEm)}` : c.mantido ? 'Fica aberto até você fechar' : null);
async function manter(id) {
  const c = acharCartao(id), sim = !c?.mantido; if (!c) return;
  try { await api('/api/manter', { id, sim }); } catch (e) { alerta(e.message); }
}

// ── janela separada ─────────────────────────────────────────────────────────
// ponytail: vale entre abas e janelas do mesmo navegador; entre navegadores diferentes precisaria guardar no servidor
const SOLTO = new URLSearchParams(location.search).has('solto') && decodeURIComponent(location.hash.slice(1));
const fora = new Set(), radio = new BroadcastChannel('mosaico-janelas');
const janela = (id) => 'mosaico-' + id;
/** Onde o cartão fica na grade: Prioridade vence tudo; quem está em outra janela aparece no grupo do estado dele e também em Em outra janela. */
const grupoDe = (c) => (c.prioridade ? 'prioridade' : c.estado);
const noGrupo = (c, e) => (e === 'separado' ? !c.prioridade && fora.has(c.id) : grupoDe(c) === e);
const avisarSolto = () => radio.postMessage({ solto: SOLTO });
let saindo = false;
/** Avisa antes de fechar: sem a aba que abriu a janela, o aviso do pagehide se perde. */
const sairSolto = () => { saindo = true; radio.postMessage({ saiu: SOLTO }); setTimeout(() => window.close(), 60); };
radio.onmessage = ({ data: m }) => {
  if (SOLTO) { if (m.quem && !saindo) avisarSolto(); else if (m.voltar === SOLTO) sairSolto(); return; }
  if (m.solto && !fora.has(m.solto)) { fora.add(m.solto); if (aberto === m.solto) fecharFoco(); } else if (!m.saiu || !fora.delete(m.saiu)) return; else radio.postMessage({ quem: true });   // a janela pode ter sido trocada por outra do mesmo terminal
  if (dados?.cartoes) desenhar();
};
if (SOLTO) { document.body.classList.add('solto'); addEventListener('pagehide', () => radio.postMessage({ saiu: SOLTO })); avisarSolto(); }
else radio.postMessage({ quem: true });
/** Põe o terminal na janela dele. O navegador só acha pelo nome a janela que esta mesma aba abriu; nas outras vem uma em branco: ela recebe o terminal e a antiga fecha. */
function abrirJanela(id) {
  const w = window.open('', janela(id), 'popup,width=1000,height=680');
  if (!w) return alerta('O navegador bloqueou a janela. Libere os pop-ups deste endereço.');
  let vazia = true; try { vazia = w.location.href === 'about:blank'; } catch { /* página de erro do navegador: carrega de novo */ }
  if (!vazia) return w.focus();
  if (fora.has(id)) trazerDeVolta(id);
  w.location.replace(`${location.origin}${location.pathname}?solto=1#${encodeURIComponent(id)}`);
}
const trazerDeVolta = (id) => radio.postMessage({ voltar: id });

// ── grade ───────────────────────────────────────────────────────────────────
const nos = new Map();                                       // cartões são reaproveitados: sem piscar nem perder o foco
const COPIA = '\0janela';                                    // o mesmo terminal, repetido em Em outra janela
function cartao(c, copia) {
  const lugar = copia ? c.id + COPIA : c.id; let n = nos.get(lugar);
  if (!n) { n = el('button', { type: 'button' }); n.dataset.id = c.id; n.oncontextmenu = (e) => { e.preventDefault(); if (!pega?.movendo) abrirMenu(c.id, e.clientX, e.clientY, n); }; n.onclick = (e) => { if (soltouAgora) return; const mais = e.target.closest('.c-mais'); if (e.target.closest('.c-prio')) priorizar(c.id); else if (mais) { const r = mais.getBoundingClientRect(); abrirMenu(c.id, r.left, r.bottom + 4, n); } else if (e.target.closest('.c-sim')) aceitar(c.id); else if (e.target.closest('.c-falar')) abrirFalar(c.id); else if (e.target.closest('.c-ouvir')) ouvir(c.id, e.target.closest('.c-ouvir').dataset.parte); else if (e.target.closest('.c-volta')) trazerDeVolta(c.id); else if (e.target.closest('.c-ok')) darOk(c.id); else if (e.target.closest('.c-manter')) manter(c.id); else if (e.target.closest('.c-janela')) abrirJanela(c.id); else if (e.target.closest('.c-vazias')) pedirVazias(); else if (e.target.closest('.c-encerrar')) pedirEncerrar(acharCartao(c.id)); else if (e.target.closest('.c-depois')) separar(c.id); else abrir(c.id); }; n.onpointerdown = comecar; n.onkeydown = moverTecla; n.ondragstart = (e) => e.preventDefault(); nos.set(lugar, n); }
  const marca = JSON.stringify([c.numero, c.nome, c.estado, c.linhas, c.pergunta, c.situacao, c.info, c.conta, c.projeto, c.ativo, ha(c.desde), prefs().campos, corDe(c), c.git, c.semSinal, fora.has(c.id), c.prioridade, c.fechaEm, c.mantido, c.naoFecha, c.sugestao, aceitando.has(c.id)]);
  if (n.marca === marca) return n;
  n.marca = marca;
  n.className = 'cartao' + (c.estado === 'esperando' ? ' e-borda' : '') + (c.semSinal ? ' mudo' : '') + (pega?.movendo && pega.n === n ? ' vaga' : '') + (corDe(c) ? ` pintado cor-${corDe(c)}` : '');
  const frase = mostra('pergunta') && (c.pergunta || c.situacao), i = c.info;
  const mudou = i && (i.mais || i.menos) ? `+${i.mais || 0} −${i.menos || 0}` : null;
  n.replaceChildren(...[
    el('span', { className: 'c-topo' },
      el('span', { className: 'c-linha' }, el('span', { className: 'c-est' }, numero(c), selo(c.estado)), (c.semSinal || c.git || fechaSozinho(c)) && el('span', { className: 'c-avisos' }, fechaSozinho(c) && el('span', { className: 'c-fecha-l', title: fechaSozinho(c) }, c.naoFecha ? 'não fechou' : c.mantido ? 'fica aberto' : `fecha ${relogio(c.fechaEm)}`), c.semSinal && el('span', { className: 'c-mudo', title: 'Está como Trabalhando, mas não grava nada há esse tempo. Abra e confira.' }, `sem sinal há ${c.semSinal} min`), c.git && el('span', { className: 'c-git', title: 'A pasta do projeto não está atualizada no GitHub' }, c.git)), el('span', { className: 'c-quando' }, mostra('tempo') && ha(c.desde), el('span', { className: 'alca', title: 'Arraste para mudar de lugar' }, '⠿'))),
      el('span', { className: 'c-nome' }, c.nome),
      mostra('ativo') && c.ativo && el('span', { className: 'c-ativo', title: 'Projeto em que mais mexe' }, c.ativo),
      mostra('projeto') && c.projeto && el('span', { className: 'c-proj', title: 'Pasta onde abriu' }, el('span', { className: 'tag' }, c.projeto))),
    ...(mostra('tela') ? [el('span', { className: 'c-tela', 'aria-hidden': 'true' }, el('span', {}, ...pintar(c.linhas)))] : []),
    ...(frase ? [el('span', { className: 'c-perg' + (c.pergunta && c.estado === 'esperando' ? '' : ' quieta') }, el('span', {}, frase))] : []),
    faixaSugestao(c),
    fechaSozinho(c) && el('span', { className: 'c-fecha' }, fechaSozinho(c)),
    acoesCartao(c),
    el('span', { className: 'c-pe' }, mostra('contexto') && ctx(c),
      ...[mostra('modelo') && modelo(c), mostra('conta') && c.conta, mostra('custo') && i?.custo && `US$ ${i.custo.toFixed(2)}`, mostra('linhas') && mudou].filter(Boolean).map((t) => el('span', { className: 'c-modelo', title: t }, t)),
      !mostra('etiqueta') ? null : el('span', { className: 'chip' }, c.tipo === 'tmux' ? 'completo' : 'aba do RDP'))].filter(Boolean));
  return n;
}
// ── bots: um cartão para cada um, no topo da grade. Não são terminais: não têm número, ordem nem menu ──
const BOT_ESTADO = { rodando: ['trabalhando', 'Trabalhando'], fila: ['depois', 'Na fila'], travado: ['erro', 'Travado'], falhou: ['erro', 'O último falhou'], parado: ['parado', 'Sem trabalho agora'], 'sem-leitura': ['erro', 'Não consegui ler'], lendo: ['depois', 'Lendo…'] };
const PEDIDO_ESTADO = { rodando: ['trabalhando', 'trabalhando'], fila: ['depois', 'na fila'], travado: ['erro', 'travado'], falhou: ['erro', 'falhou'], feito: ['parado', 'terminou'], cancelado: ['livre', 'cancelado'] };
const nosBots = new Map();
/** Hora se foi hoje; senão, o dia. */
const quandoBot = (t) => { if (!t) return '--:--'; const d = new Date(t); return d.toDateString() === new Date().toDateString() ? d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }); };
function cartaoBot(b) {
  let n = nosBots.get(b.id); if (!n) { n = el('button', { type: 'button', title: 'Ver os pedidos e as respostas' }); n.onclick = () => abrirBot(b.id); nosBots.set(b.id, n); }
  const marca = JSON.stringify([b, ha(b.ultimo)]); if (n.marca === marca) return n;
  n.marca = marca; n.className = `cartao c-bot pintado cor-${b.cor}`;
  const [e, nome] = BOT_ESTADO[b.estado], resumo = [b.rodando && `${b.rodando} rodando`, b.fila && `${b.fila} na fila`].filter(Boolean).join(' · ') || (b.hoje ? `${b.hoje}${b.hoje >= 40 ? ' ou mais' : ''} ${b.hoje > 1 ? 'pedidos' : 'pedido'} hoje` : b.ultimo ? `último em ${quandoBot(b.ultimo)}` : 'nenhum pedido ainda');
  n.replaceChildren(
    el('span', { className: 'c-topo' },
      el('span', { className: 'c-linha' }, el('span', { className: 'c-est' }, icone('bot'), el('span', { className: 'est e-' + e }, icone(e), nome)), el('span', { className: 'c-quando' }, ha(b.ultimo))),
      el('span', { className: 'c-nome' }, b.nome), el('span', { className: 'c-proj' }, el('span', { className: 'tag' }, resumo))),
    el('span', { className: 'c-tela' }, el('span', {}, ...b.itens.map((i) => { const [x, fim] = PEDIDO_ESTADO[i.estado]; return el('span', { className: 'b-item' }, el('time', {}, quandoBot(i.criado)), el('span', { className: 'e-' + x, role: 'img', 'aria-label': fim, title: fim }, icone(x)), el('span', {}, i.pedido)); }))),
    el('span', { className: 'c-perg quieta' }, el('span', {}, b.erro || b.frase || (b.rodando ? 'Trabalhando no pedido.' : 'Sem resposta para mostrar.'))));
  return n;
}
function secaoBots(q) {
  const l = filtro || q || SOLTO ? [] : dados.bots || [];
  for (const id of nosBots.keys()) if (!(dados.bots || []).some((b) => b.id === id)) nosBots.delete(id);
  return { ids: l.map((b) => b.id), nos: l.map(cartaoBot) };
}
let botAberto = null, botDados = null, relogioBot = null; const chaveAbrir = (bot, pedido) => JSON.stringify([bot, pedido]), pedidosAbertos = new Set(), abrindoPedido = new Map();   // bot + pedido → '' enquanto abre, ou o motivo de não ter aberto
function desenharBot() {
  $('bot-nome').textContent = botDados?.nome ?? ''; $('bot-dica').textContent = botDados?.erro ? `Não consegui ler agora: ${botDados.erro}` : 'Os últimos pedidos, do mais novo para o mais antigo. Clique para ver a resposta.';
  const marca = JSON.stringify([botDados, [...pedidosAbertos], [...abrindoPedido]]); if ($('bot-lista').marca === marca || (getSelection()?.toString() && $('bot-lista').contains(getSelection().anchorNode))) return;
  const rolagem = $('bot-lista').scrollTop, foco = document.activeElement?.dataset?.pedido; $('bot-lista').marca = marca;
  $('bot-lista').replaceChildren(...(botDados?.itens.length ? botDados.itens.flatMap((i) => {
    const [x, fim] = PEDIDO_ESTADO[i.estado], sim = pedidosAbertos.has(i.id), dura = i.inicio && i.fim ? Math.max(1, Math.round((i.fim - i.inicio) / 60000)) : null;
    const b = el('button', { type: 'button', className: 'f-linha' }, el('span', { className: 'e-' + x }, icone(x)), el('span', { className: sim ? '' : 'b-corta' }, i.pedido), el('span', { className: 'f-lado' }, [quandoBot(i.criado), fim, dura && `${dura} min`].filter(Boolean).join(' · ')));
    b.dataset.pedido = i.id; b.setAttribute('aria-expanded', sim); b.onclick = () => { if (sim) pedidosAbertos.delete(i.id); else pedidosAbertos.add(i.id); desenharBot(); };
    return sim ? [b, ...(i.terminal ? [barraPedido(i)] : []), el('div', { className: 'b-resposta' + (i.estado === 'falhou' ? ' ruim' : '') }, (i.estado === 'falhou' && i.erro) || i.resposta || i.erro || 'Ainda sem resposta.')] : [b];
  }) : [el('p', { className: 'vazio' }, botDados ? 'Nenhum pedido ainda.' : 'Lendo…')]));
  $('bot-lista').scrollTop = rolagem; if (foco) $('bot-lista').querySelector(`[data-pedido="${CSS.escape(foco)}"]`)?.focus({ preventScroll: true });
}
/** Continuar o pedido num terminal da grade. Travado enquanto o bot trabalha: dois na mesma conversa se atropelam. */
function barraPedido(i) {
  const ocupado = i.terminal === 'ocupado', erro = abrindoPedido.get(chaveAbrir(botAberto, i.id)), indo = erro === '';
  const b = el('button', { type: 'button', disabled: ocupado || indo }, icone('abrir'), indo ? 'Abrindo…' : 'Abrir no terminal');
  b.dataset.pedido = 'abrir ' + i.id; b.onclick = () => abrirPedido(i.id);
  return el('div', { className: 'b-abrir' }, b, el('span', { className: erro ? 'erro' : 'dica', role: 'status' }, erro || (ocupado ? 'O bot está trabalhando. Libera quando ele terminar.' : 'Continua a conversa inteira num cartão da grade. Com ela aberta, não mande pedido pelo bot: os dois escreveriam na mesma conversa.')));
}
async function abrirPedido(pedido) {
  const bot = botAberto, chave = chaveAbrir(bot, pedido); abrindoPedido.set(chave, ''); desenharBot();
  try {
    const r = await api('/api/bot-abrir', { bot, pedido }); abrindoPedido.delete(chave);
    if (botAberto === bot) { $('bot').close(); await esperarCartao(r.id); } else dizer('A conversa do bot está na grade.');
  } catch (e) { abrindoPedido.set(chave, e.message); if (botAberto === bot) desenharBot(); }
}
async function lerBot() {
  clearTimeout(relogioBot); const id = botAberto;
  try { const d = await api(`/api/bot?id=${encodeURIComponent(id)}`); if (id !== botAberto) return; botDados = d; desenharBot(); } catch (e) { if (id === botAberto) $('bot-dica').textContent = e.message; }
  if ($('bot').open && id === botAberto) relogioBot = setTimeout(lerBot, document.hidden ? 20000 : 5000);
}
function abrirBot(id) { botAberto = id; botDados = null; pedidosAbertos.clear(); for (const [p, e] of abrindoPedido) if (e) abrindoPedido.delete(p); $('bot').showModal(); desenharBot(); $('bot-nome').textContent = dados.bots?.find((b) => b.id === id)?.nome ?? ''; lerBot(); }
$('bot').onclose = () => { clearTimeout(relogioBot); botAberto = null; };

// ── menu do cartão: botão direito, tecla de menu ou ⋯ ────────────────────────
// Fica no corpo da página, e não no cartão, que é redesenhado a cada mudança da tela dele.
let menuAberto = null;
function fecharMenu(voltarFoco) {
  if (!menuAberto) return;
  const { n, id, de } = menuAberto; menuAberto = null; n.remove(); if (de?.hasAttribute?.('aria-haspopup')) de.setAttribute('aria-expanded', 'false');
  if (voltarFoco) (de?.isConnected ? de : nos.get(id))?.focus({ preventScroll: true });
}
/**
 * As ações deste terminal agora, por assunto: [título, [ícone, nome, o que faz, por que não dá]…].
 * É um menu só: o do cartão (botão direito ou ⋯) e o Mais, da barra do terminal aberto, que não repete o que já está nela.
 */
function acoesDoMenu(c) {
  const longe = fora.has(c.id), claude = c.tipo === 'tmux' && c.sid, semClaude = c.tipo === 'tmux' ? 'Sem Claude aberto neste terminal' : 'Só no terminal completo';
  const dentro = aberto === c.id, naBarra = dentro && !!$('foco-acoes').querySelector('.so-largo')?.offsetParent, toque = matchMedia('(pointer: coarse)').matches, agora = () => acharCartao(c.id) || c;
  const ocupado = c.estado === 'trabalhando' && 'Espere a resposta terminar', chat = c.tipo === 'tmux' && ehChat(c);
  return [
    [null, !dentro && (longe ? ['janela', 'Trazer de volta', () => trazerDeVolta(c.id)] : ['abrir', 'Abrir', () => abrir(c.id)]),
      !dentro && c.estado === 'pronto' && ['pronto', 'OK, já vi', () => darOk(c.id)]],
    ['Conversa', dentro && !naBarra && podeTrazer(c) && ['abrir', 'Trazer para cá', () => pedirTrazer(c), !paradoNoRdp(c) && 'Espere a conversa parar'], temSugestao(c) && ['pronto', 'Aceitar sugestão', () => conferirSugestoes(c.id)],
      podeFalar(c) && !naBarra && ['mic', 'Falar', () => abrirFalar(c.id)],
      ...(podeOuvir(c) && !naBarra ? menuOuvir(c) : []),
      ['enviar', 'Enviar instrução', () => pedirInstrucao(c.id), !claude && semClaude],
      ['salvar', 'Salvar contexto', () => salvarContexto(c.id), !claude ? semClaude : ocupado],
      dentro && chat && ['lixo', 'Limpar o chat', () => limparChat(c), ocupado]],
    ['Arquivos', ['arquivo', 'Documentos', null], ['pasta', 'Arquivos do projeto', () => arquivosDoTerminal(agora())]],
    ['Organizar', ['prioridade', c.prioridade ? 'Tirar da Prioridade' : 'Pôr em Prioridade', () => priorizar(c.id), !podePriorizar(c) && 'Aba do RDP sem Claude'],
      DEPOIS[c.estado] && ['depois', DEPOIS[c.estado][0], () => separar(c.id)],
      (c.fechaEm || c.mantido) && ['fechar', c.mantido ? 'Deixar fechar sozinho' : 'Manter aberto', () => manter(c.id)],
      ['lapis', 'Nome do projeto', () => nomear(agora())], ['cor', 'Cor', () => escolherCor(agora())]],
    ['Tela', SOLTO ? ['janela', 'Trazer de volta', () => window.close()] : !longe && !(dentro && toque) && ['janela', 'Separar em outra janela', () => abrirJanela(c.id)],
      c.tipo !== 'tmux' && ['desktop', 'Mostrar no RDP', () => mostrarNoRdp(c.id)], c.tipo !== 'tmux' && c.estado === 'livre' && ['lixo', 'Fechar abas vazias', pedirVazias],
      dentro && ['ajuda', 'Ajuda', () => $('foco-ajuda').click()]],
    [null, (c.tipo === 'tmux' || c.estado === 'fechar') && ['sair', 'Encerrar', () => pedirEncerrar(agora())]],
  ].map(([titulo, ...g]) => [titulo, ...g.filter(Boolean)]).filter((g) => g.length > 1);
}
const menuOuvir = (c) => Object.entries(PARTES).map(([p, nome]) => ['som', `Ouvir ${nome}`, () => ouvir(c.id, p), c.estado === 'trabalhando' && 'Espere a resposta terminar']);
async function mostrarNoRdp(id) { try { await api('/api/focar', { id }); dizer('Aberta no RDP.'); } catch (e) { alerta(e.message); } }
/** Botão da barra que abre um menu embaixo dele; clicar de novo fecha. */
function botaoMenu(c, classe, titulo, grupos, ...filhos) {
  const b = el('button', { type: 'button', className: classe, title: titulo, 'aria-haspopup': 'menu', 'aria-expanded': 'false' }, ...filhos);
  b.onclick = () => { if (menuAberto?.de === b) return fecharMenu(true); const r = b.getBoundingClientRect(); abrirMenu(c.id, r.right - 292, r.bottom + 6, b, grupos); };
  return b;
}
function abrirMenu(id, x, y, de, grupos = () => acoesDoMenu(acharCartao(id))) {
  const c = acharCartao(id); fecharMenu(); if (!c) return;
  const item = ([ic, nome, faz, nao]) => {
    const b = el('button', { type: 'button', role: 'menuitem', tabIndex: -1, className: ic === 'sair' ? 'm-sair' : '' }, icone(ic), el('span', {}, nome, nao && el('small', {}, nao)));
    if (nao) b.setAttribute('aria-disabled', 'true');
    b.onclick = () => { if (nao) return; if (faz) { fecharMenu(true); faz(); } else abrirDocumentos(id, b); };
    if (!faz) b.setAttribute('aria-expanded', 'false');
    return b;
  };
  const n = el('div', { id: 'menu-cartao', role: 'menu', 'aria-label': `Ações do terminal ${c.numero}` },
    el('div', { className: 'm-topo' }, el('span', { className: 'c-est' }, numero(c), selo(c.estado)), el('b', {}, c.nome)),
    ...grupos().map(([titulo, ...g]) => el('div', { role: 'group', 'aria-label': titulo }, titulo && el('p', { className: 'm-titulo', 'aria-hidden': 'true' }, titulo), ...g.map(item))));
  n.oncontextmenu = (e) => e.preventDefault();
  if (de?.hasAttribute?.('aria-haspopup')) de.setAttribute('aria-expanded', 'true');
  document.body.append(n); menuAberto = { n, id, x, y, de }; encaixarMenu(); n.querySelector('[role=menuitem]').focus({ preventScroll: true });
}
/** Dentro da tela, perto de onde se clicou. */
function encaixarMenu() {
  const { n, x, y } = menuAberto, r = n.getBoundingClientRect();
  n.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + 'px'; n.style.top = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + 'px';
}
async function abrirDocumentos(id, b) {
  const lista = b.nextElementSibling?.className === 'm-docs' ? b.nextElementSibling : null;
  if (lista) { lista.remove(); b.setAttribute('aria-expanded', 'false'); return; }
  const caixa = el('div', { className: 'm-docs' }, el('small', {}, 'Lendo…')); b.after(caixa); b.setAttribute('aria-expanded', 'true');
  let r, erro; try { r = await api('/api/documentos', { id }); } catch (e) { erro = e.message; }
  if (!caixa.isConnected) return;
  caixa.replaceChildren(el('small', {}, erro || (r.documentos.length ? r.projeto : 'Nenhum neste projeto')), ...(r?.documentos || []).map((d) => {
    const x = el('button', { type: 'button', role: 'menuitem', tabIndex: -1 }, d.nome); x.onclick = () => { fecharMenu(true); abrirCaminho(d.em); }; return x;
  }));
  encaixarMenu();
}
// o botão que abriu fecha sozinho, no clique dele: fechar aqui faria o clique abrir de novo
addEventListener('pointerdown', (e) => { if (menuAberto && !menuAberto.n.contains(e.target) && !(menuAberto.de?.hasAttribute?.('aria-haspopup') && menuAberto.de.contains(e.target))) fecharMenu(); }, true);
// só quando a pessoa rola: a página também se ajeita sozinha quando um cartão muda de grupo
for (const t of ['wheel', 'touchmove']) addEventListener(t, (e) => { if (menuAberto && !menuAberto.n.contains(e.target)) fecharMenu(); }, { capture: true, passive: true });
addEventListener('resize', () => fecharMenu()); addEventListener('blur', () => fecharMenu());
addEventListener('keydown', (e) => {
  if (!menuAberto) return;
  const l = [...menuAberto.n.querySelectorAll('[role=menuitem]')], i = l.indexOf(document.activeElement);
  const para = { ArrowDown: (i + 1) % l.length, ArrowUp: (i - 1 + l.length) % l.length, Home: 0, End: l.length - 1 }[e.key];
  if (para !== undefined) l[para].focus(); else if (e.key === 'Tab') return fecharMenu(true);          // volta ao botão, e o Tab segue dali para o vizinho
  else if (e.key === 'Escape') fecharMenu(true); else return;
  e.preventDefault(); e.stopPropagation();
}, true);

function dizer(t) { aviso(t); setTimeout(() => { if ($('aviso').textContent === t) aviso(dados.avisoRdp); }, 4000); }
const rascunhos = new Map();                                 // fechou sem enviar: o texto volta ao abrir de novo
function pedirInstrucao(id) {
  const c = acharCartao(id); if (!c) return;
  $('instruir').dataset.id = id; $('instruir').dataset.sid = c.sid; delete $('instruir').dataset.chave; $('instruir-para').textContent = `${c.numero} · ${c.nome}`; $('instruir-erro').textContent = '';
  $('instruir-dica').textContent = c.estado === 'trabalhando' ? 'Ele está trabalhando: a instrução entra na fila e ele lê assim que puder.' : c.pergunta ? `Ele perguntou: ${c.pergunta}` : 'Vai direto para a conversa, como se você digitasse lá.';
  $('instruir-texto').value = rascunhos.get(id) || ''; $('instruir-enviar').disabled = false; $('instruir').showModal(); $('instruir-texto').focus();
}
$('instruir-texto').oninput = () => rascunhos.set($('instruir').dataset.id, $('instruir-texto').value);
$('instruir-texto').onkeydown = (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); $('form-instruir').requestSubmit(); } };
$('form-instruir').onsubmit = async (e) => {
  e.preventDefault(); const { id, sid, chave } = $('instruir').dataset, texto = $('instruir-texto').value, b = $('instruir-enviar'), aqui = () => $('instruir').open && $('instruir').dataset.id === id;
  if (b.disabled) return;
  b.disabled = true; $('instruir-erro').textContent = '';
  try { await api('/api/instruir', { id, sid, texto, chave }); if (rascunhos.get(id) === texto) rascunhos.delete(id); if (aqui() && $('instruir-texto').value === texto) $('instruir').close(); dizer('Instrução enviada.'); } catch (x) { if (aqui()) $('instruir-erro').textContent = x.message; else alerta(x.message); }
  if (aqui() || !$('instruir').open) b.disabled = false;
};
async function salvarContexto(id) {
  const sid = acharCartao(id)?.sid; dizer('Pedindo para salvar o contexto…');
  try { await api('/api/instruir', { id, sid, contexto: true }); dizer('Pedido enviado: o Claude está salvando o contexto.'); } catch (e) { aviso(dados.avisoRdp); alerta(e.message); }
}

const ehChat = (c) => /^chat-[a-z0-9]{5}$/.test(c.tmux || '');
function acoesCartao(c) {
  const bt = (rotulo, title, classe = '') => el('span', { className: 'c-depois' + classe, title }, rotulo);
  const l = fora.has(c.id) ? [bt('Trazer de volta', 'Este terminal está em outra janela. Fecha a janela e ele volta para cá.', ' c-volta')] : [
    DEPOIS[c.estado] && bt(...DEPOIS[c.estado]),
    c.estado === 'pronto' && bt('OK', 'Já vi: vai para Pode fechar', ' c-ok'),
    c.fechaEm && bt('Manter aberto', 'Não fecha sozinho. Vale até a conversa voltar a trabalhar', ' c-manter'),
    c.estado === 'fechar' && bt('Encerrar', 'Fecha o Claude e o terminal', ' c-encerrar'),
    c.tipo === 'rdp' && c.estado === 'livre' && bt('Fechar abas vazias', 'Fecha todas as abas do RDP que não têm nada rodando', ' c-vazias'),
    bt('⧉ Separar', 'Abre este terminal numa janela só dele, para levar a outro monitor', ' c-janela b-janela')].filter(Boolean);
  if (podePriorizar(c)) l.push(el('span', { className: 'c-depois c-prio' + (c.prioridade ? ' ligada' : ''), title: c.prioridade ? 'Tirar da Prioridade: volta ao grupo do estado dele' : 'Pôr em Prioridade: fica no grupo do topo até você tirar' }, c.prioridade ? '★' : '☆', el('span', {}, ' Prioridade')));
  if (podeOuvir(c) && c.estado !== 'trabalhando') l.push(...Object.entries(PARTES).map(([p, nome]) => { const b = el('span', { className: 'c-depois c-ouvir', title: `Ouvir ${nome}: ${DICAS[p]}` }, icone('som'), nome[0].toUpperCase() + nome.slice(1)); b.dataset.parte = p; return b; }));
  if (podeFalar(c)) l.push(el('span', { className: 'c-depois c-ouvir c-falar', title: 'Falar em vez de digitar: você confere o texto antes de enviar' }, icone('mic'), 'Falar'));
  l.push(bt('⋯', 'Mais ações (ou clique com o botão direito no cartão)', ' c-mais'));
  return el('span', { className: 'c-sep' }, ...l);
}
function desenhar() {
  botaoCaidas(); botaoFechados(); desenharApps(); $('versao').textContent = dados.versao ? `v${dados.versao}` : '';
  const conta = (e) => dados.cartoes.filter((c) => noGrupo(c, e)).length;
  if (['prioridade', 'separado'].includes(filtro) && !conta(filtro)) filtro = null;   // saiu o último: o filtro deixaria a grade vazia
  const esperando = dados.cartoes.filter((c) => c.estado === 'esperando').length;   // no título da aba contam todos: também os de Prioridade
  document.title = (dados.cartoes.some((c) => c.semSinal) ? '⚠ ' : '') + (esperando ? `(${esperando}) ` : '') + 'Mosaico';
  if ($('filtros').marca !== (filtro + ESTADOS.map(([e]) => conta(e)))) {
    $('filtros').marca = filtro + ESTADOS.map(([e]) => conta(e));
    $('filtros').replaceChildren(...ESTADOS.filter(([e]) => conta(e) || filtro === e).map(([e, nome]) => {
      const b = el('button', { type: 'button', className: '' }, el('span', { className: 'est e-' + e }, icone(e)), nome, el('b', {}, String(conta(e))));
      b.setAttribute('aria-pressed', filtro === e); b.onclick = () => { filtro = filtro === e ? null : e; desenhar(); };
      return b;
    }));
  }
  const cota = (q) => el('span', { title: q.em ? `Lido ${ha(q.em * 1000)}` : null }, el('b', {}, [q.servico, q.conta].filter(Boolean).join(' ')), ' ',
    q.semCredito ? 'sem créditos' : q.semUso ? 'sem uso nos últimos 7 dias' : [q.h5 != null && `5 h: ${Math.round(q.h5)}%${q.h5Zera ? ` (zera ${q.h5Zera})` : ''}`, q.semana != null && `semana: ${Math.round(q.semana)}%${q.semanaZera ? ` (zera ${q.semanaZera})` : ''}`].filter(Boolean).join(' · ') || 'sem dados de cota');
  $('lista-cotas').replaceChildren(...['Claude', 'Codex'].map((s) => dados.cotas.filter((q) => q.servico === s)).filter((l) => l.length).map((l) => el('div', {}, ...l.map(cota))));   // uma linha para cada serviço
  $('abrir-fundo').textContent = ['Robôs e vigias', dados.semTela && `${dados.semTela} ${dados.semTela > 1 ? 'robôs' : 'robô'}`, dados.vigias && `${dados.vigias.rodando + dados.vigias.esperando} vigias`].filter(Boolean).join(' · ');
  const q = $('busca').value.trim().toLocaleLowerCase();
  const n = Number(q.match(/^#?(\d+)$/)?.[1]), porNumero = dados.cartoes.some((c) => c.numero === n);   // número que existe vence texto e filtro
  const lista = emOrdem().filter((c) => (porNumero ? c.numero === n : (!filtro || noGrupo(c, filtro)) && (!q || `${c.nome} ${projetoDe(c)}`.toLocaleLowerCase().includes(q))));
  const foco = document.activeElement, bots = secaoBots(q);
  const prio = lista.filter((c) => c.prioridade), chats = lista.filter((c) => !c.prioridade && ehChat(c)), resto = lista.filter((c) => !c.prioridade && !ehChat(c));   // prioridade e chats ficam à parte, no topo, em qualquer ordem
  // com filtro ou busca, cada terminal aparece uma vez só
  const mostrar = (e) => (filtro === 'separado' && !porNumero ? e === 'separado' : e !== 'separado' || (!filtro && !q));
  const secoes = [['Prioridade', prio], ['Chats', chats], ...(ordenar === 'estado' ? ESTADOS.filter(([e]) => mostrar(e)).map(([e, nome]) => [nome, (e === 'separado' && !filtro ? lista : resto).filter((c) => noGrupo(c, e))]) : [[prio.length || chats.length || bots.ids.length ? 'Terminais' : '', resto]])].filter(([, l]) => l.length);
  const ordem = JSON.stringify([bots.ids, secoes.map(([n, l]) => [n, l.map((c) => c.id)])]);
  const prontos = secoes.map(([nome, l]) => [nome, l.map((c) => cartao(c, nome === NOMES.separado && filtro !== 'separado'))]);
  if ($('grade').ordem !== ordem && !pega?.movendo) {          // no meio do arrasto a grade não se mexe sozinha
    $('grade').ordem = ordem; const altura = scrollY;          // quem muda de grupo ou fecha não leva a página junto
    $('grade').replaceChildren(...(bots.nos.length ? [el('section', {}, el('h2', {}, 'Bots', el('span', {}, String(bots.nos.length))), el('div', { className: 'cartoes' }, ...bots.nos))] : []), ...(prontos.length ? prontos.map(([nome, l]) => el('section', {}, nome ? el('h2', {}, nome, el('span', {}, String(l.length))) : el('div', { className: 'respiro' }), el('div', { className: 'cartoes' }, ...l)))
      : [el('p', { className: 'vazio' }, dados.cartoes.length ? 'Nenhum terminal com esse filtro.' : 'Nenhum terminal aberto. Use Novo terminal para começar.')]));
    if (foco?.classList?.contains('cartao') && foco.isConnected) foco.focus({ preventScroll: true });
    if (scrollY !== altura) scrollTo({ top: altura, behavior: 'instant' });
  }
  const vivos = new Set(dados.cartoes.map((c) => c.id));
  for (const id of nos.keys()) if (!vivos.has(id.replace(COPIA, ''))) nos.delete(id);
  if (aberto) atualizarFoco();
}
$('busca').oninput = desenhar;
$('busca').onkeydown = (e) => { if (e.key === 'Enter' && $('busca').value.trim()) document.querySelector('#grade .cartao')?.click(); };   // Enter abre o primeiro achado
function tamanho(t) {
  document.body.classList.remove('t-p', 't-m', 't-g', 't-l'); document.body.classList.add('t-' + t); try { localStorage.mosaicoTam = t; } catch { /* sem armazenamento */ }
  for (const b of document.querySelectorAll('[data-tam]')) b.setAttribute('aria-pressed', b.dataset.tam === t);
}
for (const b of document.querySelectorAll('[data-tam]')) b.onclick = () => tamanho(b.dataset.tam === 'l' && document.body.classList.contains('t-l') ? 'm' : b.dataset.tam);   // Lista liga e desliga
let salvo = 'm'; try { salvo = localStorage.mosaicoTam || 'm'; } catch { /* sem armazenamento */ }
tamanho(salvo);

// ── marcas e lives (dados do x3) ────────────────────────────────────────────
let visao = 'terminais', canaisDados = null;
// x3 e x4 rodam na VPS6 (01/01/2027). Neste computador, as portas 8090 e 8240 são a ponte até lá; de outro aparelho, vai pelo ccc, com o login dele.
$('link-x3').href = ['localhost', '127.0.0.1'].includes(location.hostname) ? 'http://localhost:8090' : 'https://ccc.inema.pro/x3/';
$('link-x4').href = ['localhost', '127.0.0.1'].includes(location.hostname) ? 'http://localhost:8240' : 'https://ccc.inema.pro/x4/';
function tabela(titulos, linhas) {
  return el('div', { className: 'quadro' }, el('table', {}, el('thead', {}, el('tr', {}, ...titulos.map((t) => el('th', {}, t)))), el('tbody', {}, ...linhas.map((l) => el('tr', {}, ...l.map((x) => el('td', {}, x)))))));
}
function desenharCanais() {
  const d = canaisDados, alvo = $('canais');
  if (!d) return alvo.replaceChildren(el('p', { className: 'vazio' }, 'Lendo o x3…'));
  if (d.erro) return alvo.replaceChildren(el('p', { className: 'vazio' }, d.erro));
  const ou = (x) => x || '–', espera = (fila, dia) => (fila && dia ? `${Math.ceil(fila / dia)} ${Math.ceil(fila / dia) > 1 ? 'dias' : 'dia'}` : '–');
  const nomeDe = (c) => (c.url ? el('a', { href: c.url, target: '_blank', rel: 'noopener' }, c.titulo) : c.titulo);
  const atencao = (c) => [!c.ativo && 'desligado', c.yt.pausa && `YouTube: ${c.yt.pausa}`, c.rs.pausa && `redes: ${c.rs.pausa}`].filter(Boolean).join(' · ');
  const t = {
    marcas: () => tabela(['#', 'Marca', 'Lives', 'TikTok', 'Instagram', 'Facebook', 'Fila das redes', 'Por dia', 'Espera', 'Pausados', 'Atenção'],
      d.marcas.map((m, i) => [String(i + 1), el('b', {}, m.marca), m.lives.join(' + '), ou(m.tiktok), ou(m.instagram), ou(m.facebook), String(m.fila), String(m.porDia), espera(m.fila, m.porDia), String(m.pausados), m.pausa])),
    lives: () => tabela(['Live', 'Nome no YouTube', 'Marca', 'TikTok', 'Instagram', 'Facebook', 'Atenção'],
      d.lives.filter((c) => c.marca).map((c) => [el('b', {}, c.nome), nomeDe(c), c.marca, ou(c.tiktok), ou(c.instagram), ou(c.facebook), atencao(c)])),
    filas: () => tabela(['Canal', 'Shorts/dia', 'Vídeos/dia', 'Total YouTube', 'Redes/dia', 'Marca', 'Fila YouTube', 'Fila das redes', 'Atenção'],
      d.lives.map((c) => [el('b', {}, c.nome), String(c.shorts), String(c.videos), String(c.shorts + c.videos), String(c.redes), ou(c.marca), String(c.yt.fila), c.redes ? `${c.rs.fila} (${espera(c.rs.fila, c.redes)})` : String(c.rs.fila), atencao(c)])),
  };
  alvo.replaceChildren(t[visao]());
}
async function lerCanais() {
  try { canaisDados = await api('/api/canais'); } catch (e) { canaisDados = { erro: e.message }; }
  if (visao !== 'terminais') desenharCanais();
}
for (const b of document.querySelectorAll('[data-visao]')) b.onclick = () => {
  visao = b.dataset.visao;
  for (const x of document.querySelectorAll('[data-visao]')) x.setAttribute('aria-pressed', x === b);
  document.body.classList.toggle('ver-canais', visao !== 'terminais'); $('canais').hidden = visao === 'terminais';
  if (visao !== 'terminais') { desenharCanais(); lerCanais(); }
};
setInterval(() => { if (visao !== 'terminais' && !document.hidden) lerCanais(); }, 60_000);

// ── tela cheia ──────────────────────────────────────────────────────────────
const acharCartao = (id) => dados.cartoes.find((c) => c.id === id) || dados.apps?.find((a) => a.id === id);
function abrir(id) {
  if (aberto === id || (SOLTO && id !== SOLTO)) return;
  if (fora.has(id)) return abrirJanela(id);
  fecharMenu(); fecharPalco(); aberto = id; $('cheio').hidden = false;       // o menu era do terminal anterior lugarDaFala();
  if (location.hash !== '#' + encodeURIComponent(id)) history[location.hash ? 'replaceState' : 'pushState'](null, '', '#' + encodeURIComponent(id));
  atualizarFoco();
}
function fecharPalco() { palco?.fechar(); palco = null; $('palco').replaceChildren(); $('teclas').hidden = true; }
function fecharFoco() {
  if (SOLTO) return sairSolto();
  if (!aberto) return;
  const id = aberto; aberto = null; fecharMenu(); fecharPalco(); $('cheio').hidden = true; lugarDaFala();
  if (location.hash) history.replaceState(null, '', location.pathname);
  (nos.get(id) || nosApps.get(id))?.focus({ preventScroll: true }); fotografar();
}
$('voltar').onclick = fecharFoco;
// dentro do terminal o botão direito é o do navegador, para colar; na barra de cima ele abre o mesmo menu do cartão
$('foco-topo').oncontextmenu = (e) => { const c = acharCartao(aberto); if (!c || c.app) return; e.preventDefault(); abrirMenu(c.id, e.clientX, e.clientY, document.activeElement); };
window.onpopstate = () => { const id = decodeURIComponent(location.hash.slice(1)); if (id && acharCartao(id)) abrir(id); else fecharFoco(); };

function vizinho(passo) { const l = emOrdem(), i = l.findIndex((c) => c.id === aberto); if (l.length) abrir(l[(i + passo + l.length) % l.length].id); }
document.addEventListener('keydown', (e) => {
  if (!aberto || document.querySelector('dialog[open]')) return;
  if (e.altKey && (e.key === 'PageDown' || e.key === 'PageUp')) { e.preventDefault(); e.stopPropagation(); vizinho(e.key === 'PageDown' ? 1 : -1); }
  else if (e.key === 'Escape' && palco?.tipo === 'espelho') fecharFoco();
}, true);

function atualizarFoco() {
  const c = acharCartao(aberto);
  const lista = emOrdem(), marca = JSON.stringify([aberto, lista.map((x) => [x.id, x.numero, x.estado, x.nome, x.ativo, x.projeto, corDe(x)]), dados.apps]);
  if ($('trilho').marca !== marca) {
    const rolagem = $('trilho').scrollTop, trocou = $('trilho').de !== aberto; $('trilho').marca = marca; $('trilho').de = aberto;
    $('trilho').replaceChildren(...(dados.apps || []).map((a) => {
      const b = el('button', { type: 'button', className: 'mini', title: a.app }, el('span', {}, icone('app')), el('span', {}, a.nome), el('small', {}, 'App'));
      if (a.id === aberto) b.setAttribute('aria-current', 'true');
      b.onclick = () => abrir(a.id);
      return b;
    }), ...lista.map((x) => {
      const b = el('button', { type: 'button', className: 'mini' + (corDe(x) ? ` pintado cor-${corDe(x)}` : ''), title: NOMES[x.estado] }, el('span', { className: 'e-' + x.estado, 'aria-label': NOMES[x.estado], role: 'img' }, icone(x.estado)), el('span', {}, `${x.numero} · ${x.nome}`), el('small', {}, x.ativo || x.projeto || ''));
      if (x.id === aberto) b.setAttribute('aria-current', 'true');
      b.onclick = () => abrir(x.id);
      return b;
    }));
    $('trilho').scrollTop = rolagem;
    if (trocou) $('trilho').querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });   // só ao abrir outro
  }
  $('foco-ajuda').hidden = !!c && !c.app; $('foco-topo').classList.toggle('com-app', !!c?.app);      // no terminal, a Ajuda está em Mais
  if (!c) { if (menuAberto?.id === aberto) fecharMenu(); if (!palco) espelho(null); $('foco-acoes').replaceChildren(); $('foco-estado').replaceChildren('Fechado'); $('foco-pergunta').hidden = true; return; }
  if (c.app) return focoApp(c);
  if (SOLTO) document.title = `${c.numero} · ${c.nome}`;
  $('foco-estado').replaceChildren(selo(c.estado));
  $('foco-nome').textContent = `${c.numero} · ${c.nome}`; $('foco-sub').textContent = projetoDe(c);
  const i = c.info;
  $('foco-info').replaceChildren(...[c.semSinal && el('span', { className: 'c-mudo' }, `sem sinal há ${c.semSinal} min`), ctx(c), modelo(c), c.conta, c.git, i?.custo ? `US$ ${i.custo.toFixed(2)}` : null, i && (i.mais || i.menos) ? `+${i.mais || 0} −${i.menos || 0}` : null, ha(c.desde)].filter(Boolean).map((x) => (typeof x === 'string' ? el('span', {}, x) : x)));
  // no terminal completo a pergunta já está na tela; no espelho ela ajuda, sobretudo no celular
  $('foco-pergunta').hidden = !(c.pergunta && c.tipo === 'rdp');
  if (c.pergunta) $('foco-pergunta').replaceChildren(el('b', {}, 'Pergunta:'), c.pergunta);
  const chave = c.id + c.tipo + c.estado + !!(c.info || c.conta) + podeOuvir(c) + podeFalar(c);
  if ($('foco-acoes').chave !== chave || !$('foco-acoes').children.length) { $('foco-acoes').chave = chave; $('foco-acoes').replaceChildren(...acoes(c)); }
  if (!palco) { if (c.tipo === 'tmux') completo(c); else espelho(c); }
  palco.atualizar?.(c);
}
/** Na barra só fica o que se usa a toda hora; o resto está em Mais. */
function acoes(c) {
  const l = [];
  if (c.estado === 'pronto') { const ok = el('button', { type: 'button', className: 'acao', title: 'Já vi: vai para Pode fechar' }, 'OK'); ok.onclick = () => darOk(c.id); l.push(ok); }
  if (c.tipo === 'tmux' && ehChat(c)) l.push(botaoSalvarChat(c));
  if (podeTrazer(c)) l.push(botaoTrazer(c));
  l.push(...botaoFalar(c));
  if (podeOuvir(c)) l.push(botaoMenu(c, 'b-ouvir so-largo', 'Ouvir a última resposta', () => [[null, ...menuOuvir(acharCartao(c.id) || c)]], icone('som'), 'Ouvir ▾'));
  l.push(botaoMenu(c, 'b-mais', 'Todas as ações deste terminal', undefined, '⋯ Mais'));
  return l;
}
function pedirEncerrar(c) {
  if (!c) return;
  const texto = c.tipo === 'tmux' ? `“${c.nome}” e tudo o que estiver rodando nele param. A conversa do Claude fica em Fechados, e dali você reabre.`
    : `O Claude e o terminal de “${c.nome}” fecham, e a aba do RDP some. A conversa fica em Fechados, e dali você reabre. Se você deixou um texto digitado e não enviado naquela aba, ele se perde.`;
  confirmar('Encerrar este terminal?', texto, 'Encerrar', async () => { await api('/api/encerrar', { id: c.id }); if (aberto === c.id) fecharFoco(); });
}
function pedirVazias() {
  confirmar('Fechar todas as abas vazias?', 'Fecham as abas do RDP que não têm Claude nem comando rodando. O que ficou escrito na tela delas se perde.', 'Fechar', async () => { await api('/api/abas-vazias', {}); fecharFoco(); });
}
const podeTrazer = (c) => c.tipo !== 'tmux' && c.estado !== 'livre' && !!(c.info || c.conta), paradoNoRdp = (c) => ['parado', 'pronto', 'fechar', 'esperando', 'depois'].includes(c.estado);
const pedirTrazer = (c) => confirmar('Trazer esta conversa para o Mosaico?', 'O Claude fecha na aba do RDP e a mesma conversa continua aqui, com teclado, celular e sem depender do RDP. Se você deixou um texto digitado e não enviado naquela aba, ele se perde.', 'Trazer', async () => { const r = await api('/api/trazer', { id: c.id }); await esperarCartao(r.id); });
function botaoTrazer(c) {
  const b = el('button', { type: 'button', className: 'acao so-largo', disabled: !paradoNoRdp(c), title: paradoNoRdp(c) ? '' : 'Espere a conversa parar' }, 'Trazer para cá'); b.onclick = () => pedirTrazer(c);
  return b;
}
/** Limpar e Salvar: o pedido é digitado no próprio terminal do chat, só com a conversa parada. */
const limparChat = (c) => confirmar('Limpar o chat?', 'A conversa na tela recomeça do zero. O que você não salvou sai do contexto.', 'Limpar', async () => { digitarNoChat(c.id, '/clear'); });
function botaoSalvarChat(c) {
  const parado = c.estado !== 'trabalhando', titulo = parado ? '' : 'Espere a resposta terminar';
  const salvar = el('button', { type: 'button', className: 'acao', disabled: !parado, title: titulo }, 'Salvar');
  salvar.onclick = async () => {
    try {
      destinosChat = (await api('/api/chat')).destinos;
      $('salvar-onde').replaceChildren(...destinosChat.map((d) => el('option', { value: d.id }, d.nome)));
      const antes = localStorage.getItem('chat-destino'); if (destinosChat.some((d) => d.id === antes)) $('salvar-onde').value = antes;
      $('salvar-nota').value = ''; $('salvar').dataset.id = c.id; $('salvar').showModal();
    } catch (e) { alerta(e.message); }
  };
  return salvar;
}
let destinosChat = [];
function digitarNoChat(id, texto) {
  if (aberto !== id || !palco?.digitar) return alerta('Abra o chat para fazer isso.');
  palco.digitar(texto);
}
$('form-salvar').onsubmit = (e) => {
  e.preventDefault();
  const d = destinosChat.find((x) => x.id === $('salvar-onde').value); if (!d) return;
  localStorage.setItem('chat-destino', d.id);
  const nota = $('salvar-nota').value.trim().replace(/\s+/g, ' ');
  $('salvar').close();
  digitarNoChat($('salvar').dataset.id, d.instrucao + (nota ? ` O que guardar: ${nota}` : ''));
};
$('abrir-chat').onclick = async () => {
  $('erro-chat').textContent = ''; $('chat-abrir').disabled = true; $('chat').showModal();
  try {
    const { modelos } = await api('/api/chat');
    $('chat-modelo').replaceChildren(...modelos.map((m, i) => el('option', { value: String(i) }, m.nome)));
    const antes = modelos.findIndex((m) => m.nome === localStorage.getItem('chat-modelo')); if (antes >= 0) $('chat-modelo').value = String(antes);
    $('chat-abrir').disabled = false;
  } catch (e) { $('erro-chat').textContent = e.message; }
};
$('form-chat').onsubmit = async (e) => {
  e.preventDefault(); $('chat-abrir').disabled = true; $('erro-chat').textContent = '';
  localStorage.setItem('chat-modelo', $('chat-modelo').selectedOptions[0].textContent);
  try { const r = await api('/api/chat', { escolha: Number($('chat-modelo').value) }); $('chat').close(); await esperarCartao(r.id); } catch (x) { $('erro-chat').textContent = x.message; }
  $('chat-abrir').disabled = false;
};
async function esperarCartao(id) {
  for (let i = 0; i < 40 && !acharCartao(id); i++) await new Promise((r) => setTimeout(r, 200));
  abrir(id);
}

/** Aba do RDP: a tela dela ao vivo, só leitura. */
function espelho(c) {
  const pre = el('pre', { className: 'm-tela', tabIndex: 0 });
  $('palco').append(pre);
  let ultima = null, colunas = 80;
  const ajustar = () => { pre.style.fontSize = innerWidth <= 760 ? '12px' : Math.max(9, Math.min(16, (pre.clientWidth - 30) / (colunas * 0.6))) + 'px'; };
  const obs = new ResizeObserver(ajustar); obs.observe($('palco'));
  palco = { tipo: 'espelho', fechar: () => obs.disconnect(), atualizar(x) {
    if (x.tela === ultima) return;
    ultima = x.tela;
    const noFim = pre.scrollHeight - pre.scrollTop - pre.clientHeight < 60, linhas = x.tela.split('\n');
    colunas = Math.max(80, ...linhas.map((l) => l.length));
    pre.replaceChildren(...pintar(linhas)); ajustar();
    if (noFim) pre.scrollTop = pre.scrollHeight;
  } };
  if (!c) pre.textContent = 'Este terminal fechou.';
}

/** Terminal do tmux: completo, com teclado. */
function completo(c) {
  const caixa = el('div', { className: 'term' }); $('palco').append(caixa);
  const toque = matchMedia('(pointer: coarse)').matches;
  const term = new Terminal({ fontFamily: "'JetBrains Mono', 'DejaVu Sans Mono', monospace", fontSize: toque ? 12 : 14, cursorBlink: true, scrollback: 0, allowProposedApi: false,
    theme: { background: '#08080b', foreground: '#e9e9ee', cursor: '#facc15', selectionBackground: '#4a4320' } });
  const fit = new FitAddon.FitAddon(); term.loadAddon(fit); term.open(caixa); ligarLinks(term, c);
  let ws, fim = false, tentativa, falhas = 0;
  const manda = (o) => { if (ws?.readyState === 1) ws.send(JSON.stringify(o)); };
  const medir = () => { if (!caixa.clientWidth) return; fit.fit(); manda({ c: term.cols, l: term.rows }); };
  function conectar() {
    try { fit.fit(); } catch { /* ainda sem tamanho */ }
    ws = new WebSocket(wsUrl(`/ws/terminal?nome=${encodeURIComponent(c.tmux)}&c=${term.cols}&l=${term.rows}`));
    ws.onopen = () => { falhas = 0; term.reset(); medir(); };
    ws.onmessage = (m) => term.write(m.data);
    ws.onclose = (e) => {
      if (fim) return;
      if (e.code === 4004) { term.write('\r\n\x1b[33mEste terminal fechou.\x1b[0m\r\n'); return; }
      if (++falhas === 1) term.write('\r\n\x1b[33mCaiu a ligação. Religando…\x1b[0m\r\n');
      tentativa = setTimeout(conectar, Math.min(10000, 800 * falhas));
    };
  }
  // O botão direito fica só com o navegador: no tmux ele abria outro menu por baixo, e o endereço colado virava comando dele
  // (em "/home…", o "h" dividia a tela). O código do botão vem em \x1b[<n; com 2 nos dois últimos bits; a rodinha tem o 64.
  const botaoDireito = (d) => { const n = /^\x1b\[<(\d+);/.exec(d)?.[1]; return n !== undefined && (n & 3) === 2 && !(n & 64); };
  term.onData((d) => { if (!botaoDireito(d)) manda({ d }); });
  // PDF, imagem e zip colados ou arrastados: o navegador não sabe o endereço deles, então o Mosaico guarda uma cópia e escreve o dela
  const anexar = async (arquivos) => {
    try {
      for (const a of arquivos) {
        aviso(`Enviando ${a.name}…`);
        const r = await fetch(`/api/anexo?nome=${encodeURIComponent(a.name)}`, { method: 'POST', body: a });
        const j = await r.json().catch(() => ({}));
        if (r.status === 401) return mostrarEntrada();
        if (!r.ok) throw new Error(j.erro || 'Sem resposta do Mosaico.');
        if (fim) return;
        term.paste(j.caminho + ' ');
      }
      term.focus();
    } catch (e) { alerta(e.message); } finally { aviso(dados.avisoRdp); }
  };
  const temArquivo = (e) => [...e.dataTransfer.types].includes('Files');
  caixa.addEventListener('paste', (e) => {
    const l = [...e.clipboardData.files];
    // texto copiado de um documento pode vir junto com um retrato dele (image.png): aí vale o texto
    if (!l.length || (e.clipboardData.getData('text/plain').trim() && l.every((a) => a.name === 'image.png'))) return;
    e.preventDefault(); e.stopPropagation(); anexar(l);
  }, true);
  caixa.addEventListener('dragover', (e) => { if (temArquivo(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
  caixa.addEventListener('drop', (e) => { if (!temArquivo(e)) return; e.preventDefault(); anexar([...e.dataTransfer.files]); });
  term.attachCustomKeyEventHandler((e) => {
    if (e.type !== 'keydown') return true;
    if (e.altKey && (e.key === 'PageDown' || e.key === 'PageUp')) return false;
    if (e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'v') return false;               // o navegador cola
    if (e.ctrlKey && e.key.toLowerCase() === 'c' && (e.shiftKey || term.hasSelection()) && term.hasSelection()) { e.preventDefault(); copiar(term.getSelection()); term.clearSelection(); return false; }
    return true;
  });
  const obs = new ResizeObserver(() => { clearTimeout(obs.t); obs.t = setTimeout(medir, 80); }); obs.observe($('palco'));
  const TECLAS = [['Esc', '\x1b'], ['Enter', '\r'], ['↑', '\x1b[A'], ['↓', '\x1b[B'], ['Tab', '\t'], ['⇧Tab', '\x1b[Z'], ['Ctrl C', '\x03'], ['1', '1'], ['2', '2'], ['3', '3']];
  if (toque) { $('teclas').hidden = false; $('teclas').replaceChildren(...TECLAS.map(([n, d]) => { const b = el('button', { type: 'button' }, n); b.onpointerdown = (e) => e.preventDefault(); b.onclick = () => manda({ d }); return b; })); }
  let dedo = null;                                        // arrastar o dedo = roda do mouse para o tmux
  caixa.addEventListener('touchstart', (e) => { dedo = e.touches[0].clientY; }, { passive: true, capture: true });
  caixa.addEventListener('touchmove', (e) => {
    e.preventDefault(); e.stopPropagation();
    const y = e.touches[0].clientY, n = Math.trunc((y - dedo) / 16);
    if (n) { dedo += n * 16; manda({ d: (n > 0 ? '\x1b[<64;2;2M' : '\x1b[<65;2;2M').repeat(Math.min(10, Math.abs(n))) }); }
  }, { passive: false, capture: true });
  const digitar = (t) => { manda({ d: '\x15' + t }); setTimeout(() => manda({ d: '\r' }), 400); term.focus(); };
  palco = { tipo: 'completo', digitar, fechar() { fim = true; clearTimeout(tentativa); obs.disconnect(); ws?.close(); term.dispose(); } };
  document.fonts.load("14px 'JetBrains Mono'").catch(() => {}).finally(() => { if (!fim) { conectar(); if (!toque) term.focus(); } });
}
function copiar(t) {
  if (navigator.clipboard) return navigator.clipboard.writeText(t).catch(() => {});
  const a = el('textarea', { value: t }), antes = document.activeElement; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); antes?.focus();   // http na rede Tailscale
}

// ── apps: um navegador que roda na máquina, visto e usado daqui ──────────────
const nosApps = new Map();
function desenharApps() {
  const l = dados.apps || [], vivos = new Set(l.map((a) => a.id));
  for (const id of nosApps.keys()) if (!vivos.has(id)) nosApps.delete(id);
  for (const a of l) {
    let n = nosApps.get(a.id);
    if (!n) {
      const foto = el('img', { alt: '' }); foto.onerror = () => { foto.style.visibility = 'hidden'; }; foto.onload = () => { foto.style.visibility = ''; };
      n = el('div', { className: 'cartao app' }, el('button', { type: 'button', className: 'app-abrir' }, el('span', { className: 'app-nome' }), foto), el('button', { type: 'button', className: 'app-fechar' }, a.id === 'd:1' ? 'Parar' : 'Fechar'));
      n.foto = foto; n.focus = (o) => n.firstChild.focus(o);
      n.firstChild.onclick = () => abrir(a.id); n.lastChild.onclick = () => fecharApp(a.id);
      nosApps.set(a.id, n); fotografar(n, a.id);
    }
    n.querySelector('.app-nome').textContent = a.nome; n.lastChild.setAttribute('aria-label', `Fechar ${a.nome}`);
  }
  const marca = l.map((a) => a.id).join();
  $('apps').hidden = !l.length;
  if ($('apps').marca === marca) return;
  $('apps').marca = marca;
  $('apps').replaceChildren(el('h2', {}, 'Apps', el('span', {}, String(l.length))), el('div', { className: 'cartoes' }, ...l.map((a) => nosApps.get(a.id))));
}
/** Foto nova só com a grade à vista. */
function fotografar(n, id) {
  if (n) { n.foto.src = `/api/app-foto?id=${encodeURIComponent(id)}&t=${Date.now()}`; return; }
  if (document.hidden || aberto || $('painel').hidden) return;
  for (const [i, x] of nosApps) fotografar(x, i);
}
setInterval(() => fotografar(), 10_000);
function fecharApp(id) {
  const a = acharCartao(id); if (!a) return;
  const espelhado = id === 'd:1', nav = a.app === 'Navegador';
  confirmar(espelhado ? 'Parar de mostrar o desktop?' : 'Fechar este app?', espelhado ? 'O desktop continua como está, com tudo aberto. Só sai daqui.' : `“${a.nome}” fecha. ${nav ? 'Os logins continuam guardados; o' : 'O'} que não foi salvo se perde.`, espelhado ? 'Parar' : 'Fechar', async () => { await api('/api/app-encerrar', { id }); if (aberto === id) fecharFoco(); });
}
function focoApp(a) {
  $('foco-estado').replaceChildren(el('span', { className: 'est' }, icone('app'), 'App'));
  $('foco-nome').textContent = a.nome; $('foco-sub').textContent = a.id === 'd:1' ? 'O mesmo do RDP, ao vivo' : `${a.app} nesta máquina, sem som`;
  $('foco-info').replaceChildren(ha(a.desde)); $('foco-pergunta').hidden = true;
  if ($('foco-acoes').chave !== a.id || !$('foco-acoes').children.length) {
    const b = el('button', { type: 'button' }, a.id === 'd:1' ? 'Parar de mostrar' : 'Fechar app'); b.onclick = () => fecharApp(a.id);
    const copia = el('button', { type: 'button', title: 'Traz para o seu aparelho o último texto copiado dentro do app' }, 'Trazer texto copiado');
    copia.onclick = async () => { try { copia.textContent = await copiarDoApp(a.id) ? 'Copiado' : 'Nada copiado lá'; } catch (e) { alerta(e.message); } setTimeout(() => { copia.textContent = 'Trazer texto copiado'; }, 2500); };
    $('foco-acoes').chave = a.id; $('foco-acoes').replaceChildren(copia, b);
  }
  if (!palco) telaApp(a);
}
async function copiarDoApp(id) { const { texto } = await api('/api/app-copiado', { id }); if (texto) await copiar(texto); return !!texto; }
const simbolo = (letra) => { const n = letra.codePointAt(0); return n < 0x100 ? n : 0x1000000 + n; };   // código de tecla do X11
/** A tela do app, com mouse, teclado, toque, copiar e colar. */
function telaApp(a) {
  const caixa = el('div', { className: 'tela-app' }), recado = el('p', { className: 'recado', role: 'status' }, 'Abrindo…'); $('palco').append(caixa, recado);
  const toque = matchMedia('(pointer: coarse)').matches;
  let rfb = null, fim = false, tentativa, falhas = 0;
  const dizer = (t) => { recado.textContent = t; recado.hidden = !t; };
  const tecla = (s) => rfb?.sendKey(s);
  async function conectar() {
    let RFB; try { RFB = (await import('/v/novnc/core/rfb.js')).default; } catch { if (!fim) dizer('Não consegui carregar a tela do app. Recarregue a página.'); return; }
    if (fim) return;
    const ws = new WebSocket(wsUrl(`/ws/app?id=${encodeURIComponent(a.id)}`)); let motivo = 0;
    ws.addEventListener('close', (e) => { motivo = e.code; });
    const r = rfb = new RFB(caixa, ws, { shared: true });
    r.scaleViewport = true; r.background = '#08080b'; r.qualityLevel = 7; r.compressionLevel = 4;
    r.addEventListener('connect', () => { falhas = 0; dizer(''); if (!toque) r.focus({ preventScroll: true }); });
    r.addEventListener('disconnect', () => {
      if (fim || rfb !== r) return;
      rfb = null;
      if (motivo === 4004 && !acharCartao(a.id)) return dizer('Este app fechou.');
      falhas++; dizer('Caiu a ligação. Religando…'); tentativa = setTimeout(conectar, Math.min(10000, 800 * falhas));
    });
  }
  // Ctrl+V: o noVNC engoliria a tecla; aqui o navegador cola, o texto vai para a máquina e só então a tecla V segue
  const segura = (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'v') e.stopPropagation();
    else if (k === 'c' || k === 'x') setTimeout(() => copiarDoApp(a.id).catch(() => {}), 250);   // depois de o app copiar lá
  };
  caixa.addEventListener('keydown', segura, true);
  const colar = (e) => {
    if (!rfb || document.querySelector('dialog[open]') || e.target.closest?.('#teclas')) return;
    const texto = e.clipboardData.getData('text/plain'); e.preventDefault();
    const cola = () => { if (!rfb) return; rfb.sendKey(0xffe3, 'ControlLeft', true); rfb.sendKey(0x76, 'KeyV'); rfb.sendKey(0xffe3, 'ControlLeft', false); };
    if (texto) api('/api/app-colar', { id: a.id, texto }).then(cola, (x) => alerta(x.message)); else cola();
  };
  document.addEventListener('paste', colar);
  if (toque) {                                            // sem teclado físico: escreve aqui e manda
    const campo = el('input', { type: 'text', placeholder: 'Escrever no app', 'aria-label': 'Escrever no app', autocapitalize: 'none', autocomplete: 'off' });
    const mandar = () => { for (const l of campo.value) tecla(simbolo(l)); campo.value = ''; };
    campo.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); mandar(); tecla(0xff0d); } };
    const bot = (nome, faz) => { const b = el('button', { type: 'button' }, nome); b.onclick = faz; return b; };
    $('teclas').hidden = false;
    $('teclas').replaceChildren(campo, bot('Escrever', mandar), bot('Enter', () => tecla(0xff0d)), bot('Apagar', () => tecla(0xff08)), bot('Tab', () => tecla(0xff09)), bot('Esc', () => tecla(0xff1b)));
  }
  palco = { tipo: 'app', fechar() { fim = true; clearTimeout(tentativa); document.removeEventListener('paste', colar); rfb?.disconnect(); } };
  conectar();
}
// menu da esquerda na tela cheia: começa sempre escondido; o botão mostra até recarregar a página
const trilho = (ver) => { $('cheio').classList.toggle('sem-trilho', !ver); $('ver-trilho').setAttribute('aria-pressed', ver); };
trilho(false);
$('ver-trilho').onclick = () => trilho($('cheio').classList.contains('sem-trilho'));

// ── janelas ─────────────────────────────────────────────────────────────────
for (const b of document.querySelectorAll('[data-fechar]')) b.onclick = () => b.closest('dialog').close();
for (const b of document.querySelectorAll('[data-ajuda]')) b.onclick = () => { $('ajuda').showModal(); $('ajuda').querySelector('.ajuda-texto').scrollTop = 0; };
function confirmar(titulo, texto, sim, faz) {
  $('confirma-titulo').textContent = titulo; $('confirma-texto').textContent = texto; $('confirma-erro').textContent = '';
  const b = $('confirma-sim'); b.textContent = sim; b.disabled = false; b.hidden = false;
  b.onclick = async () => { b.disabled = true; b.textContent = 'Um momento…'; try { await faz(); $('confirma').close(); } catch (e) { $('confirma-erro').textContent = e.message; b.textContent = sim; b.disabled = false; } };
  $('confirma').showModal();
}
function alerta(t) { confirmar('Não deu certo', t, '', () => {}); $('confirma-sim').hidden = true; }

// ── recuperar depois de uma queda ───────────────────────────────────────────
let recuperando = false;
function botaoCaidas() {
  const n = dados.caidas?.length || 0;
  $('abrir-caidas').hidden = !n && !recuperando; $('abrir-caidas').textContent = `Recuperar o que caiu (${n})`;
}
const marcadas = () => [...$('lista-caidas').querySelectorAll('input:checked:not(:disabled)')];
function contarCaidas() {
  const todas = [...$('lista-caidas').querySelectorAll('input:not(:disabled)')], n = marcadas().length;
  $('recuperar').textContent = `Recuperar ${n}`; $('recuperar').disabled = recuperando || !n;
  $('esquecer').disabled = recuperando || !todas.length; $('marcar-todas').disabled = recuperando || !todas.length;
  $('marcar-todas').checked = !!n && n === todas.length; $('marcar-todas').indeterminate = !!n && n < todas.length;
}
$('abrir-caidas').onclick = () => {
  if (!recuperando) {
    $('caidas-estado').textContent = '';
    // quem estava trabalhando vem primeiro: é o que ficou pela metade
    $('lista-caidas').replaceChildren(...[...dados.caidas].sort((a, b) => b.trabalhando - a.trabalhando || a.nome.localeCompare(b.nome, 'pt-BR')).map((c) => {
      const i = el('input', { type: 'checkbox', checked: true, value: c.id }); i.onchange = contarCaidas;
      return el('label', { className: 'caida' }, i, el('span', {}, el('b', {}, c.nome), el('small', {}, [c.projeto, c.conta, c.trabalhando ? 'parou no meio do trabalho' : null].filter(Boolean).join(' · ')), el('small', { className: 'caida-fim' })));
    }));
    contarCaidas();
  }
  $('caidas').showModal();
};
$('marcar-todas').onchange = (e) => { for (const i of $('lista-caidas').querySelectorAll('input:not(:disabled)')) i.checked = e.target.checked; contarCaidas(); };
$('recuperar').onclick = async () => {
  const l = marcadas(); let certas = 0;
  recuperando = true; for (const i of $('lista-caidas').querySelectorAll('input')) i.disabled = true; contarCaidas();
  for (const [n, i] of l.entries()) {
    const fim = i.parentNode.querySelector('.caida-fim');
    $('caidas-estado').textContent = `Abrindo ${n + 1} de ${l.length}…`;
    try { await api('/api/recuperar', { id: i.value }); certas++; fim.textContent = 'Aberta'; i.dataset.fim = '1'; } catch (e) { fim.textContent = e.message; fim.classList.add('erro'); }
  }
  recuperando = false;
  const faltam = new Set((await api('/api/estado').then((d) => d.caidas, () => dados.caidas)).map((c) => c.id));
  for (const i of $('lista-caidas').querySelectorAll('input')) { i.disabled = !faltam.has(i.value); if (i.disabled) i.checked = false; }
  $('caidas-estado').textContent = certas === l.length ? `Pronto: ${certas} de volta na grade.` : `${certas} de ${l.length} voltaram. Veja o motivo nas outras.`;
  contarCaidas(); botaoCaidas();
};
$('esquecer').onclick = async () => {
  if ($('esquecer').dataset.certeza !== '1') { $('esquecer').dataset.certeza = '1'; $('esquecer').textContent = 'Esquecer mesmo?'; setTimeout(() => { $('esquecer').dataset.certeza = ''; $('esquecer').textContent = 'Esquecer a lista'; }, 4000); return; }
  try { await api('/api/esquecer', {}); $('caidas').close(); } catch (e) { $('caidas-estado').textContent = e.message; }
};

// ── fechados: o que fechou, por quem, e a volta ─────────────────────────────
const QUEM = { voce: 'Você', automatico: 'Automático', fora: 'Por fora', antes: 'Não se sabe' };
const FECHOU = { voce: 'fechado por você', automatico: 'fechado pelo automático', fora: 'fechado por fora', antes: 'não se sabe quem fechou' };
const DICA_QUEM = { voce: 'Você clicou em Encerrar', automatico: 'O Mosaico fechou no prazo', fora: 'Fechou sem passar pelo Mosaico: na aba, com /exit ou por queda do Claude', antes: 'Já estava fechada quando esta lista começou' };
let fechadosVer = null, fechadosErro = '', relogioFechados = null, filtroQuem = null, soPendentes = false;
const abertosFechados = new Set(), voltando = new Map();      // linhas abertas; conversa → o que aconteceu ao reabrir
function botaoFechados() { const n = dados.fechados || 0; $('abrir-fechados').replaceChildren('Fechados', ...(n ? [el('b', { title: 'Ainda não vistos' }, String(n))] : [])); }
const pendencia = (x) => (x.pergunta ? ['esperando', 'ficou pergunta'] : x.falhou ? ['erro', 'falhou'] : x.cortou ? ['erro', 'parou no meio'] : null);
const TIPOS = { video: ['▶', 'vídeo', 'vídeos'], imagem: ['▣', 'imagem', 'imagens'], pagina: ['↗', 'página', 'páginas'] };
const quando = (ms) => { const d = new Date(ms), hoje = new Date(); return d.toDateString() === hoje.toDateString() ? `hoje ${relogio(ms)}` : `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} ${relogio(ms)}`; };
const durou = (x) => { const m = x.inicio && Math.round((x.em - x.inicio) / 60000); return !m || m < 1 ? null : m < 60 ? `${m} min` : m < 2880 ? `${Math.floor(m / 60)} h` : `${Math.floor(m / 1440)} dias`; };
/** "contexto 182 mil (18%)"; nas antigas só há o tamanho. */
function contextoDe(x) {
  const n = x.ctxTokens, tamanho = !n ? '' : n >= 999_500 ? `${(n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi` : n >= 1000 ? `${Math.round(n / 1000)} mil` : String(n);
  const parte = x.ctx == null ? '' : `${Math.round(x.ctx)}%`;
  return tamanho || parte ? `contexto ${tamanho && parte ? `${tamanho} (${parte})` : tamanho || parte}` : null;
}
function etiquetasDe(x) {
  const t = (texto, title, classe = '') => el('span', { className: 'chip' + classe, title }, texto), n = (tipo) => x.links.filter((l) => l.tipo === tipo).length;
  return [t(FECHOU[x.quem], DICA_QUEM[x.quem], ` q-${x.quem}`), contextoDe(x) && t(contextoDe(x), 'Tamanho da conversa ao fechar, em tokens. Quanto maior, mais cota ela gasta ao continuar'), ...(x.etiquetas || []).map((e) => t(e, `Achado no histórico: ${e}`)),
    ...Object.entries(TIPOS).filter(([k]) => n(k)).map(([k, [s, um, varios]]) => t(`${s} ${n(k)} ${n(k) > 1 ? varios : um}`, 'Citados na conversa. Clique na linha para abrir')),
    ...x.portas.filter((p) => p.noAr).map((p) => t(`● ${p.porta}`, 'Porta citada na conversa e no ar agora', ' no-ar')),
    x.vigias && t(`vigias ${x.vigias.ativos} de ${x.vigias.total}`, 'Ativos agora, dos que esta conversa criou'), x.git && t(x.git, 'Como o projeto estava no git ao fechar')].filter(Boolean);
}
function detalhesFechado(x) {
  const abre = (l) => { const nome = l.local ? l.em : l.em.replace(/^https?:\/\/(www\.)?/, ''); if (!l.local) return el('a', { href: l.em, target: '_blank', rel: 'noopener noreferrer' }, nome); const b = el('button', { type: 'button', className: 'f-link' }, nome); b.onclick = () => abrirCaminho(l.em); return b; };
  const info = [x.nomeConta && `conta ${x.nomeConta}`, x.modelo, x.mensagens && `${x.mensagens} ${x.mensagens > 1 ? 'mensagens suas' : 'mensagem sua'}`, durou(x) && `durou ${durou(x)}`, x.numero && `era o terminal ${x.numero}`].filter(Boolean).join(' · ');
  return [x.pergunta && bloco('Pergunta que ficou', el('pre', {}, x.pergunta)), x.pediu && bloco('Seu último pedido', el('pre', {}, x.pediu)),
    x.links.length && bloco('Links citados', el('ul', {}, ...x.links.map((l) => el('li', {}, `${TIPOS[l.tipo][1]}: `, abre(l))))),
    x.portas.length && bloco('Portas citadas', el('ul', {}, ...x.portas.map((p) => el('li', {}, `${p.porta}: ${p.noAr ? 'no ar agora' : 'fora do ar'}`)))),
    x.vigias && bloco('Vigias que criou', el('ul', {}, ...x.vigias.nomes.map((n) => el('li', {}, n)))),
    bloco('Mais', el('p', { className: 'f-info' }, [info, `pasta ${x.pasta}`].filter(Boolean).join(' · ')))].filter(Boolean);
}
function desenharFechados() {
  const tudo = fechadosVer?.itens || [], q = $('fechados-busca').value.trim().toLocaleLowerCase(), achou = (x) => !q || [x.nome, x.projeto, x.pediu, x.ficou, x.pergunta].filter(Boolean).join(' ').toLocaleLowerCase().includes(q);
  const base = tudo.filter(achou), passa = (x, quem, pend) => (!quem || x.quem === quem) && (!pend || !!pendencia(x));
  const filtroB = (nome, n, ligado, faz, title) => { const b = el('button', { type: 'button' }, nome, el('b', {}, String(n))); b.setAttribute('aria-pressed', ligado); b.onclick = () => { faz(); desenharFechados(); $('fechados-lista').scrollTop = 0; }; if (title) b.title = title; return b; };
  const foco = document.activeElement?.dataset?.fechado, rolagem = $('fechados-lista').scrollTop;
  $('fechados-filtros').replaceChildren(el('span', { className: 'f-rotulo' }, 'Quem fechou'), filtroB('Todos', base.filter((x) => passa(x, null, soPendentes)).length, !filtroQuem, () => { filtroQuem = null; }),
    ...Object.entries(QUEM).map(([k, nome]) => filtroB(nome, base.filter((x) => passa(x, k, soPendentes)).length, filtroQuem === k, () => { filtroQuem = filtroQuem === k ? null : k; }, DICA_QUEM[k])),
    filtroB('Só com pendência', base.filter((x) => passa(x, filtroQuem, true)).length, soPendentes, () => { soPendentes = !soPendentes; }));
  const vistas = base.filter((x) => passa(x, filtroQuem, soPendentes)), novos = vistas.filter((x) => !x.visto), resto = vistas.filter((x) => x.visto);
  const linha = (x) => {
    const p = pendencia(x), aberta = abertosFechados.has(x.id), v = voltando.get(x.id);
    const b = el('button', { type: 'button', className: 'f-linha' }, el('span', { className: p ? `e-${p[0]}` : 'e-parado' }, icone(p ? p[0] : 'parado')),
      el('span', { className: 'f-texto' }, el('b', {}, x.nome), el('small', {}, [x.projeto, quando(x.em), p?.[1]].filter(Boolean).join(' · ')), x.ficou && el('span', { className: 'f-pedido' }, x.ficou), x.pediu && el('small', { className: 'f-pediu' }, `Você pediu: ${x.pediu}`), el('span', { className: 'f-tags' }, ...etiquetasDe(x)), v?.erro && el('small', { className: 'erro' }, v.erro)));
    b.dataset.fechado = x.id; b.setAttribute('aria-expanded', aberta); b.onclick = () => { if (!abertosFechados.delete(x.id)) abertosFechados.add(x.id); desenharFechados(); };
    const r = el('button', { type: 'button', disabled: !x.reabre || !!v?.abrindo, title: x.reabre ? 'A conversa volta à grade, parada, com todo o histórico' : 'A pasta ou o histórico desta conversa não existe mais' }, v?.abrindo ? 'Abrindo…' : 'Reabrir'); r.onclick = () => reabrirFechado(x);
    const ja = !x.visto && el('button', { type: 'button', title: 'Tira do grupo Ainda não vistos' }, 'Já vi'); if (ja) ja.onclick = () => verFechado(x);
    return [el('div', { className: 'fechado' }, b, el('div', { className: 'f-acoes' }, ja, r)), ...(aberta ? [el('div', { className: 'f-detalhe' }, ...detalhesFechado(x))] : [])];
  };
  const grupo = (nome, l) => (l.length ? [el('h3', {}, nome, el('span', {}, String(l.length))), ...l.flatMap(linha)] : []);
  $('fechados-dica').textContent = fechadosErro || (fechadosVer?.lendo ? 'Lendo as conversas que fecharam antes de a lista existir…' : '');
  $('fechados-lista').replaceChildren(...(vistas.length ? [...grupo('Ainda não vistos', novos), ...(novos.length ? grupo('Vistos', resto) : resto.flatMap(linha))] : [el('p', { className: 'vazio' }, !fechadosVer ? 'Lendo…' : tudo.length ? 'Nada com esse filtro.' : fechadosVer.lendo ? '' : 'Nenhuma conversa fechada.')]));
  $('fechados-lista').scrollTop = rolagem;
  if (foco) $('fechados-lista').querySelector(`[data-fechado="${CSS.escape(foco)}"]`)?.focus({ preventScroll: true });
}
async function lerFechados() {
  clearTimeout(relogioFechados);
  try { fechadosVer = await api('/api/fechados'); fechadosErro = ''; } catch (e) { fechadosErro = e.message; }
  if (!$('fechados').open) return;
  if (!getSelection()?.toString() || !$('fechados-lista').contains(getSelection().anchorNode)) desenharFechados();
  relogioFechados = setTimeout(lerFechados, fechadosVer?.lendo ? 2000 : 15000);
}
async function verFechado(x) { try { await api('/api/fechado-visto', { id: x.id }); x.visto = true; desenharFechados(); } catch (e) { fechadosErro = e.message; desenharFechados(); } }
async function reabrirFechado(x) {
  voltando.set(x.id, { abrindo: true }); desenharFechados();
  try { await api('/api/reabrir', { id: x.id }); voltando.delete(x.id); fechadosVer.itens = fechadosVer.itens.filter((y) => y.id !== x.id); dizer(`“${x.nome}” voltou à grade.`); } catch (e) { voltando.set(x.id, { erro: e.message }); }
  desenharFechados();
}
$('abrir-fechados').onclick = () => { $('fechados-busca').value = ''; filtroQuem = null; soPendentes = false; abertosFechados.clear(); voltando.clear(); $('fechados').showModal(); desenharFechados(); lerFechados(); };
$('fechados').onclose = () => clearTimeout(relogioFechados);
$('fechados-busca').oninput = desenharFechados;

// ── robôs e vigias: o que roda sem tela ─────────────────────────────────────
const ABAS = {
  robos: ['Robôs', 'Claude e Codex chamados por programas, trabalhando agora. Clique para ver o pedido e as últimas ações.'],
  vigias: ['Vigias', 'Esperam algo ficar pronto e abrem uma sessão nova. Aqui estão os abertos e os que terminaram nas últimas 24 horas.'],
  horarios: ['Agendados', 'Rodam sozinhos em horário marcado.'],
  servicos: ['Serviços', 'Ficam ligados direto, ou são um trabalho avulso em andamento.'],
};
const GRUPOS = { rodando: 'Rodando', falhou: 'Falharam nas últimas 24 horas', parado: 'Pararam nas últimas 24 horas', esperando: 'Esperando', feito: 'Terminaram nas últimas 24 horas' };
let fundo = null, aba = 'robos', relogioFundo = null, abertosFundo = new Map();   // linha aberta → seus detalhes
function daqui(ms) { const m = Math.round((ms - Date.now()) / 60000); return m < 1 ? 'agora' : m < 60 ? `em ${m} min` : m < 1440 ? `em ${Math.floor(m / 60)} h` : `em ${Math.floor(m / 1440)} d`; }
const semCasa = (p) => (p || '').replace(/^\/home\/[^/]+\/(projetos\/)?/, '');
const vigiaDe = (r) => (r.unidade?.startsWith('continua-') ? fundo.vigias?.find((v) => v.id.replace(/[^\p{L}\p{N}-]/gu, '-').slice(0, 80) === r.unidade.slice(9)) : null);
function quemDisparou(r) {
  const c = r.sid && dados.cartoes.find((x) => x.sid === r.sid), v = vigiaDe(r), mae = r.sid && !c && fundo.robos.find((x) => x.id === r.sid);
  return c ? `pelo terminal ${c.numero}, ${c.nome}` : v ? `pelo vigia ${v.id}` : r.unidade ? `pelo serviço ${r.unidade}` : mae ? 'por outro robô' : null;
}
const LINHAS = {
  robos: () => fundo.robos.map((r) => { const v = vigiaDe(r); return { id: r.id, tipo: 'robo', vigia: v?.id, estado: r.estado === 'busy' ? 'trabalhando' : r.estado === 'shell' ? 'fundo' : 'parado', titulo: v && !r.resumo ? `Vigia ${v.id}` : [r.programa || r.nome || r.servico, quemDisparou(r)].filter(Boolean).join(', '), texto: r.resumo, sub: [semCasa(r.pasta), [r.servico, r.conta].filter(Boolean).join(' '), r.modelo], lado: r.desde ? `começou ${ha(r.desde)}` : '' }; }),
  vigias: () => Object.keys(GRUPOS).flatMap((g) => (fundo.vigias || []).filter((v) => v.estado === g).sort((a, b) => (b.fim || b.inicio || b.desde || 0) - (a.fim || a.inicio || a.desde || 0)).map((v) => ({ id: v.id, tipo: 'vigia', grupo: GRUPOS[g], estado: { rodando: 'trabalhando', esperando: 'depois', feito: 'parado' }[g] || 'erro', titulo: v.id,
    sub: [v.resultado, v.pausa && (v.pausa.ate ? `sem cota, volta ${daqui(v.pausa.ate)}` : 'guardado até o HeyGen voltar'), v.fila && `fila ${v.fila}`, v.tentativa > 1 && `tentativa ${v.tentativa}`, v.desiste && `desiste ${daqui(v.desiste)}`],
    lado: v.fim ? `acabou ${ha(v.fim)}` : v.inicio && g === 'rodando' ? `começou ${ha(v.inicio)}` : `entrou ${ha(v.desde)}` }))),
  horarios: () => [...fundo.horarios].sort((a, b) => b.falhou - a.falhou || b.rodando - a.rodando || (a.proximo ?? 9e15) - (b.proximo ?? 9e15)).map((h) => ({ id: h.id, estado: h.falhou ? 'erro' : h.rodando ? 'trabalhando' : 'depois', titulo: h.nome, sub: [h.falhou && 'a última vez falhou', h.oque], lado: [h.rodando ? 'rodando agora' : h.proximo && `próxima ${daqui(h.proximo)}`, h.ultimo && `última ${ha(h.ultimo)}`].filter(Boolean).join(' · ') })),
  servicos: () => [...fundo.servicos].sort((a, b) => b.falhou - a.falhou || b.avulso - a.avulso || a.nome.localeCompare(b.nome)).map((s) => ({ id: s.id, grupo: s.falhou ? 'Falharam' : s.avulso ? 'Trabalhos avulsos' : 'Sempre ligados', estado: s.falhou ? 'erro' : s.avulso ? 'trabalhando' : 'parado', titulo: s.nome, sub: [s.oque], lado: s.desde && !s.falhou ? `desde ${ha(s.desde)}` : '' })),
};
const bloco = (nome, ...x) => el('div', { className: 'f-bloco' }, el('b', {}, nome), ...x);
function detalhesDe(d) {
  if (!d) return [el('p', { className: 'dica' }, 'Lendo…')];
  if (d.erro) return [el('p', { className: 'erro' }, d.erro)];
  const lista = (l) => el('ul', {}, ...l.map((x) => el('li', {}, x)));
  return [d.agora?.length && bloco('Rodando agora', lista(d.agora)),
    d.acoes?.length && bloco('Últimas ações, a mais nova em cima', lista(d.acoes.map((a) => [a.em && ha(a.em), a.fala || [a.usa, a.com].filter(Boolean).join(': ')].filter(Boolean).join(' · ')))),
    d.resultado && bloco('Como terminou', el('pre', {}, d.resultado)), d.pedido && bloco('O que recebeu para fazer', el('pre', {}, d.pedido)), d.bilhete && bloco('Bilhete: o que falta fazer', el('pre', {}, d.bilhete)),
    d.confere && bloco('Como sabe que ficou pronto', el('pre', {}, d.confere)), d.pasta && bloco('Pasta', el('pre', {}, d.pasta)), d.comando && !d.acoes?.length && bloco('Comando', el('pre', {}, d.comando))].filter(Boolean);
}
async function lerDetalhe(l) {
  try {
    const pede = (tipo, id) => api(`/api/fundo?tipo=${tipo}&id=${encodeURIComponent(id)}`), d = await pede(l.tipo, l.id);
    if (l.vigia && !d.pedido) d.bilhete = (await pede('vigia', l.vigia).catch(() => ({}))).bilhete;   // robô de vigia: o pedido dele é o bilhete
    if (abertosFundo.has(l.id)) abertosFundo.set(l.id, d);
  } catch (e) { if (abertosFundo.has(l.id)) abertosFundo.set(l.id, { erro: e.message }); }
}
function desenharFundo() {
  const q = $('fundo-busca').value.trim().toLocaleLowerCase(), linhas = fundo ? LINHAS[aba]() : [];
  $('fundo-abas').replaceChildren(...Object.entries(ABAS).filter(([k]) => k !== 'vigias' || !fundo || fundo.vigias).map(([k, [nome]]) => { const b = el('button', { type: 'button' }, nome, el('b', {}, fundo ? String((fundo[k] || []).filter((x) => k !== 'vigias' || x.estado === 'rodando' || x.estado === 'esperando').length) : '')); b.setAttribute('aria-pressed', k === aba); b.onclick = () => { aba = k; abertosFundo.clear(); desenharFundo(); $('fundo-lista').scrollTop = 0; }; return b; }));
  $('fundo-dica').textContent = ABAS[aba][1];
  const vistas = linhas.filter((l) => !q || [l.titulo, l.texto, ...l.sub].filter(Boolean).join(' ').toLocaleLowerCase().includes(q));
  const marca = JSON.stringify([aba, vistas, [...abertosFundo]]);
  if ($('fundo-lista').marca === marca) return;
  if (getSelection()?.toString() && $('fundo-lista').contains(getSelection().anchorNode)) return;   // não apaga o texto que está sendo marcado
  const rolagem = $('fundo-lista').scrollTop, foco = document.activeElement?.dataset?.linha; $('fundo-lista').marca = marca;
  let grupo = null; const nos = [];
  for (const l of vistas) {
    if (l.grupo && l.grupo !== grupo) { grupo = l.grupo; nos.push(el('h3', {}, grupo, el('span', {}, String(vistas.filter((x) => x.grupo === grupo).length)))); }
    const aberta = abertosFundo.has(l.id), cab = [el('span', { className: 'e-' + l.estado }, icone(l.estado === 'erro' ? 'erro' : l.estado)), el('span', { className: 'f-texto' }, el('b', {}, l.titulo), l.texto && el('span', { className: 'f-pedido' }, l.texto), el('small', {}, l.sub.filter(Boolean).join(' · '))), el('span', { className: 'f-lado' }, l.lado)];
    const b = l.tipo ? el('button', { type: 'button', className: 'f-linha' }, ...cab) : el('div', { className: 'f-linha' }, ...cab);
    if (l.tipo) { b.dataset.linha = l.id; b.setAttribute('aria-expanded', aberta); b.onclick = () => { if (abertosFundo.delete(l.id)) return desenharFundo(); abertosFundo.set(l.id, null); desenharFundo(); lerDetalhe(l).then(desenharFundo); }; }
    nos.push(b); if (aberta) nos.push(el('div', { className: 'f-detalhe' }, ...detalhesDe(abertosFundo.get(l.id))));
  }
  $('fundo-lista').replaceChildren(...(nos.length ? nos : [el('p', { className: 'vazio' }, !fundo ? 'Lendo…' : q ? 'Nada com essa busca.' : aba === 'robos' ? 'Nenhum robô trabalhando agora.' : 'Nada por aqui.')]));
  $('fundo-lista').scrollTop = rolagem;
  if (foco) $('fundo-lista').querySelector(`[data-linha="${CSS.escape(foco)}"]`)?.focus({ preventScroll: true });
}
async function lerFundo() {
  clearTimeout(relogioFundo);
  try { fundo = await api('/api/fundo'); if (aba === 'robos') await Promise.all(LINHAS.robos().filter((l) => abertosFundo.has(l.id)).map(lerDetalhe)); if ($('fundo').open) desenharFundo(); } catch (e) { if (!fundo) $('fundo-dica').textContent = e.message; }
  if ($('fundo').open) relogioFundo = setTimeout(lerFundo, document.hidden ? 20000 : 4000);
}
$('abrir-fundo').onclick = () => { $('fundo-busca').value = ''; abertosFundo.clear(); $('fundo').showModal(); desenharFundo(); lerFundo(); };
$('fundo').onclose = () => clearTimeout(relogioFundo);
$('fundo-busca').oninput = desenharFundo;

let nomeando = null;
function nomear(c) {
  nomeando = c.id; $('nomear-erro').textContent = ''; $('nome-projeto').value = c.ativo || ''; $('nome-auto').hidden = !c.corrigido;
  $('nomear').showModal(); $('nome-projeto').select();
  if (!projetos.length) api('/api/projetos').then((l) => { projetos = l; }).catch(() => {}).finally(sugerir); else sugerir();
}
const sugerir = () => $('nomes-projetos').replaceChildren(...projetos.map((p) => el('option', { value: p })));
async function gravarNome(nome) { try { await api('/api/projeto', { id: nomeando, nome }); $('nomear').close(); } catch (e) { $('nomear-erro').textContent = e.message; } }
$('form-nomear').onsubmit = (e) => { e.preventDefault(); gravarNome($('nome-projeto').value); };
$('nome-auto').onclick = () => gravarNome(null);

function listarProjetos() {
  const q = $('projeto').value.trim().toLocaleLowerCase();
  const l = projetos.filter((p) => p.toLocaleLowerCase().includes(q)).slice(0, 60);
  if (!l.includes(escolhido)) escolhido = q && l.length ? (l.find((p) => p.toLocaleLowerCase() === q) || l[0]) : null;
  // nome que ainda não existe vira pasta nova; só com clique, para um erro de digitação não criar pasta
  const nova = nomeNovo();
  if (criando !== nova) criando = null;
  $('criar').disabled = !escolhido && !criando;
  const criarB = nova && el('button', { type: 'button', role: 'option', className: 'nova' }, `+ Criar a pasta ${nova}`);
  if (criarB) { criarB.setAttribute('aria-selected', nova === criando); criarB.onclick = () => { criando = nova; escolhido = null; listarProjetos(); }; }
  $('lista-projetos').replaceChildren(...(criarB && !l.length ? [criarB] : []), ...l.map((p) => { const b = el('button', { type: 'button', role: 'option' }, p); b.setAttribute('aria-selected', p === escolhido); b.onclick = () => { escolhido = p; criando = null; listarProjetos(); }; b.ondblclick = () => $('form-novo').requestSubmit(); return b; }), ...(criarB && l.length ? [criarB] : []));
}
const nomeNovo = () => { const n = $('projeto').value.trim().replace(/\s+/g, '-'); return n && !projetos.includes(n) ? n : null; };
$('abrir-novo').onclick = async () => {
  $('erro-novo').textContent = ''; $('projeto').value = ''; escolhido = criando = null; $('novo').showModal(); $('projeto').focus();
  try { projetos = await api('/api/projetos'); listarProjetos(); } catch (e) { $('erro-novo').textContent = e.message; }
};
$('projeto').oninput = () => { escolhido = null; listarProjetos(); };
$('form-novo').onsubmit = async (e) => {
  e.preventDefault(); if (!escolhido && !criando) return;
  $('criar').disabled = true; $('erro-novo').textContent = '';
  try { const r = await api('/api/novo', { projeto: criando || escolhido, criar: !!criando, tipo: new FormData($('form-novo')).get('tipo') }); $('novo').close(); await esperarCartao(r.id); } catch (x) { $('erro-novo').textContent = x.message; }
  $('criar').disabled = false;
};

// ── início ──────────────────────────────────────────────────────────────────
async function iniciar() {
  try { dados = await api('/api/estado'); } catch (e) { if (!$('entrada').hidden) return; $('painel').hidden = false; aviso(e.message); volta = setTimeout(iniciar, 3000); return; }
  $('entrada').hidden = true; $('painel').hidden = false; aviso(dados.avisoRdp); desenhar(); ligar();
  const id = decodeURIComponent(location.hash.slice(1)); if (id && acharCartao(id)) abrir(id);
}
addEventListener('DOMContentLoaded', iniciar);   // depois do arquivos.js
