"""Register the supplied design sheet on the standing height of each view."""
from pathlib import Path
import json
import cv2
import numpy as np
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
QA = ROOT / 'verification' / 'milk_mouse'
QA.mkdir(parents=True, exist_ok=True)
SHEET = Path(__file__).with_name('design-sheet.png')
VIEWS = {
    'front': ((570,73,735,279),652.0,275.5,198.0),
    'side': ((939,60,1109,280),1002.0,276.3,212.0),
    'back': ((1338,65,1513,281),1425.0,275.7,204.0),
}
parts = ['head_and_trunk','ear.L','ear.R','eye.L','eye.R','mouth','incisor.L','incisor.R',
         'arm_and_paw.L','arm_and_paw.R','foot.L','foot.R','tail']
manifest = {
    'sources': [{'file':SHEET.name,'role':'standard views, standing shape, face, belly, base palette'}] +
               [{'file':name+'.jpg','role':role} for name,role in [
                   ('096e40a3656eead674422ecd7cc72080','smile, two incisors and body finish'),
                   ('57c254afb7dd68dcaf69448acd95fc5b','front eye and ear anatomy'),
                   ('56863e42a1284ccb3bace7e947bec489','ear depth, paw gesture and belly coloration')]],
    'primary_view':'front','structural_parts':parts,'expected_part_count':len(parts),
    'user_revision':{'source':'codex-clipboard-bf2193de-0755-4c5c-8061-69e984263d58.png',
                     'requirement':'Smooth cheek directly below each eye; remove the two marked raised bands.'},
    'validation_thresholds':{'front_mask_iou_min':.90,'center_tolerance_px_at_512':6,
                             'face_landmarks_tolerance_px_at_512':11,'part_count_exact':True},
    'registration':{k:dict(crop=v[0],axis_x=v[1],ground_y=v[2],height_px=v[3]) for k,v in VIEWS.items()},
    'camera':'Front faces -Y; X is character left; Z up. Foot contact is Z=0. Nominal height is one metre. Orthographic span 1.28 at 512 px.',
    'view_notes':'The sheet depicts a slight change in ear orientation, feet and perspective from view to view. Use the standing front as the size anchor; the side supplies body depth and tail profile. No top reference is present.',
}
def save_image(name, arr):
    Image.fromarray(arr).save(QA/name)

def main():
    (QA/'reference_manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
    sheet = np.array(Image.open(SHEET).convert('RGB'))
    cards = []
    for key,(rect,center,ground,height) in VIEWS.items():
        x,y,r,b = rect
        rgb=sheet[y:b,x:r]
        hsv=cv2.cvtColor(rgb,cv2.COLOR_RGB2HSV)
        # Isolate painted yellow/green, then fill interior holes including the black pupils.
        fg=np.uint8(((hsv[:,:,1]>57)&(hsv[:,:,0]<90)))*255
        contours,_=cv2.findContours(fg,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
        mask=np.zeros_like(fg)
        cv2.drawContours(mask,[max(contours,key=cv2.contourArea)],-1,255,cv2.FILLED)
        scale=400/height
        M=np.float32([[scale,0,256-(center-x)*scale],[0,scale,456-(ground-y)*scale]])
        registered=cv2.warpAffine(rgb,M,(512,512),flags=cv2.INTER_CUBIC,borderValue=(255,253,248))
        regmask=cv2.warpAffine(mask,M,(512,512),flags=cv2.INTER_NEAREST)
        save_image(key+'_reference.png',registered)
        save_image(key+'_reference_mask.png',regmask)
        rows={}
        for h in [.025,.05,.1,.15,.20,.25,.30,.35,.40,.45,.50,.55,.60,.62,.65,.70,.73,.75,.78,.80,.83,.85,.88,.90,.95]:
            inds=np.where(mask[np.clip(round(ground-y-h*height),0,len(mask)-1)]>0)[0]
            runs=np.split(inds,np.where(np.diff(inds)>1)[0]+1)
            rows[str(h)]=[[round((s[0]+x-center)/height,3),round((s[-1]+x-center)/height,3)] for s in runs if len(s)]
        print(key,json.dumps(rows))
        cards.append(Image.fromarray(registered).resize((376,376)))
    study=Image.new('RGB',(len(cards)*376,376),'white')
    for i,c in enumerate(cards): study.paste(c,(i*376,0))
    study.save(QA/'reference_views.jpg',quality=94)

if __name__=='__main__':
    main()
