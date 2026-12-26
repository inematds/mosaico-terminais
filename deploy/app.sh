#!/usr/bin/env bash
# Um app gráfico numa tela virtual só dele: app.sh <pasta> <largura>x<altura>
# <pasta>/comando traz, separados por \0: uma marca que só o programa principal tem na linha dele (ou vazio) e o comando.
# Roda num serviço próprio do systemd (KillMode=mixed): fechar o app fecha a tela junto, e reiniciar o Mosaico não o derruba.
set -u
pasta=$1 tamanho=$2
umask 077; mapfile -d '' -t comando < "$pasta/comando"
marca=${comando[0]}; comando=("${comando[@]:1}")
export XAUTHORITY="$pasta/x"; unset WAYLAND_DISPLAY
senha=$(mcookie); xauth -q add :0 . "$senha"          # o servidor aceita qualquer senha do arquivo; o número certo vem depois
Xvfb -displayfd 5 -screen 0 "${tamanho}x24" -nolisten tcp -auth "$XAUTHORITY" 5> "$pasta/numero" 2>/dev/null &
tela=$! espelho=
# sair por bem, o espelho antes da tela: morto à força, o x11vnc deixa memória compartilhada presa até reiniciar a máquina
trap '[[ -n "$espelho" ]] && kill $espelho 2>/dev/null && wait $espelho 2>/dev/null; kill $tela 2>/dev/null; wait $tela 2>/dev/null' EXIT
for _ in {1..230}; do [[ -s "$pasta/numero" ]] && break; sleep .1; done
n=$(tr -d '[:space:]' < "$pasta/numero")
[[ "$n" =~ ^[0-9]+$ ]] || { echo 'a tela virtual não subiu'; exit 1; }
export DISPLAY=":$n"; xauth -q add "$DISPLAY" . "$senha"
openbox 2>/dev/null &
# só por arquivo de socket, na pasta fechada do Mosaico: nenhuma porta de rede é aberta
x11vnc -display "$DISPLAY" -auth "$XAUTHORITY" -unixsock "$pasta/vnc" -rfbport 0 -forever -shared -nopw -nosel -onetile -quiet >/dev/null 2>&1 &
espelho=$!
echo "$DISPLAY" > "$pasta/tela"

"${comando[@]}" >/dev/null 2>&1 &
app=$!
principal() { [[ -n "$marca" ]] && pgrep -o -f -- "$marca( |\$)"; }
fechar() {                                            # o programa sai primeiro, para gravar os logins no perfil
  pid=$(principal) && kill "$pid" 2>/dev/null
  for _ in {1..30}; do principal >/dev/null || break; sleep .1; done
  exit 0
}
trap fechar TERM INT
# programa de snap sai deste serviço e vai para um grupo dele: o teto de memória precisa ir junto
( for _ in {1..20}; do
    sleep .5
    for e in $(grep -lzx "DISPLAY=$DISPLAY" /proc/[0-9]*/environ 2>/dev/null); do
      g=$(sed -n 's|.*/||p' "${e%/environ}/cgroup" 2>/dev/null)
      [[ "$g" == snap.*.scope ]] && { systemctl --user set-property --runtime "$g" MemoryMax="${MOSAICO_APP_MEMORIA:-4G}"; exit; }
    done
  done ) &
wait "$app"
