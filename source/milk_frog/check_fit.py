"""Compare the actual orthographic RGBA renders with the independently registered sheet."""
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT=Path(__file__).resolve().parents[2]
Q=ROOT/'verification'/'milk_frog'
manifest=json.loads((Q/'reference_manifest.json').read_text('utf-8'))

def bounds(mask):
    y,x=np.where(mask)
    return np.array([int(x.min()),int(y.min()),int(x.max()+1),int(y.max()+1)])

def xy_of_entry(rgb,rect,mode):
    x,y,w,h=rect;part=rgb[y:y+h,x:x+w].astype(float)
    luma=part@np.array([.2126,.7152,.0722])
    # The dark pupil core and mouth gap are distinct within these narrow source-registered ROIs.
    low=np.percentile(luma,12 if mode=='eye' else 7)
    mask=luma<(low+15 if mode=='eye' else low+19)
    count,labels,stats,centers=cv2.connectedComponentsWithStats(mask.astype('uint8'),8)
    if count<2:raise ValueError(f'No visible feature in {rect}')
    i=1+np.argmax(stats[1:,cv2.CC_STAT_AREA])
    cy,cx=np.where(labels==i)
    return np.array([float(cx.mean()+x),float(cy.mean()+y)])

def check():
    results={'views':{},'face_landmarks':{},'pass':True};panels=[]
    for k in ['front','left','right','back']:
        ref=np.asarray(Image.open(Q/(k+'_reference_mask.png')))>127
        im=np.asarray(Image.open(Q/(k+'_preview.png')).convert('RGBA'))
        render=im[:,:,3]>127
        if k=='front':
            Image.fromarray(render.astype('uint8')*255).save(Q/'front_render_mask.png')
        rb,mb=bounds(ref),bounds(render);iou=float((ref&render).sum()/(ref|render).sum())
        center=float(np.linalg.norm((rb[:2]+rb[2:]-mb[:2]-mb[2:])/2))
        mini=manifest['gates']['front_iou' if k=='front' else 'back_iou' if k=='back' else 'profile_iou']
        passed=bool(iou>=mini and center<=6 and max(abs((rb[2:]-rb[:2])-(mb[2:]-mb[:2])))<=14)
        results['views'][k]={'iou':round(iou,5),'bbox_center_delta_px':round(center,3),
            'reference_bbox':rb.tolist(),'render_bbox':mb.tolist(),'pass':passed}
        results['pass'] &= passed
        overlay=np.full((*ref.shape,3),250,dtype='uint8')
        overlay[ref&render]=[74,80,67];overlay[ref&~render]=[208,117,85];overlay[render&~ref]=[67,172,188]
        Image.fromarray(overlay).save(Q/(k+'_overlay_reference.png'))
        if k=='front':
            raw=np.asarray(Image.open(Q/'front_reference.png').convert('RGB'));x0,y0,*_=manifest['views'][k]['crop']
            alpha=im[:,:,3:4].astype(float)/255
            flat=(im[:,:,:3]*alpha+255*(1-alpha)).astype('uint8')
            for key,(x,y,w,h),mode in [('pupil_R',(257,120,39,44),'eye'),('pupil_L',(344,120,38,44),'eye'),
                                      ('mouth',(286,168,69,14),'mouth')]:
                rect=(x-x0,y-y0,w,h)
                a=xy_of_entry(raw,rect,mode);b=xy_of_entry(flat,rect,mode)
                err=float(np.linalg.norm(a-b));results['face_landmarks'][key]={
                  'reference_xy_sheet':(a+[x0,y0]).round(2).tolist(),'render_xy_sheet':(b+[x0,y0]).round(2).tolist(),
                  'error_px':round(err,3),'pass':err<=manifest['gates']['feature_error_px']}
                results['pass'] &= err<=manifest['gates']['feature_error_px']
        original=Image.open(Q/(k+'_reference.png')).convert('RGB')
        shown=Image.new('RGB',original.size,(247,246,241));layer=Image.fromarray(im);shown.paste(layer,mask=layer.getchannel('A'))
        panels.append((original,shown,Image.fromarray(overlay)))
    sheet=Image.new('RGB',(4*252,3*324),(245,245,240))
    for i,triplet in enumerate(panels):
        for j,view in enumerate(triplet):
            view.thumbnail((248,322));sheet.paste(view,(i*252+(252-view.width)//2,j*324))
    sheet.save(Q/'comparison.jpg',quality=90)
    (Q/'front_mask_validation.json').write_text(json.dumps(results,ensure_ascii=False,indent=2),'utf-8')
    print(json.dumps(results,ensure_ascii=False,indent=1))
    return results
if __name__=='__main__':check()
