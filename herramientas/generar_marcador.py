#!/usr/bin/env python3
"""
Genera el marcador combinado (QR + figura del chip) para el visor AR (por defecto PIC18F46K80; use --chip=).

El mismo impreso cumple dos funciones:
  1) la camara del telefono lee el QR y abre la pagina del visor;
  2) el modo "AR sobre el libro" (MindAR) sigue la figura completa como imagen objetivo.

Tamano impreso: 60 x 60 mm (1000 x 1000 px a 423 ppp). Marco asimetrico y figura con
textos para dar puntos caracteristicos al seguidor de imagen.

Uso: python3 generar_marcador.py <url_del_visor> <carpeta_salida> [--borrador]
Salidas: marcador_<slug>.png (con ppp para 60 mm), marcador_<slug>.pdf y marcador_<slug>.json (geometría de la figura)
Si cambia la URL, hay que regenerar el marcador y volver a compilar el .mind.
"""
import sys, pathlib
import qrcode
from qrcode.constants import ERROR_CORRECT_Q
from PIL import Image, ImageDraw, ImageFont

URL, OUT = sys.argv[1], pathlib.Path(sys.argv[2])
CHIP = next((a.split("=",1)[1] for a in sys.argv if a.startswith("--chip=")), "PIC18F46K80")
SLUG = next((a.split("=",1)[1] for a in sys.argv if a.startswith("--slug=")), CHIP.lower())
TIPO = next((a.split("=",1)[1] for a in sys.argv if a.startswith("--tipo=")), "dip40")   # dip40 | devkitc_v4 | disc1 | max32 | nexys | zedboard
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

elif TIPO == 'disc1':
    # ---- figura de la placa STM32F407G-DISC1 (vista superior, USB del ST-LINK arriba), a escala de la Fig. 5 del UM1472
    W_MM, L_MM, XO, Z_ROW1, P = 66.0, 97.0, 26.67, 3.34 + 30.48, 2.54
    k = 430 / W_MM                                      # px por mm
    bx0, by0 = 530, 70
    bw, bh = W_MM * k, L_MM * k
    X = lambda xmm: bx0 + (xmm + W_MM / 2) * k          # x del modelo (centro = 0) a px
    Y = lambda zmm: by0 + zmm * k                       # distancia desde el borde superior a px
    d.rounded_rectangle([bx0, by0, bx0 + bw, by0 + bh], radius=10, fill=(238, 238, 232), outline=(40, 40, 40), width=4)
    for sx in (-XO, XO):                                # agujeros de montaje
        d.ellipse([X(sx) - 1.6 * k, Y(3.34) - 1.6 * k, X(sx) + 1.6 * k, Y(3.34) + 1.6 * k], fill="white", outline=(40, 40, 40), width=3)
    cols = {"P1": (-XO, -XO + P), "P2": (XO - P, XO)}
    for con, (xa, xb) in cols.items():
        d.rectangle([X(xa) - 1.27 * k, Y(Z_ROW1) - 1.27 * k, X(xb) + 1.27 * k, Y(Z_ROW1 + 24 * P) + 1.27 * k], fill=(25, 25, 25))
        for r in range(25):
            for xc in (xa, xb):
                rr = 0.85 * k
                d.ellipse([X(xc) - rr, Y(Z_ROW1 + r * P) - rr, X(xc) + rr, Y(Z_ROW1 + r * P) + rr], fill=(212, 175, 55))
        d.text((X((xa + xb) / 2), Y(Z_ROW1) - 2.6 * k), con, font=font(22, True), fill="black", anchor="mb")
    d.rectangle([X(xa) - 0.9 * k, Y(Z_ROW1) - 0.9 * k, X(xa) + 0.9 * k, Y(Z_ROW1) + 0.9 * k], outline="black", width=3)
    d.rectangle([X(-XO) - 0.9 * k, Y(Z_ROW1) - 0.9 * k, X(-XO) + 0.9 * k, Y(Z_ROW1) + 0.9 * k], outline="black", width=3)
    # componentes (posiciones medidas sobre la Fig. 5; solo referencia visual y puntos para el seguimiento)
    F = lambda px, py: ((px - 767.5) / (661 / 66.0), (py - 480) / (661 / 66.0))
    def comp(px, py, wmm, hmm, fill, dz=0.0):
        x, z = F(px, py); z += dz
        d.rectangle([X(x) - wmm / 2 * k, Y(z) - hmm / 2 * k, X(x) + wmm / 2 * k, Y(z) + hmm / 2 * k], fill=fill)
    comp(765, 960, 14, 14, (35, 35, 38)); comp(750, 678, 7, 7, (35, 35, 38))
    comp(770, 510, 7.7, 9.2, (170, 170, 176), -1.5); comp(805, 1432, 7.5, 5.5, (170, 170, 176), 1.0)
    comp(632, 1375, 6, 14.5, (30, 30, 32), 1.0); comp(743, 812, 10.5, 4.5, (160, 162, 166))
    comp(707, 1248, 6, 6, (35, 35, 38)); comp(500, 657, 2.5, 15.2, (25, 25, 25)); comp(910, 685, 2.5, 10.2, (25, 25, 25))
    for px, py, cap in ((645, 1133, (30, 60, 160)), (888, 1133, (20, 20, 20))):
        comp(px, py, 6, 6, (200, 200, 200)); comp(px, py, 3.5, 3.5, cap)
    for px, py, c in ((772, 1118, (255, 140, 0)), (731, 1140, (0, 170, 60)), (812, 1140, (220, 20, 30)), (772, 1182, (20, 80, 230))):
        comp(px, py, 1.6 * 1.6, 0.8 * 1.6, c)
    x, z = F(765, 960)
    d.text((X(x), Y(z)), "STM32F407", font=font(13, True), fill=(220, 220, 220), anchor="mm")
    d.text((bx0 + bw / 2, by0 + bh + 26), CHIP, font=font(26, True), fill="black", anchor="mt")
    d.text((bx0 + bw / 2, by0 + bh + 62), "P1 izq. · P2 der. · MB997D", font=font(20), fill=(60, 60, 60), anchor="mt")
    FIG = {"center_uv": [((bx0 + bw / 2) / S) - 0.5, 0.5 - ((by0 + bh / 2) / S)], "units_per_m": (k * 1000) / S}

