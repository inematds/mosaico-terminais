// Os programas do menu da máquina (arquivos .desktop) e como abrir cada um numa tela virtual.
import fs from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

const casa = homedir();
const PASTAS = () => (process.env.MOSAICO_PROGRAMAS ? [process.env.MOSAICO_PROGRAMAS] : [path.join(casa, '.local/share/applications'), '/usr/local/share/applications', '/usr/share/applications', '/var/lib/snapd/desktop/applications', '/var/lib/flatpak/exports/share/applications']);
// ajustes do sistema, terminal (já existe aqui) e som ficam de fora: não servem ou não funcionam numa tela à parte
const FORA = ['Settings', 'System', 'TerminalEmulator', 'PackageManager', 'RemoteAccess', 'AudioVideo'];
const FORA_ID = /^(chromium_|google-chrome|chromium|electron$|nsight$|nvvp$|nvidia-dgx-dashboard$|org\.gnome\.(Screenshot|Extensions|Terminal))/;

/** Só o grupo [Desktop Entry] de um .desktop. */
export function lerEntrada(texto) {
  const d = {}; let dentro = false;
  for (const l of texto.split('\n')) {
    if (l.startsWith('[')) { if (dentro) break; dentro = l.trim() === '[Desktop Entry]'; continue; }
    const i = l.indexOf('='); if (dentro && i > 0 && l[0] !== '#') d[l.slice(0, i).trim()] = l.slice(i + 1).trim();
  }
  return d;
}
/** A linha Exec em pedaços, sem os códigos de arquivo (%U, %f). */
export function separarExec(linha) {
  const out = []; let atual = null, aspas = false;
  for (let i = 0; i < linha.length; i++) {
    const c = linha[i];
    if (c === '\\' && aspas && i + 1 < linha.length) { atual += linha[++i]; continue; }
    if (c === '"') { aspas = !aspas; atual ??= ''; continue; }
    if (/\s/.test(c) && !aspas) { if (atual !== null) out.push(atual); atual = null; continue; }
    atual = (atual ?? '') + c;
  }
  if (atual !== null) out.push(atual);
  return out.filter((p) => !/^%[a-zA-Z]$/.test(p)).map((p) => p.replaceAll('%%', '%'));
}

