// Resumo de uma conversa que fechou, lido do histórico que o Claude guarda. Roda num processo à parte
// (node historico.mjs), porque há conversa de mais de 100 MB e o painel não pode parar para ler. Só leitura.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { pergunta } from './logica.mjs';

const DIAS = 30, ANTIGOS = 200, CABECA = 256 * 1024;
const curto = (t, n) => { const x = String(t ?? '').replace(/\s+/g, ' ').trim(); return x.length > n ? x.slice(0, n - 1).trimEnd() + '…' : x; };
const casaDe = (p) => p.replace(/^~(?=\/|$)/, homedir());
const textos = (c) => (typeof c === 'string' ? [c] : Array.isArray(c) ? c.filter((b) => b?.type === 'text' && typeof b.text === 'string').map((b) => b.text) : []);
const regex = (v) => { if (typeof v !== 'string' || !v || v.length > 500) return null; try { return new RegExp(v); } catch { return null; } };

/**
 * As etiquetas do dono: MOSAICO_ETIQUETAS aponta um JSON { "etiquetas": [{ nome, resultado | comando | arquivo + contem }], "vigias": "regex" }.
 * `resultado` procura na saída dos comandos, `comando` no que foi rodado, e `contem` num arquivo ({projeto} vira o nome dele).
 */
export function configEtiquetas(arquivo) {
  let g = {};
  if (arquivo) try { g = JSON.parse(fs.readFileSync(casaDe(arquivo), 'utf8')) ?? {}; } catch (e) { console.error(`MOSAICO_ETIQUETAS: ${e.message}`); }
  return {
    vigias: regex(g.vigias),
    etiquetas: (Array.isArray(g.etiquetas) ? g.etiquetas : []).filter((e) => typeof e?.nome === 'string' && /^[\p{L}\p{N} ._-]{1,20}$/u.test(e.nome)).slice(0, 12)
      .map((e) => ({ nome: e.nome, resultado: regex(e.resultado), comando: regex(e.comando), arquivo: typeof e.arquivo === 'string' && typeof e.contem === 'string' ? { em: casaDe(e.arquivo), contem: e.contem } : null })),
  };
}

