// Apps gráficos: cada um numa tela virtual, num serviço próprio do systemd. A lista vem do systemd, e não da memória daqui.
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const roda = promisify(execFile), aqui = path.dirname(fileURLToPath(import.meta.url));
const PREFIXO = process.env.MOSAICO_APPS || 'mosaico-app', TAMANHO = '1440x900', MEMORIA = process.env.MOSAICO_APP_MEMORIA || '4G';
export const ehApp = (id) => typeof id === 'string' && /^a:([1-9]|1\d|20)$/.test(id);
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const noCaminho = (p) => (p.includes('/') ? [p] : [...(process.env.PATH || '').split(':'), '/snap/bin'].map((d) => path.join(d, p)))
  .find((f) => { try { fs.accessSync(f, fs.constants.X_OK); return true; } catch { return false; } });
const NAVEGADORES = ['chromium', 'chromium-browser', 'google-chrome', 'google-chrome-stable'];
const PRECISA = ['xvfb', 'x11vnc', 'openbox', 'xdotool', 'xauth', 'xclip', 'ffmpeg'];   // nomes dos pacotes

/** Endereço digitado pela pessoa: só http e https; sem o começo, vale https (http nesta máquina). null = inválido. */
export function endereco(v) {
  if (v === undefined || v === '') return '';
  if (typeof v !== 'string' || v.length > 2000) return null;
  const t = v.trim(); if (!t) return '';
  const cheio = /^[a-z][a-z\d+.-]*:\/\//i.test(t) ? t : `${/^(localhost|127\.)/.test(t) ? 'http' : 'https'}://${t}`;
  try { const u = new URL(cheio); return /^https?:$/.test(u.protocol) && !/\s/.test(t) ? u.href : null; } catch { return null; }
}

