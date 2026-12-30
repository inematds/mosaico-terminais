#!/usr/bin/env python3
"""Falar: passa uma gravação pelo Whisper residente DESTA máquina e escreve o texto. Uso: escuta.py <audio.wav> | --aquecer

MOSAICO_WHISPER aponta o whisper_daemon.py (GET /saude, POST /transcrever). Se ninguém atende, este programa o sobe;
ele sai sozinho depois de 10 min parado. A voz não sai da máquina: outro serviço na mesma porta é recusado.
"""
import fcntl
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

DAEMON = Path(os.environ["MOSAICO_WHISPER"]).expanduser()
PYTHON = os.path.expanduser(os.environ.get("MOSAICO_WHISPER_PYTHON", "python3"))
MODELO = os.environ.get("MOSAICO_WHISPER_MODELO", "large-v3")
PORTA = int(os.environ.get("MOSAICO_WHISPER_PORTA", "7871"))
BASE = f"http://127.0.0.1:{PORTA}"


def saude():
    """None: ninguém atende. Quem atende precisa dizer que roda aqui (cuda ou cpu)."""
    try:
        d = json.loads(urllib.request.urlopen(BASE + "/saude", timeout=5).read())
    except urllib.error.HTTPError:
        d = {}
    except (OSError, ValueError):
        return None
    if d.get("device") not in ("cuda", "cpu") or "groq" in str(d.get("modelo")).lower():
        sys.exit("EXTERNO")
    return d


def garantir():
    if saude():
        return
    cache = Path.home() / ".cache"
    cache.mkdir(exist_ok=True)
    with open(cache / "whisper_daemon.lock", "w") as trava:      # a mesma trava dos outros programas que o sobem
        fcntl.flock(trava, fcntl.LOCK_EX)
        if saude():
            return
        with open(cache / "whisper_daemon.log", "a") as log:
            p = subprocess.Popen([PYTHON, str(DAEMON), "--porta", str(PORTA), "--modelo", MODELO, "--ocioso", "600"],
                                 cwd=DAEMON.parent, stdin=subprocess.DEVNULL, stdout=log, stderr=log, start_new_session=True)
        for _ in range(240):
            time.sleep(0.5)
            if saude():
                return
            if p.poll() is not None:
                break
    sys.exit("o Whisper não subiu; veja ~/.cache/whisper_daemon.log")


garantir()
if sys.argv[1] != "--aquecer":
    pedido = json.dumps({"audio": str(Path(sys.argv[1]).resolve()), "lang": "pt"}).encode()
    r = urllib.request.urlopen(urllib.request.Request(BASE + "/transcrever", data=pedido, headers={"Content-Type": "application/json"}), timeout=600)
    print(" ".join(s["text"].strip() for s in json.loads(r.read())["segments"]).strip())
