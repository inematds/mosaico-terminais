// A tela de arquivos: listar, ver, baixar e enviar, só dentro da pasta de projetos. Não apaga nem substitui nada.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';

const LIMITE = 1024 ** 3, LIMITE_TEXTO = 1024 * 1024;
const TIPOS = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', svg: 'image/svg+xml', mp4: 'video/mp4', webm: 'video/webm', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', m4a: 'audio/mp4', pdf: 'application/pdf' };
const ext = (f) => path.extname(f).slice(1).toLowerCase();
const tipoDe = (f) => { const t = TIPOS[ext(f)]; return ext(f) === 'pdf' ? 'pdf' : t ? t.split('/')[0] : /^(md|markdown)$/.test(ext(f)) ? 'md' : /^html?$/.test(ext(f)) ? 'html' : 'texto'; };

export function criarArquivos(raizDada, recusar) {
  let raiz = path.resolve(raizDada);
  /** Caminho de verdade, já sem atalhos, garantido dentro da raiz e sem nada oculto (.env, .git, .state). */
  function dentro(rel) {
    if (typeof rel !== 'string' || rel.length > 4000 || rel.includes('\0')) recusar('Caminho inválido.');
    try { raiz = fs.realpathSync(raizDada); } catch { recusar(`A pasta de projetos (${raizDada}) não existe.`); }   // pode ser criada depois
    let real; try { real = fs.realpathSync(path.resolve(raiz, rel)); } catch { return recusar('Este arquivo não existe mais.'); }
    const r = path.relative(raiz, real);
    if (r === '..' || r.startsWith('../') || path.isAbsolute(r)) recusar('Fica fora da pasta de projetos, e o Mosaico só mostra o que está nela.');
    if (r.split('/').some((p) => p.startsWith('.'))) recusar('É um arquivo oculto, e o Mosaico não mostra esses.');
    return real;
  }
  const curto = (real) => path.relative(raiz, real);
  /** Abre e confere pelo descritor: se trocarem uma pasta por atalho no meio do caminho, o arquivo de fora não sai. */
  function abrirDentro(real, modo) {
    const fd = fs.openSync(real, modo, 0o644), r = path.relative(raiz, fs.readlinkSync(`/proc/self/fd/${fd}`));
    if (r === '..' || r.startsWith('../') || r.split('/').some((p) => p.startsWith('.'))) { fs.closeSync(fd); recusar('Fica fora da pasta de projetos.'); }
    return fd;
  }
  // atalho para fora ou para oculto nem aparece
  const item = (pasta, nome) => { try { const f = path.join(pasta, nome); if (fs.lstatSync(f).isSymbolicLink()) dentro(f); const s = fs.statSync(f); return { nome, pasta: s.isDirectory(), tam: s.size, em: s.mtimeMs }; } catch { return null; } };

  function listar(em) {
    const pasta = dentro(em || ''); if (!fs.statSync(pasta).isDirectory()) recusar('Isto não é uma pasta.');
    const itens = fs.readdirSync(pasta).filter((n) => !n.startsWith('.')).map((n) => item(pasta, n)).filter(Boolean);
    // na raiz, o projeto mexido por último vem primeiro; nas outras, pastas antes e em ordem alfabética
    itens.sort(pasta === raiz ? (a, b) => b.pasta - a.pasta || b.em - a.em : (a, b) => b.pasta - a.pasta || a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }));
    return { em: curto(pasta), total: itens.length, itens: itens.slice(0, 2000) };
  }
  /** Procura pelo nome, daqui para baixo, por no máximo 5 s. */
  function buscar(em, q) {
    const pasta = dentro(em || ''); if (typeof q !== 'string' || q.trim().length < 2 || q.length > 100) recusar('Escreva pelo menos 2 letras.');
    const nome = `*${q.trim().replace(/[\\*?[\]]/g, '\\$&')}*`;
    return new Promise((ok) => {
      execFile('find', [pasta, '-maxdepth', '8', '(', '-name', '.?*', '-o', '-name', 'node_modules', ')', '-prune', '-o', '-iname', nome, '-print'], { timeout: 5000, maxBuffer: 5e6 }, (e, saida) => {
        const l = (saida || '').split('\n').filter((x) => x && x !== pasta).slice(0, 3000).map((f) => { const i = item(path.dirname(f), path.basename(f)); return i && { ...i, nome: path.relative(pasta, f) }; }).filter(Boolean);
        ok({ em: curto(pasta), total: l.length, parcial: !!e?.killed, itens: l.slice(0, 300) });
      });
    });
  }
  function ver(rel) {
    const f = dentro(rel), s = fs.statSync(f); if (s.isDirectory()) return { pasta: true, em: curto(f) };
    if (!s.isFile()) recusar('Isto não é um arquivo comum.');
    const r = { em: curto(f), inteiro: f, tam: s.size, tipo: tipoDe(f) };
    if (!['texto', 'md', 'html'].includes(r.tipo)) return r;
    const n = Math.min(s.size, LIMITE_TEXTO), b = Buffer.alloc(n), fd = abrirDentro(f, 'r'); try { fs.readSync(fd, b, 0, n, 0); } finally { fs.closeSync(fd); }
    if (b.subarray(0, 8000).includes(0)) return { ...r, tipo: 'outro' };
    return { ...r, texto: b.toString('utf8'), cortado: s.size > n };
  }
  /**
   * O arquivo em si. Uma página ou SVG daqui não pode rodar como se fosse o Mosaico (mandaria nos terminais):
   * só imagem, som, vídeo e PDF abrem; o resto é sempre baixado, e tudo vai com a CSP fechada.
   */
  function entregar(req, res, rel, baixar) {
    const f = dentro(rel); if (!fs.statSync(f).isFile()) recusar('Isto não é um arquivo comum.');
    const fd = abrirDentro(f, 'r'), s = fs.fstatSync(fd);             // o tamanho é o do arquivo aberto: ele pode ser salvo de novo agora
    const tipo = TIPOS[ext(f)], abre = tipo && !baixar;
    const cab = { 'Content-Type': abre ? tipo : 'application/octet-stream', 'Cache-Control': 'no-store', 'Accept-Ranges': 'bytes',
      'Content-Security-Policy': `default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'${tipo === 'application/pdf' ? '' : '; sandbox'}`,
      'Content-Disposition': `${abre ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(path.basename(f)).replace(/['()*]/g, (c) => '%' + c.charCodeAt(0).toString(16))}` };
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || ''); let de = 0, ate = s.size - 1, cod = 200;
    if (m && (m[1] || m[2]) && s.size) {
      if (m[1]) { de = Number(m[1]); if (m[2]) ate = Math.min(ate, Number(m[2])); } else de = Math.max(0, s.size - Number(m[2]));
      if (de > ate) { fs.closeSync(fd); res.writeHead(416, { 'Content-Range': `bytes */${s.size}` }); return res.end(); }
      cod = 206; cab['Content-Range'] = `bytes ${de}-${ate}/${s.size}`;
    }
    res.writeHead(cod, { ...cab, 'Content-Length': s.size ? ate - de + 1 : 0 });
    if (!s.size) { fs.closeSync(fd); return res.end(); }
    return pipeline(fs.createReadStream(null, { fd, start: de, end: ate }), res).catch(() => {});   // a pessoa fechou no meio
  }
  async function receber(req, em, nome) {
    try { return await gravar(req, em, nome); } catch (e) { req.resume(); throw e; }   // lê o resto para a resposta chegar
  }
  async function gravar(req, em, nome) {
    const pasta = dentro(em || ''); if (!fs.statSync(pasta).isDirectory()) recusar('Isto não é uma pasta.');
    const limpo = String(nome ?? '').normalize('NFC');
    if (!limpo || limpo.length > 200 || /[/\\\x00-\x1f]/.test(limpo) || limpo.startsWith('.')) recusar('Nome de arquivo inválido.');
    if (Number(req.headers['content-length']) > LIMITE) recusar('Arquivo grande demais: o limite é 1 GB.');
    // pela pasta já aberta e conferida: trocá-la no meio do envio não leva o arquivo para outro lugar
    const pai = abrirDentro(pasta, 'r'), alvo = `/proc/self/fd/${pai}/${limpo}`; let n = 0, fd;
    try { fd = fs.openSync(alvo, 'wx', 0o644); } catch (e) { fs.closeSync(pai); recusar(e.code === 'EEXIST' ? `Já existe “${limpo}” nesta pasta. Não substituí.` : `Não consegui gravar (${e.code}).`); }
    try {
      await pipeline(req, new Transform({ transform(p, _, ok) { n += p.length; ok(n > LIMITE ? new Error('grande') : null, p); } }), fs.createWriteStream(null, { fd }));
    } catch { fs.rmSync(alvo, { force: true }); recusar('O envio parou no meio. Nada foi guardado.'); } finally { fs.closeSync(pai); }
    return { em: curto(path.join(pasta, limpo)) };
  }
  /** Um caminho clicado num terminal: tenta as pastas dele, na ordem, e devolve o primeiro que existe. */
  function achar(texto, pastas) {
    if (typeof texto !== 'string' || !texto || texto.length > 4000 || texto.includes('\0')) recusar('Caminho inválido.');
    let t = texto; if (t.startsWith('file://')) { try { t = decodeURIComponent(new URL(t).pathname); } catch { recusar('Caminho inválido.'); } }
    t = t.replace(/^~(?=\/|$)/, homedir());
    const semLinha = t.replace(/:\d+(:\d+)?$/, '');
    for (const v of new Set([t, semLinha])) for (const p of path.isAbsolute(v) ? ['/'] : [...pastas.filter(Boolean), raiz]) {
      const f = path.resolve(p, v); if (fs.existsSync(f)) return { em: curto(dentro(f)) };
    }
    return recusar(`Não achei “${texto}” nas pastas deste terminal.`);
  }
  return { listar, buscar, ver, entregar, receber, achar, dentro };
}
