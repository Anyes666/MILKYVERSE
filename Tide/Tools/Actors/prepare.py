"""Offline GLB -> compact, deterministic TideActor streams for the Unity importer."""
import argparse
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import struct
import zlib

import numpy as np
import sys
if str(Path(__file__).resolve().parent) not in sys.path:
    sys.path.insert(0,str(Path(__file__).resolve().parent))
from portrait_atlas import atlas_path, portrait_map

DTYPES = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}
WIDTH = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
MIRROR = np.array([-1, 1, 1], dtype='f4')
QUAT = np.array([1, -1, -1, 1], dtype='f4')
SCHEMA = 'TIDEACT1'


def read_portraits(repo):
    """Read the same measured eye regions as the existing browser portrait renderer."""
    tide = json.loads((repo/'valley/art/tide/faces.json').read_text(encoding='utf-8'))
    star = (repo/'valley/src/starSilkFace.ts').read_text(encoding='utf-8')
    table = star.split('export const portraits:', 1)[1].split('\n};', 1)[0]
    # Parse numeric literals only. Do not evaluate source text or depend on Node.
    for key, record in re.findall(r'(\w+):\s*\{([^{}]+)\}', table):
        props = {}
        for field, values in re.findall(r'(\w+):\s*\[([^\]]+)\]', record):
            props[field] = [float(v) for v in values.split(',')]
        props['slope'] = float(re.search(r'slope:\s*([.\d-]+)', record).group(1))
        tide[key] = props
    for key, data in tide.items():
        for name, count in [('face', 4), ('left', 4), ('right', 4), ('iris', 4),
                            ('skin', 3), ('ink', 3), ('rhythm', 2)]:
            require(len(data[name]) == count, key + ' portrait ' + name)
    require(len(tide) == 13, 'expected 13 measured portrait rigs')
    return tide


def require(test, reason):
    if not test:
        raise ValueError(reason)


def save(path, blob):
    if path.exists() and path.read_bytes() == blob:
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + '.tmp')
    tmp.write_bytes(blob)
    tmp.replace(path)


