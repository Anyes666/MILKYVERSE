"""Run from Blender 5.2 in background mode."""
import sys
from pathlib import Path
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from camp import *
ROOT=HERE.parents[2]
TEMP=ROOT/'valley/node_modules/lantern-campcraft'
TEMP.mkdir(exist_ok=True,parents=True)
draft='--draft' in sys.argv
S.OUT=OUT=TEMP if draft else HERE
glb=(TEMP if draft else ROOT/'game/assets')/'valley-camp.glb'
bpy.context.preferences.filepaths.save_version=0
gallery={'Fire':(-2.84,0,0),'SupperTable':(0,0,0),'EchoBowl':(2.68,0,0),
    'Chest':(-1.6,-2.3,0),'ChestOpen':(.2,-2.3,0),'PostBox':(2.2,-2.3,0),
    'Lantern':(-2.5,2.4,0),'Sign':(-.55,2.4,0),'Pennant':(.88,2.4,0),'RopePost':(2.6,2.4,0)}

def run():
    fire()
    feast()
    echo()
    chest(False)
    chest(True)
    lantern()
    sign()
    pennant()
    mooring()
    postbox()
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
            view.region_3d.view_distance=9
            view.region_3d.view_location=(0,0,1)
            view.region_3d.view_rotation=V((.18,1,-.625)).to_track_quat('-Z','Y')
    if not draft:
        bpy.ops.wm.save_as_mainfile(filepath=str(TEMP/'camp.blend'),compress=True)
    if '--skip-preview' in sys.argv:
        return
    camera=S.lighting()
    scene.cycles.device='CPU'
    scene.cycles.samples=3 if draft else 6
    scene.cycles.denoising_use_gpu=False
    scene.cycles.denoiser='OPENIMAGEDENOISE'
    scene.render.threads_mode='FIXED'
    scene.render.threads=3
    scene.cycles.max_bounces=2
    scene.world.node_tree.nodes['Background'].inputs[1].default_value=.96
    def still(title,names,aim,eye,w,h):
        for name,o in kit.items():
            o.hide_render=name not in names.split()
        camera.location=V(eye)+V(aim)
        camera.rotation_euler=(-V(eye)).to_track_quat('-Z','Y').to_euler()
        camera.data.ortho_scale=max(w,h)
        size=820 if draft else 1380
        scene.render.resolution_x=round(size*w/max(w,h))
        scene.render.resolution_y=round(size*h/max(w,h))
        scene.render.filepath=str(OUT/(title+'.png'))
        bpy.ops.render.render(write_still=True)
    still('supper','SupperTable',(0,0,.65),(3,-12,7.9),3.49,2.39)
    hearth(still)
    still('journey','Chest ChestOpen PostBox',(.33,-2.3,.91),(3,-16,7.1),5.71,2.91)
    still('road','Lantern RopePost Sign Pennant',(.06,2.4,1.5),(3,-18,4.9),6.37,3.96)

def hearth(still):
    kit['Fire'].location=(-1,0,0)
    kit['EchoBowl'].location=(1.12,0,0)
    still('hearth','Fire EchoBowl',(-.1,0,.58),(4,-15,6.6),4.33,2.27)
run()

