"""Check the exported boot geometry and sample its skinned clearance on CPU.

Run with -B. Set LANTERN_STAGE to an isolated export directory for development.
"""
from dataclasses import dataclass, fields
from hashlib import sha256
import json
import os
from pathlib import Path
import sys
from unittest.mock import patch

import numpy as np
from refined_art import ROOT, TRAVELLERS, Asset, check, duration, evaluate, tracks

sys.path.insert(0, str(ROOT / 'valley/art/lantern'))
from bootwork import Last, details
from travellers import Model, SOURCE, unit


@dataclass
class Projection:
    uv: np.ndarray
    offset: np.ndarray
    points: np.ndarray
    weights: np.ndarray
    corners: np.ndarray
    corner_weights: np.ndarray
    barycentric: np.ndarray

    @classmethod
    def join(cls, patches):
        return cls(*(np.concatenate([getattr(entry, f.name) for entry in patches])
                     for f in fields(cls)))


@dataclass
class Geometry:
    points: np.ndarray
    joints: np.ndarray
    weights: np.ndarray
    triangles: np.ndarray

    @classmethod
    def read(cls, asset, primitive):
        attrs = primitive['attributes']
        points, joints, weights = [asset.read(attrs[key]) for key in
                                   ('POSITION', 'JOINTS_0', 'WEIGHTS_0')]
        triangles = asset.read(primitive['indices']).reshape(-1, 3)
        return cls(points, joints, weights, triangles)

    def match(self, expected, label):
        xyz, _, _, joints, weights, tri = expected
        xyz = xyz.astype(self.points.dtype)
        starts = np.flatnonzero(np.all(self.points == xyz[0], axis=1))
        matches = [start for start in starts
                   if np.array_equal(self.points[start:start+len(xyz)], xyz)]
        check(len(matches) == 1, f'{label}: expected exactly one vertex block, found {len(matches)}')
        start = matches[0]
        stop = start+len(xyz)
        check(np.array_equal(self.joints[start:stop], joints)
              and np.array_equal(self.weights[start:stop], weights),
              f'{label}: exported joint indices or weights differ')
        # Include any triangles touching the block, even if they reference an
        # outside vertex. The assembly should concatenate exactly one copy.
        hits = np.any((self.triangles >= start) & (self.triangles < stop), axis=1)
        indices = self.triangles[hits].astype(int)-start
        check(np.array_equal(indices, tri), f'{label}: exported triangles differ')
        a, b, c = xyz[indices].transpose(1, 0, 2)
        check(np.min(np.linalg.norm(np.cross(b-a, c-a), axis=1)) > 1e-12,
              f'{label}: degenerate exported triangle')
        return Geometry(self.points[start:stop], self.joints[start:stop],
                        self.weights[start:stop], indices)


def authored_boots(actor):
    model = Model(actor)
    model.body()
    base_sizes = [len(group) for group in model.parts]
    lasts = {side: Last(model, side) for side in ('R', 'L')}
    plain = {side: next(part for part in model.parts[0]
                        if np.shares_memory(part[0], last.shape))
             for side, last in lasts.items()}
    samples = {side: [] for side in lasts}
    place = Last.place

    def record(last, uv, offset):
        points, normals, weights = place(last, uv, offset)
        x, y = np.floor(uv).astype(int).T
        u, v = (uv-np.c_[x, y]).T
        first = u >= v
        i = np.c_[x, x+first, x+1] % last.columns
        j = np.c_[y, y+~first, y+1]
        barycentric = np.c_[1-np.maximum(u, v), abs(u-v), np.minimum(u, v)]
        side = last.bones[0].split('.')[-1]
        samples[side].append(Projection(uv, offset, points, weights, last.shape[j, i],
                                        last.weights[j, i], barycentric))
        return points, normals, weights

    with patch.object(Last, 'place', record):
        details(model)

    added = [group[start:] for group, start in zip(model.parts, base_sizes)]
    return model, lasts, plain, added, {side: Projection.join(p) for side, p in samples.items()}


def deform(matrices, points, weights):
    homogeneous = np.c_[points, np.ones(len(points))]
    return np.einsum('fbdi,vb,vi->fvd', matrices[:, :, :3], weights, homogeneous,
                     optimize=True)


def compare(side, times, motion, source, projection):
    ground = deform(motion, source.points, source.weights)[:, :, 1].min(1)
    corners = projection.corners
    posed_corners = deform(motion, corners.reshape(-1, 3),
                           projection.corner_weights.reshape(-1, 3))
    posed_corners = posed_corners.reshape(len(times), len(corners), 3, 3)
    posed_shoe = np.einsum('fvtd,vt->fvd', posed_corners, projection.barycentric)
    posed_trim = deform(motion, projection.points, projection.weights)

    # Some UV cells list the last triangle clockwise. Orient its animated
    # normal with the sign of the rest-pose lift rather than the winding.
    a, b, c = posed_corners.transpose(2, 0, 1, 3)
    normal = unit(np.cross(b-a, c-a))
    a, b, c = corners.transpose(1, 0, 2)
    rest_shoe = np.einsum('vtd,vt->vd', corners, projection.barycentric)
    rest_sign = np.sign(np.einsum('vi,vi->v', np.cross(b-a, c-a),
                                 projection.points-rest_shoe))
    gap = np.einsum('fvi,fvi,v->fv', posed_trim-posed_shoe, normal, rest_sign)*1000
    frame, vertex = np.unravel_index(gap.argmin(), gap.shape)
    combined_y = np.minimum(ground, posed_trim[:, :, 1].min(1))
    return dict(
        clearanceNormalMinMm=float(gap[frame, vertex]),
        clearanceNormalMaxMm=float(gap.max()),
        lowestDeltaMm=float((combined_y-ground).min()*1000),
        minimumAt=dict(side=side, sample=int(frame), timeSeconds=float(times[frame]),
                       uv=projection.uv[vertex].tolist(),
                       restLiftMm=float(projection.offset[vertex]*1000)),
    )


