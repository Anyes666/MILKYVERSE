"""Reopen the exact playable GLBs and save editable action libraries, without changing the source rigs."""
from pathlib import Path
import json
import bpy
from mathutils import Quaternion, Vector

root=Path(__file__).resolve().parents[2]
profiles=json.loads((Path(__file__).parent/'party-moves.json').read_text('utf8'))
for key in ('frog','mouse','egg'):
    c=profiles[key]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    scene=bpy.context.scene;scene.render.fps=24
    bpy.ops.import_scene.gltf(filepath=str(root/'game/assets'/('party-'+key+'.glb')),import_pack_images=True)
    rig=next(o for o in scene.objects if o.type=='ARMATURE')
    rig['角色']=c['name'];rig['技能']=c['skill'];rig['技能说明']=c['description']
    track_names={track.name for track in rig.animation_data.nla_tracks}
    wanted=[c[k]['clip'] for k in ('light','follow','finish','cast')]
    assert set(wanted+['Climb','Glide',c['dance']])<=track_names,(key,track_names)
    for action in bpy.data.actions:action.use_fake_user=True
    # The same NLA clip can drive the armature and shape keys together.
    for owner in [*scene.objects,*bpy.data.shape_keys]:
        ad=owner.animation_data
        if not ad or not ad.nla_tracks:continue
        ad.action=None
        for track in ad.nla_tracks:
            track.mute=track.name!=c['cast']['clip']
            for strip in track.strips:strip.frame_start_ui=strip.action_frame_start
    for o in scene.objects:o.select_set(False)
    rig.select_set(True);bpy.context.view_layer.objects.active=rig
    scene.frame_start=0;scene.frame_end=c['cast']['frames'];scene.frame_set(0)
    for label,frame in [('蓄势',0),('技能生效',c['cast']['hit']),('收势',scene.frame_end)]:
        scene.timeline_markers.new(label,frame=frame)
    if c['cast'].get('second'):scene.timeline_markers.new('第二次回响' if key=='frog' else '突进结束',frame=c['cast']['second'])
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            s=area.spaces.active;s.shading.type='MATERIAL';s.overlay.show_extras=False
            s.region_3d.view_distance=2.5;s.region_3d.view_location=Vector((0,0,.5))
            s.region_3d.view_rotation=Quaternion((1,0,0),1.43)@Quaternion((0,1,0),-.15)
    bpy.ops.file.pack_all()
    file=root/'model/valley'/(c['name']+'-回响谷动作.blend')
    bpy.ops.wm.save_as_mainfile(filepath=str(file),compress=True)
    print('PARTY_ACTIONS',key,len(track_names),len(rig.data.bones),file.stat().st_size,flush=True)
