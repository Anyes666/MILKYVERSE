"""Blender background verification of the file a player downloads and the editable cast actions."""
from pathlib import Path
import bpy
import json
import struct
import numpy as np

root=Path(__file__).resolve().parents[2]
profiles=json.loads((root/'valley/art/party-moves.json').read_text('utf8'))
sources={'frog':('奶蛙','MilkFrog',39),'mouse':('milk_mouse','MilkMouse',32),'egg':('奶蛋','MilkEgg',6)}


def glb(path):
    raw=path.read_bytes()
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


evidence={}
for id,(folder,name,joints) in sources.items():
    c=profiles[id];original,oldbuf=glb(root/'model'/folder/(name+'.glb'))
    shipped,newbuf=glb(root/'game/assets'/('party-'+id+'.glb'))
    for key in ('scenes','nodes','meshes','skins','materials','images','textures','samplers'):
        assert original.get(key)==shipped.get(key),key
    oldlen=original['buffers'][0]['byteLength']
    assert newbuf[:oldlen]==oldbuf[:oldlen]
    assert shipped['animations'][:len(original['animations'])]==original['animations']
    assert len(shipped['animations'])-len(original['animations'])==10
    bpy.ops.wm.open_mainfile(filepath=str(root/'model/valley'/(c['name']+'-回响谷动作.blend')))
    sc=bpy.context.scene;rig=next(o for o in sc.objects if o.type=='ARMATURE')
    tracks={t.name:t for t in rig.animation_data.nla_tracks}
    assert set(tracks)=={a['name'] for a in shipped['animations']}
    assert len(rig.data.bones)==joints and sc.render.fps==24
    assert [t.name for t in tracks.values() if not t.mute]==[c['cast']['clip']]
    meshes=[o for o in sc.objects if o.type=='MESH' and any(m.type=='ARMATURE' and m.object==rig for m in o.modifiers)]
    assert meshes
    bone={'frog':'Hand.L','mouse':'EarTip.L','egg':'Head'}[id]
    mark=next(b for b in rig.pose.bones if b.name==bone)
    sole=[];spans=[];angles=[];heads=[]
    for frame in range(c['cast']['frames']+1):
        sc.frame_set(frame);lo,hi=bounds(sc,meshes)
        sole.append(round(float(lo[2]),4));spans.append(round(float(hi[2]-lo[2]),4))
        angles.append((rig.matrix_world@mark.matrix).to_quaternion());heads.append(np.array(rig.matrix_world@mark.head))
    travel=max(float(np.linalg.norm(x-heads[0])) for x in heads)
    rotation=max(np.degrees(angles[0].rotation_difference(a).angle) for a in angles)
    assert travel>.025,(id,travel)
    assert abs(sole[c['cast']['hit']])<.008,(id,sole)
    if id=='egg':assert max(sole)>.62 and min(spans)<.86*spans[0]
    else:assert max(abs(z) for z in sole)<.01,(id,sole)
    hits=[c['cast']['hit']]+([c['cast']['second']] if 'second' in c['cast'] else [])
    evidence[id]={'name':c['name'],'joints':joints,'originalBinaryAndMeshesPreserved':True,
                  'nativeClips':[a['name'] for a in original['animations']],'newClips':[a['name'] for a in shipped['animations'][len(original['animations']):]],
                  'triangles':sum(shipped['accessors'][p['indices']]['count']//3 for m in shipped['meshes'] for p in m['primitives']),
                  'contactFrames':hits,'minZAtContacts':[sole[f] for f in hits],'soleRange':[min(sole),max(sole)],
                  'marker':bone,'maxBoneTravel':round(travel,4),'maxBoneTurnDegrees':round(float(rotation),2),'heightRange':[min(spans),max(spans)]}
    print('PARTY_CHECK',id,json.dumps(evidence[id],ensure_ascii=False),flush=True)

(root/'verification/valley/party-assets.json').write_text(json.dumps(evidence,ensure_ascii=False,indent=2),'utf8')
