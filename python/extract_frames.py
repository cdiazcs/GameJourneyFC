import argparse, cv2
from pathlib import Path

def extract(video, output, rate=2):
    cap=cv2.VideoCapture(str(video));output=Path(output);output.mkdir(parents=True,exist_ok=True)
    fps=cap.get(cv2.CAP_PROP_FPS)
    if not cap.isOpened() or fps<=0 or rate<=0:raise ValueError('Video o frecuencia inválidos')
    step=max(1,round(fps/rate));i=n=0
    try:
        while True:
            ok,frame=cap.read()
            if not ok:break
            if i%step==0:
                if not cv2.imwrite(str(output/f'frame_{i:06d}.jpg'),frame):raise IOError('No se pudo guardar')
                n+=1
            i+=1
    finally:cap.release()
    return n
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('video');p.add_argument('output');p.add_argument('--rate',type=float,default=2);a=p.parse_args();print(extract(a.video,a.output,a.rate),'fotogramas')
