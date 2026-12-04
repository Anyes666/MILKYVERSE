"""Reopen the Blender source and reimport the actual binary glTF. Sample both rigs at 24 fps."""
import json
import math
import struct
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

SRC=Path(__file__).resolve().parent
sys.path.insert(0,str(SRC))
import scene as frog

Q=frog.QA
OUT=frog.OUT
TAGS={'Idle':{0:'neutral',58:'blink'},'Walk':{8:'walk'},'Wave':{31:'wave'}}

def read_glb():
    b=(OUT/'MilkFrog.glb').read_bytes()
    magic,major,length=struct.unpack_from('<4sII',b)
    assert magic==b'glTF' and major==2 and length==len(b)
    n,t=struct.unpack_from('<I4s',b,12);assert t==b'JSON'
    g=json.loads(b[20:20+n]);p=20+n
    m,t=struct.unpack_from('<I4s',b,p);assert t==b'BIN\x00'
    binary=memoryview(b)[p+8:p+8+m]
    def accessor(idx):
        a=g['accessors'][idx];v=g['bufferViews'][a['bufferView']]
        dtype={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]
        lanes={'VEC4':4,'VEC3':3,'VEC2':2,'SCALAR':1}[a['type']]
        arr=np.ndarray((a['count'],lanes),np.dtype(dtype),binary,offset=v.get('byteOffset',0)+a.get('byteOffset',0),
                 strides=(v.get('byteStride',lanes*np.dtype(dtype).itemsize),np.dtype(dtype).itemsize))
        if a.get('normalized') and a['componentType']!=5126:arr=arr.astype(float)/np.iinfo(dtype).max
        return arr
    total=0;verts=0;maxw=0;err=0
    for mesh in g['meshes']:
        for prim in mesh['primitives']:
            a=prim['attributes'];assert 'JOINTS_1' not in a and 'WEIGHTS_1' not in a and 'JOINTS_0' in a
            w=accessor(a['WEIGHTS_0']);assert np.all(np.isfinite(w)) and w.min()>=0
            assert np.isfinite(accessor(a['POSITION'])).all()
            err=max(err,float(abs(w.sum(axis=1)-1).max()));maxw=max(maxw,int((w>0).sum(axis=1).max()))
            verts+=len(w);total+=g['accessors'][prim['indices']]['count']//3
    clips={}
    for a in g['animations']:
        ends=[float(accessor(s['input']).max()) for s in a['samplers']]
        starts=[float(accessor(s['input']).min()) for s in a['samplers']]
        clips[a['name']]={'seconds':round(max(ends)-min(starts),4),'channels':len(a['channels'])}
    assert set(clips)==set(frog.CLIPS) and all(abs(clips[k]['seconds']-n/24)<.001 for k,n in frog.CLIPS.items())
    assert len(g['skins'])==1 and not g.get('cameras') and 'KHR_lights_punctual' not in g.get('extensions',{})
    assert all('bufferView' in im and 'uri' not in im for im in g['images'])
    assert err<.0001 and maxw<=4
    return {'file_bytes':len(b),'triangles':total,'attribute_vertices':verts,'meshes':len(g['meshes']),
            'primitives':sum(len(m['primitives']) for m in g['meshes']),'materials':len(g['materials']),
            'embedded_images':[im['name'] for im in g['images']],'skin_joints':len(g['skins'][0]['joints']),
            'max_influences':maxw,'max_weight_sum_error':err,'clips':clips}

def rig_objects():
    rig=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
    objs=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.find_armature()==rig]
    return rig,sorted(objs,key=lambda o:-len(o.data.vertices))

def actions(rig):
    result={}
    for n in frog.CLIPS:
        action=next((a for a in bpy.data.actions if a.name==n or a.name.startswith(n+'_') or a.name.startswith(n+'.')),None)
        if action is None:raise ValueError(f'Missing {n} among {[a.name for a in bpy.data.actions]}')
        result[n]=action
    rig.animation_data_create()
    for track in rig.animation_data.nla_tracks:track.mute=True
    return result

def vertices(o,dep,triangles=False):
    ob=o.evaluated_get(dep);me=ob.data
    co=np.empty(3*len(me.vertices),'float32');me.vertices.foreach_get('co',co)
    mat=np.asarray(ob.matrix_world)
    co=(co.reshape(-1,3)@mat[:3,:3].T+mat[:3,3]).astype('float32')
    if not triangles:return co
    me.calc_loop_triangles();tri=np.empty(len(me.loop_triangles)*3,'int32')
    me.loop_triangles.foreach_get('vertices',tri)
    return co,tri.reshape(-1,3)

