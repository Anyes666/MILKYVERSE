"""Measure local surface strain at the shoulders and elbows of a saved Blender rig."""
import json
from pathlib import Path
import sys

import bpy
import numpy as np
from mathutils.bvhtree import BVHTree


def coordinates(mesh):
    points = np.empty(len(mesh.vertices) * 3, 'float32')
    mesh.vertices.foreach_get('co', points)
    return points.reshape(-1, 3).astype('float64')


def surface_patches(body):
    mesh = body.data
    mesh.calc_loop_triangles()
    faces = np.array([f.vertices[:] for f in mesh.loop_triangles])
    rest = coordinates(mesh)
    centers = rest[faces].mean(axis=1)
    centers[:, 0] = np.abs(centers[:, 0])
    for name, center, radii in (
        ('shoulder', [.83, .05, 1.70], [.31, .38, .255]),
        ('elbow', [1.106, .06, 1.442], [.236, .27, .22]),
    ):
        region = faces[np.sum(((centers-center) / radii)**2, axis=1) < 1]
        t = rest[region]
        a, b = t[:, 1]-t[:, 0], t[:, 2]-t[:, 0]
        aa = np.linalg.norm(a, axis=1)
        ba = np.einsum('ij,ij->i', a, b) / aa
        bb = np.linalg.norm(b-a*(ba/aa)[:, None], axis=1)
        # The 2D rest basis lets us measure both principal stretches of each surface triangle.
        yield name, (region, aa, ba, bb, aa*bb/2)


def describe(deformed, patch):
    indices, aa, ba, bb, area = patch
    v = deformed[indices]
    x = (v[:, 1] - v[:, 0])/aa[:, None]
    y = (v[:, 2] - v[:, 0] - x*ba[:, None])/bb[:, None]
    a = np.einsum('ij,ij->i', x, x)
    b = np.einsum('ij,ij->i', y, y)
    c = np.einsum('ij,ij->i', x, y)
    disc = np.hypot(a-b, 2*c)
    small = np.sqrt(np.maximum(0, (a+b-disc)/2))
    large = np.sqrt((a+b+disc)/2)
    # Identify intersecting non-neighboring triangles in the same joint patch.
    # Adjacent triangles naturally touch along a vertex or edge.
    unique,local=np.unique(indices, return_inverse=True)
    faces=local.reshape(-1,3)
    tree=BVHTree.FromPolygons(deformed[unique].tolist(),faces.tolist(),all_triangles=True)
    hits=tree.overlap(tree)
    if hits:
        pairs=np.asarray(hits)
        p,q=pairs[pairs[:,0]<pairs[:,1]].T
        separated=~(faces[p,:,None]==faces[q,None,:]).any(axis=(1,2))
        crossing=np.unique(np.r_[p[separated],q[separated]])
    else:
        crossing=[]
    return (float(area[small < .55].sum()/area.sum()),float(area[large > 1.65].sum()/area.sum()),
            float(area[crossing].sum()/area.sum()))


def run(output):
    rig = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
    body = bpy.data.objects['GEO-body_arms_feet']
    patches = dict(surface_patches(body))
    deps = bpy.context.evaluated_depsgraph_get()
    result = {}
    for name in ('Groove', 'Hop', 'Wave'):
        action = bpy.data.actions[name]
        rig.animation_data.action = action
        samples = {region: [] for region in patches}
        flexion = []
        rotations={}; turn_per_frame=[]
        for frame in range(int(action.frame_end)+1):
            bpy.context.scene.frame_set(frame)
            v = coordinates(body.evaluated_get(deps).data)
            for region, patch in patches.items():
                samples[region].append(describe(v, patch))
            for side in ('.L', '.R'):
                a = rig.pose.bones['UpperArm'+side].vector
                b = rig.pose.bones['Forearm'+side].vector
                flexion.append(float(np.degrees(a.angle(b))))
                for part in ('Clavicle','UpperArm','Forearm','Hand'):
                    bone=rig.pose.bones[part+side]
                    q=bone.matrix_basis.to_quaternion()
                    if bone.name in rotations:
                        turn_per_frame.append(float(np.degrees(2*np.arccos(min(1,abs(q.dot(rotations[bone.name])))))))
                    rotations[bone.name]=q
        result[name] = {'frames': len(samples['elbow']),
                        'frames_with_joint_crossing':sum(any(samples[part][i][2]>0 for part in patches)
                                                        for i in range(len(samples['elbow']))),
                        'largest_arm_joint_turn_per_frame_deg':max(turn_per_frame),
                        'elbow_flexion_degrees': np.round([min(flexion), max(flexion)], 2).tolist()}
        for region, values in samples.items():
            vals = np.array(values)
            result[name][region] = {
                'max_compressed_area_fraction': float(vals[:, 0].max()),
                'max_stretched_area_fraction': float(vals[:, 1].max()),
                'max_self_intersecting_area_fraction': float(vals[:, 2].max()),
                'worst_compression_frame': int(vals[:, 0].argmax()),
                'worst_stretch_frame': int(vals[:, 1].argmax()),
            }
    Path(output).write_text(json.dumps(result, indent=2), encoding='utf-8')
    print(json.dumps(result), flush=True)
    if '--require-clear' in sys.argv:
        assert all(clip[part]['max_self_intersecting_area_fraction']==0
                   for clip in result.values() for part in patches), 'Intersecting shoulder or elbow triangles'


if __name__ == '__main__':
    run(sys.argv[sys.argv.index('--')+1])
