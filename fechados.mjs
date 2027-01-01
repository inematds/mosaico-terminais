// Fechar sozinho e a lista Fechados. Aqui só o que se guarda e se decide; quem mata o terminal é o fontes.mjs.
import fs from 'node:fs';
import path from 'node:path';

const gravador = (arq) => (v) => { fs.writeFileSync(arq + '.tmp', JSON.stringify(v), { mode: 0o600 }); fs.renameSync(arq + '.tmp', arq); };
const MAXIMO = 500;

/**
 * O relógio de cada terminal que terminou. Conta de quando o Mosaico viu o terminal assim, e não de quando ele parou:
 * ligar o recurso ou reiniciar o serviço não fecha nada na hora (`folga`). Mudou de estado ou voltou a trabalhar, recomeça.
 */
export function criarPrazos(pasta, { minuto = 60_000, folga = 5 * minuto, agora = Date.now } = {}) {
  const arq = path.join(pasta, 'prazos.json'), gravar = gravador(arq), piso = agora() + folga;
  let m = new Map();                           // conversa → { desde, estado, em, manter }
  try { m = new Map(JSON.parse(fs.readFileSync(arq, 'utf8')).filter((r) => typeof r?.[0] === 'string' && Number.isFinite(r[1]?.em))); } catch { /* primeiro uso */ }
  const travas = new Map();                    // conversa → por que não fechou na hora; só na memória
  const serve = (c) => c.tipo === 'tmux' && !!c.sid && (c.estado === 'pronto' || c.estado === 'fechar');
  return {
    /** Põe em cada cartão `fechaEm` (a hora em que fecha), `mantido` e `naoFecha` (o que está segurando). */
    aplicar(cartoes, { fecharComOk = 0, fecharSemOk = 0 } = {}) {
      let mudou = false;
      for (const c of cartoes) {
        if (!serve(c)) { if (c.sid && c.estado === 'trabalhando') { mudou = m.delete(c.sid) || mudou; travas.delete(c.sid); } continue; }
        let r = m.get(c.sid); const desde = c.desde ?? null;
        if (!r || r.desde !== desde || r.estado !== c.estado) {
          r = { desde, estado: c.estado, em: agora(), manter: !!r && r.desde === desde && r.manter === true };
          m.delete(c.sid); m.set(c.sid, r); while (m.size > 300) m.delete(m.keys().next().value); mudou = true;
        }
        if (r.manter) { c.mantido = true; continue; }
        const min = c.estado === 'fechar' ? fecharComOk : fecharSemOk;
        if (!min || c.prioridade) continue;
        c.fechaEm = Math.max(r.em + min * minuto, piso);
        if (travas.has(c.sid) && c.fechaEm <= agora()) c.naoFecha = travas.get(c.sid);
      }
      if (mudou) gravar([...m]);
    },
    vencidos: (cartoes) => cartoes.filter((c) => c.fechaEm && c.fechaEm <= agora()),
    /** Manter aberto vale até a conversa voltar a trabalhar; desfazer recomeça o prazo. */
    manter(c, sim) { m.set(c.sid, { desde: c.desde ?? null, estado: c.estado, em: agora(), manter: sim }); travas.delete(c.sid); gravar([...m]); },
    /** O dono mudou os prazos: todos recomeçam, para ligar o recurso não fechar quem já estava parado há horas. */
    recomecar() { for (const r of m.values()) r.em = agora(); gravar([...m]); },
    travar(sid, motivo) { if (motivo) travas.set(sid, motivo); else travas.delete(sid); },
  };
}

const ID = /^[\w-]{8,64}$/;
const certo = (x) => !!x && ID.test(x.id) && ['nome', 'pasta', 'conta'].every((k) => typeof x[k] === 'string') && Number.isFinite(x.em);
export const QUEM = ['voce', 'automatico', 'fora', 'antes'];

/** A lista do que fechou: quem fechou, como ficou e o que é preciso para reabrir. Do mais novo para o mais velho. */
export function criarFechados(pasta) {
  const arq = path.join(pasta, 'fechados.json'), gravar = gravador(arq);
  let g = { semeado: false, itens: [] };
  try { const l = JSON.parse(fs.readFileSync(arq, 'utf8')); g = { semeado: l.semeado === true, itens: l.itens.filter(certo) }; } catch { /* primeiro uso */ }
  /** Só vale depois de gravado: disco cheio não pode deixar na memória um fechamento que se perde. */
  const trocar = (itens, semeado = g.semeado) => { const n = { semeado, itens: itens.sort((a, b) => b.em - a.em).slice(0, MAXIMO) }; gravar(n); g = n; };
  return {
    tudo: () => g.itens,
    achar: (id) => g.itens.find((x) => x.id === id) ?? null,
    semeado: () => g.semeado,
    registrar(x) { if (!certo(x) || !QUEM.includes(x.quem)) throw new Error('registro incompleto'); trocar([x, ...g.itens.filter((y) => y.id !== x.id)]); },
    /** Junta o que foi lido do histórico depois; o que já se sabia na hora de fechar vence o que veio vazio. */
    completar(id, mais) { if (g.itens.some((x) => x.id === id)) trocar(g.itens.map((x) => (x.id === id ? { ...x, ...Object.fromEntries(Object.entries(mais).filter(([, v]) => v != null)) } : x))); },
    semear(lista) { const ja = new Set(g.itens.map((x) => x.id)); trocar([...g.itens, ...lista.filter((x) => certo(x) && !ja.has(x.id))], true); },
    visto(id) { if (g.itens.some((x) => x.id === id && !x.visto)) trocar(g.itens.map((x) => (x.id === id ? { ...x, visto: true } : x))); },
    tirar(id) { if (g.itens.some((x) => x.id === id)) trocar(g.itens.filter((x) => x.id !== id)); },
    /** Quem está aberto de novo sai. O mesmo processo de antes ainda está só terminando de fechar. */
    abertas(lista) {
      const p = new Map(lista.map((c) => [c.id, c.proc])), fica = g.itens.filter((x) => !p.has(x.id) || (x.proc && x.proc === p.get(x.id)));
      if (fica.length !== g.itens.length) trocar(fica);
    },
  };
}
