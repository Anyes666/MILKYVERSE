"""Measure the evaluated rig, and render its reference views and presentation stills."""
import bpy
import bmesh
import sys
import json
import pickle
import numpy as np
from pathlib import Path
from mathutils import Vector
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from scene import QA,WORK,OUT,CLIPS,set_clip,camera

scene=bpy.context.scene
rig=bpy.data.objects['RIG-MilkMouse'];coat=bpy.data.objects['GEO-MilkMouse_Coat'];eyes=bpy.data.objects['GEO-MilkMouse_Eyes']
floor=bpy.data.objects['Studio • cyclorama']
def gpu():
    prefs=bpy.context.preferences.addons['cycles'].preferences
    for name in ['OPTIX','CUDA']:
        try:
            prefs.compute_device_type=name;prefs.refresh_devices()
            if any(d.type==name for d in prefs.devices):
                for d in prefs.devices:d.use=(d.type==name)
                scene.cycles.device='GPU'
                print('CYCLES_DEVICE',[(d.name,d.type) for d in prefs.devices if d.use],flush=True)
                break
        except (ValueError,RuntimeError,TypeError):continue
def render(path,camera,size,samples,transparent=False):
    scene.camera=bpy.data.objects[camera];scene.render.engine='CYCLES';scene.cycles.samples=samples
    floor.hide_render=transparent;scene.render.film_transparent=transparent
    scene.render.resolution_x,scene.render.resolution_y=size
    scene.render.resolution_percentage=100
    scene.render.image_settings.color_mode='RGBA' if transparent else 'RGB'
    scene.render.filepath=str(path);bpy.ops.render.render(write_still=True)
def coords(o):
    dep=bpy.context.evaluated_depsgraph_get()
    m=o.evaluated_get(dep).data
    v=np.empty(3*len(m.vertices),dtype=np.float32);m.vertices.foreach_get('co',v)
    return v.reshape(-1,3)
def inspect():
    with (WORK/'model_data.pkl').open('rb') as f: model,_=pickle.load(f)
    ids=model[0]['markers']
    set_clip(rig,coat,None,0)
    mesh=coat.data;mesh.calc_loop_triangles()
    result={}
    for o in [coat,eyes]:
        bm=bmesh.new();bm.from_mesh(o.data)
        result[o.name]={'vertices':len(bm.verts),'non_manifold_edges':sum(not e.is_manifold for e in bm.edges),
                         'inconsistent_edge_windings':sum(not e.is_contiguous for e in bm.edges),
                         'degenerate_faces':sum(f.calc_area()<1e-12 for f in bm.faces),
                         'max_skin_influences':max(len(v.groups) for v in o.data.vertices),
                         'unweighted':sum(not v.groups for v in o.data.vertices),
                         'worst_weight_sum_error':max(abs(sum(g.weight for g in v.groups)-1) for v in o.data.vertices)}
        bm.free()
    rest=coords(coat);erest=coords(eyes)
    edges=np.asarray([e.vertices[:] for e in mesh.edges])
    lengths=np.linalg.norm(rest[edges[:,0]]-rest[edges[:,1]],axis=1)
    faces=np.asarray([t.vertices[:] for t in mesh.loop_triangles])
    eyes.data.calc_loop_triangles();efaces=np.array([t.vertices[:] for t in eyes.data.loop_triangles])
    np.savez_compressed(WORK/'ortho.npz',vertices=np.vstack([rest,erest]),faces=np.vstack([faces,efaces+len(rest)]))
    audit={'meshes':result,'bones':len(rig.data.bones),'total_triangles':len(faces)+len(efaces),'clips':{},
           'rest_minimum':rest.min(0).tolist(),'rest_maximum':rest.max(0).tolist(),'materials':2}
    for name,end in CLIPS.items():
        frames=[];soles={s:[] for s in ['.L','.R']}
        for f in range(end+1):
            set_clip(rig,coat,name,f);v=coords(coat)
            ratio=np.linalg.norm(v[edges[:,0]]-v[edges[:,1]],axis=1)/np.maximum(1e-8,lengths)
            if f==0:first=v.copy()
            for s in soles:
                ps=v[ids['sole'+s]]
                soles[s].append([float(ps[:,2].min()),*ps.mean(0).tolist()])
            frames.append((float(ratio.max()),float(np.quantile(ratio,.995)),float(ratio.min()),
                           float(np.quantile(ratio,.005)),float(v[ids['palm.R'],2].mean()),float(v[:,2].min())))
        fstat=np.array(frames)
        item={'duration_s':end/24,'sampled_frames':len(frames),'mesh_loop_error_m':float(np.max(np.linalg.norm(first-v,axis=1))),
              'min_ground_z_m':float(fstat[:,5].min()),'palm_R_z_range_m':[float(fstat[:,4].min()),float(fstat[:,4].max())],
              'min_edge_ratio':float(fstat[:,2].min()),'max_edge_ratio':float(fstat[:,0].max()),
              'edge_ratio_0.5_to_99.5_pct':[float(fstat[:,3].min()),float(fstat[:,1].max())],
              'sole_height_m':{s:[float(np.min(np.asarray(vals)[:,0])),float(np.max(np.asarray(vals)[:,0]))] for s,vals in soles.items()}}
        if name=='Walk':
            contacts={}
            for s,raw in soles.items():
                arr=np.asarray(raw)
                idx=np.arange(13) if s=='.L' else np.arange(12,25)
                # World-space sole with the intended constant forward translation.
                planted=arr[idx,1:]-np.column_stack([idx*0,.172*idx/end,idx*0])
                contacts[s]=np.ptp(planted,axis=0).tolist()
            item['stance_span_xyz_m_at_0.172m_per_s']=contacts
        audit['clips'][name]=item
    (QA/'rig_validation.json').write_text(json.dumps(audit,indent=2),'utf8')
    print('RIG AUDIT',json.dumps(audit),flush=True)

