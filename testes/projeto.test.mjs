import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { criarLeitor, escolher, pontuar } from '../projeto.mjs';

const uso = (input, name = 'Bash') => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name, input }] } });
const op = { raiz: '/casa/eu/projetos', casa: '/casa/eu', saidas: ['output'], projetos: new Set(['loja', 'hora-da-troca', 'apoio', 'output', 'troca']) };

test('vale onde mais mexe: ~, $HOME, caminho inteiro e pasta de saídas', () => {
  const t = [uso({ command: 'cd ~/projetos/loja && ls /casa/eu/projetos/loja/x' }), uso({ command: 'cat $HOME/projetos/apoio/n.md' }), uso({ file_path: '/casa/eu/projetos/output/ev-hora-da-troca/a.md' }, 'Write'),
    uso({ command: 'ls ~/projetos/output/lia-piloto ~/projetos/output/solto.png ~/projetos/nao-existe /outra/projetos/loja' }), 'linha quebrada "tool_use"', '{"message":{"content":"texto \\"tool_use\\""}}', 'null "tool_use"'].join('\n');
  assert.deepEqual(pontuar(t, op), { 'lia-piloto': 1, 'hora-da-troca': 2, apoio: 1, loja: 1 });
});
test('o que aparece em quase todas é apoio; conversa sem pista fica sem projeto', () => {
  assert.deepEqual(escolher([{ apoio: 9, loja: 5 }, { apoio: 30, loja: 5 }, { apoio: 3 }, { apoio: 2, troca: 1 }, {}]), ['loja', 'apoio', 'apoio', 'troca', null]);
  assert.deepEqual(escolher([{ apoio: 9, loja: 5 }, { apoio: 9 }]), ['apoio', 'apoio']);
});
test('leitor: arquivo que não existe não derruba', async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mosaico-proj-')); fs.mkdirSync(path.join(d, 'loja')); fs.writeFileSync(path.join(d, 'a.jsonl'), uso({ command: `ls ${d}/loja/x` }));
  assert.deepEqual(await criarLeitor({ raiz: d, casa: '/casa/eu', saidas: [] })([path.join(d, 'a.jsonl'), path.join(d, 'nada.jsonl')]), ['loja', null]);
  fs.rmSync(d, { recursive: true });
});
