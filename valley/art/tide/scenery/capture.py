"""Offline view extraction. Run build_expose.cmd once, then python capture.py."""
import os
for lib in ('OPENBLAS','OMP','MKL','NUMEXPR'):
    os.environ[lib+'_NUM_THREADS']='1'
import argparse
import ctypes as c
import gzip
import json
from pathlib import Path
import struct
import time

import cv2
import numpy as np
from PIL import Image, ImageDraw
cv2.setNumThreads(2)
ROOT=Path(__file__).resolve().parents[4]
IN=ROOT/'角色资产/世界模型'
CACHE=ROOT/'valley/node_modules/.tide/vista'
OUT=ROOT/'Tide/Assets/Resources/Vistas'
PROOF=ROOT/'verification/valley/tide/vista'
KEY=(5,33,74,97,53,84,30,10,55,17,14,34,83,91,72,78,18,95)
NEW=(36,42,45,64,65,66,69,77,79,85,88,89,94,96)
INDOOR=(1,6,8,9,11,15,18,20,22,23,24,26,27,31,35,38,39,40,43,44,47,49,50,52,60,63,68,70,73,80,82,83,87,90,93,97)
ORDER=KEY + tuple(i for i in range(1,98) if i not in KEY+NEW)
# Horizontal and vertical crop limits are selected after examining the full frame.
CAM={8:(74,-5,42),5:(101,7,0),53:(98,16,0),74:(106,13,0),78:(96,5,-2),55:(100,1,2),30:(90,-8,-12),84:(88,-7,0),72:(95,-13,0),95:(95,-18,0),17:(94,5,0)}
def path(i):
    return IN / ('世界_%03d'%i) / ('世界_%03d'%i)

def exposure(i):
    w,h=(1152,864) if i in KEY else (800,600)
    hfov, tilt, pan = CAM.get(i,(94, -3, 0))
    f = .5*w/np.tan(np.radians(hfov*.5))
    a,b=np.radians([pan,tilt])
    right=np.array([np.cos(a),-np.sin(a),0])
    front=np.array([np.sin(a)*np.cos(b),np.cos(a)*np.cos(b),np.sin(b)])
    down=np.cross(front,right)
    eye=np.zeros(3)
    m=np.array([right,down,front,eye],dtype='f4')
    return w,h,m,f

def read_splat(i):
    with gzip.open(path(i).with_suffix('.spz'),'rb') as fp:
        magic,v,n,sh,frac,aa,_=struct.unpack('<4sIIBBBB',fp.read(16))
        if (magic,v,sh)!=(b'NGSP',3,0) or not (1<=frac<25):
            raise ValueError((magic,v,n,sh,frac))
        entries=np.empty(n*20,'u1')
        for start in range(0,len(entries),4<<20):
            target=entries[start:start+(4<<20)]
            if fp.readinto(target)!=len(target):
                raise ValueError('Truncated SPZ')
        if fp.read(1):
            raise ValueError('Unexpected SPZ tail')
    return n,frac,entries

def expose(i):
    n,frac,entries=read_splat(i)
    w,h,m,f=exposure(i)
    raster=c.CDLL(str(CACHE/'expose.dll')).expose
    raster.argtypes=[c.c_void_p,c.c_int,c.c_int,c.c_void_p,c.c_int,c.c_int,c.c_float]+[c.c_void_p]*5
    img=np.zeros((h,w,5),'f4')
    tmp=np.empty((2,n//2,4),'f4')
    lut=np.exp(np.r_[np.arange(256)/8-20,-np.arange(1025)/256]).astype('f4')
    count=np.zeros(256,'i4')
    used=raster(entries.ctypes.data,n,frac,m.ctypes.data,w,h,f,img.ctypes.data,tmp[0].ctypes.data,tmp[1].ctypes.data,lut.ctypes.data,count.ctypes.data)
    if used<1:
        raise ValueError(f'Out of camera or overflow {i}')
    del tmp, entries
    rgb=np.round(np.clip(img[:,:,:3]/np.maximum(.04,img[:,:,3:4]),0,255)).astype('u1')
    depth=img[:,:,4].copy()
    # Fill rays with insufficient foreground opacity. Keep a record for inspection.
    missing=depth<=0
    if np.any(missing):
        _,labels=cv2.distanceTransformWithLabels(missing.astype('u1'),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
        depth[missing]=depth[~missing][labels[missing]-1]
        rgb[missing]=rgb[~missing][labels[missing]-1]
    np.savez(CACHE/f'{i:03}.npz',rgb=rgb,depth=depth.astype('f2'),missing=missing.mean(),camera=m,focal=f,point_count=n,used=used)
    print('%03d %d splats, %d in view, %.1f%% fill'%(i,n,used,missing.mean()*100),flush=True)
    preview(i)
    
def preview(i):
    cache=np.load(CACHE/f'{i:03}.npz')
    rgb=cache['rgb']
    depth=cache['depth'].astype('f4')
    hist=np.percentile(depth,[5,15,25,50,75,90,99]).round(1).tolist()
    d=np.log(depth)
    d=(d-d.min())/max(.1,d.max()-d.min())
    colors=cv2.applyColorMap((d*255).astype('u1'),cv2.COLORMAP_TURBO)[:,:,::-1]
    comp=Image.fromarray(np.concatenate((rgb,colors),axis=1)).resize((800,300),Image.Resampling.LANCZOS)
    draw=ImageDraw.Draw(comp)
    draw.rectangle((0,275,800,300),fill='#123947')
    draw.text((6,282),'%03d'%i+' p05/15/25/50/75/90/99 '+ ' '.join('%.1f'%v for v in hist),fill='white')
    comp.save(CACHE/f'{i:03}.jpg',quality=93)

def sheet(ids=KEY):
    for j in range(0,len(ids),8):
        comp=Image.new('RGB',(1600,1200))
        for k,i in enumerate(ids[j:j+8]):
            if (CACHE/f'{i:03}.jpg').exists():
                comp.paste(Image.open(CACHE/f'{i:03}.jpg'),(k%2*800,k//2*300))
        comp.save(CACHE/f'sheet-{j}.jpg',quality=92)
        
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('ids',nargs='*',type=int)
    p.add_argument('--resume',action='store_true')
    opt=p.parse_args()
    start=time.time()
    for i in opt.ids or ORDER:
        if opt.resume and (CACHE/f'{i:03}.npz').exists():continue
        expose(i)
    sheet()
    print('%.1f seconds'%(time.time()-start))



