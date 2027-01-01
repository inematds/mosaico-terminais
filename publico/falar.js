'use strict';
// Falar: grava, o servidor transcreve, e o texto espera na caixa. Nada vai para o terminal sem clicar em Enviar.
const falados = new Map();                                   // o texto de cada terminal: fechar a caixa não perde nada
const podeFalar = (c) => !!(dados.falar && c.tipo === 'tmux' && c.sid);
const guardadas = new Map();                                 // gravação ainda não transcrita, por terminal: se falhar, tenta de novo sem refazer a fala
let gravacao = null, lendo = null, limpo = null, ocupadoFalar = 0;   // gravando agora; áudio da leitura; texto apagado
const caixaFalar = () => $('falar'), idFalar = () => caixaFalar().dataset.id;
const falarAberto = (id) => caixaFalar().open && idFalar() === id;

function abrirFalar(id) {
  const c = acharCartao(id); if (!c || caixaFalar().open) return;
  pararFala();                                               // o Ouvir para: senão eu gravaria a minha própria voz
  caixaFalar().dataset.id = id; caixaFalar().dataset.sid = c.sid; $('falar-para').textContent = `${c.numero} · ${c.nome}`;
  $('falar-erro').textContent = ''; $('falar-texto').readOnly = true; soltarLimpo();
  caixaFalar().showModal(); pintarFalar(c.estado === 'trabalhando' ? 'Ele está trabalhando: o que você enviar entra na fila.' : '');
  if (!falados.get(id) && !guardadas.has(id)) gravar();
}
/** Deixa os botões de acordo com o que está acontecendo. */
function pintarFalar(recado) {
  const texto = falados.get(idFalar()) || '', g = !!gravacao, ocupado = g || ocupadoFalar > 0;
  if ($('falar-texto').value !== texto) $('falar-texto').value = texto;
  if (recado !== undefined) $('falar-estado').textContent = recado;
  $('falar-gravar').replaceChildren(icone(g ? 'pronto' : 'mic'), g ? 'Pronto' : guardadas.has(idFalar()) ? 'Tentar de novo' : texto ? 'Continuar' : 'Falar');
  $('falar-gravar').disabled = ocupadoFalar > 0 || !!gravacao?.fim; $('falar-gravar').classList.toggle('gravando', g);
  for (const b of ['falar-ler', 'falar-corrigir', 'falar-enviar']) $(b).disabled = ocupado || !texto.trim();
  $('falar-ler').lastChild.textContent = lendo ? 'Parar' : 'Ler';
  $('falar-limpar').disabled = ocupado || !(texto || limpo); $('falar-limpar').lastChild.textContent = limpo ? 'Desfazer' : 'Limpar';
  $('falar-nivel').hidden = !g;
}
const erroFalar = (t) => { $('falar-erro').textContent = t; };

async function gravar() {
  if (gravacao || ocupadoFalar) return;
  pararLeitura(); erroFalar('');
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return erroFalar(`Este navegador esconde o microfone em endereço sem https. Abra chrome://flags/#unsafely-treat-insecure-origin-as-secure (no Edge, edge://flags/…), escreva ${location.origin}, mude para Enabled e reinicie o navegador. É uma vez só.`);
  const g = gravacao = { id: idFalar(), pedacos: [], pico: 0 };
  pintarFalar('Ligando o microfone…');
  api('/api/falar-aquecer', {}).catch(() => {});
  try {
    g.som = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  } catch (e) {
    if (gravacao === g) gravacao = null;
    pintarFalar(''); return erroFalar(e.name === 'NotAllowedError' ? 'O navegador não deixou usar o microfone. Clique no cadeado, ao lado do endereço, e permita.' : e.name === 'NotFoundError' ? 'Não achei microfone neste aparelho.' : `O microfone não abriu (${e.name}).`);
  }
  if (gravacao !== g) return g.som.getTracks().forEach((t) => t.stop());   // fechou a caixa enquanto o microfone ligava
  g.rec = new MediaRecorder(g.som, { audioBitsPerSecond: 48000 });
  g.rec.ondataavailable = (e) => { if (e.data.size) g.pedacos.push(e.data); };
  g.rec.onstop = () => encerrarGravacao(g);
  g.som.getAudioTracks()[0].onended = () => acabarDeFalar();             // tiraram o microfone: vale o que já foi gravado
  g.rec.start(1000);
  // "Pode falar" só quando o som já está chegando: o começo da fala não se perde
  g.ctx = new AudioContext(); const olho = g.ctx.createAnalyser(), v = new Float32Array(olho.fftSize); g.ctx.createMediaStreamSource(g.som).connect(olho); g.ctx.resume().catch(() => {});
  const desde = performance.now(); let pode = false;
  g.relogio = setInterval(() => {
    olho.getFloatTimeDomainData(v); let p = 0; for (const x of v) p = Math.max(p, Math.abs(x));
    const s = (performance.now() - desde) / 1000; g.pico = Math.max(g.pico, p);
    if (!pode && (p > 0 || s > 2)) pode = true;
    $('falar-nivel').value = Math.min(1, Math.sqrt(p));
    if (!g.fim) $('falar-estado').textContent = !pode ? 'Ligando o microfone…' : s > 6 && g.pico < 0.01 ? 'Não estou ouvindo nada. O microfone certo está ligado?' : `Pode falar · ${relogioDe(s)}`;
    if (s > 590) acabarDeFalar();
  }, 100);
  pintarFalar();
}
/** Clicou em Pronto: grava mais meio segundo, para não cortar a última palavra. */
function acabarDeFalar() {
  const g = gravacao; if (!g || g.fim) return;
  if (!g.rec) { gravacao = null; return pintarFalar(''); }
  g.fim = setTimeout(() => { if (g.rec.state !== 'inactive') g.rec.stop(); }, 500); pintarFalar('Só um instante…');
}
function encerrarGravacao(g) {
  clearInterval(g.relogio); g.som.getTracks().forEach((t) => t.stop()); g.ctx.close().catch(() => {});
  if (gravacao === g) gravacao = null;
  guardadas.set(g.id, new Blob(g.pedacos, { type: g.rec.mimeType })); transcrever(g.id);
}
async function transcrever(id) {
  const som = guardadas.get(id); if (!som) return;
  ocupadoFalar++; erroFalar(''); pintarFalar('Transcrevendo…');
  const demora = setTimeout(() => { if (falarAberto(id)) $('falar-estado').textContent = 'Ainda transcrevendo. Na primeira vez, ou com a placa de vídeo ocupada, demora mais.'; }, 6000);
  let recado = '';
  try {
    const r = await fetch('/api/falar', { method: 'POST', body: som }), j = await r.json().catch(() => ({}));
    if (r.status === 401) mostrarEntrada();
    if (!r.ok) throw Object.assign(new Error(j.erro || 'Sem resposta do Mosaico. A gravação continua aqui.'), { refazer: !/muda|vazia|abrir|nenhuma palavra/.test(j.erro || '') });
    const antes = (falados.get(id) || '').trimEnd();
    falados.set(id, antes ? `${antes} ${j.texto}` : j.texto); guardadas.delete(id); soltarLimpo(); recado = 'Confira o texto. Nada foi enviado ainda.';
  } catch (e) { if (e.refazer === false) guardadas.delete(id); if (falarAberto(id)) erroFalar(e.message); }
  clearTimeout(demora); ocupadoFalar--; pintarFalar(recado); $('falar-texto').scrollTop = 1e6;
}

