#!/usr/bin/env python3
"""Itens, cada um com as suas frases (JSON na entrada), viram som cru (16 bits, mono) na saída, com o Piper.

O segundo em que cada item começa sai no canal de erro: "marca 12.345". Uso: fala.py <modelo.onnx>"""
import json
import math
import struct
import sys

from piper import PiperVoice

voz = PiperVoice.load(sys.argv[1])
fora = sys.stdout.buffer
feito = 0


def solta(som):
    global feito
    fora.write(som)
    feito += len(som) // 2


def silencio(s):
    solta(b"\0\0" * int(voz.config.sample_rate * s))


def toque():
    """Duas notas suaves: muito aparelho só acorda com som de verdade, e com silêncio engolia a primeira palavra."""
    taxa = voz.config.sample_rate
    for nota, dura in ((523.25, 0.45), (659.25, 0.65)):
        n = int(taxa * dura)
        solta(b"".join(struct.pack("<h", int(2600 * math.sin(math.pi * i / n) ** 2 * math.sin(2 * math.pi * nota * i / taxa))) for i in range(n)))


toque()
silencio(0.5)                       # a primeira palavra sai 1,6 s depois do começo
for item in json.load(sys.stdin):
    print(f"marca {feito / voz.config.sample_rate:.3f}", file=sys.stderr, flush=True)
    for i, frase in enumerate(item):
        for pedaco in voz.synthesize(frase):
            solta(pedaco.audio_int16_bytes)
        if i < len(item) - 1:       # a ação ("Terminei:") fica separada do que vem depois dela
            silencio(0.7 if i == 0 and frase.endswith(":") else 0.3)
    silencio(0.9)                   # entre uma resposta e outra
    fora.flush()                    # quem ouve já começa, enquanto o resto é gerado
