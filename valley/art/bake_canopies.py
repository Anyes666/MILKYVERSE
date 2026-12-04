"""Bake orthographic, lit silhouettes from the six original tree meshes for distant groves."""
import sys
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw
cache=Path(sys.argv[1]);out=Path(sys.argv[2]);tile=512
sheet=Image.new('RGBA',(3*tile,2*tile))
def normalized(v):return v/np.maximum(1e-8,np.linalg.norm(v,axis=-1,keepdims=True))
for i in range(6):
    data=np.load(cache/(str(i)+'.npz'));v,f,clr=data['v'],data['f'],data['c'];tris=v[f]
    # Front projection with 7° elevation keeps the top boughs readable from the hillside.
    ang=.53+i*.81;right=np.array([np.cos(ang),np.sin(ang),0]);forward=np.array([-np.sin(ang),np.cos(ang),-.12]);up=normalized(np.cross(right,forward))
    vx=v@right;vz=v@up;depth=tris.mean(axis=1)@forward
    coords=np.column_stack(((vx+4.3)*tile/8.6,(9.25-vz)*tile/9.45))*2
    normals=normalized(np.cross(tris[:,1]-tris[:,0],tris[:,2]-tris[:,0]));sun=normalized(np.array([-.45,-.38,.78]))
    lam=np.abs(normals@sun);sky=np.clip((tris.mean(axis=1)[:,2]+.6)/8,0,1)
    c=np.maximum(clr[f].mean(axis=1)[:,:3],0)**(1/2.2);c=np.uint8(np.clip(c*(.77+.17*lam[:,None]+.10*sky[:,None])*255,0,255))
    im=Image.new('RGBA',(tile*2,tile*2));pen=ImageDraw.Draw(im)
    for n in np.argsort(depth)[::-1]:
        pts=[tuple(a) for a in coords[f[n]]];pen.polygon(pts,tuple(int(x) for x in c[n])+(255,))
    sheet.paste(im.resize((tile,tile),Image.Resampling.LANCZOS),(i%3*tile,i//3*tile))
sheet.save(out,optimize=True)
