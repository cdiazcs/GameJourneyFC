import cv2
import numpy as np

def match_features(reference, observed, ratio=0.75):
    if reference is None or observed is None or len(observed) < 2:
        return []
    pairs = cv2.BFMatcher(cv2.NORM_HAMMING).knnMatch(reference, observed, k=2)
    good = [p[0] for p in pairs if len(p)==2 and p[0].distance < ratio*p[1].distance]
    # Evitar varias correspondencias con un mismo punto observado.
    unique = {}
    for m in sorted(good, key=lambda m:m.distance):
        unique.setdefault(m.trainIdx, m)
    return list(unique.values())

def correspondence_points(k1, k2, matches):
    return (np.float32([k1[m.queryIdx].pt for m in matches]),
            np.float32([k2[m.trainIdx].pt for m in matches]))
