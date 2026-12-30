"""CPU z-buffer, colour and alpha baker for the six grove species."""
from pathlib import Path
import io
import json
import os
import struct
import sys
for setting in ('OPENBLAS_NUM_THREADS','MKL_NUM_THREADS','OMP_NUM_THREADS'):
    os.environ[setting] = '1'

import numpy as np
from scipy.ndimage import distance_transform_edt
from PIL import Image

HERE = Path(__file__).resolve().parent
TILE = 512


def unit(v):
    return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True), 1.e-8)


def smooth(a,b,x):
    q = np.clip((x-a)/(b-a),0,1)
    return q*q*(3-2*q)


def pigment(v,n,c,forward):
    # Noon approximation of the two-sided foliage shader, before distance fog.
    rgb = c[:,:3] ** (1/2.2)
    high = smooth(2,8.4,v[:,2])
    leaf = smooth(-.04,.065,rgb[:,1]-rgb[:,0]) + smooth(.54,.77,rgb[:,0])*.63
    blade = np.minimum(leaf,1)*smooth(1,2.7,v[:,2])
    sun = unit(np.array([-.66,-.34,1]))
    lam = n@sun
    rim = 1-np.abs(n@forward)
    light = smooth(-.076,.53,lam)*.54 + np.maximum(0,lam)*.46
    volume = np.clip(.26+high*.59+v[:,:2]@[-.085,-.049],0,1)
    light = (light+(volume-light)*blade*.74)[:,None]
    lift = n[:,2]*.5+.5
    lift = (lift+(high-lift)*blade*.68)[:,None]
    ink = rgb * ([.69,.937,1.22]+light*[.49,.196,-.30]) * (.92+.17*high[:,None])
    ink += (rim*rim)[:,None]*light*[.145,.107,.052]
    return ink * ([.43,.437,.545]+lift*[.197,.269,.323]+light*[.618,.459,.237])


def raster(vertices, faces, normals, colors, angle, tile=TILE, compensate=False):
    size = tile*2
    right = np.array([np.cos(angle),np.sin(angle),0.])
    forward = unit(np.array([-np.sin(angle),np.cos(angle),-.084]))
    up = unit(np.cross(right,forward))
    pos = np.column_stack(((vertices@right+4.3)*size/8.6,(9.25-vertices@up)*size/9.45))
    z = vertices@forward
    pig = pigment(vertices,normals,colors,forward)
    if compensate:
        pig /= [.879,.973,1.091]
    xy = pos[faces]
    lo = np.maximum(0,np.floor(xy.min(1)).astype(int))
    hi = np.minimum(size,np.ceil(xy.max(1)).astype(int))
    width = np.maximum(hi-lo,0)
    counts = width[:,0]*width[:,1]
    ends = np.cumsum(counts)
    output = np.zeros((size*size,4),np.uint8)
    depth = np.full(size*size,np.inf)
    # Clip each candidate fragment against the triangle and resolve depth before
    # filtering alpha. Batching limits the scratch space for oblique trunk faces.
    start = 0
    while start < len(faces):
        end = max(start+1, int(np.searchsorted(ends, ends[start]+220000)))
        fid = np.repeat(np.arange(start,end),counts[start:end])
        offset = np.arange(len(fid)) - (ends[fid]-counts[fid]-(ends[start]-counts[start]))
        start = end
        x = lo[fid,0] + offset%width[fid,0]
        y = lo[fid,1] + offset//width[fid,0]
        a,b,c = xy[fid].transpose(1,2,0)
        dx,dy = x+.5-a[0], y+.5-a[1]
        bx,by = b-a
        cx,cy = c-a
        det = bx*cy - by*cx
        det[abs(det)<1.e-10] = np.nan
        u,v = (dx*cy-dy*cx)/det, (dy*bx-dx*by)/det
        mask = (u>=0)&(v>=0)&(u+v<=1)
        ids = faces[fid[mask]]
        pix = x[mask]+size*y[mask]
        w = np.column_stack((1-u[mask]-v[mask],u[mask],v[mask]))
        dist = np.sum(w*z[ids],axis=1)
        np.minimum.at(depth,pix,dist)
        keep = dist<=depth[pix]
        rgb = np.einsum('ij,ijk->ik',w[keep],pig[ids[keep]])
        output[pix[keep],:3] = np.clip(rgb*255+.5,0,255).astype(np.uint8)
        output[pix[keep],3] = 255
    img = Image.fromarray(output.reshape(size,size,4)).resize((tile,tile),Image.Resampling.LANCZOS)
    if not compensate:
        return img
    # Give transparent texels edge colour for bilinear and mip filtering.
    data = np.array(img)
    data[-5:,:,3] = 0  # Roots below -0.11 m must not bleed into the adjacent crown.
    edge = data[:,:,3]<32
    y,x = distance_transform_edt(edge,return_distances=False,return_indices=True)
    data[edge,:3] = data[y[edge],x[edge],:3]
    return Image.fromarray(data)