elif TIPO == 'max32':
    # ---- figura de la chipKIT Max32 (vista superior, J3/J14/J4 arriba, USB a la izquierda) a escala de sus gerbers; ocupa el ancho inferior
    X0, X1, Y0, Y1, IN = 0.6239, 4.6239, 0.5936, 2.6936, 25.4
    k = 860 / ((X1 - X0) * IN)                           # px por mm
    bx0, by0 = 70, 500
    bw, bh = (X1 - X0) * IN * k, (Y1 - Y0) * IN * k
    X = lambda gx: bx0 + (gx - X0) * IN * k; Y = lambda gy: by0 + (Y1 - gy) * IN * k
    d.rounded_rectangle([bx0, by0, bx0 + bw, by0 + bh], radius=10, fill=(178, 24, 36), outline=(40, 40, 40), width=3)
    for gx, gy in ((1.2239, 0.6936), (1.2239, 2.5936), (4.1739, 2.5936), (4.4239, 0.6936)):
        r = 0.063 * IN * k; d.ellipse([X(gx) - r, Y(gy) - r, X(gx) + r, Y(gy) + r], fill="white")
    P = 0.1
    def header(cols, rows):   # lista de (gx, gy) de posiciones
        xs = [c for c in cols]; ys = [r for r in rows]
        d.rectangle([X(min(xs)) - 1.27 * k, Y(max(ys)) - 1.27 * k, X(max(xs)) + 1.27 * k, Y(min(ys)) + 1.27 * k], fill=(22, 22, 24))
        for gx in xs:
            for gy in ys:
                rr = 0.55 * k; d.rectangle([X(gx) - rr, Y(gy) - rr, X(gx) + rr, Y(gy) + rr], fill=(212, 175, 55))
    header([1.3639, 1.4639], [2.5936])                                   # J18
    header([1.5639 + i * P for i in range(8)], [2.5936, 2.4936])         # J3
    header([2.4239 + i * P for i in range(8)], [2.5936, 2.4936])         # J14
    header([3.3239 + i * P for i in range(8)], [2.5936])                 # J4
    header([1.7239 + i * P for i in range(8)], [0.6936])                 # J10
    header([2.6239 + i * P for i in range(8)], [0.6936])                 # J5
    header([3.5239 + i * P for i in range(8)], [0.6936])                 # J7
    header([4.3239, 4.4239], [0.8936 + i * P for i in range(18)])        # J6 + J9 + J8 + J15
    def comp(gx, gy, wmm, hmm, fill):
        d.rectangle([X(gx) - wmm / 2 * k, Y(gy) - hmm / 2 * k, X(gx) + wmm / 2 * k, Y(gy) + hmm / 2 * k], fill=fill)
    comp(2.427, 1.696, 14, 14, (190, 190, 195)); comp(2.427, 1.696, 12, 12, (30, 30, 33))
    comp(0.70, 2.107, 9.2, 7.7, (200, 200, 205)); comp(0.845, 0.849, 14.4, 9.0, (25, 25, 25))
    comp(0.864, 2.511, 6, 6, (210, 210, 210)); comp(0.864, 2.511, 3.5, 3.5, (25, 25, 25))
    comp(1.505, 1.448, 11.4, 4.8, (190, 192, 196)); comp(1.502, 1.186, 6.5, 3.5, (35, 35, 38)); comp(1.249, 1.972, 5, 5, (35, 35, 38))
    comp(3.177, 1.697, 5.08, 7.62, (22, 22, 24)); comp(3.577, 1.697, 5.08, 7.62, (22, 22, 24)); comp(3.577, 1.647, 5.08, 5.08, (30, 80, 200))
    comp(1.504, 0.694, 7.62, 2.54, (22, 22, 24)); comp(1.554, 0.694, 5.08, 2.54, (30, 80, 200))
    d.text((X(2.427), Y(1.696)), "PIC32", font=font(18, True), fill=(220, 220, 220), anchor="mm")
    d.text((X(2.0), Y(1.10)), "chipKIT Max32", font=font(26, True), fill="white", anchor="mm")
    d.text((X(3.3), Y(1.25)), "J3 · J14 · J4 arriba", font=font(16), fill=(255, 230, 230), anchor="mm")
    FIG = {"center_uv": [((bx0 + bw / 2) / S) - 0.5, 0.5 - ((by0 + bh / 2) / S)], "units_per_m": (k * 1000) / S}

