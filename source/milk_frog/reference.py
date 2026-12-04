"""Register the supplied turnaround with one scale per view and retain its raw measurements."""
import json
import shutil
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = Path(__file__).resolve().parent
QA = ROOT / 'verification' / 'milk_frog'
QA.mkdir(parents=True, exist_ok=True)
TEMP = Path.home() / 'AppData/Local/Temp'
for file, name in [('codex-clipboard-3d4430df-4c29-4b02-bab2-0a363c55028b.png', 'turnaround.png'),
                   ('codex-clipboard-f0d20e3a-0f4a-4afc-b588-955aa6994d88.png', 'gesture.png')]:
    if not (SRC / name).exists():
        shutil.copy2(TEMP / file, SRC / name)
sheet = np.asarray(Image.open(SRC / 'turnaround.png').convert('RGB'))
panels = {'front': (158, 88, 476, 522), 'left': (554, 88, 871, 522), 'right': (958, 88, 1262, 522),
          'back': (158, 580, 475, 1015), 'three_front': (552, 580, 875, 1019), 'three_back': (953, 580, 1265, 1018)}
report = {}
for name, (x0, y0, x1, y1) in panels.items():
    rgb = sheet[y0:y1, x0:x1]
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
    r, g, b = rgb.transpose(2,0,1).astype(int)
    # Hue and saturation remove printed guidelines and soft ground shadows.
    mask = (r-b > 27) & (hsv[:,:,1] > 48) & (hsv[:,:,2] > 43)
    contours, _ = cv2.findContours(mask.astype('uint8'), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    largest = max(contours, key=cv2.contourArea)
    mask = cv2.drawContours(np.zeros(mask.shape, np.uint8), [largest], -1, 255, -1)
    x,y,w,h = cv2.boundingRect(largest)
    # Use the extremal bounds in pixel-edge coordinates, centered on the front midline.
    ys = np.arange(y,y+h)
    edges = [[int(line[0])+x0, int(line[-1])+x0] for yy in ys if (line:=np.flatnonzero(mask[yy])).size]
    report[name] = {'crop':panels[name], 'bbox':[x+x0,y+y0,w,h], 'rows_l_r':edges}
    Image.fromarray(mask).save(QA/(name+'_reference_mask.png'))
    Image.fromarray(rgb).save(QA/(name+'_reference.png'))
ref = {'sources': {'turnaround':'source/milk_frog/turnaround.png', 'gesture':'source/milk_frog/gesture.png'},
       'primary_view':'front','profile':'left','gesture_role':'movement and joint flexion only',
       'units':'Feet at z=0. Height normalized to 1 m in Blender. Front faces -Y, character left +X.',
       'parts':['continuous pear-shaped trunk and head','two arms, four visible digits per hand',
                'two short legs, three toes per foot','two outward facing green eyes','short mouth slit','cream belly'],
       'landmarks':{'pupil_R':[273,141],'pupil_L':[365,141],'mouth':[319,174]},
       'gates':{'front_iou':.90,'profile_iou':.88,'back_iou':.89,'feature_error_px':9},
       'views':report}
(QA/'reference_manifest.json').write_text(json.dumps(ref,ensure_ascii=False,indent=1),'utf-8')
for k,(x0,y0,x1,y1) in panels.items():
    print(k,report[k]['bbox'])
for yp in [106,110,120,130,140,150,160,174,185,195,210,225,240,250,260,270,280,290,305,320,335,345,355,370,385,400,415,430,440,447,455,465,475,483,490,500,505,509]:
    print(yp,*[(v:=report[k])['rows_l_r'][yp-v['bbox'][1]] if 0<=yp-report[k]['bbox'][1]<report[k]['bbox'][3] else None for k in ['front','left','right']])
for name,box in {'face':(235,100,400,210),'hands':(183,242,453,380),'feet':(203,422,430,518),'side':(580,97,844,520)}.items():
    im=Image.fromarray(sheet).crop(box)
    im.resize((im.width*2,im.height*2)).save(QA/(name+'_detail.png'))
