"""Read our uncompressed, single-buffer party assets and replace local curves."""
import json
import struct
from pathlib import Path

import numpy as np
from scipy.spatial.transform import Rotation as Rot, Slerp


VALLEY = Path(__file__).resolve().parents[3]
ROOT = VALLEY.parent
STAGE = VALLEY / 'node_modules/.tide/stride'
SOURCE = STAGE.parent / 'before/game/assets'
DISTANCES = json.loads(Path(__file__).with_name('distances.json').read_text(encoding='utf8'))
PROFILE = json.loads((VALLEY / 'art/party-moves.json').read_text(encoding='utf8'))
FOUNDERS = ('frog', 'mouse', 'egg', 'aban')
LANTERNS = ('ember', 'brook', 'gale', 'moss', 'volt', 'frost', 'dune', 'luna')
ORIGINALS = tuple(k for k in DISTANCES if not k.startswith('tide_'))
LOOPS = ('Walk', 'Run', 'Sprint')
ACCENTS = ('Start', 'Stop', 'TurnL', 'TurnR')


def read_glb(path):
    raw = path.read_bytes()
    header, version, total, length, kind = struct.unpack_from('<4sIII4s', raw)
    assert header == b'glTF' and version == 2 and total == len(raw) and kind == b'JSON'
    gltf = json.loads(raw[20:20+length])
    n, kind = struct.unpack_from('<I4s', raw, 20+length)
    assert kind == b'BIN\0' and len(gltf['buffers']) == 1 and n == len(raw)-28-length
    return gltf, bytearray(raw[28+length:])


def pad(data, fill=b'\0'):
    return data+fill*(-len(data) % 4)


def write_glb(path, gltf, blob):
    assert path.resolve().parent != SOURCE.resolve()
    gltf['buffers'][0]['byteLength'] = len(blob)
    meta = pad(json.dumps(gltf, ensure_ascii=False, separators=(',', ':'), allow_nan=False).encode(), b' ')
    data = pad(blob)
    header = struct.pack('<4sIII4s', b'glTF', 2, 28+len(meta)+len(data), len(meta), b'JSON')
    path.parent.mkdir(exist_ok=True, parents=True)
    path.write_bytes(header+meta+struct.pack('<I4s', len(data), b'BIN\0')+data)


def array(gltf, blob, index):
    a = gltf['accessors'][index]
    v = gltf['bufferViews'][a['bufferView']]
    typ = np.dtype({5126:'<f4', 5123:'<u2', 5121:'u1', 5125:'<u4'}[a['componentType']])
    size = {'MAT4':16, 'VEC4':4, 'VEC3':3, 'VEC2':2, 'SCALAR':1}[a['type']]
    start = a.get('byteOffset',0)+v.get('byteOffset',0)
    stride = v.get('byteStride',size*typ.itemsize)
    return np.ndarray((a['count'], size), dtype=typ, buffer=blob,
                      offset=start, strides=(stride,typ.itemsize)).copy()


def compact(gltf, blob):
    """Re-index all live animation/skin/geometry data and embedded images."""
    assert all(not v.get('extensions') for v in gltf['bufferViews'])
    assert set(gltf.get('extensionsUsed', [])) <= {
        'KHR_texture_transform','KHR_materials_specular','KHR_materials_ior','KHR_materials_unlit'}
    refs = [(s,'inverseBindMatrices') for s in gltf['skins'] if 'inverseBindMatrices' in s]
    for m in gltf['meshes']:
        for p in m['primitives']:
            if 'indices' in p:
                refs.append((p,'indices'))
            for attrs in [p['attributes'],*p.get('targets',[])]:
                refs.extend((attrs,k) for k in attrs)
    for a in gltf['animations']:
        for s in a['samplers']:
            refs.extend([(s,'input'),(s,'output')])
    def reindex(items, refs):
        keep = sorted(set(obj[key] for obj,key in refs))
        remap = {x:i for i,x in enumerate(keep)}
        for obj,key in refs:
            obj[key] = remap[obj[key]]
        return [items[x] for x in keep]
    gltf['accessors'] = reindex(gltf['accessors'],refs)
    views = [(a,'bufferView') for a in gltf['accessors']+gltf.get('images',[]) if 'bufferView' in a]
    for a in gltf['accessors']:
        if 'sparse' in a:
            views.extend((a['sparse'][k],'bufferView') for k in ('indices','values'))
    gltf['bufferViews'] = reindex(gltf['bufferViews'],views)
    out = bytearray()
    for v in gltf['bufferViews']:
        start = v.get('byteOffset',0)
        v['byteOffset'] = len(out)
        out.extend(pad(blob[start:start+v['byteLength']]))
    gltf['buffers'][0]['byteLength'] = len(out)
    return out


