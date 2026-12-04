"""Bake original soft canopy shadows, field colour variation, and fine trail texture in world space."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFilter
import random,json,math,numpy as np
from layout import ROOT,OUT
world=json.loads((OUT/'valley.json').read_text('utf-8'));g=world['grid'];size=2048
sx=size/((g['nx']-1)*g['step']);sz=size/((g['nz']-1)*g['step'])
def px(x,z):return ((x-g['x'])*sx,(z-g['z'])*sz)
haze=Image.new('L',(size,size),255);pen=ImageDraw.Draw(haze);r=random.Random(527)
def ellipse(x,z,rx,rz,value):
    u,v=px(x,z);pen.ellipse((u-rx*sx,v-rz*sz,u+rx*sx,v+rz*sz),fill=value)
# Project the trunk and asymmetric clumps on the ground in the same direction as the sun.
for p in world['props']:
    x,z=p['x'],p['z'];s=p['s'];typ=p['k']
    if typ.startswith('Tree') and isinstance(s,(int,float)):
        hh=(7 if typ not in ('Tree2','Tree4') else 8)*s;shade=r.randint(138,164);u,v=px(x,z);u2,v2=px(x+.49*hh,z+.36*hh)
        pen.line((u,v,u2,v2),fill=179,width=max(1,round(.30*s*sx)))
        for j in range(23):
            a=r.random()*math.tau;rr=r.random()*1.85*s
            ellipse(x+.48*hh+rr*math.cos(a),z+.35*hh+rr*math.sin(a),s*r.uniform(.39,.94),s*r.uniform(.42,.96),shade+r.randint(-12,10))
    elif typ.startswith('Rock'):
        if isinstance(s,list):ax,hh,az=s
        else:ax=hh=az=s
        ellipse(x+.29*hh,z+.18*hh,ax*.91,az*.69,181)
    elif typ in ('Tent','Crate','Lantern','Pennant'):ellipse(x+.51,z+.41,1.74 if typ=='Tent' else .52,1.38 if typ=='Tent' else .51,181)
shadow=np.asarray(haze.filter(ImageFilter.GaussianBlur(1.65)))
rng=np.random.default_rng(283);fields=[]
for step in (41,140,490):
    a=rng.integers(0,256,(step,step),dtype=np.uint8);fields.append(np.asarray(Image.fromarray(a).resize((size,size),Image.Resampling.BICUBIC),dtype=np.float32))
coarse=np.clip(.58*fields[0]+.29*fields[1]+.13*fields[2],0,255).astype('uint8')
Image.fromarray(np.stack([shadow,coarse,fields[2].astype('uint8')],axis=-1)).save(OUT/'valley-ground.jpg',quality=83,subsampling=0,optimize=True)
