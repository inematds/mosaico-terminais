## 1.40.23 (01/01/2027)
**Menus do terminal reorganizados.** A barra de quem está com um terminal aberto tinha 13 botões em duas linhas; agora é uma linha: ← Todos, ☰, OK, Falar, Ouvir (Resumo ou Terminei) e **⋯ Mais**. Em Mais está o resto, por assunto: Conversa, Arquivos, Organizar, Tela e, sozinho no fim, Encerrar. É o mesmo menu do botão direito no cartão, que ganhou Nome do projeto e Cor. No celular ficam ← Todos, OK (no chat, Salvar) e Mais, sem arrastar a barra para o lado.

## 1.39.23 (01/01/2027)
**Aceitar sugestão**, no cartão de quem parou com uma pergunta e deixou uma sugestão: o texto dela aparece inteiro, e um clique responde `1 ok` no terminal. Antes de enviar, o Mosaico lê a tela de novo: se a pergunta mudou, não envia. Com mais de uma pergunta, ou pelo menu do cartão, a resposta vem escrita em Enviar instrução, para conferir.

## 1.38.23 (01/01/2027)
**Abrir no terminal**, na lista de pedidos de cada bot: a conversa do Claude que atendeu o pedido abre inteira num cartão da grade, para você responder, interromper e seguir dali. O botão trava enquanto o bot trabalha nela, e a conferência é feita no banco na hora do clique. Se a conversa já está aberta, leva ao terminal dela. Aparece quando a consulta do bot traz a coluna `sessao`.

O cartão também entende a pergunta com o convite no fim ("RESPONDA, estou esperando", "Responda só se quiser mudar") e mostra só a pergunta e o que ela segura.

## 1.37.23 (01/01/2027)
**Bots na grade:** um cartão para cada bot, no topo, com o estado (trabalhando, na fila, travado, o último falhou), os três pedidos mais recentes e a última resposta. Clicar abre a lista com os pedidos e as respostas inteiras. O que está rodando não some atrás de pedidos mais novos, e a leitura é feita fora do painel, com prazo, para não segurar os terminais. O cartão fica lá depois que o trabalho termina. Os bots são do dono: `MOSAICO_BOTS` aponta um JSON com o banco de cada um e a consulta, e o Mosaico só lê. Sem ele, nada aparece. Precisa do Node 22.13 ou mais novo.

## 1.36.23 (01/01/2027)
**Fechar sozinho** e a lista **Fechados**. Em **Personalizar**, escolha em quanto tempo fecha o terminal completo em que o Claude terminou e disse que pode fechar: um prazo com o seu OK, outro sem. Vem desligado. O cartão mostra a hora, e **Manter aberto** cancela. Antes de fechar, ele lê tudo de novo: pergunta aberta, algo rodando, comando ou servidor dentro dele, outro painel, texto não enviado, Prioridade ou aberto numa tela seguram, e o cartão diz o motivo. Vale com a página fechada. Ligar o recurso ou mudar o prazo recomeça a conta; reiniciar o serviço dá pelo menos 5 minutos.

**Fechados**, na linha das cotas, mostra as conversas do Claude que fecharam: quem fechou (você, o automático ou por fora), como ficou, o tamanho do contexto, o seu último pedido, a pergunta que sobrou, os links citados, as portas e os vigias, com filtro e busca. **Reabrir** traz a conversa de volta, parada. O que fechou sem o seu OK fica no topo, em Ainda não vistos. `MOSAICO_ETIQUETAS` cria etiquetas suas, lidas do histórico.

O Mosaico também reconhece a pergunta numerada: com 🛑 PARO o cartão vai para Esperando você; com 🔵 CONTINUO a pergunta aparece no cartão, e sem o seu OK ele não fecha. O **🔊 Terminei** lê também o aviso em blocos: a pergunta com a marca P1, o que acontece sem a resposta e a Situação com a hora.

## 1.35.23 (01/01/2027)
**Abrir o x3** e **Abrir o x4** levam aos painéis da VPS6, onde eles passaram a rodar. Neste computador, pelas portas de sempre; de outro aparelho, os dois pelo ccc, com o login dele.

