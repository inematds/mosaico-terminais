// O que o dono escolheu para a grade: ordem, informações do cartão e cores. Um arquivo só, igual em todos os aparelhos.
import fs from 'node:fs';
import path from 'node:path';

export const CAMPOS = ['projeto', 'ativo', 'tela', 'pergunta', 'contexto', 'modelo', 'conta', 'custo', 'linhas', 'tempo', 'etiqueta'];
const DESLIGADOS = ['custo', 'linhas'];
export const CORES = ['azul', 'verde', 'laranja', 'roxo', 'ciano', 'rosa', 'vermelho', 'oliva', 'marrom', 'cinza'];
const TETO_APPS = 20;
/** Minutos até um terminal pronto fechar sozinho; 0 = nunca. De fábrica não fecha: quem quer, liga. */
export const PRAZOS = [0, 10, 30, 60, 120, 240, 480, 1440];
const FECHAR = ['fecharComOk', 'fecharSemOk'];
const maximoOk = (v) => Number.isInteger(v) && v >= 1 && v <= TETO_APPS;
const ehObjeto = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const texto = (v) => typeof v === 'string' && v.length > 0 && v.length <= 200;

export function criarPreferencias(pasta, recusar) {
  const arq = path.join(pasta, 'preferencias.json');
  const p = { ordem: [], campos: Object.fromEntries(CAMPOS.map((c) => [c, !DESLIGADOS.includes(c)])), usarCores: true, maximoApps: 5, fecharComOk: 0, fecharSemOk: 0, projetos: new Map(), terminais: new Map(), nomes: new Map() };
  try {
    const g = JSON.parse(fs.readFileSync(arq, 'utf8'));
    Object.assign(p.campos, g.campos); p.ordem = g.ordem ?? []; p.usarCores = g.usarCores !== false; if (maximoOk(g.maximoApps)) p.maximoApps = g.maximoApps;
    for (const k of FECHAR) if (PRAZOS.includes(g[k])) p[k] = g[k];
    p.projetos = new Map(g.projetos); p.terminais = new Map(g.terminais); p.nomes = new Map(g.nomes ?? []);
  } catch { /* primeiro uso */ }
  const ver = () => ({ ordem: p.ordem, campos: p.campos, usarCores: p.usarCores, maximoApps: p.maximoApps, fecharComOk: p.fecharComOk, fecharSemOk: p.fecharSemOk, projetos: [...p.projetos], terminais: [...p.terminais] });
  const salvar = () => { fs.writeFileSync(arq + '.tmp', JSON.stringify({ ...ver(), nomes: [...p.nomes] }), { mode: 0o600 }); fs.renameSync(arq + '.tmp', arq); };
  return {
    ver,
    /** Projeto novo ganha a cor menos usada, e fica com ela. */
    colorir(nomes) {
      const novos = [...new Set(nomes)].filter((n) => texto(n) && !p.projetos.has(n));
      for (const n of novos) {
        const usos = (c) => [...p.projetos.values()].filter((x) => x === c).length;
        p.projetos.set(n, CORES.reduce((a, b) => (usos(b) < usos(a) ? b : a)));
      }
      if (novos.length) salvar();
    },
    mudar(b) {
      if (!ehObjeto(b)) recusar('Pedido inválido.');
      if ('ordem' in b && (!Array.isArray(b.ordem) || b.ordem.length > 300 || !b.ordem.every(texto))) recusar('Ordem inválida.');
      if ('campos' in b && (!ehObjeto(b.campos) || Object.entries(b.campos).some(([c, v]) => !CAMPOS.includes(c) || typeof v !== 'boolean'))) recusar('Informação inválida.');
      if ('usarCores' in b && typeof b.usarCores !== 'boolean') recusar('Pedido inválido.');
      if ('maximoApps' in b && !maximoOk(b.maximoApps)) recusar(`O máximo de apps vai de 1 a ${TETO_APPS}.`);
      if (FECHAR.some((k) => k in b && !PRAZOS.includes(b[k]))) recusar('Prazo inválido.');
      if ('projeto' in b &&!(ehObjeto(b.projeto) && p.projetos.has(b.projeto.nome) && CORES.includes(b.projeto.cor))) recusar('Cor inválida.');
      if ('terminal' in b && !(ehObjeto(b.terminal) && texto(b.terminal.id) && (b.terminal.cor === null || CORES.includes(b.terminal.cor)))) recusar('Cor inválida.');
      if (b.ordem) p.ordem = [...new Set(b.ordem)];
      if (b.campos) Object.assign(p.campos, b.campos);
      if ('usarCores' in b) p.usarCores = b.usarCores;
      if ('maximoApps' in b) p.maximoApps = b.maximoApps;
      for (const k of FECHAR) if (k in b) p[k] = b[k];
      if (b.projeto) p.projetos.set(b.projeto.nome, b.projeto.cor);
      if (b.terminal) {
        p.terminais.delete(b.terminal.id);
        if (b.terminal.cor) p.terminais.set(b.terminal.id, b.terminal.cor);
        while (p.terminais.size > 300) p.terminais.delete(p.terminais.keys().next().value);
      }
      salvar();
      return {};
    },
    /** Nome do projeto corrigido pelo dono: vale para a conversa, em qualquer terminal. */
    corrigir(chave, nome) {
      if (nome !== null && !(typeof nome === 'string' && nome.trim() && nome.trim().length <= 60 && !/[\x00-\x1f\x7f]/.test(nome))) recusar('O nome precisa ter de 1 a 60 letras.');
      p.nomes.delete(chave);
      if (nome !== null) p.nomes.set(chave, nome.trim());
      while (p.nomes.size > 500) p.nomes.delete(p.nomes.keys().next().value);
      salvar();
    },
    nomeDe: (chave) => p.nomes.get(chave) ?? null,
    /** A conversa trazida do RDP continua no mesmo lugar e com a mesma cor. */
    trocarId(de, para) {
      if (!p.ordem.includes(de) && !p.terminais.has(de)) return;
      p.ordem = p.ordem.map((i) => (i === de ? para : i));
      if (p.terminais.has(de)) { p.terminais.set(para, p.terminais.get(de)); p.terminais.delete(de); }
      salvar();
    },
  };
}
