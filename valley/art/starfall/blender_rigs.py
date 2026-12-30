"""Build and verify standalone Blender 5.2 projects from the Borrowed Sky GLBs."""

import argparse
import hashlib
import json
import math
from pathlib import Path
import struct
import sys

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector


REPO = Path(__file__).resolve().parents[3]
ASSETS = REPO / 'game/assets'
REVIEW = REPO / 'valley/node_modules/.starfall/blender-review'
DELIVERY = REPO / '角色制作/借一场晴/五人动作工程'
NIGHT_REVIEW = REPO / 'valley/node_modules/.starfall/blender-night-review'
NIGHT_DELIVERY = REPO / '角色制作/借一场晴/夜渡四人动作工程'
CAST = {
    'sunny': '晴铃', 'eve': '伊芙琳', 'verna': '薇尔娜', 'peach': '桃绒', 'aster': '星柚',
}
NIGHT_CAST = {'shiori': '雾岛栞', 'mio': '月见里澪', 'milu': '米露', 'serenna': '瑟琳娜'}
CLIPS = {
    'Idle': '待机', 'Run': '跑步', 'Jump': '跳跃', 'Climb': '攀爬', 'Glide': '滑翔',
    'Evade': '闪避', 'Hurt': '受击', 'JabL': '普攻一', 'JabR': '普攻二', 'Bash': '普攻三',
    'Charged': '蓄力', 'Slam': '战技', 'Burst': '爆发', 'Greet': '问候', 'Welcome': '登场',
    'Groove': '跳舞', 'Drive': '驾车', 'Knock': '叩铃', 'Offer': '递物', 'Taste': '尝汤',
}
LOOPS = {'Idle', 'Run', 'Climb', 'Glide', 'Groove', 'Drive', 'Taste'}
RIG_GROUPS = {
    '躯干': ('Root', 'Hips', 'Spine', 'Chest', 'Neck', 'Head'),
    '手臂': ('Shoulder', 'UpperArm', 'Forearm', 'Hand', 'Finger', 'Thumb'),
    '腿脚': ('Thigh', 'Shin', 'Foot', 'Toe'),
    '头发与头饰': ('Hair', 'Ribbon', 'Ahoge', 'Curl', 'Braid', 'Ear'),
    '裙摆与披肩': ('Skirt', 'Cape'),
}


def digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def read_source(path):
    with path.open('rb') as stream:
        magic, version, total, length, kind = struct.unpack('<4sIII4s', stream.read(20))
        assert (magic, version, total, kind) == (b'glTF', 2, path.stat().st_size, b'JSON')
        source = json.loads(stream.read(length))
        binary_length, kind = struct.unpack('<I4s', stream.read(8))
        assert kind == b'BIN\x00'
        binary = stream.read(binary_length)
    return source, binary


def source_images(source, binary):
    for image in source['images']:
        view = source['bufferViews'][image['bufferView']]
        start = view.get('byteOffset', 0)
        yield hashlib.sha256(binary[start:start + view['byteLength']]).hexdigest()


def source_array(source, binary, index):
    accessor = source['accessors'][index]
    view = source['bufferViews'][accessor['bufferView']]
    dimensions = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
    types = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}
    count, width = accessor['count'], dimensions[accessor['type']]
    dtype = np.dtype(types[accessor['componentType']])
    stride = view.get('byteStride', width * dtype.itemsize)
    offset = view.get('byteOffset', 0) + accessor.get('byteOffset', 0)
    result = np.ndarray((count, width), dtype, binary, offset, (stride, dtype.itemsize))
    if accessor.get('normalized'):
        return result.astype(np.float32) / np.iinfo(dtype).max
    return result


def to_blender(points):
    return points[:, (0, 2, 1)] * (1, -1, 1)


def corners(mesh):
    coordinates = np.empty(len(mesh.loops) * 3, dtype=np.float32)
    mesh.corner_normals.foreach_get('vector', coordinates)
    return coordinates.reshape(-1, 3)


def loop_vertices(mesh):
    indices = np.empty(len(mesh.loops), dtype=np.int32)
    mesh.loops.foreach_get('vertex_index', indices)
    return indices


