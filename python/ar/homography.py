import cv2
import numpy as np

def estimate_homography(source, destination, min_inliers=12, threshold=3.0):
    source, destination = np.asarray(source,np.float32), np.asarray(destination,np.float32)
    if len(source) != len(destination) or len(source)<max(4,min_inliers):
        return None, None
    H, mask = cv2.findHomography(source, destination, cv2.RANSAC, threshold)
    if H is None or mask is None or not np.isfinite(H).all():
        return None, None
    mask = mask.ravel().astype(bool)
    if mask.sum()<min_inliers or mask.mean()<0.45:
        return None, None
    return H, mask

def project_corners(H, width, height):
    corners=np.float32([[0,0],[width-1,0],[width-1,height-1],[0,height-1]])
    return cv2.perspectiveTransform(corners[None],H)[0]

def plausible_quad(corners, frame_shape):
    if not np.isfinite(corners).all(): return False
    q=np.asarray(corners,np.float32)
    area=abs(cv2.contourArea(q))
    h,w=frame_shape[:2]
    return cv2.isContourConvex(q) and 0.003*w*h<area<1.5*w*h and np.all(q[:,0]>-w*.3) and np.all(q[:,0]<w*1.3) and np.all(q[:,1]>-h*.3) and np.all(q[:,1]<h*1.3)
