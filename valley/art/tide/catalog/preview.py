"""Orthographic verification of the GLB skin at a fixed clip sample."""
from io import BytesIO
import sys
import numpy as np
from PIL import Image
from sources import CACHE

def draw(p,n,uv,ix,tex,angle=0,tilt=0,px=384):
    if isinstance(tex,bytes):
        tex=np.asarray(Image.open(BytesIO(tex)))
    a=np.radians(angle)
    v=np.radians(tilt)
    view=np.array([[np.cos(a),0,np.sin(a)],[0,1,0],[-np.sin(a),0,np.cos(a)]])@np.array([[1,0,0],[0,-np.cos(v),np.sin(v)],[0,np.sin(v),np.cos(v)]])
    p=(p-(p.min(0)+p.max(0))/2)@view
    p-=(p.max(0)+p.min(0))/2
    p=p*(px*.93/max(np.ptp(p,axis=0)[:2]))+[px/2,px/2,0]
    out=np.zeros((px,px,3),dtype='u1')+[40,48,63]
    zbuf=np.full((px,px),-np.inf)
    tri=p[ix]
    lo=np.maximum(0, np.floor(tri.min(1)[:,:2]).astype(int))
    hi=np.minimum(px, np.ceil(tri.max(1)[:,:2]).astype(int)+1)
    dims=np.maximum(hi-lo,0)
    count=dims.prod(1)
    for first in range(0,len(ix),2500):
        end=first+2500
        ttl=count[first:end].sum()
        idx=np.repeat(np.arange(first,min(end,len(ix))),count[first:end])
        each=np.arange(ttl)-np.repeat(count[first:end].cumsum()-count[first:end],count[first:end])
        x=lo[idx,0]+each%dims[idx,0]
        y=lo[idx,1]+each//dims[idx,0]
        q=tri[idx,:,:2]
        a,b,c=q[:,0],q[:,1],q[:,2]
        point=np.stack([x+.5,y+.5],1)
        cross=lambda a,b:a[:,0]*b[:,1]-a[:,1]*b[:,0]
        den=cross(b-a,c-a)
        ab=cross(point-a,c-a)/np.where(den==0,1,den)
        ac=cross(b-a,point-a)/np.where(den==0,1,den)
        weights=np.stack([1-ab-ac,ab,ac],1)
        mask=(weights.min(1)>-1.e-8)&(den<0)
        x,y,idx,weights=x[mask],y[mask],idx[mask],weights[mask]
        depth=(weights*tri[idx,:,2]).sum(1)
        np.maximum.at(zbuf,(y,x),depth)
        visible=depth>=zbuf[y,x]
        x,y,idx,weights=x[visible],y[visible],idx[visible],weights[visible]
        u,v=((weights[:,:,None]*uv[ix[idx]]).sum(1)*tex.shape[1::-1]).astype(int).T
        color=tex[v%tex.shape[0],u%tex.shape[1]].astype(float)
        nd=(weights[:,:,None]*n[ix[idx]]).sum(1)@view
        light=np.clip(nd@np.array([-.35,-.63,.59]),0,1)
        out[y,x]=np.clip(color*(.74+.4*light[:,None]),0,255)
    return Image.fromarray(out.astype('u1'))

if __name__=='__main__':
    for k in sys.argv[1:]:
        d=np.load(CACHE/(k+'.npz'))
        o=Image.new('RGB',(3*400,400))
        for j,a in enumerate([0,90,36]):
            o.paste(draw(d['p'],d['n'],d['uv'],d['ix'],d['tex'].tobytes(),a,7,400),(400*j,0))
        o.save(CACHE/(k+'-v.jpg'),quality=93)

