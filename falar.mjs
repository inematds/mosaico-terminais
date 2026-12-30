// Falar: a gravação do navegador vira texto aqui, com o Whisper desta máquina. O áudio é apagado em seguida.
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

export const LIMITE = 20 * 1024 * 1024, MINUTOS = 10;
const aqui = import.meta.dirname, FILA_MIN = 5;

/** Como chamar o Whisper, ou null quando não está ligado (MOSAICO_WHISPER). MOSAICO_WHISPER_FILA: o que põe na fila da GPU. */
export function acharWhisper(env = process.env) {
  if (!env.MOSAICO_WHISPER || !fs.existsSync(env.MOSAICO_WHISPER.replace(/^~/, homedir()))) return null;
  const fila = (env.MOSAICO_WHISPER_FILA || '').split(' ').filter(Boolean);
  // fora do serviço do Mosaico, que tem pouca memória e derrubaria o Whisper ao reiniciar
  const cerca = env.XDG_RUNTIME_DIR ? ['systemd-run', '--user', '--scope', '--quiet', '--collect', '-p', 'MemoryMax=14G'] : [];
  return [...cerca, ...fila, 'python3', path.join(aqui, 'escuta.py')];
}

const rodar = (cmd, ms) => new Promise((ok) => {
  const p = spawn(cmd[0], cmd.slice(1), { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GPU_ESPERA_MIN: String(FILA_MIN) } });
  let saida = '', erro = ''; const teto = setTimeout(() => p.kill(), ms);
  p.stdout.setEncoding('utf8').on('data', (d) => { saida += d; }); p.stderr.setEncoding('utf8').on('data', (d) => { erro = (erro + d).slice(-4000); });
  p.on('error', (e) => { clearTimeout(teto); ok({ codigo: -1, saida, erro: e.message }); });
  p.on('exit', (codigo) => { clearTimeout(teto); setTimeout(() => ok({ codigo, saida, erro }), 50); });   // o Whisper que ele subiu continua vivo: esperar 'close' prenderia
});

export function criarFalar(estado, erro, achar = acharWhisper) {
  let juntos = 0, aquecendo = null;
  const pasta = path.join(estado, 'falas');
  fs.rmSync(pasta, { recursive: true, force: true });            // sobra de uma queda: gravação não fica guardada
  return {
    ligado: () => !!achar(),
    /** Carrega o Whisper enquanto a pessoa fala; a primeira vez demora. */
    aquecer() { const c = achar(); if (c) aquecendo ??= rodar([...c, '--aquecer'], (FILA_MIN + 3) * 60_000).finally(() => { aquecendo = null; }); return {}; },
    async transcrever(partes) {
      const pedacos = []; let n = 0;
      for await (const p of partes) { n += p.length; if (n <= LIMITE) pedacos.push(p); }      // lê até o fim para a resposta chegar
      const c = achar(); if (!c) erro('O Falar não está ligado nesta máquina.');
      if (n > LIMITE) erro(`Gravação grande demais: o limite é de ${MINUTOS} minutos.`);
      if (n < 200) erro('A gravação chegou vazia. Confira o microfone e fale de novo.');
      if (juntos >= 2) erro('Já estou transcrevendo outras gravações. Tente em alguns segundos.');
      juntos++;
      const base = path.join(pasta, randomBytes(8).toString('hex')), veio = base + '.som', wav = base + '.wav';
      try {
        fs.mkdirSync(pasta, { recursive: true, mode: 0o700 }); fs.writeFileSync(veio, Buffer.concat(pedacos), { mode: 0o600 });
        const f = await rodar(['ffmpeg', '-hide_banner', '-nostdin', '-y', '-i', veio, '-t', String(MINUTOS * 60), '-af', 'volumedetect', '-ar', '16000', '-ac', '1', wav], 60_000);
        const alto = Number(/max_volume: (-?[\d.]+) dB/.exec(f.erro)?.[1] ?? NaN);
        if (f.codigo !== 0 || Number.isNaN(alto)) erro('Não consegui abrir a gravação. Fale de novo.');
        if (alto < -45) erro('A gravação saiu muda. Confira se o microfone certo está escolhido e ligado.');   // no silêncio o Whisper inventa frases
        const r = await rodar([...c, wav], (FILA_MIN + 12) * 60_000);
        if (r.codigo === 75) erro(`A placa de vídeo está ocupada com outro trabalho há ${FILA_MIN} minutos. A gravação continua aqui: clique em Tentar de novo.`);
        if (/\bEXTERNO\b/.test(r.erro)) erro('Na porta do Whisper atende um serviço que não é desta máquina. Não mandei a sua voz.');
        if (r.codigo !== 0) { console.error('falar:', r.erro.trim().split('\n').slice(-3).join(' | ')); erro('A transcrição falhou. A gravação continua aqui: clique em Tentar de novo.'); }
        const texto = r.saida.replace(/\s+/g, ' ').trim();
        if (!texto) erro('Não entendi nenhuma palavra. Fale mais perto do microfone.');
        return { texto };
      } finally { juntos--; fs.rmSync(veio, { force: true }); fs.rmSync(wav, { force: true }); }
    },
  };
}
