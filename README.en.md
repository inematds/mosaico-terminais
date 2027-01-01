# Mosaico: all your terminals on one screen

[![Mosaico: all your terminals on one screen, see which one is waiting for your answer](guia/assets/banner-en.jpg)](https://inematds.github.io/mosaico-terminais/guia/en/)

**🇧🇷 [Português](README.md) · 🇺🇸 [English](README.en.md) · 🇪🇸 [Español](README.es.md)**

## What it is

Mosaico is a page that shows, all at once, every terminal open on your Linux computer. Each one becomes a live card: you can see which is working, which has finished and which has stopped to ask a question. One click opens the terminal full screen, on your computer or on your phone. It's for anyone who leaves several AI agents (Claude Code or Codex) working side by side and wastes time hunting for the right tab. It needs a computer running Linux.

## 📖 User guide

Full guide: **https://inematds.github.io/mosaico-terminais/guia/en/** · Build it from scratch: **[PLAYBOOK.en.md](PLAYBOOK.en.md)**

🎬 Video (in Portuguese): https://www.youtube.com/watch?v=psgnSgeNr9s

## Ask your AI to install it with you

Paste this into the Claude Code or Codex running on your computer:

```
Read the repository https://github.com/inematds/mosaico-terminais (the entire README). Explain to me in plain language what Mosaico does, what it doesn't do, and who can control my computer if they have the access code. Don't install or change anything until I say yes. Talk to me in English.

Once I say yes: check whether this computer runs Linux and what is missing from the requirements list. If you need my password to install a program, show me the command and wait for me to run it. Also tell me where to paste that command. Download the kit into a folder of mine, run the tests, and show me the result. Then install it, tell me the address to open and how to see the access code, and let me know if any command is still needed for Mosaico to come back on its own when the computer restarts. Don't publish this page on the internet, and don't turn on local network access unless I ask.

If I use Claude Code, ask whether you can turn on the kit's extras/statusline.sh, so the cards show the context and the model, and the top shows the usage limit. If I already have a statusline, combine the two without deleting mine.

At the end, ask whether you can add this rule to my instructions file (CLAUDE.md or AGENTS.md): "when you need me, end with: Sua resposta: (the question). When everything is done, end with: Pode fechar o terminal". Keep the phrases "Sua resposta:" and "Pode fechar o terminal" in Portuguese, because that is how Mosaico recognizes them.
```

## How much it costs

Mosaico is free and doesn't call any AI or API. If you use Claude Code or Codex inside the terminals, you keep spending your own subscription, just as you already did.

## What's in the kit

This kit lets you follow and control several terminals without hunting for tabs. For that, you get:

- **Live grid:** state, open question, context, model and account of each terminal.
- **Quota for each account:** at the top, how much of Claude and Codex has been used, in the 5-hour window and in the week, and when it resets.
- **Robôs e vigias (Robots and watchers):** what runs without a screen. Each Claude or Codex called by a program, with the request it received, the last thing it did and who triggered it; plus the machine's schedules and services.
- **Bots na grade (Bots on the grid):** one card for each of your bots, at the top, with its status, latest requests and last reply. Click to open the list with the full replies and, if the bot stores the conversation, continue it in a terminal. It is off by default (see **Bots**, below).
- **Separar (Pop out):** opens a terminal in its own window, to move to another monitor; **Trazer de volta** (Bring back) closes it. While it's detached, the card appears in the **Em outra janela** (In another window) group and also in the group for its status, such as Esperando você (Waiting for you) or Pronto (Ready). Works between windows of the same browser.
- **Card menu:** right-click the card, or use **⋯**: **Enviar instrução** (Send instruction) to Claude without opening the terminal, **Salvar contexto** (Save context), the project's **Documentos** (Documents) (CONTINUAR, FALHAS, LESSONS and CLAUDE), Files, Detach and End. The instruction is not sent if there is a choice open on the screen or text of yours that has not been sent yet.
- **Listen:** the **🔊 Resumo** (Summary) and **🔊 Terminei** (Done) buttons, on the card, in the menu and in the open terminal, read the last message aloud: its text, or only the closing notices. In List view and size P, the card buttons are only in the menu. You can pause, go back to each answer and change the speed. With Piper installed on the computer, the audio is made there; without it, the device's own Portuguese voice is used. Nothing is sent to the internet.
- **Speak:** the **🎤 Falar** (Speak) button records, transcribes on the computer itself and shows the text before sending: you can keep talking, hear what you have so far, correct it or clear it. Nothing goes to Claude without **Enviar** (Send). It has to be turned on (see the installation).
- **Pronto (Ready):** finished terminals wait apart until you click **OK**; only then do they move to Pode fechar (Safe to close).
- **Chats on top:** terminals opened with the Chat button have their own group. The order only changes from the **Ordenar** (Sort) menu.
- **Barra do terminal** (Terminal bar): a single line, with **← Todos** (All), the list on the left (**☰**), **OK**, **Falar** (Speak), **Ouvir** (Listen) and **⋯ Mais** (More). **Mais** holds the rest, grouped by topic: Conversa (Conversation), Arquivos (Files), Organizar (Organize), Tela (Screen) and Encerrar (End). It is the same menu you get by right-clicking the card. On a phone, only **← Todos**, **OK** (**Salvar** in the chat) and **⋯ Mais** remain.
- **Priority:** the **☆ Prioridade** (☆ Priority) button puts the terminal in a group at the top of the grid. It stays there in any state and only leaves when you click **★ Prioridade** (★ Priority) again.
- **Aceitar sugestão (Accept suggestion):** when Claude stops and leaves a suggestion in the question (`Para aceitar o padrão (publicar hoje), digite: 1 ok`, which means "to accept the default (publish today), type: 1 ok"), the card shows the whole suggestion and a button that answers `1 ok` for you. It only sends if the question is still the same. With more than one question, it opens the answer already written for you to check. The format comes from [execucao-longa](https://github.com/inematds/execucao-longa).
- **Ver depois (See later):** a button sets aside the question you don't want to answer now. If the conversation moves on and asks again, it goes back to Esperando você (Waiting for you) on its own.
- **A number for each terminal:** fixed, the same on every device. Type the number in the search box and press `Enter` to open it.
- **List for finding things fast:** one line per terminal, searchable by number, name, project or folder.
- **The real project:** each card shows which project the conversation touches most, above the folder where it was opened.
- **Your way:** drag the cards, sort them, choose what appears on them and give each project or terminal a color.
- **Full terminal in the browser:** with keyboard, colors, touch and buttons for mobile.
- **Trazer para cá (Bring here):** moves a Claude conversation from an ordinary tab into Mosaico, without losing the history.
- **Browser, apps, files and desktop:** open Chromium or another program on the machine, view and download the project files and use the RDP desktop, all on the same page, on your phone too. Up to 5 apps open, and you can change the maximum.
- **Recuperar o que caiu (Recover what went down):** did the machine restart? A button shows the Claude conversations that were open and reopens the ones you select.
- **Fechar sozinho (Auto-close):** sessions that finished and said they can be closed are shut down after the time you choose, one for those with your OK and another for those without. It's off by default. It never closes one with an open question, something running, unsent text, marked Prioridade (Priority) or open on a screen; **Manter aberto (Keep open)** cancels it.
- **Fechados (Closed):** the list of Claude conversations that were closed, with who closed each one (you, the automatic closing or something outside), how it ended up, your last request and the links it mentioned. **Reabrir (Reopen)** brings the conversation back.
- **Access from outside:** through Tailscale, with a code.
- `mosaico.sh`: installs, shows the code and the address.
- `extras/statusline.sh`: makes Claude Code report context, model and quota to Mosaico. Without it, the cards and the Claude quota line are missing that data.
- `extras/no-tmux.sh`: makes your own command for opening Claude or Codex show up in the tab and in Mosaico at the same time.
- `testes/`: `npm test`, with its own terminals, without touching yours.

---

## Technical installation

You need Linux with systemd, Node 20 or newer, `tmux`, a compiler (for `node-pty`) and, to read GNOME Terminal tabs, `python3-gi`, `gir1.2-atspi-2.0` and `wmctrl`. On Ubuntu:

```bash
sudo apt install tmux build-essential python3-gi gir1.2-atspi-2.0 wmctrl jq
gsettings set org.gnome.desktop.interface toolkit-accessibility true
git clone https://github.com/inematds/mosaico-terminais && cd mosaico-terminais
./mosaico.sh instalar
```

For **Abrir app** (Open app): `sudo apt install xvfb x11vnc openbox xdotool xauth xclip ffmpeg dbus` and Chromium or Google Chrome. Without them, everything else works the same.

For **Listen** with its own voice: `sudo apt install ffmpeg`, `uv tool install piper-tts` (or `pipx install piper-tts`) and the two files of the [Faber](https://huggingface.co/rhasspy/piper-voices/tree/main/pt/pt_BR/faber/medium) voice (`.onnx` and `.onnx.json`) in `~/.local/share/piper/`. Another Piper voice: `MOSAICO_VOZ` with the path to the `.onnx`; `MOSAICO_VOZ=navegador` uses the device's voice.

For **Speak**: `ffmpeg` and a Whisper that stays running on this computer and answers `GET /saude` (with `"device": "cuda"` or `"cpu"`) and `POST /transcrever` (`{"audio": path, "lang": "pt"}` → `{"segments": [{"text": …}]}`). In the service, `MOSAICO_WHISPER` points to the program that starts it, `MOSAICO_WHISPER_PYTHON` to its Python and `MOSAICO_WHISPER_PORTA` to the port (7871). `MOSAICO_WHISPER_FILA` is optional: a command that puts the transcription in your GPU queue.

Tested on Ubuntu with GNOME Terminal, on X11 and over RDP. In another graphical terminal, the terminals opened by Mosaico itself work the same; outside tabs don't show up.

To see context and model on the cards and the Claude quota at the top, turn on `extras/statusline.sh` (the comment at its start shows how; already have a statusline? copy only the snapshot block). The quota only exists on subscription plans and shows up after the first reply. The "Esperando você" state appears when there is a choice menu on screen or a line with `Sua resposta:`. "Pode fechar" (Can close) appears when there is no question and the reply says `Pode fechar o terminal`. Ask for this in your `CLAUDE.md`: "when you need me, end with `Sua resposta: <pergunta>`".

To make your launcher open in both places, put this at the top of it:

```bash
. /caminho/mosaico-terminais/extras/no-tmux.sh && no_tmux cc "$0" "$@"
```

Only conversations go to tmux; `-p`, subcommands, robots and sessions with an API key go straight through. Closing the tab doesn't end the terminal: use **Encerrar** (End); `/exit` closes only Claude and leaves a bash open. A card in "Pode fechar" has the button right on the grid, for RDP tabs too. To skip it once, `NO_TMUX=1`. The "sem commit" / "sem push" badge warns that the project folder is not up to date; "Fechar abas vazias" (Close empty tabs) clears RDP tabs with nothing running.

### Allow the microphone in the browser

If you open Mosaico from another computer, through an `http://` address, Chrome and Edge hide the microphone and **Speak** can't record. Allow it once in each browser:

1. Open `chrome://flags/#unsafely-treat-insecure-origin-as-secure` (in Edge, `edge://flags/#unsafely-treat-insecure-origin-as-secure`).
2. Under **Insecure origins treated as secure**, enter Mosaico's address with `http://` and the port, for example `http://COMPUTER-IP:8796`. `./mosaico.sh endereco` shows yours. For more than one address, separate them with commas.
3. Switch the item to **Enabled** and restart the browser with the button that appears at the bottom.
4. Click **🎤 Falar** and allow the microphone when the browser asks.

Enter only your own Mosaico's address there: the browser will treat it as secure even without https. At `http://localhost:8796`, on the computer itself, none of this is needed.

## The process, from start to finish

1. ⚙️ **Install** (once): `./mosaico.sh instalar`. It starts the `mosaico-terminais` service, which comes back on its own after the machine restarts; if a command is missing for that, the installer shows it.
2. 🧠 **Get the access code**: `./mosaico.sh codigo`. Each browser asks once and remembers for 30 days.
3. 🧠 **Open**: `http://127.0.0.1:8796` in RDP. From outside, with Tailscale on in the device, the address that `./mosaico.sh endereco` shows.
4. 🧠 **Look at the grid** (the **Ajuda** (Help) button explains everything right on the screen): the cards are grouped into Prioridade (Priority) and Chats (on top), Esperando você, Pronto (Ready), Trabalhando (Working), Rodando no fundo (Running in the background), Em outra janela (In another window), Ver depois, Parado (Idle), Pode fechar and Sem Claude (No Claude).
5. 🧠 **Set aside** what can wait until later: **Ver depois**, on the card or in full screen. **Voltar à fila** (Back to the queue) undoes it.
6. 🧠 **See what runs without a screen**: the **Robôs e vigias** button, in the quota row. Click a line for the details.
7. 🧠 **Tidy up** the grid: drag the cards (on mobile, by the ⠿ handle; on the keyboard, `Alt`+arrows), choose under **Ordenar** (Sort) and use **Personalizar** (Customize) for information and colors. **Lista** (List) swaps the cards for one line each; in the search box, `Enter` opens the first match.
8. 🧠 **Click** a card to open it full screen. `Alt+PageDown` and `Alt+PageUp` move to the next and the previous one.
9. 🧠 **Work**: open the next ones with **Novo terminal** (New terminal). The old ones move over with **Trazer para cá**.
10. 🧠 **Abrir app** (Open app): choose **Navegador** (Browser), **Apps**, **Arquivos** (Files) or **Desktop**. In the terminal, click a file or website written on the screen to open it. **Fechar** (Close), on the card, frees the slot. The maximum (5) can be changed in **Personalizar** (Customize). In **Arquivos**, the **Visualizar** (preview) button shows thumbnails of images, videos and texts.
11. 🧠 **After a crash**: open Mosaico and click **Recuperar o que caiu**. It only appears when there is something to recover.
12. 🧠 **Fechar sozinho (Auto-close)** (optional): in **Personalizar (Customize)**, choose how long until finished sessions close, with and without your OK. ⚙️ Mosaico records and closes them, even with the page closed. 🧠 In **Fechados (Closed)**, on the quota line, filter by who closed them and use **Reabrir (Reopen)**.
13. ⚙️ **Remove**: `./mosaico.sh parar`. First end the terminals open in it; then remove the `statusLine` entry from Claude Code, if you turned it on, and delete the kit folder.
14. ⚙️ **Update**: after changing the code, `npm test` and `./mosaico.sh instalar`. Open terminals stay alive. The service runs from a copy in `~/.local/lib/mosaico-terminais`: what you change in this folder only goes live with `instalar`.
15. 🧠 **Ask something**: **Chat** at the top; see "Chat for quick questions".

## Chat for quick questions

1. 🧠 **Chat** at the top, pick the model, **Abrir chat**. It always opens in the `chat` folder of your projects (created on first use, with a guide asking it not to change anything unless you say so).
2. 🧠 **Salvar** (save): pick a destination and, if you like, say what to keep. ⚙️ Mosaico types the request into the chat, which writes it and shows the path.
3. 🧠 **Limpar** (clear): starts the conversation over.

The chat is a regular terminal, on your subscription, with the same permissions as the others. To change destinations and the model list, point `MOSAICO_CHAT` to a JSON file: `{"modelos": [{"tipo": "claude", "modelo": "opus", "nome": "Claude Opus"}], "destinos": [{"id": "todo", "nome": "To-do", "instrucao": "Write it at the top of ~/todo.md."}]}`.

**Bots:** to put your bots on the grid, point `MOSAICO_BOTS` to a JSON file, a list of `{"id": "bot", "nome": "Meu bot", "cor": "ciano", "banco": "~/bot/fila.db", "consulta": "SELECT …"}`. `banco` is the SQLite file where the bot stores the requests, and Mosaico only reads it. `consulta` returns the requests from newest to oldest, with the columns `id`, `pedido`, `resposta`, `erro`, `estado` (`fila`, `rodando`, `travado`, `feito`, `falhou` or `cancelado`), `criado`, `inicio` and `fim` (in seconds). Requires Node 22.13 or newer. Add a `LIMIT` to the query and place the running requests first, then the queued ones, then the others, so that none are left out. In the installed service, the variable goes in `~/.config/systemd/user/mosaico-terminais.service.d/bots.conf`, with the lines `[Service]` and `Environment=MOSAICO_BOTS=/caminho/bots.json`; then, `systemctl --user daemon-reload && systemctl --user restart mosaico-terminais`.

**Abrir no terminal (Open in terminal):** with the optional column `sessao` (the ID of the Claude conversation that handled the request), each request that has this ID gets the button. It opens the whole conversation in a card on the grid, at the point where it stopped, and you carry on from there. It is locked while the bot is working on it or has a request that does not yet say which conversation it belongs to. While the conversation is open, do not send requests through the bot: both would write to the same history. Codex conversations do not work here: return `NULL`.

## Two kinds of terminal

| | RDP tab | Full (tmux) |
|---|---|---|
| How it starts | any GNOME Terminal tab | **Novo terminal** or **Trazer para cá** |
| Live view | yes, text without color | yes, same as the terminal |
| Typing through Mosaico | no | yes, including on mobile |
| If RDP drops and restarts | closes | keeps going |

The RDP tab is read-only on purpose: GNOME Terminal doesn't allow sending text to a specific tab, and simulating the keyboard would type into whichever tab happened to be in front.

**Trazer para cá** closes Claude in the tab and continues the same conversation in tmux (`claude --resume`), in the same folder and account. It only works while the conversation is idle; text typed but not sent is lost.

**Recuperar o que caiu** shows the Claude conversations that were open when the machine restarted, in tmux or in tabs, with the ones that stopped in the middle of work first. Each one comes back with its history, in the same folder and account, and stays idle: nothing is sent, so it doesn't use quota. A command that was running inside it doesn't come back; ask it to continue. Codex and Bash aren't included in the list. This applies to a machine restart; if only Claude closed, look in **Fechados (Closed)**.

**Fechar sozinho (Auto-close)** applies only to the full terminal with Claude. The timer starts when Mosaico saw the terminal was ready; giving your OK, changing the time limit or the conversation going back to work restarts the count. Before closing, it reads everything again, and the card shows the reason when it doesn't close. An RDP tab doesn't close on its own: there's no way to tell there whether there's typed text that hasn't been sent.

**Fechados (Closed)** keeps up to 500 conversations. The first time you open the list, it also includes the 200 newest from the last 30 days, without saying who closed them. **Reabrir (Reopen)** brings the conversation back idle, with its history, in the same folder and account; whatever was running inside it doesn't come back. Tags and links come from the history: some may be missing, and a mentioned link isn't always work from that conversation. Codex and Bash aren't included.

In the full terminal, `Shift`+drag selects, `Ctrl+C` copies whatever is selected and `Ctrl+V` pastes. To open the same terminal in an RDP tab: `./mosaico.sh entrar <nome>`. PDFs, images and zip files (up to 25 MB) can also be pasted or dragged into the terminal: Mosaico keeps a copy and types its path.

The files you send (PDFs, images and zip files) are **not cleaned up automatically**: they stay in `.state/anexos`. If you want, schedule it with `crontab -e`; this line deletes, every Saturday at 6 a.m., anything older than 7 days (change the folder if you installed it elsewhere):

```cron
0 6 * * 6 [ -d "$HOME/mosaico-terminais/.state/anexos" ] && find "$HOME/mosaico-terminais/.state/anexos" -mindepth 1 -maxdepth 1 -type d -mtime +7 -exec rm -rf {} +
```

## Security

Anyone who gets into Mosaico types into terminals that run Claude without asking for permission, which means they control the machine.

- Out of the box, it listens only on `127.0.0.1` and on the Tailscale address. Don't publish it on the internet or through an open tunnel.
- Local network only if you turn it on: `./mosaico.sh rede 192.168.x.x` (this machine's IP); `./mosaico.sh rede nao` turns it off. There the traffic is unencrypted `http`: anyone who captures your network traffic sees the code and controls the machine. Use it only on a network you trust.
- **Abrir app** (Open app) keeps the logins made in the browser. Anyone who has the code also uses those accounts, sees the desktop and reads the project files. The screens don't open a network port: they only go through Mosaico, with login. The file screen shows only the projects folder, without hidden files (`.env`, `.git`), and doesn't delete or replace anything.
- It requires the code; 8 wrong attempts lock it for one minute. To change the code: delete `.state/codigo` and reinstall (this drops all logins).
- Traffic over Tailscale is already encrypted, which is why the address is `http`.

## How it works

- `leitor_abas.py`: reads the text of GNOME Terminal tabs through the system's accessibility layer.
- `fontes.mjs`: brings together tabs, tmux (`tmux -L inema`), `~/.claude*/sessions` and the snapshot that the statusline writes to `~/.local/share/inema/terminais/estado`.
- `codex.mjs`: reads each Codex account's quota from the end of the logs it writes to `~/.codex*/sessions`, at most once a minute. It is the quota as of the last time the account was used on this machine.
- `fundo.mjs`: the **Robôs e vigias** window. It reads the processes, the conversation history, the user's systemd timers and services, and cron. Read-only, and only while the window is open.
- `bots.mjs`: the bot cards. `bots-leitor.mjs`: opens each bot's database in read-only mode, outside the panel's process, runs the query and closes it.
- `logica.mjs`: decides the state of each terminal and which session belongs to which tab. When in doubt, it shows the terminal without the data.
- `sinal.mjs`: finds the Codex running in each full terminal and checks how long the conversation has written nothing. After 12 minutes of **Working** with no record, the card shows a no-signal warning, in Portuguese: **sem sinal há X min** (`MOSAICO_SILENCIO_MIN` changes the time). The Codex state comes from the title and the screen: approval requests and `Sua resposta:` go to **Esperando você** (waiting for you).
- `numeros.mjs`: gives each terminal the lowest free number and stores it in `.state/numeros.json`. The number follows the conversation through **Trazer para cá** and **Recuperar o que caiu**; a terminal that closes releases its number after one hour.
- `projeto.mjs`: works out the project from the files in the last 150 actions of each Claude conversation, reading only the end of the history, on this machine. It is an estimate: a short conversation, or one that touches several projects, may come out with the wrong name. To fix it, open the terminal and use **Projeto** (Project), or run `./mosaico.sh projeto 12 nome-certo` (12 is the terminal's number; inside a Mosaico terminal, you can leave the number out). `auto` goes back to automatic. The correction applies to the conversation; after `/clear` a new one begins.
- `depois.mjs`: saves in `.state/prioridade.json` the terminals in **Prioridade** (Priority) and in `.state/depois.json` the conversations set aside with **Ver depois**, the same on every device. The set-aside ends when the conversation goes back to work or another question appears.
- `preferencias.mjs`: stores order, information and colors in `.state/preferencias.json`.
- `servidor.mjs` and `acesso.mjs`: page, login and live connection. With no one having the screen open, only the list of conversations is recorded and, with **Fechar sozinho (Auto-close)** on, the full terminals are checked every 30 seconds.
- `apps.mjs`, `programas.mjs` and `deploy/app.sh`: **Abrir app** (Open app). Each app runs in its own systemd service, with a virtual screen (Xvfb) and up to 4 GB of memory; noVNC shows the screen on the page. The browser has one profile per slot. Restarting Mosaico doesn't close them; restarting the machine does, but the logins remain. The list comes from the machine's menu, without system settings, sound and video. **Desktop** is a mirror (`x11vnc`) of the session open in RDP and doesn't take up a slot.
- `arquivos.mjs`: the file screen and the paths clicked in the terminal. `.html` pages and SVG never run inside Mosaico: the page opens in the machine's browser.
- `recuperar.mjs`: every 20 seconds it records in `.state/abertas.json` the name, folder and account of the open conversations (never the content). If the service comes back in a different boot, that list becomes what went down.
- `fechados.mjs`, `historico.mjs` and `portas.mjs`: **Fechar sozinho (Auto-close)** and the **Fechados (Closed)** list. The time limits are stored in `.state/prazos.json` and the list in `.state/fechados.json`, which keeps excerpts of the conversation (the last request, the final sentence, the question and the links), only on this machine. The history is read in a separate process, once per conversation.

It uses no AI and no API. Tests: `npm test` (its own tmux and folder, it doesn't touch your terminals).

Variables: `MOSAICO_SAIDAS` (`output`, results folders: inside them, the project is taken from the subfolder's name), `MOSAICO_PROJETOS` (`~/projetos`, the folder that appears in Novo terminal), `MOSAICO_CLAUDE` and `MOSAICO_CODEX` (command that opens each agent; without it, uses `cc.sh`/`cx.sh` from the projects folder or the bare command), `MOSAICO_NAVEGADOR` (program used by Abrir app), `MOSAICO_APP_MEMORIA` (4G, limit for each one), `MOSAICO_DESKTOP` (`:10`, which desktop to show when there is more than one), `MOSAICO_PORTA` (8796), `MOSAICO_REDE=local` (turns off Tailscale), `MOSAICO_TMUX` (inema), `MOSAICO_HOSTS` (extra accepted names), `MOSAICO_ABAS=0` (doesn't read RDP), `MOSAICO_ETIQUETAS` (JSON file with the tags for the Fechados (Closed) list: `{"etiquetas": [{"nome": "deploy", "resultado": "Deploy ok"}], "vigias": "regex do comando que cria um vigia"}`; `resultado` searches the command output, `comando` searches what was run, and `arquivo` with `contem` searches a file of yours, where `{projeto}` becomes the project name), `MOSAICO_VIGIAS` (JSON file with jobs on hold, which turns on the Vigias (Watchers) tab: `{"nome": {"estado": "esperando|rodando|feito|falhou|parado", "desde": "2026-12-25 11:00", "fim", "resultado", "pasta"}}`; the folder's `CONTINUAR.md` appears in the details).

A project by [INEMA.CLUB](https://inema.club). MIT License.
