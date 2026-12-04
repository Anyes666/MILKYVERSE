"""Register the six panels of the supplied turnaround, preserving their aspect ratios."""
import json
import shutil
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'verification'
SHEET = ROOT / 'source' / 'reference.jpg'
PANELS = {
    'front': (40, 15, 508, 500), 'back': (505, 15, 955, 500),
    'left': (975, 15, 1380, 500), 'right': (95, 545, 465, 994),
    'top': (485, 603, 930, 957), 'bottom': (936, 593, 1372, 957),
}


def save_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding='utf-8')


def analyze():
    OUT.mkdir(exist_ok=True)
    masks = OUT / 'masks'
    masks.mkdir(exist_ok=True)
    im = np.asarray(Image.open(SHEET).convert('RGB'))
    metrics = {}
    for name, (x0, y0, x1, y1) in PANELS.items():
        crop = im[y0:y1, x0:x1]
        r, g, b = np.moveaxis(crop.astype('int16'), -1, 0)
        mask = ((r - b > 43) & (g - b > 26) | (np.max(crop, axis=2) < 100)).astype('uint8')
        count, labels, stats, _ = cv2.connectedComponentsWithStats(mask)
        label = 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])
        mask = np.uint8(labels == label) * 255
        # Small isolated cavities can arise in nearly black eye pixels.
        n, cs, sizes, _ = cv2.connectedComponentsWithStats(255 - mask)
        for i in range(1, n):
            if sizes[i, cv2.CC_STAT_AREA] < 80:
                mask[cs == i] = 255
        xx, yy, w, h, area = map(int, stats[label])
        Image.fromarray(mask).save(masks / f'{name}.png')
        metrics[name] = {'crop': list(PANELS[name]), 'bbox_sheet': [x0+xx, y0+yy, w, h],
                         'pixel_area': int(np.count_nonzero(mask))}
    front = im[108:196, 187:380]
    Image.fromarray(front).resize((772,352)).save(OUT / 'face-study.png')
    dark = (im.max(axis=2) < 70).astype('uint8')
    eyes = []
    for x0, x1 in [(195,245), (320,368)]:
        yy, xx = np.where(dark[115:151,x0:x1])
        eyes.append([round(x0+float(xx.mean()),2), round(115+float(yy.mean()),2)])
    metrics['face'] = {'pupil_centers_sheet_px': eyes, 'mouth_center_sheet_px': [282, 188],
                       'mouth_endpoints_sheet_px': [[255,190], [309,190]]}
    save_json(OUT / 'registration.json', metrics)
    save_json(OUT / 'reference_manifest.json', {
        'source_files': ['source/reference.jpg'], 'primary_view': 'front',
        'roles': list(PANELS), 'expected_primary_parts': {'count':5,'labels':['body','left_arm','right_arm','left_foot','right_foot']},
        'facial_features': ['two slanted recessed eyes with black pupils','short frowning mouth'],
        'coordinate_contract': 'The original FRONT panel defines X and height. The LEFT SIDE panel faces right. The TOP panel faces down. One isotropic scale per printed panel.',
        'surface_assumption': 'Matte yellow vinyl-like finish. Fine surface texture and concealed attachment shapes are inferred.',
        'validation_thresholds': {'front_iou_min':0.94,'other_view_iou_min':0.90,'front_center_tolerance_px':6,'pupil_center_tolerance_px':6,'mouth_center_tolerance_px':4},
    })
    print(json.dumps(metrics,ensure_ascii=False))


if __name__ == '__main__':
    if len(sys.argv)>1:
        shutil.copyfile(sys.argv[1], SHEET)
    analyze()