def repair_corner_normals(mesh, original_normals):
    normals = corners(mesh)
    malformed = ~np.isfinite(normals).all(axis=1) | (np.abs(np.linalg.norm(normals, axis=1) - 1) >= 1e-4)
    if not malformed.any():
        return 0
    # Blender can construct a collapsed smoothing basis in tight fans of nearly
    # opposing triangles. Separate only those fans and reapply the supplied normals.
    vertex_indices = loop_vertices(mesh)
    edge_endpoints = np.empty(len(mesh.edges) * 2, dtype=np.int32)
    mesh.edges.foreach_get('vertices', edge_endpoints)
    sharp = mesh.attributes.get('sharp_edge') or mesh.attributes.new('sharp_edge', 'BOOLEAN', 'EDGE')
    original = np.empty(len(mesh.edges), dtype=np.bool_)
    repaired = np.zeros_like(malformed)
    supplied = original_normals.tolist()
    for _ in range(4):
        repaired |= malformed
        vertices = np.unique(vertex_indices[malformed])
        split_edges = np.isin(edge_endpoints.reshape(-1, 2), vertices).any(axis=1)
        sharp.data.foreach_get('value', original)
        sharp.data.foreach_set('value', original | split_edges)
        mesh.normals_split_custom_set_from_vertices(supplied)
        mesh.update()
        normals = corners(mesh)
        malformed = ~np.isfinite(normals).all(axis=1) | (np.abs(np.linalg.norm(normals, axis=1) - 1) >= 1e-4)
        if not malformed.any():
            return int(repaired.sum())
    raise ValueError(f'{mesh.name} has {malformed.sum()} malformed corner normals after local repairs')


def role_setup(scene, rig, mesh, source, character, source_hash):
    model_collection = bpy.data.collections.new('角色 · ' + character)
    scene.collection.children.link(model_collection)
    for obj in (rig, mesh):
        model_collection.objects.link(obj)
        for collection in list(obj.users_collection):
            if collection != model_collection:
                collection.objects.unlink(obj)
    mesh.name = '网格与蒙皮 · ' + character
    rig.name = '骨架 · ' + character
    rig.data.name = '骨骼 · ' + character
    rig.data.display_type = 'STICK'
    rig['游戏资产'] = source.name
    rig['GLB SHA256'] = source_hash
    rig['动作编辑'] = '底部非线性动画中选片段后按 Tab 修改。游戏动作名保留在每个动作的中文名之后。'
    rig['面部'] = '工程使用 GLB 原有贴图和头部骨骼。游戏运行期着色器控制的眨眼和表情仅在游戏内显示。'
    groups = {name: rig.data.collections.new(name) for name in RIG_GROUPS}
    groups['道具与配饰'] = rig.data.collections.new('道具与配饰')
    for bone in rig.data.bones:
        group = next((name for name, prefixes in RIG_GROUPS.items() if bone.name.startswith(prefixes)),
                     '道具与配饰')
        for collection in list(bone.collections):
            collection.unassign(bone)
        groups[group].assign(bone)
    for collection in list(rig.data.collections):
        if not collection.bones:
            rig.data.collections.remove(collection)


def create_camera(collection, name, focus, offset, field):
    lens = bpy.data.cameras.new(name)
    lens.type = 'ORTHO'
    lens.ortho_scale = field
    camera = bpy.data.objects.new(name, lens)
    collection.objects.link(camera)
    camera.location = Vector(focus) + Vector(offset)
    camera.rotation_euler = (-Vector(offset)).to_track_quat('-Z', 'Y').to_euler()
    return camera