def check_actor(path, actor):
    asset = Asset(path)
    animations = asset.g['animations']
    clips = {clip['name'] for clip in SOURCE.g['animations']}
    check(len(animations) == len(clips) and {a['name'] for a in animations} == clips,
          f'{actor}: unexpected animation set')
    primitives = {p['material']: p for p in asset.g['meshes'][0]['primitives']}
    check(set(primitives) == set(range(4)) and len(asset.g['meshes'][0]['primitives']) == 4,
          f'{actor}: expected four distinct material primitives')
    geometry = {i: Geometry.read(asset, p) for i, p in primitives.items()}
    model, lasts, plain, added, projections = authored_boots(actor)

    triangles = 0
    vertices = 0
    for mi, group in enumerate(added):
        for index, part in enumerate(group):
            matched = geometry[mi].match(part, f'{actor} shoe trim {mi}/{index}')
            vertices += len(matched.points)
            triangles += len(matched.triangles)
    check(0 < triangles <= 1500, f'{actor}: unexpected bootwork triangle count {triangles}')

    bones = {}
    plain_geometry = {}
    for side, last in lasts.items():
        ids = np.array([asset.joints.index(asset.names[n]) for n in last.bones])
        check(np.array_equal(ids, [model.names[n] for n in last.bones]),
              f'{actor} {side}: boot joint order differs')
        source = geometry[0].match(plain[side], f'{actor} {side} source boot')
        source.weights = ((source.joints[:, :, None] == ids)*source.weights[:, :, None]).sum(1)
        bones[side] = ids
        plain_geometry[side] = source

    poses = {}
    for animation in animations:
        name = animation['name']
        stream = tracks(asset, animation)
        clip = duration(stream)
        times = np.linspace(0, clip, round(48*clip)+1)
        world, _ = evaluate(asset, stream, times)
        matrices = world[:, asset.joints] @ asset.inverse
        sides = [compare(side, times, matrices[:, bones[side]],
                         plain_geometry[side], projections[side]) for side in lasts]
        nearest = min(sides, key=lambda row: row['clearanceNormalMinMm'])
        poses[name] = dict(
            samples=len(times),
            lowestDeltaMm=min(s['lowestDeltaMm'] for s in sides),
            clearanceNormalMinMm=nearest['clearanceNormalMinMm'],
            clearanceNormalMaxMm=max(s['clearanceNormalMaxMm'] for s in sides),
            minimumAt=nearest['minimumAt'],
        )
    nearest_clip = min(poses, key=lambda name: poses[name]['clearanceNormalMinMm'])
    return dict(
        sha256=sha256(path.read_bytes()).hexdigest(),
        addedVertices=vertices,
        addedTriangles=triangles,
        samples=sum(p['samples'] for p in poses.values()),
        lowestDeltaMm=min(p['lowestDeltaMm'] for p in poses.values()),
        clearanceNormalMinMm=poses[nearest_clip]['clearanceNormalMinMm'],
        clearanceNormalMaxMm=max(p['clearanceNormalMaxMm'] for p in poses.values()),
        minimumAt=dict(clip=nearest_clip, **poses[nearest_clip]['minimumAt']),
        clips=poses,
    )


if __name__ == '__main__':
    stage = os.environ.get('LANTERN_STAGE')
    base = Path(stage) if stage else ROOT / 'game/assets'
    out = Path(stage) if stage else ROOT / 'verification/valley/lantern/rig'
    results, issues = {}, []
    for actor in TRAVELLERS:
        path = base / f'party-{actor}.glb'
        row = results[actor] = check_actor(path, actor)
        for name, clip in row['clips'].items():
            if clip['clearanceNormalMinMm'] <= 0 or clip['lowestDeltaMm'] < 0:
                issues.append(dict(actor=actor, clip=name, **clip))
        print(actor, row['addedTriangles'], row['samples'],
              f"{row['clearanceNormalMinMm']:.3f} mm", row['minimumAt'], flush=True)
    doc = dict(
        description='Boot vertices against their corresponding skinned source triangles '
                    'at about 48 Hz. Sole deltas compare minimum Y with and without trim.',
        actors=results,
        issues=issues,
    )
    out.mkdir(parents=True, exist_ok=True)
    (out / 'bootwork.json').write_text(json.dumps(doc, ensure_ascii=False, indent=2)+'\n',
                                      encoding='utf8')
    if issues:
        raise SystemExit(1)
