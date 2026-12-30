"""Build with Blender 5.2 in a fresh background process. See README.md."""
import sys
from pathlib import Path
sys.dont_write_bytecode = True
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from belfry import *

ROOT=HERE.parents[2]
assets=ROOT/'game'/'assets'
draft='--draft' in sys.argv
TEMP=ROOT/'valley'/'node_modules'/'lantern-monuments'
TEMP.mkdir(exist_ok=True,parents=True)
OUT=TEMP if draft else HERE
OUT.mkdir(exist_ok=True,parents=True)
S.OUT=OUT
bpy.context.preferences.filepaths.save_version=0

gallery={'BellFrame':(0,0,0),'Bell':(0,0,5.1),'CourtPillar':(-4.405,-1.81,0),
         'MemoryArch':(7.68,0,0),'WindMast':(-7.52,0,0),
         'BridgeFrame':(0,-10,0),'BridgeDeck':(0,-10,0),
         'RiftArch':(-4,-5,0),'FloralGate':(4,-5,0)}

def build():
    bell()
    belfry()
    drum()
    if '--bell' not in sys.argv:
        from sanctuary import memory, rift, flowers
        from river import bridge, deck, wind
        memory()
        rift()
        flowers()
        bridge()
        deck()
        wind()
    glb=(OUT if draft else assets)/'valley-monuments.glb'
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=str(glb),use_selection=True,export_format='GLB',export_yup=True,
        export_apply=True,export_normals=True,export_all_vertex_colors=True,export_animations=False)
    S.axes.clear()
    S.axes.update(Bell=(0,0,5.1))
    S.validate_glb(glb,'manifest.json')
    for name,ob in kit.items():
        ob.location=gallery[name]
        ob.select_set(False)
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.shading.color_type='VERTEX'
            view.region_3d.view_distance=19
            view.region_3d.view_location=(0,-3,2.9)
            view.region_3d.view_rotation=V((.21,1,-.49)).to_track_quat('-Z','Y')
    if not draft:
        bpy.ops.wm.save_as_mainfile(filepath=str(TEMP/'valley-monuments.blend'),compress=True)

def preview():
    camera=S.lighting()
    scene.cycles.device='CPU'
    scene.cycles.samples=3 if draft else 6
    scene.cycles.denoising_use_gpu=False
    scene.cycles.denoiser='OPENIMAGEDENOISE'
    scene.render.threads_mode='FIXED'
    scene.render.threads=3
    scene.cycles.max_bounces=2
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.world.node_tree.nodes['Background'].inputs[1].default_value=.95
    sun=next(ob for ob in scene.objects if ob.type=='LIGHT')
    sun.rotation_euler=(.685,-.63,-.13)
    sun.data.energy=3.05
    def still(title,names,aim,eye,w,h):
        for name,o in kit.items():
            o.hide_render = name not in names.split()
        bpy.context.object.hide_render = eye[2] < 0
        bpy.context.object.location.z=-1.13 if title.startswith('crossing') else -.012
        camera.location=V(eye)+V(aim)
        camera.rotation_euler=(-V(eye)).to_track_quat('-Z','Y').to_euler()
        camera.data.ortho_scale=max(w,h)
        size=856 if draft else 1300
        scene.render.resolution_x=round(size*w/max(w,h))
        scene.render.resolution_y=round(size*h/max(w,h))
        scene.render.filepath=str(OUT/(title+'.png'))
        bpy.ops.render.render(write_still=True)
    if '--crossing' not in sys.argv:
        still('court','BellFrame Bell CourtPillar',(-.44,0,3.726),(6,-22,6.5),10.68,9.614)
        still('casting','BellFrame Bell',(0,0,3.949),(-6.1,-24,-9),5.28,4.41)
    if '--bell' in sys.argv:
        return
    if '--crossing' not in sys.argv:
        kit['RiftArch'].location=(-3.473,0,0)
        kit['MemoryArch'].location=(3.465,0,0)
        still('stone','RiftArch MemoryArch',(0,0,2.041),(5.65,-27,9),14.2,6.644)
        kit['FloralGate'].location=(1.75,0,0)
        kit['WindMast'].location=(-3,0,0)
        kit['WindRotor'].location=(-3,-1.35,7.15)
        still('festival','FloralGate WindMast WindRotor',(0,0,4.21),(8,-25,8.75),11,11.5)
    still('crossing','BridgeDeck BridgeFrame',(4.5,-10,.49),(12,-9,8),7.53,5.831)
    still('crossing-open','BridgeFrame',(0,-10,.36),(6,-24,12),16.15,5.79)

build()
if '--bell' not in sys.argv:
    import clearance
    clearance.rotor(assets/'supper-kit.glb')
    clearance.validate(OUT)
if '--skip-preview' not in sys.argv:
    preview()
