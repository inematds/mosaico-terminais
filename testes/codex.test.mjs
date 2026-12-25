import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { cotaDe, criarCotasCodex, quando } from '../codex.mjs';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mosaico-codex-')); after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const T = Math.floor(Date.now() / 1000), H = 3600;
const linha = (rl, em = T) => JSON.stringify({ timestamp: new Date(em * 1000).toISOString(), payload: { type: 'token_count', rate_limits: rl } });
const jan = (used_percent, window_minutes, resets_at) => ({ used_percent, window_minutes, resets_at });
const premium = { limit_id: 'premium', primary: null, secondary: null, rate_limit_reached_type: null }, barrada = { ...premium, rate_limit_reached_type: 'workspace_owner_credits_depleted' };
const plus = { limit_id: 'codex', primary: jan(86, 300, T + H), secondary: jan(92.4, 10080, T + 90 * H) };

test('cota: 5 h e semana, bloco vazio no fim, Business, janela que já zerou e conta barrada', () => {
  const c = cotaDe([`{"rate_limits": cortada\n${linha(plus)}\n${linha(premium)}\n`], T);
  assert.deepEqual([c.h5, c.semana, c.h5Zera, c.semanaZera], [86, 92, quando(T + H, T), quando(T + 90 * H, T)]);
  const b = cotaDe(['', linha({ primary: jan(72, 10080, T + H), secondary: null })], T); assert.equal(b.semana, 72); assert.equal('h5' in b, false);   // o primeiro registro ainda não diz nada
  const z = cotaDe([linha({ primary: jan(90, 300, T - 5), secondary: jan(40, 10080, T + H) })], T); assert.deepEqual([z.h5, z.h5Zera, z.semana], [0, null, 40]);
  assert.equal(cotaDe([`${linha(plus)}\n${linha(barrada)}`], T).semCredito, true); assert.equal(cotaDe([`${linha(barrada)}\n${linha(plus)}`], T).semCredito, undefined);
  assert.equal(cotaDe(['', 'lixo', linha(premium)], T), null);
  const d = new Date(2026, 11, 25, 10).getTime() / 1000; assert.equal(quando(d + H, d), '11:00'); assert.equal(quando(d + 24 * H, d), '26/12 10:00');
});
test('contas: nome pelo e-mail, mesmo login uma vez só, sem uso avisa, sem login não entra', async () => {
  const conta = (pasta, email, texto) => {
    const p = path.join(tmp, pasta), s = path.join(p, 'sessions/2026/12/25'); fs.mkdirSync(s, { recursive: true });
    if (email) fs.writeFileSync(path.join(p, 'auth.json'), JSON.stringify({ tokens: { id_token: `x.${Buffer.from(JSON.stringify({ email })).toString('base64url')}.y`, account_id: '1' } }));
    if (texto) fs.writeFileSync(path.join(s, 'rollout-a.jsonl'), 'x'.repeat(120_000) + '\n' + texto + '\n');
  };
  conta('.codex', 'ana.silva@x.com', linha({ primary: jan(10, 10080, T + H) }, T - 500)); conta('.codex-2', 'ana.silva@x.com', linha({ primary: jan(20, 10080, T + H) }));
  conta('.codex-b', 'bia@x.com'); conta('.codex-c', null, linha(plus)); conta('.codexlixo', 'z@x.com', linha(plus));
  const l = await criarCotasCodex(tmp)(); assert.deepEqual(l.map((c) => [c.servico, c.conta, c.semana ?? null, !!c.semUso]), [['Codex', 'ana', 20, false], ['Codex', 'bia', null, true]]);
  assert.equal(JSON.stringify(l).includes('@'), false); assert.deepEqual(await criarCotasCodex(path.join(tmp, 'nada'))(), []);
});
