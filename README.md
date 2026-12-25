# Mosaico: todos os terminais numa tela

Mostra cada terminal como um cartão ao vivo, com o que ele está fazendo, a pergunta que está esperando você e os dados da statusline (contexto, modelo, conta, cota). Um clique abre em tela cheia. Funciona no navegador do RDP, do notebook ou do celular.

## O processo, do início ao fim

1. ⚙️ **Instalar** (uma vez): `./mosaico.sh instalar`. Sobe o serviço `mosaico-terminais`, que volta sozinho depois de reiniciar a máquina.
2. 🧠 **Pegar o código de acesso**: `./mosaico.sh codigo`. Cada navegador pede uma vez e lembra por 30 dias.
3. 🧠 **Abrir**: `http://127.0.0.1:8796` no RDP. De fora, com o Tailscale ligado no aparelho, o endereço que `./mosaico.sh endereco` mostra.
4. 🧠 **Olhar a grade**: os cartões ficam agrupados em Esperando você, Trabalhando, Rodando no fundo, Parado e Sem Claude.
5. 🧠 **Clicar** num cartão abre em tela cheia. `Alt+PageDown` e `Alt+PageUp` passam para o próximo e o anterior.
6. 🧠 **Trabalhar**: abra os próximos por **Novo terminal** (ou `cct <projeto>` no terminal). Os antigos passam para cá com **Trazer para cá**.
7. ⚙️ **Atualizar**: depois de mudar o código, `npm test` e `./mosaico.sh instalar`. Os terminais abertos continuam vivos.

## Dois tipos de terminal

| | Aba do RDP | Completo (tmux) |
|---|---|---|
| Como nasce | `cc` ou qualquer aba do GNOME Terminal | **Novo terminal**, **Trazer para cá** ou `cct` |
| Ver ao vivo | sim, texto sem cor | sim, igual ao terminal |
| Digitar pelo Mosaico | não | sim, inclusive no celular |
| Se o RDP cair e reiniciar | fecha | continua |

A aba do RDP é só leitura de propósito: o GNOME Terminal não deixa mandar texto para uma aba específica, e simular o teclado digitaria na aba que estivesse na frente.

**Trazer para cá** fecha o Claude na aba e continua a mesma conversa no tmux (`claude --resume`), na mesma pasta e conta. Só funciona com a conversa parada; texto digitado e não enviado se perde.

No terminal completo, `Shift`+arrastar seleciona, `Ctrl+C` copia o que estiver selecionado e `Ctrl+V` cola. Para abrir o mesmo terminal numa aba do RDP: `./mosaico.sh entrar <nome>`.

## Segurança

Quem entra no Mosaico digita em terminais que rodam o Claude sem pedir permissão, ou seja, manda na máquina.

- Escuta só em `127.0.0.1` e no endereço do Tailscale; nunca na rede local nem na internet. Não publicar por túnel aberto.
- Exige o código; 8 erros travam por um minuto. Trocar o código: apagar `.state/codigo` e reinstalar (derruba todos os logins).
- O tráfego pelo Tailscale já vai criptografado, por isso o endereço é `http`.

## Como funciona

- `leitor_abas.py`: lê o texto das abas do GNOME Terminal pela acessibilidade do sistema.
- `fontes.mjs`: junta abas, tmux (`-L inema`, o mesmo do `cct` e do painel do v3), `~/.claude*/sessions` e o retrato que a statusline grava em `~/.local/share/inema/terminais/estado`.
- `logica.mjs`: decide o estado de cada terminal e qual sessão é qual aba. Na dúvida, mostra sem os dados.
- `servidor.mjs` e `acesso.mjs`: página, login e ligação ao vivo. Sem ninguém com a tela aberta, nada é lido.

Não usa IA nem API. Testes: `npm test` (tmux e pasta próprios, não toca nos seus terminais).

Variáveis: `MOSAICO_PORTA` (8796), `MOSAICO_REDE=local` (desliga o Tailscale), `MOSAICO_TMUX` (inema), `MOSAICO_HOSTS` (nomes extras aceitos), `MOSAICO_ABAS=0` (não lê o RDP).
