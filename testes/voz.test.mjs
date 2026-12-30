// A voz: um "Piper" de mentira no lugar do de verdade, com o ffmpeg real. Nenhum modelo é carregado.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { acharPiper, criarVoz } from '../voz.mjs';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mos-voz-')); let srv; after(() => { srv?.close(); fs.rmSync(tmp, { recursive: true, force: true }); });
// 1 s de som por frase, com espera entre elas; "quebra" sai no meio
const falso = `let t='';process.stdin.on('data',(d)=>t+=d).on('end',async()=>{let n=0;for(const [f] of JSON.parse(t)){console.error('marca '+n++);if(f==='quebra'){console.error('modelo ruim');process.exit(3)}const b=Buffer.alloc(44100);for(let i=0;i<22050;i++)b.writeInt16LE(Math.round(9000*Math.sin(i/8)),i*2);process.stdout.write(b);await new Promise((r)=>setTimeout(r,150))}})`;
const voz = criarVoz(() => ({ comando: [process.execPath, '-e', falso], taxa: 22050 }));
const base = await new Promise((ok) => { srv = http.createServer((q, r) => { if (!voz.entregar(q, r, new URL(q.url, 'http://x').searchParams.get('k'))) { r.writeHead(404); r.end(); } }).listen(0, '127.0.0.1', () => ok(`http://127.0.0.1:${srv.address().port}/?k=`)); srv.unref(); });
const dura = (b) => { const f = path.join(tmp, 'a.mp3'); fs.writeFileSync(f, b); return Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' })); };
const nunca = (m) => { throw new Error(m); };

test('toca enquanto gera, chega inteiro e depois aceita pedir só um pedaço', async () => {
  const k = voz.preparar([['a'], ['b'], ['c'], ['d']], nunca), r = await fetch(base + k), l = r.body.getReader(), partes = [];
  assert.equal(r.status, 200); const antes = performance.now(); let primeiro;
  for (let x; !(x = await l.read()).done;) { primeiro ??= performance.now() - antes; partes.push(Buffer.from(x.value)); }
  assert.ok(performance.now() - antes > primeiro + 200, 'chegou tudo de uma vez');
  assert.deepEqual(await voz.marcas(k), [0, 1, 2, 3]); assert.equal(await voz.marcas('nada'), null);
  const tudo = Buffer.concat(partes); assert.ok(Math.abs(dura(tudo) - 4) < 0.2, String(dura(tudo)));
  const p = await fetch(base + k, { headers: { Range: 'bytes=100-199' } }); assert.equal(p.status, 206); assert.equal(p.headers.get('content-range'), `bytes 100-199/${tudo.length}`);
  assert.deepEqual(Buffer.from(await p.arrayBuffer()), tudo.subarray(100, 200));
  assert.equal((await fetch(base + k, { headers: { Range: 'bytes=99999999-' } })).status, 416);
});
test('quebrou no meio: quem ouve recebe erro, e não um áudio cortado como se fosse inteiro', async () => {
  const k = voz.preparar([['a'], ['quebra']], nunca); await assert.rejects(fetch(base + k).then((r) => r.arrayBuffer())); assert.equal((await fetch(base + k)).status, 404); assert.equal(await voz.marcas(k), null);
  await new Promise((r) => setTimeout(r, 300)); assert.ok(!process.getActiveResourcesInfo().includes('ProcessWrap'), 'sobrou processo aberto');
});
test('chave desconhecida, voz demais ao mesmo tempo e Piper ausente', async () => {
  assert.equal((await fetch(base + 'nada')).status, 404);
  const ks = [1, 2, 3].map(() => voz.preparar([['a'], ['b']], nunca)); assert.throws(() => voz.preparar([['a']], nunca), /outros áudios/);
  await Promise.all(ks.map((k) => fetch(base + k).then((r) => r.arrayBuffer()))); assert.ok(voz.preparar([['a']], nunca));
  assert.equal(acharPiper({ PATH: tmp }, tmp), null); assert.equal(acharPiper({ ...process.env, MOSAICO_VOZ: 'navegador' }), null); assert.equal(criarVoz(() => null).preparar([['a']], nunca), null);
});
