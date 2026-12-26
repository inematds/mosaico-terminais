// Apps gráficos: cada um numa tela virtual, num serviço próprio do systemd. A lista vem do systemd, e não da memória daqui.
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { comoAbrir, dbusDoApp, icone, noSnap, programas } from './programas.mjs';

const roda = promisify(execFile), aqui = path.dirname(fileURLToPath(import.meta.url));
const PREFIXO = process.env.MOSAICO_APPS || 'mosaico-app', TAMANHO = '1440x900', MEMORIA = process.env.MOSAICO_APP_MEMORIA || '4G';
const ESPERA = Number(process.env.MOSAICO_APP_ESPERA || 30) * 1000;   // quanto um programa tem para mostrar a janela
export const ehApp = (id) => typeof id === 'string' && /^(a:([1-9]|1\d|20)|d:1)$/.test(id);
const DESKTOP = 'd:1', PERFIS = process.env.MOSAICO_PERFIS || path.join(homedir(), '.local/share/mosaico-terminais');
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const noCaminho = (p) => (p.includes('/') ? [p] : [...(process.env.PATH || '').split(':'), '/snap/bin'].map((d) => path.join(d, p)))
  .find((f) => { try { fs.accessSync(f, fs.constants.X_OK); return true; } catch { return false; } });
const NAVEGADORES = ['chromium', 'chromium-browser', 'google-chrome', 'google-chrome-stable'];
const PRECISA = ['xvfb', 'x11vnc', 'openbox', 'xdotool', 'xauth', 'xclip', 'ffmpeg', 'dbus'];   // nomes dos pacotes

/** Endereço digitado pela pessoa: só http e https; sem o começo, vale https (http nesta máquina). null = inválido. */
export function endereco(v) {
  if (v === undefined || v === '') return '';
  if (typeof v !== 'string' || v.length > 2000) return null;
  const t = v.trim(); if (!t) return '';
  const cheio = /^[a-z][a-z\d+.-]*:\/\//i.test(t) ? t : `${/^(localhost|127\.)/.test(t) ? 'http' : 'https'}://${t}`;
  try { const u = new URL(cheio); return /^https?:$/.test(u.protocol) && !/\s/.test(t) ? u.href : null; } catch { return null; }
}

