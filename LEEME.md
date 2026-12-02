# Sitio del visor de pinout 3D/AR

Sitio estático (HTML, JS y CSS sin compilación). Requiere HTTPS para usar la cámara y la AR.

## Estructura
- `index.html`: portada con las plataformas.
- `pic18f46k80/index.html`: visor 3D (model-viewer), vista 2D de respaldo, AR sobre la mesa (WebXR en Android, Quick Look en iPhone).
- `pic18f46k80/libro.html`: AR sobre el marcador impreso (MindAR), con pines tocables en Android y iPhone.
- `pic18f46k80/js/pinout.js`: lógica común (ficha, filtros, prácticas, CONFIG3H, vista 2D).
- `pic18f46k80/data/`: copia del JSON validado de E2. `pic18f46k80/modelo/`: GLB y anclajes de E3.
- `pic18f46k80/marcador/`: marcador PNG (60 mm) y su archivo de seguimiento `.mind`.
- `vendor/`: bibliotecas de terceros con sus licencias.

## Parámetros de URL del visor
- `?pin=36` abre la ficha del pin 36.  `?vista=2d` abre la vista 2D.

## Al definir la URL definitiva
1. `python3 herramientas/generar_marcador.py <URL>/pic18f46k80/ pic18f46k80/marcador --chip=PIC18F46K80` (sin `--borrador`).
2. Recompilar el `.mind`: servir esta carpeta en http://localhost:8765 y ejecutar `node herramientas/compile.js pic18f46k80/marcador/marcador_pic18f46k80.png` (Playwright),
   o usar la herramienta web de compilación de MindAR con el PNG nuevo.
3. Publicar la carpeta completa (p. ej., GitHub Pages).

## Prueba local
`python3 -m http.server 8000` en esta carpeta y abrir http://localhost:8000/pic18f46k80/ (la cámara solo funciona en localhost o HTTPS).

## Nota
El visor del PIC18F45K22 se retiró del sitio (las prácticas usan el PIC18F46K80). Si existe la carpeta `pic18f45k22/` de una versión anterior, puede borrarse.

## Plataformas publicadas
- `pic18f46k80/` — chip PIC18F46K80 (PDIP-40).
- `esp32_devkitc_v4/` — placa ESP32-DevKitC V4 de Espressif.
- `stm32f407g_disc1/` — placa STM32F407G-DISC1 (MB997D), cabezales P1 y P2.
- `chipkit_max32/` — placa chipKIT Max32 Rev E (Digilent).
- `nexys4ddr/` — placa Nexys 4 DDR / Nexys A7-100T (Digilent): Pmod y periféricos, con la línea .xdc de cada pata.
- `zedboard/` — placa ZedBoard Rev D (Zynq-7000 XC7Z020): Pmod JA–JE, interruptores, LEDs, botones, OLED y reloj; línea .xdc de las patas de la PL (JE va al PS por MIO y no lleva línea .xdc).

## Marcador de cada plataforma
`python3 herramientas/generar_marcador.py <URL>/<carpeta>/ <carpeta>/marcador --chip=<NOMBRE> --slug=<carpeta> --tipo=<dip40|devkitc_v4|disc1|max32|nexys|zedboard>`
genera el PNG/PDF y un JSON con la posición de la figura (lo usa `libro.html`). Después recompile el `.mind`.

## pinout.js compartido
Cada carpeta lleva una copia idéntica de `js/pinout.js`; al cambiarlo, copie el mismo archivo a todas las plataformas.
Los materiales de las patas se llaman `LEAD_` + número con tantas cifras como el anclaje (`PIN_01` → 2, `PIN_001` → 3).
Las etiquetas de los pines usan `data-side` = left/right/top/bottom según la normal del anclaje; la Max32 usa la vista 2D por anclajes (`ctx.layout2d = 'anchors'`).
Los tipos `nexys` y `zedboard` usan la figura renderizada `herramientas/figuras/<placa>_superior.png` (y su .json con las medidas). La de la ZedBoard es una vista ortográfica del GLB a 8 px/mm (x −81…81 mm, z −71…68 mm).
