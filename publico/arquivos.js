'use strict';
// A tela de arquivos e os links clicáveis do terminal. Usa as ferramentas de app.js ($, el, api, alerta…).
let lugar = '', lista = null, vendo = null, pedidoArq = 0;   // pasta aberta, itens dela, arquivo aberto, última leitura pedida
const medida = (n) => (n < 1024 ? `${n} B` : n < 1048576 ? `${Math.round(n / 1024)} KB` : n < 1073741824 ? `${(n / 1048576).toFixed(1)} MB` : `${(n / 1073741824).toFixed(1)} GB`);
const juntar = (...p) => p.filter(Boolean).join('/');
const urlArquivo = (em, baixar) => `/api/arquivo?em=${encodeURIComponent(em)}${baixar ? '&baixar=1' : ''}`;
const botaoArq = (nome, faz, cls = '') => { const b = el('button', { type: 'button', className: cls }, nome); b.onclick = faz; return b; };

function trilha(em, ehArquivo) {
  const partes = em.split('/').filter(Boolean), nos = [botaoArq('Projetos', () => irPara(''))];
  partes.forEach((p, i) => { nos.push('/', ehArquivo && i === partes.length - 1 ? el('b', {}, p) : botaoArq(p, () => irPara(partes.slice(0, i + 1).join('/')))); });
  $('arq-trilha').replaceChildren(...nos);
}
function errarArq(e) { $('arq-erro').textContent = e?.message || e || ''; }
async function irPara(em, busca = '') {
  const n = ++pedidoArq; errarArq('');
  try {
    const r = await api(`/api/arquivos?em=${encodeURIComponent(em)}${busca ? `&q=${encodeURIComponent(busca)}` : ''}`);
    if (n !== pedidoArq) return;
    soltarVisto(); lugar = r.em; lista = { ...r, busca }; if (!busca) $('arq-busca').value = '';
    desenharLista(); $('arq-corpo').scrollTop = 0;
  } catch (e) { if (n === pedidoArq) errarArq(e); }
}
function desenharLista() {
  trilha(lugar);
  const q = lista.busca ? '' : $('arq-busca').value.trim().toLocaleLowerCase();
  const l = lista.itens.filter((i) => !q || i.nome.toLocaleLowerCase().includes(q));
  const mini = localStorage.getItem('arq-mini') === '1';
  const troca = botaoArq(mini ? 'Ver em lista' : 'Visualizar', () => { localStorage.setItem('arq-mini', mini ? '' : '1'); desenharLista(); });
  $('arq-acoes').replaceChildren(botaoArq('Enviar arquivo', () => $('arq-envio').click()), troca);
  let textos = 0;
  const linhas = l.slice(0, mini ? 200 : 500).map((i) => {
    if (mini) return miniatura(i, () => textos++ < 40);
    const b = botaoArq('', () => (i.pasta ? irPara(juntar(lugar, i.nome)) : verArquivo(juntar(lugar, i.nome))), 'arq-linha');
    b.append(icone(i.pasta ? 'pasta' : 'arquivo'), el('span', {}, i.nome), el('small', {}, i.pasta ? '' : medida(i.tam)), el('small', {}, ha(i.em)));
    return b;
  });
  const recado = lista.busca ? `${lista.total} com “${lista.busca}” aqui dentro${lista.parcial ? ' (a busca parou em 5 segundos)' : ''}.` : l.length > (mini ? 200 : 500) ? `Mostrando ${mini ? 200 : 500} de ${l.length}. Escreva parte do nome.` : '';
  $('arq-corpo').className = mini ? 'mini-grade' : '';
  $('arq-corpo').replaceChildren(...(recado ? [el('p', { className: 'dica' }, recado)] : []), ...linhas,
    ...(linhas.length ? [] : [el('p', { className: 'vazio' }, q ? 'Nada com esse nome nesta pasta. Aperte Enter para procurar nas de dentro.' : lista.busca ? '' : 'Pasta vazia.')]));
}

