"""Bake one self-contained glTF 2.0 per playable model, preserving its authoring atlas."""
import argparse
import hashlib
import importlib
import json
import os
from pathlib import Path
import struct
import subprocess
import numpy as np
from prepare import HERE, REPO, SOURCES, WORK, ASSETS, source, load


def atlases(key):
    """Transcode the original material maps with FFmpeg. Keep the UV layout unaltered."""
    from imageio_ffmpeg import get_ffmpeg_exe
    original = source(key)
    data, view, _ = load(original)
    sizes = (3072 if key in ('eve', 'verna') else 2560, 768, 1024)
    for i, (size, quality) in enumerate(zip(sizes, (2, 5, 4))):
        bitmap = view(data['images'][i]['bufferView'])
        stamp = hashlib.sha256(bitmap).hexdigest()[:12]
        path = WORK/f'{key}-{i}-{size}-{quality}-{stamp}.jpg'
        if not path.is_file():
            rc = subprocess.run([get_ffmpeg_exe(), '-v','error','-threads','2','-i','pipe:0',
                                 '-vf', f'scale={size}:{size}:flags=lanczos',
                                 '-q:v', str(quality), '-pix_fmt', 'yuvj444p', '-frames:v', '1',
                                 '-f', 'image2pipe', '-c:v', 'mjpeg', 'pipe:1'],check=True,
                                input=bitmap,stdout=subprocess.PIPE)
            assert rc.stdout.startswith(b'\xff\xd8')
            path.write_bytes(rc.stdout)
        yield path.read_bytes()


