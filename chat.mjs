// Chat: um Claude ou Codex comum, sempre na mesma pasta, com o modelo escolhido e destinos prontos para salvar.
import fs from 'node:fs';
import path from 'node:path';

export const PASTA_CHAT = 'chat';
const PADRAO = {
  modelos: [
    { tipo: 'claude', modelo: 'sonnet', nome: 'Claude Sonnet' },
    { tipo: 'claude', modelo: 'opus', nome: 'Claude Opus' },
    { tipo: 'claude', modelo: 'fable', nome: 'Claude Fable' },
    { tipo: 'claude', modelo: 'haiku', nome: 'Claude Haiku' },
    { tipo: 'codex', modelo: '', nome: 'Codex (modelo padrão)' },
  ],
  destinos: [
    { id: 'nota', nome: 'Nota na pasta do chat', instrucao: 'Salve um resumo desta conversa (dúvida, resposta e o que ficou em aberto) num arquivo novo notas/AAAA-MM-DD-assunto.md dentro da pasta atual.' },
  ],
};
const GUIA = `# Chat

Pasta das conversas de dúvida abertas pelo botão Chat do Mosaico.

- Responda em texto curto e direto.
- Pode ler e consultar. Não altere, apague, instale nem publique nada sem a pessoa pedir.
- Quando a pessoa pedir para salvar, grave só no destino indicado e diga o caminho.
`;

const MODELO_OK = /^[\w.\[\]-]{0,60}$/;
const texto = (v, max) => typeof v === 'string' && v.length > 0 && v.length <= max && !/[\x00-\x1f\x7f]/.test(v);

/** MOSAICO_CHAT aponta um JSON do dono com `modelos` e/ou `destinos`; o que faltar ou vier errado fica no padrão. */
export function configChat(arquivo) {
  let g = {};
  if (arquivo) try { g = JSON.parse(fs.readFileSync(arquivo, 'utf8')) ?? {}; } catch (e) { console.error(`MOSAICO_CHAT: ${e.message}`); }
  const lista = (v, ok, padrao) => { const l = Array.isArray(v) ? v.filter(ok) : []; return l.length ? l : padrao; };
  return {
    modelos: lista(g.modelos, (m) => ['claude', 'codex'].includes(m?.tipo) && typeof m.modelo === 'string' && MODELO_OK.test(m.modelo) && texto(m.nome, 60), PADRAO.modelos),
    destinos: lista(g.destinos, (d) => texto(d?.id, 40) && texto(d.nome, 60) && texto(d.instrucao, 1500), PADRAO.destinos),
  };
}

/** Cria a pasta do chat e o guia dela (CLAUDE.md e AGENTS.md), sem passar por cima do que já existe. */
export function prepararPasta(projetos) {
  const pasta = path.join(projetos, PASTA_CHAT);
  fs.mkdirSync(pasta, { recursive: true });
  for (const n of ['CLAUDE.md', 'AGENTS.md']) try { fs.writeFileSync(path.join(pasta, n), GUIA, { flag: 'wx' }); } catch (e) { if (e.code !== 'EEXIST') throw e; }
  return pasta;
}
