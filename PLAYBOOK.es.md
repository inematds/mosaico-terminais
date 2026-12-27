# Mosaico: construir desde cero

El [README](README.es.md) muestra cómo instalar el kit listo. Este playbook es para quien quiere **construir su propio Mosaico** con la ayuda de Claude Code o de Codex, desde la carpeta vacía hasta la página en funcionamiento.

## 1. Qué vas a construir

Una página en tu computadora Linux que muestra todas las terminales abiertas, separa las que esperan tu respuesta y te deja escribir en ellas desde el navegador.

```mermaid
flowchart LR
  A[Pestañas de GNOME Terminal] -->|solo lectura| F[fontes.mjs]
  B[Terminales en tmux] --> F
  C[Registros de Claude Code] --> F
  F --> L[logica.mjs: ¿cuál es el estado?]
  L --> S[servidor.mjs]
  S -->|cada 2,5 s| P[Página en el navegador]
  P -->|lo que escribes| S
  S --> B
```

La idea central: **leer todo, escribir solo en tmux**. tmux es el programa que mantiene una terminal viva sin ventana abierta. En la pestaña común, la página solo mira: no hay forma de enviar texto a una pestaña específica sin el riesgo de escribir en la pestaña equivocada.

## 2. Antes de empezar

- Linux con systemd, Node 20 o más nuevo, `tmux`, `git`, `jq` y compilador (en Ubuntu, el paquete `build-essential`).
- Para leer las pestañas de GNOME Terminal: `python3-gi`, `gir1.2-atspi-2.0` y `wmctrl`.
- Claude Code o Codex abierto en la carpeta nueva. Los pedidos de abajo son para él.
- Costo: Mosaico no llama a ninguna IA ni API. Construir con la IA usa el límite de tu suscripción.
- Probado en Ubuntu, el 25/12/2026, en la versión 1.11.6.

## 3. El árbol final

```
mosaico/
├── logica.mjs          decide el estado de cada terminal (sin disco, sin proceso)
├── numeros.mjs         número fijo de cada terminal
├── depois.mjs          preguntas apartadas en Ver depois (Ver después) y el OK de Pronto (Listo)
├── preferencias.mjs    orden, colores y lo que aparece en la tarjeta
├── projeto.mjs         descubre en qué proyecto trabaja la conversación
├── recuperar.mjs       anota lo que está abierto, para después de un reinicio
├── codex.mjs           cuota de Codex, leída de los registros locales
├── sinal.mjs           Codex · sem sinal / no signal
├── fundo.mjs           robots, tareas programadas y servicios
├── leitor_abas.py      lee el texto de las pestañas de GNOME Terminal
├── fontes.mjs          junta pestañas, tmux y registros
├── acesso.mjs          código de acceso e inicio de sesión
├── apps.mjs            abre navegador, apps y el espejo del escritorio
├── programas.mjs       lee los programas instalados y sabe abrir cada uno
├── arquivos.mjs        ver, descargar y subir, solo en la carpeta de proyectos
├── servidor.mjs        página, inicio de sesión y conexión en vivo
├── comando.mjs         corrige el nombre del proyecto desde la terminal
├── mosaico.sh          instala, muestra el código y la dirección
├── publico/            la pantalla
├── deploy/             servicio de systemd y ajustes de tmux
├── extras/             ayudantes para tu lanzador
└── testes/             un archivo por pieza
```

## 4. Pasos

El kit listo sirve de referencia: descárgalo en una carpeta al lado (`gabarito`) y usa sus pruebas para verificar cada pieza que escriba tu IA.

### Paso 1 · Carpeta, referencia y dependencias

🧠 Quién lo hace: tú, en la terminal.

```bash
mkdir mosaico && git clone https://github.com/inematds/mosaico-terminais gabarito
cd mosaico && mkdir testes publico deploy extras
cp ../gabarito/package.json ../gabarito/package-lock.json .
npm ci --no-audit --no-fund
```

Verificación: `node -e "import('node-pty').then(() => console.log('ok'))"` → `ok`

### Paso 2 · Decidir el estado de una terminal

🤖 Quién lo hace: Claude Code o Codex. Copia antes la prueba: `cp ../gabarito/testes/logica.test.mjs testes/`