def stage(scene, mesh, rig, cast_key):
    collection = bpy.data.collections.new('棚拍 · 机位与灯光')
    scene.collection.children.link(collection)
    bound = [mesh.matrix_world @ Vector(vertex) for vertex in mesh.bound_box]
    bottom, top = (min(v.z for v in bound), max(v.z for v in bound))
    center = (min(v.x for v in bound) + max(v.x for v in bound)) * .5
    height = top - bottom
    target = Vector((center, 0., bottom + height * .54))
    head = rig.matrix_world @ rig.data.bones['Head'].head_local
    portrait = Vector((head.x, head.y, min(top - height * .12, head.z + height * .10)))
    portrait_field = height * (.34 if cast_key in {'eve', 'verna', 'shiori', 'mio', 'serenna'} else .49)
    cameras = {
        'full': create_camera(collection, '机位 · 全身', target, (.82, -4.0, .53), height * 1.29),
        'gait': create_camera(collection, '机位 · 步态', target, (3.65, -2.9, .42), height * 1.32),
        'face': create_camera(collection, '机位 · 面部', portrait, (.16, -4.0, .18), portrait_field),
        'rear': create_camera(collection, '机位 · 后侧', target, (-2.7, 3.5, .55), height * 1.32),
    }
    scene.camera = cameras['full']
    for name, offset, watts, size, rgb in (
        ('主光 · 暖白', (-1.8, -2.5, 2.55), 230, 2.25, (1., .91, .82)),
        ('填光 · 淡蓝', (2.3, -2.1, 1.05), 114, 2.55, (.78, .87, 1.)),
        ('轮廓 · 晴金', (1.1, 1.8, 2.0), 258, 1.65, (1., .83, .67)),
        ('反光 · 浅青', (-1.75, 1.6, .3), 80, 1.8, (.63, .81, 1.)),
    ):
        light = bpy.data.lights.new(name, 'AREA')
        light.energy = watts * height**2
        light.shape = 'DISK'
        light.size = size * height
        light.color = rgb
        obj = bpy.data.objects.new(name, light)
        collection.objects.link(obj)
        obj.location = target + Vector(offset) * height
        obj.rotation_euler = (target - obj.location).to_track_quat('-Z', 'Y').to_euler()

    floor = bpy.data.meshes.new('无缝背景')
    # A continuous studio sweep gives all four cameras the same matte background.
    segments = 96
    angles = np.arange(segments) * (math.tau / segments)
    sweep_radius = 5.2
    cross_section = [(sweep_radius, 0.)]
    cross_section.extend((sweep_radius + .9 * math.sin(theta), .9 * (1 - math.cos(theta)))
                         for theta in np.linspace(0., math.pi / 2, 12)[1:])
    cross_section.append((sweep_radius + .9, 5.))
    vertices = [(radius * math.cos(theta), radius * math.sin(theta), z)
                for radius, z in cross_section for theta in angles]
    faces = [tuple(range(segments))]
    for i in range(len(cross_section) - 1):
        inner, outer = i * segments, (i + 1) * segments
        faces.extend((inner + (j + 1) % segments, inner + j, outer + j, outer + (j + 1) % segments)
                     for j in range(segments))
    floor.from_pydata(vertices, [], faces)
    floor.polygons.foreach_set('use_smooth', np.ones(len(faces), dtype=np.bool_))
    ground = bpy.data.objects.new('地面 · 哑光石蓝', floor)
    collection.objects.link(ground)
    ground.location.z = bottom - .003
    ground.hide_select = True
    material = bpy.data.materials.new('哑光石蓝')
    material.use_nodes = True
    surface = material.node_tree.nodes.get('Principled BSDF')
    surface.inputs['Base Color'].default_value = (.065, .085, .125, 1.)
    surface.inputs['Roughness'].default_value = .84
    surface.inputs['Specular IOR Level'].default_value = 0.
    floor.materials.append(material)

    scene.world = bpy.data.worlds.new('棚拍环境 · 漫射天光')
    scene.world.use_nodes = True
    sky = scene.world.node_tree.nodes.get('Background')
    sky.inputs['Color'].default_value = (.73, .81, .96, 1.)
    sky.inputs['Strength'].default_value = .39
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.view_settings.exposure = .12
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 32
    scene.cycles.use_denoising = True
    scene.cycles.denoising_use_gpu = False
    scene.cycles.max_bounces = 5
    scene.render.resolution_x = 768
    scene.render.resolution_y = 864
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.filepath = '//预览.png'
    return cameras, target, height


