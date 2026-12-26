#!/usr/bin/env bash
# Um app gráfico numa tela virtual só dele: app.sh <pasta> <perfil> <largura>x<altura> <programa> [endereço]
# Roda num serviço próprio do systemd (KillMode=mixed): fechar o app fecha a tela junto, e reiniciar o Mosaico não o derruba.
set -u
pasta=$1 perfil=$2 tamanho=$3 programa=$4 endereco=${5:-}
umask 077; mkdir -p "$pasta" "$perfil"
export XAUTHORITY="$pasta/x"; unset WAYLAND_DISPLAY
senha=$(mcookie); xauth -q add :0 . "$senha"          # o servidor aceita qualquer senha do arquivo; o número certo vem depois
Xvfb -displayfd 5 -screen 0 "${tamanho}x24" -nolisten tcp -auth "$XAUTHORITY" 5> "$pasta/numero" 2>/dev/null &
for _ in {1..100}; do [[ -s "$pasta/numero" ]] && break; sleep .1; done
n=$(tr -d '[:space:]' < "$pasta/numero")
[[ "$n" =~ ^[0-9]+$ ]] || { echo 'a tela virtual não subiu'; exit 1; }
export DISPLAY=":$n"; xauth -q add "$DISPLAY" . "$senha"
openbox 2>/dev/null &
# só por arquivo de socket, na pasta fechada do Mosaico: nenhuma porta de rede é aberta
x11vnc -display "$DISPLAY" -auth "$XAUTHORITY" -unixsock "$pasta/vnc" -rfbport 0 -forever -shared -nopw -nosel -quiet >/dev/null 2>&1 &
echo "$DISPLAY" > "$pasta/tela"

marca="--user-data-dir=$perfil"
# sem o D-Bus da sessão: por ele, a janela de escolher arquivo e os avisos abririam no desktop (RDP), e não aqui.
# O snap precisa dele para começar, então ali o corte é feito já dentro do snap.
abrir=(env DBUS_SESSION_BUS_ADDRESS=disabled: "$programa")
[[ "$programa" == /snap/bin/chromium ]] && abrir=(snap run --shell chromium -c 'export DBUS_SESSION_BUS_ADDRESS=disabled:; exec "$SNAP/bin/chromium.launcher" "$@"' chromium)
"${abrir[@]}" "$marca" --no-first-run --no-default-browser-check --hide-crash-restore-bubble --password-store=basic --disable-gpu --mute-audio --start-maximized ${endereco:+"$endereco"} >/dev/null 2>&1 &
app=$!
principal() { pgrep -o -f -- "$marca( |\$)"; }
fechar() {                                            # o navegador sai primeiro, para gravar os logins no perfil
  pid=$(principal) && kill "$pid" 2>/dev/null
  for _ in {1..30}; do principal >/dev/null || break; sleep .1; done
  exit 0
}
trap fechar TERM INT
# o Chromium do snap sai deste serviço e vai para um grupo dele: o teto de memória precisa ir junto
( for _ in {1..20}; do
    sleep .5; g=$(sed -n 's|.*/||p' "/proc/$(principal)/cgroup" 2>/dev/null)
    [[ "$g" == snap.*.scope ]] && { systemctl --user set-property --runtime "$g" MemoryMax="${MOSAICO_APP_MEMORIA:-4G}"; break; }
  done ) &
wait "$app"
