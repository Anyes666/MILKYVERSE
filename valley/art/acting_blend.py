"""Build editable Blender 5.2 NLA reels from the exact local game-ready files."""
from pathlib import Path
from hashlib import sha256
import json

import bpy
from mathutils import Vector, Quaternion

STAGE = Path(__file__).resolve().parents[1]/'node_modules/.acting-work'
CAST = {'frog':'奶蛙','mouse':'阿鼠','egg':'奶蛋','aban':'阿斑'}
REPORT = {}
for actor, name in CAST.items():
    src = STAGE/f'party-{actor}.glb'
    file = STAGE/f'第五只碗-{name}-表演.blend'
    greeting = 'GreetEar' if actor=='mouse' else 'Greet'
    reel = {'Drive':(0,60),'Knock':(60,26),greeting:(86,54),'Offer':(140,46),'Taste':(186,80)}
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    scene = bpy.context.scene
    scene.render.fps = 40
    bpy.ops.import_scene.gltf(filepath=str(src),import_pack_images=True)
    rig = next(o for o in scene.objects if o.type=='ARMATURE')
    rig['角色'] = name
    rig['表演'] = '第五只碗 · 在非线性动画编辑器中选中片段，Tab 编辑关键帧。原动作轨道静音保留。'
    rig['来源'] = src.name
    rig['模型 SHA256'] = sha256(src.read_bytes()).hexdigest()
    for action in bpy.data.actions:
        action.use_fake_user = True
    for owner in [*scene.objects,*bpy.data.shape_keys]:
        ad = owner.animation_data
        if not ad or not ad.nla_tracks:
            continue
        ad.action = None
        tracks = {t.name:t for t in ad.nla_tracks}
        print('NLA',actor,owner.name,list(tracks),flush=True)
        assert set(reel)<=set(tracks)
        for track in ad.nla_tracks:
            track.mute = track.name not in reel
            if track.mute:
                continue
            strip = track.strips[0]
            start,length = reel[track.name]
            assert abs(strip.action_frame_end-strip.action_frame_start-length)<.001
            strip.frame_start_ui = start
            strip.extrapolation = 'NOTHING'
            assert abs(strip.frame_end-start-length)<.001
    for o in scene.objects:
        o.select_set(False)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    scene.frame_start,scene.frame_end = 0,266
    for label,frame in [('栗壳车',0),('叩铃',60),('落拍',66),('打招呼',86),('捧果',140),('递出',162),
                        ('尝汤',186),('第一口',205),('回味',239)]:
        scene.timeline_markers.new(label,frame=frame)
    scene.frame_set(102 if actor!='aban' else 108)
    rig.show_in_front = False
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            s=area.spaces.active
            s.shading.type='MATERIAL'
            s.overlay.show_overlays=False
            size=3 if actor=='aban' else 1
            s.region_3d.view_distance=2.26*size
            s.region_3d.view_location=Vector((0,0,.5*size))
            s.region_3d.view_rotation=Quaternion((1,0,0),1.43)@Quaternion((0,1,0),-.18)
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(file),compress=True)
    bpy.ops.wm.open_mainfile(filepath=str(file))
    scene = bpy.context.scene
    rig = next(o for o in scene.objects if o.type=='ARMATURE')
    assert {t.name for t in rig.animation_data.nla_tracks if not t.mute}==set(reel)
    assert scene.render.fps==40
    heads = []
    for frame in [0,15,66,103,162,205,239]:
        scene.frame_set(frame)
        heads.append([round(v,6) for v in rig.pose.bones['Head'].head])
    assert len(set(tuple(v) for v in heads))>=5
    REPORT[actor] = dict(file=file.name,sha256=rig['模型 SHA256'],bytes=file.stat().st_size,bones=len(rig.data.bones),
                         actions=len(bpy.data.actions),tracks=len(rig.animation_data.nla_tracks),headSamples=heads,
                         librarySHA256=sha256(file.read_bytes()).hexdigest())
    print('REOPENED',actor,REPORT[actor],flush=True)
(STAGE/'blend.json').write_text(json.dumps(REPORT,ensure_ascii=False,indent=2),encoding='utf8')