/** Um quadrado com o que há dentro: a imagem, o primeiro quadro do vídeo ou o começo do texto. */
function miniatura(i, podeLer) {
  const em = juntar(lugar, i.nome), ext = i.nome.split('.').pop().toLowerCase();
  const b = botaoArq('', () => (i.pasta ? irPara(em) : verArquivo(em)), 'arq-mini');
  let dentro;
  if (!i.pasta && /^(png|jpe?g|gif|webp|avif|svg)$/.test(ext)) dentro = el('img', { src: urlArquivo(em), alt: '', loading: 'lazy' });
  else if (!i.pasta && /^(mp4|webm)$/.test(ext)) { dentro = el('video', { src: urlArquivo(em) + '#t=0.1', preload: 'metadata' }); dentro.muted = true; }
  else if (!i.pasta && /^(md|markdown|txt|json|ya?ml|toml|csv|tsv|log|m?js|cjs|tsx?|jsx|py|sh|css|sql|ini|conf|xml|srt|vtt)$/.test(ext) && podeLer()) {
    dentro = el('pre', {});
    api(`/api/arquivo-ver?em=${encodeURIComponent(em)}`).then((v) => { dentro.textContent = (v.texto ?? '').slice(0, 400); }, () => {});
  } else dentro = icone(i.pasta ? 'pasta' : 'arquivo');
  b.append(el('div', {}, dentro), el('span', {}, i.nome));
  return b;
}

