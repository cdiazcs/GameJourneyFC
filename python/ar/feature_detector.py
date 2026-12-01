import cv2
import numpy as np

class FeatureDetector:
    def __init__(self, nfeatures=1800):
        self.orb = cv2.ORB_create(nfeatures=nfeatures)

    def detect(self, image):
        if image is None or image.size == 0:
            raise ValueError('Imagen vacía')
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if image.ndim == 3 else image
        return self.orb.detectAndCompute(gray, None)
