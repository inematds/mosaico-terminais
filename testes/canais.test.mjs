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

test('a chave do painel do x3 vale sobre a ficha, nos dois sentidos', () => {
  const canal = (nome, ficha, painel) => ({ nome, titulo: nome, url: '', ativo: true, rs: { marca: nome, ligado: ficha, horarios: ['07:00'] }, destinos: { youtube: {}, rs: { ligado: painel } } });
  assert.deepEqual(resumir({ canais: [canal('a', false, true), canal('b', true, false)] }).lives.map((l) => l.redes), [1, 0]);
});
