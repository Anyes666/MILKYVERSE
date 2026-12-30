"""Keep chart UVs for continuous edges. Resample only faces spanning separate charts."""
from io import BytesIO
import importlib.util
import sys
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
from sources import CACHE,FILES,HERE,TARGETS
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location('starfall_source', HERE.parents[1]/'starfall/prepare.py')
source = importlib.util.module_from_spec(spec)
spec.loader.exec_module(source)
load = source.load

def jpg(image, q=86):
    stream=BytesIO()
    image.save(stream, format="JPEG", subsampling=0, quality=q, optimize=True)
    return stream.getvalue()


def norm(a):
    return a/np.maximum(np.linalg.norm(a,axis=-1,keepdims=True),1.e-12)


def reproject(key, pos, normals, uv, triangles, texture, size):
    pts=pos[triangles]
    face=np.cross(pts[:,1]-pts[:,0],pts[:,2]-pts[:,0])
    keep=np.linalg.norm(face,axis=1)>1e-12
    triangles=triangles[keep]
    pts=pts[keep]
    # Long edges that travel across a chart seam must never read intervening islands.
    coords=uv[triangles]
    stretch=np.linalg.norm(coords-np.roll(coords,1,axis=1),axis=2) / np.maximum(
        np.linalg.norm(pts-np.roll(pts,1,axis=1),axis=2),1e-8)
    limit=max(1.15,np.median(stretch[stretch<1.2])*2.4)
    crosses=(stretch>limit).any(1)
    count=int(crosses.sum())
    # Pack the continuous atlas into the left rectangle. Small seam tiles have
    # their own edge gutters. Adjacent tiles use nearby samples even in mipmaps.
    tile=round(np.sqrt(size**2*(.2+.48*count/len(pts))/max(count,1)))
    tile=max(4,min(tile,12))
    while (count + size//tile -1)//(size//tile)*tile>size*.68:
        tile-=1
    assert tile>=4
    nr=size//tile
    columns=(count+nr-1)//nr
    w=size-columns*tile
    canvas=np.empty((size,size,3),np.uint8)
    canvas[:,:w]=np.asarray(texture.resize((w,size),Image.Resampling.LANCZOS))
    use, first=np.unique(triangles[~crosses],return_inverse=True)
    atlas=uv[use].copy()
    atlas[:,0]*=w/size
    if count:
        patches=pts[crosses]
        centroids=patches.mean(1)
        q=((centroids-pos.min(0))/np.maximum(np.ptp(pos,axis=0),1.e-8)*1023).astype(np.int32)
        order=np.zeros(count,dtype=np.int32)
        for bit in range(10):
            for axis in range(3):
                order|=((q[:,axis]>>bit)&1)<<(3*bit+axis)
        sort=order.argsort(kind='stable')
        patches=patches[sort]
        # Make the longest edge the tile diagonal. Keep original winding.
        long=np.argmax(np.linalg.norm(patches-np.roll(patches,-1,axis=1),axis=2),axis=1)
        permutation=(long[:,None]+np.array([2,0,1]))%3
        ids=triangles[crosses][sort][np.arange(count)[:,None],permutation]
        start=np.arange(count)
        ox=w+(start//nr)*tile
        oy=(start%nr)*tile
        grid=np.arange(tile)[None,:]
        pad=1.18
        span=tile-pad*2
        pixel=np.clip((grid+.5-pad)/span,0,1)
        tx,ty=np.meshgrid(pixel,pixel)
        tri=np.stack((np.maximum(0,1-tx-ty),tx,ty),-1).reshape(-1,3)
        weights=tri/tri.sum(1)[:,None]
        points=weights@pos[ids]
        kd=cKDTree(pos,balanced_tree=False,compact_nodes=False)
        atlas_pixels=np.asarray(texture)
        vertex=kd.query(points,workers=1)[1]
        sx,sy=np.floor(uv[vertex]*(texture.width,texture.height)).astype(np.int32).T
        colors=atlas_pixels[np.clip(sy,0,texture.height-1),np.clip(sx,0,texture.width-1)].transpose(1,0,2)
        canvas[oy[:,None]+(np.arange(tile**2)//tile),ox[:,None]+(np.arange(tile**2)%tile)]=colors
        canvas[nr*tile:,w:]=canvas[nr*tile-1,w:]
        if count%nr:
            x=ox[-1]
            y=oy[-1]+tile
            canvas[y:,x:]=canvas[y-1,x:]
        atlas2=(np.stack([ox,oy],axis=1)[:,None,:]+pad+span*np.array([[0,0],[1,0],[0,1]]))/size
        atlas=np.concatenate([atlas,atlas2.reshape(-1,2)])
        verts=np.concatenate([use,ids.ravel()])
    else:
        verts=use
    # Weld exact positions only for normal averaging. UV and tangent seams
    # stay separate in the index buffer.
    welded, inv=np.unique(pos[verts],axis=0,return_inverse=True)
    f=np.arange(len(use),len(verts)).reshape(-1,3)
    ix=np.concatenate([first.reshape(-1,3),f])
    geom=normals[verts]
    avg=np.zeros_like(welded)
    area=pos[verts][ix]
    normals_tri=norm(np.cross(area[:,1]-area[:,0],area[:,2]-area[:,0]))
    np.add.at(avg,inv[ix.ravel()],np.repeat(normals_tri,3,axis=0))
    smooth=norm(avg)[inv]
    clean=norm(geom*.76+smooth*.24)
    bad=np.linalg.norm(clean,axis=1)<.99
    clean[bad]=[0,1,0]
    return pos[verts],clean,atlas,ix,jpg(Image.fromarray(canvas),93 if key in (1896,1930) else 86),count


def compact(key):
    src=FILES[key]
    doc,view,array=load(src)
    prim=doc['meshes'][0]['primitives'][0]
    idx=np.fromfile(CACHE/f'{key}.idx',dtype='<u4').reshape(-1,3)
    base=doc['materials'][prim['material']]['pbrMetallicRoughness']['baseColorTexture']['index']
    data=view(doc['images'][doc['textures'][base]['source']]['bufferView'])
    with Image.open(BytesIO(data)) as im:
        rgb=im.convert("RGB")
    size=1024 if key in TARGETS or src.parent.name=='人物' else 768 if src.parent.name!='道具' else 640
    p,n,uv=[array(prim['attributes'][k]) for k in ('POSITION','NORMAL','TEXCOORD_0')]
    p,n,uv,idx,tex,patches=reproject(key,p,n,uv,idx,rgb,size)
    assert np.isfinite(p).all() and np.isfinite(n).all() and np.isfinite(uv).all()
    np.savez(CACHE/f'{key}.npz',p=p,n=n,uv=uv,ix=idx,tex=np.frombuffer(tex,dtype='u1'),patches=patches,size=size)
    print(key,len(p),len(idx),patches,size,len(tex),flush=True)

def needs_compaction(key):
    baked=CACHE/f'{key}.npz'
    index=CACHE/f'{key}.idx'
    if not index.exists() or index.stat().st_mtime<FILES[key].stat().st_mtime:
        raise ValueError(f'{key} requires a fresh index from sources.py')
    return not baked.exists() or baked.stat().st_mtime<max(index.stat().st_mtime, (HERE/'compact.py').stat().st_mtime)

if __name__=='__main__':
    for key in (list(map(int,sys.argv[1:])) or dict.fromkeys([*TARGETS,*FILES])):
        if key<2000 and needs_compaction(key):
            compact(key)


