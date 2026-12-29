# Plano do Mosaico

**Pedido (24/12/2026):** ver todos os terminais, abrir um em tela cheia com um clique, ver no ícone o que está acontecendo, ter as informações da statusline, visual e fácil, remoto, com ou sem RDP.

**Situação de partida:** 22 abas numa janela só do GNOME Terminal, dentro do RDP, nenhuma no tmux.

## Decisões
- **Projeto novo, peças conhecidas.** Os painéis que já existiam mostram a conversa ou só o que eles mesmos abrem, não a tela. Daqui vieram o terminal no navegador (xterm + tmux) e o retrato da statusline.
- **Ler as abas atuais sem mexer nelas**, pela acessibilidade. Assim serve no primeiro dia, sem reabrir nada.
- **Digitar só no tmux.** É o que dá tela cheia de verdade, celular e vida fora do RDP.

## Fases
- [x] 1. Grade ao vivo com estado, pergunta, contexto, modelo, conta e cota
- [x] 2. Tela cheia: leitura (aba do RDP) e completo (tmux)
- [x] 3. Novo terminal, Trazer para cá, Mostrar no RDP, Encerrar
- [x] 4. Acesso pelo Tailscale, com código; tela de celular
- [x] 5. Lançadores `cc` e `cx` abrem na aba e no Mosaico
- [x] 6. Recuperar as conversas depois de um reinício da máquina
- [ ] 7. Ideias, só se fizer falta: ~~responder à pergunta direto do cartão~~ (feito na 1.29.17, em **Enviar instrução**), duas telas lado a lado, aviso no celular, ver também outra máquina
- [ ] 8. Para ver depois (Nei, 29/12/2026): marcar sem Shift já copiar, sem mudar o jeito atual. Detalhe em `~/projetos/wifi/pendencias.md`
