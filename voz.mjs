// A voz do Ouvir: o Piper, instalado nesta máquina, gera um áudio só, que o navegador toca enquanto é feito.
// Sem GPU, sem internet. Sem o Piper instalado, a página usa a voz do navegador.
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';

const VALE = 10 * 60_000, GUARDA = 6, JUNTOS = 3;
const aqui = import.meta.dirname;

/** Como chamar a voz, ou null se faltar alguma peça. MOSAICO_VOZ aponta outro modelo do Piper; "navegador" desliga. */
export function acharPiper(env = process.env, casa = homedir()) {
  if (env.MOSAICO_VOZ === 'navegador') return null;
  const modelo = env.MOSAICO_VOZ || path.join(casa, '.local/share/piper/pt_BR-faber-medium.onnx');
  const pastas = [...(env.PATH || '').split(':'), path.join(casa, '.local/bin')].filter(Boolean), acha = (n) => pastas.map((p) => path.join(p, n)).find((f) => fs.existsSync(f));
  try {
    const taxa = JSON.parse(fs.readFileSync(modelo + '.json', 'utf8')).audio.sample_rate;
    const python = /^#!(\S*python\S*)\s*$/m.exec(fs.readFileSync(acha('piper'), 'utf8').split('\n')[0])?.[1];   // o Python em que o Piper foi instalado
    if (!python || !Number.isInteger(taxa) || !fs.existsSync(modelo) || !acha('ffmpeg')) return null;
    // fora do serviço, que tem pouca memória: a voz usa uns 350 MB por alguns segundos
    const cerca = acha('systemd-run') && env.XDG_RUNTIME_DIR ? ['systemd-run', '--user', '--scope', '--quiet', '--collect', '-p', 'MemoryMax=1G'] : [];
    return { comando: [...cerca, python, path.join(aqui, 'fala.py'), modelo], taxa };
  } catch { return null; }
}

export function criarVoz(achar = acharPiper) {
  const guardadas = new Map();
  /** Começa a gerar e devolve a chave do áudio; null quando não há Piper. */
  function preparar(itens, erro) {
    const p = achar(); if (!p) return null;
    for (const [k, a] of guardadas) if (a.fim && (Date.now() - a.em > VALE || guardadas.size >= GUARDA)) guardadas.delete(k);
    if ([...guardadas.values()].filter((a) => !a.fim).length >= JUNTOS) erro('Já há outros áudios sendo gerados. Tente em alguns segundos.');
    const chave = randomBytes(12).toString('hex'), a = { em: Date.now(), pedacos: [], marcas: [], fim: false, falhou: false, ouvintes: new Set() };
    a.pronto = new Promise((r) => { a.avisar = r; });
    const voz = spawn(p.comando[0], p.comando.slice(1), { stdio: ['pipe', 'pipe', 'pipe'] });
    const mp3 = spawn('ffmpeg', ['-v', 'error', '-probesize', '32', '-f', 's16le', '-ar', String(p.taxa), '-ac', '1', '-i', 'pipe:0', '-b:a', '64k', '-write_xing', '0', '-flush_packets', '1', '-f', 'mp3', 'pipe:1'], { stdio: ['pipe', 'pipe', 'inherit'] });
    let queixa = '';
    const acabou = (falhou) => {
      if (a.fim) return;
      a.fim = true; a.falhou = falhou; clearTimeout(teto); voz.kill('SIGKILL'); mp3.kill('SIGKILL');   // parado esperando som, o ffmpeg não atende ao pedido comum de sair
     
      if (falhou) console.error('voz:', queixa || 'parou no meio');
      for (const o of a.ouvintes) (falhou ? o.destroy() : o.end());
      a.ouvintes.clear(); a.avisar();
    };
    const teto = setTimeout(() => acabou(true), 180_000);
    let saida = null;                                       // como a voz terminou: um áudio cortado não pode passar por inteiro
    createInterface({ input: voz.stderr }).on('line', (l) => { const m = /^marca ([\d.]+)$/.exec(l); if (m) a.marcas.push(Number(m[1])); else queixa = l; });
    voz.on('error', (e) => { queixa = e.message; acabou(true); }); mp3.on('error', (e) => { queixa = e.message; acabou(true); });
    voz.stdin.on('error', () => {}); mp3.stdin.on('error', () => {});
    voz.stdout.pipe(mp3.stdin, { end: false });
    voz.on('close', (c) => { saida = c; if (c) acabou(true); else mp3.stdin.end(); });
    mp3.stdout.on('data', (d) => { a.pedacos.push(d); for (const o of a.ouvintes) o.write(d); });
    mp3.on('close', (c) => acabou(c !== 0 || saida !== 0));
    voz.stdin.end(JSON.stringify(itens));
    guardadas.set(chave, a);
    return chave;
  }
  /** Pronto: entrega inteiro, com avançar e voltar. Ainda gerando: manda o que há e o resto à medida que sai. */
  function entregar(req, res, chave) {
    const a = guardadas.get(chave), cab = { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' };
    if (!a || a.falhou) return false;
    if (!a.fim) {
      res.writeHead(200, cab); for (const p of a.pedacos) res.write(p);
      a.ouvintes.add(res); res.on('close', () => a.ouvintes.delete(res)); return true;
    }
    const tudo = Buffer.concat(a.pedacos), m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || ''), de = m ? Number(m[1]) : 0, ate = m?.[2] ? Math.min(Number(m[2]), tudo.length - 1) : tudo.length - 1;
    if (de > ate) { res.writeHead(416, { 'Content-Range': `bytes */${tudo.length}` }); res.end(); return true; }
    res.writeHead(m ? 206 : 200, { ...cab, 'Accept-Ranges': 'bytes', 'Content-Length': ate - de + 1, ...(m ? { 'Content-Range': `bytes ${de}-${ate}/${tudo.length}` } : {}) });
    res.end(tudo.subarray(de, ate + 1)); return true;
  }
  /** O segundo em que cada item começa; responde quando o áudio está inteiro, porque só aí dá para voltar. */
  async function marcas(chave) { const a = guardadas.get(chave); await a?.pronto; return a && !a.falhou ? a.marcas : null; }
  return { preparar, entregar, marcas };
}
