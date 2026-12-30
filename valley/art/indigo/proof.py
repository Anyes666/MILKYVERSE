"""Orthographic triangle rasterizer for iteration without a GPU, game or browser."""
from sculpt import *
import cv2,sys,argparse

def raster(x,t,w,h):
    # Pixel-centre barycentric rasterization, bigger depth is nearer.
    v=x[t][:,:,[0,2]]
    lo=np.maximum(0,np.floor(np.min(v,axis=1))).astype(int)
    hi=np.minimum([w,h],np.ceil(np.max(v,axis=1))).astype(int)
    box=np.prod(np.maximum(0,hi-lo),axis=1)
    view=np.full(h*w,-np.inf,np.float32)
    face=np.full(h*w,-1,np.int32)
    bc=np.empty((h*w,3),np.float32)
    total=np.cumsum(box)
    start=0
    while start<len(box):
        end=min(len(box),max(start+1,np.searchsorted(total,total[start]+490000,side='right')))
        count=box[start:end];area=count.sum()
        if not area:start=end;continue
        local=np.repeat(np.arange(start,end),count)
        offset=np.arange(area)-np.repeat(total[start:end]-count-total[start]+box[start],count)
        a,b,c=v[start:end].transpose((1,0,2))
        u=b-a;v2=c-a
        den=u[:,0]*v2[:,1]-v2[:,0]*u[:,1]
        fi=local-start;bottom=lo[local];dx=hi[local,0]-bottom[:,0]
        iy=bottom[:,1]+offset//dx;ix=bottom[:,0]+offset%dx
        xx=ix+.5-a[fi,0];yy=iy+.5-a[fi,1]
        with np.errstate(divide='ignore',invalid='ignore'):
            ba=(xx*v2[fi,1]-yy*v2[fi,0])/den[fi]
            bb=(yy*u[fi,0]-xx*u[fi,1])/den[fi]
            valid=(ba>=-1.e-7)&(bb>=-1.e-7)&(ba+bb<=1.0000001)
        ba=ba[valid];bb=bb[valid]
        indices=iy[valid]*w+ix[valid];local=local[valid]
        weights=np.stack((1-ba-bb,ba,bb),1)
        depth=np.einsum('ij,ij->i',x[t[local],1],weights).astype(np.float32)
        np.maximum.at(view,indices,depth)
        win=view[indices]==depth
        face[indices[win]]=local[win];bc[indices[win]]=weights[win]
        start=end
    pix=np.flatnonzero(face>=0)
    return pix,face[pix],bc[pix],view.reshape(h,w)

def geometry(m,parts=None):
    parts=parts or m.parts
    count=0;tri=[];owner=[]
    for i,p in enumerate(parts):
        tri.append(p.f+count);owner.append(np.full(len(p.f),i))
        count+=len(p.xyz)
    return (np.vstack([p.xyz for p in parts]),np.vstack(tri),np.vstack([p.color for p in parts]),
            np.vstack([p.normals for p in parts]),np.hstack(owner))
def render(m,angle=0,width=1024,height=1536,centre=(0,768),scale=1,reverse=False,matte=False,parts=None,ao=None,materials=False):
    parts=parts or m.parts
    x,t,c,n,owner=geometry(m,parts);rot=turn(angle)
    x=(x@rot.T-[centre[0],0,centre[1]])*scale+[width/2,0,height/2]
    n=n@rot.T
    pixels,idx,bc,depth=raster(x,t,width,height)
    vis=np.full(width*height,-1,np.int32);vis[pixels]=owner[idx]
    img=np.empty((height*width,3),np.uint8)
    if matte:
        img[:]=0;img[pixels]=255
    else:
        img[:]=[239,237,245]
        faces=t[idx]
        def sample(a):return np.einsum('ijk,ij->ik',a[faces],bc)
        col=sample(linear(c));N=unit(sample(n))
        if materials:
            from tint import map_channels
            col=map_channels(m,owner,idx,faces,bc,col)
        wrong=N[:,1]<-.01
        if ao is not None:col*=sample(ao[:,None])
        N[wrong]*=-1
        L=unit([-.38,.8,-.56]);H=unit(L+[0,1,0])
        sun=np.maximum(0,N@L)
        coef=(.70+.32*sun-.04*N[:,2])
        rim=(1-N[:,1])**3*np.maximum(0,(.57-.4*N[:,2]))
        sheen=np.maximum(0,N@H)
        gloss=np.array([{'hair':.065,'skin':.035,'eye':.05,'satin':.036,'cloth':.005,'ink':.001,'plaid':.008,'cable':.005,'lace':.009}[p.surface] for p in parts])[owner[idx]]
        color=col*coef[:,None]+(gloss*sheen**34)[:,None]+rim[:,None]*[.12,.12,.19]
        if reverse:color[wrong]=[.91,.09,.21]
        img[pixels]=np.clip(srgb(color)+.5,0,255).astype(np.uint8)
    return img.reshape(height,width,3),vis.reshape(height,width),depth

def save(path,im):
    path=Path(path);path.parent.mkdir(exist_ok=True,parents=True)
    assert cv2.imwrite(str(path),np.ascontiguousarray(im[:,:,::-1]))
def cli():
    ap=argparse.ArgumentParser()
    ap.add_argument('modules',nargs='+')
    ap.add_argument('--angles',default='0,42,90,180')
    ap.add_argument('--out',type=Path,default=WORK)
    ap.add_argument('--center',type=float,nargs=2,default=[0,768])
    ap.add_argument('--size',type=int,nargs=2,default=[1024,1536])
    ap.add_argument('--scale',type=float,default=1.)
    ap.add_argument('--normals',action='store_true')
    ap.add_argument('--flat',action='store_true')
    ap.add_argument('--lit',action='store_true')
    a=ap.parse_args();m=Model().include(a.modules)
    print('Total',m.count(),'materials',m.group(),'issues',len(m.issues),m.issues[:12])
    if a.lit:
        from tint import ambient
        ambient(m)
    for value in a.angles.split(','):
        angle=float(value)
        img,vis,_=render(m,angle,*a.size,a.center,a.scale,a.normals,a.flat,materials=a.lit)
        save(a.out/('view'+value+'.png'),img)
        print(value,'pixels',int((vis>=0).sum()),flush=True)
if __name__=='__main__':cli()
