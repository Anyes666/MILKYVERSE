"""Reopen the shipped .blend and audit its actual template meshes and linked placements."""
from pathlib import Path
import bpy,json,sys
root=Path(__file__).resolve().parents[2]
library=bpy.data.collections['01 · 造型原件'];world=bpy.data.collections['02 · 连续山谷']
rows={}
for ob in library.objects:
    ob.data.calc_loop_triangles();rows[ob.name]={'vertices':len(ob.data.vertices),'triangles':len(ob.data.loop_triangles),'colors':bool(ob.data.color_attributes)}
assert all(k in rows for k in ['Tree0','Tree5','Rock0','Rock5','Flowers0','Flowers3','Shrub2','Boss','Wing'])
assert rows['Tree0']['triangles']>7000 and rows['Rock0']['triangles']>700 and rows['Flowers2']['triangles']>1200
assert sum(1 for o in world.objects if o.data==library.objects['Tree0'].data)>5
result={'source':bpy.data.filepath,'templates':len(library.objects),'worldObjects':len(world.objects),'meshes':rows,'paintedSources':sum(v['colors'] for v in rows.values()),'packedImages':[im.name for im in bpy.data.images if im.packed_file]}
assert result['packedImages']
(root/'verification'/'valley'/'editable-scenery.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),'utf-8')
print('EDITABLE_SCENERY',result['templates'],result['worldObjects'],result['packedImages'])
