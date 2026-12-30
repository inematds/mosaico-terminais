#!/usr/bin/env python3
"""Itens, cada um com as suas frases (JSON na entrada), viram som cru (16 bits, mono) na saída, com o Piper.

O segundo em que cada item começa sai no canal de erro: "marca 12.345". Uso: fala.py <modelo.onnx>"""
import json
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


silencio(0.6)                       # o som do aparelho acorda aqui, e não em cima da primeira palavra
for item in json.load(sys.stdin):
    print(f"marca {feito / voz.config.sample_rate:.3f}", file=sys.stderr, flush=True)
    for i, frase in enumerate(item):
        for pedaco in voz.synthesize(frase):
            solta(pedaco.audio_int16_bytes)
        if i < len(item) - 1:       # a ação ("Terminei:") fica separada do que vem depois dela
            silencio(0.5 if i == 0 and frase.endswith(":") else 0.3)
    silencio(0.9)                   # entre uma resposta e outra
    fora.flush()                    # quem ouve já começa, enquanto o resto é gerado