## 1.35.22 (30/12/2026)
Clicar num terminal que está **em outra janela** não abre mais uma aba em branco. Se foi esta aba do Mosaico que abriu a janela, ela vem para a frente; se foi outra (ou o Mosaico foi recarregado em aba nova), o terminal abre numa janela nova e a antiga fecha. E **Trazer de volta** tira o cartão de "Em outra janela" mesmo quando a aba que abriu a janela já foi fechada.

## 1.35.21 (30/12/2026)
**🎤 Falar**, no cartão, no menu e no terminal aberto: você fala, o Whisper desta máquina transcreve, e o texto espera numa caixa com cinco botões. **Continuar** acrescenta mais fala, **Ler** lê o que ficou, **Corrigir** deixa digitar, **Limpar** apaga (e vira **Desfazer** por 10 segundos) e **Enviar** manda ao Claude. Nada vai sem o Enviar. Fechar a caixa guarda o texto, e se a transcrição falhar a gravação continua lá para tentar de novo. O áudio não sai da máquina e é apagado depois de transcrito. Só aparece com `MOSAICO_WHISPER` ligado; vale para terminal completo com o Claude aberto. Fora de `localhost`, o navegador só libera o microfone com um ajuste, que a própria caixa explica.

## 1.34.21 (30/12/2026)
A primeira palavra do **Ouvir** não some mais em aparelho que demora a acordar o som: o áudio abre com um toque suave, e a palavra sai 1,6 s depois do começo. O **🔊 Resumo** começa dizendo "Resumo:", como o **🔊 Terminei** já dizia "Terminei:". A pausa depois da ação ficou um pouco maior.

## 1.34.20 (30/12/2026)
**Ouvir com pausas e Voltar:** a ação ("Terminei:", "Sua resposta:") é dita, vem uma pausa curta e só então o conteúdo; entre uma resposta e outra a pausa é de cerca de 1 s. O botão **◀ Voltar** vai para o começo da resposta que está tocando e, de novo, para a anterior. A barra mostra o texto da resposta e, no fim, oferece **De novo** por 20 segundos.

## 1.33.20 (30/12/2026)
**Ouvir com voz própria:** com o **Piper** instalado na máquina (voz Faber, em português), os botões **🔊 Resumo** e **🔊 Terminei** tocam um áudio só, feito aqui, sem GPU e sem internet. Antes cada frase era uma fala separada da voz do navegador, que cortava o começo, travava em frase longa e às vezes desistia. O áudio começa com 0,6 s de silêncio, para o som do aparelho acordar antes da primeira palavra, e toca enquanto o resto é gerado. Sem o Piper, continua a voz do navegador. `MOSAICO_VOZ` aponta outro modelo do Piper, ou `navegador` para não usar.

## 1.32.20 (30/12/2026)
**Abrir o x4** no menu do centro, ao lado de **Abrir o x3**. No próprio computador abre `localhost:8240`; de outro aparelho, `ccc.inema.pro/x4`, com login.

## 1.32.19 (30/12/2026)
**🔊 Terminei** agora anuncia a ação antes, sozinha e com pausa: "Terminei:", "Precisa de você:", "Sua resposta:", "Situação:", e só depois o conteúdo. Ação repetida é dita uma vez. E a fala não faz mais pausa no meio de "ep. 6".

## 1.32.18 (30/12/2026)
**Ouvir:** os botões **🔊 Resumo** e **🔊 Terminei**, no cartão, no menu do botão direito e no terminal aberto, falam a última mensagem do Claude ou do Codex. **Resumo** lê o texto da mensagem; **Terminei** lê só os avisos do fim (Terminei, Próximo, Sua resposta, Situação). Código e tabela são só citados. Na Lista e no tamanho P, os botões do cartão ficam só no menu. A barra que aparece tem **Pausar**, **Parar**, velocidade e voz. Usa só voz em português instalada no aparelho onde a página está aberta: o texto não sai para a internet e nenhuma IA é chamada. No terminal aberto, o botão direito na barra de cima abre o menu do cartão; dentro do terminal ele continua sendo o do navegador, para colar.

## 1.31.18 (29/12/2026)
Quem está **Em outra janela** aparece também no grupo do estado dele (**Esperando você**, **Pronto** e os outros), e conta no número de esperando. Com filtro ou busca, cada terminal aparece uma vez só. **Prioridade** continua valendo sozinha.

