"""Informe y figuras reproducibles sin cámara: python -m python.ar.analyze_targets."""
import argparse
import hashlib
import json
from pathlib import Path

import cv2
import numpy as np

from .feature_detector import FeatureDetector
from .image_matcher import match_features, correspondence_points
from .homography import estimate_homography
from .demo_ar import recognize

ROOT = Path(__file__).resolve().parents[2]


def analyze(output):
    cv2.setRNGSeed(42)
    output.mkdir(parents=True, exist_ok=True)
    detector = FeatureDetector()
    targets = []
    for name in ['fachada', 'salon_r']:
        path = ROOT / 'web/public/targets' / (name + '.jpg')
        image = cv2.imread(str(path))
        keypoints, descriptors = detector.detect(image)
        targets.append((name, image, keypoints, descriptors))
    report = {'opencv': cv2.__version__, 'numpy': np.__version__, 'seed': 42,
              'kind': 'synthetic-perspective-without-camera', 'targets': []}
    for name, image, keypoints, descriptors in targets:
        height, width = image.shape[:2]
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        cells = np.zeros((6, 6), np.int32)
        for point in keypoints:
            cells[min(5, int(point.pt[1] * 6 / height)), min(5, int(point.pt[0] * 6 / width))] += 1
        src = np.float32([[0, 0], [width-1, 0], [width-1, height-1], [0, height-1]])
        dst = np.float32([[105, 80], [540, 115], [505, 620], [75, 565]])
        frame = cv2.warpPerspective(image, cv2.getPerspectiveTransform(src, dst), (640, 700))
        observed, observed_descriptors = detector.detect(frame)
        matches = match_features(descriptors, observed_descriptors)
        source, destination = correspondence_points(keypoints, observed, matches)
        homography, mask = estimate_homography(source, destination)
        if homography is None:
            raise RuntimeError('No se encontró homografía para ' + name)
        classification = recognize(frame, detector, targets)
        if classification is None or classification[1] != name:
            raise RuntimeError('Clasificación incorrecta en la prueba sintética: ' + name)
        inliers = [match for match, valid in zip(matches, mask) if valid]
        features = cv2.drawKeypoints(image, keypoints, None, color=(60, 220, 80))
        correspondence = cv2.drawMatches(image, keypoints, frame, observed,
                                         sorted(inliers, key=lambda item: item.distance)[:40], None,
                                         flags=cv2.DrawMatchesFlags_NOT_DRAW_SINGLE_POINTS)
        for suffix, figure in [('features', features), ('matches', correspondence), ('warp', frame)]:
            if not cv2.imwrite(str(output / (name + '-' + suffix + '.jpg')), figure):
                raise RuntimeError('No se pudo guardar la figura ' + name)
        report['targets'].append({
            'file': name + '.jpg', 'sha256': hashlib.sha256((ROOT / 'web/public/targets' / (name + '.jpg')).read_bytes()).hexdigest(),
            'width': width, 'height': height, 'gray_stddev': float(gray.std()),
            'laplacian_variance': float(cv2.Laplacian(gray, cv2.CV_64F).var()),
            'orb_keypoints': len(keypoints), 'grid_6x6': cells.tolist(),
            'occupied_cells': int(np.count_nonzero(cells)), 'grid_cells': 36,
            'matches': len(matches), 'inliers': len(inliers),
            'inlier_ratio': len(inliers) / max(1, len(matches)), 'recognized': classification[1]
        })
    (output / 'analysis.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=ROOT / 'docs/ar-analysis')
    args = parser.parse_args()
    print(json.dumps(analyze(args.output), indent=2))


if __name__ == '__main__':
    main()