class Tracks:
    def __init__(self, gltf, blob):
        self.gltf = gltf
        self.blob = blob
        self.cache = {}

    def accessor(self, x, typ, time=False):
        x = np.ascontiguousarray(x, dtype='<f4')
        assert np.isfinite(x).all()
        key = (typ,time,x.tobytes())
        if key in self.cache:
            return self.cache[key]
        views = self.gltf['bufferViews']
        views.append(dict(buffer=0, byteOffset=len(self.blob), byteLength=x.nbytes))
        self.blob.extend(x.tobytes())
        a = dict(bufferView=len(views)-1, type=typ, componentType=5126, count=len(x))
        if time:
            a.update(min=[float(x[0])], max=[float(x[-1])])
        acc = self.gltf['accessors']
        index = len(acc)
        acc.append(a)
        self.cache[key] = index
        return index

    def replace(self, name, seconds, curves, extras):
        clip = dict(name=name,channels=[],samplers=[],extras=extras)
        for (node,path),values in curves.items():
            values = np.asarray(values).copy()
            if path == 'rotation':
                values = Rot.from_quat(values).as_quat()
                signs = np.where((values[1:]*values[:-1]).sum(axis=1)<0,-1.,1.)
                values[1:] *= signs.cumprod()[:,None]
            if np.max(abs(values-values[:1])) < 2e-6:
                values = values[[0,-1]]
            t = self.accessor(np.linspace(0,seconds,len(values)), 'SCALAR', True)
            typ = 'VEC4' if path=='rotation' else 'VEC3'
            if path=='weights':
                values = values.flatten()
                typ = 'SCALAR'
            out = self.accessor(values,typ)
            clip['channels'].append(dict(sampler=len(clip['samplers']),target=dict(node=node,path=path)))
            clip['samplers'].append(dict(input=t,output=out,interpolation='LINEAR'))
        anim = self.gltf['animations']
        at = next((i for i,a in enumerate(anim) if a['name']==name),len(anim))
        anim[at:at+1] = [clip]
        self.gltf['buffers'][0]['byteLength'] = len(self.blob)


class Rig:
    def __init__(self, key, gltf, blob):
        self.key = key
        self.scale = PROFILE[key]['scale']
        self.human = key not in FOUNDERS+LANTERNS
        self.nodes = gltf['nodes']
        self.index = {n['name']:i for i,n in enumerate(self.nodes)}
        self.parents = {self.nodes[child]['name']:n['name'] for n in self.nodes for child in n.get('children',[])}
        self.gltf = gltf
        self.blob = blob
        skin = gltf['skins'][0]
        self.joints = [self.nodes[i]['name'] for i in skin['joints']]
        ibm = array(gltf,blob,skin['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
        world = np.linalg.inv(ibm)
        self.at = dict(zip(self.joints,world[:,:3,3].astype(float)*self.scale))
        self.basis = {k:Rot.from_matrix(m[:3,:3]) for k,m in zip(self.joints,world)}
        self.soles = {}
        for side in ('L','R') if key!='egg' else ('Body',):
            indices = [i for i,n in enumerate(self.joints) if n in ('Foot.'+side,'Toe.'+side,'Body')]
            soles = []
            for m in gltf['meshes']:
                for p in m['primitives']:
                    attrs = p['attributes']
                    if 'JOINTS_0' not in attrs:
                        continue
                    j = array(gltf,blob,attrs['JOINTS_0'])
                    keep = np.isin(j[:,0],indices)
                    if keep.any():
                        soles.append(array(gltf,blob,attrs['POSITION'])[keep]*self.scale)
            self.soles[side] = np.vstack(soles).astype(float)
        self.source = {name:self.channels(name) for name in ('Idle',PROFILE[key]['walk'])}

    def channels(self,name):
        a = next(a for a in self.gltf['animations'] if a['name']==name)
        channels = {}
        for ch in a['channels']:
            sampler = a['samplers'][ch['sampler']]
            target = ch['target']
            t = array(self.gltf,self.blob,sampler['input']).flatten().astype(float)
            x = array(self.gltf,self.blob,sampler['output']).reshape(len(t),-1).astype(float)
            channels[target['node'],target['path']] = t,x
        return channels

    def sample(self,channels,phase):
        result = {}
        duration = max(t[-1] for t,x in channels.values())
        for k,(t,x) in channels.items():
            f = np.clip(phase*duration, t[0], t[-1])
            if len(t)==1 or np.max(abs(x-x[:1]))<1e-7:
                result[k] = np.tile(x[0],(len(phase),1))
            elif k[1]=='rotation':
                result[k] = Slerp(t,Rot.from_quat(x))(f).as_quat()
            else:
                result[k] = np.column_stack([np.interp(f,t,v) for v in x.T])
        return result

    def bind(self,name,path):
        return np.array(self.nodes[self.index[name]].get(path,{
            'rotation':[0,0,0,1], 'translation':[0,0,0], 'scale':[1,1,1]}[path]),float)

    def fk(self,curves,name,n):
        chain = []
        while name in self.joints:
            chain.append(name)
            name = self.parents.get(name)
        p = np.zeros((n,3))
        rot = Rot.identity(n)
        for name in reversed(chain):
            i = self.index[name]
            p += rot.apply(curves.get((i,'translation'),self.bind(name,'translation')))*self.scale
            rot *= Rot.from_quat(curves.get((i,'rotation'),self.bind(name,'rotation')))
        return p,rot

