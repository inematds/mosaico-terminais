# Mosaico: construir do zero

O [README](README.md) mostra como instalar o kit pronto. Este playbook é para quem quer **construir o próprio Mosaico** com a ajuda do Claude Code ou do Codex, da pasta vazia até a página no ar.

## 1. O que você vai construir

Uma página no seu computador Linux que mostra todos os terminais abertos, separa quem espera a sua resposta e deixa você digitar neles pelo navegador.

```mermaid
flowchart LR
  A[Abas do GNOME Terminal] -->|só leitura| F[fontes.mjs]
  B[Terminais no tmux] --> F
  C[Registros do Claude Code] --> F
  F --> L[logica.mjs: qual é o estado?]
  L --> S[servidor.mjs]
  S -->|a cada 2,5 s| P[Página no navegador]
  P -->|o que você digita| S
  S --> B
```

A ideia central: **ler tudo, digitar só no tmux**. O tmux é o programa que mantém um terminal vivo sem janela aberta. Na aba comum, a página só olha: não há como mandar texto para uma aba específica sem o risco de digitar na aba errada.

## 2. Antes de começar

- Linux com systemd, Node 20 ou mais novo, `tmux`, `git`, `jq` e compilador (no Ubuntu, o pacote `build-essential`).
- Para ler as abas do GNOME Terminal: `python3-gi`, `gir1.2-atspi-2.0` e `wmctrl`.
- Claude Code ou Codex aberto na pasta nova. Os pedidos abaixo são para ele.
- Custo: o Mosaico não chama IA nem API. Construir com a IA usa o limite da sua assinatura.
- Testado no Ubuntu, em 25/12/2026, na versão 1.11.6.

## 3. A árvore final

```
mosaico/
├── logica.mjs          decide o estado de cada terminal (sem disco, sem processo)
├── numeros.mjs         número fixo de cada terminal
├── depois.mjs          perguntas separadas em Ver depois e o OK de quem está Pronto
├── preferencias.mjs    ordem, cores e o que aparece no cartão
├── projeto.mjs         descobre em que projeto a conversa mexe
├── recuperar.mjs       anota o que está aberto, para depois de um reinício
├── codex.mjs           cota do Codex, lida dos registros locais
├── sinal.mjs           Codex de cada terminal e há quanto tempo a conversa não grava (sem sinal)
├── fundo.mjs           robôs, tarefas com hora e serviços
├── leitor_abas.py      lê o texto das abas do GNOME Terminal
├── fontes.mjs          junta abas, tmux e registros
├── acesso.mjs          código de acesso e login
├── apps.mjs            abre navegador, apps e o espelho do desktop
├── programas.mjs       lê os programas instalados e sabe abrir cada um
├── arquivos.mjs        ver, baixar e enviar, só na pasta de projetos
├── servidor.mjs        página, login e ligação ao vivo
├── comando.mjs         corrige o nome do projeto pelo terminal
├── mosaico.sh          instala, mostra o código e o endereço
├── publico/            a tela
├── deploy/             serviço do systemd e ajustes do tmux
├── extras/             ajudantes para o seu lançador
└── testes/             um arquivo por peça
```

## 4. Passos

O kit pronto serve de gabarito: baixe numa pasta ao lado e use os testes dele para conferir cada peça que a sua IA escrever.

### Passo 1 · Pasta, gabarito e dependências

🧠 Quem faz: você, no terminal.

```bash
mkdir mosaico && git clone https://github.com/inematds/mosaico-terminais gabarito
cd mosaico && mkdir testes publico deploy extras
cp ../gabarito/package.json ../gabarito/package-lock.json .
npm ci --no-audit --no-fund
```

Conferência: `node -e "import('node-pty').then(() => console.log('ok'))"` → `ok`

### Passo 2 · Decidir o estado de um terminal

🤖 Quem faz: Claude Code ou Codex. Copie antes o teste: `cp ../gabarito/testes/logica.test.mjs testes/`

```
Escreva logica.mjs só com funções puras, sem disco e sem processo. Leia testes/logica.test.mjs, que diz os nomes e o
comportamento. Regras: menu de escolha na tela ou uma linha com "Sua resposta:" é "esperando"; ocupado é "trabalhando";
comando que segue depois da resposta é "fundo"; "Pode fechar o terminal" sem pergunta é "fechar"; parou sem dizer isso é
"parado"; terminal sem Claude é "livre". Pergunta de uma mensagem antiga, já respondida, não conta. Na dúvida, não invente.
```

Conferência: `node --test testes/logica.test.mjs` → `fail 0`

### Passo 3 · As peças que guardam

🤖 Quem faz: Claude Code ou Codex. Copie antes os testes: `cp ../gabarito/testes/{numeros,projeto,codex}.test.mjs testes/`

```
Escreva numeros.mjs, projeto.mjs e codex.mjs, um de cada vez, a partir do teste de cada um em testes/. Depois escreva
depois.mjs, preferencias.mjs e recuperar.mjs com a mesma forma: uma função que recebe a pasta de estado e devolve as ações.
Guarde em arquivos JSON na pasta .state. recuperar.mjs guarda só nome, pasta e conta das conversas abertas, nunca o
conteúdo. Nada de rede.
No depois.mjs, crie também criarOk: um cartão "fechar" aparece como "pronto" até receber OK, e o OK acaba quando a conversa volta a trabalhar.
```

Conferência: `node --test testes/{numeros,projeto,codex}.test.mjs` → `fail 0`. Os testes de `depois`, `preferencias` e `recuperar` sobem o servidor e ficam para o passo 5.

### Passo 4 · Ler as fontes

🤖 Quem faz: Claude Code ou Codex. Copie antes: `cp ../gabarito/deploy/tmux.conf deploy/ && cp ../gabarito/testes/fundo.test.mjs testes/`

