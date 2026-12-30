| data | o que quebrou | menor correção | prompt \| infra |
|---|---|---|---|
| 2026-12-30 | clicar num terminal separado abria uma aba em branco: `window.open('', nome)` só acha a janela aberta por aquela mesma aba; e, com essa aba fechada, o aviso do `pagehide` se perdia e o cartão ficava preso em "Em outra janela" | se vier em branco, carregar o terminal nela e fechar a antiga; a janela avisa antes de fechar | infra |
| 2026-12-30 | no Ouvir, a palavra "Terminei" não era ouvida: estava no áudio, mas o som do PC levava mais de 1 s para acordar, e 0,6 s de silêncio não o acordava | toque suave no começo e a primeira palavra só em 1,6 s, sempre em velocidade normal | infra |
| 2026-12-30 | o botão Voltar do Ouvir não fazia nada: `irPara` já existia em `arquivos.js`, carregado depois, e valeu a de lá (pego no teste, antes de ir ao ar) | nome próprio, e um teste que recusa nome repetido entre os arquivos da página | infra |
| 2026-12-30 | Ouvir cortava o começo, travava em frase longa e desistia: cada frase era uma fala separada da voz do navegador, e o teste usava uma voz simulada | um áudio só, gerado aqui com o Piper, com silêncio no começo; o teste confere que o áudio chega inteiro | infra |
| 2026-12-29 | na Lista, "sem commit" ficava por cima do nome: o aviso dividia uma coluna fixa com o número e o estado | coluna própria para os avisos, medida em 6 larguras com todos os casos | infra |
| 2026-12-29 | colar um zip pelo botão direito dividia o terminal em dois: o clique abria também o menu do tmux, e o "h" de `/home` era o atalho de dividir | a página não manda mais o botão direito para o tmux | infra |
| 2026-12-28 | com agentes no fundo o Claude grava `busy` mesmo parado: o cartão ficava em **Trabalhando** e escondia a pergunta aberta | ler a última linha da conversa ("Waiting for N … to finish"), com telas reais no teste | infra |
| 2026-12-28 | sessão com pergunta aberta em "🧠 precisa de você" aparecia em **Pronto**: "Pode fechar o terminal" vencia, e só "Sua resposta:" contava como pergunta | 🧠 com "?" ou "Sem resposta, assumo" conta como pergunta, com teste do texto real | prompt \| infra |
| 2026-12-28 | no toque, o link do terminal só abria uma vez: o xterm não procura o link de novo no mesmo ponto | a cada `touchstart`, um `mousemove` falso em outra linha antes do toque | infra |
| 2026-12-26 | terminal abria todo escuro: a página editada ia ao ar na hora, com o serviço ainda antigo (sem a rota de `arquivos.js`) | `instalar` copia para `~/.local/lib/mosaico-terminais` e o serviço roda de lá | infra |
| 2026-12-26 | `x11vnc` morto à força deixava 47 pedaços de memória compartilhada por app; depois de 86 apps de teste, bateu no limite da máquina (4096) e nenhum app abria | encerrar o `x11vnc` antes da tela, `-onetile`, e teste que conta os pedaços | infra |
| 2026-12-26 | Apps: programas do GNOME ficavam sem janela num D-Bus novo, esperando serviços do desktop | D-Bus do app só com dconf e gvfs (`deploy/dbus-app.conf`) | infra |
| 2026-12-26 | clicar em `arquivo.md:12` no terminal não fazia nada: parecia um endereço `algo:` | não tratar como endereço quando vem número depois dos dois-pontos | infra |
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
