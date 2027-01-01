// Bots na grade, com bancos de mentira. Nunca abre o banco de um bot de verdade.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test, { after } from 'node:test';
import { configBots, criarBots, estadoDoBot } from '../bots.mjs';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mosaico-bots-')); after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const CONSULTA = 'SELECT id, pedido, resposta, erro, estado, criado, inicio, fim FROM t ORDER BY id DESC', agora = Math.floor(Date.now() / 1000);
function banco(nome, linhas) {
  const arq = path.join(tmp, nome), d = new DatabaseSync(arq); d.exec('CREATE TABLE t (id INTEGER, pedido TEXT, resposta TEXT, erro TEXT, estado TEXT, criado INTEGER, inicio INTEGER, fim INTEGER)');
  const p = d.prepare('INSERT INTO t VALUES (?,?,?,?,?,?,?,?)'); d.exec('BEGIN'); for (const l of linhas) p.run(...l); d.exec('COMMIT'); d.close(); return arq;
}
function config(nome, v) { const a = path.join(tmp, nome); fs.writeFileSync(a, typeof v === 'string' ? v : JSON.stringify(v)); return a; }
const abre = (arq, o) => criarBots(arq, { espera: 20000, prazo: 20000, ...o });
const bot = (id, arq, mais = {}) => ({ id, nome: `Bot ${id}`, cor: 'ciano', banco: arq, consulta: CONSULTA, ...mais });

