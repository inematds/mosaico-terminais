#!/usr/bin/env bash
# Statusline do Claude Code que também grava o retrato que o Mosaico lê (contexto, modelo, custo e cota).
# Ligar em ~/.claude/settings.json: "statusLine": {"type":"command","command":"bash /caminho/extras/statusline.sh"}
# Já tem uma statusline? Copie só o bloco do retrato para o fim dela. Precisa do jq.
entrada=$(cat)
sid=$(jq -r '.session_id // empty' <<<"$entrada")
if [[ "$sid" =~ ^[A-Za-z0-9-]{8,64}$ ]]; then
  pasta="${TERMINAIS_DIR:-$HOME/.local/share/inema/terminais}/estado"; mkdir -p "$pasta"
  jq -c --argjson em "$(date +%s)" '{em:$em, session_id, cwd, modelo:.model.display_name, esforco:(.effort.level // null),
    ctx_pct:.context_window.used_percentage, ctx_tokens:.context_window.total_input_tokens, custo_usd:.cost.total_cost_usd,
    linhas_mais:.cost.total_lines_added, linhas_menos:.cost.total_lines_removed,
    cota_5h:.rate_limits.five_hour.used_percentage, cota_5h_reset:(.rate_limits.five_hour.resets_at | if . then strflocaltime("%H:%M") else null end),
    cota_semana:.rate_limits.seven_day.used_percentage, cota_semana_reset:(.rate_limits.seven_day.resets_at | if . then strflocaltime("%d/%m %H:%M") else null end)}' <<<"$entrada" > "$pasta/.$sid.tmp" && mv -f "$pasta/.$sid.tmp" "$pasta/$sid.json"
fi
jq -r '"\(.cwd) · \(.model.display_name) · ctx \(.context_window.used_percentage // 0 | round)%"' <<<"$entrada"
