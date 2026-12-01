import cv2
import numpy as np

def plane_points(width, height):
    return np.array([[-width/2,-height/2,0],[width/2,-height/2,0],[width/2,height/2,0],[-width/2,height/2,0]], np.float64)

def approximate_intrinsics(width,height):
    f=float(max(width,height))
    return np.array([[f,0,width/2],[0,f,height/2],[0,0,1]],np.float64)

def estimate_pose(corners, width, height, K, distortion=None):
    distortion=np.zeros(5) if distortion is None else distortion
    obj=plane_points(width,height)
    ok,rvec,tvec=cv2.solvePnP(obj,np.asarray(corners,np.float64),K,distortion,flags=cv2.SOLVEPNP_IPPE)
    if not ok or not np.isfinite(tvec).all() or tvec[2,0]<=0: return None
    projected,_=cv2.projectPoints(obj,rvec,tvec,K,distortion)
    error=np.sqrt(np.mean(np.sum((projected.reshape(-1,2)-corners)**2,axis=1)))
    if error>12: return None
    return rvec,tvec,float(error)
