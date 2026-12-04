"""Register the supplied turntable and build the measured egg profile and iris pigment."""
import hashlib
import json
import math
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from scipy.interpolate import PchipInterpolator
from scipy.optimize import least_squares

SRC = Path(__file__).resolve().parent
QA = SRC.parents[1] / "verification" / "milk_egg"
QA.mkdir(parents=True, exist_ok=True)
sheet = np.asarray(Image.open(SRC / "reference.png").convert("RGB"))
# Centerlines, crown and contact line are in the original sheet's pixel coordinates.
views = {
    "front": ((21, 10, 282, 308), 153.5, 21.5, 298.0, 117.4),
    "side": ((950, 70, 1108, 264), 1028.5, 79.0, 255.9, 67.9),
    "back": ((1330, 69, 1503, 265), 1416.4, 79.0, 255.9, 73.9),
    "turntable_front": ((556, 70, 729, 265), 643.5, 79.0, 255.9, 73.2),
}
manifest = {
    "source": {"path": "source/milk_egg/reference.png",
               "sha256": hashlib.sha256((SRC / "reference.png").read_bytes()).hexdigest()},
    "primary_view": "large front portrait",
    "body_coordinates": "Blender meters, Z up, -Y forward; designed at one metre high",
    "expected_primary_parts": {"count": 6, "labels": ["shell", "iris.L", "iris.R", "pupil.L", "pupil.R", "mouth"]},
    "construction": "The front portrait sets facial height and eye size. The smaller front view puts the eyes lower. The side panel sets depth. There is no overhead source.",
    "thresholds": {"front_iou_min": .94, "side_iou_min": .90, "back_iou_min": .90,
                   "bbox_center_error_px_max": 4.0, "front_feature_error_px_max": 6.0},
    "views": {},
}
masks = {}
for name, (crop, cx, top, floor, rad) in views.items():
    x0, y0, x1, y1 = crop
    image = sheet[y0:y1, x0:x1]
    red, green, blue = image.astype(float).transpose(2, 0, 1)
    yy, xx = np.indices(red.shape)
    yellow = (red-blue > 35) & (green-blue > 19) & (red > 120)
    # Separate the amber contact shadow, which touches the shell in these printed renders.
    # Lower boundary guide is traced on the large portrait and then snapped to each image's local edge.
    dist = np.abs(xx + x0 - cx) / rad
    bottom_fraction = np.interp(dist, [0,.12,.22,.33,.42,.51,.59,.66,.72,.78,.84,.91,1,1.1],
                                [0,.0006,.0035,.010,.019,.033,.050,.072,.094,.120,.159,.215,.30,.34])
    expected = floor - (floor-top)*bottom_fraction
    edge = np.abs(np.gradient(green, axis=0)) + .6*np.abs(np.gradient(blue, axis=0))
    offset = np.zeros(image.shape[1])
    for j in range(len(offset)):
        low = max(1, int(round(expected[0,j]-y0))-2)
        high = min(image.shape[0]-1, low+5)
        if high>low and dist[0,j]<.75:
            hit = low + int(np.argmax(edge[low:high,j]))
            offset[j] = np.clip(hit + y0 - expected[0,j], -1.0, 1.0)
    limit = expected + offset[np.newaxis, :]
    mask = (yellow | ((yy+y0>floor-.08*(floor-top)) & (dist<.74))) & (yy+y0 <= limit+.4)
    contours,_ = cv2.findContours(mask.astype("uint8"), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    contour = max(contours,key=cv2.contourArea)
    mask = cv2.drawContours(np.zeros(mask.shape,"uint8"),[contour],-1,255,-1)
    masks[name] = mask
    Image.fromarray(mask).save(QA / f"{name}_reference_mask.png")
    Image.fromarray(image).save(QA / f"{name}_reference.png")
    manifest["views"][name] = dict(crop=crop, axis_x=cx, top=top, floor=floor, height=floor-top,
                                   bounding_box=cv2.boundingRect(contour))

# Measure green discs and the dark slit independently of the 3D geometry.
for name,box in {"front": (94,48,218,91), "turntable_front": (598,103,686,136)}.items():
    x0,y0,x1,y1=box
    red,green,blue=sheet[y0:y1,x0:x1].astype(float).transpose(2,0,1)
    mask=((1.05*green>red)&(green>1.25*blue))|((red<80)&(green<85)&(blue<70))
    contours,_=cv2.findContours(mask.astype("uint8"),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
    eyes=sorted((x0+x+(w-1)/2, y0+y+(h-1)/2, w,h) for c in contours if cv2.contourArea(c)>50
                for x,y,w,h in [cv2.boundingRect(c)])
    manifest["views"][name]["eye_bboxes_centers_wh"]=eyes
red,green,blue=sheet[90:106,122:190].astype(float).transpose(2,0,1)
mouth=(green<151)&(red<206)&(blue<90)
ys,xs=np.where(mouth)
manifest["views"]["front"]["mouth_bbox"]=[int(xs.min()+122),int(ys.min()+90),int(xs.max()+122),int(ys.max()+90)]
(QA / "reference_manifest.json").write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding="utf-8")

def profile(name):
    crop,cx,top,floor,rad=views[name]
    h=floor-top
    data=[(.0000, .067 if name=="front" else .061),(.00045, .098 if name=="front" else .090)]
    for z in [.004,.012,.024,.044,.07,.105,.15,.21,.29,.38,.48,.58,.68,.76,.84,.90,.94,.968,.986,.996]:
        y=int(round(floor-z*h))
        line=np.flatnonzero(masks[name][y-crop[1]])
        measured=(line[-1]-line[0]+1)/2 if name=="front" else (line[-1]+crop[0]+.5-cx)
        if name=="side":
            measured += .008*h*np.clip((z-.45)/.5,0,1)
        if z>.992:
            measured = (rad/h)*np.sqrt(1-z)*1.77*h
        data.append(((floor-y)/h if z<=.992 else z,measured/h))
    data.append((1.,0.))
    z,r=np.asarray(data).T
    # Fit one continuously tangent lower arc and one upper arc. Pixel steps and the
    # ground-shadow edge must never become horizontal ridges on the real surface.
    t=np.linspace(0,1,1501)
    basis=np.stack([math.comb(4,j)*t**j*(1-t)**(4-j) for j in range(5)],axis=1)
    side_scale=1. if name=="front" else .91
    r[:6]=np.interp(z[:6],[0,.00045,.004,.012,.024,.044,.072],
                     np.array([.064,.092,.137,.171,.206,.239,.279])*side_scale)
    def arcs(params):
        a,b,c,d,peak,height,e,f,g,h=params
        radius=np.r_[basis@np.array([.060*side_scale,a,b,peak,peak]),(basis@np.array([peak,peak,e,f,0]))[1:]]
        zz=np.r_[basis@np.array([0,0,c,d,height]),(basis@np.array([height,g,h,1,1]))[1:]]
        return zz,radius
    def residual(params):
        zz,rr=arcs(params)
        return (np.interp(z[2:-1],zz,rr)-r[2:-1])
    opt=least_squares(residual,[.20,.34,.045,.19,.42*side_scale,.405,.39*side_scale,.17,.66,.88],
        bounds=([.12,.24,.012,.11,.37*side_scale,.35,.27*side_scale,.09,.55,.82],
                [.31,.43,.11,.30,.45*side_scale,.47,.43*side_scale,.27,.78,.96]))
    zz,rr=arcs(opt.x)
    return PchipInterpolator(zz,rr,extrapolate=True)

sample=np.linspace(0,1,3001)
profiles={"z":sample.tolist(),"x":profile("front")(sample).clip(0).tolist(),"y":profile("side")(sample).clip(0).tolist()}
(QA/"profile.json").write_text(json.dumps(profiles,separators=(",",":")),encoding="utf-8")

# Pigment only. Key light and catchlights are supplied by the actual lighting environment.
n=512
v,u=np.mgrid[0:n,0:n]
u=(u+.5-n/2)/(n/2);v=(n/2-v-.5)/(n/2)
r=np.sqrt(u*u+v*v);phi=np.arctan2(v,u)
stops=np.array([0,.36,.473,.495,.512,.548,.60,.72,.84,.915,.962,1.02,1.3])
swatches=np.array([(21,23,16),(24,26,17),(28,30,18),(43,48,25),(84,103,51),(157,178,91),
                    (156,183,91),(148,178,81),(141,170,76),(127,156,65),(104,132,53),(82,107,43),(82,107,43)])
iris=np.stack([np.interp(r,stops,swatches[:,i]) for i in range(3)],axis=2)
mix=np.clip((r-.52)/.06,0,1)*np.clip((.97-r)/.08,0,1)
fibers=(2.1*np.sin(45*phi+4*r+1.2*np.sin(phi*6)) + 1.5*np.sin(62*phi-8*r)
        +1.0*np.sin(95*phi+11*r+1.3*np.sin(9*phi)) + 1.9*np.sin(14*phi+2*r))
iris+=mix[:,:,None]*fibers[:,:,None]*[.86,1.,.45]
# The stylised reflection stays readable at gameplay distance. The clear surface also
# responds to real scene lights; no directional shading is painted into the body.
spot=np.sqrt(((u+.21)/.089)**2+((v-.276)/.106)**2)
edge=np.clip((1.13-spot)/.35,0,1);edge=edge**2*(3-2*edge)
iris=iris*(1-.92*edge[:,:,None])+np.array([241,242,214])*(.92*edge[:,:,None])
Image.fromarray(np.uint8(np.clip(iris,0,255))).save(SRC/"iris.png",optimize=True)
print("registered", {v: d["bounding_box"] for v,d in manifest["views"].items()})
print("facial measurements", manifest["views"]["front"])
