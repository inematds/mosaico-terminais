// PDF, imagem ou zip colados (ou arrastados) no terminal: guarda uma cópia aqui e devolve o endereço.
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const LIMITE = 25 * 1024 * 1024;
const TIPOS = /\.(pdf|png|jpe?g|gif|webp|zip)$/i;

export async function guardar(estado, nome, partes, erro) {
  // só letra, número, ponto, traço e sublinhado: o endereço vai para a linha do terminal sem aspas
  const limpo = path.basename(String(nome ?? '')).normalize('NFC').replace(/[^\p{L}\p{N}._-]+/gu, '_').replace(/^[._-]+/, '').slice(-80);
  if (!TIPOS.test(limpo)) erro('Só PDF, imagem (png, jpg, gif, webp) ou zip.');
  const pedacos = []; let n = 0;
  for await (const p of partes) { n += p.length; if (n <= LIMITE) pedacos.push(p); }   // lê até o fim para a resposta chegar ao navegador
  if (n > LIMITE) erro('Arquivo grande demais: o limite é 25 MB.');
  if (!n) erro('O arquivo chegou vazio.');
  const pasta = path.join(estado, 'anexos', `${Date.now().toString(36)}-${randomBytes(3).toString('hex')}`);
  fs.mkdirSync(pasta, { recursive: true, mode: 0o700 });
  const caminho = path.join(pasta, limpo);
  fs.writeFileSync(caminho, Buffer.concat(pedacos), { mode: 0o600, flag: 'wx' });
  return caminho;
}
