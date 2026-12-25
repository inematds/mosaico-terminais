#!/usr/bin/env bash
# mosaico.sh — instalar | codigo | endereco | abrir | estado | parar | lista | entrar <nome>
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")"
PORTA="${MOSAICO_PORTA:-8796}"; S=mosaico-terminais
case "${1:-}" in
  instalar)
    [[ -d node_modules ]] || npm ci --no-audit --no-fund
    mkdir -p ~/.config/systemd/user && sed -e "s|@PASTA@|$PWD|" -e "s|@NODE@|$(command -v node)|" deploy/$S.service > ~/.config/systemd/user/$S.service
    systemctl --user daemon-reload && systemctl --user enable $S && systemctl --user restart $S
    for _ in {1..30}; do curl -sf -o /dev/null "http://127.0.0.1:$PORTA/" && break; sleep .2; done
    [[ "$(loginctl show-user "$USER" -p Linger --value)" == yes ]] || echo "Para voltar sozinho depois de reiniciar: sudo loginctl enable-linger $USER"
    "$0" endereco ;;
  codigo) cat .state/codigo ;;
  endereco)
    echo "Nesta máquina (RDP):  http://127.0.0.1:$PORTA"
    ip=$(tailscale ip -4 2>/dev/null | head -1 || true); [[ -n "$ip" ]] && echo "De fora (Tailscale):  http://$ip:$PORTA" || true ;;
  abrir) xdg-open "http://127.0.0.1:$PORTA" ;;
  estado) systemctl --user --no-pager -n 15 status $S ;;
  parar) systemctl --user disable --now $S ;;
  lista) tmux -L inema list-sessions ;;
  entrar) exec tmux -L inema attach-session -t "=${2:?nome do terminal (veja: mosaico.sh lista)}" ;;
  *) sed -n 2p "$0"; exit 1 ;;
esac