elif TIPO in ('nexys', 'zedboard'):
    # ---- figura de la placa: vista superior renderizada desde el modelo (herramientas/figuras/<placa>_superior.*)
    FIGN, NOMBRE = {'nexys': ('nexys4ddr', 'Nexys 4 DDR / Nexys A7-100T'), 'zedboard': ('zedboard', 'ZedBoard (Zynq-7000)')}[TIPO]
    fdir = pathlib.Path(__file__).resolve().parent / "figuras"
    meta = json.load(open(fdir / f"{FIGN}_superior.json")); fig = Image.open(fdir / f"{FIGN}_superior.png").convert("RGB")
    (mx0, mx1), (mz0, mz1) = meta["x_mm"], meta["z_mm"]
    H_PX = 440; k = H_PX / (mz1 - mz0); W_PX = round((mx1 - mx0) * k)
    fig = fig.resize((W_PX, H_PX), Image.LANCZOS)
    fx0, fy0 = 930 - W_PX, 500
    img.paste(fig, (fx0, fy0)); d.rectangle([fx0, fy0, fx0 + W_PX, fy0 + H_PX], outline=(40, 40, 40), width=3)
    d.text((70, 880), NOMBRE, font=font(22, True), fill="black")
    cxp, czp = fx0 + (0 - mx0) * k, fy0 + (0 - mz0) * k          # origen del modelo (centro de la placa)
    FIG = {"center_uv": [cxp / S - 0.5, 0.5 - czp / S], "units_per_m": (k * 1000) / S}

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

# ---- textos de guia (zona inferior izquierda; en la Max32, a la derecha del QR)
TX, TY = (520, 90) if TIPO in ('max32', 'nexys', 'zedboard') else (70, 500)
d.text((TX, TY), "Pinout 3D / AR", font=font(40, True), fill="black")
d.text((TX, TY + 56), "1. Escanee el QR.", font=font(26), fill="black")
d.text((TX, TY + 96), "2. Toque «AR sobre el libro»", font=font(26), fill="black")
d.text((TX, TY + 132), "    y apunte aquí.", font=font(26), fill="black")
d.text((TX, TY + 190), "Arquitectura de hardware", font=font(24), fill=(60, 60, 60))
d.text((TX, TY + 222), "programable · UPS", font=font(24), fill=(60, 60, 60))
# patron de referencia (bloques irregulares) para mas puntos caracteristicos
import random
random.seed(45)
for k in range(0 if TIPO == 'max32' else 36):
    x = 70 + (k % 9) * 44 + random.randint(0, 8)
    y = (790 if TIPO not in ('nexys', 'zedboard') else 520 + (k // 9) * 50 - (k // 9) * 36) + (k // 9) * 36 + random.randint(0, 6)
    if TIPO in ('nexys', 'zedboard') and x > 400: continue
    if random.random() < 0.55:
        d.rectangle([x, y, x + random.randint(14, 34), y + random.randint(10, 26)], fill="black")
if DRAFT:
    d.text((70, 925), "BORRADOR · URL de prueba", font=font(20, True), fill=(200, 40, 40))

png = OUT / f"marcador_{SLUG}.png"
img.save(png, dpi=(DPI, DPI))
img.save(OUT / f"marcador_{SLUG}.pdf", resolution=DPI)
json.dump(FIG, open(OUT / f"marcador_{SLUG}.json", "w"), indent=2)
print(f"Marcador: {png} ({S} px = 60 mm a {DPI:.0f} ppp); QR versión {qr.version}, URL: {URL}")
