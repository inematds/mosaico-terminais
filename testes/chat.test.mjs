import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { configChat, prepararPasta } from '../chat.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'chat-'));

test('sem arquivo do dono vale o padrão', () => {
  const c = configChat();
  assert.equal(c.destinos[0].id, 'nota');
  assert.ok(c.modelos.some((m) => m.tipo === 'codex'));
});

test('arquivo do dono troca os destinos e descarta modelo com texto perigoso', () => {
  const f = path.join(tmp(), 'c.json');
  fs.writeFileSync(f, JSON.stringify({ modelos: [{ tipo: 'claude', modelo: "x'; rm -rf ~", nome: 'ruim' }, { tipo: 'claude', modelo: 'opus', nome: 'bom' }], destinos: [{ id: 'p', nome: 'Pendências', instrucao: 'Grave.' }, { id: 'q', nome: 'q', instrucao: 'duas\nlinhas' }] }));
  const c = configChat(f);
  assert.deepEqual(c.modelos.map((m) => m.nome), ['bom']);
  assert.deepEqual(c.destinos.map((d) => d.id), ['p']);
});

test('cria a pasta do chat sem passar por cima do guia que já existe', () => {
  const base = tmp(), pasta = prepararPasta(base);
  assert.equal(pasta, path.join(base, 'chat'));
  fs.writeFileSync(path.join(pasta, 'CLAUDE.md'), 'meu');
  prepararPasta(base);
  assert.equal(fs.readFileSync(path.join(pasta, 'CLAUDE.md'), 'utf8'), 'meu');
});
