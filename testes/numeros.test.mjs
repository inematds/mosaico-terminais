import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { criarNumeros } from '../numeros.mjs';

test('número fica com a conversa: outra ordem, reinício, outro terminal, queda', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mosaico-num-')); let t = 1e6, f = criarNumeros(d, () => t);
  const c = (id, sid) => ({ id, sid }), num = (l, presas) => { f(l, presas); return l.map((x) => x.numero); };
  assert.deepEqual(num([c('t:a', 'A'), c('s:B', 'B'), c('t:sh')]), [1, 2, 3]);
  assert.deepEqual(num([c('t:sh'), c('t:a', 'A2'), c('t:b', 'B')]), [3, 1, 2]);      // ordem nova, /clear e "Trazer para cá"
  f = criarNumeros(d, () => t); assert.deepEqual(num([c('t:novo', 'N'), c('t:a', 'A2')]), [4, 1]);   // 2 e 3 fecharam agora: ainda guardados
  t += 2 * 3600_000; assert.deepEqual(num([c('t:a', 'A2'), c('t:x', 'X')], new Set(['B'])), [1, 3]);   // B caiu e segura o 2; 3 e 4 ficaram livres
  assert.deepEqual(num([c('t:volta', 'B'), c('t:copia', 'B'), c('t:a', 'A2')]), [2, 4, 1]);           // B recuperada; cópia da mesma conversa ganha outro
  fs.writeFileSync(path.join(d, 'numeros.json'), '[null,{"n":"1"},7]'); f = criarNumeros(d, () => t); assert.deepEqual(num([c('t:z')]), [1]);
  fs.rmSync(d, { recursive: true });
});