```
Escreva leitor_abas.py, que lê o texto das abas do GNOME Terminal pela acessibilidade do sistema e limpa o cache a cada
leitura, e fontes.mjs, que junta as abas, os terminais do tmux num soquete próprio e os registros de sessão do Claude Code.
A leitura das abas nunca pode travar a página: espere no máximo 1,5 segundo e use a última leitura. Terminal novo nasce num
escopo próprio do systemd, para não morrer com o painel. Escreva fundo.mjs, só leitura, para robôs, timers e serviços.
```

Conferência: `node --test testes/fundo.test.mjs` → `fail 0`

### Passo 5 · Servidor com porta fechada

🤖 Quem faz: Claude Code ou Codex. É o passo que pede mais cuidado: quem entra nesta página digita nos seus terminais. A tela fica em `publico/`; comece pela do gabarito e mude depois:

```bash
cp ../gabarito/publico/* publico/ && cp ../gabarito/comando.mjs ../gabarito/mosaico.sh . && cp ../gabarito/extras/* extras/ && cp ../gabarito/testes/*.mjs testes/
```

```
Escreva acesso.mjs e servidor.mjs. Escute só em 127.0.0.1 e, se existir, no endereço do Tailscale; nunca em 0.0.0.0. Exija o
código de acesso, trave por um minuto depois de 8 erros e confira o Host e a Origin de cada pedido, inclusive no WebSocket.
Caminho torto não pode derrubar o servidor. A cada 2,5 segundos, só enquanto houver página aberta, mande o retrato dos
terminais. Em /ws/terminal, ligue o navegador ao tmux com node-pty. Use testes/servidor.test.mjs como especificação.
```

Conferência: `npm test` → `fail 0`. Os testes `apps` e `arquivos` só passam depois do Passo 7.

### Passo 6 · Olhar com os próprios olhos

🧠 Quem faz: você. Porta, estado e tmux separados, para não misturar com nada:

```bash
MOSAICO_PORTA=8899 MOSAICO_REDE=local MOSAICO_ABAS=0 MOSAICO_TMUX=mosaico-teste MOSAICO_ESTADO="$HOME/mosaico-teste" node servidor.mjs
```

Conferência: aparece `Mosaico em http://127.0.0.1:8899`. Abra a página, entre com o código que o programa gravou em `~/mosaico-teste`, crie um terminal e digite `date`. Pare o servidor com `Ctrl+C`: o terminal continua na lista de `tmux -L mosaico-teste ls`.

Peça também, e confira na tela:

```
Na grade: um grupo Chats no topo (sessões tmux abertas pelo botão Chat); um grupo Pronto com botão OK, que leva o cartão
para Pode fechar; um botão Separar, no cartão e na tela cheia, que abre o terminal numa janela própria e mostra Trazer de
volta (BroadcastChannel, mesmo navegador). A ordem só muda pelo menu Ordenar; arrastar vale só em "minha ordem".
```

Conferência: clique em OK, em Separar e em Trazer de volta, e veja o cartão mudar de lugar.

### Passo 7 · Abrir apps e arquivos (opcional)

🤖 Quem faz: Claude Code ou Codex. Instale antes: `sudo apt install xvfb x11vnc openbox xdotool xauth xclip ffmpeg dbus`, mais o Chromium ou o Google Chrome.

```
Escreva arquivos.mjs, programas.mjs, apps.mjs e deploy/app.sh. Cada app roda num serviço do systemd só dele, com tela virtual (Xvfb), e chega à página pelo noVNC, por um arquivo de socket, sem abrir porta de rede. Limite a 5 apps, com o máximo mudável. A tela de arquivos mostra só a pasta de projetos, sem os ocultos, e não apaga nem substitui nada. Página .html do usuário nunca pode rodar no endereço do Mosaico, porque mandaria nos terminais. Ao fechar, encerre o x11vnc antes da tela. Use testes/apps.test.mjs e testes/arquivos.test.mjs como especificação.
```

Conferência: `npm test` sem nenhuma falha. Depois abra um app pela página, feche e veja se o cartão some.

## 5. Deixar ligado e acompanhar

Copie do gabarito o arquivo de serviço de `deploy/`. Depois:

- Instalar o serviço: `./mosaico.sh instalar`. Não faça isso por cima de um Mosaico já em uso, porque o nome do serviço é o mesmo.
- Ver se está no ar: `./mosaico.sh estado`. Registros: `journalctl --user -u mosaico-terminais`.
- Voltar sozinho depois de reiniciar: o instalador mostra o comando que falta, se faltar.
- Parar: `./mosaico.sh parar`. Os terminais do tmux continuam abertos.

## 6. Quando der errado

| O que aconteceu | Correção |
|---|---|
| Um caminho `//` derrubava o painel, sem login | `try` em volta do `new URL` e do ajuste de tamanho do terminal |
| Com a tela remota muda, a página esperava 8 segundos | esperar no máximo 1,5 s e usar a última leitura |
| Terminal novo nascia sem tela gráfica | comparar o nome do programa, não o comando inteiro |
| A leitura das abas travava | limpar o cache da acessibilidade a cada leitura, em vez de desligá-lo |
| Depois de muitos apps abertos e fechados, nenhum abria mais | encerrar o `x11vnc` por bem: morto à força, ele deixa memória compartilhada presa |
| Apps do GNOME ficavam sem janela | dar a cada app um D-Bus próprio, só com o mínimo |

## 7. Próximos passos

- Outra IA de terminal: ensine `logica.mjs` a reconhecer a pergunta dela e escreva o teste antes.
- Outro programa de terminal: troque `leitor_abas.py`. O resto não muda.
- Ideias ainda não feitas: responder direto do cartão, duas telas lado a lado e aviso no celular.
