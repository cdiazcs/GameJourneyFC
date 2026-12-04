import unittest
from pathlib import Path
import cv2
import numpy as np
from python.ar.feature_detector import FeatureDetector
from python.ar.image_matcher import match_features
from python.ar.homography import estimate_homography,project_corners,plausible_quad
from python.ar.pose_estimation import estimate_pose,plane_points,approximate_intrinsics
from python.ar.demo_ar import recognize

class ARTests(unittest.TestCase):
    def test_binary_descriptors(self):
        root=Path(__file__).resolve().parents[1]/'web/public/targets'
        keypoints,descriptors=FeatureDetector().detect(cv2.imread(str(root/'fachada.jpg')))
        self.assertEqual(descriptors.dtype,np.uint8)
        self.assertEqual(descriptors.shape,(len(keypoints),32))
    def test_hamming_matching_and_unique_observations(self):
        reference=np.array([np.zeros(32,np.uint8),np.zeros(32,np.uint8),np.full(32,255,np.uint8)])
        observed=np.array([np.zeros(32,np.uint8),np.ones(32,np.uint8),np.full(32,255,np.uint8),np.full(32,254,np.uint8)])
        matches=match_features(reference,observed)
        self.assertEqual(len(matches),2)
        self.assertEqual(len({item.trainIdx for item in matches}),2)
        self.assertTrue(all(item.distance==0 for item in matches))
    def test_empty_image(self):
        detector=FeatureDetector()
        for image in [None,np.zeros((0,0,3),np.uint8)]:
            with self.assertRaises(ValueError):detector.detect(image)
    def test_repeated_recognition_after_loss(self):
        detector=FeatureDetector();root=Path(__file__).resolve().parents[1]/'web/public/targets';targets=[]
        for name in ['fachada','salon_r']:
            image=cv2.imread(str(root/f'{name}.jpg'));points,descriptors=detector.detect(image);targets.append((name,image,points,descriptors))
        before=targets[0][3].copy()
        for _ in range(2):
            result=recognize(targets[0][1],detector,targets);self.assertIsNotNone(result);self.assertEqual(result[1],'fachada')
            self.assertIsNone(recognize(np.zeros((480,640,3),np.uint8),detector,targets))
        np.testing.assert_array_equal(before,targets[0][3])
    def test_homography_outliers(self):
        rng=np.random.default_rng(2); a=rng.uniform(0,200,(40,2)).astype(np.float32)
        true=np.array([[1.1,.1,50],[.04,.9,40],[.0002,.0001,1]])
        b=cv2.perspectiveTransform(a[None],true)[0];b[:8]+=100
        H,mask=estimate_homography(a,b);self.assertIsNotNone(H);self.assertGreaterEqual(mask.sum(),30)
        np.testing.assert_allclose(project_corners(H,200,180),project_corners(true,200,180),atol=.1)
    def test_insufficient_matches(self):
        self.assertEqual(match_features(None,None),[]);self.assertIsNone(estimate_homography(np.zeros((3,2)),np.zeros((3,2)))[0])
    def test_invalid_quad(self):
        self.assertFalse(plausible_quad(np.array([[0,0],[10,10],[0,10],[10,0]],np.float32),(480,640)))
    def test_pose(self):
        K=approximate_intrinsics(640,480);obj=plane_points(1,.7);r=np.array([.2,-.15,.04]);t=np.array([.1,.02,3.]);q,_=cv2.projectPoints(obj,r,t,K,np.zeros(5));res=estimate_pose(q.reshape(-1,2),1,.7,K);self.assertIsNotNone(res);self.assertLess(res[2],.001);np.testing.assert_allclose(res[1].ravel(),t,atol=1e-4)
    def test_real_targets(self):
        det=FeatureDetector();targets=[];root=Path(__file__).resolve().parents[1]/'web/public/targets'
        for name in ['fachada','salon_r']:
            im=cv2.imread(str(root/f'{name}.jpg'));kp,desc=det.detect(im);self.assertGreater(len(kp),100);targets.append((name,im,kp,desc))
        for name,im,_,_ in targets:
            h,w=im.shape[:2];a=np.float32([[0,0],[w-1,0],[w-1,h-1],[0,h-1]]);b=np.float32([[105,80],[540,115],[505,620],[75,565]])
            frame=cv2.warpPerspective(im,cv2.getPerspectiveTransform(a,b),(640,700)); result=recognize(frame,det,targets);self.assertIsNotNone(result,name);self.assertEqual(result[1],name)
        self.assertIsNone(recognize(np.zeros((480,640,3),np.uint8),det,targets))
if __name__=='__main__':unittest.main()
