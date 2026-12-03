"""Genera la maqueta procedural del Pabellón R (FC-UNI) - Pisos 1, 2, 3 y 4. (v28)

Cambios en esta versión:
1. En el primer piso (z = 3.5, vanos en x = -1.6 y x = 5.0), se colocan hojas
   sólidas de puerta cerrada con manija metálica para impedir ver el interior.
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
    y2, y3, y4, y5, y_sub = H, 2 * H, 3 * H, 4 * H, -H / 2.0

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

    def wallz(z0, z1, x, y, h, d, mat="brick"):
        """Muro a lo largo de Z entre z0 y z1 (centrado en x)."""
        wall(x, y, (z0 + z1) / 2, d, h, z1 - z0, mat)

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

    def open_grille_arch(x, y, z, w=2.40, h_total=4.20, d=0.14):
        """Reja metálica de acceso al pasillo: paso libre abajo (2.40 m) y reja arriba."""
        h_pass = 2.40
        for s in (-1, 1):
            box(x + s * (w / 2 - 0.06), y + h_pass / 2, z, 0.12, h_pass, d, "metal", solid=True)
        box(x, y + h_pass + 0.05, z, w, 0.10, d, "metal", solid=True)
        h_top = h_total - (h_pass + 0.10)
        if h_top > 0.15:
            for b in range(8):
                bx = x - w / 2 + (b + 0.5) * (w / 8)
                box(bx, y + h_pass + 0.10 + h_top / 2, z, 0.05, h_top, d, "metal", solid=True)

    def chair(sx, y, z_seat):
        box(sx, y + 0.45, z_seat, 0.75, 0.12, 0.55, "red", solid=True)
        box(sx, y + 0.78, z_seat - 0.25, 0.75, 0.55, 0.10, "red", solid=True)
        for dx in (-0.30, 0.30):
            box(sx + dx, y + 0.22, z_seat, 0.08, 0.44, 0.45, "metal", solid=True)

    def side_chair(x_wall, y, z_seat, face_dir=-1):
        """Silla pegada a un muro lateral paralelo a Z (face_dir = -1 mira hacia -X)."""
        sx = x_wall + face_dir * 0.32
        box(sx, y + 0.45, z_seat, 0.55, 0.12, 0.72, "red", solid=True)
        box(x_wall + face_dir * 0.07, y + 0.78, z_seat, 0.10, 0.55, 0.72, "red", solid=True)
        for dz in (-0.28, 0.28):
            box(sx, y + 0.22, z_seat + dz, 0.45, 0.44, 0.08, "metal", solid=True)

    def classroom_desk(x, y, z, face_sign=-1):
        """Carpeta/mesa de aula con silla."""
        box(x, y + 0.38, z, 0.55, 0.76, 1.05, "concrete", solid=True)
        sx = x - face_sign * 0.48
        box(sx, y + 0.42, z, 0.42, 0.08, 0.85, "red", solid=True)
        box(sx - face_sign * 0.18, y + 0.72, z, 0.08, 0.50, 0.85, "red", solid=True)

    def computer_station(x, y, z, facing_axis="x", face_sign=-1):
        """Módulo de computadora (mueble + monitor + CPU) orientado hacia la pizarra."""
        if facing_axis == "x":
            box(x, y + 0.38, z, 0.62, 0.76, 0.85, "concrete", solid=True)
            mx = x + face_sign * 0.18
            box(mx, y + 1.02, z, 0.07, 0.42, 0.54, "metal", solid=True)
            box(mx, y + 0.80, z, 0.12, 0.08, 0.16, "metal", solid=True)
            box(x, y + 0.96, z + 0.28, 0.20, 0.36, 0.34, "metal", solid=True)
        else:
            box(x, y + 0.38, z, 0.85, 0.76, 0.62, "concrete", solid=True)
            mz = z + face_sign * 0.18
            box(x, y + 1.02, mz, 0.54, 0.42, 0.07, "metal", solid=True)
            box(x, y + 0.80, mz, 0.16, 0.08, 0.12, "metal", solid=True)
            box(x + 0.28, y + 0.96, z, 0.34, 0.36, 0.20, "metal", solid=True)

    def pc_row_z(x_row, z_wall, inward_dir, y, count=3, face_sign=-1):
        """Fila perpendicular a Z (corre a lo largo de Z desde `z_wall`) con `count` compus."""
        step = 0.88
        for k in range(count):
            zc = z_wall + inward_dir * (0.48 + k * step)
            computer_station(x_row, y, zc, facing_axis="x", face_sign=face_sign)

    def pc_row_x(z_row, x_wall, inward_dir, y, count=2, face_sign=1):
        """Fila perpendicular a X (corre a lo largo de X desde `x_wall`) con `count` compus."""
        step = 0.88
        for k in range(count):
            xc = x_wall + inward_dir * (0.48 + k * step)
            computer_station(xc, y, z_row, facing_axis="z", face_sign=face_sign)

    def board_z(x_face, y, zc, length=2.40, mat="concrete"):
        """Pizarra con marco metálico pegada a una pared paralela a Z."""
        box(x_face, y + 1.60, zc, 0.06, 1.20, length, mat, solid=True)
        box(x_face, y + 2.22, zc, 0.09, 0.05, length + 0.08, "metal", solid=True)
        box(x_face, y + 0.98, zc, 0.10, 0.05, length + 0.08, "metal", solid=True)
        for s in (-1, 1):
            box(x_face, y + 1.60, zc + s * (length / 2 + 0.02), 0.09, 1.28, 0.04, "metal", solid=True)

    def board_x(xc, y, z_face, length=2.40, mat="concrete"):
        """Pizarra con marco metálico pegada a una pared paralela a X."""
        box(xc, y + 1.60, z_face, length, 1.20, 0.06, mat, solid=True)
        box(xc, y + 0.98, z_face, length + 0.06, 0.05, 0.10, "metal", solid=True)

    def door_wall_z(x_wall, z0, z1, y, z_door, closed=False, room_label="", label_dir=1, door_w=1.20):
        """Muro paralelo a Z con puerta (abierta o cerrada) en `z_door`."""
        door_h = 2.35
        wallz(z0, z_door - door_w / 2, x_wall, y, H, 0.20, "brick")
        wallz(z_door + door_w / 2, z1, x_wall, y, H, 0.20, "brick")
        wallz(z_door - door_w / 2, z_door + door_w / 2, x_wall, y + door_h, H - door_h, 0.20, "brick")
        for s in (-1, 1):
            box(x_wall, y + door_h / 2, z_door + s * (door_w / 2 + 0.025), 0.24, door_h, 0.05,
                "concrete", solid=True)
        box(x_wall, y + door_h + 0.03, z_door, 0.24, 0.06, door_w + 0.10, "concrete", solid=True)
        if closed:
            box(x_wall, y + door_h / 2, z_door, 0.08, door_h - 0.02, door_w - 0.02, "red", solid=True)
            box(x_wall + label_dir * 0.06, y + 1.05, z_door - door_w * 0.35, 0.05, 0.16, 0.05,
                "metal", solid=True)
        if room_label:
            label(room_label, x_wall + label_dir * 0.22, y + 2.55, z_door)

    def p2_left_corridor(y, x_gate=-10.6, x_start=-16.4, x_end=-5.0, z_front=-3.8, z_back=-25.5):
        """Primer pasillo del Segundo Piso (Ala Izquierda)."""
        slab_rect(x_start, x_end, z_back, z_front, y, "floor")
        hx0, hx1 = x_gate - 1.20, x_gate + 1.20

        wallz(z_back, z_front, x_start + 0.11, y, H, 0.22, "brick")
        wallz(z_back, z_front, x_end - 0.11, y, H, 0.22, "brick")
        wallx(x_start, x_end, y, z_back + 0.11, 1.15, 0.22, "brick")
        box(x_gate, y + 1.85, z_back + 0.11, 2.20, 1.40, 0.08, "glass", solid=True)
        wallx(x_start, hx0, y + 1.15, z_back + 0.11, H - 1.15, 0.22, "brick")
        wallx(hx1, x_end, y + 1.15, z_back + 0.11, H - 1.15, 0.22, "brick")
        wallx(hx0, hx1, y + 2.55, z_back + 0.11, H - 2.55, 0.22, "brick")

        z_sec1 = -11.40
        z_sec2 = -18.45

        door_h = 2.35
        z_door_sec = -5.60
        wallz(z_door_sec + 0.60, z_front - 0.22, hx1, y, H, 0.20, "brick")
        wallz(z_door_sec - 0.60, z_door_sec + 0.60, hx1, y + door_h, H - door_h, 0.20, "brick")
        wallz(-7.20, z_door_sec - 0.60, hx1, y, H, 0.20, "brick")
        wallz(-10.20, -7.20, hx1, y, 1.10, 0.20, "brick")
        box(hx1, y + 1.13, -8.70, 0.34, 0.07, 3.05, "concrete", solid=True)
        box(hx1, y + 1.72, -8.70, 0.07, 1.10, 2.90, "glass", solid=True)
        wallz(-10.20, -7.20, hx1, y + 2.27, H - 2.27, 0.20, "brick")
        wallz(z_sec1, -10.20, hx1, y, H, 0.20, "brick")
        label("SECRETARÍA", hx1 + 0.22, y + 2.55, -7.20)
        box(x_end - 1.20, y + 0.38, -8.70, 0.80, 0.76, 2.60, "concrete", solid=True)
        wallx(hx1, x_end - 0.22, y, z_sec1, H, 0.20, "brick")

        door_wall_z(hx0, z_sec1, z_front - 0.22, y, z_door=-5.60, closed=False,
                    room_label="ESCUELAS", label_dir=-1)
        wallx(x_start + 0.22, hx0, y, z_sec1, H, 0.20, "brick")
        for i in range(3):
            computer_station(hx0 - 0.85 - i * 1.25, y, z_sec1 + 0.45, facing_axis="z")

        door_wall_z(hx0, z_sec2, z_sec1, y, z_door=-14.90, closed=True, label_dir=-1)
        door_wall_z(hx0, z_back + 0.22, z_sec2, y, z_door=-21.90, closed=True, label_dir=-1)
        wallx(x_start + 0.22, hx0, y, z_sec2, H, 0.20, "brick")

        door_wall_z(hx1, z_sec2, z_sec1, y, z_door=-14.90, closed=True, label_dir=+1)
        door_wall_z(hx1, z_back + 0.22, z_sec2, y, z_door=-21.90, closed=True, label_dir=+1)
        wallx(hx1, x_end - 0.22, y, z_sec2, H, 0.20, "brick")

    def p2_right_corridor(y, x_gate=13.2, x_start=6.4, x_end=18.8, z_front=-3.8, z_back=-25.5):
        """Segundo pasillo del Segundo Piso (Ala Derecha)."""
        slab_rect(x_start, x_end, z_back, z_front, y, "floor")
        hx0, hx1 = x_gate - 1.20, x_gate + 1.20

        wallz(z_back, z_front, x_start + 0.11, y, H, 0.22, "brick")
        wallz(z_back, z_front, x_end - 0.11, y, H, 0.22, "brick")

        wallx(x_start, x_end, y, z_back + 0.11, 1.15, 0.22, "brick")
        box(x_gate, y + 1.85, z_back + 0.11, 2.10, 1.40, 0.08, "glass", solid=True)
        wallx(x_start, hx0, y + 1.15, z_back + 0.11, H - 1.15, 0.22, "brick")
        wallx(hx1, x_end, y + 1.15, z_back + 0.11, H - 1.15, 0.22, "brick")
        wallx(hx0, hx1, y + 2.55, z_back + 0.11, H - 2.55, 0.22, "brick")

        z_mid = -13.50

        door_wall_z(hx0, z_mid, z_front - 0.22, y, z_door=-8.20, closed=False,
                    room_label="ESTADÍSTICA", label_dir=-1)
        wallx(x_start + 0.22, hx0, y, z_mid, H, 0.20, "brick")
        computer_station(x_start + 0.75, y, -7.20, facing_axis="x")
        computer_station(x_start + 0.75, y, -9.40, facing_axis="x")

        door_wall_z(hx1, z_mid, z_front - 0.22, y, z_door=-8.20, closed=True,
                    room_label="", label_dir=+1)
        for sz in (-6.85, -6.00, -5.15):
            side_chair(hx1 - 0.10, y, sz, face_dir=-1)
        label("ESPERA ESTADÍSTICA", hx1 - 0.25, y + 1.55, -6.00)
        wallx(hx1, x_end - 0.22, y, z_mid, H, 0.20, "brick")

        door_wall_z(hx1, z_back + 0.22, z_mid, y, z_door=-19.20, closed=True,
                    room_label="ACECOM", label_dir=+1)

        door_wall_z(hx0, z_back + 0.22, z_mid, y, z_door=-23.50, closed=False,
                    room_label="CEC", label_dir=-1)
        box(hx0 + 0.26, y + 0.42, z_back + 0.45, 0.38, 0.84, 0.38, "metal", solid=True)

    def p3_corridors(y):
        """Pasillos del Tercer Piso (Salas 1..5)."""
        hx0, hx1 = -11.80, -9.40
        z_front = -3.80
        z_back = -26.50

        slab_rect(hx0, hx1, z_back, z_front, y, "floor")
        slab_rect(hx1, -3.20, -11.40, z_front, y, "floor")
        slab_rect(-13.60, hx0, -17.40, -7.80, y, "floor")
        slab_rect(-19.20, -13.60, -19.80, -6.20, y, "floor")
        slab_rect(-18.20, hx0, z_back, -20.20, y, "floor")

        # --- SALA 4 ---
        s4_x0, s4_x1 = hx1, -3.20
        s4_z0, s4_z1 = -11.40, z_front
        door_wall_z(s4_x0, s4_z0, s4_z1, y, z_door=-5.40, closed=False,
                    room_label="SALA 4", label_dir=+1)
        board_z(s4_x0 + 0.13, y, -8.25, length=2.80)
        wallz(s4_z0, s4_z1, s4_x1 - 0.11, y, H, 0.22, "brick")
        wallx(s4_x0, s4_x1, y, s4_z0 + 0.11, 1.15, 0.22, "brick")
        box((s4_x0 + s4_x1) / 2, y + 1.85, s4_z0 + 0.11, (s4_x1 - s4_x0) - 0.8, 1.40, 0.08,
            "glass", solid=True)
        wallx(s4_x0, s4_x1, y + 2.55, s4_z0 + 0.11, H - 2.55, 0.22, "brick")

        for rx in (s4_x0 + 1.80, s4_x0 + 3.25, s4_x0 + 4.70):
            pc_row_z(rx, s4_z0 + 0.22, inward_dir=+1, y=y, count=3, face_sign=-1)
        for rx in (s4_x0 + 2.35, s4_x0 + 3.90):
            pc_row_z(rx, s4_z1 - 0.22, inward_dir=-1, y=y, count=3, face_sign=-1)

        wallz(z_back, s4_z0, hx1 + 0.11, y, H, 0.22, "brick")

        # --- RECESO IZQUIERDO Y SALAS 2 Y 3 ---
        wallz(-7.80, z_front, hx0 - 0.11, y, H, 0.22, "brick")
        wallx(-13.60, hx0, y, -7.80, H, 0.22, "brick")
        wallx(-13.60, hx0, y, -17.40, H, 0.22, "brick")
        wallz(-20.20, -17.40, hx0 - 0.11, y, H, 0.22, "brick")

        # Sala 3
        s3_x0, s3_x1 = -19.20, -13.60
        s3_z0, s3_z1 = -13.00, -6.20
        door_wall_z(s3_x1, s3_z0, s3_z1, y, z_door=-8.10, closed=False,
                    room_label="SALA 3", label_dir=-1)
        wallz(s3_z0, s3_z1, s3_x0 + 0.11, y, H, 0.22, "brick")
        wallx(s3_x0, s3_x1, y, s3_z1 - 0.11, H, 0.22, "brick")
        board_x((s3_x0 + s3_x1) / 2, y, s3_z1 - 0.24, length=2.60)

        computer_station(s3_x0 + 0.75, y, s3_z1 - 0.72, facing_axis="z", face_sign=-1)
        for rz in (-8.10, -9.40, -10.70, -12.00):
            pc_row_x(rz, s3_x0 + 0.22, inward_dir=+1, y=y, count=2, face_sign=+1)
        for rz in (-9.60, -11.00):
            pc_row_x(rz, s3_x1 - 0.22, inward_dir=-1, y=y, count=2, face_sign=+1)

        # Sala 2
        s2_z0, s2_z1 = -19.80, -13.00
        door_wall_z(s3_x1, s2_z0, s2_z1, y, z_door=-15.10, closed=False,
                    room_label="SALA 2", label_dir=-1)
        wallz(s2_z0, s2_z1, s3_x0 + 0.11, y, H, 0.22, "brick")
        wallx(s3_x0, s3_x1, y, s2_z0 + 0.11, H, 0.22, "brick")
        wallx(s3_x0, s3_x1, y, s2_z1, H, 0.22, "brick")
        board_x((s3_x0 + s3_x1) / 2, y, s2_z1 - 0.14, length=2.60)

        computer_station(s3_x0 + 0.75, y, s2_z1 - 0.72, facing_axis="z", face_sign=-1)
        for rz in (-15.00, -16.60, -18.20):
            pc_row_x(rz, s3_x0 + 0.22, inward_dir=+1, y=y, count=2, face_sign=+1)
        for rz in (-16.60, -18.20):
            pc_row_x(rz, s3_x1 - 0.22, inward_dir=-1, y=y, count=2, face_sign=+1)

        # --- SALA 1 ---
        s1_x0, s1_x1 = -18.20, hx0
        s1_z0, s1_z1 = z_back, -20.20
        door_wall_z(s1_x1, s1_z0, s1_z1, y, z_door=-22.20, closed=False,
                    room_label="SALA 1", label_dir=-1)
        wallz(s1_z0, s1_z1, s1_x0 + 0.11, y, H, 0.22, "brick")
        wallx(s1_x0, s1_x1, y, s1_z1 - 0.11, H, 0.22, "brick")
        wallx(s1_x0, s1_x1, y, s1_z0 + 0.11, H, 0.22, "brick")
        board_z(s1_x0 + 0.25, y, (s1_z0 + s1_z1) / 2, length=2.60)

        computer_station(s1_x0 + 0.72, y, s1_z0 + 0.72, facing_axis="x", face_sign=+1)
        for rx in (-16.30, -14.85, -13.40):
            pc_row_z(rx, s1_z0 + 0.22, inward_dir=+1, y=y, count=3, face_sign=-1)
        for rx in (-16.30, -14.85, -13.40):
            pc_row_z(rx, s1_z1 - 0.22, inward_dir=-1, y=y, count=3, face_sign=-1)

        wallx(hx0, hx1, y, z_back + 0.11, 1.15, 0.22, "brick")
        box(-10.6, y + 1.85, z_back + 0.11, 2.00, 1.40, 0.08, "glass", solid=True)
        wallx(hx0, hx1, y + 2.55, z_back + 0.11, H - 2.55, 0.22, "brick")

        # ===================================================================
        # PASILLO 2 (REJA 2)
        # ===================================================================
        rx0, rx1 = 12.00, 14.40
        z2_back = -21.50

        slab_rect(rx0, rx1, z2_back, z_front, y, "floor")
        slab_rect(rx1, 19.60, -15.60, -8.20, y, "floor")

        wallz(z2_back, z_front, rx0 - 0.11, y, H, 0.22, "brick")

        s5_x0, s5_x1 = rx1, 19.60
        s5_z0, s5_z1 = -15.60, -8.20
        wallz(s5_z1, z_front, s5_x0, y, H, 0.22, "brick")
        door_wall_z(s5_x0, s5_z0, s5_z1, y, z_door=-9.60, closed=False,
                    room_label="SALA 5", label_dir=+1)
        board_z(s5_x0 + 0.13, y, -12.80, length=2.80)
        wallz(z2_back, s5_z0, s5_x0, y, H, 0.22, "brick")

        wallz(s5_z0, s5_z1, s5_x1 - 0.11, y, H, 0.22, "brick")
        wallx(s5_x0, s5_x1, y, s5_z1 - 0.11, H, 0.22, "brick")
        wallx(s5_x0, s5_x1, y, s5_z0 + 0.11, 1.15, 0.22, "brick")
        box((s5_x0 + s5_x1) / 2, y + 1.85, s5_z0 + 0.11, (s5_x1 - s5_x0) - 0.8, 1.40, 0.08,
            "glass", solid=True)
        wallx(s5_x0, s5_x1, y + 2.55, s5_z0 + 0.11, H - 2.55, 0.22, "brick")

        for rx in (s5_x0 + 2.00, s5_x0 + 3.60):
            pc_row_z(rx, s5_z0 + 0.22, inward_dir=+1, y=y, count=3, face_sign=-1)
        for rx in (s5_x0 + 2.00, s5_x0 + 3.60):
            pc_row_z(rx, s5_z1 - 0.22, inward_dir=-1, y=y, count=3, face_sign=-1)

        wallx(rx0, rx1, y, z2_back + 0.11, 1.15, 0.22, "brick")
        box(13.2, y + 1.85, z2_back + 0.11, 2.00, 1.40, 0.08, "glass", solid=True)
        wallx(rx0, rx1, y + 2.55, z2_back + 0.11, H - 2.55, 0.22, "brick")

        # Techos del Tercer Piso (y = 3H)
        slab_rect(hx0, hx1, z_back, z_front, y + H, "concrete")
        slab_rect(s4_x0, s4_x1, s4_z0, s4_z1, y + H, "concrete")
        slab_rect(-13.60, hx0, -17.40, -7.80, y + H, "concrete")
        slab_rect(-19.20, -13.60, -19.80, -6.20, y + H, "concrete")
        slab_rect(-18.20, hx0, z_back, -20.20, y + H, "concrete")
        slab_rect(rx0, rx1, z2_back, z_front, y + H, "concrete")
        slab_rect(s5_x0, s5_x1, s5_z0, s5_z1, y + H, "concrete")

    def p4_corridors(y):
        """Cuarto Piso (último nivel, y = 3H):
        - Techo solo desde donde arrancan las aulas (z = -3.80 hacia -24.80).
        - Todas las aulas equipadas con pizarras verdes (mat="grass"), carpeta de
          docente y 9 carpetas estudiantiles con silla.
        """
        z_front = -3.80
        z_back = -24.80

        # ===================================================================
        # 1. SECTOR DERECHO (ESCALERA DEL FONDO - AULAS A AMBOS LADOS DEL PASILLO)
        # ===================================================================
        rx0, rx1 = 12.00, 14.40
        ax_izq0, ax_izq1 = 6.30, rx0     # bloque izquierdo (5.70 m de ancho)
        ax_der0, ax_der1 = rx1, 20.10    # bloque derecho (5.70 m de ancho)

        slab_rect(rx0, rx1, z_back, z_front, y, "concrete")
        slab_rect(ax_izq0, rx0, z_back, z_front, y, "floor")
        slab_rect(rx1, ax_der1, z_back, z_front, y, "floor")

        # Muros exteriores y de cierre trasero de todo el pabellón del fondo
        wallz(z_back, z_front, ax_izq0 + 0.11, y, H, 0.22, "brick")
        wallz(z_back, z_front, ax_der1 - 0.11, y, H, 0.22, "brick")
        wallx(ax_izq0, ax_der1, y, z_back + 0.11, H, 0.22, "brick")

        aulas_fondo = [
            (-10.80, -3.80, -5.20, -7.80),
            (-17.80, -10.80, -12.20, -14.80),
            (-24.80, -17.80, -19.20, -21.80),
        ]
        for az0, az1, z_puerta, z_piz in aulas_fondo:
            # --- 3 aulas al lado izquierdo del pasillo (x = 6.30 .. 12.00) ---
            door_wall_z(rx0, az0, az1, y, z_door=z_puerta, closed=False,
                        room_label="", label_dir=-1)
            if az0 > z_back + 0.5:
                wallx(ax_izq0 + 0.22, rx0, y, az0, H, 0.20, "brick")
            board_z(rx0 - 0.13, y, z_piz, length=2.60, mat="grass")
            classroom_desk(rx0 - 1.05, y, az0 + 1.05, face_sign=-1)
            for col_x in (ax_izq0 + 1.05, ax_izq0 + 2.35, ax_izq0 + 3.65):
                for row_k in range(3):
                    classroom_desk(col_x, y, az0 + 1.45 + row_k * 1.65, face_sign=+1)

            # --- 3 aulas al lado derecho del pasillo (x = 14.40 .. 20.10) ---
            door_wall_z(rx1, az0, az1, y, z_door=z_puerta, closed=False,
                        room_label="", label_dir=+1)
            if az0 > z_back + 0.5:
                wallx(rx1, ax_der1 - 0.22, y, az0, H, 0.20, "brick")
            board_z(rx1 + 0.13, y, z_piz, length=2.60, mat="grass")
            classroom_desk(rx1 + 1.05, y, az0 + 1.05, face_sign=+1)
            for col_x in (ax_der1 - 1.05, ax_der1 - 2.35, ax_der1 - 3.65):
                for row_k in range(3):
                    classroom_desk(col_x, y, az0 + 1.45 + row_k * 1.65, face_sign=-1)

        # Techo únicamente donde arrancan las aulas (z <= -3.80) en todo el pabellón
        slab_rect(ax_izq0, ax_der1, z_back, z_front, y + H, "concrete")

        # ===================================================================
        # 2. SECTOR IZQUIERDO (ESCALERA DELANTERA - AULAS CON PIZARRA VERDE)
        # ===================================================================
        lx0, lx1 = -11.80, -9.40
        lax0, lax1 = -17.50, lx0

        slab_rect(lx0, lx1, z_back, z_front, y, "concrete")
        slab_rect(lax0, lx0, z_back, z_front, y, "floor")

        wallz(z_back, z_front, lx1 - 0.11, y, H, 0.22, "concrete")
        wallz(z_back, z_front, lax0 + 0.11, y, H, 0.22, "brick")
        wallx(lax0, lx1, y, z_back + 0.11, H, 0.22, "brick")

        aulas_izq = [
            (-10.80, -3.80, -5.20, -7.80),
            (-17.80, -10.80, -12.20, -14.80),
            (-24.80, -17.80, -19.20, -21.80),
        ]
        for az0, az1, z_puerta, z_piz in aulas_izq:
            door_wall_z(lx0, az0, az1, y, z_door=z_puerta, closed=False,
                        room_label="", label_dir=-1)
            if az0 > z_back + 0.5:
                wallx(lax0 + 0.22, lx0, y, az0, H, 0.20, "brick")
            board_z(lx0 - 0.13, y, z_piz, length=2.60, mat="grass")
            classroom_desk(lx0 - 1.05, y, az0 + 1.05, face_sign=-1)
            for col_x in (lax0 + 1.05, lax0 + 2.35, lax0 + 3.65):
                for row_k in range(3):
                    classroom_desk(col_x, y, az0 + 1.45 + row_k * 1.65, face_sign=+1)

        # Techo únicamente donde arrancan las aulas (z <= -3.80)
        slab_rect(lax0, lx1, z_back, z_front, y + H, "concrete")

    # ======================================================================= escaleras (CON MURO BAJO CENTRAL Y PASAMANOS)
    def stair_flight(xc, z0, dir_z, y_start, y_end, n_steps, rail_side=0):
        """Tramo inclinado con peldaños bajos, zanco continuo y pasamanos lateral opcional."""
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
            if rail_side != 0:
                rx = xc + rail_side * (FLIGHT_W / 2 - 0.06)
                box(rx, top + 0.88, z, 0.07, 0.07, d + 0.06, "red", solid=True)
                if i % 3 == 0:
                    box(rx, top + 0.82, z, 0.05, 0.08, 0.05, "metal", solid=True)

    def u_stairs_z(xc, y_base, z_edge, H_span, dir_z=1, total=CORE_Z1 - CORE_Z0,
                   rail_up=-1, rail_down=+1):
        """Escalera en U simétrica con muro bajo central rematado en madera y pasamanos."""
        N = _n_risers(H_span)
        half = N // 2
        y_mid = y_base + H_span / 2.0
        x0, x1 = xc - CORE_W / 2, xc + CORE_W / 2

        slab_rect(x0, x1, z_edge, z_edge + dir_z * ENTRY, y_base, "concrete")
        z_turn0 = z_edge + dir_z * (ENTRY + RUN)
        z_turn1 = z_edge + dir_z * total
        slab_rect(x0, x1, z_turn0, z_turn1, y_mid, "concrete")

        stair_flight(xc - LANE, z_edge + dir_z * ENTRY, dir_z, y_base, y_mid, half,
                     rail_side=rail_up)
        stair_flight(xc + LANE, z_edge + dir_z * (ENTRY + RUN), -dir_z, y_mid, y_base + H_span, half,
                     rail_side=rail_down)

        zc_mid = z_edge + dir_z * (ENTRY + RUN / 2)
        h_div = H_span + 0.82
        wall(xc, y_base, zc_mid, 0.24, h_div, RUN, "concrete")
        box(xc, y_base + h_div + 0.04, zc_mid, 0.30, 0.08, RUN + 0.08, "red", solid=True)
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

    def core(xc, y0, y1, rear=True, front_head=False):
        """Muros envolventes de la caja de escalera sin sobresalir sobre el nivel superior."""
        h = y1 - y0
        zc, L = (CORE_Z0 + CORE_Z1) / 2, CORE_Z1 - CORE_Z0
        wall(xc - CORE_W / 2 - 0.02, y0, zc, 0.28, h, L, "brick")
        wall(xc + CORE_W / 2 + 0.02, y0, zc, 0.28, h, L, "brick")
        if rear:
            wall(xc, y0, CORE_Z1 + 0.02, CORE_W + 0.32, h, 0.28, "brick")
        if front_head:
            wall(xc, y0 + 2.40, CORE_Z0, CORE_W + 0.32, h - 2.40, 0.28, "brick")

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
        box(dx, DOOR_H / 2, 3.5, DOOR_W - 0.02, DOOR_H - 0.02, 0.08, "red", solid=True)
        box(dx - DOOR_W * 0.35, 1.05, 3.44, 0.05, 0.16, 0.05, "metal", solid=True)
        cur = dx + DOOR_W / 2
    wallx(cur, 8.4, 0, 3.5, H, 0.22)
    for x in (-4.9, 1.75, 8.4, 15.0):
        wall(x, 0, 3.5, 0.34, H, 0.36, "concrete")

    slab_rect(-5.0, 8.5, 3.5, CORE_Z1, 0, "concrete")
    wallx(-5.0, 8.5, 0, CORE_Z1, 1.1, 0.22, "concrete")
    wallx(-5.0, 8.5, 1.1, CORE_Z1, H - 1.1, 0.24, "brick")
    wallx(-11.4, -10.0, 0, 3.5, H, 0.28, "brick")
    wallx(13.5, 15.0, 0, 3.5, H, 0.28, "brick")

    for sx in (-7.5, -5.8, -4.1):
        chair(sx, 0, -0.45)

    locker_x0 = 4.5
    box(locker_x0 + 1.05, 1.05, -0.58, 2.35, 2.10, 0.58, "metal", solid=True)
    for row in range(3):
        for col in range(3):
            box(locker_x0 + col * 0.75 + 0.3, 0.38 + row * 0.66, -0.27, 0.68, 0.60, 0.05,
                "concrete", solid=True)
    label("CASILLEROS", locker_x0 + 1.05, 2.30, -0.40)

    # A) Escalera izquierda (cercana a la entrada): subida en U al Piso 2
    u_stairs_z(-7.5, 0, CORE_Z0, H, dir_z=1, rail_up=-1, rail_down=+1)
    core(-7.5, 0, y2, rear=True, front_head=True)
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
    u_stairs_z(11.0, 0, CORE_Z0, H, dir_z=1, rail_up=-1, rail_down=+1)
    core(11.0, 0, y2, rear=True, front_head=True)
    label("ESCALERA PISO 2", 11.0, 2.5, 3.7)

    # =========================================================================
    # 3. SEGUNDO PISO (y = H) + PASILLOS DETRÁS DE LAS REJAS
    # =========================================================================
    Z_OUT_P2 = CORE_Z1 + 4.25
    Z_P2_BACK = -25.50

    slab_rect(-14.7, 18.2, -1.0, 3.5, y2)
    slab_rect(-10.0, -5.0, CORE_Z0, 5.5, y2)
    slab_rect(-14.7, -10.0, CORE_Z0, Z_OUT_P2, y2)
    slab_rect(-5.0, -2.8, CORE_Z0, Z_OUT_P2, y2)
    slab_rect(-14.7, -2.8, CORE_Z1, Z_OUT_P2, y2)

    slab_rect(8.5, 13.5, CORE_Z0, 5.5, y2)
    slab_rect(6.3, 8.5, CORE_Z0, Z_OUT_P2, y2)
    slab_rect(13.5, 18.2, CORE_Z0, Z_OUT_P2, y2)
    slab_rect(6.3, 18.2, CORE_Z1, Z_OUT_P2, y2)

    slab_rect(-14.7, -4.9, -3.8, -1.0, y2)
    slab_rect(4.0, 18.2, -3.8, -1.0, y2)
    slab_rect(-4.9, 4.0, -8.2, -1.0, y2)

    rail_x(-14.7, -0.1, Z_OUT_P2, y2, +1)
    rail_z(Z_OUT_P2, -14.7, -2.8, y2, -1)
    rail_x(-2.8, CORE_Z0, Z_OUT_P2, y2, -1)
    rail_z(CORE_Z0, -2.8, 6.3, y2, -1)
    rail_x(6.3, CORE_Z0, Z_OUT_P2, y2, +1)
    rail_z(Z_OUT_P2, 6.3, 18.2, y2, -1)
    rail_x(18.2, -0.1, Z_OUT_P2, y2, -1)

    rail_x(-10.0, 5.5, CORE_Z1, y2, -1)
    rail_x(-5.0, 5.5, CORE_Z1, y2, +1)
    rail_z(CORE_Z1, -10.0, -5.0, y2, +1)

    rail_x(8.5, 5.5, CORE_Z1, y2, -1)
    rail_x(13.5, 5.5, CORE_Z1, y2, +1)
    rail_z(CORE_Z1, 8.5, 13.5, y2, +1)

    wall(-14.7 + 0.225, y2, -1.95, 0.45, H, 3.7, "brick")
    wall(18.2 - 0.225, y2, -1.95, 0.45, H, 3.7, "brick")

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

    wallx(-14.7, -11.8, y2, -3.8, H, 0.22)
    open_grille_arch(x=-10.6, y=y2, z=-3.8, w=2.40, h_total=H)
    label("SECRETARÍA / ESCUELAS", -10.6, y2 + 2.6, -3.65)
    wallx(-9.4, -4.9, y2, -3.8, H, 0.22)
    box(-7.5, y2 + 1.65, -3.66, 2.50, 1.25, 0.08, "glass", solid=True)
    label("DECANATO / SECRETARÍA", -7.5, y2 + 2.45, -3.62)
    for sx in (-8.4, -7.1, -5.8):
        chair(sx, y2, -3.25)
    label("SILLAS", -7.1, y2 + 1.6, -3.35)

    p2_left_corridor(y2, x_gate=-10.6, x_start=-16.4, x_end=-5.0, z_front=-3.8, z_back=Z_P2_BACK)

    wallx(4.0, 6.2, y2, -3.8, H, 0.22)
    wall(8.4, y2, -3.8, 4.4, 1.15, 0.22, "brick")
    box(8.4, y2 + 1.18, -3.8, 4.5, 0.08, 0.34, "concrete", solid=True)
    box(8.4, y2 + 1.75, -3.8, 4.3, 1.05, 0.08, "glass", solid=True)
    wall(8.4, y2 + 2.28, -3.8, 4.4, H - 2.28, 0.22, "brick")
    label("VENTANILLA ESTADÍSTICA", 8.4, y2 + 2.45, -3.65)
    wallx(10.6, 12.0, y2, -3.8, H, 0.22)
    open_grille_arch(x=13.2, y=y2, z=-3.8, w=2.40, h_total=H)
    wallx(14.4, 18.2, y2, -3.8, H, 0.22)
    label("ESTADÍSTICA / ACECOM / CEC", 13.2, y2 + 2.6, -3.65)

    p2_right_corridor(y2, x_gate=13.2, x_start=6.4, x_end=18.8, z_front=-3.8, z_back=Z_P2_BACK)

    # Escaleras P2 -> P3
    u_stairs_z(-7.5, y2, CORE_Z0, H, dir_z=1, rail_up=-1, rail_down=+1)
    core(-7.5, y2, y3, rear=True)
    label("ESCALERA PISO 3", -7.5, y2 + 2.5, 3.7)

    u_stairs_z(11.0, y2, CORE_Z0, H, dir_z=1, rail_up=-1, rail_down=+1)
    core(11.0, y2, y3, rear=True)
    label("ESCALERA PISO 3", 11.0, y2 + 2.5, 3.7)

    # Pilotis bajo los voladizos de P2
    for (px, pz) in [(-14.475, 10.6), (-14.475, Z_OUT_P2 - 0.225), (-8.75, Z_OUT_P2 - 0.225), (-3.025, Z_OUT_P2 - 0.225),
                     (-3.025, 10.6), (-14.475, 3.4), (-14.475, -0.9),
                     (17.975, 10.6), (17.975, Z_OUT_P2 - 0.225), (12.25, Z_OUT_P2 - 0.225), (6.525, Z_OUT_P2 - 0.225),
                     (6.525, 10.6), (17.975, 3.4), (17.975, -0.9),
                     (-10.8, -3.575), (-7.5, -3.575), (4.2, -3.575), (14.0, -3.575),
                     (17.975, -3.575),
                     (-4.7, -3.9), (-0.45, -3.9), (3.8, -3.9),
                     (-4.7, -7.9), (-0.45, -7.9), (3.8, -7.9),
                     (-16.175, -11.0), (-16.175, -18.5), (-16.175, Z_P2_BACK + 0.225),
                     (-5.225, -11.0), (-5.225, -18.5), (-5.225, Z_P2_BACK + 0.225),
                     (6.625, -11.0), (6.625, -18.5), (6.625, Z_P2_BACK + 0.225),
                     (18.575, -11.0), (18.575, -18.5), (18.575, Z_P2_BACK + 0.225)]:
        pilotis(px, pz, y2)

    # =========================================================================
    # 4. TERCER PISO (y = 2H) + ESCALERAS HACIA EL CUARTO PISO
    # =========================================================================
    slab_rect(-14.7, -4.4, -3.8, 3.5, y3)
    slab_rect(7.9, 18.2, -3.8, 3.5, y3)
    slab_rect(-4.6, 8.1, -3.8, 1.25, y3)

    slab_rect(-10.0, -5.0, CORE_Z0, 5.5, y3)
    slab_rect(-14.7, -10.0, CORE_Z0, Z_OUT_P2, y3)
    slab_rect(-5.0, -2.8, 1.25, Z_OUT_P2, y3)
    slab_rect(-14.7, -2.8, CORE_Z1, Z_OUT_P2, y3)

    slab_rect(8.5, 13.5, CORE_Z0, 5.5, y3)
    slab_rect(6.3, 8.5, 1.25, Z_OUT_P2, y3)
    slab_rect(13.5, 18.2, CORE_Z0, Z_OUT_P2, y3)
    slab_rect(6.3, 18.2, CORE_Z1, Z_OUT_P2, y3)

    rail_x(-14.7, -0.1, Z_OUT_P2, y3, +1)
    rail_z(Z_OUT_P2, -14.7, -2.8, y3, -1)
    rail_x(-2.8, 1.25, Z_OUT_P2, y3, -1)
    rail_z(1.25, -2.8, 6.3, y3, -1)
    rail_x(6.3, 1.25, Z_OUT_P2, y3, +1)
    rail_z(Z_OUT_P2, 6.3, 18.2, y3, -1)
    rail_x(18.2, -0.1, Z_OUT_P2, y3, -1)

    rail_x(-10.0, 5.5, CORE_Z1, y3, -1)
    rail_x(-5.0, 5.5, CORE_Z1, y3, +1)
    rail_z(CORE_Z1, -10.0, -5.0, y3, +1)

    rail_x(8.5, 5.5, CORE_Z1, y3, -1)
    rail_x(13.5, 5.5, CORE_Z1, y3, +1)
    rail_z(CORE_Z1, 8.5, 13.5, y3, +1)

    wall(-14.7 + 0.225, y3, -1.95, 0.45, H, 3.7, "brick")
    wall(18.2 - 0.225, y3, -1.95, 0.45, H, 3.7, "brick")

    wallx(-14.7, -11.8, y3, -3.8, H, 0.22)
    open_grille_arch(x=-10.6, y=y3, z=-3.8, w=2.40, h_total=H)
    label("SALAS 1, 2, 3 Y 4", -10.6, y3 + 2.6, -3.65)

    wallx(-9.4, 12.0, y3, -3.8, H, 0.22)

    open_grille_arch(x=13.2, y=y3, z=-3.8, w=2.40, h_total=H)
    wallx(14.4, 18.2, y3, -3.8, H, 0.22)
    label("PASILLO SALA 5", 13.2, y3 + 2.6, -3.65)

    p3_corridors(y3)

    slab_rect(-16.4, -5.0, Z_P2_BACK, -3.8, y3, "concrete")
    slab_rect(6.4, 18.8, Z_P2_BACK, -3.8, y3, "concrete")

    # Escaleras P3 -> P4 (alineadas sobre P2 -> P3, sin techo encima en 4to piso)
    u_stairs_z(-7.5, y3, CORE_Z0, H, dir_z=1, rail_up=-1, rail_down=+1)
    core(-7.5, y3, y4, rear=True)
    label("ESCALERA PISO 4", -7.5, y3 + 2.5, 3.7)

    u_stairs_z(11.0, y3, CORE_Z0, H, dir_z=1, rail_up=-1, rail_down=+1)
    core(11.0, y3, y4, rear=True)
    label("ESCALERA PISO 4", 11.0, y3 + 2.5, 3.7)

    for sx in (-8.4, -7.1, -5.8, -1.5, 0.0, 1.5, 6.5, 8.0, 9.5):
        chair(sx, y3, -3.25)
    label("SILLAS", -7.1, y3 + 1.6, -3.35)
    label("SILLAS", 0.0, y3 + 1.6, -3.35)
    label("SILLAS", 8.0, y3 + 1.6, -3.35)
    label("PISO 3", -12.0, y3 + 2.4, 1.5)

    # =========================================================================
    # 5. CUARTO PISO (y = 3H) - SIN TECHO EN ESCALERAS, TECHO SOLO EN AULAS
    # =========================================================================
    # --- ALA IZQUIERDA (x = -14.7 .. -2.8, z = -3.8 .. Z_OUT_P2) ---
    slab_rect(-14.7, -2.8, -3.8, 3.5, y4)
    slab_rect(-10.0, -5.0, CORE_Z0, 5.5, y4)
    slab_rect(-14.7, -10.0, CORE_Z0, Z_OUT_P2, y4)
    slab_rect(-5.0, -2.8, CORE_Z0, Z_OUT_P2, y4)
    slab_rect(-14.7, -2.8, CORE_Z1, Z_OUT_P2, y4)

    rail_x(-14.7, -0.1, Z_OUT_P2, y4, +1)
    rail_z(Z_OUT_P2, -14.7, -2.8, y4, -1)
    rail_x(-2.8, -3.8, Z_OUT_P2, y4, -1)
    wallz(-3.8, CORE_Z0, -3.02, y4, H, 0.45, "concrete")
    rail_x(-10.0, 5.5, CORE_Z1, y4, -1)
    rail_x(-5.0, 5.5, CORE_Z1, y4, +1)
    rail_z(CORE_Z1, -10.0, -5.0, y4, +1)
    rail_z(5.5, -10.0, -7.5, y4, -1)

    wall(-14.7 + 0.225, y4, -1.95, 0.45, H, 3.7, "brick")
    wallx(-14.7, -11.8, y4, -3.8, H, 0.22)
    open_grille_arch(x=-10.6, y=y4, z=-3.8, w=2.40, h_total=H)
    wallx(-9.4, -2.8, y4, -3.8, H, 0.22)
    wallx(-17.50, -9.40, y4 + H, -3.80, 0.24, 0.24, "concrete")

    # --- ALA DERECHA (x = 6.3 .. 18.2, z = -3.8 .. Z_OUT_P2) ---
    slab_rect(6.3, 18.2, -3.8, 3.5, y4)
    slab_rect(8.5, 13.5, CORE_Z0, 5.5, y4)
    slab_rect(6.3, 8.5, CORE_Z0, Z_OUT_P2, y4)
    slab_rect(13.5, 18.2, CORE_Z0, Z_OUT_P2, y4)
    slab_rect(6.3, 18.2, CORE_Z1, Z_OUT_P2, y4)

    rail_x(6.3, -3.8, Z_OUT_P2, y4, +1)
    wallz(-3.8, CORE_Z0, 6.52, y4, H, 0.45, "concrete")
    rail_z(Z_OUT_P2, 6.3, 18.2, y4, -1)
    rail_x(18.2, -0.1, Z_OUT_P2, y4, -1)
    rail_x(8.5, 5.5, CORE_Z1, y4, -1)
    rail_x(13.5, 5.5, CORE_Z1, y4, +1)
    rail_z(CORE_Z1, 8.5, 13.5, y4, +1)
    rail_z(5.5, 8.5, 11.0, y4, -1)

    wall(18.2 - 0.225, y4, -1.95, 0.45, H, 3.7, "brick")
    wallx(6.3, 12.0, y4, -3.8, H, 0.22)
    open_grille_arch(x=13.2, y=y4, z=-3.8, w=2.40, h_total=H)
    wallx(14.4, 20.10, y4, -3.8, H, 0.22)
    wallx(6.30, 20.10, y4 + H, -3.80, 0.24, 0.24, "concrete")

    # Pabellones de aulas del Cuarto Piso (con su techo solo sobre las aulas y pizarras verdes)
    p4_corridors(y4)

    # Techos calzados sobre la extensión trasera de P3 no cubierta por P4
    slab_rect(-19.20, -3.20, -26.50, -3.80, y4, "concrete")
    slab_rect(12.00, 19.60, -21.50, -3.80, y4, "concrete")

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