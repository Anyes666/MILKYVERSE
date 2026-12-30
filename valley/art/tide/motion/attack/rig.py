"""Baking utilities for the 21 existing party rigs. Metres in unscaled glTF space."""
from pathlib import Path
import json

import numpy as np
from scipy.spatial.transform import Rotation as R, Slerp

MOVES = json.loads((Path(__file__).resolve().parents[3] / 'party-moves.json').read_text('utf8'))
SLOTS = ('light', 'follow', 'finish', 'charged', 'cast', 'ultimate')
DIMS = {'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16, 'SCALAR': 1}
TYPES = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}
IDENTITY = [0., 0., 0., 1.]
SIDES = (('L', 1), ('R', -1))


def smooth(x):
    x = np.clip(x, 0., 1.)
    return x*x*(3.-2.*x)


def ease(t, keys):
    """Cubic key intervals with a true hold between repeated values."""
    times, values = zip(*keys)
    values = np.asarray(values)
    i = np.clip(np.searchsorted(times, t) - 1, 0, len(times)-2)
    a = np.take(times, i)
    f = smooth((t-a)/(np.take(times, i+1)-a))
    if values.ndim > 1:
        f = f[:, None]
    return values[i] + (values[i+1]-values[i])*f


def axis(x, y, z):
    return np.column_stack(np.broadcast_arrays(x, y, z))


def apply(m, v):
    return np.einsum('...ij,...j->...i', m[..., :3, :3], v) + m[..., :3, 3]


def sample(t, v, times, path):
    if len(t) == 1:
        return v[[0]*len(times)]
    if path == 'rotation':
        return Slerp(t, R.from_quat(v))(np.clip(times, t[0], t[-1])).as_quat()
    return np.column_stack([np.interp(times, t, col) for col in v.T])


def continuous(q):
    q = q / np.linalg.norm(q, axis=1, keepdims=True)
    q[1:] *= np.cumprod(np.where(np.sum(q[:-1]*q[1:], axis=1) < 0., -1., 1.))[:, None]
    return q


