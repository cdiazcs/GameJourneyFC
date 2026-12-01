"""Extrae una región de ladrillo de la fotografía original (requiere Pillow)."""
import sys
from pathlib import Path
from zipfile import ZipFile
from io import BytesIO
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
with ZipFile(sys.argv[1]) as z:
    name=next(n for n in z.namelist() if '5.05.42' in n and n.lower().endswith('.jpeg'))
    im=Image.open(BytesIO(z.read(name))).convert('RGB')
    w,h=im.size
    im=im.crop((int(w*.20),int(h*.39),int(w*.83),int(h*.58)))
    im.resize((512,256),Image.Resampling.LANCZOS).save(ROOT/'web/public/textures/brick.jpg',quality=90)
    print('Textura extraída:',name)
