// A statusline do kit grava o que o Mosaico mostra: contexto, modelo e a cota do Claude.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

test('statusline do kit: grava contexto, modelo e cota, e não quebra sem a cota', () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'mosaico-st-'));
  const roda = (sid, extra) => {
    const input = JSON.stringify({ session_id: sid, cwd: '/x', model: { display_name: 'Opus' }, context_window: { used_percentage: 42 }, ...extra });
    const linha = execFileSync('bash', [path.resolve(import.meta.dirname, '../extras/statusline.sh')], { input, encoding: 'utf8', env: { ...process.env, TERMINAIS_DIR: pasta, TZ: 'UTC' } });
    return [linha, JSON.parse(fs.readFileSync(path.join(pasta, 'estado', sid + '.json'), 'utf8'))];
  };
  const [linha, r] = roda('sessao-com-cota', { rate_limits: { five_hour: { used_percentage: 23.5, resets_at: 1738425600 }, seven_day: { used_percentage: 41, resets_at: 1738857600 } } });
  assert.match(linha, /Opus · ctx 42%/);
  assert.deepEqual([r.ctx_pct, r.modelo, r.cota_5h, r.cota_5h_reset, r.cota_semana, r.cota_semana_reset], [42, 'Opus', 23.5, '16:00', 41, '06/02 16:00']);
  const [, s] = roda('sessao-sem-cota', {});
  assert.deepEqual([s.ctx_pct, s.cota_5h, s.cota_5h_reset, s.cota_semana], [42, null, null, null]);
  fs.rmSync(pasta, { recursive: true });
});