def bake(tmp):
    sheet = Image.new('RGBA',(3*TILE,2*TILE))
    for i in range(6):
        with np.load(tmp/('Tree'+str(i)+'.npz')) as m:
            img = raster(m['v'],m['f'],m['n'],m['c'],.36+.75*i,compensate=True)
        sheet.paste(img, (i%3*TILE,i//3*TILE))
    sheet.save(tmp/'canopy.png')


def verify(tmp):
    raw = (tmp/'valley-canopy.glb').read_bytes()
    magic,version,total,n = struct.unpack_from('<4I',raw)
    assert magic == 0x46546c67 and version==2 and total==len(raw) and total<10000000
    doc = json.loads(raw[20:20+n])
    assert len(doc['meshes'])==18 and len(doc['images'])==1
    assert {n['name'] for n in doc['nodes']} == {f'Tree{lod}{i}' for lod in ('','Mid','Far') for i in range(6)}
    def view(k):
        v = doc['bufferViews'][k]
        start = 28+n+v.get('byteOffset',0)
        return raw[start:start+v['byteLength']]
    def accessor(k):
        a = doc['accessors'][k]
        values = np.frombuffer(view(a['bufferView']), dtype={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']],
                               offset=a.get('byteOffset',0)).reshape(a['count'],-1)
        return values/np.iinfo(values.dtype).max if a.get('normalized') else values
    image = Image.open(io.BytesIO(view(doc['images'][0]['bufferView'])))
    assert image.mode=='RGBA' and image.size==(3*TILE,2*TILE)
    report = {'bytes':total,'meshes':{}}
    preview = Image.new('RGB',(3*TILE,2*TILE),'#e0eee9')
    overview = Image.new('RGB',(6*256,3*256),'#dfede9')
    for node in doc['nodes']:
        assert 'translation' not in node and 'rotation' not in node and 'scale' not in node
        name = node['name']
        p, = doc['meshes'][node['mesh']]['primitives']
        a = p['attributes']
        i = int(name[-1])
        v = accessor(a['POSITION'])
        f = accessor(p['indices']).reshape(-1,3)
        assert f.min()>=0 and f.max()<len(v) and np.isfinite(v).all()
        tri = v[f]
        area = np.linalg.norm(np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]),axis=1)*.5
        assert area.min()>1.e-11,(name,area.min())
        report['meshes'][name] = {'vertices':len(v),'triangles':len(f),
            'min':np.round(v.min(0).astype(float),3).tolist(),'max':np.round(v.max(0).astype(float),3).tolist()}
        if name.startswith('TreeFar'):
            assert len(f)==2 and 'TEXCOORD_0' in a
            uv = accessor(a['TEXCOORD_0'])
            assert np.allclose(uv.min(0),[(i%3)/3,(i//3)/2])
            assert np.allclose(uv.max(0),[(i%3+1)/3,(i//3+1)/2])
            far = image.crop((i%3*TILE,i//3*TILE,(i%3+1)*TILE,(i//3+1)*TILE))
            alpha = np.asarray(far)[:,:,3]
            assert alpha.mean()>10 and max(alpha[0].max(),alpha[-1].max(),alpha[:,0].max(),alpha[:,-1].max())<32
            far = far.resize((256,256),Image.Resampling.LANCZOS)
            ink = np.array(far)
            ink[:,:,:3] = np.clip(ink[:,:,:3]*[.879,.973,1.091],0,255)
            ink[:,:,3] = (ink[:,:,3]>109)*255
            far = Image.fromarray(ink)
            overview.paste(far,(i*256,512),far)
            continue
        uv = accessor(a['TEXCOORD_0'])
        assert len(uv)==len(v) and np.isfinite(uv).all()
        assert np.any(uv[:,0]==-1) and np.any(uv[:,0]==-2)
        if i not in (2,4):
            blades = uv[uv[:,0]>=0]
            assert len(blades)>3000 and blades[:,1].min()==0 and blades[:,1].max()==1
        normals, color = accessor(a['NORMAL']), accessor(a['COLOR_0'])
        assert len(normals)==len(color)==len(v) and np.isfinite(normals).all()
        assert (color>=0).all() and (color<=1).all()
        assert len(f)<=(6000 if 'Mid' in name else 14000)
        def local(x):
            return x[:,[0,2,1]]*[1,-1,1]
        mid = 'Mid' in name
        img = raster(local(v),f,local(normals),color,.36+.75*i,256 if mid else TILE)
        if not mid:
            preview.paste(img,(i%3*TILE,i//3*TILE),img)
            img = img.resize((256,256), Image.Resampling.LANCZOS)
        overview.paste(img,(i*256,256 if mid else 0),img)
    preview.save(HERE/'preview.webp',quality=95)
    overview.save(HERE/'levels.webp',quality=94)
    (HERE/'meshes.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8')


if __name__=='__main__':
    {'bake':bake, 'verify':verify}[sys.argv[2]](Path(sys.argv[1]))