test('sem configuração não há bot; item torto ou repetido é ignorado', () => {
  assert.deepEqual(configBots(''), []);
  assert.deepEqual(configBots(config('a.json', [bot('x', '/b'), bot('x', '/c'), { id: 'y' }, null, bot('z', '~/d', { cor: 'url(x)' })])).map((b) => [b.id, b.banco, b.cor]), [['x', '/b', 'ciano'], ['z', path.join(os.homedir(), 'd'), 'cinza']]);
  const erro = console.error; console.error = () => {}; try { assert.deepEqual(configBots(config('b.json', '{')), []); assert.deepEqual(configBots(config('c.json', {})), []); } finally { console.error = erro; }
});
test('o estado do bot: em andamento vence; depois vale como acabou o último', () => {
  const e = (...l) => estadoDoBot(l.map((estado) => ({ estado })));
  assert.equal(e(), 'parado'); assert.equal(e('feito', 'falhou'), 'parado'); assert.equal(e('falhou', 'feito'), 'falhou');
  assert.equal(e('falhou', 'rodando'), 'rodando'); assert.equal(e('fila', 'travado'), 'travado'); assert.equal(e('feito', 'fila'), 'fila');
});
test('cartão: o que roda há mais tempo não some atrás de pedidos novos, e o texto vai curto', async () => {
  const arq = banco('1.db', [[1, 'demorado', null, null, 'rodando', agora - 500, agora - 490, null], ...[2, 3, 4, 5].map((i) => [i, `p${i} ` + 'x'.repeat(300), `r${i}`, null, 'feito', agora - 100 + i, agora - 90, agora - 80])]);
  const [c] = await abre(config('1.json', [bot('a', arq)])).cartoes();
  assert.deepEqual(c.itens.map((i) => i.id), ['1', '4', '5']); assert.equal(c.estado, 'rodando'); assert.equal(c.rodando, 1); assert.equal(c.frase, 'r5');
  assert.ok(c.itens.every((i) => i.pedido.length <= 90)); assert.equal(c.ultimo, (agora - 95) * 1000);
});
test('falha mostra o erro; estado desconhecido não quebra; lista traz o texto inteiro', async () => {
  const b = abre(config('2.json', [bot('a', banco('2.db', [[1, '  ', 'ok', null, 'outro', agora - 9, null, null], [2, 'y'.repeat(300), null, 'sem cota', 'falhou', agora, agora, agora]]))]));
  const [c] = await b.cartoes(); assert.equal(c.estado, 'falhou'); assert.equal(c.frase, 'sem cota');
  const d = await b.detalhe('a'); assert.equal(d.itens[0].pedido.length, 300); assert.equal(d.itens[1].estado, 'feito'); assert.equal(d.itens[1].pedido, 'pedido sem texto'); assert.equal(await b.detalhe('nao'), null);
});
test('banco ausente ou consulta que escreve: o cartão diz que não leu, e o outro bot segue', async () => {
  const arq = banco('3.db', [[1, 'a', 'b', null, 'feito', agora, null, null]]);
  const r = await abre(config('3.json', [bot('a', path.join(tmp, 'nao.db')), bot('b', arq, { consulta: "INSERT INTO t (id) VALUES (9) RETURNING id, pedido, resposta, erro, estado, criado, inicio, fim" }), bot('c', arq)])).cartoes();
  assert.deepEqual(r.map((c) => c.estado), ['sem-leitura', 'sem-leitura', 'parado']); assert.equal(fs.existsSync(path.join(tmp, 'nao.db')), false);
  const d = new DatabaseSync(arq); assert.equal(d.prepare('SELECT count(*) n FROM t').get().n, 1); d.close();
});
test('o que roda há dias não some: nem da conta, nem do cartão, nem da lista', async () => {
  const velho = [1, 'demorado', null, null, 'rodando', agora - 90000, agora - 90000, null];
  const novos = Array.from({ length: 60 }, (_, i) => [i + 2, `p${i}`, 'r', null, 'feito', agora - 1000 + i, null, null]), fila = [70, 71, 72].map((i) => [i, `f${i}`, null, null, 'fila', agora + i, null, null]);
  const q = CONSULTA.replace('ORDER BY', "ORDER BY estado IN ('rodando','fila') DESC,"), b = abre(config('4.json', [bot('a', banco('4.db', [velho, ...novos, ...fila]), { consulta: q })])), [c] = await b.cartoes();
  assert.equal(c.estado, 'rodando'); assert.equal(c.rodando, 1); assert.equal(c.fila, 3); assert.equal(c.itens[0].id, '1');
  assert.equal(c.frase, 'r');                                  // a última resposta fica, mesmo com pedido novo na fila
  const d = await b.detalhe('a'); assert.equal(d.itens.length, 44); assert.ok(d.itens.some((i) => i.id === '1'));
});
test('consulta sem LIMIT para no teto, e a resposta longa chega inteira', async () => {
  const b = abre(config('5.json', [bot('a', banco('5.db', [[1, 'a', 'z'.repeat(60001), null, 'feito', agora, null, null]]), { consulta: `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 50000000) SELECT i id, 'p' pedido, r.resposta, null erro, 'feito' estado, ${agora} - i criado, null inicio, null fim FROM n, t r` })]));
  const t = Date.now(), d = await b.detalhe('a'); assert.ok(Date.now() - t < 15000); assert.equal(d.itens.length, 40); assert.equal(d.itens[0].resposta.length, 60001);
});
test('fila enorme não esconde o que roda', async () => {
  const fila = Array.from({ length: 400 }, (_, i) => [i + 2, `f${i}`, null, null, 'fila', agora + i, null, null]), q = CONSULTA.replace('ORDER BY', "ORDER BY estado = 'rodando' DESC,");
  const [c] = await abre(config('6.json', [bot('a', banco('6.db', [[1, 'velho', null, null, 'rodando', agora - 9000, agora, null], ...fila]), { consulta: q })])).cartoes();
  assert.equal(c.estado, 'rodando'); assert.equal(c.itens[0].id, '1'); assert.equal(c.fila, 400);
});
test('consulta lenta não segura o painel: o cartão diz Lendo, o relógio anda e no prazo vira erro', async () => {
  const lenta = 'WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 9000000000) SELECT max(i) id FROM n', b = abre(config('7.json', [bot('a', banco('7.db', []), { consulta: lenta })]), { espera: 100, prazo: 1500 });
  let maior = 0, antes = performance.now(); const r = setInterval(() => { const t = performance.now(); maior = Math.max(maior, t - antes); antes = t; }, 10);
  const [c] = await b.cartoes(), d = await b.detalhe('a'); clearInterval(r);
  assert.equal(c.estado, 'lendo'); assert.match(d.erro, /passou de 2 s/); assert.ok(maior < 700, `o painel parou ${Math.round(maior)} ms`);
});