const VIDEO = /\.(mp4|webm|mov)$/i, IMAGEM = /\.(png|jpe?g|webp|gif)$/i;
const SITE_VIDEO = /^(?:www\.|m\.)?(?:youtube\.com\/(?:watch|shorts\/|live\/|embed\/)|youtu\.be\/|vimeo\.com\/\d|tiktok\.com\/.+\/video\/|instagram\.com\/(?:reel|p)\/)/i;
/** Os links que servem para ver o resultado: vídeo, imagem e página publicada. O resto (documentação, buscas) fica de fora. */
export function linkDe(u) {
  let x; try { x = new URL(u); } catch { return null; }
  if (!/^https?:$/.test(x.protocol) || x.username || u.length > 400) return null;
  const sem = x.href.replace(/^https?:\/\//, '');
  const tipo = SITE_VIDEO.test(sem) || VIDEO.test(x.pathname) ? 'video' : IMAGEM.test(x.pathname) ? 'imagem' : /\.github\.io$/.test(x.hostname) && x.pathname.length > 1 ? 'pagina' : null;
  return tipo && { tipo, em: x.href };
}

/** Junta linha por linha, para não guardar a conversa na memória. */
export function criarResumo({ etiquetas = [], vigias: ehVigia = null } = {}, nomesVigias = new Set()) {
  const r = { nome: null, pasta: null, modelo: null, mensagens: 0, inicio: null, fim: null, pediu: null };
  const links = new Map(), portas = new Set(), achadas = new Set(), vigias = new Set(), comandos = new Map();
  let ultima = '';
  const verPortas = (t) => { for (const [, p] of t.matchAll(/(?:localhost|127\.0\.0\.1|(?:192\.168|10\.\d{1,3})\.\d{1,3}\.\d{1,3}):(\d{2,5})\b/g)) if (Number(p) < 65536 && portas.size < 40) portas.add(Number(p)); };
  const guardar = (l) => { if (!l || l.em.length > 600) return; links.delete(l.em); links.set(l.em, l); if (links.size > 30) links.delete(links.keys().next().value); };
  return {
    linha(cru) {
      if (!cru.startsWith('{')) return;
      let d; try { d = JSON.parse(cru); } catch { return; }
      if (d.type === 'custom-title' || d.type === 'ai-title') { const n = d.customTitle || d.aiTitle; if (typeof n === 'string' && (d.customTitle || !r.dono)) { r.nome = curto(n, 120); r.dono = !!d.customTitle; } return; }
      if (d.isSidechain || (d.type !== 'user' && d.type !== 'assistant')) return;
      r.pasta ??= typeof d.cwd === 'string' && d.cwd.length < 1000 ? d.cwd : null;
      const em = Date.parse(d.timestamp); if (em) { r.inicio ??= em; r.fim = em; }
      const c = d.message?.content;
      if (d.type === 'user') {
        const t = d.isMeta || d.isCompactSummary ? '' : textos(c).map((x) => x.replace(/<(system-reminder|pasted_content)\b[^>]*>[\s\S]*?<\/\1[^>]*>/g, ' ').trim()).filter((x) => x && !x.startsWith('<') && !x.startsWith('[Request interrupted') && !x.startsWith('This session is being continued')).join(' ');
        if (t) { r.mensagens++; r.pediu = curto(t, 300); }
        for (const b of Array.isArray(c) ? c : []) {
          if (b?.type !== 'tool_result') continue;
          const cmd = comandos.get(b.tool_use_id); comandos.delete(b.tool_use_id);
          if (cmd === undefined) continue;                    // só saída de comando: um arquivo lido pode citar qualquer coisa
          const s = textos(b.content).join('\n');
          for (const e of etiquetas) if (e.resultado?.test(s)) achadas.add(e.nome);
        }
        return;
      }
      if (d.message?.model === '<synthetic>') return;         // aviso do próprio Claude Code, não é resposta
      if (typeof d.message?.model === 'string') r.modelo = curto(d.message.model, 60);
      const u = d.message?.usage, usado = u ? [u.input_tokens, u.cache_read_input_tokens, u.cache_creation_input_tokens, u.output_tokens].reduce((a, n) => a + (Number.isFinite(n) ? n : 0), 0) : 0;
      if (usado) r.ctxTokens = usado;                         // o que a última resposta leu e escreveu: é o tamanho com que a conversa volta
      const fala = textos(c).join('\n').trim();
      if (fala) {
        ultima = fala; verPortas(fala);
        for (const u of fala.match(/https?:\/\/[^\s<>()\[\]"'`*|\\]+/g) ?? []) guardar(linkDe(u.replace(/[.,;:!?]+$/, '')));
        for (const [p] of fala.matchAll(/(?<![\w/.~:-])~?\/(?:[\w.@+-]{1,120}\/){1,20}[\w.@+-]{1,160}\.(?:mp4|webm|mov|png|jpe?g|webp|gif)\b/gi)) guardar({ tipo: VIDEO.test(p) ? 'video' : 'imagem', em: casaDe(p), local: true });
      }
      for (const b of Array.isArray(c) ? c : []) {
        if (b?.type !== 'tool_use' || typeof b.input?.command !== 'string') continue;
        const cmd = b.input.command; comandos.set(b.id, true); verPortas(cmd);
        if (comandos.size > 500) comandos.delete(comandos.keys().next().value);
        for (const e of etiquetas) if (e.comando?.test(cmd)) achadas.add(e.nome);
        if (ehVigia?.test(cmd)) for (const p of cmd.match(/[\p{L}\p{N}_.-]+/gu) ?? []) if (nomesVigias.has(p)) vigias.add(p);
      }
    },
    fim(noQual) {
      const projeto = noQual ?? (r.pasta && path.basename(r.pasta));
      for (const e of etiquetas) if (e.arquivo && projeto) try { if (fs.readFileSync(e.arquivo.em, 'utf8').includes(e.arquivo.contem.replaceAll('{projeto}', projeto))) achadas.add(e.nome); } catch { /* arquivo do dono que saiu do lugar */ }
      const avisos = ultima.split('\n').map((l) => l.replace(/^[\s>+!*_-]+/, '').replace(/\*\*/g, '').trim()).filter(Boolean);
      const dele = avisos.find((l) => /^(Terminei|Falhou)\b.*:/.test(l)) ?? avisos.findLast((l) => /^Situação\b.*:/.test(l)) ?? avisos.findLast((l) => !/^(```|\|)/.test(l));
      const { dono: _, ...resto } = r;
      return { ...resto, ficou: dele ? curto(dele, 260) : null, falhou: avisos.some((l) => /^Falhou\b.*:/.test(l)), pergunta: pergunta(ultima) || null,
        etiquetas: etiquetas.map((e) => e.nome).filter((n) => achadas.has(n)), links: [...links.values()].slice(-12).reverse(), portas: [...portas], vigias: [...vigias] };
    },
  };
}

async function lerConversa(arq, projeto, config, nomes) {
  const r = criarResumo(config, nomes);
  for await (const l of createInterface({ input: fs.createReadStream(arq), crlfDelay: Infinity })) r.linha(l);
  return r.fim(projeto);
}

/** É conversa de terminal, e não de robô? O começo do histórico diz. */
function deTerminal(arq) {
  const h = fs.openSync(arq);
  try { const b = Buffer.alloc(CABECA); let n = 0; for (let t = 16 * 1024; ; t = CABECA) { n += fs.readSync(h, b, n, t - n, n); const m = /"entrypoint":"([\w-]+)"/.exec(b.toString('utf8', 0, n)); if (m) return m[1] === 'cli'; if (t === CABECA || n < t) return false; } } finally { fs.closeSync(h); }
}

/** As conversas que fecharam antes de a lista existir: as mais novas dos últimos 30 dias, menos as que estão em `pular`. */
export function antigas(contas, pular, { agora = Date.now(), dias = DIAS, maximo = ANTIGOS } = {}) {
  const l = new Map();
  for (const conta of contas) {
    let pastas = []; try { pastas = fs.readdirSync(path.join(conta, 'projects')); } catch { continue; }
    for (const p of pastas) {
      let nomes = []; try { nomes = fs.readdirSync(path.join(conta, 'projects', p)); } catch { continue; }
      for (const n of nomes) {
        const id = n.endsWith('.jsonl') && n.slice(0, -6); if (!id || !/^[\w-]{8,64}$/.test(id) || pular.has(id) || l.has(id)) continue;
        const arq = path.join(conta, 'projects', p, n); let s; try { s = fs.statSync(arq); } catch { continue; }
        if (s.size && agora - s.mtimeMs < dias * 86_400_000) l.set(id, { id, conta, arq, em: Math.round(s.mtimeMs) });
      }
    }
  }
  const out = [];
  for (const x of [...l.values()].sort((a, b) => b.em - a.em)) { if (out.length >= maximo) break; try { if (deTerminal(x.arq)) out.push(x); } catch { /* sumiu agora */ } }
  return out;
}

/** Lê no processo à parte; chama `cada` a cada conversa pronta: { id, conta, arq, em, resumo }. */
export function lerHistoricos(pedido, cada) {
  return new Promise((ok, no) => {
    const p = spawn(process.execPath, ['--max-old-space-size=160', fileURLToPath(import.meta.url)], { stdio: ['pipe', 'pipe', 'inherit'], env: process.env });
    let erro = null;
    const teto = setTimeout(() => p.kill('SIGKILL'), 10 * 60_000); teto.unref();
    createInterface({ input: p.stdout }).on('line', (l) => { let r; try { r = JSON.parse(l); } catch { return; } if (!erro) try { cada(r); } catch (e) { erro = e; p.kill('SIGKILL'); } });   // disco cheio ao guardar: para aqui, sem derrubar o painel
    p.on('error', no); p.stdin.on('error', () => {});
    p.on('close', (c) => { clearTimeout(teto); if (erro) no(erro); else if (c === 0) ok(); else no(new Error(`a leitura do histórico parou (${c ?? 'tempo'})`)); });
    p.stdin.end(JSON.stringify(pedido));
  });
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let t = ''; for await (const p of process.stdin) t += p;
  const { conversas, contas, pular = [] } = JSON.parse(t), config = configEtiquetas(process.env.MOSAICO_ETIQUETAS);
  let nomes = new Set(); try { nomes = new Set(Object.keys(JSON.parse(fs.readFileSync(process.env.MOSAICO_VIGIAS, 'utf8')))); } catch { /* sem vigias */ }
  for (const c of conversas ?? antigas(contas, new Set(pular))) {
    try { process.stdout.write(JSON.stringify({ ...c, resumo: await lerConversa(c.arq, c.projeto, config, nomes) }) + '\n'); } catch (e) { console.error('histórico:', e.code ?? e.message); }
  }
}