def make_reel(scene, rig):
    animation = rig.animation_data
    imported_tracks = list(animation.nla_tracks)
    imported = {track.strips[0].action.name: track.strips[0] for track in imported_tracks}
    assert set(imported) == set(CLIPS) and all(len(track.strips) == 1 for track in imported_tracks)
    animation.action = None
    reel = animation.nla_tracks.new()
    reel.name = '二十段动作'
    frame = 1
    frame_ranges = {}
    for clip, title in CLIPS.items():
        original = imported[clip]
        action = original.action
        action.name = f'{title} · {clip}'
        action.use_fake_user = True
        action['游戏动作名'] = clip
        action['循环'] = clip in LOOPS
        strip = reel.strips.new(action.name, frame, action)
        strip.action_slot = original.action_slot
        strip.extrapolation = 'NOTHING'
        strip.blend_type = 'REPLACE'
        strip.select = False
        assert abs(strip.action_frame_start - original.action_frame_start) < 1e-4
        assert abs(strip.action_frame_end - original.action_frame_end) < 1e-4
        # Extend the run reel for convenient inspection while leaving its source keyframes intact.
        if clip == 'Run':
            strip.repeat = 3.0
        scene.timeline_markers.new(title, frame=frame)
        frame_ranges[clip] = (float(strip.frame_start), float(strip.frame_end))
        frame = math.ceil(strip.frame_end)
    for track in imported_tracks:
        animation.nla_tracks.remove(track)
    reel.select = False
    scene.frame_start, scene.frame_end = 1, math.floor(reel.strips[-1].frame_end)
    scene.sync_mode = 'FRAME_DROP'
    scene['浏览动作'] = '动作排在时间轴下方。拖动播放头至中文标记可预览，跑步轨重复三次。'
    scene['机位'] = '在「棚拍」集合选中全身、步态、面部或后侧机位，鼠标移到 3D 视图后按 Ctrl+数字键 0。'
    return frame_ranges


def editor_defaults(scene, rig, target, height):
    for obj in scene.objects:
        obj.select_set(False)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    screen = bpy.context.screen
    if not screen:
        return
    for area in screen.areas:
        if area.type == 'DOPESHEET_EDITOR':
            area.type = 'NLA_EDITOR'
            region = next(region for region in area.regions if region.type == 'WINDOW')
            with bpy.context.temp_override(area=area, region=region):
                if bpy.ops.nla.view_all.poll():
                    bpy.ops.nla.view_all()
        if area.type == 'VIEW_3D':
            space = area.spaces.active
            space.shading.type = 'MATERIAL'
            space.shading.use_scene_lights = True
            space.shading.use_scene_world = True
            space.overlay.show_overlays = False
            space.region_3d.view_distance = height * 2.1
            space.region_3d.view_location = target
            space.region_3d.view_perspective = 'CAMERA'


def audit_mesh(mesh, rig, source, binary, primitive):
    data = mesh.data
    assert len(mesh.modifiers) == 1 and mesh.modifiers[0].type == 'ARMATURE'
    assert mesh.modifiers[0].object == rig
    names = [group.name for group in mesh.vertex_groups]
    assert set(names) == {bone.name for bone in rig.data.bones}
    imported_normals = corners(data)
    lengths = np.linalg.norm(imported_normals, axis=1)
    normal_error = np.abs(lengths - 1)
    assert np.isfinite(lengths).all() and np.max(normal_error) < 1e-4, (
        mesh.name, float(lengths.min()), float(lengths.max()), int((normal_error >= 1e-4).sum()))
    assert data.has_custom_normals
    attributes = primitive['attributes']
    original_normals = to_blender(source_array(source, binary, attributes['NORMAL']))
    loop_ids = loop_vertices(data)
    dots = (imported_normals * original_normals[loop_ids]).sum(axis=1) / lengths
    assert dots.min() > .999
    original_positions = to_blender(source_array(source, binary, attributes['POSITION']))
    positions = np.empty(len(data.vertices) * 3, dtype=np.float32)
    data.vertices.foreach_get('co', positions)
    assert np.allclose(original_positions, positions.reshape(-1, 3), atol=1e-6, rtol=0)
    original_triangles = source_array(source, binary, primitive['indices']).reshape(-1, 3)
    unique_triangles = np.unique(np.sort(original_triangles, axis=1), axis=0)
    assert np.array_equal(unique_triangles, np.unique(np.sort(loop_ids.reshape(-1, 3), axis=1), axis=0))
    skin_names = [source['nodes'][index]['name'] for index in source['skins'][0]['joints']]
    mapped_names = [skin_names.index(name) for name in names]
    source_joints = source_array(source, binary, attributes['JOINTS_0'])
    source_weights = source_array(source, binary, attributes['WEIGHTS_0'])
    max_influences, max_weight_error = 0, 0.
    for vertex, joint_ids, weights in zip(data.vertices, source_joints, source_weights):
        expected = {joint_id: weight for joint_id, weight in zip(joint_ids, weights) if weight > 0}
        actual = {mapped_names[item.group]: item.weight for item in vertex.groups if item.weight > 0}
        assert expected.keys() == actual.keys()
        max_influences = max(max_influences, len(actual))
        max_weight_error = max(max_weight_error, max(abs(weight - expected[i]) for i, weight in actual.items()))
    assert max_influences <= 4 and max_weight_error < 1e-5
    return dict(vertices=len(data.vertices), polygons=len(data.polygons),
                removedDuplicateTriangles=len(original_triangles) - len(data.polygons),
                customNormals=data.has_custom_normals, maxUnitNormalError=float(normal_error.max()),
                maxCornerNormalAngleDegrees=math.degrees(math.acos(min(1., float(dots.min())))),
                maxWeightError=float(max_weight_error), maxInfluences=max_influences)


