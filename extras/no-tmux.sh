# no-tmux.sh — põe o lançador (cc.sh, cx.sh…) no tmux do Mosaico e mostra na mesma aba. Usar com source:
#   . ~/projetos/mosaico-terminais/extras/no-tmux.sh && no_tmux cc "$0" "$@"
# Abre no tmux só o que é conversa de verdade. Volta sem fazer nada (e o lançador segue direto) quando:
# já está no tmux, não há terminal (robô, cron, pipe), é -p/--help/subcomando, há chave de API no ambiente
# (o tmux não a repassa) ou NO_TMUX=1.
no_tmux() {
  local prefixo="$1" lancador a v soquete="${MOSAICO_TMUX:-inema}" nome
  lancador=$(readlink -f "$2"); shift 2
  [[ -z "${TMUX:-}" && -z "${NO_TMUX:-}" && -z "${ANTHROPIC_API_KEY:-}${OPENAI_API_KEY:-}" && -t 0 && -t 1 ]] || return 0
  command -v tmux >/dev/null || return 0
  case "${1:-}" in ""|-*|resume|fork) ;; *[[:space:]]*) ;; *) return 0 ;; esac      # palavra solta = subcomando (mcp, exec…)
  for a in "$@"; do case "$a" in -p|--print|-h|--help|-v|-V|--version) return 0 ;; esac; done

  # o tmux guarda o ambiente de quando nasceu: repõe o desta aba e apaga o que aqui não existe
  local -a amb=(env)
  for v in CLAUDE_CONFIG_DIR CLAUDE_CONTA_AUTO CC_CONTA_FORCE CX_CONTA CODEX_HOME CODEX_CONTA_AUTO DISPLAY XAUTHORITY PATH ANTHROPIC_API_KEY OPENAI_API_KEY; do
    [[ -n "${!v+x}" ]] || amb+=(-u "$v")
  done
  for v in CLAUDE_CONFIG_DIR CLAUDE_CONTA_AUTO CC_CONTA_FORCE CX_CONTA CODEX_HOME CODEX_CONTA_AUTO DISPLAY XAUTHORITY PATH; do
    [[ -n "${!v+x}" ]] && amb+=("$v=${!v}")
  done
  local conf="$HOME/.config/inema/tmux-cc.conf"
  [[ -r "$conf" ]] || conf="$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")/../deploy/tmux.conf"
  nome="$prefixo-$(basename "$PWD" | tr -c 'A-Za-z0-9_\n-' '-' | cut -c1-40)-$$"
  local linha; linha="$(printf '%q ' "${amb[@]}" bash "$lancador" "$@") || { echo; read -rp 'Saiu com erro. Enter para fechar. '; }"
  local -a criar=(tmux -u -L "$soquete" -f "$conf" new-session -d -s "$nome" -c "$PWD" -x "$(tput cols)" -y "$(tput lines)" "$linha")
  # escopo próprio: fechar a aba ou cair o RDP não leva o terminal junto
  systemd-run --user --scope --quiet --collect "${criar[@]}" 2>/dev/null || "${criar[@]}" || return 0
  exec tmux -u -L "$soquete" attach-session -t "=$nome"
}
