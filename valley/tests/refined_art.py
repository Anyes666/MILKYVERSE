"""Independently audit the 12 game GLBs and sample their serialized animation on CPU."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import struct
import sys

import numpy as np
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation, Slerp

ROOT = Path(__file__).resolve().parents[2]
ART = ROOT / 'valley/art'
sys.path.insert(0, str(ART))
from party_assets import Asset, CATALOG, DIM, DT

FOUNDERS = ('frog', 'mouse', 'egg', 'aban')
TRAVELLERS = ('ember', 'brook', 'gale', 'moss', 'volt', 'frost', 'dune', 'luna')
BASE = ART / 'refined/base'
BELLY = ('BellyLeft', 'BellyRight', 'BellyDrum')
COMBAT = ('light', 'follow', 'finish', 'cast', 'ultimate')
PERSONAL = ('Idle', 'Walk', 'BubbleSpit', 'BellyChorus')
UPPER_BODY = {'Chest', 'Head', 'UpperArm.L', 'UpperArm.R', 'Forearm.L', 'Forearm.R'}
ENGINE_PROBE = (.0, .37, .78, 1.)
COMPONENTS = {**DT, 5120: 'i1', 5122: '<i2'}


def check(condition, message):
    if not condition:
        raise ValueError(message)


def rounded(value):
    return np.round(value, 6).tolist()


class GameAsset(Asset):
    def __init__(self, path):
        raw = path.read_bytes()
        magic, version, size, json_size, chunk = struct.unpack_from('<4sIII4s', raw)
        check((magic, version, size, chunk) == (b'glTF', 2, len(raw), b'JSON'), 'GLB header')
        offset = json_size + 20
        binary_size, chunk = struct.unpack_from('<I4s', raw, offset)
        check(chunk == b'BIN\0' and offset + 8 + binary_size == size and not (offset % 4 or binary_size % 4), 'GLB chunks')
        g = json.loads(raw[20:offset])
        check(g['asset']['version'] == '2.0' and len(g['buffers']) == len(g['skins']) == len(g['scenes']) == 1, 'expected one GLB buffer, skin and scene')
        length = g['buffers'][0]['byteLength']
        check('uri' not in g['buffers'][0] and 0 <= binary_size - length <= 3, 'embedded buffer size')
        for view in g['bufferViews']:
            start = view.get('byteOffset', 0)
            check(view['buffer'] == 0 and 0 <= start < start + view['byteLength'] <= length, 'bufferView span')
        self._validate_tree(g)
        self._accessors = {}
        super().__init__(path)
        for i in range(len(g['accessors'])):
            self.read(i)
        self.digest = sha256(raw).hexdigest()
        self.size = size

    @staticmethod
    def _validate_tree(g):
        nodes = g['nodes']
        names = [n['name'] for n in nodes]
        check(len(names) == len(set(names)) and all(names), 'node names must be unambiguous')
        visited = set()

        def visit(i):
            check(0 <= i < len(nodes) and i not in visited, f'cyclic, shared or invalid node {i}')
            visited.add(i)
            node = nodes[i]
            check('matrix' not in node, 'game rigs use TRS nodes')
            for field, size in (('translation', 3), ('rotation', 4), ('scale', 3)):
                if field not in node:
                    continue
                values = node[field]
                check(len(values) == size and np.isfinite(values).all(), f'{names[i]} {field}')
                if field == 'rotation':
                    check(abs(np.linalg.norm(values) - 1) < 1e-5, f'{names[i]} bind rotation')
                if field == 'scale':
                    check(min(values) > 0, f'{names[i]} bind scale')
            for child in node.get('children', []):
                visit(child)

        check(g.get('scene', 0) == 0, 'default scene')
        for i in g['scenes'][0]['nodes']:
            visit(i)
        check(len(visited) == len(nodes), 'nodes outside the game scene')
        joints = g['skins'][0]['joints']
        check(len(joints) == len(set(joints)) and set(joints) <= visited, 'invalid joint indices')

    def _array(self, buffer_view, offset, count, cols, dtype):
        check(0 <= buffer_view < len(self.g['bufferViews']), 'missing bufferView')
        view = self.g['bufferViews'][buffer_view]
        size = cols * dtype.itemsize
        stride = view.get('byteStride', size)
        check(0 <= offset and offset % dtype.itemsize == 0 and stride >= size and stride % dtype.itemsize == 0,
              f'bufferView {buffer_view} alignment or stride')
        check(count > 0 and offset + stride * (count - 1) + size <= view['byteLength'], f'bufferView {buffer_view} accessor overflow')
        return np.ndarray((count, cols), dtype, buffer=self.binary,
                          offset=view.get('byteOffset', 0) + offset, strides=(stride, dtype.itemsize)).copy()

    def read(self, i):
        check(0 <= i < len(self.g['accessors']), f'invalid accessor {i}')
        if i in self._accessors:
            return self._accessors[i]
        a = self.g['accessors'][i]
        dtype = np.dtype(COMPONENTS[a['componentType']])
        count, cols = a['count'], DIM[a['type']]
        check(count > 0 and ('bufferView' in a or 'sparse' in a), f'empty accessor {i}')
        if 'bufferView' in a:
            values = self._array(a['bufferView'], a.get('byteOffset', 0), count, cols, dtype)
        else:
            values = np.zeros((count, cols), dtype=dtype)
        if 'sparse' in a:
            sparse = a['sparse']
            indices = sparse['indices']
            index_type = indices['componentType']
            check(index_type in (5121, 5123, 5125), f'sparse index type: {i}')
            which = self._array(indices['bufferView'], indices.get('byteOffset', 0), sparse['count'], 1,
                                np.dtype(DT[index_type])).ravel().astype(np.int64)
            check(which[-1] < count and np.all(np.diff(which) > 0), f'sparse index order or range: {i}')
            segment = sparse['values']
            values[which] = self._array(segment['bufferView'], segment.get('byteOffset', 0), sparse['count'], cols, dtype)
        if a.get('normalized'):
            check(a['componentType'] in (5120, 5121, 5122, 5123), f'accessor {i} normalization')
            values = np.maximum(-1, values.astype(float) / np.iinfo(dtype).max)
        check(np.isfinite(values).all(), f'nonfinite accessor {i}')
        self._accessors[i] = values
        return values


def range_error(normals):
    return float(np.max(abs(np.linalg.norm(normals, axis=1) - 1)))


def geometry(asset, rest, foot_nodes, reference=False):
    g = asset.g
    vertices = faces = flat = skinned = 0
    min_area = float('inf')
    normal_error = weight_error = 0.
    lo, hi = np.full(3, np.inf), np.full(3, -np.inf)
    candidates = []
    for i, node in enumerate(asset.nodes):
        if 'mesh' not in node:
            continue
        mesh = g['meshes'][node['mesh']]
        for p in mesh['primitives']:
            label = f'{node["name"]} / material {p["material"]}'
            check(p.get('mode', 4) == 4 and 0 <= p['material'] < len(g['materials']), label)
            at = {key: asset.read(value) for key, value in p['attributes'].items()}
            pos = at['POSITION']
            check(pos.shape[1] == 3 and all(len(v) == len(pos) for v in at.values()), f'{label}: vertex attributes')
            normal_error = max(normal_error, range_error(at['NORMAL']))
            index = asset.read(p['indices']) if 'indices' in p else np.arange(len(pos), dtype=np.uint32)[:, None]
            check(index.dtype.kind == 'u' and index.shape[1] == 1 and len(index) % 3 == 0 and index.max() < len(pos), f'{label}: indices')
            indices = index.reshape(-1, 3)
            a, b, c = pos[indices.T]
            area = np.linalg.norm(np.cross(b - a, c - a), axis=1)
            flat += int(np.count_nonzero(area <= 1e-12))
            min_area = min(min_area, float(area.min()))
            vertices += len(pos)
            faces += len(indices)
            for target in p.get('targets', []):
                for kind, index in target.items():
                    delta = asset.read(index)
                    check(kind in ('POSITION', 'NORMAL', 'TANGENT') and delta.shape == pos.shape, f'{label}: invalid morph {kind}')
            if 'skin' in node:
                check(node['skin'] == 0 and np.max(abs(rest[i] - np.eye(4))) < 1e-5, f'{label}: skin attach transform')
                slots = ('0', '1') if 'JOINTS_1' in at or 'WEIGHTS_1' in at else ('0',)
                joints, weights = (np.column_stack([at[f'{key}_{slot}'] for slot in slots]) for key in ('JOINTS', 'WEIGHTS'))
                check(joints.dtype.kind == 'u' and joints.shape == weights.shape == (len(pos), 4 * len(slots))
                      and joints.max() < len(asset.joints) and weights.min() >= 0 and weights.max() <= 1.00001,
                      f'{label}: joint index or weight')
                weight_error = max(weight_error, float(np.max(abs(weights.sum(axis=1) - 1))))
                skinned += 1
                groups = [(weights * np.isin(joints, foot)).sum(axis=1) > .45 for foot in foot_nodes]
                candidates.append((pos, joints, weights, groups))
            else:
                pos = pos @ rest[i, :3, :3].T + rest[i, :3, 3]
            lo = np.minimum(lo, pos.min(axis=0))
            hi = np.maximum(hi, pos.max(axis=0))
    height = float(hi[1] - lo[1])
    check(skinned and .4 < height < 4 and max(hi - lo) < 5, 'geometric extent')
    check(normal_error < 1e-3 and weight_error < 1e-4, f'normal or weight error {normal_error:g}, {weight_error:g}')
    check(reference or flat == 0, f'degenerate triangles {flat}/{faces}')
    details = dict(vertices=vertices, triangles=faces, degenerateTriangles=flat, minDoubleArea=min_area,
                   skinnedPrimitives=skinned, normalError=normal_error, weightError=weight_error,
                   restBounds=[rounded(lo), rounded(hi)])
    return details, candidates, height


class Sole:
    def __init__(self, candidates, height):
        self.parts = []
        self.groups = []
        for pos, joints, weights, groups in candidates:
            # Distinct foot probes plus everything in the lower third at bind.
            # The egg rolls on its shell, so sample all of its skinned surface.
            mask = np.ones(len(pos), dtype=bool) if not groups else (pos[:, 1] < .36 * height) | np.logical_or.reduce(groups)
            if not mask.any():
                continue
            p = np.column_stack((pos[mask], np.ones(mask.sum())))
            j, w = joints[mask], weights[mask]
            blocks = []
            for i in np.unique(j):
                influence = (w * (j == i)).sum(axis=1)
                indices = np.flatnonzero(influence > 0)
                if len(indices):
                    blocks.append((i, indices, p[indices] * influence[indices, None]))
            self.parts.append((len(p), blocks))
            self.groups.append([group[mask] for group in groups])
        self.group_mask = [np.concatenate(m) for m in zip(*self.groups)]
        self.count = sum(count for count, _ in self.parts)
        check(self.count > 0 and all(np.count_nonzero(m) >= 10 for m in self.group_mask), 'missing weighted foot-sole vertices')

    def heights(self, matrices):
        rows = matrices[:, 1, :]
        values = []
        for count, blocks in self.parts:
            y = np.zeros(count)
            for j, ix, weighted in blocks:
                y[ix] += weighted @ rows[j]
            values.append(y)
        y = np.concatenate(values)
        check(np.isfinite(y).all(), 'nonfinite skinning result')
        return [y.min(), *(y[m].min() for m in self.group_mask)]


def palm_probes(asset, cloth):
    positions, joints, weights, _ = cloth
    probes = []
    for side in ('L', 'R'):
        joint = asset.joints.index(asset.names[f'Hand.{side}'])
        mask = (weights * (joints == joint)).sum(axis=1) > .70
        check(np.count_nonzero(mask) > 20, f'missing {side} palm probes')
        points = np.column_stack((positions[mask], np.ones(mask.sum())))
        probes.append((points, joints[mask], weights[mask]))
    return probes


def palm_distance(matrices, probes):
    left, right = [np.einsum('vjxy,vy,vj->vx', matrices[joints][:, :, :3], points, weights)
                   for points, joints, weights in probes]
    return float(cKDTree(left).query(right)[0].min())


def tracks(asset, clip):
    data = {}
    for channel in clip['channels']:
        target = channel['target']
        index, path = target['node'], target['path']
        sampler = clip['samplers'][channel['sampler']]
        interp = sampler.get('interpolation', 'LINEAR')
        time = asset.read(sampler['input']).ravel().astype(float)
        values = asset.read(sampler['output'])
        key = (asset.nodes[index]['name'], path)
        check(key not in data and interp in ('STEP', 'LINEAR'), f'{key}: duplicate channel or unsupported interpolation')
        check(asset.g['accessors'][sampler['input']]['type'] == 'SCALAR' and time[0] >= 0
              and np.all(np.diff(time) > 0), f'{key}: non-increasing key times')
        if path == 'weights':
            mesh = asset.g['meshes'][asset.nodes[index]['mesh']]
            names = mesh['extras']['targetNames']
            check(all(len(p.get('targets', [])) == len(names) for p in mesh['primitives']), f'{key}: target count')
            values = values.reshape(len(time), len(names))
            check(values.min() >= -1e-6 and values.max() <= 1.00001, f'{key}: morph weights')
        else:
            cols = {'translation': 3, 'rotation': 4, 'scale': 3}[path]
            check(values.shape == (len(time), cols), f'{key}: wrong animation values shape')
            if path == 'rotation':
                check(range_error(values) < 1e-5, f'{key}: non-unit quaternion')
            if path == 'scale':
                check(values.min() > 0, f'{key}: singular or reflected pose scale')
        data[key] = (index, time, values, interp)
    check(data, 'empty animation')
    return data


def duration(data):
    return max(row[1][-1] for row in data.values())


def compare_keys(clip, base, name, actor):
    check(abs(duration(clip) - duration(base)) < 1e-6, 'clip duration changed')
    edits = []
    root_y = None
    for key, (_, time, values, mode) in clip.items():
        if key not in base:
            check(actor in TRAVELLERS, f'added channel {key}')
            continue
        _, before_time, before, before_mode = base[key]
        if actor == 'egg' and name in ('ShellRoll', 'Evade') and key == ('Root', 'translation'):
            expected = np.column_stack([np.interp(time, before_time, v) for v in before.T])
            retained_keys = np.searchsorted(time, before_time)
            check(mode == before_mode == 'LINEAR' and max(retained_keys) < len(time)
                  and np.array_equal(time[retained_keys], before_time), 'ground fix must retain authored key times')
            check(np.max(abs(values[:, (0, 2)] - expected[:, (0, 2)])) < 1e-6, 'ground fix must be vertical')
            correction = values[:, 1] - expected[:, 1]
            check(np.max(abs(correction)) < .10 and np.max(abs(correction[[0, -1]])) < 1e-6,
                  'root correction must stay local and preserve entry and exit heights')
            root_y = rounded(np.array([correction.min(), correction.max()])) if np.max(abs(correction)) > 1e-6 else None
            continue
        check(np.array_equal(time, before_time) and before_mode == mode, f'{key}: key times or interpolation changed')
        if not np.array_equal(values, before):
            node, path = key
            edit = name in BELLY and node.split('.')[0] in ('ShoulderFlex', 'UpperArm', 'ElbowFlex', 'Forearm', 'Hand')
            edit |= actor in TRAVELLERS and name in PERSONAL and node in UPPER_BODY
            check(path == 'rotation' and actor not in ('mouse', 'aban', 'egg') and edit, f'{key}: unexpected animation edit')
            edits.append(node)
    if actor in FOUNDERS:
        check(clip.keys() == base.keys(), 'channel targets changed')
    if actor == 'frog' and name in BELLY:
        check({'UpperArm.L', 'UpperArm.R', 'Hand.L', 'Hand.R'} <= set(edits), 'missing arm retarget')
    return edits, root_y


def evaluate(asset, clip, times):
    pose = {path: np.repeat(value[None], len(times), axis=0) for path, value in
            (('translation', asset.t), ('rotation', asset.q), ('scale', asset.s))}
    face = {}
    for (name, path), (node, time, value, mode) in clip.items():
        if len(time) == 1 or mode == 'STEP':
            keys = np.clip(np.searchsorted(time, times, side='right') - 1, 0, len(time) - 1)
            result = value[keys]
        elif path == 'rotation':
            result = Slerp(time, Rotation.from_quat(value))(np.clip(times, time[0], time[-1])).as_quat()
        else:
            result = np.column_stack([np.interp(times, time, v) for v in value.T])
        if path == 'weights':
            mesh = asset.g['meshes'][asset.nodes[node]['mesh']]
            face.update({n: result[:, k] for k, n in enumerate(mesh['extras']['targetNames'])})
        else:
            pose[path][:, node] = result
            if name.startswith('Blink.') and path == 'scale':
                face[name] = 1 - result[:, 1]
            elif name.startswith(('UpperLid.', 'LowerLid.')) and path == 'rotation':
                face[name] = rotation_degrees(result)
    world = np.stack([asset.world(t, q, s) for t, q, s in zip(*pose.values())])
    check(np.isfinite(world).all(), 'nonfinite posed transform')
    return world, face


def rotation_degrees(quaternions):
    normalized = quaternions / np.linalg.norm(quaternions, axis=1, keepdims=True)
    return np.degrees(2 * np.arccos(np.clip(abs(normalized @ normalized[0]), 0, 1)))


def relative_rotation_degrees(a, b):
    return np.degrees((Rotation.from_quat(a).inv() * Rotation.from_quat(b)).magnitude())


def check_actor(actor, asset, reference):
    rest = asset.world(asset.t, asset.q, asset.s)
    check(asset.inverse.shape == (len(asset.joints), 4, 4), 'inverse-bind count')
    error = float(np.max(abs(rest[asset.joints] @ asset.inverse - np.eye(4))))
    check(error < 1e-5, f'inverse-bind residual {error:g}')
    required = ('Root', 'Head', 'Belly', 'Gaze.L', 'Gaze.R') if actor == 'egg' else (
        'Root', 'Hips', 'Spine', 'Chest', 'Head', 'Hand.L', 'Hand.R', 'Foot.L', 'Foot.R')
    check(set(required) <= asset.names.keys(), 'required interaction anchors')
    reference_names = tuple(reference.names)
    check(tuple(asset.names)[:len(reference_names)] == reference_names, 'base bone names or order changed')
    check(np.array_equal(asset.inverse[:len(reference.joints)], reference.inverse), 'base inverse-bind arrays changed')
    for name in reference_names:
        i, j = asset.names[name], reference.names[name]
        for array in ('t', 'q', 's'):
            check(np.array_equal(getattr(asset, array)[i], getattr(reference, array)[j]), f'{name}: bind transform changed')
        if name != 'Root':
            check(asset.nodes[asset.parents[i]]['name'] == reference.nodes[reference.parents[j]]['name'], f'{name}: parent changed')
    if actor == 'aban':
        by_name = {n['name']: i for i, n in enumerate(asset.nodes)}
        for name in ('手镜握柄', '黄铜镜圈', '折光镜片', '镜片高光'):
            check(asset.parents[by_name[name]] == asset.names['Hand.R'], f'{name}: lens attachment')
    feet = [] if actor == 'egg' else [[asset.joints.index(asset.names[n]) for n in (f'Foot.{side}', f'Toe.{side}') if n in asset.names] for side in ('L', 'R')]
    geometry_report, candidates, height = geometry(asset, rest, feet)
    sole = Sole(candidates, height)
    palms = palm_probes(asset, candidates[0]) if actor in TRAVELLERS else None
    baseline_sole = None
    if actor in FOUNDERS:
        _, originals, baseline_height = geometry(reference, reference.world(reference.t, reference.q, reference.s), feet, reference=True)
        baseline_sole = Sole(originals, baseline_height)
    clips = {a['name']: a for a in asset.g['animations']}
    base_clips = {a['name']: a for a in reference.g['animations']}
    check(len(clips) == len(asset.g['animations']) and list(clips) == list(base_clips), 'animation names or order changed')
    profile = CATALOG[actor]
    names = ('Idle', profile['walk'], profile['dance'], 'Jump', 'Glide', 'Climb', 'Evade', 'Hurt',
             'Drive', 'GreetEar' if actor == 'mouse' else 'Greet', 'Knock', 'Offer', 'Taste')
    check(set(names) <= clips.keys(), 'missing required runtime animation')
    contacts = {profile[slot]['clip']: profile[slot] for slot in COMBAT}
    probe_names = ('Head', 'Gaze.L', 'Gaze.R') if actor == 'egg' else ('Head', 'Hand.L', 'Hand.R')
    probes = {}
    faces = {}
    motion = {}
    ground_findings = []
    personal_signatures = {}
    for name, anim in clips.items():
        try:
            data, base = tracks(asset, anim), tracks(reference, base_clips[name])
            edits, root_y = compare_keys(data, base, name, actor)
            end = duration(data)
            keys = np.unique(np.concatenate([row[1] for row in data.values()]))
            keys = keys[np.r_[True, np.diff(keys) > 1e-7]]
            event = contacts.get(name)
            engine_times = np.array(ENGINE_PROBE) * end
            times = np.unique(np.r_[keys, (keys[1:] + keys[:-1]) / 2, engine_times])
            if event:
                check(abs(end - event['frames'] / 24) < 1e-6, 'combat duration differs from the configured action')
            world, expression = evaluate(asset, data, times)
            skin = world[:, asset.joints] @ asset.inverse
            ground = np.asarray([sole.heights(pose) for pose in skin])
            check(np.max(abs(ground)) < height * 2., 'pose moved the sole samples out of range')
            if name in ('Idle', profile['walk'], 'Drive', 'GreetEar' if actor == 'mouse' else 'Greet', 'Knock', 'Offer', 'Taste'):
                check(np.max(abs(ground[:, 0])) < .018, 'expected ground contact in stationary, walking or table clip')
            trace = {}
            for joint in required:
                p = world[:, asset.names[joint], :3, 3]
                travel = float(np.linalg.norm(p - p[0], axis=1).max())
                check(travel < height * 2., f'{joint}: implausible joint travel')
                trace[joint] = round(travel, 6)
            motion[name] = dict(seconds=round(end, 6), samples=len(times),
                                soleYRange=[rounded(ground.min(axis=0)), rounded(ground.max(axis=0))],
                                anchorTravel=trace, changedBaseRotations=edits)
            if root_y:
                motion[name]['rootYCorrections'] = root_y
                check(np.max(abs(ground[:, 0])) < .01, 'root correction must keep the sampled rolling shell close to ground')
            # Record world positions for a separate Babylon NullEngine check.
            positions = world[np.searchsorted(times, engine_times), :, :3, 3]
            probes[name] = rounded(positions[:, [asset.names[n] for n in probe_names]])
            base_ground = None
            if baseline_sole and (ground[:, 0].min() < -.015 or event or root_y):
                base_pose, _ = evaluate(reference, base, times)
                base_skin = base_pose[:, reference.joints] @ reference.inverse
                base_ground = np.array([baseline_sole.heights(m)[0] for m in base_skin])
                motion[name]['baselineLowerMeshYRange'] = rounded(np.array([base_ground.min(), base_ground.max()]))
                if root_y:
                    uncorrected = np.array([sole.heights(m)[0] for m in base_skin])
                    motion[name]['uncorrectedLowerMeshYRange'] = rounded(np.array([uncorrected.min(), uncorrected.max()]))
                if ground[:, 0].min() < -.015:
                    i = np.argmin(ground[:, 0])
                    delta = float(ground[i, 0] - base_ground.min())
                    ground_findings.append(dict(clip=name, timeSeconds=round(float(times[i]), 6),
                                                 lowestY=round(float(ground[i, 0]), 6),
                                                 baselineLowestY=round(float(base_ground.min()), 6),
                                                 changeInMinimum=round(delta, 6), beyondRegressionThreshold=delta < -.02))
            if event:
                hits = [event['hit']] + ([event['second']] if 'second' in event else [])
                indices = [int(np.argmin(abs(times - hit / 24))) for hit in hits]
                check(all(abs(times[i] - hit / 24) < 1e-6 for i, hit in zip(indices, hits)), 'missing configured contact key')
                motion[name]['contactFrames'] = hits
                motion[name]['soleYAtContacts'] = [rounded(ground[i]) for i in indices]
                expected_y = base_ground[indices] if base_ground is not None else 0.
                check(np.max(abs(ground[indices, 0] - expected_y)) < .02, 'sole height diverges at the configured combat contact')
            for key, value in expression.items():
                faces.setdefault(key, {})[name] = [round(float(value.min()), 6), round(float(value.max()), 6)]
            if actor in TRAVELLERS and name in PERSONAL:
                palm_gap = min(palm_distance(m, palms) for m in skin)
                motion[name]['minPalmSampleDistance'] = round(palm_gap, 6)
                check(palm_gap > .01, 'palm surface probes nearly overlap in a solo idle or spell')
                personal = {}
                for node in edits:
                    key = node, 'rotation'
                    alteration = relative_rotation_degrees(data[key][2], base[key][2])
                    if alteration.max() > 2:
                        if name in ('Idle', 'Walk'):
                            values = data[key][2]
                            check(relative_rotation_degrees(values[:1], values[-1:])[0] < .1, f'{node}: discontinuous {name} loop')
                        personal[node] = rounded(data[key][2])
                if UPPER_BODY <= personal.keys():
                    personal_signatures[name] = personal
        except (ValueError, KeyError, IndexError) as error:
            raise ValueError(f'{actor}/{name}: {error}') from error
    check(max(motion[profile['walk']]['anchorTravel'].values()) > height * .02, 'walk has no appreciable translation')
    check(max(motion[profile['cast']['clip']]['anchorTravel'].values()) > height * .02, 'cast has no appreciable translation')
    if actor != 'aban':
        check(faces and any(value[1] > .15 for clips in faces.values() for value in clips.values()), 'animated facial controls are static or absent')
    else:
        faces = {'note': '3.0-compatible static eye geometry; no animated facial channel in the GLB'}
    return dict(sha256=asset.digest, baseSha256=reference.digest, bytes=asset.size, bones=len(asset.joints), inverseBindError=error,
                anchorNames=required, geometry=geometry_report, soleProbeVertices=sole.count,
                soleProbeOrder=['lowerMesh', *(['leftFoot', 'rightFoot'] if feet else [])], clips=motion,
                facialChannels=faces, groundFindings=ground_findings,
                engineProbes={'names':probe_names, 'positions':probes}), personal_signatures


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--assets', type=Path, default=ROOT / 'game/assets')
    parser.add_argument('--output', type=Path, default=ROOT / 'verification/valley/lantern/rig/game-glb.json')
    parser.add_argument('--strict-ground', action='store_true', help='fail if a legacy clip sinks over 20 mm deeper than its 3.0 baseline')
    args = parser.parse_args()
    check(set(CATALOG) == set(FOUNDERS + TRAVELLERS), 'cast roster changed')
    results = {}
    signatures = {}
    bases = {id: GameAsset(BASE / f'party-{id}.glb') for id in FOUNDERS}
    for id in FOUNDERS + TRAVELLERS:
        try:
            asset = GameAsset(args.assets / f'party-{id}.glb')
            results[id], signature = check_actor(id, asset, bases[id if id in FOUNDERS else 'frog'])
        except (ValueError, KeyError, IndexError) as error:
            raise ValueError(f'{id}: {error}') from error
        if id in TRAVELLERS:
            signatures[id] = signature
        row = results[id]
        print(id, len(row['clips']), 'clips,', sum(c['samples'] for c in row['clips'].values()), 'poses,', row['geometry']['triangles'], 'triangles', flush=True)
        for finding in row['groundFindings']:
            if finding['beyondRegressionThreshold']:
                print('GROUND REGRESSION', id, finding, flush=True)
    for clip in PERSONAL:
        missing = [id for id, spec in signatures.items() if clip not in spec]
        check(not missing, f'{clip}: missing resolved traveller torso and arm tracks in {missing}')
        unique = {json.dumps(spec[clip], sort_keys=True) for spec in signatures.values()}
        check(len(unique) == len(TRAVELLERS), f'{clip}: traveller torso and arm tracks are not distinct')
    report = dict(assets='game/assets' if args.assets == ROOT/'game/assets' else str(args.assets),
                  method='glTF bind space +Y up; sample authored keys and adjacent midpoint poses; CPU skinning in native model metres',
                  engineProbeFractions=ENGINE_PROBE, actors=results,
                  travellerPersonalChanges={id: {clip:sorted(changes) for clip, changes in spec.items()} for id, spec in signatures.items()})
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2, allow_nan=False) + '\n', encoding='utf8')
    if args.strict_ground:
        check(not any(f['beyondRegressionThreshold'] for row in results.values() for f in row['groundFindings']),
              f'new grounding regression, see {args.output}')


if __name__ == '__main__':
    main()
