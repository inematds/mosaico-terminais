'use strict';
// Ouvir a última mensagem com a voz do próprio navegador: o servidor manda as frases, e aqui fala uma de cada vez.
const PARTES = { resumo: 'resumo', terminei: 'Terminei' };
const DICAS = { resumo: 'o texto da última mensagem', terminei: 'só os avisos do fim (Terminei, Próximo, Sua resposta, Situação)' };
const RITMOS = [1, 1.25, 1.5, 1.75, 2];
const podeOuvir = (c) => !!(c.sid || c.codex);
let fala = null, pedidoFala = 0;                             // o que está tocando; último pedido feito

const guardado = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } };
/** Só vozes instaladas no aparelho: as outras mandariam o texto para fora. A lista chega um pouco depois da página. */
async function vozes() {
  const s = window.speechSynthesis; if (!s) return [];
  const ler = () => s.getVoices().filter((v) => v.localService && /^pt\b/i.test(v.lang.replace('_', '-'))).sort((a, b) => /br$/i.test(b.lang) - /br$/i.test(a.lang));
  if (!s.getVoices().length) await new Promise((r) => { s.addEventListener('voiceschanged', r, { once: true }); setTimeout(r, 1500); });
  return ler();
}

async function ouvir(id, parte) {
  const c = acharCartao(id), vez = ++pedidoFala; if (!c) return;
  pararFala();
  try {
    const l = await vozes();
    if (vez !== pedidoFala) return;
    if (!l.length) throw new Error('Este navegador não tem voz em português instalada no aparelho. No Windows: Configurações → Hora e idioma → Fala → Adicionar vozes → Português (Brasil). Depois feche e abra o navegador.');
    const r = await api('/api/ouvir', { id, parte });
    if (vez !== pedidoFala) return;
    fala = { frases: r.frases, i: 0, vez: 0, pausada: false, vozes: l, titulo: `${c.numero} · ${c.nome}`, parte };
    barraDaFala(); falar();
  } catch (e) { if (vez === pedidoFala) alerta(e.message); }
}
function falar() {
  const f = fala; if (!f || f.pausada) return;
  if (f.i >= f.frases.length) return pararFala();
  const u = new SpeechSynthesisUtterance(f.frases[f.i]), vez = ++f.vez, minha = () => fala === f && f.vez === vez;
  u.voice = f.vozes.find((v) => v.voiceURI === guardado('mosaicoVoz')) || f.vozes[0]; u.lang = u.voice.lang; u.rate = ritmo();
  u.onend = () => { if (minha()) { f.i++; falar(); } };
  u.onerror = (e) => { if (minha()) { pararFala(); alerta(`O navegador não conseguiu falar (${e.error}).`); } };
  f.u = u;                                                   // sem guardar, o Chrome descarta a fala e o fim nunca chega
  $('fala-frase').textContent = f.frases[f.i];
  speechSynthesis.speak(u);
}
const ritmo = () => { const r = Number(guardado('mosaicoRitmo')); return RITMOS.includes(r) ? r : 1; };
let religar = 0;                                             // um só reinício marcado por vez: dois falariam a mesma frase em dobro
function calar() { clearTimeout(religar); if (fala) fala.vez++; window.speechSynthesis?.cancel(); }
/** Recomeça a frase atual: a pausa do navegador não funciona no Android, e a velocidade só muda numa fala nova. */
function refazer() { calar(); religar = setTimeout(falar, 60); }
function pararFala() { if (!fala) return; calar(); fala = null; $('fala')?.remove(); }

function barraDaFala() {
  const bt = (nome, faz) => { const b = el('button', { type: 'button' }, nome); b.onclick = faz; return b; };
  const pausa = bt('Pausar', () => { fala.pausada = !fala.pausada; pausa.textContent = fala.pausada ? 'Continuar' : 'Pausar'; refazer(); });
  const escolha = (nome, itens, atual, chave) => { const s = el('select', { 'aria-label': nome, title: nome }, ...itens.map(([v, t]) => el('option', { value: v }, t))); s.value = atual; s.onchange = () => { guardar(chave, s.value); refazer(); }; return s; };
  const voz = fala.vozes.find((v) => v.voiceURI === guardado('mosaicoVoz')) || fala.vozes[0];
  $('fala')?.remove();
  document.body.append(el('div', { id: 'fala', role: 'region', 'aria-label': 'Ouvindo' }, icone('som'),
    el('div', { className: 'fala-texto' }, el('b', {}, `${fala.titulo} · ${PARTES[fala.parte]}`), el('span', { id: 'fala-frase' })),
    pausa, bt('Parar', pararFala),
    escolha('Velocidade', RITMOS.map((r) => [String(r), `${String(r).replace('.', ',')}×`]), String(ritmo()), 'mosaicoRitmo'),
    fala.vozes.length > 1 && escolha('Voz', fala.vozes.map((v) => [v.voiceURI, v.name]), voz.voiceURI, 'mosaicoVoz')));
  lugarDaFala();
}
/** Na grade a barra flutua embaixo; no terminal aberto ela ocupa uma linha, para não cobrir onde se digita. */
function lugarDaFala() { const n = $('fala'); if (n) (aberto ? $('foco') : document.body).append(n); }
function botoesOuvir(c) {
  if (!podeOuvir(c)) return [];
  return Object.entries(PARTES).map(([p, nome]) => {
    const b = el('button', { type: 'button', className: 'b-ouvir', disabled: c.estado === 'trabalhando', title: c.estado === 'trabalhando' ? 'Espere a resposta terminar' : `Ouvir ${DICAS[p]}` }, icone('som'), nome[0].toUpperCase() + nome.slice(1));
    b.onclick = () => ouvir(c.id, p); return b;
  });
}
addEventListener('pagehide', pararFala);
