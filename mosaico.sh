#!/usr/bin/env bash
# mosaico.sh — instalar | codigo | endereco | rede <ip|nao> | projeto [número] <nome|auto> | abrir | estado | parar | lista | entrar <nome>
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")"
PORTA="${MOSAICO_PORTA:-8796}"; S=mosaico-terminais
NO_AR="${MOSAICO_NO_AR:-$HOME/.local/lib/$S}"   # a cópia que o serviço usa: mexer nesta pasta não muda o que está no ar
case "${1:-}" in
  instalar)
    [[ -d node_modules ]] || npm ci --no-audit --no-fund
    rm -rf "$NO_AR.novo"; mkdir -p "$NO_AR.novo" .state; chmod 700 .state
    cp -a ./*.mjs ./*.py package.json publico deploy node_modules "$NO_AR.novo/"
    for f in "$NO_AR.novo"/*.mjs "$NO_AR.novo"/publico/*.js; do node --check "$f"; done   # código quebrado não troca o que está no ar
    rm -rf "$NO_AR.antes"; [[ ! -d "$NO_AR" ]] || mv "$NO_AR" "$NO_AR.antes"; mv "$NO_AR.novo" "$NO_AR"
    mkdir -p ~/.config/systemd/user && sed -e "s|@PASTA@|$NO_AR|" -e "s|@ESTADO@|$PWD/.state|" -e "s|@NODE@|$(command -v node)|" deploy/$S.service > ~/.config/systemd/user/$S.service
    systemctl --user daemon-reload && systemctl --user enable $S && systemctl --user restart $S
    for _ in {1..30}; do curl -sf -o /dev/null "http://127.0.0.1:$PORTA/" && break; sleep .2; done
    [[ "$(loginctl show-user "$USER" -p Linger --value)" == yes ]] || echo "Para voltar sozinho depois de reiniciar: sudo loginctl enable-linger $USER"
    "$0" endereco ;;
  codigo) cat .state/codigo ;;
  endereco)
    echo "Nesta máquina (RDP):  http://127.0.0.1:$PORTA"
    ip=$(tailscale ip -4 2>/dev/null | head -1 || true); [[ -n "$ip" ]] && echo "De fora (Tailscale):  http://$ip:$PORTA" || true
    for ip in $(systemctl --user show $S -p Environment --value | tr ' ' '\n' | sed -n 's/^MOSAICO_ENDERECOS=//p' | tr ',' ' '); do echo "Na rede de casa:      http://$ip:$PORTA"; done ;;
  rede)                                        # atender também num IP desta máquina na rede local
    d=~/.config/systemd/user/$S.service.d; ip="${2:?IP desta máquina na rede local, ou: nao}"
    if [[ "$ip" == nao ]]; then rm -f "$d/rede.conf"
    else
      ip -4 -o addr | grep -qF " $ip/" || { echo "$ip não é um endereço desta máquina."; exit 1; }
      mkdir -p "$d"; printf '[Service]\nEnvironment=MOSAICO_ENDERECOS=%s\n' "$ip" > "$d/rede.conf"
    fi
    systemctl --user daemon-reload; systemctl --user restart $S; sleep 1; "$0" endereco ;;
  projeto) shift; exec node comando.mjs "$@" ;;
  abrir) xdg-open "http://127.0.0.1:$PORTA" ;;
  estado) systemctl --user --no-pager -n 15 status $S ;;
  parar) systemctl --user disable --now $S ;;
  lista) tmux -L inema list-sessions ;;
  entrar) exec tmux -L inema attach-session -t "=${2:?nome do terminal (veja: mosaico.sh lista)}" ;;
  *) sed -n 2p "$0"; exit 1 ;;
esac
