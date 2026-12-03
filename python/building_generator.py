"""Genera la maqueta procedural del Pabellón R (FC-UNI) - Pisos 1, 2 y 3. (v10)

Cambios en esta versión:
1. Se completa el suelo trasero del tercer piso en la torre derecha
   (`x = 8.5..13.5`, `z = 11.50..13.50`) eliminando el hueco sobrante junto
   al desembarque.
2. Se mantienen las barandas perimetrales de pasillos y huecos en P1, P2 y P3,
   sin barandas internas dentro de los tramos de escalera.
3. Cierres de ladrillo completos en ambas cajas de escaleras y peldaños bajos
   (`MAX_RISER = 0.14` m).
"""
import json
import math
from pathlib import Path
from geometry import cube, cylinder
from transformations import model
from lsystem import branches

ROOT = Path(__file__).resolve().parents[1]

# --------------------------------------------------------------------------- constantes
EPS = 1e-3
MAX_RISER = 0.14           # peldaños bajos y cómodos (<= 14 cm)
T_BAR, H_BAR = 0.45, 1.05  # grosor y altura de barandas de concreto en pasillos
GROUND_Y = -0.60           # cota de terreno natural (inicio de la rampa)

CORE_W = 5.0               # ancho interior de las cajas de escalera
LANE, FLIGHT_W = 1.26, 2.22  # eje y ancho de cada tramo de la U
ENTRY, RUN = 2.0, 4.4      # descanso de entrada y longitud de cada tramo
CORE_Z0, CORE_Z1 = 3.5, 13.50  # caja de 10.0 m (descanso de giro de 3.6 m x 5.0 m)


def _minus(r, c):
    """Rectángulo r menos rectángulo c -> lista de rectángulos (x0, x1, z0, z1)."""
    x0, x1, z0, z1 = r
    cx0, cx1, cz0, cz1 = c
    if cx0 >= x1 - EPS or cx1 <= x0 + EPS or cz0 >= z1 - EPS or cz1 <= z0 + EPS:
        return [r]
    out = []
    if cz0 > z0 + EPS:
        out.append((x0, x1, z0, cz0))
    if cz1 < z1 - EPS:
        out.append((x0, x1, cz1, z1))
    mz0, mz1 = max(z0, cz0), min(z1, cz1)
    if cx0 > x0 + EPS:
        out.append((x0, cx0, mz0, mz1))
    if cx1 < x1 - EPS:
        out.append((cx1, x1, mz0, mz1))
    return out


def _n_risers(span):
    """Número PAR de contrahuellas para que cada contrahuella sea <= MAX_RISER."""
    n = math.ceil(span / MAX_RISER - 1e-9)
    return max(2, n + (n % 2))


