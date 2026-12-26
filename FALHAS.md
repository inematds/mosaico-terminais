| data | o que quebrou | menor correção | prompt \| infra |
|---|---|---|---|
| 2026-12-26 | Abrir app: a janela de escolher arquivo do Chromium abria no desktop do RDP, e não dentro do app | cortar o D-Bus da sessão só dentro do snap (`snap run --shell`) | infra |
| 2026-12-26 | Abrir app: o `x11vnc` não levava o texto copiado nem colado | `xclip` pelo servidor, conferindo o texto antes de mandar a tecla | infra |
| 2026-12-26 | abas vazias do RDP sem como fechar, e encerrar um terminal deixava a aba para trás | botão "Fechar abas vazias" e SIGHUP no shell da aba ao encerrar | infra |
| 2026-12-25 | "Novo terminal": com muitos projetos a lista saía esmagada e não dava para escolher; os testes só usavam poucos | `grid-auto-rows: max-content` na lista | infra |
| 2026-12-25 | botão "Robôs e vigias" não batia com as abas (aba somava vigias terminados; botão não contava robôs do Codex) | aba conta só os abertos; botão soma o Codex | prompt \| infra |
| 2026-12-25 | cota do Claude vazia para quem usa só o kit: `extras/statusline.sh` não gravava os campos que o painel lê | gravar `rate_limits` da entrada da statusline, com teste | infra |
| 2026-12-25 | WebSocket com caminho `//` derrubava o painel, sem login | `try` em volta do `new URL` e do `resize` | infra |
| 2026-12-25 | com o RDP mudo, a tela inteira esperava 8 s | espera de no máximo 1,5 s; usa a última leitura e o leitor descansa 20 s | infra |
| 2026-12-25 | terminal novo nascia sem DISPLAY: a busca pegava qualquer processo com "gnome-terminal-server" no comando | comparar o nome do programa, não o comando inteiro | infra |
| 2026-12-24 | `Atspi.Cache.NONE` trava a leitura das abas (mais de 8 s) | `clear_cache()` a cada leitura (0,3 s) | infra |
