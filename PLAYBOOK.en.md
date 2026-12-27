# Mosaico: building from scratch

The [README](README.en.md) shows how to install the ready-made kit. This playbook is for anyone who wants to **build their own Mosaico** with the help of Claude Code or Codex, from an empty folder to a live page.

## 1. What you will build

A page on your Linux computer that shows every open terminal, sets apart the ones waiting for your answer and lets you type into them from the browser.

```mermaid
flowchart LR
  A[GNOME Terminal tabs] -->|read-only| F[fontes.mjs]
  B[Terminals in tmux] --> F
  C[Claude Code logs] --> F
  F --> L[logica.mjs: what is the state?]
  L --> S[servidor.mjs]
  S -->|every 2.5 s| P[Page in the browser]
  P -->|what you type| S
  S --> B
```

The core idea: **read everything, type only into tmux**. tmux is the program that keeps a terminal alive with no window open. In a regular tab, the page only watches: there is no way to send text to a specific tab without the risk of typing into the wrong one.

## 2. Before you start

- Linux with systemd, Node 20 or newer, `tmux`, `git`, `jq` and a compiler (on Ubuntu, the `build-essential` package).
- To read the GNOME Terminal tabs: `python3-gi`, `gir1.2-atspi-2.0` and `wmctrl`.
- Claude Code or Codex open in the new folder. The prompts below are for it.
- Cost: Mosaico doesn't call any AI or API. Building with the AI uses your subscription's limit.
- Tested on Ubuntu, on December 25, 2026, with version 1.11.6.

## 3. The final tree

```
mosaico/
├── logica.mjs          decides the state of each terminal (no disk, no process)
├── numeros.mjs         fixed number for each terminal
├── depois.mjs          questions set aside in Ver depois (See later) and the OK for Pronto (Ready)
├── preferencias.mjs    order, colors and what shows on the card
├── projeto.mjs         works out which project the conversation is touching
├── recuperar.mjs       notes what is open, for after a reboot
├── codex.mjs           Codex quota, read from the local logs
├── sinal.mjs           Codex · sem sinal / no signal
├── fundo.mjs           bots, scheduled tasks and services
├── leitor_abas.py      reads the text of the GNOME Terminal tabs
├── fontes.mjs          brings together tabs, tmux and logs
├── acesso.mjs          access code and login
├── apps.mjs            opens browser, apps and the desktop mirror
├── programas.mjs       reads the installed programs and knows how to open each one
├── arquivos.mjs        view, download and upload, only in the projects folder
├── servidor.mjs        page, login and live connection
├── comando.mjs         fixes the project name from the terminal
├── mosaico.sh          installs, shows the code and the address
├── publico/            the screen
├── deploy/             systemd service and tmux settings
├── extras/             helpers for your launcher
└── testes/             one file per piece
```

## 4. Steps

The ready-made kit works as an answer key: download it into a folder alongside and use its tests to check each piece your AI writes.

### Step 1 · Folder, answer key and dependencies

🧠 Who does it: you, in the terminal.

```bash
mkdir mosaico && git clone https://github.com/inematds/mosaico-terminais gabarito
cd mosaico && mkdir testes publico deploy extras
cp ../gabarito/package.json ../gabarito/package-lock.json .
npm ci --no-audit --no-fund
```

Check: `node -e "import('node-pty').then(() => console.log('ok'))"` → `ok`

### Step 2 · Deciding the state of a terminal

🤖 Who does it: Claude Code or Codex. Copy the test first: `cp ../gabarito/testes/logica.test.mjs testes/`

```
Write logica.mjs with pure functions only, no disk and no process. Read testes/logica.test.mjs, which gives the names and the
behavior. Rules: a choice menu on screen or a line with "Sua resposta:" (Your answer:) is "esperando" (waiting); busy is
"trabalhando" (working); a command that keeps running after the answer is "fundo" (background); "Pode fechar o terminal"
(You can close the terminal) with no question is "fechar" (close); stopped without saying that is "parado" (stopped); a
terminal without Claude is "livre" (free). A question from an old message, already answered, doesn't count. When in doubt,
don't make things up.
```

Check: `node --test testes/logica.test.mjs` → `fail 0`

### Step 3 · The pieces that store things

🤖 Who does it: Claude Code or Codex. Copy the tests first: `cp ../gabarito/testes/{numeros,projeto,codex}.test.mjs testes/`

```
Write numeros.mjs, projeto.mjs and codex.mjs, one at a time, based on each one's test in testes/. Then write
depois.mjs, preferencias.mjs and recuperar.mjs with the same shape: a function that takes the state folder and returns the
actions. Store everything in JSON files in the .state folder. recuperar.mjs stores only the name, folder and account of the
open conversations, never the content. No network.
In depois.mjs, also create criarOk: a "fechar" card shows as "pronto" until it gets an OK, and the OK ends when the conversation goes back to work.
```

Check: `node --test testes/{numeros,projeto,codex}.test.mjs` → `fail 0`. The tests for `depois`, `preferencias` and `recuperar` start the server and are left for step 5.

### Step 4 · Reading the sources

