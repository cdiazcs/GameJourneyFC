import sys,unittest,json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/'python'))
from geometry import cube
from building_generator import generate
class Tests(unittest.TestCase):
    def test_cube(self):
        m=cube();self.assertEqual(len(m['positions']),72);self.assertEqual(len(m['indices']),36);self.assertLess(max(m['indices']),24)
    def test_building(self):
        d=generate(json.loads((ROOT/'data/building.json').read_text()));self.assertTrue(all(min(o['size'])>0 for o in d['objects']));self.assertTrue(all(any(l['text']==f'PISO {i}' for l in d['labels']) for i in range(1,5)));self.assertEqual(sum(o['material']=='stairs' and o['walk'] for o in d['objects']),60)
    def test_stair_connection(self):
        d=generate(json.loads((ROOT/'data/building.json').read_text()));stairs=[o for o in d['objects'] if o['material']=='stairs'];self.assertAlmostEqual(stairs[-1]['position'][1]+.1,10.2)
if __name__=='__main__':unittest.main()
