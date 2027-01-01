// O que estava aberto quando a máquina caiu. Enquanto ela está de pé, guarda a lista das conversas abertas;
// quando o serviço volta depois de um reinício, essa lista vira "o que caiu", e o dono escolhe o que reabrir.
import fs from 'node:fs';
import path from 'node:path';

const FOLGA = 60_000;                          // no desligamento normal o Claude fecha antes do Mosaico: vale quem foi visto há pouco
const ID = /^[\w-]{8,64}$/;
const certa = (c) => !!c && ID.test(c.id) && ['nome', 'pasta', 'conta'].every((k) => typeof c[k] === 'string');

export function criarRecuperacao(pasta, inicio, agora = Date.now) {
  const arq = path.join(pasta, 'abertas.json');
  let g = { inicio, abertas: [], caidas: [] };
  try { const l = JSON.parse(fs.readFileSync(arq, 'utf8')); g = { inicio: l.inicio, abertas: l.abertas.filter(certa), caidas: l.caidas.filter(certa) }; } catch { /* primeiro uso ou arquivo estragado */ }
  let gravado = '';
  const salvar = () => {
    const txt = JSON.stringify(g);
    if (txt === gravado) return;
    fs.writeFileSync(arq + '.tmp', txt, { mode: 0o600 }); fs.renameSync(arq + '.tmp', arq); gravado = txt;
  };
  if (g.inicio !== inicio) {                   // a máquina reiniciou; o que sobrou de outra queda continua na lista
    const novas = new Set(g.abertas.map((c) => c.id));
    g = { inicio, abertas: [], caidas: [...g.caidas.filter((c) => !novas.has(c.id)), ...g.abertas].slice(-200) };
    try { salvar(); } catch (e) { console.error('recuperar:', e.message); }   // disco cheio não derruba o painel
  }
  return {
    /** As que sumiram há mais de um minuto, com a máquina de pé. Só saem da lista no `anotar` seguinte: dá para guardar antes. */
    sumidas(lista, t = agora()) { const ids = new Set(lista.map((c) => c.id)); return g.abertas.filter((c) => !ids.has(c.id) && t - c.visto >= FOLGA); },
    /** Anota as conversas abertas agora. `t` é o mesmo do `sumidas`, para ninguém vencer o minuto entre os dois. */
    anotar(lista, t = agora()) {
      const ids = new Set(lista.map((c) => c.id));
      g.abertas = [...g.abertas.filter((c) => !ids.has(c.id) && t - c.visto < FOLGA), ...lista.filter(certa).map((c) => ({ ...c, visto: t }))];
      g.caidas = g.caidas.filter((c) => !ids.has(c.id));   // reaberta por fora
      salvar();
    },
    ver: (vivas = new Set()) => g.caidas.filter((c) => !vivas.has(c.id)),
    achar: (id) => g.caidas.find((c) => c.id === id) ?? null,
    tirar(id) { g.caidas = g.caidas.filter((c) => c.id !== id); salvar(); },
    esquecer() { g.caidas = []; salvar(); },
  };
}
