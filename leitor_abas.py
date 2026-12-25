#!/usr/bin/env python3
"""Lê o texto visível de cada aba do GNOME Terminal pela acessibilidade (AT-SPI).

Fica aberto e conversa por linhas JSON: recebe {"id":1,"cmd":"ler"} ou
{"id":2,"cmd":"focar","titulo":"..."} e responde {"id":...,"ok":true,...}.
Só lê a tela. "focar" troca a aba visível no RDP; nunca digita nada.
"""
import json
import re
import subprocess
import sys
import time

import gi
gi.require_version("Atspi", "2.0")
from gi.repository import Atspi  # noqa: E402


def terminais():
    """Gera (aba, terminal, janela) de cada aba. Janela de aba única não tem 'page tab'."""
    raiz = Atspi.get_desktop(0)
    raiz.clear_cache()      # processo longo: sem isto o texto fica velho (Cache.NONE trava a leitura)

    def anda(o, aba, janela, nivel):
        if o is None or nivel > 25:
            return
        papel = o.get_role_name()
        if papel == "frame":
            janela = o
        elif papel == "page tab":
            aba = o
        elif papel == "terminal":
            yield aba, o, janela
            return
        for i in range(o.get_child_count()):
            yield from anda(o.get_child_at_index(i), aba, janela, nivel + 1)

    for i in range(raiz.get_child_count()):
        app = raiz.get_child_at_index(i)
        if app is not None and app.get_name() == "gnome-terminal-server":
            yield from anda(app, None, None, 0)


def titulo(aba, janela):
    alvo = aba or janela
    return (alvo.get_name() if alvo else "") or ""


def ler():
    abas = []
    for aba, term, janela in terminais():
        try:
            n = Atspi.Text.get_character_count(term)
            abas.append({
                "titulo": titulo(aba, janela),
                "texto": Atspi.Text.get_text(term, 0, n),
                "visivel": term.get_state_set().contains(Atspi.StateType.SHOWING),
            })
        except Exception:                       # aba fechou no meio da leitura
            continue
    return {"abas": abas}


def limpo(t):
    return re.sub(r"^[\W_]+", "", t).strip()      # o símbolo do Claude gira: ◐ ◑


def focar(alvo):
    achadas = [t for t in terminais() if limpo(titulo(t[0], t[2])) == limpo(alvo)]
    if len(achadas) != 1:
        return {"ok": False, "erro": "Não achei uma aba única com esse nome no RDP. Ela mudou de nome, fechou ou há outra igual."}
    aba, _, janela = achadas[0]
    if aba is not None:
        Atspi.Selection.select_child(aba.get_parent(), aba.get_index_in_parent())
    # traz a janela para a frente, se o wmctrl enxergar a tela do RDP
    time.sleep(0.2)
    subprocess.run(["wmctrl", "-a", limpo(janela.get_name() if janela else alvo)], timeout=3, capture_output=True)
    return {}


for linha in sys.stdin:
    pedido = {}
    try:
        pedido = json.loads(linha)
        r = ler() if pedido["cmd"] == "ler" else focar(pedido["titulo"])
        resposta = {"id": pedido["id"], "ok": True, **r}
    except Exception as e:
        resposta = {"id": pedido.get("id"), "ok": False, "erro": f"{type(e).__name__}: {e}"}
    print(json.dumps(resposta, ensure_ascii=False), flush=True)
