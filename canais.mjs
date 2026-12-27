// Marcas do Metricool e canais de lives, lidos do painel do yt-pub-x3. Só leitura.
const X3 = process.env.MOSAICO_X3 || 'http://127.0.0.1:8090';

const pausaDe = (d) => (d?.pausa ? [d.pausa.match(/"reason":\s*"(\w+)"/)?.[1] || d.pausa.split('\n')[0].slice(0, 60), d.retomar_em && `volta ${d.retomar_em.slice(5, 16)}`].filter(Boolean).join(', ') : '');
const destino = (d) => ({ ligado: !!d?.ligado, fila: d?.n?.aguardando || 0, h24: d?.n?.h24 || 0, pausa: pausaDe(d) });

const vezes = (x) => x?.horarios?.length || 0;

export function resumir(estado) {
  const lives = (estado.canais || []).map((c) => ({
    nome: c.nome, titulo: c.titulo, url: /^https:\/\//.test(c.url) ? c.url : '', ativo: !!c.ativo,
    marca: c.rs?.marca || '', tiktok: c.rs?.tiktok || '', instagram: c.rs?.instagram || '', facebook: c.rs?.facebook || '',
    shorts: vezes(c.youtube), videos: vezes(c.clipes), redes: c.destinos?.rs?.ligado ? vezes(c.rs) : 0,
    yt: destino(c.destinos?.youtube), rs: destino(c.destinos?.rs), pausados: c.destinos?.rs?.n?.pausado || 0,
  }));
  const marcas = new Map();
  for (const l of lives) {
    if (!l.marca) continue;
    const m = marcas.get(l.marca) || { marca: l.marca, instagram: l.instagram, tiktok: l.tiktok, facebook: l.facebook, lives: [], fila: 0, porDia: 0, pausados: 0, pausa: '' };
    m.lives.push(l.nome); m.fila += l.rs.fila; m.porDia += l.redes; m.pausados += l.pausados; m.pausa ||= l.redes ? l.rs.pausa : 'redes desligadas';
    marcas.set(l.marca, m);
  }
  return { marcas: [...marcas.values()], lives };
}

export async function canais() {
  try {
    const r = await fetch(`${X3}/api/estado`, { signal: AbortSignal.timeout(20_000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return { porta: Number(new URL(X3).port) || 80, ...resumir(await r.json()) };
  } catch (e) { return { erro: `O x3 não respondeu (${e.message}).` }; }
}
