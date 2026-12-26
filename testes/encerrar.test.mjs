import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { shellDaAba } from '../fontes.mjs';
import { pendenciaGit } from '../git.mjs';

test('aba do RDP: acha o shell filho do gnome-terminal-server; fora de uma aba, nada', async () => {
  // um bash com o nome do servidor do GNOME, um "shell da aba" filho dele e o processo de dentro
  const servidor = spawn('bash', ['-c', `bash -c 'sleep 30 & echo $$ $!; wait'; :`], { argv0: '/x/gnome-terminal-server', detached: true });
  try {
    const [shell, dentro] = await new Promise((ok) => servidor.stdout.once('data', (d) => ok(String(d).trim().split(' ').map(Number))));
    assert.equal(shellDaAba(dentro), shell); assert.equal(shellDaAba(shell), shell); assert.equal(shellDaAba(1), null);
  } finally { process.kill(-servidor.pid, 'SIGKILL'); }
});

test('git: pasta limpa, com alteração, com commit sem push e sem repositório', async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mos-git-')), git = (p, ...a) => execFileSync('git', ['-C', p, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { stdio: 'pipe' });
  const origem = path.join(d, 'o'), aqui = path.join(d, 'a'); fs.mkdirSync(origem);
  git(origem, 'init', '-q', '--bare'); execFileSync('git', ['clone', '-q', origem, aqui], { stdio: 'pipe' });
  fs.writeFileSync(path.join(aqui, 'x'), '1'); assert.equal(await pendenciaGit(aqui, 0), 'sem commit');
  git(aqui, 'add', 'x'); git(aqui, 'commit', '-qm', '1'); git(aqui, 'push', '-qu', 'origin', 'HEAD'); assert.equal(await pendenciaGit(aqui, 0), null);
  git(aqui, 'commit', '-qm', '2', '--allow-empty'); assert.equal(await pendenciaGit(aqui, 0), 'sem push');
  assert.equal(await pendenciaGit(d, 0), null);
  fs.rmSync(d, { recursive: true });
});
