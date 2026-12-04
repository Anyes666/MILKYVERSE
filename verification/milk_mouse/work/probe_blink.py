import bpy,sys,pickle,numpy as np
from pathlib import Path
sys.path.insert(0,str(Path.cwd()/'source/milk_mouse'))
from scene import QA,WORK,set_clip
rig=bpy.data.objects['RIG-MilkMouse'];coat=bpy.data.objects['GEO-MilkMouse_Coat'];eye=bpy.data.objects['GEO-MilkMouse_Eyes']
set_clip(rig,coat,None,0)
m=pickle.load((WORK/'model_data.pkl').open('rb'))[0][0]
pts=np.asarray(m['vertices']); ref=np.array([v.co[:] for v in coat.data.vertices]);print('BASEID',np.abs(ref-pts).max())
for s in ['.L','.R']:
 b=coat.data.shape_keys.key_blocks['Blink'+s]; cr=np.array([v.co[:] for v in b.data]); d=np.linalg.norm(cr-ref,axis=1); ids=np.where(d>.001)[0];print(s,'moved',len(ids),'bounds',np.min(ref[ids],axis=0),np.max(ref[ids],axis=0)); print('relative',b.relative_key.name, 'coordinate error vs author',max(np.linalg.norm(cr[i]-v) for i,v in m['blinks']['Blink'+s].items()));b.value=1
bpy.context.view_layer.update()
for name,o in [('skin',coat),('eye',eye)]:
 me=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data;me.calc_loop_triangles()
 vs=np.array([v.co[:] for v in me.vertices]);fs=np.array([f.vertices[:] for f in me.loop_triangles]);np.savez(WORK/('closed_'+name+'.npz'),v=vs,f=fs)
