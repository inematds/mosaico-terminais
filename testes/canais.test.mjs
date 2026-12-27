import assert from 'node:assert/strict';
import test from 'node:test';
import { resumir } from '../canais.mjs';

test('junta os canais por marca e resume a pausa', () => {
  const canal = (nome, marca, ligado = true) => ({ nome, titulo: nome, url: 'javascript:x', ativo: true, rs: { marca, ligado, instagram: 'i' },
    destinos: { youtube: { ligado: true, pausa: '{"reason": "uploadLimitExceeded"}', retomar_em: '2026-12-27 13:04:13', n: { aguardando: 5 } }, rs: { ligado, n: { aguardando: 2, h24: 1 } } } });
  const r = resumir({ canais: [canal('a', 'M'), canal('b', 'M'), canal('c', '')] });
  assert.deepEqual(r.marcas.map((m) => [m.marca, m.lives, m.fila, m.porDia]), [['M', ['a', 'b'], 4, 0]]);
  assert.equal(r.lives[0].yt.pausa, 'uploadLimitExceeded, volta 12-27 13:04');
  assert.equal(r.lives[0].url, '');
});