## 1.30.18 (29/12/2026)
Grupo **Prioridade**, no topo da grade: o botão **☆ Prioridade** (no cartão, no menu e no terminal aberto) põe o terminal lá, e ele só sai quando você clica de novo. Não vai para Esperando você, Pronto nem outro grupo; o estado continua escrito no cartão. Vale em todos os aparelhos e sobrevive a `/clear`, ao Claude fechado e ao reinício.

## 1.29.18 (29/12/2026)
**Lista** reorganizada: os avisos **sem commit**, **sem push** e **sem sinal** ganharam coluna própria e não ficam mais por cima do nome. A coluna do projeto mostra onde a conversa mexe e, sem isso, a pasta onde abriu. Em tela média, o projeto vai para baixo do nome; no celular, os avisos ficam na linha de baixo.

## 1.29.17 (29/12/2026)
**Menu do cartão**, com o botão direito ou o **⋯**: **Enviar instrução** ao Claude sem abrir o terminal, **Salvar contexto**, **Documentos** do projeto, Arquivos, Ver depois ou OK, Separar e Encerrar. A instrução só vai quando a linha de digitar está livre: com uma escolha aberta ou um texto seu não enviado, ela é recusada. Dentro do terminal, o botão direito continua sendo o do navegador, para colar.

Grupo **Em outra janela**: o terminal aberto com **⧉ Separar** sai de **Esperando você** e fica à parte, com o estado dele ainda escrito no cartão.

## 1.28.17 (29/12/2026)
Colar pelo **botão direito** no terminal não divide mais a tela: o clique abria também um menu do tmux, escondido, e o começo do endereço (`/h`) virava o comando dele de dividir. Agora só abre o menu do navegador.

## 1.28.16 (29/12/2026)
No terminal, agora dá para colar (`Ctrl+V`) ou arrastar também um **zip**, além de PDF e imagem, até 25 MB. O Mosaico guarda uma cópia e escreve o endereço dela.

## 1.27.16 (28/12/2026)
**Rodando no fundo** agora conta também **agentes e fluxos de trabalho**, e não só comandos: antes o cartão ficava em **Trabalhando**. Se o Claude deixou uma pergunta e os agentes seguem rodando, o cartão vai para **Esperando você**, com a pergunta escrita.

## 1.26.16 (28/12/2026)
Uma pergunta escrita em **🧠 precisa de você** (com "?" ou "Sem resposta, assumo") agora fica em **Esperando você**, mesmo quando a resposta diz que pode fechar o terminal. Antes ia para **Pronto**. Um 🧠 que é só tarefa continua como estava. Números no começo da linha ("16.000") não somem mais da pergunta no cartão.

## 1.26.15 (28/12/2026)
No **toque**, o mesmo link do terminal volta a abrir na segunda vez, sem precisar atualizar a página.

## 1.26.14 (27/12/2026)
**Marcas** e **Lives**: "redes ligadas" passa a seguir a chave do painel do x3, e não só a ficha do canal. Um canal religado pelo painel aparecia como desligado.

## 1.26.13 (27/12/2026)
Em **Arquivos**, o botão **Visualizar** mostra a pasta em miniaturas: as imagens, o primeiro quadro dos vídeos e o começo dos textos. **Ver em lista** volta. A escolha fica guardada no aparelho.

## 1.25.13 (27/12/2026)
Tabelas de **Marcas** e **Lives** com as colunas usadas no dia a dia (só lives com marca em Lives) e uma nova, **Filas**, com publicações por dia e espera.

## 1.25.12 (27/12/2026)
Menu no centro da tela: **Terminais**, **Marcas**, **Lives** e **Abrir o x3**. As tabelas leem o painel do yt-pub-x3 (`MOSAICO_X3`, padrão `http://127.0.0.1:8090`).

## 1.24.12 (27/12/2026)
A barra do topo, com as cotas, fica fixa ao rolar os terminais, e ganhou à direita a legenda das cores.

## 1.23.12 (27/12/2026)
Os terminais abertos pelo botão **Chat** ficam num grupo **Chats**, no topo da grade.

