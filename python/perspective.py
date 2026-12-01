"""Recorta una superficie plana por homografía. Esquinas TL TR BR BL en píxeles."""
import argparse, cv2, numpy as np

def rectify(image, corners, width=512, height=512):
    source=np.asarray(corners,dtype=np.float32).reshape(4,2)
    target=np.float32([[0,0],[width-1,0],[width-1,height-1],[0,height-1]])
    return cv2.warpPerspective(image,cv2.getPerspectiveTransform(source,target),(width,height))
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('input');p.add_argument('output');p.add_argument('corners',type=float,nargs=8);a=p.parse_args();im=cv2.imread(a.input)
    if im is None: raise SystemExit('Imagen no encontrada')
    if not cv2.imwrite(a.output,rectify(im,a.corners)):raise SystemExit('No se pudo guardar')
