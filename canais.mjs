// Marcas do Metricool e canais de lives, lidos do painel do yt-pub-x3. Só leitura.
const X3 = process.env.MOSAICO_X3 || 'http://127.0.0.1:8090';

const pausaDe = (d) => (d?.pausa ? [d.pausa.match(/"reason":\s*"(\w+)"/)?.[1] || d.pausa.split('\n')[0].slice(0, 60), d.retomar_em && `volta ${d.retomar_em.slice(5, 16)}`].filter(Boolean).join(', ') : '');
const destino = (d) => ({ ligado: !!d?.ligado, fila: d?.n?.aguardando || 0, h24: d?.n?.h24 || 0, pausa: pausaDe(d) });

export function resumir(estado) {
  const lives = (estado.canais || []).map((c) => ({
    nome: c.nome, titulo: c.titulo, url: /^https:\/\//.test(c.url) ? c.url : '', ativo: !!c.ativo,
    marca: c.rs?.ligado ? c.rs.marca || '' : '', yt: destino(c.destinos?.youtube), rs: destino(c.destinos?.rs), clipes: c.destinos?.youtube?.clipes?.aguardando || 0,
  }));
  const marcas = new Map();
  for (const c of estado.canais || []) {
    const r = c.rs; if (!r?.marca) continue;
    const m = marcas.get(r.marca) || { marca: r.marca, instagram: r.instagram || '', tiktok: r.tiktok || '', facebook: r.facebook || '', canais: [], fila: 0, h24: 0, pausa: '' };
    const d = destino(c.destinos?.rs);
    m.canais.push(c.nome); m.fila += d.fila; m.h24 += d.h24; m.pausa ||= r.ligado ? d.pausa : 'redes desligadas';
    marcas.set(r.marca, m);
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
