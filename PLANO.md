# Plano do Mosaico

**Pedido (Nei, 24/12/2026):** ver todos os terminais, abrir um em tela cheia com um clique, ver no ícone o que está acontecendo, ter as informações da statusline, visual e fácil, remoto, com ou sem RDP.

**Situação de partida:** 22 abas numa janela só do GNOME Terminal, dentro do RDP, nenhuma no tmux.

## Decisões
- **Projeto novo, peças conhecidas.** `terminais-dashboard` (VPS3) só vê o que ele mesmo abre; `painel-agentes` e o painel do v3 mostram a conversa, não a tela. Daqui vieram o terminal no navegador (xterm + tmux) e o retrato da statusline.
- **Ler as abas atuais sem mexer nelas**, pela acessibilidade. Assim serve no primeiro dia, sem reabrir nada.
- **Digitar só no tmux.** É o que dá tela cheia de verdade, celular e vida fora do RDP.
- **Mesmo tmux do `cct`** (`inema`): vale também para o Assumir do v3.

## Fases
- [x] 1. Grade ao vivo com estado, pergunta, contexto, modelo, conta e cota
- [x] 2. Tela cheia: leitura (aba do RDP) e completo (tmux)
- [x] 3. Novo terminal, Trazer para cá, Mostrar no RDP, Encerrar
- [x] 4. Acesso pelo Tailscale, com código; tela de celular
- [ ] 5. Decisão do Nei: `cc` abrir sempre no tmux (o tmux automático foi desligado a pedido dele em 12/07/2026)
- [ ] 6. Ideias, só se fizer falta: responder à pergunta direto do cartão, duas telas lado a lado, aviso no celular, ver também a VPS
