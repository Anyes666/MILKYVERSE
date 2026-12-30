"""Blender 5.2. Run with -- --draft to keep previews and GLB outside game/."""
import sys
from pathlib import Path
sys.dont_write_bytecode=True
home=Path(__file__).resolve().parent
sys.path.insert(0,str(home))
from ford import *

root=home.parents[2]
temp=root/'valley/node_modules/lantern-ford'
temp.mkdir(parents=True,exist_ok=True)
draft='--draft' in sys.argv
S.OUT=temp if draft else home
glb=(temp if draft else root/'game/assets')/'valley-ford.glb'
gallery={'Angler':(-1.42,.99,0),'Nest':(.02,.75,0),'MossLamp':(1.23,.75,0),
         'FordStone':(-1.19,-1.25,.48),'LeafTile':(.86,-1.18,.12)}

def preview():
    camera=S.lighting()
    scene.cycles.device='CPU'
    scene.cycles.samples=3 if draft else 6
    scene.cycles.max_bounces=2
    scene.cycles.denoising_use_gpu=False
    scene.cycles.denoiser='OPENIMAGEDENOISE'
    scene.render.threads_mode='FIXED'
    scene.render.threads=2
    scene.world.node_tree.nodes['Background'].inputs[1].default_value=.97
    def shot(title,names,eye,aim,w,h):
        for name,o in kit.items():
            o.hide_render=name not in names
        camera.location=V(eye)+V(aim)
        camera.rotation_euler=(-V(eye)).to_track_quat('-Z','Y').to_euler()
        camera.data.ortho_scale=max(w,h)
        size=820 if draft else 1060
        scene.render.resolution_x=round(size*w/max(w,h))
        scene.render.resolution_y=round(size*h/max(w,h))
        scene.render.filepath=str(S.OUT/(title+'.png'))
        bpy.ops.render.render(write_still=True)
    shot('creek',['Angler','Nest'],(2,-11,5),(-.656,.81,.72),3.38,2.36)
    shot('paving',['FordStone','LeafTile'],(1,-4,10),(-.083,-1.19,.239),4.45,2.99)
    shot('lamp',['MossLamp'],(4,-10,3),(1.23,.75,.966),1.35,2.195)

for model in (ford,tile,nest,angler,moss_lamp):
    model()
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(glb),use_selection=True,export_format='GLB',export_yup=True,
    export_apply=True,export_normals=True,export_all_vertex_colors=True,export_animations=False)
S.validate_glb(glb,'manifest.json')
for name,ob in kit.items():
    ob.location=gallery[name]
    ob.select_set(False)
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        view=area.spaces.active
        view.shading.color_type='VERTEX'
        view.region_3d.view_distance=6
        view.region_3d.view_location=(0,0,.62)
        view.region_3d.view_rotation=V((-.21,1,-.85)).to_track_quat('-Z','Y')
if not draft:
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(temp/'ford.blend'),compress=True)
if '--skip-preview' not in sys.argv:
    preview()
