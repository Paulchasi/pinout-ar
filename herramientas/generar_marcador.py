#!/usr/bin/env python3
"""
Genera el marcador combinado (QR + figura del chip) para el visor AR (por defecto PIC18F46K80; use --chip=).

El mismo impreso cumple dos funciones:
  1) la camara del telefono lee el QR y abre la pagina del visor;
  2) el modo "AR sobre el libro" (MindAR) sigue la figura completa como imagen objetivo.

Tamano impreso: 60 x 60 mm (1000 x 1000 px a 423 ppp). Marco asimetrico y figura con
textos para dar puntos caracteristicos al seguidor de imagen.

Uso: python3 generar_marcador.py <url_del_visor> <carpeta_salida> [--borrador]
Salidas: marcador_pic18f45k22.png (con ppp para 60 mm) y marcador_pic18f45k22.pdf
Si cambia la URL, hay que regenerar el marcador y volver a compilar el .mind.
"""
import sys, pathlib
import qrcode
from qrcode.constants import ERROR_CORRECT_Q
from PIL import Image, ImageDraw, ImageFont

URL, OUT = sys.argv[1], pathlib.Path(sys.argv[2])
CHIP = next((a.split("=",1)[1] for a in sys.argv if a.startswith("--chip=")), "PIC18F46K80")
SLUG = next((a.split("=",1)[1] for a in sys.argv if a.startswith("--slug=")), CHIP.lower())
TIPO = next((a.split("=",1)[1] for a in sys.argv if a.startswith("--tipo=")), "dip40")   # dip40 | devkitc_v4
import json
DRAFT = "--borrador" in sys.argv
OUT.mkdir(parents=True, exist_ok=True)
S = 1000                       # px; 60 mm
DPI = S / (60 / 25.4)          # 423,3 ppp
img = Image.new("RGB", (S, S), "white")
d = ImageDraw.Draw(img)

def font(size, bold=False):
    for f in (["DejaVuSans-Bold.ttf", "LiberationSans-Bold.ttf"] if bold else ["DejaVuSans.ttf", "LiberationSans-Regular.ttf"]):
        try:
            return ImageFont.truetype(f, size)
        except OSError:
            pass
    return ImageFont.load_default()

# ---- marco asimetrico: grueso, con esquina superior izquierda reforzada y muescas
d.rectangle([0, 0, S - 1, S - 1], outline="black", width=34)
d.rectangle([0, 0, 120, 34 + 22], fill="black")                    # refuerzo arriba-izq.
d.rectangle([0, 0, 34 + 22, 120], fill="black")
for x in (300, 470, 760):                                          # muescas desiguales
    d.rectangle([x, S - 34, x + 46, S - 1], fill="white")
for y in (260, 640):
    d.rectangle([S - 34, y, S - 1, y + 46], fill="white")

# ---- QR (esquina superior izquierda), correccion Q
qr = qrcode.QRCode(error_correction=ERROR_CORRECT_Q, box_size=1, border=4)
qr.add_data(URL); qr.make(fit=True)
q = qr.make_image(fill_color="black", back_color="white").convert("RGB")
QS = 400                                                           # 24 mm
q = q.resize((QS, QS), Image.NEAREST)
img.paste(q, (70, 70))

if TIPO == 'dip40':
    # ---- figura del chip (vista superior), a la derecha del QR y abajo
    cx0, cy0, cw, ch = 560, 90, 230, 820                               # cuerpo
    d.rounded_rectangle([cx0, cy0, cx0 + cw, cy0 + ch], radius=10, fill=(30, 30, 32))
    d.pieslice([cx0 + cw / 2 - 34, cy0 - 34, cx0 + cw / 2 + 34, cy0 + 34], 0, 180, fill="white")
    d.ellipse([cx0 + 22, cy0 + 50, cx0 + 52, cy0 + 80], fill=(70, 70, 74))
    pitch = (ch - 40) / 20
    fsm = font(17, True)
    for i in range(20):
        y = cy0 + 20 + pitch * (i + 0.5)
        d.rectangle([cx0 - 44, y - 9, cx0, y + 9], fill=(150, 154, 158))            # pines 1-20
        d.rectangle([cx0 + cw, y - 9, cx0 + cw + 44, y + 9], fill=(150, 154, 158))  # pines 40-21
        if i in (0, 4, 9, 14, 19):
            d.text((cx0 - 52, y), str(i + 1), font=fsm, fill="black", anchor="rm")
            d.text((cx0 + cw + 52, y), str(40 - i), font=fsm, fill="black", anchor="lm")
    ftxt = font(30, True)
    txt = Image.new("RGBA", (ch - 200, 60), (0, 0, 0, 0))
    ImageDraw.Draw(txt).text((0, 10), f"{CHIP}  ·  PDIP-40", font=ftxt, fill=(235, 235, 235))
    txt = txt.rotate(90, expand=True)
    img.paste(txt, (int(cx0 + cw / 2 - 30), int(cy0 + 110)), txt)

    FIG = {'center_uv': [((cx0 + cw / 2) / S) - 0.5, 0.5 - ((cy0 + ch / 2) / S)], 'units_per_m': (ch / S) / 0.05175}