/** `desktop()` diz o DISPLAY e o XAUTHORITY do desktop em uso, ou null. */
export function criarApps(estado, recusar, desktop = () => null) {
  const curto = (id) => (id === DESKTOP ? 'desktop' : id.slice(2)), pastaDe = (id) => path.join(estado, 'apps', curto(id)), unidade = (id) => `${PREFIXO}-${curto(id)}.service`;
  const ler = (id, f) => { try { return fs.readFileSync(path.join(pastaDe(id), f), 'utf8').trim(); } catch { return ''; } };
  const socketDe = (id) => path.join(pastaDe(id), 'vnc');
  const ambiente = (id) => ({ ...process.env, DISPLAY: fs.readFileSync(path.join(pastaDe(id), 'tela'), 'utf8').trim(), XAUTHORITY: ler(id, 'auth') || path.join(pastaDe(id), 'x') });
  const titulos = new Map(), fotos = new Map();

  /** Os abertos; com `todos`, também os que o systemd ainda está limpando (a vaga deles não serve). */
  async function vivos(todos = false) {
    const { stdout } = await roda('systemctl', ['--user', 'list-units', '--plain', '--no-legend', ...(todos ? ['--all'] : ['--state=active,activating,deactivating']), `${PREFIXO}-*.service`], { timeout: 5000 });
    return stdout.split('\n').map((l) => l.trim().split(/\s+/)[0].slice(PREFIXO.length + 1, -8)).map((n) => (n === 'desktop' ? DESKTOP : 'a:' + n)).filter(ehApp).sort((a, b) => a.slice(2) - b.slice(2));
  }
  async function titulo(id) {
    const t = titulos.get(id);
    if (t && Date.now() - t.em < 4000) return t.nome;
    const lido = await roda('xdotool', ['getactivewindow', 'getwindowname'], { env: ambiente(id), timeout: 2000 }).then((r) => r.stdout.trim().replace(/ - (Chromium|Google Chrome)$/, ''), () => '');
    const nome = lido || t?.nome || '';
    titulos.set(id, { em: Date.now(), nome });
    return nome;
  }
  async function lista() {
    let ids; try { ids = await vivos(); } catch { return []; }      // sem systemd de usuário não há app aberto
    for (const m of [titulos, fotos]) for (const id of m.keys()) if (!ids.includes(id)) m.delete(id);
    return Promise.all(ids.map(async (id) => {
      let desde = null; try { desde = fs.statSync(path.join(pastaDe(id), 'tela')).mtimeMs; } catch { /* ainda abrindo */ }
      const app = ler(id, 'nome') || 'Navegador';
      return { id, app, nome: (desde && id !== DESKTOP && await titulo(id).catch(() => '')) || app, desde };
    }));
  }

  /** O que abrir: { nome, nomePerfil, marca, comando }. */
  function montar(b, n, ids) {
    // o menor perfil livre daquele tipo, e não o número da vaga: senão, com outro app na vaga 1, o navegador abriria sem os logins
    const usados = new Set(ids.map((id) => ler(id, 'perfil') || `navegador-${id.slice(2)}`));
    const livre = (tipo) => { let k = 1; while (usados.has(`${tipo}-${k}`)) k++; return `${tipo}-${k}`; };
    if (b.programa !== undefined) {
      const p = programas().find((x) => x.id === b.programa); if (!p) recusar('Este programa não está mais instalado.');
      const nomePerfil = livre(p.id.replace(/[^\w.-]/g, '_'));
      return { nome: p.nome, nomePerfil, ...comoAbrir(p, path.join(PERFIS, nomePerfil), dbusDoApp(pastaDe('a:' + n), path.join(aqui, 'deploy/dbus-app.conf')), PREFIXO === 'mosaico-app' ? 'mosaico' : PREFIXO) };
    }
    // arquivo: só chega aqui depois de o servidor conferir que está na pasta de projetos
    const url = b.arquivo ? pathToFileURL(b.arquivo).href : endereco(b.endereco);
    if (url === null) recusar('Endereço inválido. Use um site, como inema.club.');
    const programa = (process.env.MOSAICO_NAVEGADOR ? [process.env.MOSAICO_NAVEGADOR] : NAVEGADORES).map(noCaminho).find(Boolean);
    if (!programa) recusar('Falta o Chromium ou o Google Chrome nesta máquina.');
    // um perfil por vaga: dois navegadores no mesmo perfil abririam na mesma tela. O do snap só grava dentro da pasta dele.
    const snap = programa.startsWith('/snap/') && path.basename(programa);
    const nomePerfil = livre('navegador'), perfil = path.join(process.env.MOSAICO_PERFIS || (snap ? path.join(homedir(), `snap/${snap}/common/mosaico`) : PERFIS), nomePerfil);
    fs.mkdirSync(perfil, { recursive: true, mode: 0o700 });
    const marca = `--user-data-dir=${perfil}`;
    const args = [marca, '--no-first-run', '--no-default-browser-check', '--hide-crash-restore-bubble', '--password-store=basic', '--disable-gpu', '--mute-audio', '--start-maximized', ...(url ? [url] : [])];
    return { nome: 'Navegador', nomePerfil, marca, comando: (snap && noSnap(snap, args)) || ['env', 'DBUS_SESSION_BUS_ADDRESS=disabled:', programa, ...args] };
  }
  function faltando(lista) {
    const falta = lista.filter((p) => !noCaminho(p === 'xvfb' ? 'Xvfb' : p === 'dbus' ? 'dbus-run-session' : p));
    if (falta.length) recusar(`Falta instalar nesta máquina: sudo apt install ${falta.join(' ')}`);
  }
  /** Pasta limpa, serviço no ar e espera pela tela. */
  async function subir(id, nome, props, comando, arquivos = {}) {
    const pasta = pastaDe(id); fs.mkdirSync(pasta, { recursive: true, mode: 0o700 });
    for (const f of ['vnc', 'tela', 'x', 'numero', 'comando']) fs.rmSync(path.join(pasta, f), { force: true });   // sobra de uma queda
    fs.writeFileSync(path.join(pasta, 'nome'), nome); for (const [f, c] of Object.entries(arquivos)) fs.writeFileSync(path.join(pasta, f), c, { mode: 0o600 });
    await roda('systemd-run', ['--user', '--quiet', '--collect', `--unit=${unidade(id)}`, ...props, ...comando], { timeout: 10000 });
    for (let i = 0; i < 250; i++) { if (fs.existsSync(socketDe(id)) && fs.existsSync(path.join(pasta, 'tela'))) return { id }; await espera(100); }
    await encerrar(id);
    return recusar('Não abriu a tempo. Tente de novo.');
  }
  async function criar(b, maximo) {
    faltando(PRECISA);
    const ids = (await vivos()).filter((x) => x !== DESKTOP);
    if (ids.length >= maximo) recusar(`O máximo de apps abertos é ${maximo}. Feche um, ou aumente o máximo em Personalizar.`);
    const ocupadas = await vivos(true); let n = 1; while (ocupadas.includes('a:' + n)) n++;
    if (n > 20) recusar('As vagas ainda estão sendo limpas. Tente de novo em instantes.');
    const id = 'a:' + n, { nome, nomePerfil, marca, comando } = montar(b, n, ids);
    const r = await subir(id, nome, ['-p', 'KillMode=mixed', '-p', 'TimeoutStopSec=8', '-p', `MemoryMax=${MEMORIA}`, `--setenv=PATH=${process.env.PATH}:/snap/bin`, `--setenv=MOSAICO_APP_MEMORIA=${MEMORIA}`],
      ['bash', path.join(aqui, 'deploy/app.sh'), pastaDe(id), TAMANHO], { perfil: nomePerfil, comando: [marca, ...comando].join('\0') + '\0' });
    // app que não mostra janela não pode virar um cartão vazio. O navegador ganha pouco tempo: a janela dele vem sempre.
    let tem = false;
    for (const fim = Date.now() + (b.programa ? ESPERA : 1500); !tem && Date.now() < fim; await espera(250)) {
      tem = await roda('xdotool', ['search', '--onlyvisible', '--name', '.'], { env: ambiente(id), timeout: 2000 }).then((x) => !!x.stdout.trim(), () => false);
      if (!tem && !(await vivos()).includes(id)) recusar(`${nome} fechou sem abrir nenhuma janela.`);
    }
    if (b.programa && !tem) { await encerrar(id); recusar(`${nome} não mostrou nenhuma janela. Fechei para liberar a vaga.`); }
    if (b.programa) { const u = usos(); u[b.programa] = (u[b.programa] || 0) + 1; fs.writeFileSync(arqUsos, JSON.stringify(u)); }
    return r;
  }
  const arqUsos = path.join(estado, 'apps-usos.json');
  const usos = () => { try { return JSON.parse(fs.readFileSync(arqUsos, 'utf8')); } catch { return {}; } };
  /** O menu de programas: os mais usados vêm marcados. */
  const menu = () => { const u = usos(); return { programas: programas().map(({ id, nome, sobre, icone: i }) => ({ id, nome, sobre, icone: !!icone(i), usos: u[id] || 0 })), desktop: !!desktop() }; };
  const iconeDe = (id) => { const p = programas().find((x) => x.id === id); return p ? icone(p.icone) : null; };

  /** Espelho do desktop que a pessoa já usa. Parar o espelho não fecha nada lá. */
  async function espelhar() {
    faltando(['x11vnc', 'xclip', 'ffmpeg']);
    if ((await vivos()).includes(DESKTOP)) return { id: DESKTOP };
    const d = desktop(); if (!d) recusar('Nenhum desktop aberto nesta máquina, ou há mais de um. Entre pelo RDP; com mais de um, diga qual em MOSAICO_DESKTOP.');
    const auth = d.XAUTHORITY || path.join(homedir(), '.Xauthority');
    return subir(DESKTOP, 'Desktop', ['-p', 'MemoryMax=1G'], ['x11vnc', '-display', d.DISPLAY, '-auth', auth, '-unixsock', socketDe(DESKTOP), '-rfbport', '0', '-forever', '-shared', '-nopw', '-nosel', '-onetile', '-quiet'], { tela: d.DISPLAY, auth });
  }
  // um pedido por vez: dois cliques juntos não passam do máximo nem pegam a mesma vaga
  let vez = Promise.resolve();
  const novo = (b, maximo) => { const r = vez.then(() => criar(b, maximo)); vez = r.catch(() => {}); return r; };

  async function encerrar(id) {
    if (!ehApp(id)) recusar('Este app não está mais aberto.');
    if ((await vivos()).includes(id)) await roda('systemctl', ['--user', 'stop', unidade(id)], { timeout: 15000 });
    // sem estes, foto e copiar param junto: o desktop espelhado continua vivo, mas não por aqui
    for (const f of ['tela', 'auth', 'x', 'vnc']) fs.rmSync(path.join(pastaDe(id), f), { force: true });
    fotos.delete(id); titulos.delete(id);
    return {};
  }

  /** O desktop continua vivo sem o espelho: foto e copiar só com ele ligado. */
  const espelhoVivo = async (id) => { if (id === DESKTOP && !(await vivos()).includes(id)) recusar('O desktop não está mais sendo mostrado.'); };
  /** Retrato pequeno para a grade: no máximo um a cada 8 s por app, por mais aparelhos que peçam. */
  function foto(id) {
    const f = fotos.get(id);
    if (f && Date.now() - f.em < 8000) return f.p;
    const p = espelhoVivo(id).then(() => { const env = ambiente(id); return roda('ffmpeg', ['-loglevel', 'error', '-f', 'x11grab', '-draw_mouse', '0', '-i', env.DISPLAY, '-frames:v', '1', '-vf', 'scale=720:-1', '-q:v', '5', '-f', 'mjpeg', '-'],
      { env, encoding: 'buffer', timeout: 5000, maxBuffer: 4e6 }); }).then((r) => r.stdout);
    p.catch(() => fotos.delete(id)); fotos.set(id, { em: Date.now(), p });
    return p;
  }
  // copiar e colar vão pelo xclip: o x11vnc só leva letras latinas e nem sempre entrega
  const ambienteOk = (id) => { try { if (ehApp(id)) return ambiente(id); } catch { /* fechou */ } return recusar('Este app não está mais aberto.'); };
  async function colar({ id, texto }) {
    if (typeof texto !== 'string' || !texto) recusar('Nada para colar.');
    await espelhoVivo(id); const env = ambienteOk(id);
    const cod = await new Promise((ok) => {              // o xclip fica no fundo segurando o texto; espero só o primeiro processo
      const p = spawn('xclip', ['-selection', 'clipboard'], { env, stdio: ['pipe', 'ignore', 'ignore'], timeout: 5000 });
      p.on('error', () => ok(1)).on('exit', ok); p.stdin.on('error', () => {}); p.stdin.end(texto);
    });
    // o xclip pode sair antes de o texto valer: a tecla de colar só vai depois de ele estar lá
    for (let i = 0; cod === 0 && i < 20; i++) { if ((await copiado({ id })).texto === texto) return {}; await espera(25); }
    return recusar('Não consegui colar neste app.');
  }
  const copiado = async ({ id }) => (await espelhoVivo(id), { texto: await roda('xclip', ['-o', '-selection', 'clipboard'], { env: ambienteOk(id), timeout: 3000, maxBuffer: 2e6 }).then((r) => r.stdout, () => '') });
  return { lista, novo, espelhar: () => { const r = vez.then(espelhar); vez = r.catch(() => {}); return r; }, menu, iconeDe, encerrar, foto, socketDe, colar, copiado };
}