class Asset:
    def __init__(self, key):
        self.key = key
        self.bin = bytearray()
        self.d = dict(asset=dict(version='2.0', generator='Milk Family · Rain Atelier'), scene=0,
                      scenes=[dict(name='回响谷 · 借一场晴', nodes=[])], buffers=[], bufferViews=[],
                      accessors=[], nodes=[], meshes=[], materials=[], textures=[], images=[])
        self.times = {}

    def view(self, b, target=None):
        v = dict(buffer=0,byteOffset=len(self.bin),byteLength=len(b))
        if target:
            v['target'] = target
        self.d['bufferViews'].append(v)
        self.bin.extend(b)
        self.bin.extend(bytes(-len(b)%4))
        return len(self.d['bufferViews'])-1

    def array(self, values, dim, dtype='<f4', target=None, limits=False, normalized=False):
        a = np.ascontiguousarray(values, dtype)
        types = {'<f4':5126, '<u2':5123, '<u4':5125, 'u1':5121}
        item = dict(bufferView=self.view(a.tobytes(), target),componentType=types[dtype],
                    type={1:'SCALAR',2:'VEC2',3:'VEC3',4:'VEC4',16:'MAT4'}[dim],count=a.size//dim)
        assert a.size%dim==0 and np.all(np.isfinite(a))
        if limits:
            a = a.reshape(-1,dim)
            item.update(min=a.min(axis=0).tolist(),max=a.max(axis=0).tolist())
        if normalized:
            item['normalized']=True
        self.d['accessors'].append(item)
        return len(self.d['accessors'])-1

    def material(self):
        for i, data in enumerate(atlases(self.key)):
            self.d['images'].append(dict(mimeType='image/jpeg',bufferView=self.view(data)))
            self.d['textures'].append(dict(source=i))
        pbr = dict(baseColorTexture=dict(index=0), metallicRoughnessTexture=dict(index=1),
                   metallicFactor=.31 if self.key=='verna' else .16,roughnessFactor=.88)
        self.d['materials'].append(dict(name='晴雨 · '+self.key, pbrMetallicRoughness=pbr,
            normalTexture=dict(index=2,scale=.32),doubleSided=True))

    def mesh(self, p, f, uv, n, blend=None):
        lengths = np.linalg.norm(n,axis=1,keepdims=True)
        # Three original atlas-seam normals in the gown are zero. Repair
        # only these samples from the surrounding oriented triangles.
        for i in np.flatnonzero(lengths[:,0]<1e-5):
            fan = p[f[(f==i).any(axis=1)]]
            normal = np.cross(fan[:,1]-fan[:,0],fan[:,2]-fan[:,0]).sum(axis=0)
            if np.linalg.norm(normal)<1e-14:
                raise ValueError('Isolated surface point')
            n[i] = normal/np.linalg.norm(normal)
            lengths[i]=1
        n = n / lengths
        attr = {'POSITION': self.array(p,3,target=34962,limits=True),
                'NORMAL': self.array(n,3,target=34962),
                'TEXCOORD_0': self.array(uv,2,target=34962)}
        if blend is not None:
            j,w = blend
            attr['JOINTS_0'] = self.array(j,4,'u1',34962)
            # Integer weights add to exactly 65535, avoiding cracks at UV boundaries.
            quantized = np.floor(w*65535+.5).astype(np.int32)
            quantized[:,0] += 65535-quantized.sum(axis=1)
            assert quantized.min()>=0 and quantized.max()<=65535
            attr['WEIGHTS_0'] = self.array(quantized,4,'<u2',34962,normalized=True)
        idx = self.array(f,1,'<u2' if len(p)<65536 else '<u4',34963)
        assert f.min()>=0 and f.max()<len(p)
        self.d['meshes'].append(dict(name='Costume',primitives=[dict(indices=idx, material=0, attributes=attr)]))
        self.d['scenes'][0]['nodes'].append(len(self.d['nodes']))
        self.d['nodes'].append(dict(mesh=0,name='Traveller.'+self.key,**(dict(skin=0) if blend is not None else {})))

    def skeleton(self, bones, weights):
        self.names = list(bones)
        self.idx = {name:i for i,name in enumerate(self.names)}
        self.points = {name:np.array(at,dtype=float) for name,(_,at) in bones.items()}
        inverse = []
        self.local = {}
        assert self.names[0]=='Root' and len(bones)<255
        self.d['scenes'][0]['nodes'].append(0)
        for i, (name, (parent, _)) in enumerate(bones.items()):
            loc = self.points[name].copy()
            if parent:
                loc -= self.points[parent]
                self.d['nodes'][self.idx[parent]].setdefault('children',[]).append(i)
            self.local[name] = loc
            self.d['nodes'].append(dict(name=name, translation=loc.tolist(),rotation=[0,0,0,1]))
            mat = np.eye(4)
            mat[3,:3] = -self.points[name]
            inverse.append(mat)
        self.d.update(skins=[dict(name='Skeleton.'+self.key, skeleton=0,joints=list(self.idx.values()),
                                   inverseBindMatrices=self.array(inverse,16))])
        w = np.column_stack([weights[name] for name in self.names]).astype(np.float32)
        assert np.isfinite(w).all() and w.min()>-1e-4 and np.min(w.sum(axis=1))>.98
        order = np.argsort(-w,axis=1,kind='stable')[:,:4]
        retained = np.maximum(0,np.take_along_axis(w,order,axis=1))
        return order,retained/retained.sum(axis=1,keepdims=True)

    def action(self, name, times, tracks):
        channels, samplers = [], []
        for (joint, path), raw in tracks.items():
            v = np.asarray(raw,dtype=np.float32)
            if len(v)!=len(times):raise ValueError((joint,path))
            if path=='translation':
                v = v + self.local[joint]
            if path=='rotation':
                flips = (v[:-1]*v[1:]).sum(axis=1)<0
                v[1:] *= np.cumprod(np.where(flips,-1.,1.))[:,None]
            if np.max(np.abs(v-v[0]))<1e-6:
                v=v[[0,-1]]
                t=times[[0,-1]]
            else:
                t=times
            token=t.tobytes()
            if token not in self.times:
                self.times[token] = self.array(t,1,limits=True)
            channels.append(dict(sampler=len(samplers),target=dict(node=self.idx[joint],path=path)))
            samplers.append(dict(input=self.times[token],output=self.array(v,v.shape[1])))
        self.d.setdefault('animations',[]).append(dict(name=name,channels=channels,samplers=samplers))

    def save(self, path):
        self.d['buffers']=[dict(byteLength=len(self.bin))]
        data = json.dumps(self.d,separators=(',',':'),allow_nan=False,ensure_ascii=False).encode()
        data += b' '*(-len(data)%4)
        size = 28+len(data)+len(self.bin)
        staged = path.with_suffix('.tmp')
        with staged.open('wb') as out:
            out.write(struct.pack('<4sIII4s',b'glTF',2,size,len(data),b'JSON'))
            out.write(data)
            out.write(struct.pack('<I4s',len(self.bin),b'BIN\0'))
            out.write(self.bin)
        os.replace(staged,path)
        print(path.name, f'{size/1e6:.2f} MB', len(self.d.get('animations',[])),'clips',flush=True)


def rig(key,suffix='',profile=None):
    with np.load(WORK/(key+suffix+'.npz')) as src:
        inputs = [src[field] for field in ('p','f','uv','n','rgb')]
    model = importlib.import_module(key)
    p,f,uv,n,bones,weights = model.bind(*inputs)
    center=np.array(bones['Root'][1],np.float32)
    p=p-center
    bones={name:(parent,np.array(q)-center) for name,(parent,q) in bones.items()}
    from finish import polish
    p,n=polish(p,f,n,weights,key)
    if profile:
        from contour import contour_guide,refine
        guide=contour_guide(key,center) if profile.get('restore',True) else None
        for spacing in profile['spacing']:
            record={}
            p,f,uv,n,weights=refine(key,p,f,uv,n,weights,record,spacing,guide)
            profile.setdefault('result',[]).append(record)
    return p,f,uv,n,bones,weights,model


def bake(key, mode, suffix, *, output=None, coarse=False):
    scene=Asset(key)
    profile=None
    if mode=='source':
        with np.load(WORK/(key+suffix+'.npz')) as src:
            scene.mesh(*[src[k] for k in ('p','f','uv','n')])
    else:
        if not coarse:
            # The two narrowest jaw outlines benefit from a second pass.
            profile={'spacing':[1.,.87] if key in ('eve','serenna') else [.818]}
        p,f,uv,n,bones,weights,model = rig(key,suffix,profile)
        blend = scene.skeleton(bones,weights)
        scene.soles = {side:p[(weights['Foot.'+side]+weights['Toe.'+side]>.75)&(p[:,1]<.075)]
                       for side in ('L','R')}
        print(key,len(bones),'joints',len(p),'vertices',len(f),'triangles',p.min(0),p.max(0),flush=True)
        scene.mesh(p,f,uv,n,blend)
        if mode=='game':
            from motion import animate
            animate(scene,model)
    scene.material()
    directory=output or (ASSETS if mode=='game' else WORK)
    scene.save(directory/('party-'+key+suffix+'.glb'))
    return profile


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('keys',nargs='*')
    parser.add_argument('--mode',choices=['game','source','bind'],default='game')
    parser.add_argument('--suffix',default='')
    parser.add_argument('--stage',help='new subdirectory of the build work area')
    parser.add_argument('--coarse',action='store_true',help='reproduce the previous topology for comparisons')
    args=parser.parse_args()
    if args.coarse and not args.stage:
        parser.error('a coarse build belongs under --stage')
    output=None
    if args.stage:
        if not args.stage.replace('-','').isalnum():
            parser.error('expected an alphanumeric stage name')
        output=WORK/'contour'/args.stage
        output.mkdir(parents=True,exist_ok=False)
    report={}
    for name in (args.keys or SOURCES):
        report[name]=bake(name,args.mode,args.suffix,output=output,coarse=args.coarse)
    if output:
        (output/'stats.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8')
