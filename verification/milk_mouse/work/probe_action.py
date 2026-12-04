import sys,bpy
from pathlib import Path
sys.path.insert(0,str(Path.cwd()/'source/milk_mouse'))
from scene import set_clip
rig=bpy.data.objects['RIG-MilkMouse'];coat=bpy.data.objects['GEO-MilkMouse_Coat'];key=coat.data.shape_keys
for name,fs in [('Idle',[0,58,60,61,62,64,70,96]),('Walk',[0,12,24]),('Greet',[0,15,17,18,21,64])]:
 a=bpy.data.actions[name]
 for sl in a.slots: print('SLOT',name,sl.identifier)
 for m in a.layers[0].strips[0].channelbags:
  for c in m.fcurves:
   if 'key_blocks' in c.data_path: print('KEY',m.slot_handle,c.data_path,[(round(k.co.x,1),round(k.co.y,2)) for k in c.keyframe_points])
 for f in fs:
  set_clip(rig,coat,name,f);print('EVAL',name,f,[round(b.value,3) for b in list(key.key_blocks)[1:]])
