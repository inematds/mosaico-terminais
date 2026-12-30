// Falar: um Whisper de mentira atrás do escuta.py de verdade. Nenhum modelo é carregado.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { acharWhisper, criarFalar } from '../falar.mjs';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mos-falar-')); after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const som = (nome, filtro) => { const f = path.join(tmp, nome); execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', filtro, '-t', '1', '-c:a', 'libopus', f]); return fs.readFileSync(f); };
const voz = som('voz.webm', 'sine=frequency=300'), mudo = som('mudo.webm', 'anullsrc=r=48000:cl=mono');
let saude = { ok: true, modelo: 'large-v3', device: 'cuda' }, recebidos = [];
const srv = http.createServer((q, r) => { let t = ''; q.on('data', (d) => { t += d; }).on('end', () => { if (q.url === '/transcrever') { const p = JSON.parse(t); recebidos.push({ ...p, havia: fs.existsSync(p.audio) }); } r.end(JSON.stringify(q.url === '/saude' ? saude : { segments: [{ text: ' olá  mundo ' }, { text: 'tudo bem?' }] })); }); });
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok)); srv.unref();
Object.assign(process.env, { MOSAICO_WHISPER: import.meta.filename, MOSAICO_WHISPER_PORTA: String(srv.address().port) });
const erro = (m) => { throw new Error(m); }, estado = path.join(tmp, 'e');
fs.mkdirSync(path.join(estado, 'falas'), { recursive: true }); fs.writeFileSync(path.join(estado, 'falas/velha.wav'), 'x');
const cmd = () => ['python3', path.resolve(import.meta.dirname, '../escuta.py')], falar = criarFalar(estado, erro, cmd);
const manda = (b, f = falar) => f.transcrever([b]);

test('a gravação vira texto e some do disco, inclusive a que sobrou de uma queda', async () => {
  assert.ok(!fs.existsSync(path.join(estado, 'falas/velha.wav')));
  assert.deepEqual(await manda(voz), { texto: 'olá mundo tudo bem?' });
  assert.equal(recebidos.length, 1); assert.ok(recebidos[0].havia); assert.equal(recebidos[0].lang, 'pt'); assert.deepEqual(fs.readdirSync(path.join(estado, 'falas')), []);
});
test('quem atende na porta não é daqui: a voz não é enviada', async () => {
  recebidos = [];
  for (const s of [{ modelo: 'groq turbo', device: 'cuda' }, { modelo: 'large-v3' }]) { saude = s; await assert.rejects(manda(voz), /Não mandei a sua voz/); }
  assert.equal(recebidos.length, 0); saude = { modelo: 'large-v3', device: 'cpu' }; await manda(voz);
});
test('muda, vazia, torta ou grande demais: recusa com o motivo, sem chamar o Whisper', async () => {
  recebidos = [];
  await assert.rejects(manda(mudo), /muda/); await assert.rejects(manda(Buffer.alloc(10)), /vazia/); await assert.rejects(manda(Buffer.alloc(5000, 'x')), /abrir a gravação/); await assert.rejects(manda(Buffer.alloc(21 << 20)), /10 minutos/);
  assert.equal(recebidos.length, 0); assert.deepEqual(fs.readdirSync(path.join(estado, 'falas')), []);
});
test('fila da GPU cheia e Whisper quebrado dizem que a gravação continua; desligado, o botão nem aparece', async () => {
  await assert.rejects(manda(voz, criarFalar(estado, erro, () => ['sh', '-c', 'exit 75'])), /ocupada.*Tentar de novo/); await assert.rejects(manda(voz, criarFalar(estado, erro, () => ['sh', '-c', 'exit 1'])), /falhou.*Tentar de novo/);
  assert.equal(acharWhisper({}), null); assert.equal(criarFalar(estado, erro, () => null).ligado(), false);
  assert.deepEqual(acharWhisper({ MOSAICO_WHISPER: import.meta.filename, MOSAICO_WHISPER_FILA: 'fila gpu eu --' }).slice(0, 4), ['fila', 'gpu', 'eu', '--']);
});