class Rig:
    def __init__(self, actor, doc, blob):
        self.actor, self.g, self.blob = actor, doc, blob
        self.profile = MOVES[actor]
        self.scale = self.profile['scale']
        self.names = {node['name']: i for i, node in enumerate(doc['nodes'])}
        self.nodes = doc['nodes']
        self.parent = {child: i for i, node in enumerate(self.nodes) for child in node.get('children', [])}
        self.order = []

        def visit(i):
            self.order.append(i)
            for child in self.nodes[i].get('children', []):
                visit(child)

        for root in doc['scenes'][0]['nodes']:
            visit(root)
        self.bind = self.world({}, 1)[0]
        self.rest = {name: R.from_matrix(self.bind[n, :3, :3]) for name, n in self.names.items()}
        self.cache = {}
        self.clips = {a['name']: self.read_clip(a) for a in doc['animations']
                      if a['name'] in {'Idle', 'Charged', *(self.profile[k]['clip'] for k in SLOTS if k != 'charged')}}
        self.skin = doc['skins'][0]
        self.inverse = self.read(self.skin['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
        self.footprints = self.sole_vertices()

    def read(self, i):
        a = self.g['accessors'][i]
        view = self.g['bufferViews'][a['bufferView']]
        dim, dtype = DIMS[a['type']], np.dtype(TYPES[a['componentType']])
        offset = a.get('byteOffset', 0)+view.get('byteOffset', 0)
        values = np.ndarray((a['count'], dim), dtype, self.blob, offset,
                            strides=(view.get('byteStride', dtype.itemsize*dim), dtype.itemsize)).copy()
        if a.get('normalized', False):
            return values.astype(float)/np.iinfo(dtype).max
        return values

    def read_clip(self, anim):
        out = {}
        for channel in anim['channels']:
            node, path = channel['target']['node'], channel['target']['path']
            sampler = anim['samplers'][channel['sampler']]
            assert anim['name'] == 'Idle' or sampler.get('interpolation', 'LINEAR') == 'LINEAR'
            t = self.read(sampler['input']).ravel()
            out[self.nodes[node]['name'], path] = (t, self.read(sampler['output']).reshape(len(t), -1))
        return out

    def append(self, v, kind, component=5126, bounds=False):
        arr = np.ascontiguousarray(v, dtype=TYPES[component]).reshape(-1, DIMS[kind])
        if not np.isfinite(arr).all():
            raise ValueError((self.actor, kind))
        key = (kind, component, bounds, arr.tobytes())
        if key not in self.cache:
            self.blob.extend(bytes(-len(self.blob) % 4))
            a = dict(bufferView=len(self.g['bufferViews']), componentType=component, count=len(arr), type=kind)
            if bounds:
                a.update(min=arr.min(0).tolist(), max=arr.max(0).tolist())
            self.g['bufferViews'].append(dict(buffer=0, byteOffset=len(self.blob), byteLength=arr.nbytes))
            self.blob.extend(key[-1])
            self.cache[key] = len(self.g['accessors'])
            self.g['accessors'].append(a)
        return self.cache[key]

    def put_clip(self, name, times, tracks, markers):
        anim = dict(name=name, channels=[], samplers=[], extras={'echoValley': markers})
        for (node, path), v in tracks.items():
            if path == 'rotation':
                v = continuous(v)
            constant = np.max(np.abs(v-v[0])) < 1e-7
            t = times[[0, -1]] if constant else times
            if constant:
                v = v[[0, -1]]
            assert (np.diff(t.astype('f')) > 0).all()
            kind = {'rotation': 'VEC4', 'weights': 'SCALAR'}.get(path, 'VEC3')
            anim['channels'].append(dict(sampler=len(anim['samplers']), target=dict(node=self.names[node], path=path)))
            anim['samplers'].append(dict(input=self.append(t, 'SCALAR', bounds=True),
                                         output=self.append(v, kind), interpolation='LINEAR'))
        clips = self.g['animations']
        for i, src in enumerate(clips):
            if src['name'] == name:
                clips[i] = anim
                break
        else:
            clips.append(anim)

    def world(self, tracks, count):
        m = np.broadcast_to(np.eye(4), (count, len(self.nodes), 4, 4)).copy()
        for i in self.order:
            node = self.nodes[i]
            key = node['name']
            rot = tracks.get((key, 'rotation'), node.get('rotation', IDENTITY))
            scale = np.asarray(tracks.get((key, 'scale'), node.get('scale', [1., 1., 1.])))
            m[:, i, :3, :3] = R.from_quat(rot).as_matrix() * scale[..., None, :]
            m[:, i, :3, 3] = tracks.get((key, 'translation'), node.get('translation', [0., 0., 0.]))
            if i in self.parent:
                m[:, i] = m[:, self.parent[i]] @ m[:, i]
        return m

    def sole_vertices(self):
        """Keep every low vertex, both weight sets. Rolling shells need both hemispheres."""
        samples = []
        for node in self.nodes:
            if 'skin' not in node:
                continue
            for prim in self.g['meshes'][node['mesh']]['primitives']:
                attr = prim['attributes']
                pts = self.read(attr['POSITION'])
                mask = np.ones(len(pts), bool) if self.actor == 'egg' else pts[:, 1] < .17/self.scale
                if not np.any(mask):
                    continue
                coords = np.column_stack((pts[mask], np.ones(mask.sum())))
                blocks = []
                for k in ('0', '1'):
                    if 'JOINTS_'+k not in attr:
                        continue
                    idx = self.read(attr['JOINTS_'+k])[mask]
                    weights = self.read(attr['WEIGHTS_'+k])[mask]
                    for j in np.unique(idx):
                        w = (weights*(idx == j)).sum(1)
                        select = np.flatnonzero(w > 0)
                        if select.size:
                            blocks.append((j, select, coords[select]*w[select, None]))
                samples.append((len(coords), blocks))
        return samples

    def sole(self, world):
        rows = (world[:, self.skin['joints']] @ self.inverse)[:, :, 1, :]
        lowest = np.full(len(world), np.inf)
        for count, blocks in self.footprints:
            y = np.zeros((len(world), count))
            for j, select, weighted in blocks:
                y[:, select] += np.einsum('fi,vi->fv', rows[:, j], weighted)
            lowest = np.minimum(lowest, y.min(1))
        return lowest

    def rotation(self, name, xyz, base=None):
        basis = self.rest[name]
        local = R.from_quat(self.nodes[self.names[name]].get('rotation', IDENTITY) if base is None else base)
        delta = R.from_euler('xyz', xyz, degrees=True)
        return (local*basis.inv()*delta*basis).as_quat()