def audit(label):
    sc=bpy.context.scene;sc.render.fps=24
    rig,meshes=rig_objects();body=meshes[0];clips=actions(rig)
    rig.data.pose_position='REST';sc.frame_set(0)
    dep=bpy.context.evaluated_depsgraph_get()
    rest=vertices(body,dep);sole=[(rest[:,2]<.009)&(rest[:,0]*sign>0) for sign in (1,-1)]
    assert all(mask.sum()>8 for mask in sole)
    rig.data.pose_position='POSE';data={'mesh_count':len(meshes),'bones':len(rig.data.bones),'clips':{}};snapshots={}
    all_joints=[]
    for name,end in frog.CLIPS.items():
        rig.animation_data.action=clips[name]
        first=None;prevsole=None;drifts=[];bottom=[];hand_height=[];joint_track=[];sole_track=[]
        for f in range(end+1):
            sc.frame_set(f);xyz=vertices(body,dep)
            if not np.isfinite(xyz).all():raise ValueError(f'Invalid skin in {name} frame {f}')
            joints=np.array([rig.matrix_world@rig.pose.bones[n].head for n in sorted(b.name for b in rig.data.bones)],dtype=np.float32)
            joint_track.append(joints)
            soles=np.array([xyz[mask].mean(axis=0) for mask in sole]);sole_track.append(soles)
            hand_height.append((rig.matrix_world@rig.pose.bones['Hand.L'].head).z)
            bottom.append(float(xyz[:,2].min()))
            if first is None:first=xyz.copy()
            if name=='Walk' and prevsole is not None:
                for i in (0,1):
                    phase=((f-.5)/end+.5*i)%1
                    if phase<.5:
                        diff=xyz[sole[i]]-prevsole[i];diff[:,1]-=.232/end
                        drifts.append(float(np.linalg.norm(diff,axis=1).max()))
            if name=='Wave':
                drifts.append(float(np.linalg.norm(xyz[sole[1]]-first[sole[1]],axis=1).max()))
                if 19<=f<=52 and prevsole is not None:
                    drifts.append(float(np.linalg.norm(xyz[sole[0]]-prevsole[0],axis=1).max()))
            if name=='Idle':drifts.append(float(np.linalg.norm(xyz[sole[0]|sole[1]]-first[sole[0]|sole[1]],axis=1).max()))
            prevsole=[xyz[mask].copy() for mask in sole]
            if f in TAGS[name]:
                ps=[];fs=[];offset=0
                for ob in meshes:
                    arr,tri=vertices(ob,dep,True);ps.append(arr);fs.append(tri+offset);offset+=len(arr)
                stem=TAGS[name][f];snapshots[stem]=np.concatenate(ps);snapshots[stem+'_tri']=np.concatenate(fs)
        joint_track=np.array(joint_track);all_joints.append(joint_track);soles=np.array(sole_track)
        record={'sampled_frames':end+1,'end_to_start_body_max_m':float(np.linalg.norm(xyz-first,axis=1).max()),
                'lowest_surface_m':min(bottom),'max_planted_drift_m':max(drifts),
                'left_wrist_height_range_m':[min(hand_height),max(hand_height)],
                'left_sole_height_range_m':[float(soles[:,0,2].min()),float(soles[:,0,2].max())]}
        if record['end_to_start_body_max_m']>.00015 or min(bottom)<-.002 or max(drifts)>.002:
            raise RuntimeError(f'{label} {name}: {record}')
        if name=='Wave' and max(hand_height)-min(hand_height)<.22:raise RuntimeError('Waving hand did not rise')
        if name=='Walk' and np.ptp(soles[:,0,2])<.03:raise RuntimeError('Foot did not clear in swing')
        data['clips'][name]=record
    np.savez_compressed(Q/(label+'_surfaces.npz'),**snapshots)
    return data,np.concatenate(all_joints)

def import_game():
    bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.scene.render.fps=24
    bpy.ops.import_scene.gltf(filepath=str(OUT/'MilkFrog.glb'))
    rig,meshes=rig_objects()
    return rig,actions(rig)

def check_blink():
    rig,_=rig_objects();clips=actions(rig);rig.animation_data.action=clips['Idle']
    sc=bpy.context.scene;record={}
    for f in [0,58]:
        sc.frame_set(f)
        head=rig.pose.bones['Head'].matrix.to_quaternion()
        record[f]=[(head.inverted()@rig.pose.bones[n+'.L'].matrix.to_quaternion()) for n in ['UpperLid','LowerLid']]
    angles=[math.degrees(a.rotation_difference(b).angle) for a,b in zip(record[0],record[58])]
    angles=[min(a,360-a) for a in angles];assert min(angles)>50
    return [round(a,2) for a in angles]

