"""Compare the rendered transparent asset against independently registered source panels."""
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

QA=Path(__file__).resolve().parents[2]/"verification"/"milk_egg"
manifest=json.loads((QA/"reference_manifest.json").read_text("utf-8"))
gates=manifest["thresholds"];report={"passed":True,"views":{}}
def box(mask):
    y,x=np.where(mask)
    return np.array([x.min(),y.min(),x.max()+1,y.max()+1],int)
def center(b):return .5*(b[:2]+b[2:])
def error(a,b):return float(np.linalg.norm(a-b))

for view in ["front","side","back"]:
    src=np.array(Image.open(QA/(view+"_reference_mask.png")))>127
    image=np.array(Image.open(QA/(view+"_preview.png")).convert("RGBA"))
    mask=image[:,:,3]>=128
    assert src.shape==mask.shape
    ref,ren=box(src),box(mask);iou=(src&mask).sum()/(src|mask).sum()
    delta=error(center(ref),center(ren))
    ok=bool(iou>=gates[view+"_iou_min"] and delta<=gates["bbox_center_error_px_max"])
    report["views"][view]={"iou":round(iou,5),"bbox_center_error_px":round(delta,3),
                           "source_bbox":ref.tolist(),"render_bbox":ren.tolist(),"passed":ok}
    report["passed"] &= ok
    overlay=np.full(src.shape+(3,),249,np.uint8)
    overlay[src&mask]=(93,99,86);overlay[src&~mask]=(218,137,60);overlay[mask&~src]=(61,154,180)
    Image.fromarray(overlay).save(QA/(view+"_overlay_reference.png"))
    if view!="front":continue
    x0,y0,*_=manifest["views"][view]["crop"];r,g,b=image[:,:,:3].astype(float).transpose(2,0,1)
    yy,xx=np.indices(r.shape)
    eye_band=(yy+y0>49)&(yy+y0<95)&(xx+x0>92)&(xx+x0<219)&mask
    eyes=(((g>r+3)&(g>1.17*b))|((r<80)&(g<85)&(b<70)))&eye_band
    cc,_=cv2.findContours(eyes.astype("uint8"),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
    blobs=sorted([cv2.boundingRect(c) for c in cc if cv2.contourArea(c)>80])
    eye_centers=np.array([[x0+x+(w-1)/2,y0+y+(h-1)/2] for x,y,w,h in blobs])
    expected=np.array(manifest["views"][view]["eye_bboxes_centers_wh"])[:,:2]
    errors=[error(l,r) for l,r in zip(eye_centers,expected)]
    mouth=(xx+x0>121)&(xx+x0<190)&(yy+y0>90)&(yy+y0<107)&(g<145)&(r<206)&(b<100)&mask
    mouth_box=box(mouth)+np.array([x0,y0,x0,y0])
    mouth_error=error(center(mouth_box),center(np.array(manifest["views"][view]["mouth_bbox"])+[0,0,1,1]))
    dark=(r<100)&(g<103)&(b<91)&eye_band
    pupils,_=cv2.findContours(dark.astype("uint8"),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
    pupil_count=sum(cv2.contourArea(c)>16 for c in pupils)
    report["features"]={"iris_count":len(blobs),"pupil_count":pupil_count,"shell_components":cv2.connectedComponents(mask.astype("uint8"))[0]-1,
                        "mouth_components":cv2.connectedComponents(mouth.astype("uint8"))[0]-1,
                        "iris_centers_sheet_px":eye_centers.tolist(),"iris_center_errors_px":errors,
                        "mouth_bbox_sheet_px":mouth_box.tolist(),"mouth_center_error_px":mouth_error}
    report["passed"] &= bool(len(blobs)==2 and pupil_count==2 and report["features"]["shell_components"]==1
                             and report["features"]["mouth_components"]==1
                             and max(errors+[mouth_error])<=gates["front_feature_error_px_max"])
report["overhead"]="Visual inspection only; the reference has no top view."
(QA/"front_mask_validation.json").write_text(json.dumps(report,indent=2),encoding="utf-8")
print(json.dumps(report))
if not report["passed"]:raise SystemExit(1)