class Actor:
    def __init__(self, blob, actor):
        self.id = actor
        self.portrait = None
        magic, version, length, n, kind = struct.unpack_from('<4sIIII', blob)
        require((magic, version, length, kind) == (b'glTF', 2, len(blob), 0x4E4F534A), 'GLB header')
        self.doc = json.loads(blob[20:20+n])
        count, kind = struct.unpack_from('<II', blob, 20+n)
        self.data = memoryview(blob)[28+n:]
        require(kind == 0x004E4942 and count == len(self.data), 'GLB buffer')
        self.arrays, self.images = {}, {}
        self.body = bytearray()
        self.stats = dict(vertices=0, triangles=0, maxWeights=0, shapes=0, clips=[])
        self.bounds = []

    def view(self, ref, count, size, dtype):
        v = self.doc['bufferViews'][ref['bufferView']]
        stride = v.get('byteStride', size * np.dtype(dtype).itemsize)
        offset = ref.get('byteOffset', 0)
        require(v.get('buffer', 0) == 0 and offset >= 0 and
                offset + (count - 1)*stride + size*np.dtype(dtype).itemsize <= v['byteLength'], 'buffer view')
        return np.ndarray((count, size), dtype=dtype, buffer=self.data,
                          offset=v.get('byteOffset', 0) + offset, strides=(stride, np.dtype(dtype).itemsize))

    def data_at(self, index):
        if index in self.arrays:
            return self.arrays[index]
        a = self.doc['accessors'][index]
        count, size, dtype = a['count'], WIDTH[a['type']], DTYPES[a['componentType']]
        data = self.view(a, count, size, dtype) if 'bufferView' in a else np.zeros((count, size), dtype)
        if 'sparse' in a:
            s = a['sparse']
            idx = self.view(s['indices'], s['count'], 1, DTYPES[s['indices']['componentType']])
            data = data.copy()
            data[idx[:, 0]] = self.view(s['values'], s['count'], size, dtype)
        if a.get('normalized'):
            data = np.maximum(-1, data.astype('f4') / np.iinfo(dtype).max)
        require(np.isfinite(data).all(), 'non-finite accessor')
        self.arrays[index] = data
        return data

    def write(self, values, dtype='<f4'):
        self.body.extend(np.asarray(values, dtype=dtype).tobytes())

    def texture(self, ref, channel):
        if not ref:
            return ''
        require(ref.get('texCoord', 0) == 0, 'secondary UV')
        tex = self.doc['textures'][ref['index']]
        img = self.doc['images'][tex['source']]
        ext = {'image/png': '.png', 'image/jpeg': '.jpg'}[img['mimeType']]
        v = self.doc['bufferViews'][img['bufferView']]
        offset = v.get('byteOffset', 0)
        name = f"_maps/{self.id}/{channel}{tex['source']}{ext}"
        self.images[name] = bytes(self.data[offset:offset+v['byteLength']])
        return name

    def material(self, m):
        p = m.get('pbrMetallicRoughness', {})
        albedo = p.get('baseColorTexture', {})
        transform = albedo.get('extensions', {}).get('KHR_texture_transform', {})
        require(not transform.get('rotation', 0), 'rotated texture')
        u, v = transform.get('scale', [1, 1])
        x, y = transform.get('offset', [0, 0])
        normal = m.get('normalTexture', {})
        name = m.get('name', self.id)
        alpha = m.get('alphaMode', 'OPAQUE')
        require(alpha in ('OPAQUE', 'MASK', 'BLEND'), 'alpha mode')
        return dict(name=name, color=p.get('baseColorFactor', [1]*4),
                    emission=m.get('emissiveFactor', [0]*3), metal=p.get('metallicFactor', 1),
                    roughness=p.get('roughnessFactor', 1), normalScale=normal.get('scale', 1),
                    # The UV origin is flipped when packing the vertices.
                    st=[u, v, x, 1-v-y], twoSided=m.get('doubleSided', False),
                    blend=alpha == 'BLEND',
                    cutoff=0 if alpha == 'OPAQUE' else m.get('alphaCutoff', .5 if alpha == 'MASK' else .02),
                    eye=bool(re.search(r'iris|cornea|eyes|虹膜|瞳', name, re.I)),
                    albedo=self.texture(albedo, 'color'), normal=self.texture(normal, 'normal'),
                    mask=self.texture(p.get('metallicRoughnessTexture'), 'mask'),
                    glow=self.texture(m.get('emissiveTexture'), 'color'))

    def node(self, i, n):
        require('matrix' not in n, 'expected TRS nodes')
        name = n.get('name', 'node'+str(i))
        require('/' not in name and bool(name), 'invalid bone path')
        return dict(name=name, children=n.get('children', []),
                    p=(MIRROR*n.get('translation', [0]*3)).tolist(),
                    q=(QUAT*n.get('rotation', [0, 0, 0, 1])).tolist(),
                    s=n.get('scale', [1]*3))

    def weights(self, attrs, count, bones):
        sets = 2 if 'JOINTS_1' in attrs else 1
        keys = lambda k: np.concatenate([self.data_at(attrs[k+str(i)]) for i in range(sets)], axis=1)
        w, j = keys('WEIGHTS_'), keys('JOINTS_')
        require(len(w) == count and w.shape == j.shape and np.all(w >= 0), 'weights')
        order = np.argsort(-w, axis=1, kind='stable')
        w = np.take_along_axis(w, order, axis=1)
        j = np.take_along_axis(j, order, axis=1)
        active = w > 0
        sizes = active.sum(axis=1)
        require(np.min(sizes) > 0 and np.max(j[active]) < bones, 'missing or invalid influence')
        self.stats['maxWeights'] = max(self.stats['maxWeights'], int(sizes.max()))
        # Unity accepts variable counts in descending weight order. Keep all eight on Aban.
        packed = np.empty(int(sizes.sum()), dtype=[('joint', '<u2'), ('weight', '<f4')])
        packed['joint'] = j[active]
        packed['weight'] = (w / w.sum(axis=1, keepdims=True))[active]
        self.write(sizes, 'u1')
        self.body.extend(packed.tobytes())

    def mesh(self, node, n, materials):
        m = self.doc['meshes'][n['mesh']]
        skin = self.doc['skins'][n['skin']] if 'skin' in n else {}
        joints = skin.get('joints', [])
        if joints:
            # GLB MAT4 accessors are column-major. C# reads them in the same order.
            bind = self.data_at(skin['inverseBindMatrices'])
            require(len(bind) == len(joints), 'bind count')
            f = np.array([-1, 1, 1, 1])
            self.write(bind * np.outer(f, f).ravel())
        shapes = m.get('extras', {}).get('targetNames', [])
        self.stats['shapes'] += len(shapes)
        parts, streams, cursor = [], {}, 0
        for prim in m['primitives']:
            attrs = prim['attributes']
            pos = self.data_at(attrs['POSITION']) * MIRROR
            count = len(pos)
            self.bounds.append([pos.min(axis=0), pos.max(axis=0)])
            require(prim.get('mode', 4) == 4, 'triangles only')
            indices = self.data_at(prim['indices']).reshape(-1, 3)
            require(indices.max() < count, 'index overflow')
            self.stats['triangles'] += len(indices)
            # The goldfish, costume and line on tide_reel use the same vertex streams.
            # Parts store signed indices relative to the current vertex cursor so
            # subsequent materials can point back without copying or splitting seams.
            signature = json.dumps([attrs, prim.get('targets', [])], sort_keys=True)
            if signature in streams:
                self.write(indices[:, (0, 2, 1)].astype('i4') + (streams[signature]-cursor), '<i4')
                parts.append(dict(count=0, indices=indices.size, uv=False, colors=False, mat=prim['material']))
                continue
            streams[signature] = cursor
            cursor += count
            self.stats['vertices'] += count
            self.write(pos)
            self.write(self.data_at(attrs['NORMAL']) * MIRROR)
            has_uv, has_color = 'TEXCOORD_0' in attrs, 'COLOR_0' in attrs
            if has_uv:
                uv = self.data_at(attrs['TEXCOORD_0']).copy()
                uv[:, 1] = 1-uv[:, 1]
                self.write(uv)
            detail=bool(self.portrait and has_uv and prim['material']==0)
            if detail:
                sheet,face_uv=portrait_map(self.id,self.portrait,pos*MIRROR,
                                           self.data_at(attrs['TEXCOORD_0']),indices)
                name=f'_maps/{self.id}/colorFace.png'
                self.images[name]=sheet
                materials[0]['closeup']=name
                self.write(face_uv)
            if has_color:
                c = self.data_at(attrs['COLOR_0'])
                rgba = np.ones((count, 4), dtype='f4')
                rgba[:, :c.shape[1]] = c
                self.write(np.rint(np.clip(rgba, 0, 1)*255), 'u1')
            if joints:
                self.weights(attrs, count, len(joints))
            targets = prim.get('targets', [])
            require(len(targets) == len(shapes), 'morph count')
            for target in targets:
                self.write(self.data_at(target['POSITION']) * MIRROR)
                if 'NORMAL' in target:
                    self.write(self.data_at(target['NORMAL']) * MIRROR)
                else:
                    self.write(np.zeros_like(pos))
            self.write(indices[:, (0, 2, 1)], '<i4')
            parts.append(dict(count=count, indices=indices.size, uv=has_uv, colors=has_color, detail=detail,
                              mat=prim['material']))
        return dict(node=node, joints=joints, parts=parts, shapes=shapes,
                    defaults=n.get('weights', m.get('weights', [0]*len(shapes))),
                    tangents=any(materials[p['mat']]['normal'] for p in parts))

    def clip(self, a, meshes):
        tracks = []
        duration = 0.
        for ch in a['channels']:
            s = a['samplers'][ch['sampler']]
            kind = s.get('interpolation', 'LINEAR')
            require(kind in ('STEP', 'LINEAR'), 'animation interpolation')
            node, path = ch['target']['node'], ch['target']['path']
            time = self.data_at(s['input'])[:, 0]
            require(len(time) > 0 and (np.diff(time) > 0).all(), 'non-monotonic time')
            duration = max(duration, float(time[-1]))
            data = self.data_at(s['output']).reshape(len(time), -1)
            if path == 'rotation':
                data = data * QUAT
                data /= np.linalg.norm(data, axis=1, keepdims=True)
                dots = np.sum(data[1:]*data[:-1], axis=1)
                data[1:] *= np.cumprod(np.where(dots < 0, -1, 1))[:, None]
            elif path == 'translation':
                data = data * MIRROR
            elif path == 'weights':
                require(data.shape[1] == len(meshes[node]['shapes']), 'shape animation count')
                data = data*100
            else:
                require(path == 'scale', 'animation track')
            require(np.isfinite(data).all(), 'invalid animation')
            if len(time) > 2 and np.all(data == data[0]):
                time, data = time[[0, -1]], data[[0, -1]]
            tracks.append(dict(node=node, path=path, count=len(time), step=kind == 'STEP'))
            self.write(time)
            self.write(data.T)
        require(duration > 0 and a['name'] not in self.stats['clips'], 'clip name or duration')
        self.stats['clips'].append(a['name'])
        return dict(name=a['name'], tracks=tracks, duration=duration)

    def encode(self):
        nodes = [self.node(i, n) for i, n in enumerate(self.doc['nodes'])]
        mats = [self.material(m) for m in self.doc['materials']]
        meshes = {i: self.mesh(i, n, mats) for i, n in enumerate(self.doc['nodes']) if 'mesh' in n}
        clips = [self.clip(a, meshes) for a in self.doc.get('animations', [])]
        meta = dict(nodes=nodes, materials=mats, meshes=list(meshes.values()), clips=clips,
                    portrait=self.portrait)
        corners = np.array(self.bounds).reshape(-1, 3)
        self.stats.update(min=corners.min(axis=0).tolist(), max=corners.max(axis=0).tolist(),
                          textures=len(self.images), meshes=len(meshes))
        data = json.dumps(meta, ensure_ascii=False, separators=(',', ':'), allow_nan=False).encode()
        z = zlib.compressobj(3, wbits=-15)
        return SCHEMA.encode() + z.compress(struct.pack('<I', len(data)) + data + self.body) + z.flush()