export function criarApps(estado, recusar) {
  const pastaDe = (id) => path.join(estado, 'apps', id.slice(2)), unidade = (id) => `${PREFIXO}-${id.slice(2)}.service`;
  const socketDe = (id) => path.join(pastaDe(id), 'vnc');
  const ambiente = (id) => ({ ...process.env, DISPLAY: fs.readFileSync(path.join(pastaDe(id), 'tela'), 'utf8').trim(), XAUTHORITY: path.join(pastaDe(id), 'x') });
  const titulos = new Map(), fotos = new Map();

  async function vivos() {
    const { stdout } = await roda('systemctl', ['--user', 'list-units', '--plain', '--no-legend', '--state=active,activating,deactivating', `${PREFIXO}-*.service`], { timeout: 5000 });
    return stdout.split('\n').map((l) => 'a:' + l.trim().split(/\s+/)[0].slice(PREFIXO.length + 1, -8)).filter(ehApp).sort((a, b) => a.slice(2) - b.slice(2));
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
      return { id, app: 'Navegador', nome: (desde && await titulo(id).catch(() => '')) || 'Navegador', desde };
    }));
  }

  async function criar(b, maximo) {
    const url = endereco(b.endereco);
    if (url === null) recusar('Endereço inválido. Use um site, como inema.club.');
    const falta = PRECISA.filter((p) => !noCaminho(p === 'xvfb' ? 'Xvfb' : p));
    if (falta.length) recusar(`Falta instalar nesta máquina: sudo apt install ${falta.join(' ')}`);
    const programa = (process.env.MOSAICO_NAVEGADOR ? [process.env.MOSAICO_NAVEGADOR] : NAVEGADORES).map(noCaminho).find(Boolean);
    if (!programa) recusar('Falta o Chromium ou o Google Chrome nesta máquina.');
    const ids = await vivos();
    if (ids.length >= maximo) recusar(`O máximo de apps abertos é ${maximo}. Feche um, ou aumente o máximo em Personalizar.`);
    let n = 1; while (ids.includes('a:' + n)) n++;
    const id = 'a:' + n, pasta = pastaDe(id);
    // um perfil por vaga: dois navegadores no mesmo perfil abririam na mesma tela. O do snap só grava dentro da pasta dele.
    const perfis = process.env.MOSAICO_PERFIS || path.join(homedir(), programa.startsWith('/snap/') ? `snap/${path.basename(programa)}/common/mosaico` : '.local/share/mosaico-terminais');
    fs.mkdirSync(pasta, { recursive: true, mode: 0o700 });
    for (const f of ['vnc', 'tela', 'x', 'numero']) fs.rmSync(path.join(pasta, f), { force: true });   // sobra de uma queda
    await roda('systemd-run', ['--user', '--quiet', '--collect', `--unit=${unidade(id)}`, '-p', 'KillMode=mixed', '-p', 'TimeoutStopSec=8', '-p', `MemoryMax=${MEMORIA}`,
      `--setenv=PATH=${process.env.PATH}:/snap/bin`, `--setenv=MOSAICO_APP_MEMORIA=${MEMORIA}`,
      'bash', path.join(aqui, 'deploy/app.sh'), pasta, path.join(perfis, `navegador-${n}`), TAMANHO, programa, ...(url ? [url] : [])], { timeout: 10000 });
    for (let i = 0; i < 100; i++) { if (fs.existsSync(socketDe(id)) && fs.existsSync(path.join(pasta, 'tela'))) return { id }; await espera(100); }
    await encerrar(id);
    return recusar('O app não abriu a tempo. Tente de novo.');
  }
  // um pedido por vez: dois cliques juntos não passam do máximo nem pegam a mesma vaga
  let vez = Promise.resolve();
  const novo = (b, maximo) => { const r = vez.then(() => criar(b, maximo)); vez = r.catch(() => {}); return r; };

  async function encerrar(id) {
    if (!ehApp(id)) recusar('Este app não está mais aberto.');
    if ((await vivos()).includes(id)) await roda('systemctl', ['--user', 'stop', unidade(id)], { timeout: 15000 });
    return {};
  }

  /** Retrato pequeno para a grade: no máximo um a cada 8 s por app, por mais aparelhos que peçam. */
  function foto(id) {
    const f = fotos.get(id);
    if (f && Date.now() - f.em < 8000) return f.p;
    const env = ambiente(id);
    const p = roda('ffmpeg', ['-loglevel', 'error', '-f', 'x11grab', '-draw_mouse', '0', '-video_size', TAMANHO, '-i', env.DISPLAY, '-frames:v', '1', '-vf', 'scale=720:-1', '-q:v', '5', '-f', 'mjpeg', '-'],
      { env, encoding: 'buffer', timeout: 5000, maxBuffer: 4e6 }).then((r) => r.stdout);
    p.catch(() => fotos.delete(id)); fotos.set(id, { em: Date.now(), p });
    return p;
  }
  // copiar e colar vão pelo xclip: o x11vnc só leva letras latinas e nem sempre entrega
  const ambienteOk = (id) => { try { if (ehApp(id)) return ambiente(id); } catch { /* fechou */ } return recusar('Este app não está mais aberto.'); };
  async function colar({ id, texto }) {
    if (typeof texto !== 'string' || !texto) recusar('Nada para colar.');
    const env = ambienteOk(id);
    const cod = await new Promise((ok) => {              // o xclip fica no fundo segurando o texto; espero só o primeiro processo
      const p = spawn('xclip', ['-selection', 'clipboard'], { env, stdio: ['pipe', 'ignore', 'ignore'], timeout: 5000 });
      p.on('error', () => ok(1)).on('exit', ok); p.stdin.on('error', () => {}); p.stdin.end(texto);
    });
    // o xclip pode sair antes de o texto valer: a tecla de colar só vai depois de ele estar lá
    for (let i = 0; cod === 0 && i < 20; i++) { if ((await copiado({ id })).texto === texto) return {}; await espera(25); }
    return recusar('Não consegui colar neste app.');
  }
  const copiado = async ({ id }) => ({ texto: await roda('xclip', ['-o', '-selection', 'clipboard'], { env: ambienteOk(id), timeout: 3000, maxBuffer: 2e6 }).then((r) => r.stdout, () => '') });
  return { lista, novo, encerrar, foto, socketDe, colar, copiado };
}
