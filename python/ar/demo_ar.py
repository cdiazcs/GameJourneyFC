"""Demo local académica. Ejecutar: python -m python.ar.demo_ar [--camera 0]."""
import argparse
from pathlib import Path
import cv2
import numpy as np
from .feature_detector import FeatureDetector
from .image_matcher import match_features, correspondence_points
from .homography import estimate_homography, project_corners, plausible_quad
from .pose_estimation import approximate_intrinsics, estimate_pose, plane_points

ROOT=Path(__file__).resolve().parents[2]

def recognize(frame, detector, targets):
    kp,desc=detector.detect(frame)
    results=[]
    for name,im,rkp,rd in targets:
        matches=match_features(rd,desc)
        a,b=correspondence_points(rkp,kp,matches)
        H,mask=estimate_homography(a,b)
        if H is None: continue
        h,w=im.shape[:2]; q=project_corners(H,w,h)
        if plausible_quad(q,frame.shape): results.append((int(mask.sum()),name,q,w,h))
    return max(results,key=lambda r:r[0],default=None)

def main():
    p=argparse.ArgumentParser(); p.add_argument('--camera',type=int,default=0); p.add_argument('--calibration',type=Path,help='NPZ con K, distortion, width, height'); args=p.parse_args()
    det=FeatureDetector(); targets=[]
    for name in ['fachada','salon_r']:
        im=cv2.imread(str(ROOT/'web/public/targets'/f'{name}.jpg')); kp,desc=det.detect(im); targets.append((name,im,kp,desc))
    cap=cv2.VideoCapture(args.camera)
    if not cap.isOpened(): raise SystemExit('No se pudo abrir la cámara')
    cal=np.load(args.calibration) if args.calibration else None
    try:
        while True:
            ok,frame=cap.read()
            if not ok: break
            h,w=frame.shape[:2]; K=approximate_intrinsics(w,h); D=np.zeros(5)
            if cal is not None:
                K=cal['K'].copy(); K[0,:]*=w/float(cal['width']); K[1,:]*=h/float(cal['height']); D=cal['distortion']
            result=recognize(frame,det,targets)
            status='Buscando imagen'
            if result:
                count,name,q,tw,th=result; status=f'{name}: {count} inliers'; cv2.polylines(frame,[q.astype(np.int32)],True,(0,255,0),2)
                pose=estimate_pose(q,1,th/tw,K,D)
                if pose:
                    r,t,error=pose; base=plane_points(.55,.55*th/tw); top=base.copy(); top[:,2]=-.45
                    pts,_=cv2.projectPoints(np.vstack([base,top]),r,t,K,D); pts=pts.reshape(-1,2).astype(int)
                    for a,b in [(0,1),(1,2),(2,3),(3,0),(4,5),(5,6),(6,7),(7,4),(0,4),(1,5),(2,6),(3,7)]: cv2.line(frame,tuple(pts[a]),tuple(pts[b]),(0,220,255),2)
                    status+=f' | error {error:.1f}px'
            cv2.putText(frame,status,(12,30),cv2.FONT_HERSHEY_SIMPLEX,.65,(0,255,0),2)
            cv2.imshow('UNI AR - ESC para salir',frame)
            if cv2.waitKey(1)&255 in (27,ord('q')): break
    finally:
        cap.release(); cv2.destroyAllWindows()
if __name__=='__main__': main()