def prepare(assets, target, only=None):
    inputs = [*sorted(assets.glob('party-*.glb')), *sorted((assets/'tide/catalog').glob('*.glb'))]
    require(inputs, 'No GLBs found under game/assets')
    importer = Path(__file__).read_bytes()
    portraits = read_portraits(Path(__file__).resolve().parents[3])
    cachefile = target/'.tide-cache.json'
    cache = json.loads(cachefile.read_text(encoding='utf-8')) if cachefile.exists() else {}
    updated, seen = 0, set()
    for path in inputs:
        key = path.stem.removeprefix('party-')
        if only and key not in only:
            continue
        require(re.fullmatch('[a-z0-9_-]+', key) and key not in seen, 'duplicate or invalid id')
        seen.add(key)
        blob = path.read_bytes()
        digest = sha256(blob).hexdigest()
        profile = portraits.get(key)
        portrait_source=b''
        if profile:
            portrait_source=Path(__file__).with_name('portrait_atlas.py').read_bytes()+sha256(atlas_path(key).read_bytes()).digest()
        version = sha256(importer + portrait_source + json.dumps(profile, sort_keys=True).encode()).hexdigest()
        old = cache.get(key, {})
        if (old.get('source') == digest and old.get('importer') == version and
                all((target/p).exists() and sha256((target/p).read_bytes()).hexdigest() == h
                    for p, h in old['outputs'].items())):
            continue
        try:
            actor = Actor(blob, key)
            actor.portrait = profile
            stream = actor.encode()
        except Exception as error:
            raise ValueError(f'{key}: {error}') from error
        outputs = {**actor.images, key+'.tideactor': stream}
        for name, data in outputs.items():
            save(target/name, data)
        cache[key] = dict(source=digest, importer=version, stats=actor.stats,
                          outputs={k: sha256(v).hexdigest() for k, v in outputs.items()})
        updated += 1
    require(seen and (not only or set(only) == seen), 'missing requested GLBs')
    save(cachefile, json.dumps(cache, ensure_ascii=False, sort_keys=True, indent=1).encode())
    print(f'Tide Actors: {len(seen)} models, converted {updated}, cache hits {len(seen)-updated}')


if __name__ == '__main__':
    project = Path(__file__).resolve().parents[2]
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, default=Path(os.environ.get('TIDE_ACTOR_SOURCE', project.parent/'game/assets')))
    parser.add_argument('--output', type=Path, default=project/'Assets/Resources/Actors')
    parser.add_argument('--only', nargs='+')
    args = parser.parse_args()
    prepare(args.source, args.output, args.only)
