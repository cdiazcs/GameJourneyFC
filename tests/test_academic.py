import sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'python'))
import numpy as np
from transformations import model,normal_matrix
from geometry import cylinder
from lsystem import branches
from perspective import rectify
class Academic(unittest.TestCase):
    def test_model(self):
        m=model([2,3,4],[2,3,4],np.pi/2)
        np.testing.assert_allclose(m@[1,0,0,1],[2,3,2,1],atol=1e-8)
    def test_normal(self):
        m=model([1,2,3],[2,3,4],.5);self.assertAlmostEqual(np.dot(normal_matrix(m)@[1,0,0],m[:3,:3]@[0,1,0]),0)
    def test_cylinder(self):
        m=cylinder(12);p=np.array(m['positions']).reshape(-1,3);n=np.array(m['normals']).reshape(-1,3)
        self.assertEqual(len(m['indices']),144)
        for a,b,c in np.array(m['indices']).reshape(-1,3): self.assertGreater(np.dot(np.cross(p[b]-p[a],p[c]-p[a]),n[a]),0)
    def test_lsystem(self): self.assertEqual(len(branches(2)),25)
    def test_rectify(self):
        image=np.full((20,20,3),100,np.uint8);out=rectify(image,[[0,0],[19,0],[19,19],[0,19]],10,10);self.assertEqual(out.shape,(10,10,3));self.assertTrue(np.all(out==100))