let guardado = { em: 0, l: [] };
export function programas() {
  if (Date.now() - guardado.em < 60_000) return guardado.l;
  const vistos = new Map();
  for (const pasta of PASTAS()) {
    let nomes = []; try { nomes = fs.readdirSync(pasta).filter((n) => n.endsWith('.desktop')); } catch { continue; }
    for (const arq of nomes) {
      const id = arq.slice(0, -8); if (vistos.has(id)) continue;                       // o da pessoa vence o do sistema
      let d; try { d = lerEntrada(fs.readFileSync(path.join(pasta, arq), 'utf8')); } catch { continue; }
      vistos.set(id, null);
      const cat = (d.Categories || '').split(';'), exec = separarExec(d.Exec || '');
      if (d.Type !== 'Application' || !d.Name || !exec.length || exec[0].endsWith('/false') || /true/i.test(`${d.NoDisplay}${d.Hidden}${d.Terminal}`)) continue;
      if (FORA_ID.test(id) || cat.some((c) => FORA.includes(c))) continue;
      vistos.set(id, { id, nome: d['Name[pt_BR]'] || d['Name[pt]'] || d.Name, sobre: d['Comment[pt_BR]'] || d['GenericName[pt_BR]'] || d.Comment || d.GenericName || '', icone: d.Icon || '', exec, pasta: d.Path || '' });
    }
  }
  guardado = { em: Date.now(), l: [...vistos.values()].filter(Boolean).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')) };
  return guardado.l;
}

/** O arquivo do ícone, ou null. */
export function icone(nome) {
  if (!nome) return null;
  const serve = (f) => /\.(png|svg)$/.test(f) && fs.existsSync(f);
  if (path.isAbsolute(nome)) return serve(nome) ? nome : null;
  if (nome.includes('/')) return null;
  for (const tema of [path.join(casa, '.local/share/icons/hicolor'), '/usr/share/icons/hicolor', '/usr/share/icons/Yaru', '/usr/share/icons/Humanity'])
    for (const t of ['scalable/apps', '256x256/apps', '128x128/apps', '64x64/apps', '48x48/apps', 'apps/64', 'apps/48']) for (const e of ['.svg', '.png']) { const f = path.join(tema, t, nome + e); if (serve(f)) return f; }
  for (const e of ['.png', '.svg']) if (serve(`/usr/share/pixmaps/${nome}${e}`)) return `/usr/share/pixmaps/${nome}${e}`;
  return null;
}

/** Comando de dentro de um snap: "command:" do programa no snap.yaml. */
function comandoDoSnap(nome) {
  const [snap, app = snap] = nome.split('.');
  let y; try { y = fs.readFileSync(`/snap/${snap}/current/meta/snap.yaml`, 'utf8'); } catch { return null; }
  const linhas = y.split('\n'), i = linhas.findIndex((l) => l === 'apps:'); let dentro = false;
  for (const l of i < 0 ? [] : linhas.slice(i + 1)) {
    if (/^\S/.test(l)) break;
    const a = /^ {2}(\S+):\s*$/.exec(l); if (a) { dentro = a[1] === app; continue; }
    const c = dentro && /^ {4}command:\s*(.+?)\s*$/.exec(l); if (c) return c[1].replace(/^(['"])(.*)\1$/, '$2');
  }
  return null;
}
/**
 * Snap: precisa do D-Bus da sessão para começar, mas por ele as janelas de arquivo abririam no desktop (RDP).
 * Então o corte é feito já dentro do snap.
 */
export function noSnap(nome, args) {
  const c = comandoDoSnap(nome);
  return c ? ['snap', 'run', '--shell', nome, '-c', `export DBUS_SESSION_BUS_ADDRESS=disabled:; exec "$SNAP"/${c} "$@"`, nome, ...args] : null;
}
// dentro de um D-Bus só dele, o programa não acha a cópia já aberta no desktop e abre aqui.
// Alguns comandos só acordam o programa e saem: enquanto houver janela, o app continua.
const VIGIA = 'tem() { xdotool search --onlyvisible --name . >/dev/null 2>&1; }; "$@" & wait $!; for _ in 1 2 3 4 5; do tem && break; sleep 1; done; while tem; do sleep 2; done';

/** A configuração do D-Bus do app, escrita na pasta dele. */
export function dbusDoApp(pasta, modelo) {
  const servicos = path.join(pasta, 'servicos'), conf = path.join(pasta, 'dbus.conf');
  fs.mkdirSync(servicos, { recursive: true, mode: 0o700 });
  for (const s of ['ca.desrt.dconf', 'org.gtk.vfs.Daemon', 'org.gtk.vfs.Metadata']) try { fs.copyFileSync(`/usr/share/dbus-1/services/${s}.service`, path.join(servicos, s + '.service')); } catch { /* não instalado: o app abre sem ele */ }
  fs.writeFileSync(conf, fs.readFileSync(modelo, 'utf8').replace('@SERVICOS@', servicos.replaceAll('&', '&amp;').replaceAll('<', '&lt;')));
  return conf;
}

/** { marca, comando } para o deploy/app.sh. */
export function comoAbrir(p, perfil, dbus, pastaSnap = 'mosaico') {
  const [prog, ...resto] = p.exec, base = path.basename(prog);
  if (path.dirname(prog) === '/snap/bin' || (base === 'env' && resto.some((r) => r.startsWith('/snap/bin/')))) {
    const alvo = base === 'env' ? path.basename(resto.find((r) => r.startsWith('/snap/bin/'))) : base, meu = alvo === 'firefox';
    const proprio = path.join(casa, 'snap', alvo, 'common', pastaSnap, path.basename(perfil));
    const args = meu ? ['--no-remote', '--profile', proprio] : base === 'env' ? [] : resto;
    if (meu) fs.mkdirSync(proprio, { recursive: true, mode: 0o700 });
    return { marca: meu ? `--profile ${proprio}` : '', comando: noSnap(alvo, args) ?? [prog, ...resto] };
  }
  // o LibreOffice acha a cópia aberta pelo perfil, e não pelo D-Bus
  const args = /^(libreoffice|soffice)$/.test(base) ? [`-env:UserInstallation=file://${encodeURI(perfil)}`, ...resto] : resto;
  return { marca: '', comando: ['env', 'GVFS_DISABLE_FUSE=1', 'dbus-run-session', `--config-file=${dbus}`, '--', 'env', 'GTK_USE_PORTAL=0', 'bash', '-c', VIGIA, 'app', prog, ...args] };
}
