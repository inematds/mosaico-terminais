# Mosaico: todos os seus terminais numa tela só

[![Mosaico: todos os seus terminais numa tela, veja qual espera a sua resposta](guia/assets/banner.jpg)](https://inematds.github.io/mosaico-terminais/guia/)

**🇧🇷 [Português](README.md) · 🇺🇸 [English](README.en.md) · 🇪🇸 [Español](README.es.md)**

## O que é

O Mosaico é uma página que mostra, ao mesmo tempo, todos os terminais abertos no seu computador Linux. Cada um vira um cartão ao vivo: dá para ver quem está trabalhando, quem terminou e quem parou para fazer uma pergunta. Um clique abre o terminal em tela cheia, no computador ou no celular. Serve para quem deixa vários agentes de IA (Claude Code ou Codex) trabalhando juntos e perde tempo procurando a aba certa. Precisa de um computador com Linux.

## 📖 Guia de uso

Guia completo: **https://inematds.github.io/mosaico-terminais/guia/** · Construir do zero: **[PLAYBOOK.md](PLAYBOOK.md)**

🎬 Vídeo: https://www.youtube.com/watch?v=psgnSgeNr9s

## Peça para a sua IA instalar com você

Cole no Claude Code ou no Codex que roda no seu computador:

```
Leia o repositório https://github.com/inematds/mosaico-terminais (o README inteiro). Me explique em linguagem simples o que o Mosaico faz, o que ele não faz e quem consegue mexer no meu computador se tiver o código de acesso. Não instale nem mude nada antes do meu sim.

Com o meu sim: confira se este computador é Linux e o que falta da lista de requisitos; se precisar da minha senha para instalar algum programa, me mostre o comando e espere eu rodar. Diga também onde eu colo esse comando. Baixe o kit numa pasta minha, rode os testes e me mostre o resultado. Depois instale, me diga o endereço para abrir e como ver o código de acesso, e avise se falta algum comando para o Mosaico voltar sozinho quando o computador reiniciar. Não publique essa página na internet e não ligue o acesso pela rede local sem eu pedir.

Se eu uso o Claude Code, pergunte se pode ligar o extras/statusline.sh do kit, para os cartões mostrarem o contexto e o modelo, e o topo mostrar a cota. Se eu já tiver uma statusline, junte sem apagar a minha.

No fim, pergunte se pode acrescentar ao meu arquivo de instruções (CLAUDE.md ou AGENTS.md) esta regra: "quando precisar de mim, termine com: Sua resposta: (a pergunta). Quando acabar tudo, termine com: Pode fechar o terminal". Mantenha as expressões "Sua resposta:" e "Pode fechar o terminal" em português, porque é assim que o Mosaico reconhece.
```

## Quanto custa

O Mosaico é grátis e não chama IA nem API. Quem usa o Claude Code ou o Codex dentro dos terminais continua gastando a própria assinatura, como já gastava.

## O que vem no kit

Este kit serve para acompanhar e comandar vários terminais sem caçar aba. Para isso, você recebe:

- **Grade ao vivo:** estado, pergunta aberta, contexto, modelo e conta de cada terminal.
- **Cota de cada conta:** no topo, quanto já foi usado do Claude e do Codex, nas 5 horas e na semana, e quando zera.
- **Robôs e vigias:** o que roda sem tela. Cada Claude ou Codex chamado por um programa, com o pedido que recebeu, o que fez por último e quem disparou; e os horários e serviços da máquina.
- **Bots na grade:** um cartão para cada bot seu, no topo, com o estado, os últimos pedidos e a última resposta. Clique para abrir a lista com as respostas inteiras e, se o bot guardar a conversa, continuar num terminal. Vem desligado (veja **Bots**, mais abaixo).
- **Separar:** abre um terminal numa janela só dele, para levar a outro monitor; **Trazer de volta** fecha a janela. Enquanto está separado, o cartão aparece no grupo **Em outra janela** e também no do estado dele, como Esperando você ou Pronto. Vale entre janelas do mesmo navegador.
- **Menu do cartão:** botão direito no cartão, ou o **⋯**: **Enviar instrução** ao Claude sem abrir o terminal, **Salvar contexto**, **Documentos** do projeto (CONTINUAR, FALHAS, LESSONS e CLAUDE), Arquivos, Separar e Encerrar. A instrução não é enviada se houver uma escolha aberta na tela ou um texto seu ainda não enviado.
- **Ouvir:** os botões **🔊 Resumo** e **🔊 Terminei**, no cartão, no menu e no terminal aberto, falam a última mensagem: o texto dela, ou só os avisos do fim. Na Lista e no tamanho P, os botões do cartão ficam só no menu. Dá para pausar, voltar a cada resposta e mudar a velocidade. Com o Piper instalado na máquina, o áudio é feito nela; sem ele, usa a voz em português do aparelho. Nada sai para a internet.
- **Falar:** o botão **🎤 Falar** grava, transcreve na própria máquina e mostra o texto antes de enviar: dá para continuar falando, ouvir o que ficou, corrigir ou limpar. Nada vai ao Claude sem o **Enviar**. Precisa ser ligado (veja a instalação).
- **Pronto:** quem terminou fica à parte até você dar **OK**; só então vai para Pode fechar.
- **Chats no topo:** os terminais abertos pelo botão Chat têm um grupo próprio. A ordem só muda pelo menu **Ordenar**.
- **Barra do terminal:** uma linha só, com **← Todos**, a lista da esquerda (**☰**), **OK**, **Falar**, **Ouvir** e **⋯ Mais**. Em **Mais** está o resto, por assunto: Conversa, Arquivos, Organizar, Tela e Encerrar. É o mesmo menu do botão direito no cartão. No celular ficam só **← Todos**, **OK** (no chat, **Salvar**) e **⋯ Mais**.
- **Prioridade:** o botão **☆ Prioridade** põe o terminal num grupo no topo da grade. Ele fica lá em qualquer estado e só sai quando você clica de novo em **★ Prioridade**.
- **Aceitar sugestão:** quando o Claude para e deixa uma sugestão na pergunta (`Para aceitar o padrão (publicar hoje), digite: 1 ok`), o cartão mostra a sugestão inteira e um botão que responde `1 ok` por você. Só envia se a pergunta ainda for a mesma. Com mais de uma pergunta, abre a resposta já escrita para você conferir. O formato vem do [execucao-longa](https://github.com/inematds/execucao-longa).
- **Ver depois:** um botão separa a pergunta que você não quer responder agora. Se a conversa andar e perguntar de novo, ela volta sozinha para Esperando você.
- **Um número para cada terminal:** fixo, igual em todos os aparelhos. Digite o número na busca e dê `Enter` para abrir.
- **Lista para achar rápido:** uma linha por terminal, com busca por número, nome, projeto ou pasta.
- **O projeto de verdade:** cada cartão mostra em que projeto a conversa mais mexe, acima da pasta onde ela abriu.
- **Do seu jeito:** arraste os cartões, ordene, escolha o que aparece neles e dê cor a cada projeto ou terminal.
- **Terminal completo no navegador:** com teclado, cores, toque e botões para celular.
- **Trazer para cá:** passa uma conversa do Claude de uma aba comum para o Mosaico, sem perder o histórico.
- **Navegador, apps, arquivos e desktop:** abra o Chromium ou outro programa da máquina, veja e baixe os arquivos dos projetos e use o desktop do RDP, tudo na mesma página, também no celular. Até 5 apps abertos, e você muda o máximo.
- **Recuperar o que caiu:** a máquina reiniciou? Um botão mostra as conversas do Claude que estavam abertas e reabre as que você marcar.
- **Fechar sozinho:** quem terminou e disse que pode fechar encerra no prazo que você escolher, um com o seu OK e outro sem. Vem desligado. Nunca fecha com pergunta aberta, algo rodando, texto não enviado, em Prioridade ou aberto numa tela; **Manter aberto** cancela.
- **Fechados:** a lista das conversas do Claude que fecharam, com quem fechou (você, o automático ou por fora), como cada uma ficou, o seu último pedido e os links que ela citou. **Reabrir** traz a conversa de volta.
- **Acesso de fora:** pelo Tailscale, com código.
- `mosaico.sh`: instala, mostra o código e o endereço.
- `extras/statusline.sh`: faz o Claude Code informar contexto, modelo e cota ao Mosaico. Sem ela ligada, os cartões e a linha da cota do Claude ficam sem esses dados.
- `extras/no-tmux.sh`: faz o seu próprio comando de abrir o Claude ou o Codex aparecer na aba e no Mosaico ao mesmo tempo.
- `testes/`: `npm test`, com terminais próprios, sem tocar nos seus.

---

## Instalação técnica

Precisa de Linux com systemd, Node 20 ou mais novo, `tmux`, compilador (para o `node-pty`) e, para ler as abas do GNOME Terminal, `python3-gi`, `gir1.2-atspi-2.0` e `wmctrl`. No Ubuntu:

```bash
sudo apt install tmux build-essential python3-gi gir1.2-atspi-2.0 wmctrl jq
gsettings set org.gnome.desktop.interface toolkit-accessibility true
git clone https://github.com/inematds/mosaico-terminais && cd mosaico-terminais
./mosaico.sh instalar
```

Para o **Abrir app**: `sudo apt install xvfb x11vnc openbox xdotool xauth xclip ffmpeg dbus` e o Chromium ou o Google Chrome. Sem eles, o resto funciona igual.

Para o **Ouvir** com voz própria: `sudo apt install ffmpeg`, `uv tool install piper-tts` (ou `pipx install piper-tts`) e os dois arquivos da voz [Faber](https://huggingface.co/rhasspy/piper-voices/tree/main/pt/pt_BR/faber/medium) (`.onnx` e `.onnx.json`) em `~/.local/share/piper/`. Outra voz do Piper: `MOSAICO_VOZ` com o caminho do `.onnx`; `MOSAICO_VOZ=navegador` usa a do aparelho.

Para o **Falar**: `ffmpeg` e um Whisper que fique no ar nesta máquina e responda `GET /saude` (com `"device": "cuda"` ou `"cpu"`) e `POST /transcrever` (`{"audio": caminho, "lang": "pt"}` → `{"segments": [{"text": …}]}`). No serviço, `MOSAICO_WHISPER` aponta o programa que o sobe, `MOSAICO_WHISPER_PYTHON` o Python dele e `MOSAICO_WHISPER_PORTA` a porta (7871). `MOSAICO_WHISPER_FILA` é opcional: um comando que põe a transcrição na sua fila da GPU.

Testado em Ubuntu com GNOME Terminal, em X11 e por RDP. Em outro terminal gráfico, os terminais abertos pelo próprio Mosaico funcionam igual; as abas de fora não aparecem.

Para ver contexto e modelo nos cartões e a cota do Claude no topo, ligue o `extras/statusline.sh` (o comentário no começo dele mostra como; já tem uma statusline? copie só o bloco do retrato). A cota só existe em plano por assinatura e aparece depois da primeira resposta. O estado "Esperando você" aparece quando há um menu de escolha na tela ou uma linha com `Sua resposta:`. "Pode fechar" aparece quando não há pergunta e a resposta diz `Pode fechar o terminal`. Peça isso no seu `CLAUDE.md`: "quando precisar de mim, termine com `Sua resposta: <pergunta>`".

Para o seu lançador abrir nos dois lugares, ponha no começo dele:

```bash
. /caminho/mosaico-terminais/extras/no-tmux.sh && no_tmux cc "$0" "$@"
```

Só conversa vai para o tmux; `-p`, subcomandos, robôs e sessões com chave de API seguem direto. Fechar a aba não encerra o terminal: use **Encerrar** (o `/exit` fecha só o Claude e deixa um bash aberto). O cartão em "Pode fechar" tem o botão na própria grade, também para abas do RDP. Para pular uma vez, `NO_TMUX=1`. O selo "sem commit" ou "sem push" avisa que a pasta do projeto não está atualizada; "Fechar abas vazias" limpa as abas do RDP sem nada rodando.

### Liberar o microfone no navegador

Se você abre o Mosaico de outro computador, por um endereço `http://`, o Chrome e o Edge escondem o microfone e o **Falar** não grava. Libere uma vez em cada navegador:

1. Abra `chrome://flags/#unsafely-treat-insecure-origin-as-secure` (no Edge, `edge://flags/#unsafely-treat-insecure-origin-as-secure`).
2. No item **Insecure origins treated as secure**, escreva o endereço do Mosaico com `http://` e a porta, por exemplo `http://IP-DO-COMPUTADOR:8796`. O `./mosaico.sh endereco` mostra o seu. Mais de um endereço: separe por vírgula.
3. Mude o item para **Enabled** e reinicie o navegador pelo botão que aparece embaixo.
4. Clique em **🎤 Falar** e permita o microfone quando o navegador perguntar.

Ponha ali só o endereço do seu Mosaico: o navegador passa a tratá-lo como seguro mesmo sem https. Em `http://localhost:8796`, no próprio computador, nada disso é preciso.

## O processo, do início ao fim

1. ⚙️ **Instalar** (uma vez): `./mosaico.sh instalar`. Sobe o serviço `mosaico-terminais`, que volta sozinho depois de reiniciar a máquina; se faltar um comando para isso, o instalador mostra.
2. 🧠 **Pegar o código de acesso**: `./mosaico.sh codigo`. Cada navegador pede uma vez e lembra por 30 dias.
3. 🧠 **Abrir**: `http://127.0.0.1:8796` no RDP. De fora, com o Tailscale ligado no aparelho, o endereço que `./mosaico.sh endereco` mostra.
4. 🧠 **Olhar a grade** (o botão **Ajuda** explica tudo na própria tela): os cartões ficam agrupados em Prioridade e Chats (no topo), Esperando você, Pronto, Trabalhando, Rodando no fundo, Em outra janela, Ver depois, Parado, Pode fechar e Sem Claude.
5. 🧠 **Separar** o que fica para mais tarde: **Ver depois**, no cartão ou na tela cheia. **Voltar à fila** desfaz.
6. 🧠 **Ver o que roda sem tela**: o botão **Robôs e vigias**, na linha das cotas. Clique numa linha para os detalhes.
7. 🧠 **Arrumar** a grade: arraste os cartões (no celular, pela alça ⠿; no teclado, `Alt`+setas), escolha em **Ordenar** e use **Personalizar** para informações e cores. **Lista** troca os cartões por uma linha cada; na busca, `Enter` abre o primeiro achado.
8. 🧠 **Clicar** num cartão abre em tela cheia. `Alt+PageDown` e `Alt+PageUp` passam para o próximo e o anterior.
9. 🧠 **Trabalhar**: abra os próximos por **Novo terminal**. Os antigos passam para cá com **Trazer para cá**.
10. 🧠 **Abrir app**: escolha **Navegador**, **Apps**, **Arquivos** ou **Desktop**. No terminal, clique num arquivo ou site escrito na tela para abrir. **Fechar**, no cartão, libera a vaga. O máximo (5) muda em **Personalizar**. Em **Arquivos**, o botão **Visualizar** mostra miniaturas das imagens, dos vídeos e dos textos.
11. 🧠 **Depois de uma queda**: abra o Mosaico e clique em **Recuperar o que caiu**. Ele só aparece quando há o que recuperar.
12. 🧠 **Fechar sozinho** (opcional): em **Personalizar**, escolha em quanto tempo fecha quem terminou, com e sem o seu OK. ⚙️ O Mosaico anota e fecha, mesmo com a página fechada. 🧠 Em **Fechados**, na linha das cotas, filtre por quem fechou e use **Reabrir**.
13. ⚙️ **Tirar**: `./mosaico.sh parar`. Encerre antes os terminais abertos nele; depois, tire do Claude Code a linha `statusLine`, se ligou, e apague a pasta do kit.
14. ⚙️ **Atualizar**: depois de mudar o código, `npm test` e `./mosaico.sh instalar`. Os terminais abertos continuam vivos. O serviço roda de uma cópia em `~/.local/lib/mosaico-terminais`: o que você muda nesta pasta só entra no ar com o `instalar`.
15. 🧠 **Tirar dúvida**: **Chat** no topo; veja "Chat para tirar dúvidas".

## Chat para tirar dúvidas

1. 🧠 **Chat** no topo, escolha o modelo, **Abrir chat**. Ele abre sempre na pasta `chat` dos projetos (criada na primeira vez, com um guia que pede para não alterar nada sem você mandar).
2. 🧠 **Salvar**: escolha o destino e, se quiser, diga o que guardar. ⚙️ O Mosaico digita o pedido no próprio chat, que grava e mostra o caminho.
3. 🧠 **Limpar**: recomeça a conversa do zero.

O chat é um terminal comum, pela sua assinatura, com as mesmas permissões dos outros. Para mudar os destinos e a lista de modelos, aponte `MOSAICO_CHAT` para um arquivo JSON: `{"modelos": [{"tipo": "claude", "modelo": "opus", "nome": "Claude Opus"}], "destinos": [{"id": "pendencias", "nome": "Pendências", "instrucao": "Grave no topo de ~/pendencias.md."}]}`.

**Bots:** para pôr os seus bots na grade, aponte `MOSAICO_BOTS` para um arquivo JSON, uma lista de `{"id": "bot", "nome": "Meu bot", "cor": "ciano", "banco": "~/bot/fila.db", "consulta": "SELECT …"}`. `banco` é o arquivo SQLite onde o bot guarda os pedidos, e o Mosaico só lê. `consulta` traz os pedidos do mais novo para o mais antigo, com as colunas `id`, `pedido`, `resposta`, `erro`, `estado` (`fila`, `rodando`, `travado`, `feito`, `falhou` ou `cancelado`), `criado`, `inicio` e `fim` (em segundos). Precisa do Node 22.13 ou mais novo. Ponha um `LIMIT` na consulta e primeiro os que estão rodando, depois os da fila e então os outros, para nenhum ficar de fora. No serviço instalado, a variável vai em `~/.config/systemd/user/mosaico-terminais.service.d/bots.conf`, com as linhas `[Service]` e `Environment=MOSAICO_BOTS=/caminho/bots.json`; depois, `systemctl --user daemon-reload && systemctl --user restart mosaico-terminais`.

**Abrir no terminal:** com a coluna opcional `sessao` (o número da conversa do Claude que atendeu o pedido), cada pedido que traz esse número ganha o botão. Ele abre a conversa inteira num cartão da grade, no ponto em que parou, e você segue dali. Fica travado enquanto o bot trabalha nela ou tem pedido que ainda não diz a conversa. Com a conversa aberta, não mande pedido pelo bot: os dois escreveriam no mesmo histórico. Conversa do Codex não serve: devolva `NULL`.

## Dois tipos de terminal

| | Aba do RDP | Completo (tmux) |
|---|---|---|
| Como nasce | qualquer aba do GNOME Terminal | **Novo terminal** ou **Trazer para cá** |
| Ver ao vivo | sim, texto sem cor | sim, igual ao terminal |
| Digitar pelo Mosaico | não | sim, inclusive no celular |
| Se o RDP cair e reiniciar | fecha | continua |

A aba do RDP é só leitura de propósito: o GNOME Terminal não deixa mandar texto para uma aba específica, e simular o teclado digitaria na aba que estivesse na frente.

**Trazer para cá** fecha o Claude na aba e continua a mesma conversa no tmux (`claude --resume`), na mesma pasta e conta. Só funciona com a conversa parada; texto digitado e não enviado se perde.

**Recuperar o que caiu** mostra as conversas do Claude que estavam abertas quando a máquina reiniciou, no tmux ou em abas, com as que pararam no meio do trabalho primeiro. Cada uma volta com o histórico, na mesma pasta e conta, e fica parada: nada é enviado, então não gasta cota. Um comando que estava rodando dentro dela não volta; peça para continuar. Codex e Bash não entram na lista. Vale para reinício da máquina; se só o Claude fechou, procure em **Fechados**.

**Fechar sozinho** vale só para o terminal completo com o Claude. O prazo conta de quando o Mosaico viu o terminal pronto; dar OK, mudar o prazo ou a conversa voltar a trabalhar recomeça a conta. Antes de fechar ele lê tudo de novo, e o cartão mostra o motivo quando não fecha. Aba do RDP não fecha sozinha: ali não dá para saber se há texto digitado e não enviado.

**Fechados** guarda até 500 conversas. Na primeira vez que você abre a lista, entram também as 200 mais novas dos últimos 30 dias, sem dizer quem fechou. **Reabrir** traz a conversa parada, com o histórico, na mesma pasta e conta; o que rodava dentro dela não volta. As etiquetas e os links vêm do histórico: pode faltar algum, e link citado nem sempre é trabalho daquela conversa. Codex e Bash não entram.

No terminal completo, `Shift`+arrastar seleciona, `Ctrl+C` copia o que estiver selecionado e `Ctrl+V` cola. PDF, imagem ou zip (até 25 MB) também podem ser colados ou arrastados para o terminal: o Mosaico guarda uma cópia em `.state/anexos` (não apaga sozinho) e escreve o endereço dela. Para abrir o mesmo terminal numa aba do RDP: `./mosaico.sh entrar <nome>`.

Os arquivos enviados (PDF, imagem e zip) **não são limpos sozinhos**: ficam em `.state/anexos`. Se quiser, crie um agendamento com `crontab -e`; esta linha apaga todo sábado, às 6h, o que tem mais de 7 dias (troque a pasta se instalou em outro lugar):

```cron
0 6 * * 6 [ -d "$HOME/mosaico-terminais/.state/anexos" ] && find "$HOME/mosaico-terminais/.state/anexos" -mindepth 1 -maxdepth 1 -type d -mtime +7 -exec rm -rf {} +
```

## Segurança

Quem entra no Mosaico digita em terminais que rodam o Claude sem pedir permissão, ou seja, manda na máquina.

- De fábrica, escuta só em `127.0.0.1` e no endereço do Tailscale. Não publicar na internet nem por túnel aberto.
- Rede local só se você ligar: `./mosaico.sh rede 192.168.x.x` (o IP desta máquina); `./mosaico.sh rede nao` desliga. Ali o tráfego é `http` sem criptografia: quem capturar a sua rede vê o código e controla a máquina. Use só em rede em que você confia.
- **Abrir app** guarda os logins feitos no navegador. Quem tem o código também usa essas contas, vê o desktop e lê os arquivos dos projetos. As telas não abrem porta de rede: passam só pelo Mosaico, com login. A tela de arquivos mostra só a pasta de projetos, sem os ocultos (`.env`, `.git`), e não apaga nem substitui nada.
- Exige o código; 8 erros travam por um minuto. Trocar o código: apagar `.state/codigo` e reinstalar (derruba todos os logins).
- O tráfego pelo Tailscale já vai criptografado, por isso o endereço é `http`.

## Como funciona

- `leitor_abas.py`: lê o texto das abas do GNOME Terminal pela acessibilidade do sistema.
- `fontes.mjs`: junta abas, tmux (`tmux -L inema`), `~/.claude*/sessions` e o retrato que a statusline grava em `~/.local/share/inema/terminais/estado`.
- `codex.mjs`: lê a cota de cada conta do Codex no fim dos registros que ele grava em `~/.codex*/sessions`, no máximo uma vez por minuto. É a cota da última vez em que a conta foi usada nesta máquina.
- `fundo.mjs`: a janela **Robôs e vigias**. Lê os processos, o histórico das conversas, os timers e serviços do systemd do usuário e o cron. Só leitura, e só enquanto a janela está aberta.
- `bots.mjs`: os cartões dos bots. `bots-leitor.mjs`: abre o banco de cada um em modo de leitura, fora do processo do painel, faz a consulta e fecha.
- `logica.mjs`: decide o estado de cada terminal e qual sessão é qual aba. Na dúvida, mostra sem os dados.
- `sinal.mjs`: acha o Codex de cada terminal completo e vê há quanto tempo a conversa não grava nada. Em **Trabalhando** por 12 minutos sem registro, o cartão ganha **sem sinal há X min** (`MOSAICO_SILENCIO_MIN` muda o tempo). O estado do Codex vem do título e da tela: aprovação e `Sua resposta:` vão para **Esperando você**.
- `numeros.mjs`: dá a cada terminal o menor número livre e guarda em `.state/numeros.json`. O número acompanha a conversa em **Trazer para cá** e em **Recuperar o que caiu**; quem fecha solta o número depois de uma hora.
- `projeto.mjs`: descobre o projeto pelos arquivos das últimas 150 ações de cada conversa do Claude, lendo só o fim do histórico, nesta máquina. É uma estimativa: conversa curta ou que mexe em vários pode sair com o nome errado. Para corrigir, abra o terminal e use **Projeto**, ou rode `./mosaico.sh projeto 12 nome-certo` (12 é o número do terminal; dentro de um terminal do Mosaico, dispensa o número). `auto` volta ao automático. A correção vale para a conversa; depois de `/clear` começa outra.
- `depois.mjs`: guarda em `.state/prioridade.json` os terminais em **Prioridade** e em `.state/depois.json` as conversas separadas em **Ver depois**, iguais em todos os aparelhos. A separação acaba quando a conversa volta a trabalhar ou aparece outra pergunta.
- `preferencias.mjs`: guarda ordem, informações e cores em `.state/preferencias.json`.
- `servidor.mjs` e `acesso.mjs`: página, login e ligação ao vivo. Sem ninguém com a tela aberta, só a lista das conversas é anotada e, com **Fechar sozinho** ligado, os terminais completos são olhados a cada 30 segundos.
- `apps.mjs`, `programas.mjs` e `deploy/app.sh`: o **Abrir app**. Cada app roda num serviço próprio do systemd, com tela virtual (Xvfb) e até 4 GB de memória; o noVNC mostra a tela na página. O navegador tem um perfil por vaga. Reiniciar o Mosaico não fecha; reiniciar a máquina fecha, mas os logins ficam. A lista vem do menu da máquina, sem ajustes do sistema, som e vídeo. O **Desktop** é um espelho (`x11vnc`) da sessão aberta no RDP e não ocupa vaga.
- `arquivos.mjs`: a tela de arquivos e os caminhos clicados no terminal. Página `.html` e SVG nunca rodam dentro do Mosaico: a página abre no navegador da máquina.
- `recuperar.mjs`: a cada 20 segundos anota em `.state/abertas.json` nome, pasta e conta das conversas abertas (nunca o conteúdo). Se o serviço volta em outro boot, essa lista vira o que caiu.
- `fechados.mjs`, `historico.mjs` e `portas.mjs`: o **Fechar sozinho** e a lista **Fechados**. Os prazos ficam em `.state/prazos.json` e a lista em `.state/fechados.json`, que guarda trechos da conversa (o último pedido, a frase final, a pergunta e os links), só nesta máquina. O histórico é lido num processo à parte, uma vez por conversa.

Não usa IA nem API. Testes: `npm test` (tmux e pasta próprios, não toca nos seus terminais).

Variáveis: `MOSAICO_SAIDAS` (`output`, pastas de resultados: nelas vale o projeto do nome da subpasta), `MOSAICO_PROJETOS` (`~/projetos`, a pasta que aparece em Novo terminal), `MOSAICO_CLAUDE` e `MOSAICO_CODEX` (comando que abre cada agente; sem isso, usa `cc.sh`/`cx.sh` da pasta dos projetos ou o comando puro), `MOSAICO_NAVEGADOR` (programa do Abrir app), `MOSAICO_APP_MEMORIA` (4G, teto de cada um), `MOSAICO_DESKTOP` (`:10`, qual desktop mostrar quando há mais de um), `MOSAICO_PORTA` (8796), `MOSAICO_REDE=local` (desliga o Tailscale), `MOSAICO_TMUX` (inema), `MOSAICO_HOSTS` (nomes extras aceitos), `MOSAICO_ABAS=0` (não lê o RDP), `MOSAICO_ETIQUETAS` (arquivo JSON com as etiquetas da lista Fechados: `{"etiquetas": [{"nome": "deploy", "resultado": "Deploy ok"}], "vigias": "regex do comando que cria um vigia"}`; `resultado` procura na saída dos comandos, `comando` no que foi rodado, e `arquivo` com `contem` num arquivo seu, onde `{projeto}` vira o nome do projeto), `MOSAICO_VIGIAS` (arquivo JSON com trabalhos em espera, que liga a aba Vigias: `{"nome": {"estado": "esperando|rodando|feito|falhou|parado", "desde": "2026-12-25 11:00", "fim", "resultado", "pasta"}}`; o `CONTINUAR.md` da pasta aparece nos detalhes).

Projeto do [INEMA.CLUB](https://inema.club). Licença MIT.
