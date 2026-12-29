// "Ver depois": o dono separa uma pergunta para responder mais tarde. Vale para aquela pergunta, em todos os aparelhos.
import fs from 'node:fs';
import path from 'node:path';

export function criarDepois(pasta) {
  const arq = path.join(pasta, 'depois.json');
  let m = new Map();                           // conversa → { desde, pergunta } de quando foi separada
  try { m = new Map(JSON.parse(fs.readFileSync(arq, 'utf8')).filter((r) => typeof r?.[0] === 'string' && r[1] && typeof r[1] === 'object')); } catch { /* primeiro uso */ }
  const salvar = () => { fs.writeFileSync(arq + '.tmp', JSON.stringify([...m]), { mode: 0o600 }); fs.renameSync(arq + '.tmp', arq); };
  const foto = (c) => ({ desde: c.desde ?? null, pergunta: c.pergunta ?? null });
  /** Voltou a trabalhar, ou (sem ninguém olhando) já é outra pergunta: a separação acabou. */
  const acabou = (c, r) => c.estado === 'trabalhando' || (c.estado === 'esperando' && (c.codex || r.desde !== (c.desde ?? null)) && (!c.pergunta || r.pergunta !== c.pergunta));
  return {
    /** Troca "esperando" por "depois" nos cartões separados. */
    aplicar(cartoes, chaveDe) {
      let mudou = false;
      for (const c of cartoes) {
        const k = chaveDe(c), r = m.get(k);
        if (!r) continue;
        if (acabou(c, r)) { m.delete(k); mudou = true; } else if (c.estado === 'esperando') c.estado = 'depois';
      }
      if (mudou) salvar();
    },
    separar(k, c) { m.delete(k); m.set(k, foto(c)); while (m.size > 300) m.delete(m.keys().next().value); salvar(); },
    voltar(k) { if (m.delete(k)) salvar(); },
  };
}

/** "Pronto": quem terminou fica à parte até o dono dar OK; só então vai para "Pode fechar". Se voltar a trabalhar, o OK acaba. */
export function criarOk(pasta) {
  const arq = path.join(pasta, 'ok.json');
  let m = new Map();                           // conversa → desde de quando recebeu o OK
  try { m = new Map(JSON.parse(fs.readFileSync(arq, 'utf8'))); } catch { /* primeiro uso */ }
  const salvar = () => { fs.writeFileSync(arq + '.tmp', JSON.stringify([...m]), { mode: 0o600 }); fs.renameSync(arq + '.tmp', arq); };
  return {
    aplicar(cartoes, chaveDe) {
      let mudou = false;
      for (const c of cartoes) {
        const k = chaveDe(c);
        if (c.estado === 'trabalhando') mudou = m.delete(k) || mudou;
        else if (c.estado === 'fechar' && !(m.has(k) && m.get(k) === (c.desde ?? null))) c.estado = 'pronto';
      }
      if (mudou) salvar();
    },
    dar(k, c) { m.delete(k); m.set(k, c.desde ?? null); while (m.size > 300) m.delete(m.keys().next().value); salvar(); },
  };
}

/** Aba do RDP sem Claude não tem identidade: o id dela é o título e a posição, que mudam quando outra fecha. */
export const temIdentidade = (c) => c.tipo !== 'rdp' || !!c.sid;

/**
 * "Prioridade": só o dono põe e só o dono tira, seja qual for o estado. Guarda o terminal, a conversa e o processo do Claude:
 * com /clear ou o Claude fechado vale o terminal do tmux; numa aba do RDP, o processo; retomada em outro lugar, a conversa.
 */
export function criarPrioridade(pasta) {
  const arq = path.join(pasta, 'prioridade.json'), texto = (v) => (typeof v === 'string' && v ? v : null);
  let l = [];                                  // { id, sid, proc }
  try { l = JSON.parse(fs.readFileSync(arq, 'utf8')).filter((r) => texto(r?.id)).map((r) => ({ id: r.id, sid: texto(r.sid), proc: texto(r.proc) })); } catch { /* primeiro uso */ }
  const salvar = () => { fs.writeFileSync(arq + '.tmp', JSON.stringify(l), { mode: 0o600 }); fs.renameSync(arq + '.tmp', arq); };
  const cartaoDe = (r, cartoes) => { const l = cartoes.filter(temIdentidade); return l.find((c) => c.id === r.id) ?? l.find((c) => r.sid && c.sid === r.sid) ?? l.find((c) => r.proc && c.proc === r.proc); };
  return {
    aplicar(cartoes) {
      let mudou = false;
      for (const r of l) {
        const c = cartaoDe(r, cartoes);
        if (!c) continue;
        c.prioridade = true;
        for (const [k, v] of [['id', c.id], ['sid', c.sid ?? r.sid], ['proc', c.proc ?? r.proc]]) if (r[k] !== v) { r[k] = v; mudou = true; }
      }
      if (mudou) salvar();
    },
    /** `cartoes` são os abertos agora: a lista só esquece terminal que já fechou. */
    mudar(c, sim, cartoes = [c]) {
      l = l.filter((r) => cartaoDe(r, [c]) !== c);
      if (sim) l.push({ id: c.id, sid: c.sid ?? null, proc: c.proc ?? null });
      for (let sobra = l.length - 300; sobra > 0; sobra--) { const i = l.findIndex((r) => !cartaoDe(r, cartoes)); if (i < 0) break; l.splice(i, 1); }
      salvar();
    },
  };
}
