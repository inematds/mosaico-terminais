# Mosaico: todas tus terminales en una sola pantalla

[![Mosaico: todas tus terminales en una pantalla, mira cuál espera tu respuesta](guia/assets/banner-es.jpg)](https://inematds.github.io/mosaico-terminais/guia/es/)

**🇧🇷 [Português](README.md) · 🇺🇸 [English](README.en.md) · 🇪🇸 [Español](README.es.md)**

## Qué es

Mosaico es una página que muestra, al mismo tiempo, todas las terminales abiertas en tu computadora Linux. Cada una se convierte en una tarjeta en vivo: se puede ver quién está trabajando, quién terminó y quién se detuvo para hacer una pregunta. Un clic abre la terminal en pantalla completa, en la computadora o en el celular. Sirve para quien deja varios agentes de IA (Claude Code o Codex) trabajando juntos y pierde tiempo buscando la pestaña correcta. Necesita una computadora con Linux.

## 📖 Guía de uso

Guía completa: **https://inematds.github.io/mosaico-terminais/guia/es/** · Construir desde cero: **[PLAYBOOK.es.md](PLAYBOOK.es.md)**

🎬 Video (en portugués): https://www.youtube.com/watch?v=psgnSgeNr9s

## Pídele a tu IA que lo instale contigo

Pega en el Claude Code o en el Codex que corre en tu computadora:

```
Lee el repositorio https://github.com/inematds/mosaico-terminais (el README completo). Explícame en lenguaje sencillo qué hace Mosaico, qué no hace y quién puede manejar mi computadora si tiene el código de acceso. No instales ni cambies nada antes de que te diga que sí. Háblame en español.

Cuando te diga que sí: revisa si esta computadora usa Linux y qué falta de la lista de requisitos; si necesitas mi contraseña para instalar algún programa, muéstrame el comando y espera a que yo lo ejecute. Dime también dónde pego ese comando. Descarga el kit en una carpeta mía, ejecuta las pruebas y muéstrame el resultado. Después instálalo, dime qué dirección debo abrir y cómo ver el código de acceso, y avísame si falta algún comando para que Mosaico vuelva solo cuando se reinicie la computadora. No publiques esa página en internet ni actives el acceso por la red local sin que yo te lo pida.

Si uso Claude Code, pregúntame si puedes activar el extras/statusline.sh del kit, para que las tarjetas muestren el contexto y el modelo, y la parte de arriba muestre la cuota. Si ya tengo una statusline, combínalas sin borrar la mía.

Al final, pregúntame si puedes agregar a mi archivo de instrucciones (CLAUDE.md o AGENTS.md) esta regla: "cuando necesites algo de mí, termina con: Sua resposta: (la pregunta). Cuando termines todo, cierra con: Pode fechar o terminal". Mantén las expresiones "Sua resposta:" y "Pode fechar o terminal" en portugués, porque así es como Mosaico las reconoce.
```

## Cuánto cuesta

Mosaico es gratis y no llama a ninguna IA ni API. Quien usa Claude Code o Codex dentro de las terminales sigue gastando su propia suscripción, como ya lo hacía.

## Qué incluye el kit

Este kit sirve para seguir y manejar varias terminales sin andar cazando pestañas. Para eso, recibes:

- **Cuadrícula en vivo:** estado, pregunta abierta, contexto, modelo y cuenta de cada terminal.
- **Cuota de cada cuenta:** arriba, cuánto ya se usó de Claude y de Codex, en las 5 horas y en la semana, y cuándo se reinicia.
- **Robôs e vigias (Robots y vigías):** lo que corre sin pantalla. Cada Claude o Codex llamado por un programa, con el pedido que recibió, lo último que hizo y quién lo disparó; y los horarios y servicios de la máquina.
- **Bots na grade (Bots en la cuadrícula):** una tarjeta para cada uno de tus bots, en la parte superior, con el estado, las últimas solicitudes y la última respuesta. Haz clic para abrir la lista con las respuestas completas y, si el bot guarda la conversación, continuarla en una terminal. Viene desactivado (consulta **Bots**, más abajo).
- **Separar:** abre una terminal en su propia ventana, para llevarla a otro monitor; **Trazer de volta** (Traer de vuelta) la cierra. Mientras está separada, la tarjeta aparece en el grupo **Em outra janela** (En otra ventana) y también en el de su estado, como Esperando você (Esperando por ti) o Pronto (Listo). Funciona entre ventanas del mismo navegador.
- **Menú de la tarjeta:** clic derecho en la tarjeta, o el **⋯**: **Enviar instrução** (Enviar instrucción) a Claude sin abrir la terminal, **Salvar contexto** (Guardar contexto), **Documentos** (Documentos) del proyecto (CONTINUAR, FALHAS, LESSONS y CLAUDE), Archivos, Separar y Finalizar. La instrucción no se envía si hay una elección abierta en la pantalla o un texto tuyo aún sin enviar.
- **Escuchar:** los botones **🔊 Resumo** (Resumen) y **🔊 Terminei** (Terminé), en la tarjeta, en el menú y en la terminal abierta, leen en voz alta el último mensaje: su texto, o solo los avisos del final. En la Lista y en el tamaño P, los botones de la tarjeta están solo en el menú. Puedes pausar, volver a cada respuesta y cambiar la velocidad. Con Piper instalado en la computadora, el audio se hace en ella; sin él, usa la voz en portugués del dispositivo. Nada sale a internet.
- **Hablar:** el botón **🎤 Falar** (Hablar) graba, transcribe en la propia computadora y muestra el texto antes de enviarlo: puedes seguir hablando, oír lo que quedó, corregir o borrar. Nada va a Claude sin **Enviar**. Hay que activarlo (mira la instalación).
- **Pronto (Listo):** la terminal que terminó queda aparte hasta que hagas clic en **OK**; solo entonces pasa a Pode fechar (Puede cerrarse).
- **Chats arriba:** las terminales abiertas con el botón Chat tienen su propio grupo. El orden solo cambia desde el menú **Ordenar**.
- **Barra do terminal** (Barra del terminal): una sola línea, con **← Todos** (Todos), la lista de la izquierda (**☰**), **OK**, **Falar** (Hablar), **Ouvir** (Escuchar) y **⋯ Mais** (Más). En **Mais** está el resto, por tema: Conversa (Conversación), Arquivos (Archivos), Organizar (Organizar), Tela (Pantalla) y Encerrar (Finalizar). Es el mismo menú que aparece con el botón derecho en la tarjeta. En el móvil quedan solo **← Todos**, **OK** (en el chat, **Salvar**) y **⋯ Mais**.
- **Prioridad:** el botón **☆ Prioridade** (☆ Prioridad) pone la terminal en un grupo en la parte superior de la cuadrícula. Se queda allí en cualquier estado y solo sale cuando haces clic de nuevo en **★ Prioridade** (★ Prioridad).
- **Aceitar sugestão (Aceptar sugerencia):** cuando Claude se detiene y deja una sugerencia en la pregunta (`Para aceitar o padrão (publicar hoje), digite: 1 ok`, es decir, "para aceptar la opción predeterminada (publicar hoy), escribe: 1 ok"), la tarjeta muestra la sugerencia completa y un botón que responde `1 ok` por ti. Solo envía si la pregunta sigue siendo la misma. Con más de una pregunta, abre la respuesta ya escrita para que la revises. El formato viene de [execucao-longa](https://github.com/inematds/execucao-longa).
- **Ver depois (Ver después):** un botón aparta la pregunta que no quieres responder ahora. Si la conversación avanza y vuelve a preguntar, regresa sola a Esperando você (Esperando por ti).
- **Un número para cada terminal:** fijo, igual en todos los dispositivos. Escribe el número en la búsqueda y presiona `Enter` para abrir.
- **Lista para encontrar rápido:** una línea por terminal, con búsqueda por número, nombre, proyecto o carpeta.
- **El proyecto de verdad:** cada tarjeta muestra en qué proyecto trabaja más la conversación, encima de la carpeta donde se abrió.
- **A tu manera:** arrastra las tarjetas, ordénalas, elige qué aparece en ellas y dale color a cada proyecto o terminal.
- **Terminal completa en el navegador:** con teclado, colores, toque y botones para celular.
- **Trazer para cá (Traer aquí):** pasa una conversación de Claude de una pestaña común a Mosaico, sin perder el historial.
- **Navegador, apps, archivos y escritorio:** abre Chromium u otro programa de la máquina, ve y descarga los archivos de los proyectos y usa el escritorio del RDP, todo en la misma página, también en el celular. Hasta 5 apps abiertas, y tú cambias el máximo.
- **Recuperar o que caiu (Recuperar lo que se cayó):** ¿la máquina se reinició? Un botón muestra las conversaciones de Claude que estaban abiertas y reabre las que marques.
- **Fechar sozinho (Cerrar solo):** quien terminó y dijo que se puede cerrar se cierra en el plazo que elijas, uno con tu OK y otro sin él. Viene desactivado. Nunca cierra con una pregunta abierta, algo en ejecución, texto sin enviar, en Prioridade (Prioridad) o abierto en una pantalla; **Manter aberto (Mantener abierto)** lo cancela.
- **Fechados (Cerrados):** la lista de las conversaciones de Claude que se cerraron, con quién las cerró (tú, el automático o desde fuera), cómo quedó cada una, tu último pedido y los enlaces que citó. **Reabrir** recupera la conversación.
- **Acceso desde afuera:** por Tailscale, con código.
- `mosaico.sh`: instala, muestra el código y la dirección.
- `extras/statusline.sh`: hace que Claude Code informe contexto, modelo y cuota a Mosaico. Sin él, las tarjetas y la línea de la cuota de Claude quedan sin esos datos.
- `extras/no-tmux.sh`: hace que tu propio comando de abrir Claude o Codex aparezca en la pestaña y en Mosaico al mismo tiempo.
- `testes/`: `npm test`, con terminales propias, sin tocar las tuyas.

---

## Instalación técnica

Necesita Linux con systemd, Node 20 o más nuevo, `tmux`, compilador (para el `node-pty`) y, para leer las pestañas de GNOME Terminal, `python3-gi`, `gir1.2-atspi-2.0` y `wmctrl`. En Ubuntu:

```bash
sudo apt install tmux build-essential python3-gi gir1.2-atspi-2.0 wmctrl jq
gsettings set org.gnome.desktop.interface toolkit-accessibility true
git clone https://github.com/inematds/mosaico-terminais && cd mosaico-terminais
./mosaico.sh instalar
```

Para **Abrir app** (Abrir app): `sudo apt install xvfb x11vnc openbox xdotool xauth xclip ffmpeg dbus` y Chromium o Google Chrome. Sin ellos, el resto funciona igual.

Para **Escuchar** con voz propia: `sudo apt install ffmpeg`, `uv tool install piper-tts` (o `pipx install piper-tts`) y los dos archivos de la voz [Faber](https://huggingface.co/rhasspy/piper-voices/tree/main/pt/pt_BR/faber/medium) (`.onnx` y `.onnx.json`) en `~/.local/share/piper/`. Otra voz de Piper: `MOSAICO_VOZ` con la ruta del `.onnx`; `MOSAICO_VOZ=navegador` usa la del dispositivo.

Para **Hablar**: `ffmpeg` y un Whisper que quede activo en esta computadora y responda `GET /saude` (con `"device": "cuda"` o `"cpu"`) y `POST /transcrever` (`{"audio": ruta, "lang": "pt"}` → `{"segments": [{"text": …}]}`). En el servicio, `MOSAICO_WHISPER` apunta al programa que lo inicia, `MOSAICO_WHISPER_PYTHON` a su Python y `MOSAICO_WHISPER_PORTA` al puerto (7871). `MOSAICO_WHISPER_FILA` es opcional: un comando que pone la transcripción en tu cola de la GPU.

Probado en Ubuntu con GNOME Terminal, en X11 y por RDP. En otra terminal gráfica, las terminales abiertas por el propio Mosaico funcionan igual; las pestañas de afuera no aparecen.

Para ver contexto y modelo en las tarjetas y la cuota de Claude arriba, activa el `extras/statusline.sh` (el comentario al inicio muestra cómo; ¿ya tienes una statusline? copia solo el bloque de la instantánea). La cuota solo existe en planes por suscripción y aparece después de la primera respuesta. El estado "Esperando você" aparece cuando hay un menú de opciones en la pantalla o una línea con `Sua resposta:`. "Pode fechar" (Se puede cerrar) aparece cuando no hay pregunta y la respuesta dice `Pode fechar o terminal`. Pide esto en tu `CLAUDE.md`: "cuando me necesites, termina con `Sua resposta: <pregunta>`".

Para que tu lanzador abra en los dos lugares, pon al comienzo de él:

```bash
. /caminho/mosaico-terminais/extras/no-tmux.sh && no_tmux cc "$0" "$@"
```

Solo las conversaciones van al tmux; `-p`, subcomandos, robots y sesiones con clave de API siguen directo. Cerrar la pestaña no finaliza la terminal: usa **Encerrar** (Finalizar); `/exit` cierra solo Claude y deja un bash abierto. La tarjeta en "Pode fechar" tiene el botón en la propia cuadrícula, también para pestañas del RDP. Para saltarlo una vez, `NO_TMUX=1`. La etiqueta "sem commit" / "sem push" avisa que la carpeta del proyecto no está actualizada; "Fechar abas vazias" (Cerrar pestañas vacías) limpia las pestañas del RDP sin nada en ejecución.

### Permitir el micrófono en el navegador

Si abres Mosaico desde otra computadora, con una dirección `http://`, Chrome y Edge ocultan el micrófono y **Hablar** no graba. Permítelo una vez en cada navegador:

1. Abre `chrome://flags/#unsafely-treat-insecure-origin-as-secure` (en Edge, `edge://flags/#unsafely-treat-insecure-origin-as-secure`).
2. En **Insecure origins treated as secure**, escribe la dirección de Mosaico con `http://` y el puerto, por ejemplo `http://IP-DE-LA-COMPUTADORA:8796`. `./mosaico.sh endereco` muestra la tuya. Si son varias, sepáralas con comas.
3. Cambia la opción a **Enabled** y reinicia el navegador con el botón que aparece abajo.
4. Haz clic en **🎤 Falar** y permite el micrófono cuando el navegador lo pida.

Pon ahí solo la dirección de tu Mosaico: el navegador la tratará como segura aunque no tenga https. En `http://localhost:8796`, en la propia computadora, nada de esto hace falta.

## El proceso, de principio a fin

1. ⚙️ **Instalar** (una vez): `./mosaico.sh instalar`. Levanta el servicio `mosaico-terminais`, que vuelve solo después de reiniciar la máquina; si falta un comando para eso, el instalador lo muestra.
2. 🧠 **Obtener el código de acceso**: `./mosaico.sh codigo`. Cada navegador lo pide una vez y lo recuerda por 30 días.
3. 🧠 **Abrir**: `http://127.0.0.1:8796` en el RDP. Desde afuera, con Tailscale activado en el dispositivo, la dirección que muestra `./mosaico.sh endereco`.
4. 🧠 **Mirar la cuadrícula** (el botón **Ajuda** (Ayuda) explica todo en la propia pantalla): las tarjetas quedan agrupadas en Prioridade (Prioridad) y Chats (arriba), Esperando você, Pronto (Listo), Trabalhando (Trabajando), Rodando no fundo (Corriendo en segundo plano), Em outra janela (En otra ventana), Ver depois, Parado (Detenido), Pode fechar y Sem Claude (Sin Claude).
5. 🧠 **Apartar** lo que queda para más tarde: **Ver depois**, en la tarjeta o en la pantalla completa. **Voltar à fila** (Volver a la fila) lo deshace.
6. 🧠 **Ver lo que corre sin pantalla**: el botón **Robôs e vigias**, en la línea de las cuotas. Haz clic en una línea para ver los detalles.
7. 🧠 **Acomodar** la cuadrícula: arrastra las tarjetas (en el celular, por el asa ⠿; en el teclado, `Alt`+flechas), elige en **Ordenar** y usa **Personalizar** para información y colores. **Lista** cambia las tarjetas por una línea cada una; en la búsqueda, `Enter` abre el primer resultado.
8. 🧠 **Hacer clic** en una tarjeta la abre en pantalla completa. `Alt+PageDown` y `Alt+PageUp` pasan a la siguiente y a la anterior.
9. 🧠 **Trabajar**: abre las siguientes con **Novo terminal** (Nueva terminal). Las antiguas pasan para acá con **Trazer para cá**.
10. 🧠 **Abrir app** (Abrir app): elige **Navegador** (Navegador), **Apps**, **Arquivos** (Archivos) o **Desktop**. En la terminal, haz clic en un archivo o sitio escrito en la pantalla para abrirlo. **Fechar** (Cerrar), en la tarjeta, libera el espacio. El máximo (5) se cambia en **Personalizar** (Personalizar). En **Arquivos**, el botón **Visualizar** (vista previa) muestra miniaturas de imágenes, videos y textos.
11. 🧠 **Después de una caída**: abre Mosaico y haz clic en **Recuperar o que caiu**. Solo aparece cuando hay algo que recuperar.
12. 🧠 **Fechar sozinho (Cerrar solo)** (opcional): en **Personalizar**, elige en cuánto tiempo se cierra quien terminó, con y sin tu OK. ⚙️ Mosaico lo anota y lo cierra, incluso con la página cerrada. 🧠 En **Fechados (Cerrados)**, en la línea de las cuotas, filtra por quién cerró y usa **Reabrir**.
13. ⚙️ **Quitar**: `./mosaico.sh parar`. Antes, cierra las terminales abiertas en él; después, quita de Claude Code la línea `statusLine`, si la activaste, y borra la carpeta del kit.
14. ⚙️ **Actualizar**: después de cambiar el código, `npm test` y `./mosaico.sh instalar`. Las terminales abiertas siguen vivas. El servicio funciona desde una copia en `~/.local/lib/mosaico-terminais`: lo que cambies en esta carpeta solo entra en uso con `instalar`.
15. 🧠 **Resolver una duda**: **Chat** arriba; mira "Chat para resolver dudas".

## Chat para resolver dudas

1. 🧠 **Chat** arriba, elige el modelo, **Abrir chat**. Siempre abre en la carpeta `chat` de tus proyectos (se crea la primera vez, con una guía que pide no cambiar nada sin tu orden).
2. 🧠 **Salvar** (guardar): elige el destino y, si quieres, di qué guardar. ⚙️ Mosaico escribe el pedido en el propio chat, que lo graba y muestra la ruta.
3. 🧠 **Limpar** (limpiar): empieza la conversación de cero.

El chat es un terminal común, con tu suscripción y los mismos permisos que los demás. Para cambiar destinos y modelos, apunta `MOSAICO_CHAT` a un archivo JSON: `{"modelos": [{"tipo": "claude", "modelo": "opus", "nome": "Claude Opus"}], "destinos": [{"id": "pendientes", "nome": "Pendientes", "instrucao": "Escríbelo al inicio de ~/pendientes.md."}]}`.

**Bots:** para poner tus bots en la cuadrícula, apunta `MOSAICO_BOTS` a un archivo JSON, una lista de `{"id": "bot", "nome": "Meu bot", "cor": "ciano", "banco": "~/bot/fila.db", "consulta": "SELECT …"}`. `banco` es el archivo SQLite donde el bot guarda las solicitudes, y Mosaico solo lo lee. `consulta` trae las solicitudes de la más nueva a la más antigua, con las columnas `id`, `pedido`, `resposta`, `erro`, `estado` (`fila`, `rodando`, `travado`, `feito`, `falhou` o `cancelado`), `criado`, `inicio` y `fim` (en segundos). Requiere Node 22.13 o más reciente. Agrega un `LIMIT` a la consulta y pon primero las que se están ejecutando, luego las que esperan en cola y después las demás, para que ninguna quede fuera. En el servicio instalado, la variable va en `~/.config/systemd/user/mosaico-terminais.service.d/bots.conf`, con las líneas `[Service]` y `Environment=MOSAICO_BOTS=/caminho/bots.json`; después, `systemctl --user daemon-reload && systemctl --user restart mosaico-terminais`.

**Abrir no terminal (Abrir en la terminal):** con la columna opcional `sessao` (el número de la conversación de Claude que atendió la solicitud), cada solicitud que trae ese número recibe el botón. Abre la conversación completa en una tarjeta de la cuadrícula, en el punto en que quedó, y sigues desde ahí. Está bloqueado mientras el bot trabaja en ella o tiene una solicitud que todavía no indica su conversación. Con la conversación abierta, no envíes solicitudes por el bot: los dos escribirían en el mismo historial. Las conversaciones de Codex no sirven: devuelve `NULL`.

## Dos tipos de terminal

| | Pestaña del RDP | Completa (tmux) |
|---|---|---|
| Cómo nace | cualquier pestaña de GNOME Terminal | **Novo terminal** o **Trazer para cá** |
| Ver en vivo | sí, texto sin color | sí, igual a la terminal |
| Escribir desde Mosaico | no | sí, incluso en el celular |
| Si el RDP se cae y reinicia | se cierra | continúa |

La pestaña del RDP es de solo lectura a propósito: GNOME Terminal no permite enviar texto a una pestaña específica, y simular el teclado escribiría en la pestaña que estuviera al frente.

**Trazer para cá** cierra Claude en la pestaña y continúa la misma conversación en el tmux (`claude --resume`), en la misma carpeta y cuenta. Solo funciona con la conversación detenida; el texto escrito y no enviado se pierde.

**Recuperar o que caiu** muestra las conversaciones de Claude que estaban abiertas cuando la máquina se reinició, en el tmux o en pestañas, con las que se detuvieron en medio del trabajo primero. Cada una vuelve con el historial, en la misma carpeta y cuenta, y queda detenida: no se envía nada, así que no gasta cuota. Un comando que estaba corriendo dentro de ella no vuelve; pídele que continúe. Codex y Bash no entran en la lista. Sirve para un reinicio de la máquina; si solo se cerró Claude, busca en **Fechados (Cerrados)**.

**Fechar sozinho (Cerrar solo)** solo se aplica al terminal completo con Claude. El plazo cuenta desde que Mosaico vio el terminal listo; dar OK, cambiar el plazo o que la conversación vuelva a trabajar reinicia la cuenta. Antes de cerrar lo vuelve a leer todo, y la tarjeta muestra el motivo cuando no cierra. La pestaña del RDP no se cierra sola: ahí no se puede saber si hay texto escrito y sin enviar.

**Fechados (Cerrados)** guarda hasta 500 conversaciones. La primera vez que abres la lista, también entran las 200 más recientes de los últimos 30 días, sin decir quién las cerró. **Reabrir** trae la conversación detenida, con el historial, en la misma carpeta y cuenta; lo que se ejecutaba dentro de ella no vuelve. Las etiquetas y los enlaces salen del historial: puede faltar alguno, y un enlace citado no siempre es trabajo de esa conversación. Codex y Bash no entran.

En la terminal completa, `Shift`+arrastrar selecciona, `Ctrl+C` copia lo que esté seleccionado y `Ctrl+V` pega. Para abrir la misma terminal en una pestaña del RDP: `./mosaico.sh entrar <nome>`. También se pueden pegar o arrastrar a la terminal PDF, imágenes o zip (hasta 25 MB): Mosaico guarda una copia y escribe su ruta.

Los archivos enviados (PDF, imágenes y zip) **no se limpian solos**: quedan en `.state/anexos`. Si quieres, prográmalo con `crontab -e`; esta línea borra cada sábado, a las 6 h, lo que tenga más de 7 días (cambia la carpeta si lo instalaste en otro lugar):

```cron
0 6 * * 6 [ -d "$HOME/mosaico-terminais/.state/anexos" ] && find "$HOME/mosaico-terminais/.state/anexos" -mindepth 1 -maxdepth 1 -type d -mtime +7 -exec rm -rf {} +
```

## Seguridad

Quien entra a Mosaico escribe en terminales que ejecutan Claude sin pedir permiso, es decir, manda en la máquina.

- De fábrica, escucha solo en `127.0.0.1` y en la dirección de Tailscale. No publicar en internet ni por túnel abierto.
- Red local solo si tú la activas: `./mosaico.sh rede 192.168.x.x` (la IP de esta máquina); `./mosaico.sh rede nao` la desactiva. Ahí el tráfico es `http` sin cifrado: quien capture tu red ve el código y controla la máquina. Úsalo solo en una red en la que confíes.
- **Abrir app** (Abrir app) guarda los inicios de sesión hechos en el navegador. Quien tiene el código también usa esas cuentas, ve el escritorio y lee los archivos de los proyectos. Las pantallas no abren ningún puerto de red: pasan solo por Mosaico, con inicio de sesión. La pantalla de archivos muestra solo la carpeta de proyectos, sin los ocultos (`.env`, `.git`), y no borra ni reemplaza nada.
- Exige el código; 8 errores bloquean por un minuto. Cambiar el código: borrar `.state/codigo` y reinstalar (cierra todos los inicios de sesión).
- El tráfico por Tailscale ya va cifrado, por eso la dirección es `http`.

## Cómo funciona

- `leitor_abas.py`: lee el texto de las pestañas de GNOME Terminal mediante la accesibilidad del sistema.
- `fontes.mjs`: junta pestañas, tmux (`tmux -L inema`), `~/.claude*/sessions` y la instantánea que la statusline graba en `~/.local/share/inema/terminais/estado`.
- `codex.mjs`: lee la cuota de cada cuenta de Codex al final de los registros que este graba en `~/.codex*/sessions`, como máximo una vez por minuto. Es la cuota de la última vez que la cuenta se usó en esta máquina.
- `fundo.mjs`: la ventana **Robôs e vigias**. Lee los procesos, el historial de las conversaciones, los timers y servicios del systemd del usuario y el cron. Solo lectura, y solo mientras la ventana está abierta.
- `bots.mjs`: las tarjetas de los bots. `bots-leitor.mjs`: abre la base de datos de cada uno en modo de lectura, fuera del proceso del panel, hace la consulta y la cierra.
- `logica.mjs`: decide el estado de cada terminal y qué sesión corresponde a qué pestaña. En caso de duda, muestra sin los datos.
- `sinal.mjs`: encuentra el Codex de cada terminal completo y mira cuánto tiempo hace que la conversación no graba nada. Tras 12 minutos en **Trabajando** sin registro, la tarjeta muestra el aviso, en portugués, **sem sinal há X min** (`MOSAICO_SILENCIO_MIN` cambia el tiempo). El estado del Codex viene del título y de la pantalla: aprobación y `Sua resposta:` van a **Esperando você** (te espera).
- `numeros.mjs`: le da a cada terminal el menor número libre y lo guarda en `.state/numeros.json`. El número acompaña a la conversación en **Trazer para cá** y en **Recuperar o que caiu**; la que se cierra libera el número después de una hora.
- `projeto.mjs`: descubre el proyecto por los archivos de las últimas 150 acciones de cada conversación de Claude, leyendo solo el final del historial, en esta máquina. Es una estimación: una conversación corta o que trabaja en varios puede salir con el nombre equivocado. Para corregir, abre la terminal y usa **Projeto** (Proyecto), o ejecuta `./mosaico.sh projeto 12 nome-certo` (12 es el número de la terminal; dentro de una terminal de Mosaico, no hace falta el número). `auto` vuelve al modo automático. La corrección vale para la conversación; después de `/clear` empieza otra.
- `depois.mjs`: guarda en `.state/prioridade.json` las terminales en **Prioridade** (Prioridad) y en `.state/depois.json` las conversaciones apartadas en **Ver depois**, iguales en todos los dispositivos. La separación termina cuando la conversación vuelve a trabajar o aparece otra pregunta.
- `preferencias.mjs`: guarda orden, información y colores en `.state/preferencias.json`.
- `servidor.mjs` y `acesso.mjs`: página, inicio de sesión y conexión en vivo. Sin nadie con la pantalla abierta, solo se anota la lista de las conversaciones y, con **Fechar sozinho (Cerrar solo)** activado, los terminales completos se revisan cada 30 segundos.
- `apps.mjs`, `programas.mjs` y `deploy/app.sh`: **Abrir app** (Abrir app). Cada app corre en un servicio propio de systemd, con pantalla virtual (Xvfb) y hasta 4 GB de memoria; noVNC muestra la pantalla en la página. El navegador tiene un perfil por espacio. Reiniciar Mosaico no las cierra; reiniciar la máquina sí las cierra, pero los inicios de sesión se conservan. La lista viene del menú de la máquina, sin ajustes del sistema, sonido ni video. **Desktop** es un espejo (`x11vnc`) de la sesión abierta en el RDP y no ocupa ningún espacio.
- `arquivos.mjs`: la pantalla de archivos y las rutas en las que se hace clic en la terminal. Las páginas `.html` y los SVG nunca se ejecutan dentro de Mosaico: la página se abre en el navegador de la máquina.
- `recuperar.mjs`: cada 20 segundos anota en `.state/abertas.json` nombre, carpeta y cuenta de las conversaciones abiertas (nunca el contenido). Si el servicio vuelve en otro arranque, esa lista pasa a ser lo que se cayó.
- `fechados.mjs`, `historico.mjs` y `portas.mjs`: **Fechar sozinho (Cerrar solo)** y la lista **Fechados (Cerrados)**. Los plazos se guardan en `.state/prazos.json` y la lista en `.state/fechados.json`, que conserva fragmentos de la conversación (el último pedido, la frase final, la pregunta y los enlaces), solo en esta máquina. El historial se lee en un proceso aparte, una vez por conversación.

No usa IA ni API. Pruebas: `npm test` (tmux y carpeta propios, no toca tus terminales).

Variables: `MOSAICO_SAIDAS` (`output`, carpetas de resultados: en ellas vale el proyecto del nombre de la subcarpeta), `MOSAICO_PROJETOS` (`~/projetos`, la carpeta que aparece en Novo terminal), `MOSAICO_CLAUDE` y `MOSAICO_CODEX` (comando que abre cada agente; sin eso, usa `cc.sh`/`cx.sh` de la carpeta de los proyectos o el comando puro), `MOSAICO_NAVEGADOR` (programa de Abrir app), `MOSAICO_APP_MEMORIA` (4G, límite de cada uno), `MOSAICO_DESKTOP` (`:10`, qué escritorio mostrar cuando hay más de uno), `MOSAICO_PORTA` (8796), `MOSAICO_REDE=local` (desactiva Tailscale), `MOSAICO_TMUX` (inema), `MOSAICO_HOSTS` (nombres extra aceptados), `MOSAICO_ABAS=0` (no lee el RDP), `MOSAICO_ETIQUETAS` (archivo JSON con las etiquetas de la lista Fechados (Cerrados): `{"etiquetas": [{"nome": "deploy", "resultado": "Deploy ok"}], "vigias": "regex do comando que cria um vigia"}`; `resultado` busca en la salida de los comandos, `comando` en lo que se ejecutó, y `arquivo` con `contem` en un archivo tuyo, donde `{projeto}` se convierte en el nombre del proyecto), `MOSAICO_VIGIAS` (archivo JSON con trabajos en espera, que activa la pestaña Vigias (Vigías): `{"nome": {"estado": "esperando|rodando|feito|falhou|parado", "desde": "2026-12-25 11:00", "fim", "resultado", "pasta"}}`; el `CONTINUAR.md` de la carpeta aparece en los detalles).

Proyecto de [INEMA.CLUB](https://inema.club). Licencia MIT.
