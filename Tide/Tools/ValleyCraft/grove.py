"""Rebuild near-tree detail from the project's six original species.

python grove.py <root>/game/assets/valley-canopy.glb
Reads no third-party packages apart from NumPy. No scene placements change.
"""
import json
from math import cos, pi, sin
from pathlib import Path
from random import Random
import struct
import sys

import numpy as np

resources = Path(__file__).resolve().parents[2] / "Assets/Resources"
output = resources / "ValleyCraft"
output.mkdir(exist_ok=True)
source = Path(sys.argv[1]).read_bytes()
length = struct.unpack_from("<I", source, 12)[0]
doc = json.loads(source[20:20+length])


def accessor(index):
    item = doc["accessors"][index]
    buf = doc["bufferViews"][item["bufferView"]]
    count = item["count"]
    size = {"VEC2": 2, "VEC3": 3, "SCALAR": 1}[item["type"]]
    dtype = {5126: "<f4", 5123: "<u2", 5125: "<u4"}[item["componentType"]]
    return np.frombuffer(source, dtype, count * size,
                         offset=28 + length + buf.get("byteOffset", 0)
                         + item.get("byteOffset", 0)).reshape((count, size))


def groups(count, faces):
    # Each blade, knot, twig and layered cluster is a disconnected mesh.
    parent = list(range(count))
    def root(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a
    for a, b, c in faces.tolist():
        parent[root(a)] = parent[root(b)] = root(c)
    by_id = {}
    for index in range(count):
        by_id.setdefault(root(index), []).append(index)
    return by_id.values()


def unit(a):
    return a / max(np.linalg.norm(a), .000001)


def bake(node):
    number = int(node["name"][-1])
    fir = number in (2, 4)
    prim = doc["meshes"][node["mesh"]]["primitives"][0]
    coords = accessor(prim["attributes"]["POSITION"]) * [1., 1., -1.]
    uv = accessor(prim["attributes"]["TEXCOORD_0"]).copy()
    faces = accessor(prim["indices"]).reshape((-1, 3))
    raw = (resources / "ValleyProps" / (node["name"] + ".bytes")).read_bytes()
    old = np.frombuffer(raw, np.dtype([("pos","<3f4"),("normal","4i1"),("rgba","4u1")]), len(coords))
    assert np.array_equal(coords, old["pos"])
    assert np.array_equal(np.frombuffer(raw, "<u2", offset=20*len(coords)),
                          faces[:, [0, 2, 1]].reshape(-1))
    verts, indices = bytearray(), []
    rng = Random(76429 + number)
    def blade(anchor, vec, spread, tint, fold):
        normal = unit(unit(np.cross(spread, vec)) + [0., .76, 0.])
        middle = anchor + vec*.495 + [0., fold, 0.]
        base = len(coords) + len(verts)//20
        for p,u,v,e in [(anchor,.5,0,.79),(middle-spread,.05,.47,.986),
                        (anchor+vec,.5,1,1.184),(middle+spread,.95,.48,1.031),
                        (middle+[0,fold*.73,0],.5,.51,1.161)]:
            verts.extend(struct.pack("<3f4b4B",*p,*np.rint(normal*127).astype(int),
                                     round(u*127),*np.clip(tint*e,0,255).astype(int),round(v*255)))
        for j in range(4):
            indices.extend((base+j, base+4, base+(j+1)%4))
    # Pack signed U in normal.w and V in the unused alpha. The original
    # 20-byte vertex layout is unchanged. Negative U encodes bark/leaf mass.
    for group in groups(len(coords), faces):
        n = len(group)
        pos = coords[group]
        if uv[group[0], 0] == -1.:
            # Across-axis bark coordinate, using each connected branch's
            # principal growth direction. Existing hand-painted scars survive.
            axis = np.linalg.eigh(np.cov(pos.T))[1][:, -1]
            cross = np.cross(axis, [.73, .17, .61])
            uv[group, 0] = -.75 + .16 * np.clip((pos-pos.mean(0)) @ unit(cross), -1, 1)
            uv[group, 1] = np.clip((pos @ axis - (pos @ axis).min()) * .106, 0, 1)
            continue
        if uv[group[0], 0] == -2.:
            uv[group, 0] = -.25
            if fir and n == 7:
                # The pine sprays have one long spine and a broken leading
                # edge. Match the source's seven control points in triangle order.
                uv[group] = [[.5,0],[.92,.48],[.5,1],[.1,.53],[.5,.5],[.13,.89],[.83,.74]]
            elif not fir and n == 22:
                # The source has two decagonal rings and two poles. Attach
                # drooping sprays both on the rim and on the exposed lower fan.
                # This view is prominent when standing directly under a bough.
                for k in range(10):
                    radial = pos[1+k]-pos[0]
                    tangent = unit(np.cross(radial, [0,1.,0]))
                    for fraction in (rng.uniform(.27,.65), rng.uniform(.83,1.)):
                        anchor = pos[0]+fraction*radial
                        vec = radial*rng.uniform(.28,.55)+tangent*rng.uniform(-.143,.143)
                        vec[1] = rng.uniform(-.32,-.132)
                        spread = tangent*rng.uniform(.082,.167)+[0.,rng.uniform(-.047,.047),0.]
                        tint = old["rgba"][group[k+11],:3]*rng.uniform(.73,.994)
                        blade(anchor, vec, spread, tint, -.048)
                continue
            else:
                continue
        if n < 6 or rng.random() > (.41 if fir else .267):
            continue
        start = pos[np.argmin(uv[group, 1])]
        tip = pos[np.argmax(uv[group, 1])]
        along = unit(tip - start)
        width_axis = unit(np.cross(along, [0., 1., 0.]))
        # New terminal pairs are attached at a real mesh point. The crease
        # stays legible from the back; geometry and UV share a single draw.
        for hand in (-1, 1):
            if rng.random() < .2:
                continue
            root_index = group[np.argmax(uv[group, 0] * hand + uv[group, 1] * .67)]
            anchor = coords[root_index]
            length = rng.uniform(.082, .172) if fir else rng.uniform(.122, .249)
            vec = unit(along * .68 + hand * width_axis * rng.uniform(.41,1.03)
                       + [0., rng.uniform(-.69, .27), 0.]) * length
            cross = unit(np.cross(vec, [0., 1., 0.]))
            spread = (cross + [0., rng.uniform(-.51, .51), 0.]) * length * (.16 if fir else .269)
            tint = old["rgba"][root_index, :3]*rng.uniform(.94, 1.19)
            blade(anchor, vec, spread, tint, length*.175)
    assert len(coords)+len(verts)//20 < 65536 and len(verts)%20 == 0
    attrs = np.rint(uv * [127.,255.]).astype(np.int16).astype("u1")
    header = struct.pack("<3I", len(coords),len(verts)//20,len(indices))
    path = output / (node["name"]+".bytes")
    path.write_bytes(header+attrs.tobytes()+verts+np.array(indices,dtype="<u2").tobytes())
    print(node["name"],len(coords),len(verts)//20,len(indices)//3)


for node in doc["nodes"]:
    if node["name"] in {"Tree"+str(i) for i in range(6)}:
        bake(node)