else:
    # ---- figura de la placa ESP32-DevKitC V4 (vista superior, antena arriba), a escala de su plano
    LEN_MM, W_MM, ANT_OVER, ANT_W, ROW, P0, PITCH = 48.26, 27.94, 6.04, 18.0, 25.40, 1.295, 2.54
    k = 820 / (LEN_MM + ANT_OVER)                       # px por mm
    bx0, by0 = 520, 90 + ANT_OVER * k                   # esquina superior izquierda de la placa
    bw, bh = W_MM * k, LEN_MM * k
    d.rounded_rectangle([bx0 + (bw - ANT_W * k) / 2, 90, bx0 + (bw + ANT_W * k) / 2, by0 + 25.5 * k - ANT_OVER * k], radius=6, fill=(40, 40, 90))
    d.rounded_rectangle([bx0, by0, bx0 + bw, by0 + bh], radius=12, fill=(25, 25, 30))
    d.rounded_rectangle([bx0 + (bw - ANT_W * k) / 2, 90, bx0 + (bw + ANT_W * k) / 2, by0 + 25.5 * k - ANT_OVER * k], radius=6, outline=(120, 120, 200), width=3)
    d.rectangle([bx0 + bw / 2 - 7.9 * k, by0 + (25.5 - ANT_OVER - 17.6 - 0.9) * k, bx0 + bw / 2 + 7.9 * k, by0 + (25.5 - ANT_OVER - 0.9) * k], fill=(185, 187, 190))
    silk = {"J2": ["3V3","EN","VP","VN","34","35","32","33","25","26","27","14","12","GND","13","D2","D3","CMD","5V"],
            "J3": ["GND","23","22","TX","RX","21","GND","19","18","5","17","16","4","0","2","15","D1","D0","CLK"]}
    fs = font(15, True)
    for side, xc in (("J2", bx0 + (W_MM - ROW) / 2 * k), ("J3", bx0 + (W_MM + ROW) / 2 * k)):
        for i, lab in enumerate(silk[side]):
            yc = by0 + (P0 + i * PITCH) * k
            d.ellipse([xc - 0.95 * k, yc - 0.95 * k, xc + 0.95 * k, yc + 0.95 * k], fill=(212, 175, 55))
            d.ellipse([xc - 0.45 * k, yc - 0.45 * k, xc + 0.45 * k, yc + 0.45 * k], fill=(25, 25, 30))
            tx = xc + 1.4 * k if side == "J2" else xc - 1.4 * k
            d.text((tx, yc), lab, font=fs, fill=(235, 235, 235), anchor="lm" if side == "J2" else "rm")
    d.rectangle([bx0 + bw / 2 - 3.75 * k, by0 + bh - 5.5 * k, bx0 + bw / 2 + 3.75 * k, by0 + bh + 0.2 * k], fill=(200, 200, 205))
    for xb in (bx0 + bw / 2 - 7 * k, bx0 + bw / 2 + 7 * k):
        d.rectangle([xb - 1.75 * k, by0 + bh - 7.5 * k, xb + 1.75 * k, by0 + bh - 1.5 * k], fill=(210, 210, 210))
    d.text((bx0 + bw / 2, by0 + 34 * k), CHIP, font=font(22, True), fill=(235, 235, 235), anchor="mm")
    # geometría para el modo AR: centro del modelo (origen) y escala en unidades del marcador (ancho = 1)
    FIG = {"center_uv": [((bx0 + bw / 2) / S) - 0.5, 0.5 - ((by0 + bh / 2) / S)], "units_per_m": (k * 1000) / S}

# ---- textos de guia (zona inferior izquierda)
d.text((70, 500), "Pinout 3D / AR", font=font(40, True), fill="black")
d.text((70, 556), "1. Escanee el QR.", font=font(26), fill="black")
d.text((70, 596), "2. Toque «AR sobre el libro»", font=font(26), fill="black")
d.text((70, 632), "    y apunte aquí.", font=font(26), fill="black")
d.text((70, 690), "Arquitectura de hardware", font=font(24), fill=(60, 60, 60))
d.text((70, 722), "programable · UPS", font=font(24), fill=(60, 60, 60))
# patron de referencia (bloques irregulares) para mas puntos caracteristicos
import random
random.seed(45)
for k in range(36):
    x = 70 + (k % 9) * 44 + random.randint(0, 8)
    y = 790 + (k // 9) * 36 + random.randint(0, 6)
    if random.random() < 0.55:
        d.rectangle([x, y, x + random.randint(14, 34), y + random.randint(10, 26)], fill="black")
if DRAFT:
    d.text((70, 925), "BORRADOR · URL de prueba", font=font(20, True), fill=(200, 40, 40))

png = OUT / f"marcador_{SLUG}.png"
img.save(png, dpi=(DPI, DPI))
img.save(OUT / f"marcador_{SLUG}.pdf", resolution=DPI)
json.dump(FIG, open(OUT / f"marcador_{SLUG}.json", "w"), indent=2)
print(f"Marcador: {png} ({S} px = 60 mm a {DPI:.0f} ppp); QR versión {qr.version}, URL: {URL}")
