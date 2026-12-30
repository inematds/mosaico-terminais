#!/usr/bin/env python3
"""Frases (JSON na entrada) viram som cru (16 bits, mono) na saída, com o Piper. Uso: fala.py <modelo.onnx>"""
import json
import sys

from piper import PiperVoice

voz = PiperVoice.load(sys.argv[1])
fora = sys.stdout.buffer
silencio = lambda s: fora.write(b"\0\0" * int(voz.config.sample_rate * s))
silencio(0.6)                       # o som do aparelho acorda aqui, e não em cima da primeira palavra
for frase in json.load(sys.stdin):
    for pedaco in voz.synthesize(frase):
        fora.write(pedaco.audio_int16_bytes)
    silencio(0.3)
    fora.flush()                    # quem ouve já começa, enquanto o resto é gerado
silencio(0.4)