🤖 Who does it: Claude Code or Codex. Copy first: `cp ../gabarito/deploy/tmux.conf deploy/ && cp ../gabarito/testes/fundo.test.mjs testes/`

```
Write leitor_abas.py, which reads the text of the GNOME Terminal tabs through the system's accessibility layer and clears
the cache on every read, and fontes.mjs, which brings together the tabs, the tmux terminals on a dedicated socket and the
Claude Code session logs. Reading the tabs must never freeze the page: wait at most 1.5 seconds and use the last read. A new
terminal starts in its own systemd scope, so it doesn't die with the dashboard. Write fundo.mjs, read-only, for bots, timers
and services.
```

Check: `node --test testes/fundo.test.mjs` → `fail 0`

### Step 5 · Server with the door locked

🤖 Who does it: Claude Code or Codex. This is the step that calls for the most care: whoever gets into this page types into your terminals. The screen lives in `publico/`; start with the one from the answer key and change it later:

```bash
cp ../gabarito/publico/* publico/ && cp ../gabarito/comando.mjs ../gabarito/mosaico.sh . && cp ../gabarito/extras/* extras/ && cp ../gabarito/testes/*.mjs testes/
```

```
Write acesso.mjs and servidor.mjs. Listen only on 127.0.0.1 and, if it exists, on the Tailscale address; never on 0.0.0.0.
Require the access code, lock for one minute after 8 wrong attempts and check the Host and the Origin of every request,
including on the WebSocket. A malformed path must not bring the server down. Every 2.5 seconds, only while a page is open,
send the snapshot of the terminals. On /ws/terminal, connect the browser to tmux with node-pty. Use testes/servidor.test.mjs
as the specification.
```

Check: `npm test` → `fail 0`. The `apps` and `arquivos` tests only pass after Step 7.

### Step 6 · Seeing it with your own eyes

🧠 Who does it: you. Separate port, state and tmux, so nothing gets mixed up with anything else:

```bash
MOSAICO_PORTA=8899 MOSAICO_REDE=local MOSAICO_ABAS=0 MOSAICO_TMUX=mosaico-teste MOSAICO_ESTADO="$HOME/mosaico-teste" node servidor.mjs
```

Check: `Mosaico em http://127.0.0.1:8899` appears. Open the page, sign in with the code the program saved in `~/mosaico-teste`, create a terminal and type `date`. Stop the server with `Ctrl+C`: the terminal is still in the list from `tmux -L mosaico-teste ls`.

Also ask for this, and check it on screen:

```
On the grid: a Chats group on top (tmux sessions opened by the Chat button); a Pronto (Ready) group with an OK button that
moves the card to Pode fechar; a Separar (Pop out) button, on the card and in full screen, that opens the terminal in its
own window and shows Trazer de volta (Bring back), using BroadcastChannel in the same browser. The order only changes from
the Ordenar menu; dragging works only in "minha ordem" (my order).
```

Check: click OK, Separar and Trazer de volta, and watch the card move.

### Step 7 · Open apps and files (optional)

🤖 Who does it: Claude Code or Codex. Install first: `sudo apt install xvfb x11vnc openbox xdotool xauth xclip ffmpeg dbus`, plus Chromium or Google Chrome.

```
Write arquivos.mjs, programas.mjs, apps.mjs and deploy/app.sh. Each app runs in its own systemd service, with a virtual screen (Xvfb), and reaches the page through noVNC, over a socket file, without opening a network port. Limit it to 5 apps, with a changeable maximum. The files screen shows only the projects folder, without hidden files, and does not delete or replace anything. A user's .html page must never run at the Mosaico address, because it would be able to control the terminals. When closing, shut down x11vnc before the screen. Use testes/apps.test.mjs and testes/arquivos.test.mjs as the specification.
```

Check: `npm test` with no failures. Then open an app from the page, close it and see if the card disappears.

## 5. Keeping it running and keeping an eye on it

Copy the service file in `deploy/` from the answer key. Then:

- Install the service: `./mosaico.sh instalar`. Don't do this on top of a Mosaico that is already in use, because the service name is the same.
- See whether it is up: `./mosaico.sh estado`. Logs: `journalctl --user -u mosaico-terminais`.
- Come back on its own after a reboot: the installer shows the missing command, if one is missing.
- Stop: `./mosaico.sh parar`. The tmux terminals stay open.

## 6. When things go wrong

| What happened | Fix |
|---|---|
| A `//` path brought the dashboard down, with no login | `try` around the `new URL` and the terminal resize |
| With the remote screen silent, the page waited 8 seconds | wait at most 1.5 s and use the last read |
| A new terminal started without a graphical display | compare the program name, not the whole command |
| Reading the tabs froze | clear the accessibility cache on every read, instead of turning it off |
| After many apps were opened and closed, no more would open | shut down `x11vnc` gently: if it is force-killed, it leaves shared memory stuck |
| GNOME apps had no window | give each app its own D-Bus, with only the minimum |

## 7. Next steps

- Another terminal AI: teach `logica.mjs` to recognize its question and write the test first.
- Another terminal program: swap out `leitor_abas.py`. The rest doesn't change.
- Ideas not built yet: answering straight from the card, two screens side by side and a notification on your phone.