## 1.22.12 (27/12/2026)
Grupo **Pronto**: quem terminou espera o seu **OK** antes de ir para **Pode fechar**. A ordem só muda pelo menu **Ordenar**, e arrastar vale só em “minha ordem”. Corrigida a janela separada, que mostrava o menu lateral.

## 1.21.12 (27/12/2026)
O **⧉ Separar** também aparece no cartão, na grade.

## 1.21.11 (27/12/2026)
Botão **⧉ Separar** no terminal aberto: ele vai para uma janela só dele e o cartão mostra **Trazer de volta**. Vale entre janelas do mesmo navegador.

## 1.20.11 (27/12/2026)
Limpar e Salvar só aparecem nos terminais abertos pelo botão Chat, e não em um projeto cujo nome começa com `chat-`.

## 1.20.10 (27/12/2026)
Botão **Chat**: abre um Claude ou Codex no modelo que você escolher, sempre na pasta `chat` dos projetos, para tirar dúvidas. No chat há **Limpar** e **Salvar**, com destinos que o dono define em `MOSAICO_CHAT` (no kit: uma nota na pasta do chat). A barra do terminal quebra em duas linhas quando os botões não cabem.

## 1.19.10 (27/12/2026)
O Codex passa a aparecer em **Esperando você** (pedido de aprovação ou `Sua resposta:`), **Trabalhando** e **Parado**, com a pergunta no cartão. Terminal em **Trabalhando** sem gravar nada há 12 minutos ganha o aviso **sem sinal há X min** (`MOSAICO_SILENCIO_MIN` muda o tempo). O aviso aparece só na tela do Mosaico. Nas conversas do Claude vale também para abas do RDP; no Codex, só no terminal completo.

## 1.18.10 (26/12/2026)
O serviço roda de uma cópia em `~/.local/lib/mosaico-terminais`, feita pelo `./mosaico.sh instalar`. Mexer na pasta do projeto não muda mais o que está no ar. A versão anterior fica em `mosaico-terminais.antes`.

## 1.18.9 (26/12/2026)
**Abrir app** agora tem quatro opções. **Navegador**; **Apps**, com os programas instalados na máquina; **Arquivos**, para ver, baixar e enviar o que está na pasta de projetos; e **Desktop**, que mostra o que você já usa pelo RDP. No terminal, sites e arquivos ficam clicáveis: `.html` abre no navegador, o resto abre ali mesmo. Cada terminal ganhou o botão **Arquivos**, que abre a pasta do projeto dele.

## 1.17.9 (26/12/2026)
**Abrir app**: um navegador que roda na máquina, usado de dentro do Mosaico, no computador ou no celular. Tem mouse, teclado, copiar e colar, e continua aberto com a página fechada. São no máximo 5 ao mesmo tempo; o número muda em **Personalizar** (de 1 a 20). Sem som e sem placa de vídeo.

## 1.16.9 (26/12/2026)
Botão **Todos** (volta para a grade) agora em azul, para achar rápido na tela do terminal.

## 1.16.8 (26/12/2026)
Selo **sem commit** / **sem push** no cartão. **Fechar abas vazias** limpa as abas do RDP sem nada rodando. Encerrar um terminal aberto numa aba fecha a aba junto.

## 1.15.8 (26/12/2026)
Cartão em **Pode fechar** ganha o botão **Encerrar** direto na grade: fecha o Claude e o terminal. Vale também para abas do RDP (a aba some).

## 1.14.8 (26/12/2026)
O menu da esquerda passa a começar sempre escondido. Guias e READMEs: a limpeza sugerida dos anexos é semanal (sábado, 6h) e apaga o que tem mais de 7 dias.

## 1.14.7 (25/12/2026)
Tela do terminal: botão ☰ Menu, ao lado de Todos, mostra e esconde o menu da esquerda, que começa escondido.

## 1.13.7 (25/12/2026)
PDF e imagem colados (Ctrl+V) ou arrastados para o terminal: o Mosaico guarda uma cópia em `.state/anexos` e escreve o endereço dela.

## 1.12.7 (25/12/2026)
Novo terminal: digite um nome que ainda não existe e crie a pasta ali mesmo.