def generate(cfg):
    objects = []
    labels = []
    slab_regs = {}

    H = max(float(cfg.get("floorHeight", 4.2)), 4.20)
    y2, y3, y_sub = H, 2 * H, -H / 2.0

    # ======================================================================= primitivas
    def box(x, y, z, w, h, d, mat, solid=False, walk=False):
        objects.append(
            dict(
                position=[x, y, z],
                size=[w, h, d],
                material=mat,
                solid=solid,
                walk=walk,
                matrix=model([x, y, z], [w, h, d]).T.flatten().tolist(),
            )
        )

    def slab_rect(x0, x1, z0, z1, y, mat="floor"):
        """Losa de 0.24 m con cara superior en `y`. Se recorta contra las existentes."""
        x0, x1 = sorted((x0, x1))
        z0, z1 = sorted((z0, z1))
        reg = slab_regs.setdefault(round(y, 3), [])
        pieces = [(x0, x1, z0, z1)]
        for c in reg:
            pieces = [q for p in pieces for q in _minus(p, c)]
        reg.append((x0, x1, z0, z1))
        for a0, a1, b0, b1 in pieces:
            if a1 - a0 > EPS and b1 - b0 > EPS:
                box((a0 + a1) / 2, y - 0.12, (b0 + b1) / 2, a1 - a0, 0.24, b1 - b0,
                    mat, solid=True, walk=True)

    def wall(x, y, z, w, h, d, mat="brick"):
        box(x, y + h / 2, z, w, h, d, mat, solid=True)

    def wallx(x0, x1, y, z, h, d, mat="brick"):
        """Muro a lo largo de X entre x0 y x1 (centrado en z)."""
        wall((x0 + x1) / 2, y, z, x1 - x0, h, d, mat)

    def label(text, x, y, z):
        labels.append(dict(text=text, position=[x, y, z]))

    def rail_x(x_edge, z0, z1, y, inward):
        """Baranda de pasillo a lo largo de Z, al ras del borde x_edge."""
        wall(x_edge + inward * T_BAR / 2, y, (z0 + z1) / 2, T_BAR, H_BAR, z1 - z0, "concrete")

    def rail_z(z_edge, x0, x1, y, inward):
        """Baranda de pasillo a lo largo de X, al ras del borde z_edge."""
        wall((x0 + x1) / 2, y, z_edge + inward * T_BAR / 2, x1 - x0, H_BAR, T_BAR, "concrete")

    def pilotis(x, z, y_top):
        """Columna de 0.40 m desde el terreno hasta la cara inferior de la losa en y_top."""
        h = y_top - 0.24 - GROUND_Y
        box(x, GROUND_Y + h / 2, z, 0.40, h, 0.40, "concrete", solid=True)

    def grille(x, y, z, w, h, d, bars=7):
        """Reja metálica negra con barrotes verticales y travesaños."""
        box(x, y + h - 0.04, z, w, 0.08, d, "metal", solid=True)
        box(x, y + 0.04, z, w, 0.08, d, "metal", solid=True)
        if w >= d:
            for b in range(bars):
                bx = x - w / 2 + (b + 0.5) * (w / bars)
                box(bx, y + h / 2, z, 0.05, h, d, "metal", solid=True)
        else:
            for b in range(bars):
                bz = z - d / 2 + (b + 0.5) * (d / bars)
                box(x, y + h / 2, bz, w, h, 0.05, "metal", solid=True)

    def chair(sx, y, z_seat):
        box(sx, y + 0.45, z_seat, 0.75, 0.12, 0.55, "red", solid=True)
        box(sx, y + 0.78, z_seat - 0.25, 0.75, 0.55, 0.10, "red", solid=True)
        for dx in (-0.30, 0.30):
            box(sx + dx, y + 0.22, z_seat, 0.08, 0.44, 0.45, "metal", solid=True)

    # ======================================================================= escaleras (SIN BARANDAS NI PASAMANOS)
    def stair_flight(xc, z0, dir_z, y_start, y_end, n_steps):
        """Tramo inclinado limpio sin pasamanos, con peldaños bajos y zanco continuo."""
        d = RUN / n_steps
        rise = (y_end - y_start) / n_steps
        slab_t = 0.20

        for i in range(n_steps):
            z = z0 + dir_z * (i + 0.5) * d
            top = y_start + (i + 1) * rise
            bot = y_start + i * rise - slab_t
            box(xc, (bot + (top - 0.06)) / 2, z, FLIGHT_W, (top - 0.06) - bot, d + 0.03,
                "concrete", solid=True)
            box(xc, top - 0.03, z, FLIGHT_W, 0.06, d + 0.06, "stairs", solid=True, walk=True)

    def u_stairs_z(xc, y_base, z_edge, H_span, dir_z=1, total=CORE_Z1 - CORE_Z0):
        """Escalera en U simétrica sin barandas ni pasamanos internos."""
        N = _n_risers(H_span)
        half = N // 2
        y_mid = y_base + H_span / 2.0
        x0, x1 = xc - CORE_W / 2, xc + CORE_W / 2

        slab_rect(x0, x1, z_edge, z_edge + dir_z * ENTRY, y_base, "concrete")
        z_turn0 = z_edge + dir_z * (ENTRY + RUN)
        z_turn1 = z_edge + dir_z * total
        slab_rect(x0, x1, z_turn0, z_turn1, y_mid, "concrete")

        stair_flight(xc - LANE, z_edge + dir_z * ENTRY, dir_z, y_base, y_mid, half)
        stair_flight(xc + LANE, z_edge + dir_z * (ENTRY + RUN), -dir_z, y_mid, y_base + H_span, half)

        wall(xc, y_base, z_edge + dir_z * (ENTRY + RUN / 2), 0.24, H_span, RUN, "concrete")
        return y_mid

    def straight_down_z(x, w, z_start, dir_z, y_top, y_bot, d):
        """Tramo recto con peldaños bajos que baja de y_top a y_bot."""
        n = _n_risers(y_top - y_bot)
        rise = (y_top - y_bot) / n
        for i in range(n - 1):
            z = z_start + dir_z * (i + 0.5) * d
            top = y_top - (i + 1) * rise
            bot = max(y_bot, top - 0.28)
            box(x, (bot + (top - 0.06)) / 2, z, w, (top - 0.06) - bot, d + 0.03,
                "concrete", solid=True)
            box(x, top - 0.03, z, w, 0.06, d + 0.06, "stairs", solid=True, walk=True)
        return z_start + dir_z * (n - 1) * d

    def core(xc, y0, y1, rear=True):
        """Muros envolventes de la caja de escalera."""
        h = y1 - y0
        zc, L = (CORE_Z0 + CORE_Z1) / 2, CORE_Z1 - CORE_Z0
        wall(xc - CORE_W / 2, y0, zc, 0.24, h, L, "brick")
        wall(xc + CORE_W / 2, y0, zc, 0.24, h, L, "brick")
        if rear:
            wall(xc, y0, CORE_Z1, CORE_W + 0.24, h, 0.24, "brick")

    # =========================================================================
    # 1. EXTERIOR: RAMPA, PÓRTICO, EDIFICIO BLANCO, JARDÍN
    # =========================================================================
    slab_rect(-13.5, -11.0, -1.0, 3.5, 0, "concrete")

    RAMP_LEN, N_RAMP = 6.0, 12
    RAMP_X0 = -13.5 - RAMP_LEN
    sl = RAMP_LEN / N_RAMP
    ramp_top = lambda i: GROUND_Y + (i + 1) * (-GROUND_Y / N_RAMP)
    for i in range(N_RAMP):
        rx, top = RAMP_X0 + (i + 0.5) * sl, ramp_top(i)
        pad = 0.0 if i == N_RAMP - 1 else 0.03
        box(rx, top - 0.12, 1.25, sl + pad, 0.24, 3.8, "concrete", solid=True, walk=True)
        for zr in (-0.55, 3.05):
            box(rx, top + 0.90, zr, sl + 0.03, 0.06, 0.06, "metal", solid=True)
            if i % 3 == 0:
                box(rx, top + 0.45, zr, 0.07, 0.90, 0.07, "metal", solid=True)
    for zr in (-0.55, 3.05):
        box(-12.25, 0.90, zr, 2.4, 0.06, 0.06, "metal", solid=True)
        for bx in (-13.4, -11.1):
            box(bx, 0.45, zr, 0.08, 0.90, 0.08, "metal", solid=True)

    # Edificio blanco (izquierda del ingreso)
    slab_rect(-16.5, -11.0, -8.5, -1.1, 0, "concrete")
    slab_rect(-16.5, -11.0, -8.5, -1.1, H, "concrete")
    wall(-16.5, -0.5, -4.8, 0.25, 1.5, 7.4, "concrete")
    box(-16.5, 1.85, -4.8, 0.15, 1.7, 7.0, "glass", solid=True)
    wall(-16.5, 2.7, -4.8, 0.25, H - 2.7, 7.4, "concrete")
    wall(-13.75, -0.5, -1.1, 5.5, H + 0.5, 0.25, "concrete")
    wall(-13.75, 0, -8.5, 5.5, H, 0.25, "concrete")

    # Columnas del ingreso
    wall(-11.0, 0, -0.85, 0.45, H, 0.45, "concrete")
    wall(-11.0, 0, 3.35, 0.45, H, 0.45, "concrete")

    # Jardín y muro bajo
    box(-14.5, GROUND_Y / 2, 6.6, 7.0, -GROUND_Y, 6.0, "grass")
    wall(-11.0, 0, 6.6, 0.28, 2.4, 6.0, "concrete")
    label("FACULTAD DE CIENCIAS", -11.2, 1.6, 6.0)

    # =========================================================================
    # 2. PISO 1
    # =========================================================================
    slab_rect(-11.4, 15.0, -1.0, 3.5, 0, "floor")
    rail_x(15.0, -1.0, 3.5, 0, -1)

    wallx(-11.0, 8.28, 0, -1.0, H, 0.22)
    wallx(13.72, 15.0, 0, -1.0, H, 0.22)
    box(-9.0, H - 0.15, -0.95, 4.0, 0.30, 0.26, "concrete", solid=True)

    for idx, mat_bin in enumerate(["concrete", "red", "metal"]):
        box(-10.3 + idx * 0.42, 0.42, -0.65, 0.35, 0.84, 0.40, mat_bin, solid=True)

    DOOR_W, DOOR_H = 1.3, 2.3
    doors_x = [-1.6, 5.0]
    cur = -4.9
    for dx in doors_x:
        wallx(cur, dx - DOOR_W / 2, 0, 3.5, H, 0.22)
        wallx(dx - DOOR_W / 2, dx + DOOR_W / 2, DOOR_H, 3.5, H - DOOR_H, 0.22)
        for s in (-1, 1):
            box(dx + s * (DOOR_W / 2 + 0.025), DOOR_H / 2, 3.5, 0.05, DOOR_H, 0.26,
                "concrete", solid=True)
        cur = dx + DOOR_W / 2
    wallx(cur, 8.4, 0, 3.5, H, 0.22)
    for x in (-4.9, 1.75, 8.4, 15.0):
        wall(x, 0, 3.5, 0.34, H, 0.36, "concrete")

    slab_rect(-5.0, 8.5, 3.5, CORE_Z1, 0, "concrete")
    wallx(-5.0, 8.5, 0, CORE_Z1, 1.1, 0.22, "concrete")

    for sx in (-7.5, -5.8, -4.1):
        chair(sx, 0, -0.45)

    locker_x0 = 4.5
    box(locker_x0 + 1.05, 1.05, -0.58, 2.35, 2.10, 0.58, "metal", solid=True)
    for row in range(3):
        for col in range(3):
            box(locker_x0 + col * 0.75 + 0.3, 0.38 + row * 0.66, -0.27, 0.68, 0.60, 0.05,
                "concrete", solid=True)
    label("CASILLEROS", locker_x0 + 1.05, 2.30, -0.40)

    # A) Escalera izquierda: subida en U limpia al Piso 2
    u_stairs_z(-7.5, 0, CORE_Z0, H, dir_z=1)
    core(-7.5, 0, y2)
    label("ESCALERA PISO 2", -7.5, 2.5, 3.7)

    # B) Bajada recta al laboratorio (x = 8.5..13.5)
    slab_rect(8.5, 13.5, -3.0, -1.0, 0, "concrete")
    z_lab = straight_down_z(11.0, 5.0, -3.0, -1, 0, y_sub, 0.28)
    slab_rect(8.5, 13.5, -12.0, z_lab, y_sub, "concrete")
    h_lab = -y_sub + 0.6
    wall(8.39, y_sub, -6.5, 0.22, h_lab, 11.0, "brick")
    wall(13.61, y_sub, -6.5, 0.22, h_lab, 11.0, "brick")
    wallx(8.28, 13.72, y_sub, -12.0, h_lab, 0.22, "brick")
    label("BAJADA LABORATORIO", 11.0, 1.8, -1.2)

    # C) Escalera derecha (fondo): entra por frente (z = 3.5), sube en U y llega a Piso 2 en +X
    u_stairs_z(11.0, 0, CORE_Z0, H, dir_z=1)
    core(11.0, 0, y2)
    label("ESCALERA PISO 2", 11.0, 2.5, 3.7)

    # =========================================================================
    # 3. SEGUNDO PISO (y = H) - CON BARANDAS EN TODOS LOS PASILLOS
    # =========================================================================
    Z_OUT_P2 = CORE_Z1 + 4.25

    slab_rect(-14.7, 18.2, -1.0, 3.5, y2)
    # Torre izquierda
    slab_rect(-10.0, -5.0, CORE_Z0, 5.5, y2)
    slab_rect(-14.7, -10.0, CORE_Z0, Z_OUT_P2, y2)
    slab_rect(-5.0, -2.8, CORE_Z0, Z_OUT_P2, y2)
    slab_rect(-14.7, -2.8, CORE_Z1, Z_OUT_P2, y2)
    # Torre derecha: llegada desde P1 en mitad +X (x = 11.0..13.5, z = 3.5..5.5)
    slab_rect(11.0, 13.5, CORE_Z0, 5.5, y2)
    slab_rect(6.3, 8.5, CORE_Z0, Z_OUT_P2, y2)
    slab_rect(13.5, 18.2, CORE_Z0, Z_OUT_P2, y2)
    slab_rect(6.3, 18.2, CORE_Z1, Z_OUT_P2, y2)
    # Halls retranqueados y bloque de baños
    slab_rect(-14.7, -4.9, -3.8, -1.0, y2)
    slab_rect(4.0, 18.2, -3.8, -1.0, y2)
    slab_rect(-4.9, 4.0, -8.2, -1.0, y2)

    # Barandas perimetrales de pasillos en P2
    rail_x(-14.7, -0.1, Z_OUT_P2, y2, +1)
    rail_z(Z_OUT_P2, -14.7, -2.8, y2, -1)
    rail_x(-2.8, CORE_Z0, Z_OUT_P2, y2, -1)
    rail_z(CORE_Z0, -2.8, 6.3, y2, -1)
    rail_x(6.3, CORE_Z0, Z_OUT_P2, y2, +1)
    rail_z(Z_OUT_P2, 6.3, 18.2, y2, -1)
    rail_x(18.2, -0.1, Z_OUT_P2, y2, -1)
    rail_x(11.0, CORE_Z0, 5.5, y2, +1)

    wall(-14.7 + 0.225, y2, -1.95, 0.45, H, 3.7, "brick")
    wall(18.2 - 0.225, y2, -1.95, 0.45, H, 3.7, "brick")

    # Bloque de baños (con techo)
    wall(-0.45, y2, -1.0, 8.9, H, 0.22, "brick")
    wall(-0.45, y2, -8.2, 8.9, H, 0.22, "brick")
    wall(-0.45, y2, -4.6, 0.20, H, 7.2, "brick")
    slab_rect(-4.9, 4.0, -8.2, -3.8, y3, "concrete")

    for bx, name in ((-4.9, "BAÑO HOMBRES"), (4.0, "BAÑO MUJERES")):
        wall(bx, y2, -1.35, 0.22, H, 0.7, "brick")
        box(bx, y2 + 1.15, -2.30, 0.08, 2.30, 1.20, "metal", solid=True)
        box(bx, y2 + 2.34, -2.30, 0.22, 0.08, 1.30, "concrete", solid=True)
        wall(bx, y2 + 2.38, -2.30, 0.22, H - 2.38, 1.20, "brick")
        wall(bx, y2, -5.55, 0.22, H, 5.3, "brick")
        label(name, bx + (-0.15 if bx < 0 else 0.15), y2 + 2.55, -2.30)

    # Ala izquierda retranqueada (z = -3.8): reja + 3 sillas
    wall(-13.15, y2, -3.8, 3.1, H, 0.22, "brick")
    grille(x=-10.6, y=y2, z=-3.8, w=2.0, h=2.4, d=0.12, bars=7)
    wall(-10.6, y2 + 2.4, -3.8, 2.0, H - 2.4, 0.22, "brick")
    label("REJA", -10.6, y2 + 2.6, -3.65)
    wall(-7.25, y2, -3.8, 4.7, H, 0.22, "brick")
    for sx in (-8.7, -7.3, -5.9):
        chair(sx, y2, -3.25)
    label("SILLAS", -7.3, y2 + 1.6, -3.35)

    # Ala derecha retranqueada: ventanilla + reja
    wall(5.1, y2, -3.8, 2.2, H, 0.22, "brick")
    wall(8.4, y2, -3.8, 4.4, 1.15, 0.22, "brick")
    box(8.4, y2 + 1.18, -3.8, 4.5, 0.08, 0.34, "concrete", solid=True)
    box(8.4, y2 + 1.75, -3.8, 4.3, 1.05, 0.08, "glass", solid=True)
    wall(8.4, y2 + 2.28, -3.8, 4.4, H - 2.28, 0.22, "brick")
    label("VENTANILLA", 8.4, y2 + 2.45, -3.65)
    wall(11.4, y2, -3.8, 1.6, H, 0.22, "brick")
    grille(x=13.2, y=y2, z=-3.8, w=2.0, h=2.4, d=0.12, bars=7)
    wall(13.2, y2 + 2.4, -3.8, 2.0, H - 2.4, 0.22, "brick")
    wall(16.2, y2, -3.8, 4.0, H, 0.22, "brick")
    label("REJA", 13.2, y2 + 2.6, -3.65)

    # Escaleras P2 -> P3 (sin barandas internas en las escaleras)
    u_stairs_z(-7.5, y2, CORE_Z0, H, dir_z=1)
    core(-7.5, y2, y3, rear=False)
    wallx(-10.12, -7.5, y2, CORE_Z1, H, 0.24, "brick")
    label("ESCALERA PISO 3", -7.5, y2 + 2.5, 3.7)

    # Escalera del fondo (x = 11.0): entra por el lado posterior (z = CORE_Z1 = 13.5, mitad -X)
    # y desembarca arriba en Piso 3 por el mismo extremo posterior (+X: x = 11.0..13.5, z = 11.5..13.5).
    u_stairs_z(11.0, y2, CORE_Z1, H, dir_z=-1)
    core(11.0, y2, y3, rear=False)
    wallx(8.38, 13.62, y2, CORE_Z0, H, 0.24, "brick")
    wallx(11.0, 13.62, y2, CORE_Z1, H, 0.24, "brick")
    wallx(11.0, 13.62, y2, CORE_Z1 - ENTRY, H, 0.24, "brick")
    label("SUBIDA PISO 3 (ENTRADA POR ATRÁS)", 9.75, y2 + 2.5, CORE_Z1 + 0.15)

    # Pilotis bajo los voladizos de P2
    for (px, pz) in [(-14.475, 10.6), (-14.475, Z_OUT_P2 - 0.225), (-8.75, Z_OUT_P2 - 0.225), (-3.025, Z_OUT_P2 - 0.225),
                     (-3.025, 10.6), (-14.475, 3.4), (-14.475, -0.9),
                     (17.975, 10.6), (17.975, Z_OUT_P2 - 0.225), (12.25, Z_OUT_P2 - 0.225), (6.525, Z_OUT_P2 - 0.225),
                     (6.525, 10.6), (17.975, 3.4), (17.975, -0.9),
                     (-10.8, -3.575), (-7.5, -3.575), (4.2, -3.575), (14.0, -3.575),
                     (17.975, -3.575),
                     (-4.7, -3.9), (-0.45, -3.9), (3.8, -3.9),
                     (-4.7, -7.9), (-0.45, -7.9), (3.8, -7.9)]:
        pilotis(px, pz, y2)

    # =========================================================================
    # 4. TERCER PISO (y = 2H) - SUELO COMPLETO Y BARANDAS PERIMETRALES
    # =========================================================================
    slab_rect(-14.7, -4.4, -3.8, 3.5, y3)
    slab_rect(7.9, 18.2, -3.8, 3.5, y3)
    slab_rect(-4.6, 8.1, -3.8, 1.25, y3)

    # Torre izquierda: llegada en el frente (+X: x = -7.5..-5.0, z = 3.5..5.5)
    slab_rect(-10.0, -5.0, CORE_Z0, 5.5, y3)
    slab_rect(-14.7, -10.0, CORE_Z0, Z_OUT_P2, y3)
    slab_rect(-5.0, -2.8, 1.25, Z_OUT_P2, y3)
    slab_rect(-14.7, -2.8, CORE_Z1, Z_OUT_P2, y3)

    # Torre derecha: suelo posterior completo (x = 8.5..13.5, z = 11.50..13.50)
    slab_rect(8.5, 13.5, CORE_Z1 - ENTRY, CORE_Z1, y3)
    slab_rect(6.3, 8.5, 1.25, Z_OUT_P2, y3)
    slab_rect(13.5, 18.2, CORE_Z0, Z_OUT_P2, y3)
    slab_rect(6.3, 18.2, CORE_Z1, Z_OUT_P2, y3)

    # Barandas perimetrales de pasillos en P3
    rail_x(-14.7, -0.1, Z_OUT_P2, y3, +1)
    rail_z(Z_OUT_P2, -14.7, -2.8, y3, -1)
    rail_x(-2.8, 1.25, Z_OUT_P2, y3, -1)
    rail_z(1.25, -2.8, 6.3, y3, -1)
    rail_x(6.3, 1.25, Z_OUT_P2, y3, +1)
    rail_z(Z_OUT_P2, 6.3, 18.2, y3, -1)
    rail_x(18.2, -0.1, Z_OUT_P2, y3, -1)

    # Barandas de pasillo alrededor del hueco de escalera izquierda (sin bloquear la salida)
    rail_x(-10.0, 5.5, CORE_Z1, y3, -1)
    rail_x(-5.0, 5.5, CORE_Z1, y3, +1)
    rail_z(CORE_Z1, -10.0, -5.0, y3, +1)
    rail_z(5.5, -10.0, -7.5, y3, -1)

    # Barandas de pasillo alrededor del hueco de escalera derecha (al ras de la losa completa)
    z_hole_R1 = CORE_Z1 - ENTRY
    rail_x(8.5, CORE_Z0, z_hole_R1, y3, -1)
    rail_x(13.5, CORE_Z0, z_hole_R1, y3, +1)
    rail_z(CORE_Z0, 8.5, 13.5, y3, -1)
    rail_z(z_hole_R1, 8.5, 11.0, y3, +1)

    wall(-14.7 + 0.225, y3, -1.95, 0.45, H, 3.7, "brick")
    wall(18.2 - 0.225, y3, -1.95, 0.45, H, 3.7, "brick")

    # Muro posterior continuo (z = -3.8) + rejas y sillas
    wall(-13.15, y3, -3.8, 3.1, H, 0.22, "brick")
    grille(x=-10.6, y=y3, z=-3.8, w=2.0, h=2.4, d=0.12, bars=7)
    wall(-10.6, y3 + 2.4, -3.8, 2.0, H - 2.4, 0.22, "brick")
    label("REJA", -10.6, y3 + 2.6, -3.65)

    wall(1.3, y3, -3.8, 21.8, H, 0.22, "brick")

    grille(x=13.2, y=y3, z=-3.8, w=2.0, h=2.4, d=0.12, bars=7)
    wall(13.2, y3 + 2.4, -3.8, 2.0, H - 2.4, 0.22, "brick")
    wall(16.2, y3, -3.8, 4.0, H, 0.22, "brick")
    label("REJA", 13.2, y3 + 2.6, -3.65)

    for sx in (-8.7, -7.3, -5.9, -1.5, 0.0, 1.5, 6.5, 8.0, 9.5):
        chair(sx, y3, -3.25)
    label("SILLAS", -7.3, y3 + 1.6, -3.35)
    label("SILLAS", 0.0, y3 + 1.6, -3.35)
    label("SILLAS", 8.0, y3 + 1.6, -3.35)
    label("PISO 3", -12.0, y3 + 2.4, 1.5)

    spawn_x = -16.5
    spawn_y = ramp_top(min(N_RAMP - 1, int((spawn_x - RAMP_X0) / sl)))

    return dict(
        cylinder=cylinder(),
        vegetation=branches(),
        name=cfg["name"],
        approximate=True,
        floorHeight=H,
        mesh=cube(),
        objects=objects,
        labels=labels,
        spawn=[spawn_x, spawn_y, 1.25],
    )


