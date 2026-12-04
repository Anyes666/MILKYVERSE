"""Save the standalone authoring scene and export exactly the actor and its three actions."""
from pathlib import Path
import json
import sys
import bpy

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from scene import QA,OUT,set_clip

if not json.loads((QA/'front_mask_validation.json').read_text('utf8'))['pass']:
    raise ValueError('Check measured fit before publishing the character.')
rig=bpy.data.objects['RIG-MilkMouse'];coat=bpy.data.objects['GEO-MilkMouse_Coat']
eyes=bpy.data.objects['GEO-MilkMouse_Eyes']
scene=bpy.context.scene
scene.camera=bpy.data.objects['Camera • portrait']
scene.render.filepath='//MilkMouse.png'
scene.timeline_markers.clear()
for n,f in [('Idle',0),('Blink',61),('Loop',96)]:scene.timeline_markers.new(n,frame=f)
set_clip(rig,coat,'Idle',0)
bpy.context.preferences.filepaths.save_version=0
for o in bpy.context.selected_objects:o.select_set(False)
rig.select_set(True)
bpy.context.view_layer.objects.active=rig
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'MilkMouse.blend'),compress=True)
for o in [rig,coat,eyes]:o.select_set(True)
# Bake the editable eyelid arc drivers to ordinary morph channels for runtimes.
# The saved .blend above retains its live controls.
keys=coat.data.shape_keys
for side in ['.L','.R']:keys.key_blocks['LidArc'+side].driver_remove('value')
for name in ['Idle','Walk','Greet']:
    a=bpy.data.actions[name]
    end=int(a.frame_end);set_clip(rig,coat,name,0)
    for f in range(end+1):
        scene.frame_set(f)
        for side in ['.L','.R']:
            w=keys.key_blocks['Blink'+side].value
            arc=keys.key_blocks['LidArc'+side]
            arc.value=4*w*(1-w);arc.keyframe_insert('value',frame=f,group='Eyelid curvature')
set_clip(rig,coat,'Idle',0)
# Stash both slots so the action exporter discovers every facial clip
# and merges it with the armature slot of that same Blender action.
for ad,id_type in [(rig.animation_data,'OBJECT'),(coat.data.shape_keys.animation_data,'KEY')]:
    ad.action=None
    for name in ['Idle','Walk','Greet']:
        a=bpy.data.actions[name]
        track=ad.nla_tracks.new();track.name=name
        strip=track.strips.new(name,0,a)
        strip.action_slot=next(s for s in a.slots if s.target_id_type==id_type)
        track.mute=True
bpy.ops.export_scene.gltf(filepath=str(OUT/'MilkMouse.glb'),export_format='GLB',use_selection=True,
    export_yup=True,export_skins=True,export_morph=True,export_morph_normal=True,
    export_force_sampling=True,export_frame_step=1,export_anim_slide_to_zero=True,
    export_animation_mode='ACTIONS',export_merge_animation='ACTION',export_animations=True,
    export_rest_position_armature=True,export_influence_nb=4,export_all_influences=False,
    export_materials='EXPORT',export_cameras=False,export_lights=False,export_texcoords=True,
    export_extras=False,export_optimize_animation_size=True)