## 1.11.7 (25/12/2026)
Novo terminal: a lista de projetos saía esmagada quando havia muitos projetos, e não dava para escolher um. Robôs e vigias: os números do botão e das abas agora batem (o botão passa a contar os robôs do Codex; a aba Vigias conta só os abertos).

## 1.11.6 (25/12/2026)
A statusline do kit grava também a cota do Claude (5 horas e semana); antes, quem usava só o kit via a linha vazia. Conversa recém-aberta, ainda sem cota, não apaga mais a cota já lida de outra. Guia em três idiomas, READMEs em inglês e espanhol e playbook.

## 1.11.5 (25/12/2026)
Cotas do Claude numa linha e do Codex na outra. Na atualização para esta versão, os 26 terminais abertos continuaram vivos (26 antes, 26 depois).

## 1.11.4 (25/12/2026)
Janela Robôs e vigias, na linha das cotas: Claude e Codex chamados por programas (pedido, últimas ações e quem disparou), vigias, agendados e serviços, com busca e detalhes.

## 1.10.4 (25/12/2026)
A linha das cotas mostra também as contas do Codex, com o nome do serviço na frente de cada conta.

## 1.9.4 (25/12/2026)
A página e a lista lateral ficam onde estão quando você usa Ver depois, encerra ou volta de um terminal.

## 1.9.3 (25/12/2026)
Botão Ver depois em quem está Esperando você, no cartão, na lista e na tela cheia. A pergunta vai para um grupo próprio, sai da conta do título e volta sozinha se a conversa andar e perguntar de novo. Voltar à fila desfaz.

## 1.8.3 (25/12/2026)
A versão aparece embaixo do nome.

## 1.8.2 (25/12/2026)
Na lista, o contorno das linhas é branco fraco, igual em todos os estados.

## 1.8.1 (25/12/2026)
Esperando você só quando há pergunta sem resposta. Quem terminou sem perguntar nada e disse que pode fechar ganhou estado próprio: Pode fechar.

## 1.7.1 (25/12/2026)
Cada terminal tem um número fixo, no cartão, na lista e na tela cheia. Dá para buscar e ordenar por ele. O nome do projeto pode ser corrigido no botão Projeto ou por `./mosaico.sh projeto [número] <nome>`. Botão Ajuda, na grade e na tela cheia.

## 1.6.1 (25/12/2026)
Lista: uma linha por terminal, no computador e no celular; `Enter` na busca abre o primeiro achado. O cartão mostra o projeto em que a conversa mais mexe, acima da pasta onde ela abriu.

## 1.5.1 (25/12/2026)
`./mosaico.sh rede <ip>`: atende também na rede local, desligado de fábrica.

## 1.4.1 (25/12/2026)
Recuperar o que caiu: depois de um reinício da máquina, um botão lista as conversas do Claude que estavam abertas e reabre as marcadas, na mesma pasta e conta, sem enviar nada a elas.

## 1.3.1 (25/12/2026)
Arrastar os cartões (mouse, dedo ou `Alt`+setas) e ordenar por estado, minha ordem, atividade, nome, projeto ou contexto. Personalizar: escolher o que aparece no cartão e a cor de cada projeto ou terminal. Tudo salvo na máquina, igual em todos os aparelhos. Perguntas numeradas também aparecem.

## 1.2.1 (25/12/2026)
`extras/no-tmux.sh`: o lançador que você já usa abre na aba e no Mosaico ao mesmo tempo. O título da aba mostra o nome da conversa, e a aba que só espelha um terminal do Mosaico não vira cartão repetido.

## 1.1.1 (25/12/2026)
Kit para qualquer máquina: usa `claude` e `codex` puros quando não há lançador próprio, traz a config do tmux e a statusline, instala em qualquer pasta.

## 1.0.1 (25/12/2026)
Correções da revisão independente: endereço torto ou ajuste de tamanho no fim do terminal derrubavam o painel; resposta numerada parecia menu; Trazer explica como retomar se falhar; rolar com o dedo no celular; voltar à página não congela as abas do RDP; Codex trabalhando aparece como Trabalhando.

## 1.0.0 (24/12/2026)
Primeira versão: grade ao vivo, tela cheia, novo terminal, trazer do RDP, acesso pelo Tailscale.
