import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { atividadeClaude, atividadeCodex, semSinal } from '../sinal.mjs';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mosaico-sinal-')); after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const grava = (arq, texto, em) => { fs.mkdirSync(path.dirname(arq), { recursive: true }); fs.writeFileSync(arq, texto); fs.utimesSync(arq, em, em); };

test('aviso só depois do limite', () => {
  assert.equal(semSinal(0, 1e9), null);
  assert.equal(semSinal(1000, 1000 + 11 * 60_000, 12), null);
  assert.equal(semSinal(1000, 1000 + 40 * 60_000, 12), 40);
});

test('Claude: subagente gravando conta como sinal', async () => {
  const h = path.join(tmp, 'c', 'abc.jsonl');
  grava(h, '{}', 1000);
  assert.equal(await atividadeClaude(h), 1_000_000);
  grava(path.join(tmp, 'c', 'abc', 'subagents', 'a.jsonl'), '{}', 2000);
  assert.equal(await atividadeClaude(h), 2_000_000);
});

test('Codex: vale o registro mais novo da pasta do terminal', async () => {
  const dia = path.join(tmp, 'x', 'sessions', '2026', '12', '27');
  grava(path.join(dia, 'a.jsonl'), '{"payload":{"cwd":"/p/um"}}\n', 1000);
  grava(path.join(dia, 'b.jsonl'), '{"payload":{"cwd":"/p/outro"}}\n', 3000);
  assert.equal(await atividadeCodex({ casa: path.join(tmp, 'x'), pasta: '/p/um' }), 1_000_000);
  assert.equal(await atividadeCodex({ casa: path.join(tmp, 'x'), pasta: '/p/nada' }), null);
});