args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else ['fit']
if 'audit' in args:inspect()
if any(x in args for x in ['fit','draft','beauty','movement','close','light']):
    gpu()
if 'fit' in args:
    set_clip(rig,coat,None,0)
    for k in ['front','side','back','top']:
        render(QA/(k+'_preview.png'),'Fit • '+k,(512,512),12,True)
if 'draft' in args:
    set_clip(rig,coat,'Greet',28)
    render(WORK/'draft.png','Camera • portrait',(560,560),16)
if 'beauty' in args:
    set_clip(rig,coat,'Greet',27)
    render(OUT/'MilkMouse.png','Camera • portrait',(1024,1024),52)
if 'light' in args:
    set_clip(rig,coat,'Greet',27)
    render(WORK/'studio_test.png','Camera • portrait',(560,560),16)
    rr=bpy.data.images.get('Render Result')
    for tran,ev,name in [('Standard',-.90,'s90'),('Standard',-.45,'s45'),('Khronos PBR Neutral',-.38,'pbr38'),('Khronos PBR Neutral',-.65,'pbr65')]:
        scene.view_settings.view_transform=tran;scene.view_settings.look='None';scene.view_settings.exposure=ev
        rr.save_render(str(WORK/('light_'+name+'.png')),scene=scene)
if 'close' in args:
    cam=camera(bpy.data.collections['02  •  STUDIO'],'Review • face',(0,-3.4,.69),(0,0,.69),.49)
    set_clip(rig,coat,None,0)
    render(WORK/'face_open.png',cam.name,(800,455),32)
    for name in ['Blink.L','Blink.R']:coat.data.shape_keys.key_blocks[name].value=.55
    bpy.context.view_layer.update()
    render(WORK/'face_half.png',cam.name,(800,455),24)
    for name in ['Blink.L','Blink.R']:coat.data.shape_keys.key_blocks[name].value=1
    bpy.context.view_layer.update()
    render(WORK/'face_closed.png',cam.name,(800,455),24)