def walk_hand_clearance():
    rig,meshes=rig_objects();ob=meshes[0];sc=bpy.context.scene;clip=actions(rig)['Walk']
    rig.animation_data.action=clip
    names={g.index:g.name for g in ob.vertex_groups}
    co=np.array([v.co[:] for v in ob.data.vertices])
    # The importer can split the mesh at material boundaries. Work in world coordinates
    # and use only the torso-weighted surface; the adjacent forearm is not an obstacle.
    co=co@np.asarray(ob.matrix_world)[:3,:3].T+np.asarray(ob.matrix_world)[:3,3]
    core=np.array([sum(g.weight for g in v.groups if names[g.group] in ('Hips','Spine','Chest','Head')) for v in ob.data.vertices])
    palm=np.array([sum(g.weight for g in v.groups if names[g.group].split('.')[0] in ('Thumb','Index','Middle','Little','Hand')) for v in ob.data.vertices])
    ob.data.calc_loop_triangles()
    tri=np.array([t.vertices[:] for t in ob.data.loop_triangles])
    mid=co[tri].mean(axis=1)
    trunk=tri[(core[tri].mean(axis=1)>.67)&(mid[:,2]>.19)&(mid[:,2]<.76)]
    hands=[np.flatnonzero((palm>.82)&(co[:,0]*s>0))[::3] for s in (1,-1)]
    worst=[1.,1.];below=[0,0];count=[0,0]
    for f in range(frog.CLIPS['Walk']+1):
        sc.frame_set(f);xyz=vertices(ob,bpy.context.evaluated_depsgraph_get())
        tree=BVHTree.FromPolygons(xyz.tolist(),trunk.tolist(),all_triangles=True)
        for s,indices in enumerate(hands):
            for point in xyz[indices]:
                q=Vector(point);hit,normal,_,dist=tree.find_nearest(q)
                signed=dist if normal.dot(q-hit)>=0 else -dist
                worst[s]=min(worst[s],signed);below[s]+=int(signed<-.002);count[s]+=1
    if not all(count) or any(below):raise ValueError(f'Walk hand/trunk intersection: {worst}, {below}, {count}')
    return {'frames':33,'samples_per_hand_over_clip':count,'minimum_signed_distance_m':worst,'samples_deeper_than_2mm':below}

def verify():
    meta=read_glb()
    native,j1=audit('native')
    import_game()
    game,j2=audit('game')
    err=float(np.linalg.norm(j1-j2,axis=2).max())
    if err>.0005:raise RuntimeError(f'Joint trajectories differ by {err} m')
    result={'binary_gltf':meta,'blender_source':native,'reimported_game':game,'joint_roundtrip_max_delta_m':err,
           'reimported_blink_lid_angles_deg':check_blink(),'walk_hand_to_torso':walk_hand_clearance(),'pass':True}
    (Q/'rig_validation.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),'utf-8')
    print(json.dumps({'triangles':meta['triangles'],'joints':meta['skin_joints'],'roundtrip_m':err,'clips':game['clips']},indent=1))

def render_motion():
    rig,acts=import_game();sc=bpy.context.scene;frog.studio()
    sc.render.use_persistent_data=True;sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=92
    sc.cycles.samples=8;sc.cycles.use_denoising=True
    if sc.cycles.device=='GPU':sc.cycles.denoiser='OPTIX'
    for name,end in frog.CLIPS.items():
        if '--walk-only' in sys.argv and name!='Walk':continue
        loc,look,scale={'Idle':((-.40,-1,.09),(0,0,.477),1.26),'Walk':((-.85,-1,.13),(0,-.003,.46),1.28),
                        'Wave':((-.27,-1,.11),(.055,-.01,.47),1.32)}[name]
        frog.camera(loc,look,scale,512,512)
        rig.animation_data.action=acts[name]
        folder=Q/'motion_frames'/name;folder.mkdir(parents=True,exist_ok=True)
        sc.frame_start=0;sc.frame_end=end-1;sc.frame_step=1;sc.render.filepath=str(folder/'frame_')
        bpy.ops.render.render(animation=True)

if __name__=='__main__':
    if '--motion' in sys.argv:render_motion()
    else:verify()
