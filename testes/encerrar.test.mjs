import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import test from 'node:test';
import { shellDaAba } from '../fontes.mjs';

test('aba do RDP: acha o shell filho do gnome-terminal-server; fora de uma aba, nada', async () => {
  // um bash com o nome do servidor do GNOME, um "shell da aba" filho dele e o processo de dentro
  const servidor = spawn('bash', ['-c', `bash -c 'sleep 30 & echo $$ $!; wait'; :`], { argv0: '/x/gnome-terminal-server', detached: true });
  try {
    const [shell, dentro] = await new Promise((ok) => servidor.stdout.once('data', (d) => ok(String(d).trim().split(' ').map(Number))));
    assert.equal(shellDaAba(dentro), shell); assert.equal(shellDaAba(shell), shell); assert.equal(shellDaAba(1), null);
  } finally { process.kill(-servidor.pid, 'SIGKILL'); }
});