def points(scene, mesh, rig, frame, indices):
    scene.frame_set(math.floor(frame), subframe=frame % 1)
    evaluated = mesh.evaluated_get(bpy.context.evaluated_depsgraph_get())
    posed = np.array([tuple(evaluated.matrix_world @ evaluated.data.vertices[i].co) for i in indices])
    heads = np.array([tuple(rig.matrix_world @ bone.head) for bone in rig.pose.bones])
    return posed, heads


def difference(first, second):
    return float(np.linalg.norm(first - second, axis=1).max())


def check_glb_pose(scene, mesh, rig, strip, source, binary, source_clip, primitive, indices):
    """Evaluate one source key with linear blend skinning, independently of Blender's import."""
    root_translation = next(channel['sampler'] for channel in source_clip['channels']
                            if channel['target']['path'] == 'translation')
    timeline = source_clip['samplers'][root_translation]['input']
    times = source_array(source, binary, timeline)[:, 0]
    seconds = float(times[len(times) // 3])
    skin = source['skins'][0]
    nodes = {index: source['nodes'][index] for index in skin['joints']}
    rotations = {index: Quaternion() for index in nodes}
    translations = {index: Vector(node['translation']) for index, node in nodes.items()}
    for channel in source_clip['channels']:
        sampler = source_clip['samplers'][channel['sampler']]
        keys = source_array(source, binary, sampler['input'])[:, 0]
        values = source_array(source, binary, sampler['output'])
        target = channel['target']
        after = min(len(keys) - 1, max(1, int(np.searchsorted(keys, seconds))))
        before = after - 1
        amount = (seconds - keys[before]) / (keys[after] - keys[before])
        if target['path'] == 'translation':
            translations[target['node']] = Vector(values[before]).lerp(Vector(values[after]), amount)
        else:
            a, b = (Quaternion(row[[3, 0, 1, 2]]) for row in values[[before, after]])
            rotations[target['node']] = a.slerp(b, amount)
    parents = {child: index for index, node in nodes.items() for child in node.get('children', [])}
    posed = {}
    for joint in nodes:
        local = Matrix.Translation(translations[joint]) @ rotations[joint].to_matrix().to_4x4()
        posed[joint] = posed[parents[joint]] @ local if joint in parents else local
    inverse = source_array(source, binary, skin['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
    transforms = np.array(list(posed.values())) @ inverse
    attributes = primitive['attributes']
    source_points = source_array(source, binary, attributes['POSITION'])[indices]
    homogeneous = np.column_stack((source_points, np.ones(len(indices))))
    joints = source_array(source, binary, attributes['JOINTS_0'])[indices]
    weights = source_array(source, binary, attributes['WEIGHTS_0'])[indices]
    source_pose = np.einsum('ndij,nj,nd->ni', transforms[joints], homogeneous, weights)[:, :3]
    blender_pose, _ = points(scene, mesh, rig, strip.frame_start + seconds * scene.render.fps, indices)
    mismatch = difference(blender_pose, to_blender(source_pose))
    assert mismatch < 2e-4, (source_clip['name'], seconds, mismatch)
    return mismatch


def audit_motion(scene, mesh, rig, reel, source, binary, primitive):
    indices = np.linspace(0, len(mesh.data.vertices) - 1, 512, dtype=int)
    slots = {strip.action['游戏动作名']: strip for strip in reel.strips}
    assert set(slots) == set(CLIPS)
    findings = {}
    for source_clip in source['animations']:
        clip = source_clip['name']
        strip = slots[clip]
        action = strip.action
        assert action.use_fake_user and strip.action_slot and strip.use_animated_time is False
        samplers = [source['accessors'][sampler['input']] for sampler in source_clip['samplers']]
        source_duration = max(sampler['max'][0] for sampler in samplers)
        duration = strip.action_frame_end - strip.action_frame_start
        assert abs(duration - scene.render.fps * source_duration) < 1e-3
        assert len(action.layers) == 1 and len(action.layers[0].strips) == 1
        bag = action.layers[0].strips[0].channelbag(strip.action_slot)
        expected_curves = sum({'rotation': 4, 'translation': 3}[c['target']['path']]
                              for c in source_clip['channels'])
        assert len(bag.fcurves) == expected_curves
        findings[clip] = dict(seconds=source_duration, curves=len(bag.fcurves),
                              range=[round(strip.frame_start, 3), round(strip.frame_end, 3)])
        if clip not in {'Idle', 'Run'}:
            continue
        a, ah = points(scene, mesh, rig, strip.frame_start + .19 * duration, indices)
        b, bh = points(scene, mesh, rig, strip.frame_start + .62 * duration, indices)
        c, ch = points(scene, mesh, rig, strip.frame_start + .035 * duration, indices)
        if clip == 'Run':
            # The second repetition must evaluate the same pose from the saved NLA reel.
            d, dh = points(scene, mesh, rig, strip.frame_start + 1.035 * duration, indices)
        else:
            d, dh = points(scene, mesh, rig, strip.frame_start + .035 * duration, indices)
        displacement, bone_displacement = difference(a, b), difference(ah, bh)
        assert np.isfinite(displacement) and displacement > .001 and bone_displacement > .001
        findings[clip].update(meshMotion=displacement, jointMotion=bone_displacement,
                              repeatedMeshError=difference(c, d), repeatedJointError=difference(ch, dh),
                              sourcePoseError=check_glb_pose(scene, mesh, rig, strip, source, binary,
                                                             source_clip, primitive, indices))
        assert findings[clip]['repeatedMeshError'] < 1e-4 and findings[clip]['repeatedJointError'] < 1e-4
    return findings


def render_checks(key, scene, findings, review, sample_percent, render_threads):
    scene.render.resolution_percentage = sample_percent
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = render_threads
    scene.cycles.samples = 10
    for clip, name, ratio in (('Idle', '面部', .23), ('Run', '步态', .10)):
        start, end = findings[clip]['range']
        frame = start + (end - start) * ratio / (3 if clip == 'Run' else 1)
        scene.frame_set(math.floor(frame), subframe=frame % 1)
        scene.camera = bpy.data.objects['机位 · ' + name]
        path = review / f'{key}-{clip.lower()}.png'
        scene.render.filepath = str(path)
        bpy.ops.render.render(write_still=True)
        assert path.stat().st_size > 1000


def build(key, name, output, sample_percent, render_threads):
    path = ASSETS / f'party-{key}.glb'
    glb_hash = digest(path)
    glb, binary = read_source(path)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    scene = bpy.context.scene
    scene.name = '借一场晴 · ' + name
    scene.render.fps = 60
    bpy.ops.import_scene.gltf(filepath=str(path), import_pack_images=True, disable_bone_shape=True,
                              bone_heuristic='TEMPERANCE')
    rig, = (obj for obj in scene.objects if obj.type == 'ARMATURE')
    mesh, = (obj for obj in scene.objects if obj.type == 'MESH' and obj.find_armature() == rig)
    primitive = glb['meshes'][0]['primitives'][0]
    originals = to_blender(source_array(glb, binary, primitive['attributes']['NORMAL']))
    repaired = repair_corner_normals(mesh.data, originals)
    role_setup(scene, rig, mesh, path, name, glb_hash)
    bpy.context.view_layer.update()
    _, target, height = stage(scene, mesh, rig, key)
    frame_ranges = make_reel(scene, rig)
    editor_defaults(scene, rig, target, height)
    scene.frame_set(round(frame_ranges['Idle'][0] + 23))
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(output), compress=True)
    bpy.ops.wm.open_mainfile(filepath=str(output), load_ui=True)
    scene = bpy.context.scene
    rig, = (obj for obj in scene.objects if obj.type == 'ARMATURE')
    mesh, = (obj for obj in scene.objects if obj.type == 'MESH' and obj.find_armature() == rig)
    assert set(rig.data.bones.keys()) == {glb['nodes'][i]['name'] for i in glb['skins'][0]['joints']}
    assert len(bpy.data.actions) == len(CLIPS)
    expected_images = set(source_images(glb, binary))
    packed_images = {hashlib.sha256(img.packed_file.data).hexdigest(): list(img.size)
                     for img in bpy.data.images if img.packed_file}
    assert set(packed_images) == expected_images
    assert len(mesh.data.materials) == len(glb['materials'])
    texture_nodes = [node for mat in mesh.data.materials for node in mat.node_tree.nodes if node.type == 'TEX_IMAGE']
    assert all(node.image.packed_file and node.outputs[0].is_linked for node in texture_nodes)
    assert {hashlib.sha256(node.image.packed_file.data).hexdigest() for node in texture_nodes} == expected_images
    reel, = rig.animation_data.nla_tracks
    assert not reel.mute and not reel.is_solo and not rig.animation_data.action
    report = dict(character=name, sourceSha256=glb_hash, projectSha256=digest(output),
                  bytes=output.stat().st_size, joints=len(rig.data.bones), packedImages=packed_images,
                  repairedCornerNormals=repaired, mesh=audit_mesh(mesh, rig, glb, binary, primitive),
                  clips=audit_motion(scene, mesh, rig, reel, glb, binary, primitive))
    if sample_percent:
        render_checks(key, scene, report['clips'], output.parent, sample_percent, render_threads)
    assert digest(path) == glb_hash, f'{path.name} changed during this build'
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('keys', nargs='*', metavar='ROLE')
    parser.add_argument('--night', action='store_true', help='build the four Night Crossing roles')
    parser.add_argument('--deliver', action='store_true', help='publish locally after reopening and checks')
    parser.add_argument('--portrait',action='store_true',help='keep the refined heads in a separate local edition')
    parser.add_argument('--samples', type=int, default=56, metavar='PERCENT', help='render size, 0 skips renders')
    parser.add_argument('--render-threads', type=int, default=6, help='CPU render threads for verification images')
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
    cast, review, delivery = (NIGHT_CAST, NIGHT_REVIEW, NIGHT_DELIVERY) if args.night else (CAST, REVIEW, DELIVERY)
    if args.portrait:
        review=review/'portrait'
        delivery=delivery.parent/'近景精修动作工程'
    keys = args.keys or list(cast)
    if len(set(keys)) != len(keys) or any(key not in cast for key in keys):
        parser.error('Choose distinct roles in the selected group.')
    if not 0 <= args.samples <= 100 or not 1 <= args.render_threads <= 1024:
        parser.error('Choose a render size from 0 to 100 percent and a positive render thread count up to 1024.')
    review.mkdir(parents=True, exist_ok=True)
    if args.deliver:
        for key in keys:
            if (delivery / f'{cast[key]}.blend').exists():
                parser.error(f'Existing work project for {key}; move it to a backup location before rebuilding.')
    results = {}
    for key in keys:
        path = review / f'{cast[key]}.blend'
        results[key] = build(key, cast[key], path, args.samples, args.render_threads)
        report = results[key]
        print('REOPENED', key, report['joints'], len(report['clips']), len(report['packedImages']), flush=True)
    (review / 'blend-audit.json').write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding='utf8')
    if args.deliver:
        delivery.mkdir(parents=True, exist_ok=True)
        for key in keys:
            path = review / f'{cast[key]}.blend'
            path.rename(delivery / path.name)


if __name__ == '__main__':
    main()
