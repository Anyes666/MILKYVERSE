"""Verify the original meshes and cast actions retained in the 3.0 base assets."""
import argparse
from pathlib import Path
import bpy
import json
import struct
import sys
from zipfile import ZipFile
import numpy as np

root=Path(__file__).resolve().parents[2]
base=root/'valley/art/refined/base'
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--output',type=Path,default=root/'verification/valley/lantern/rig/party-base.json')
args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
sources={'frog':('奶蛙','MilkFrog','奶蛙',39),
         'mouse':('milk_mouse','MilkMouse','奶鼠',32),
         'egg':('奶蛋','MilkEgg','奶蛋',6)}
legacy_cast={'frog':('BellyChorus',38,[13,24]),'mouse':('WhiskerDash',26,[7,17]),'egg':('ShellDrop',32,[19])}
releases=root/'android-releases'
entry='assets/game/assets/party-{}.glb'


def glb(raw):
    assert raw[:4]==b'glTF' and len(raw)==struct.unpack_from('<I',raw,8)[0]
    n=struct.unpack_from('<I',raw,12)[0]
    return json.loads(raw[20:20+n]),raw[28+n:]


def bounds(scene,objects):
    graph=bpy.context.evaluated_depsgraph_get()
    low=np.full(3,np.inf);high=-low
    for obj in objects:
        evaluated=obj.evaluated_get(graph);mesh=evaluated.to_mesh()
        try:
            vertices=np.empty(len(mesh.vertices)*3,dtype=np.float32)
            mesh.vertices.foreach_get('co',vertices)
            m=np.array(evaluated.matrix_world)
            xyz=vertices.reshape(-1,3)@m[:3,:3].T+m[:3,3]
            low=np.minimum(low,xyz.min(axis=0));high=np.maximum(high,xyz.max(axis=0))
        finally:evaluated.to_mesh_clear()
    return low,high


def same_original(original,oldbuf,shipped,newbuf):
    for key in ('scenes','nodes','meshes','skins','materials','images','textures','samplers'):
        assert original.get(key)==shipped.get(key),key
    oldlen=original['buffers'][0]['byteLength']
    assert newbuf[:oldlen]==oldbuf[:oldlen]
    assert shipped['animations'][:len(original['animations'])]==original['animations']


with ZipFile(releases/'EchoValley-3.0.apk') as apk:
    safe={id:(base/f'party-{id}.glb').read_bytes() for id in (*sources,'aban')}
    for id,data in safe.items():
        assert data==apk.read(entry.format(id)),id
with ZipFile(releases/'EchoValley-1.0.apk') as apk:
    legacy={id:glb(apk.read(entry.format(id))) for id in sources}

evidence={}
for id,(folder,name,display,joints) in sources.items():
    original,oldbuf=glb((root/'model'/folder/(name+'.glb')).read_bytes())
    shipped,newbuf=legacy[id]
    same_original(original,oldbuf,shipped,newbuf)
    same_original(original,oldbuf,*glb(safe[id]))
    assert len(shipped['animations'])-len(original['animations'])==10
    clip,frames,hits=legacy_cast[id]
    bpy.ops.wm.open_mainfile(filepath=str(root/'model/valley'/(display+'-回响谷动作.blend')))
    sc=bpy.context.scene;rig=next(o for o in sc.objects if o.type=='ARMATURE')
    tracks={t.name:t for t in rig.animation_data.nla_tracks}
    assert set(tracks)=={a['name'] for a in shipped['animations']}
    assert len(rig.data.bones)==joints and sc.render.fps==24
    assert [t.name for t in tracks.values() if not t.mute]==[clip]
    meshes=[o for o in sc.objects if o.type=='MESH' and any(m.type=='ARMATURE' and m.object==rig for m in o.modifiers)]
    assert meshes
    bone={'frog':'Hand.L','mouse':'EarTip.L','egg':'Head'}[id]
    mark=next(b for b in rig.pose.bones if b.name==bone)
    sole=[];spans=[];angles=[];heads=[]
    for frame in range(frames+1):
        sc.frame_set(frame);lo,hi=bounds(sc,meshes)
        sole.append(round(float(lo[2]),4));spans.append(round(float(hi[2]-lo[2]),4))
        angles.append((rig.matrix_world@mark.matrix).to_quaternion());heads.append(np.array(rig.matrix_world@mark.head))
    travel=max(float(np.linalg.norm(x-heads[0])) for x in heads)
    rotation=max(np.degrees(angles[0].rotation_difference(a).angle) for a in angles)
    assert travel>.025,(id,travel)
    assert all(abs(sole[hit])<.008 for hit in hits),(id,sole)
    if id=='egg':assert max(sole)>.62 and min(spans)<.86*spans[0]
    else:assert max(abs(z) for z in sole)<.01,(id,sole)
    evidence[id]={'name':display,'joints':joints,'originalBinaryAndMeshesPreserved':True,
                  'nativeClips':[a['name'] for a in original['animations']],'newClips':[a['name'] for a in shipped['animations'][len(original['animations']):]],
                  'triangles':sum(shipped['accessors'][p['indices']]['count']//3 for m in shipped['meshes'] for p in m['primitives']),
                  'contactFrames':hits,'minZAtContacts':[sole[f] for f in hits],'soleRange':[min(sole),max(sole)],
                  'marker':bone,'maxBoneTravel':round(travel,4),'maxBoneTurnDegrees':round(float(rotation),2),'heightRange':[min(spans),max(spans)]}
    print('PARTY_CHECK',id,json.dumps(evidence[id],ensure_ascii=False),flush=True)

args.output.parent.mkdir(parents=True,exist_ok=True)
report={'legacyActionSource':'android-releases/EchoValley-1.0.apk','baseSource':'android-releases/EchoValley-3.0.apk',
        'baseMatchesApk':list(safe),'checks':evidence}
args.output.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n','utf8')