async function ler() {
  if (lendo) return pararLeitura();
  const id = idFalar(), eu = lendo = {}; erroFalar(''); pintarFalar('Preparando a voz…');
  try {
    const { audio } = await api('/api/ler', { texto: falados.get(id) });
    if (lendo !== eu) return;
    if (!audio) throw new Error('A leitura precisa do Piper instalado nesta máquina.');
    const s = eu.som = new Audio(`/api/ouvir-audio?k=${audio}`);
    s.onended = () => { if (lendo === eu) pararLeitura(); }; s.onerror = () => { if (lendo === eu) { pararLeitura(); erroFalar('O áudio não chegou inteiro. Clique em Ler de novo.'); } };
    s.onplaying = () => { if (lendo === eu) $('falar-estado').textContent = 'Lendo…'; };
    await s.play();
  } catch (e) { if (lendo === eu && e.name !== 'AbortError') { pararLeitura(); erroFalar(e.message); } }
}
function pararLeitura() { if (!lendo) return; const s = lendo.som; lendo = null; if (s) { s.pause(); s.removeAttribute('src'); s.load(); } pintarFalar(''); }

function soltarLimpo() { clearTimeout(limpo?.volta); limpo = null; }
function limparFala() {
  const id = idFalar(); pararLeitura(); erroFalar('');
  if (limpo) { falados.set(id, limpo.texto); soltarLimpo(); return pintarFalar('O texto voltou.'); }
  limpo = { texto: falados.get(id), volta: setTimeout(() => { soltarLimpo(); if (caixaFalar().open) pintarFalar(''); }, 10_000) };
  falados.delete(id); guardadas.delete(id); $('falar-texto').readOnly = true; pintarFalar('Apagado. Clique em Falar para começar de novo.');
}
async function enviarFala(e) {
  e.preventDefault(); if ($('falar-enviar').disabled) return;
  const { id, sid } = caixaFalar().dataset, texto = falados.get(id);
  pararLeitura(); erroFalar(''); ocupadoFalar++; pintarFalar('Enviando…');
  let erro; try { await api('/api/instruir', { id, sid, texto }); } catch (x) { erro = x.message; }
  ocupadoFalar--;
  if (!erro) { if (falados.get(id) === texto) falados.delete(id); if (falarAberto(id)) caixaFalar().close(); return dizer('Enviado ao Claude.'); }
  if (falarAberto(id)) { pintarFalar('Não foi enviado. O texto continua aqui.'); erroFalar(erro); } else alerta(erro);
}
const botaoFalar = (c) => { if (!podeFalar(c)) return []; const b = el('button', { type: 'button', className: 'b-ouvir so-largo', title: 'Falar em vez de digitar: você confere o texto antes de enviar' }, icone('mic'), 'Falar'); b.onclick = () => abrirFalar(c.id); return [b]; };

addEventListener('DOMContentLoaded', () => {
  $('falar-gravar').onclick = () => (gravacao ? acabarDeFalar() : guardadas.has(idFalar()) ? transcrever(idFalar()) : gravar());
  $('falar-ler').onclick = ler; $('falar-limpar').onclick = limparFala; $('form-falar').onsubmit = enviarFala;
  $('falar-corrigir').onclick = () => { pararLeitura(); const t = $('falar-texto'); t.readOnly = false; t.focus(); t.selectionStart = t.selectionEnd = t.value.length; $('falar-estado').textContent = 'Arrume o que quiser. Depois, Enviar.'; };
  $('falar-texto').oninput = () => { falados.set(idFalar(), $('falar-texto').value); soltarLimpo(); pintarFalar(); };
  $('falar-texto').onkeydown = (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); $('form-falar').requestSubmit(); } };
  // fechar no meio da fala não joga fora o que foi dito: a transcrição termina e fica guardada
  caixaFalar().addEventListener('close', () => { pararLeitura(); soltarLimpo(); acabarDeFalar(); });
});
addEventListener('pagehide', () => gravacao?.som?.getTracks().forEach((t) => t.stop()));