```
Escribe logica.mjs solo con funciones puras, sin disco y sin proceso. Lee testes/logica.test.mjs, que indica los nombres y el
comportamiento. Reglas: un menú de opciones en pantalla o una línea con "Sua resposta:" (Tu respuesta:) es "esperando";
ocupado es "trabalhando" (trabajando); un comando que sigue después de la respuesta es "fundo" (en segundo plano);
"Pode fechar o terminal" (Puedes cerrar la terminal) sin pregunta es "fechar" (cerrar); si se detuvo sin decir eso es
"parado" (detenido); una terminal sin Claude es "livre" (libre). Una pregunta de un mensaje antiguo, ya respondida, no
cuenta. Ante la duda, no inventes.
```

Verificación: `node --test testes/logica.test.mjs` → `fail 0`

### Paso 3 · Las piezas que guardan

🤖 Quién lo hace: Claude Code o Codex. Copia antes las pruebas: `cp ../gabarito/testes/{numeros,projeto,codex}.test.mjs testes/`

```
Escribe numeros.mjs, projeto.mjs y codex.mjs, uno a la vez, a partir de la prueba de cada uno en testes/. Después escribe
depois.mjs, preferencias.mjs y recuperar.mjs con la misma forma: una función que recibe la carpeta de estado y devuelve las
acciones. Guarda en archivos JSON en la carpeta .state. recuperar.mjs guarda solo el nombre, la carpeta y la cuenta de las
conversaciones abiertas, nunca el contenido. Nada de red.
En depois.mjs, crea también criarOk: una tarjeta "fechar" aparece como "pronto" hasta recibir OK, y el OK termina cuando la conversación vuelve a trabajar.
```

Verificación: `node --test testes/{numeros,projeto,codex}.test.mjs` → `fail 0`. Las pruebas de `depois`, `preferencias` y `recuperar` levantan el servidor y quedan para el paso 5.

### Paso 4 · Leer las fuentes

🤖 Quién lo hace: Claude Code o Codex. Copia antes: `cp ../gabarito/deploy/tmux.conf deploy/ && cp ../gabarito/testes/fundo.test.mjs testes/`

```
Escribe leitor_abas.py, que lee el texto de las pestañas de GNOME Terminal mediante la accesibilidad del sistema y limpia la
caché en cada lectura, y fontes.mjs, que junta las pestañas, las terminales de tmux en un socket propio y los registros de
sesión de Claude Code. La lectura de las pestañas nunca puede bloquear la página: espera como máximo 1,5 segundos y usa la
última lectura. Una terminal nueva nace en un scope propio de systemd, para que no muera con el panel. Escribe fundo.mjs,
solo lectura, para robots, timers y servicios.
```

Verificación: `node --test testes/fundo.test.mjs` → `fail 0`

### Paso 5 · Servidor con la puerta cerrada

🤖 Quién lo hace: Claude Code o Codex. Es el paso que pide más cuidado: quien entra a esta página escribe en tus terminales. La pantalla queda en `publico/`; empieza por la de la referencia y cámbiala después:

```bash
cp ../gabarito/publico/* publico/ && cp ../gabarito/comando.mjs ../gabarito/mosaico.sh . && cp ../gabarito/extras/* extras/ && cp ../gabarito/testes/*.mjs testes/
```

```
Escribe acesso.mjs y servidor.mjs. Escucha solo en 127.0.0.1 y, si existe, en la dirección de Tailscale; nunca en 0.0.0.0.
Exige el código de acceso, bloquea por un minuto después de 8 errores y verifica el Host y el Origin de cada solicitud,
incluso en el WebSocket. Una ruta malformada no puede tumbar el servidor. Cada 2,5 segundos, solo mientras haya una página
abierta, envía la foto del estado de las terminales. En /ws/terminal, conecta el navegador a tmux con node-pty. Usa
testes/servidor.test.mjs como especificación.
```

Verificación: `npm test` → `fail 0`. Las pruebas `apps` y `arquivos` solo pasan después del Paso 7.

### Paso 6 · Mirar con tus propios ojos

🧠 Quién lo hace: tú. Puerto, estado y tmux separados, para no mezclarlo con nada:

```bash
MOSAICO_PORTA=8899 MOSAICO_REDE=local MOSAICO_ABAS=0 MOSAICO_TMUX=mosaico-teste MOSAICO_ESTADO="$HOME/mosaico-teste" node servidor.mjs
```

Verificación: aparece `Mosaico em http://127.0.0.1:8899`. Abre la página, entra con el código que el programa grabó en `~/mosaico-teste`, crea una terminal y escribe `date`. Detén el servidor con `Ctrl+C`: la terminal sigue en la lista de `tmux -L mosaico-teste ls`.

Pide también esto y compruébalo en pantalla:

```
En la cuadrícula: un grupo Chats arriba (sesiones tmux abiertas con el botón Chat); un grupo Pronto (Listo) con botón OK,
que pasa la tarjeta a Pode fechar; un botón Separar, en la tarjeta y en pantalla completa, que abre la terminal en su propia
ventana y muestra Trazer de volta (Traer de vuelta), con BroadcastChannel en el mismo navegador. El orden solo cambia desde
el menú Ordenar; arrastrar solo funciona en "minha ordem" (mi orden).
```

Verificación: haz clic en OK, Separar y Trazer de volta, y mira cómo se mueve la tarjeta.

### Paso 7 · Abrir apps y archivos (opcional)

🤖 Quién lo hace: Claude Code o Codex. Instala antes: `sudo apt install xvfb x11vnc openbox xdotool xauth xclip ffmpeg dbus`, además de Chromium o Google Chrome.

```
Escribe arquivos.mjs, programas.mjs, apps.mjs y deploy/app.sh. Cada app corre en un servicio de systemd solo para ella, con pantalla virtual (Xvfb), y llega a la página por noVNC, mediante un archivo de socket, sin abrir ningún puerto de red. Pon un límite de 5 apps, con el máximo modificable. La pantalla de archivos muestra solo la carpeta de proyectos, sin los ocultos, y no borra ni reemplaza nada. Una página .html del usuario nunca puede ejecutarse en la dirección de Mosaico, porque tendría control sobre las terminales. Al cerrar, termina x11vnc antes que la pantalla. Usa testes/apps.test.mjs y testes/arquivos.test.mjs como especificación.
```

Verificación: `npm test` sin ningún fallo. Después abre una app desde la página, ciérrala y mira si la tarjeta desaparece.

## 5. Dejarlo encendido y darle seguimiento

Copia de la referencia el archivo de servicio de `deploy/`. Después:

- Instalar el servicio: `./mosaico.sh instalar`. No lo hagas encima de un Mosaico que ya esté en uso, porque el nombre del servicio es el mismo.
- Ver si está en funcionamiento: `./mosaico.sh estado`. Registros: `journalctl --user -u mosaico-terminais`.
- Volver solo después de reiniciar: el instalador muestra el comando que falta, si falta.
- Detener: `./mosaico.sh parar`. Las terminales de tmux siguen abiertas.

## 6. Cuando algo salga mal

| Qué pasó | Corrección |
|---|---|
| Una ruta `//` tumbaba el panel, sin inicio de sesión | `try` alrededor del `new URL` y del ajuste de tamaño de la terminal |
| Con la pantalla remota sin responder, la página esperaba 8 segundos | esperar como máximo 1,5 s y usar la última lectura |
| Una terminal nueva nacía sin pantalla gráfica | comparar el nombre del programa, no el comando completo |
| La lectura de las pestañas se bloqueaba | limpiar la caché de la accesibilidad en cada lectura, en vez de desactivarla |
| Después de abrir y cerrar muchas apps, ya no se abría ninguna | terminar `x11vnc` por las buenas: si se le fuerza el cierre, deja memoria compartida ocupada |
| Las apps de GNOME se quedaban sin ventana | darle a cada app su propio D-Bus, solo con lo mínimo |

## 7. Próximos pasos

- Otra IA de terminal: enséñale a `logica.mjs` a reconocer la pregunta de ella y escribe la prueba antes.
- Otro programa de terminal: cambia `leitor_abas.py`. El resto no cambia.
- Ideas aún no implementadas: responder directo desde la tarjeta, dos pantallas lado a lado y aviso en el celular.