function soltarVisto() { vendo = null; $('arq-corpo').replaceChildren(); }
/** Markdown sem HTML do arquivo: nada escrito nele vira código nesta página. */
function lerMarkdown(texto, em) {
  const caixa = el('article', { className: 'md' }), pasta = em.split('/').slice(0, -1).join('/');
  const limpo = texto.replace(/^---\n[\s\S]*?\n---\n/, '');
  caixa.innerHTML = markdownit({ html: false, linkify: true }).render(limpo);
  const local = (u) => { try { const x = decodeURI(u).split(/[?#]/)[0]; return /^[a-z][a-z\d+.-]*:|^\/\//i.test(x) || !x ? null : new URL('http://x/' + (x[0] === '/' ? '' : pasta + '/') + x).pathname.slice(1); } catch { return null; } };
  for (const i of caixa.querySelectorAll('img')) { const u = local(i.getAttribute('src')); if (u) i.src = urlArquivo(decodeURIComponent(u)); else i.replaceWith(`[imagem: ${i.alt || i.getAttribute('src')}]`); }
  for (const a of caixa.querySelectorAll('a')) {
    const h = a.getAttribute('href'), u = local(h);
    if (u) a.onclick = (e) => { e.preventDefault(); abrirCaminho(decodeURIComponent(u)); };
    else if (h.startsWith('#')) a.removeAttribute('href');
    else { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
  }
  return caixa;
}
async function verArquivo(em) {
  const n = ++pedidoArq; errarArq('');
  let v; try { v = await api(`/api/arquivo-ver?em=${encodeURIComponent(em)}`); } catch (e) { if (n === pedidoArq) errarArq(e); return; }
  if (n !== pedidoArq) return;
  if (v.pasta) return irPara(v.em);
  vendo = v; desenharVisto(v.tipo === 'md');
}
function desenharVisto(bonito) {
  const v = vendo, src = urlArquivo(v.em); trilha(v.em, true);
  const acoes = [botaoArq('Voltar', () => irPara(v.em.split('/').slice(0, -1).join('/')))];
  if (v.tipo === 'md') acoes.push(botaoArq(bonito ? 'Ver o texto puro' : 'Ver formatado', () => desenharVisto(!bonito)));
  if (v.tipo === 'html') acoes.push(botaoArq('Abrir no navegador', () => abrirPagina(v.em), 'acao'));
  if (v.tipo === 'pdf') acoes.push(botaoArq('Abrir o PDF', () => window.open(src, '_blank', 'noopener'), 'acao'));
  const copia = botaoArq('Copiar endereço', async () => { await copiar(v.inteiro); copia.textContent = 'Copiado'; setTimeout(() => { copia.textContent = 'Copiar endereço'; }, 2000); });
  acoes.push(copia, el('a', { className: 'botao', href: urlArquivo(v.em, true), download: v.em.split('/').pop() }, `Baixar (${medida(v.tam)})`));
  $('arq-acoes').replaceChildren(...acoes);
  const corpo = v.tipo === 'image' ? el('img', { src, alt: v.em }) : v.tipo === 'video' ? el('video', { src, controls: true }) : v.tipo === 'audio' ? el('audio', { src, controls: true })
    : v.tipo === 'md' && bonito ? lerMarkdown(v.texto, v.em) : v.texto != null ? el('pre', {}, v.texto) : el('p', { className: 'vazio' }, v.tipo === 'pdf' ? 'O PDF abre em outra aba.' : 'Este tipo de arquivo não abre aqui. Use Baixar.');
  $('arq-corpo').className = 'vendo';
  $('arq-corpo').replaceChildren(...(v.cortado ? [el('p', { className: 'dica' }, 'Arquivo grande: aqui aparece só o começo. Baixe para ver inteiro.')] : []), corpo); $('arq-corpo').scrollTop = 0;
}
async function abrirPagina(em) {
  errarArq('');
  try { const r = await api('/api/app', { arquivo: em }); $('arquivos').close(); await esperarCartao(r.id); } catch (e) { if ($('arquivos').open) errarArq(e); else alerta(e.message); }
}
function mostrarArquivos() { if (!$('arquivos').open) $('arquivos').showModal(); }
/** Abre a tela numa pasta ou num arquivo; .html vai direto para o navegador. */
async function abrirCaminho(em) {
  if (/\.html?$/i.test(em)) return abrirPagina(em);
  mostrarArquivos(); await verArquivo(em);
}
const abrirArquivos = (em = '') => { mostrarArquivos(); return irPara(em); };
/** A pasta do terminal, ou a do projeto em que ele mexe. */
async function arquivosDoTerminal(c) {
  mostrarArquivos();
  for (const texto of [c.ativo, c.pasta, '.']) { if (!texto) continue; const r = await api('/api/caminho', { id: c.id, texto }).catch(() => null); if (r) return verArquivo(r.em); }
  return irPara('');
}

async function enviarArquivos(arqs) {
  const para = lugar; let certos = 0;
  for (const a of arqs) {
    if (lista?.em === para && !lista.busca && lista.itens.some((i) => i.nome === a.name)) return errarArq(`Já existe “${a.name}” nesta pasta. Não substituí.`);
    if (a.size > 1024 ** 3) return errarArq(`“${a.name}” é grande demais: o limite é 1 GB.`);
    errarArq(`Enviando ${a.name}…`);
    const r = await fetch(`/api/arquivo-enviar?em=${encodeURIComponent(para)}&nome=${encodeURIComponent(a.name)}`, { method: 'POST', body: a }).catch(() => null), j = await r?.json().catch(() => ({}));
    if (!r?.ok) { if (certos) await irPara(para); return errarArq(j?.erro || 'O envio falhou.'); }
    certos++;
  }
  if (lugar === para && !vendo) await irPara(para); else errarArq('');
}
$('arq-envio').onchange = () => { enviarArquivos([...$('arq-envio').files]); $('arq-envio').value = ''; };
$('arq-corpo').ondragover = (e) => { if (!vendo && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } };
$('arq-corpo').ondrop = (e) => { if (vendo || !e.dataTransfer.files.length) return; e.preventDefault(); enviarArquivos([...e.dataTransfer.files]); };
$('arq-busca').oninput = () => { if (!vendo && lista) { if (lista.busca) { if (!$('arq-busca').value.trim()) irPara(lugar); } else desenharLista(); } };
$('arq-busca').onkeydown = (e) => { if (e.key !== 'Enter') return; e.preventDefault(); const q = $('arq-busca').value.trim(); if (q.length > 1) irPara(vendo ? vendo.em.split('/').slice(0, -1).join('/') : lugar, q); };
$('arquivos').onclose = soltarVisto;                        // para vídeo e som

// ── links do terminal ───────────────────────────────────────────────────────
const SITE = /https?:\/\/[^\s"'`<>│┃]+/g;
// ~/x, /x/y, ./x, pasta/arquivo.ext ou arquivo.ext, com :linha no fim
const CAMINHO = /(?:~\/|\.{1,2}\/|\/)?(?:[\p{L}\p{N}_@+.-]+\/)*[\p{L}\p{N}_@+-][\p{L}\p{N}_@+.-]*(?::\d+){0,2}/gu;
const ENTRE_ASPAS = /([`'"])((?:(?!\1).){1,300})\1/g;                 // aqui o nome pode ter espaço
const EXTENSAO = /\.(md|markdown|html?|txt|json|ya?ml|toml|csv|tsv|log|m?js|cjs|tsx?|jsx|py|sh|css|sql|ini|conf|xml|srt|vtt|png|jpe?g|gif|webp|avif|svg|pdf|mp4|webm|mp3|wav|m4a|ogg|zip|docx|xlsx|pptx)(:\d+){0,2}$/i;
function acharLinks(texto) {
  const l = [];
  for (const m of texto.matchAll(SITE)) { let t = m[0].replace(/[.,;:!?*_]+$/, ''); while (/[)\]]$/.test(t) && !/[([]/.test(t)) t = t.slice(0, -1); l.push({ i: m.index, t, site: true }); }
  for (const m of texto.matchAll(ENTRE_ASPAS)) if (/\s/.test(m[2]) && EXTENSAO.test(m[2]) && /^\S/.test(m[2]) && !/[<>|;*]|:\/\//.test(m[2])) l.push({ i: m.index + 1, t: m[2], site: false });
  for (const m of texto.matchAll(CAMINHO)) {
    const t = m[0].replace(/[.]+$/, '');
    if (l.some((x) => m.index < x.i + x.t.length && m.index + t.length > x.i)) continue;
    if (EXTENSAO.test(t) || /^(~\/|\/(home|tmp)\/).+/.test(t)) l.push({ i: m.index, t, site: false });
  }
  return l;
}
async function seguirLink(c, texto) {
  if (/^https?:\/\//i.test(texto)) { window.open(texto, '_blank', 'noopener,noreferrer'); return; }
  if (/^[a-z][a-z\d+.-]*:(?!\d)/i.test(texto) && !texto.startsWith('file://')) return;
  try { const r = await api('/api/caminho', { id: c.id, texto }); await abrirCaminho(r.em); } catch (e) { alerta(e.message); }
}
/** Sublinha sites e arquivos no terminal; caminho quebrado na borda da tela é juntado. */
function ligarLinks(term, c) {
  term.options.linkHandler = { allowNonHttpProtocols: true, activate: (_, t) => seguirLink(c, t) };   // links que o próprio programa marca
  // No toque, o xterm só procura o link de novo se o ponteiro mudar de lugar: um segundo toque no mesmo ponto não abria.
  // Antes de cada toque, um movimento falso na linha mais distante faz ele procurar outra vez.
  term.element.addEventListener('touchstart', (e) => {
    const tela = term.element.querySelector('.xterm-screen'), r = tela.getBoundingClientRect();
    const clientY = e.touches[0].clientY > r.top + r.height / 2 ? r.top + 1 : r.bottom - 1;
    tela.dispatchEvent(new MouseEvent('mousemove', { clientX: r.right - 1, clientY }));   // sem subir: o tmux não recebe
  }, { capture: true, passive: true });
  term.registerLinkProvider({ provideLinks(y, devolver) {
    const b = term.buffer.active, linha = (n) => b.getLine(n - 1)?.translateToString(false) ?? '';
    const segue = (n) => { const a = linha(n), d = linha(n + 1); return a.length >= term.cols && /\S$/.test(a) && /^\S/.test(d); };
    let de = y, ate = y; while (de > 1 && y - de < 4 && segue(de - 1)) de--; while (ate < b.length && ate - y < 4 && segue(ate)) ate++;
    // posição no texto → célula (letra larga ocupa duas)
    let texto = ''; const lugares = [];
    for (let n = de; n <= ate; n++) { const l = b.getLine(n - 1); for (let x = 0; l && x < term.cols; x++) { const cel = l.getCell(x); if (!cel || cel.getWidth() === 0) continue; const s = cel.getChars() || ' '; for (let k = 0; k < s.length; k++) lugares.push({ x: x + 1, y: n }); texto += s; } }
    const l = acharLinks(texto).map(({ i, t }) => ({ text: t, range: { start: lugares[i], end: lugares[i + t.length - 1] }, activate: () => seguirLink(c, t) })).filter((k) => k.range.start.y <= y && k.range.end.y >= y);
    devolver(l.length ? l : undefined);
  } });
}

// ── o menu Abrir app ────────────────────────────────────────────────────────
let menuApps = null, abaApp = 'navegador';
function escolherAba(a) {
  abaApp = a; $('erro-app').textContent = '';
  for (const b of document.querySelectorAll('[data-app]')) b.setAttribute('aria-pressed', b.dataset.app === a);
  for (const s of document.querySelectorAll('[data-painel]')) s.hidden = s.dataset.painel !== a;
  $('criar-app').hidden = a === 'apps'; $('criar-app').disabled = a === 'desktop' && !menuApps?.desktop;
  $('app-vagas').textContent = a === 'desktop' ? '' : `Abertos agora: ${(dados.apps || []).filter((x) => x.id !== 'd:1').length} de ${prefs().maximoApps ?? 5}.`;
  if (a === 'navegador') $('endereco').focus(); if (a === 'apps') $('app-busca').focus();
}
function desenharProgramas() {
  const q = $('app-busca').value.trim().toLocaleLowerCase();
  const l = (menuApps?.programas || []).filter((p) => !q || `${p.nome} ${p.sobre}`.toLocaleLowerCase().includes(q)).sort((a, b) => b.usos - a.usos || a.nome.localeCompare(b.nome, 'pt-BR'));
  $('app-lista').replaceChildren(...(l.length ? l.map((p) => {
    const b = botaoArq('', () => criarApp({ programa: p.id }, p.nome), 'app-item');
    b.append(p.icone ? el('img', { src: `/api/icone?id=${encodeURIComponent(p.id)}`, alt: '', width: 32, height: 32, loading: 'lazy' }) : icone('app'), el('span', {}, el('b', {}, p.nome), el('small', {}, p.sobre)));
    return b;
  }) : [el('p', { className: 'vazio' }, menuApps ? 'Nenhum app com esse nome.' : 'Lendo…')]));
}
let abrindoApp = false;
async function criarApp(corpo, nome, rota = '/api/app') {
  if (abrindoApp) return;
  abrindoApp = true; $('criar-app').disabled = true; $('erro-app').textContent = ''; $('app-vagas').textContent = `Abrindo ${nome}…`;
  let erro = ''; try { const r = await api(rota, corpo); $('novo-app').close(); await esperarCartao(r.id); } catch (x) { erro = x.message; }
  abrindoApp = false; $('criar-app').disabled = false; if ($('novo-app').open) escolherAba(abaApp); $('erro-app').textContent = erro;
}
$('abrir-app').onclick = async () => {
  $('endereco').value = ''; $('app-busca').value = ''; $('novo-app').showModal(); escolherAba('navegador'); desenharProgramas();
  try { menuApps = await api('/api/menu'); } catch (e) { $('erro-app').textContent = e.message; return; }
  desenharProgramas(); $('desktop-dica').textContent = menuApps.desktop ? 'Mostra aqui o desktop que você já usa pelo RDP, com tudo o que está aberto nele. Não ocupa vaga.' : 'Não achei um desktop para mostrar. Entre pelo RDP uma vez e volte aqui. Se houver mais de um aberto, diga qual em MOSAICO_DESKTOP (está no README).';
  if (abaApp === 'desktop') escolherAba('desktop');
};
for (const b of document.querySelectorAll('[data-app]')) b.onclick = () => { if (b.dataset.app === 'arquivos') { $('novo-app').close(); abrirArquivos(); } else escolherAba(b.dataset.app); };
$('app-busca').oninput = desenharProgramas;
$('app-busca').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); if ($('app-busca').value.trim()) $('app-lista').querySelector('.app-item')?.click(); } };
$('form-app').onsubmit = (e) => { e.preventDefault(); if (abaApp === 'desktop') criarApp({}, 'o desktop', '/api/desktop'); else if (abaApp === 'navegador') criarApp({ endereco: $('endereco').value }, 'o navegador'); };
