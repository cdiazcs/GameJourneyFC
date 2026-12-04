"""Genera vídeo Y4M de prueba; solo lee las fotografías originales."""
import argparse
from pathlib import Path

import cv2
import numpy as np

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("output", type=Path)
args = parser.parse_args()
targets = Path(__file__).resolve().parents[1] / "public" / "targets"
frames = []
for name in ("fachada.jpg", "salon_r.jpg"):
    photo = cv2.imread(str(targets / name))
    if photo is None:
        raise SystemExit(f"No se pudo leer {name}")
    height, width = photo.shape[:2]
    ratio = min(600 / width, 440 / height)
    resized = cv2.resize(photo, (round(width * ratio), round(height * ratio)))
    canvas = np.full((480, 640, 3), 110, dtype=np.uint8)
    h, w = resized.shape[:2]
    canvas[(480-h)//2:(480-h)//2+h, (640-w)//2:(640-w)//2+w] = resized
    frames.append(canvas)
blank = np.full((480, 640, 3), 110, dtype=np.uint8)
sequence = [(blank, 1), (frames[0], 8), (blank, 2), (frames[1], 8), (blank, 2)]
args.output.parent.mkdir(parents=True, exist_ok=True)
with args.output.open("wb") as output:
    output.write(b"YUV4MPEG2 W640 H480 F5:1 Ip A1:1 C420jpeg\n")
    for frame, seconds in sequence:
        encoded = cv2.cvtColor(frame, cv2.COLOR_BGR2YUV_I420).tobytes()
        for _ in range(seconds * 5):
            output.write(b"FRAME\n")
            output.write(encoded)
print(f"Cámara SIMULADA: {args.output} ({args.output.stat().st_size} bytes)")
