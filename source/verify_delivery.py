"""Check the self-contained page and the actual exported triangle geometry."""
import base64
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import struct

import numpy as np

ROOT = Path(__file__).resolve().parents[1]


class AssetReader(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_model = False
        self.data = []
        self.external = []
        self.images = 0

    def handle_starttag(self, tag, attrs):
        at = dict(attrs)
        if tag == 'script':
            self.in_model = at.get('id') == 'asset'
        if tag == 'img':
            self.images += 1
        for key in ('src', 'href', 'poster'):
            if key in at and not at[key].startswith(('data:', '#')):
                self.external.append(at[key])

    def handle_endtag(self, tag):
        if tag == 'script':
            self.in_model = False

    def handle_data(self, data):
        if self.in_model:
            self.data.append(data)


def cyclic_order(faces):
    first = np.argmin(faces, axis=1)
    reordered = np.take_along_axis(faces, (first[:, None] + np.arange(3)) % 3, axis=1)
    return reordered[np.lexsort(reordered.T[::-1])]


def verify():
    page = ROOT / 'index.html'
    reader = AssetReader()
    reader.feed(page.read_text(encoding='utf-8'))
    destination = ROOT / 'verification' / 'rig'
    asset = (ROOT / 'model' / 'character-rigged.glb').read_bytes()
    assert base64.b64decode(''.join(reader.data).strip(), validate=True) == asset
    assert not reader.external and reader.images == 8
    magic, version, total, json_size, marker = struct.unpack_from('<4s4I', asset)
    assert (magic, version, total, marker) == (b'glTF', 2, len(asset), 0x4e4f534a)
    gltf = json.loads(asset[20:20+json_size]); bin_offset = 28 + json_size
    assert all('uri' not in b for b in gltf['buffers'])
    mesh_nodes = [n for n in gltf['nodes'] if 'mesh' in n]
    assert len(mesh_nodes) == len(gltf['meshes']) == 6 and all(n['skin']==0 for n in mesh_nodes)
    assert len(gltf['skins'])==1
    joints=gltf['skins'][0]['joints']
    joint_names={gltf['nodes'][i]['name'] for i in joints}
    expected_helpers={joint+side for joint in ('ShoulderSupport','ElbowSupport') for side in ('.L','.R')}
    assert len(joints)==23 and expected_helpers<=joint_names
    assert {a['name'] for a in gltf['animations']}=={'Groove','Hop','Wave'}
    for animation in gltf['animations']:
        rotating={gltf['nodes'][c['target']['node']]['name'] for c in animation['channels']
                  if c['target']['path']=='rotation'}
        expected=expected_helpers-{'ElbowSupport.R'} if animation['name']=='Wave' else expected_helpers
        assert expected<=rotating
    source = np.load(destination / 'build' / 'mesh_final.npz')
    snapshots = np.load(destination / 'build' / 'poses.npz')
    stems = {'body_arms_feet':'body', 'left_eye':'eye_L', 'right_eye':'eye_R',
             'left_pupil':'pupil_L', 'right_pupil':'pupil_R', 'frown':'mouth'}

    def get(i):
        a = gltf['accessors'][i]
        view = gltf['bufferViews'][a['bufferView']]
        offset = bin_offset + view.get('byteOffset',0) + a.get('byteOffset',0)
        size = {'SCALAR':1,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
        dtype = {5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'}[a['componentType']]
        return np.frombuffer(asset, dtype, a['count']*size, offset).reshape(-1,size)

    triangles = 0; order=[]
    for mesh in gltf['meshes']:
        stem = stems[mesh['name']]
        p = mesh['primitives'][0]; attrs = p['attributes']
        v = get(attrs['POSITION']); n = get(attrs['NORMAL']); col = get(attrs['COLOR_0'])
        idx = get(p['indices']).reshape(-1,3)
        old_v = source[stem+'_v'][:,[0,2,1]].copy(); old_v[:,2] *= -1
        old_idx = source[stem+'_f']
        assert np.isfinite(v).all() and np.isfinite(n).all() and np.isfinite(col).all()
        assert np.abs(np.linalg.norm(n,axis=1)-1).max()<1e-4
        assert col.min()>=0 and col.max()<=1 and idx.max()<len(v)
        if stem=='body': assert 'JOINTS_1' in attrs and 'WEIGHTS_1' in attrs
        slots=[n for n in ('0','1') if 'JOINTS_'+n in attrs]
        joint=np.column_stack([get(attrs['JOINTS_'+n]) for n in slots])
        weight=np.column_stack([get(attrs['WEIGHTS_'+n]) for n in slots])
        assert joint.max()<len(joints) and np.isfinite(weight).all() and weight.min()>=0
        assert np.max(np.abs(weight.sum(axis=1)-1))<1e-5
        unique, mapping = np.unique(np.round(np.vstack([v,old_v]),6),axis=0,return_inverse=True)
        a = cyclic_order(mapping[:len(v)][idx]); b = cyclic_order(mapping[len(v):][old_idx])
        assert np.array_equal(a,b), mesh['name']
        lookup=np.full(len(unique),-1,dtype=int);lookup[mapping[len(v):]]=np.arange(len(old_v))
        remap=lookup[mapping[:len(v)]];assert remap.min()>=0
        order.append((stem,remap))
        triangles += len(idx)
    samples=[(clip,frame) for clip,frames in [('Groove',[0,24,48]),('Hop',[0,12,24]),('Wave',[0,18,36])] for frame in frames]
    with (destination/'build'/'pose-reference.bin').open('wb') as fh:
        for clip,frame in samples:
            for stem,remap in order:
                v=snapshots[f'{clip}_{frame}_{stem}'][remap][:,[0,2,1]].copy();v[:,2]*=-1
                fh.write(v.astype('<f4').tobytes())
    report = {'embedded_glb_equals_export':True,'external_resource_links':reader.external,
              'embedded_images':reader.images,'exported_meshes':len(stems),'oriented_triangles_matching_blender':triangles,
              'html_bytes':page.stat().st_size,'glb_bytes':len(asset),'glb_sha256':hashlib.sha256(asset).hexdigest(),
              'pose_samples':samples,'joint_count':len(joints),'volume_support_joints':sorted(expected_helpers),
              'skinned_meshes':len(mesh_nodes)}
    (destination/'delivery-check.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    print(json.dumps(report))


if __name__=='__main__':
    verify()
