"""Build a UV-preserving compact source for each rig, retaining original GLB spaces."""
import argparse
import io
import json
from pathlib import Path
import struct
import subprocess
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]
WORK = REPO / 'valley/node_modules/.starfall'
ASSETS = REPO / 'game/assets'
SOURCES = {
    'eve': ('伊芙琳_混元3D八视图', 142000),
    'verna': ('紫夜女王 · 薇尔娜', 128000),
    'sunny': ('晴铃_混元3D_独立高清八视图', 112000),
    'peach': ('粉发手办_混元3D八视图', 119000),
    'aster': ('蓝发星星猫_混元3D八视图', 109000),
    'shiori': ('雾岛栞_混元3D八视图', 135000),
    'mio': ('月见里澪_持伞站姿_混元3D八视图', 143000),
    'milu': ('米露_混元3D八视图', 124000),
    'serenna': ('瑟琳娜_双手护鸟_混元3D八视图', 148000),
}


def source(key):
    files = list((REPO/'角色参考图'/SOURCES[key][0]).glob('*.glb'))
    if len(files) != 1:
        raise ValueError(f'{key} requires one GLB, got {len(files)}')
    return files[0]


def load(path):
    with path.open('rb') as stream:
        magic, version, size, length, kind = struct.unpack('<4sIII4s', stream.read(20))
        assert magic == b'glTF' and version == 2 and kind == b'JSON' and size == path.stat().st_size
        doc = json.loads(stream.read(length))
        data_size, chunk = struct.unpack('<I4s', stream.read(8))
        assert chunk == b'BIN\x00'
        base = stream.tell()

    def view(index):
        v = doc['bufferViews'][index]
        with path.open('rb') as stream:
            stream.seek(base+v.get('byteOffset', 0))
            return stream.read(v['byteLength'])

    def array(index):
        a = doc['accessors'][index]
        dim = dict(VEC2=2, VEC3=3, VEC4=4, SCALAR=1, MAT4=16)[a['type']]
        dtype = {5126:'<f4',5125:'<u4',5123:'<u2',5121:'<u1'}[a['componentType']]
        return np.frombuffer(view(a['bufferView']), dtype=dtype, count=a['count']*dim,
                             offset=a.get('byteOffset', 0)).reshape(-1,dim)
    return doc, view, array


def prepare(key, triangles, suffix='', lock=None):
    file = source(key)
    name = key+suffix
    subprocess.run(['node', str(HERE/'reduce.mjs'), str(file), name, str(triangles)] +
                   ([str(lock)] if lock else []), check=True)
    doc, view, array = load(file)
    primitive = doc['meshes'][0]['primitives'][0]
    indices = np.fromfile(WORK/(name+'.idx'), dtype='<u4')
    remap, order = np.unique(indices, return_inverse=True)
    f = order.reshape(-1,3).astype(np.int32)
    p, uv, n = [array(primitive['attributes'][k])[remap] for k in ['POSITION','TEXCOORD_0','NORMAL']]
    # A handful of zero-area triangles in the silver train have no valid
    # normals. Compact the index map before binding to drop only these points.
    tri=p[f].astype('f8')
    keep=np.linalg.norm(np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]),axis=1)>1.e-12
    if not keep.all():
        used, dense = np.unique(f[keep], return_inverse=True)
        p,uv,n = p[used],uv[used],n[used]
        f = dense.reshape(-1,3).astype(np.int32)
    # Vertex swatches assist separation of garment and hair in the rigging step.
    atlas = view(doc['images'][0]['bufferView'])
    with Image.open(io.BytesIO(atlas)) as image:
        w,h = image.size
        pixels = image.load()
        col, row = (uv * (w,h)).astype(int).T
        rgb = np.array([pixels[i%w, j%h] for i,j in zip(col,row)], np.float32) / 255.
    assert all(np.isfinite(a).all() for a in (p,uv,n,rgb)) and f.max() == len(p)-1
    np.savez(WORK/(name+'.npz'),p=p,f=f,uv=uv,n=n,rgb=rgb)
    print(key, len(p),'vertices',len(f),'triangles',w,h,flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('keys', nargs='*')
    parser.add_argument('--target', type=int)
    parser.add_argument('--suffix', default='')
    args = parser.parse_args()
    WORK.mkdir(exist_ok=True,parents=True)
    for key in (args.keys or SOURCES):
        prepare(key, args.target or SOURCES[key][1], args.suffix)