def audit_slabs(objects, tol=1e-3):
    """Devuelve la lista de solapes entre losas coplanares (debe quedar vacía)."""
    slabs = [o for o in objects if o["walk"] and abs(o["size"][1] - 0.24) < tol]
    bad = []
    for i, a in enumerate(slabs):
        for b in slabs[i + 1:]:
            if abs(a["position"][1] - b["position"][1]) > tol:
                continue
            ox = (min(a["position"][0] + a["size"][0] / 2, b["position"][0] + b["size"][0] / 2)
                  - max(a["position"][0] - a["size"][0] / 2, b["position"][0] - b["size"][0] / 2))
            oz = (min(a["position"][2] + a["size"][2] / 2, b["position"][2] + b["size"][2] / 2)
                  - max(a["position"][2] - a["size"][2] / 2, b["position"][2] - b["size"][2] / 2))
            if ox > tol and oz > tol:
                bad.append((a["position"], b["position"], round(ox, 2), round(oz, 2)))
    return bad


if __name__ == "__main__":
    cfg = json.loads((ROOT / "data/building.json").read_text())
    result = generate(cfg)
    overlaps = audit_slabs(result["objects"])
    if overlaps:
        print(f"AVISO: {len(overlaps)} solapes de losas")
        for o in overlaps[:10]:
            print("  ", o)
    out = ROOT / "web/public/generated/building.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")))
    print(f'{len(result["objects"])} objetos -> {out}')