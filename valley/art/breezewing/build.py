"""Generate the Windleaf Glider in a fresh Blender 5.2 background process."""

from argparse import ArgumentParser
from functools import lru_cache
import json
from math import cos, pi, sin, tau
from pathlib import Path
import struct
import sys

import bmesh
import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
PAINT = 'Paint'

DEEP = '135a5e'
TEAL = '14877b'
JADE = '329e89'
MILK = 'fff4d6'
IVORY = 'eaddb3'
GOLD = 'e8b461'
HONEY = 'bd834b'
BARK = '704a32'
APRICOT = 'efa179'
CORAL = 'c86252'
PORCELAIN = '286e95'
GLAZE = '68c2cb'


def samples(count):
    return [i / count for i in range(count + 1)]


def mix(a, b, t):
    return a + (b - a) * t


def smooth(lo, hi, t):
    x = min(1.0, max(0.0, (t - lo) / (hi - lo)))
    return x * x * (3.0 - 2.0 * x)


def bezier(a, b, c, d, t):
    s = 1 - t
    return s**3*a + 3*s*s*t*b + 3*s*t*t*c + t**3*d


def chain(points, count):
    return [bezier(*(Vector(p) for p in points), t) for t in samples(count)]


def profile(knots, u):
    """Locally supported Hermite interpolation with a horizontal tangent at extrema."""
    def slope(i):
        if i == 0 or i == len(knots) - 1:
            return 0.0
        left, mid, right = knots[i - 1:i + 2]
        a = (mid[1] - left[1]) / (mid[0] - left[0])
        b = (right[1] - mid[1]) / (right[0] - mid[0])
        return 0.0 if a*b <= 0 else 2*a*b / (a + b)

    for i, ((a, p), (b, q)) in enumerate(zip(knots, knots[1:])):
        if u <= b:
            d = b - a
            t = (u - a) / d
            return bezier(p, p + d*slope(i)/3, q - d*slope(i + 1)/3, q, t)
    return knots[-1][1]


def point(side, span, aft, height):
    return Vector((side * span, -aft, height))


@lru_cache
def rgb(hex_code):
    srgb = [int(hex_code[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c < .04045 else ((c + .055) / 1.055)**2.4 for c in srgb)


def shade(a, b, t):
    return tuple(mix(x, y, t) for x, y in zip(a, b))


class Part:
    """A single editable component. The working model uses vertex paint throughout."""

    def __init__(self, name):
        self.name = name
        self.points = []
        self.faces = []
        self.colors = []

    def append(self, vertices, faces, paint):
        offset = len(self.points)
        self.points.extend(vertices)
        self.faces.extend(tuple(offset + i for i in face) for face in faces)
        if isinstance(paint, str):
            paint = [rgb(paint)] * len(vertices)
        self.colors.extend(paint)

    def commit(self, collection, material):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.points, [], self.faces)
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        bm.to_mesh(mesh)
        bm.free()
        mesh.update()
        for face in mesh.polygons:
            face.use_smooth = True
        color = mesh.color_attributes.new(PAINT, 'FLOAT_COLOR', 'POINT')
        color.data.foreach_set('color', [n for c in self.colors for n in (*c, 1.0)])
        mesh.color_attributes.active_color = color
        mesh.materials.append(material)
        obj = bpy.data.objects.new(self.name, mesh)
        collection.objects.link(obj)
        return obj


def sheet(part, surface, paint, length, width, thickness):
    """A cambered cloth grid with paired faces and a sewn perimeter."""
    vertices = []
    colors = []
    for lower in (False, True):
        for u in samples(length):
            for v in samples(width):
                p = surface(u, v)
                p.z -= thickness * lower
                vertices.append(p)
                colors.append(paint(u, v, lower))

    columns = width + 1
    layer = (length + 1) * columns
    faces = []
    for i in range(length):
        for j in range(width):
            a, b = i * columns + j, (i + 1) * columns + j
            faces.append((a, a + 1, b + 1, b))
            faces.append((b + layer, b + 1 + layer, a + 1 + layer, a + layer))
    outer = (list(range(columns)) +
             [i * columns + width for i in range(1, length + 1)] +
             [length * columns + j for j in range(width - 1, -1, -1)] +
             [i * columns for i in range(length - 1, 0, -1)])
    for a, b in zip(outer, outer[1:] + outer[:1]):
        faces.append((b, a, a + layer, b + layer))
    part.append(vertices, faces, colors)


def pipe(part, path, radii, color, sides=7, loop=False, glaze=None):
    """Sweep a round cross section with a parallel transported frame."""
    vertices, faces, colors = [], [], []
    radial = None
    radius_at = [radii] * len(path) if isinstance(radii, (float, int)) else radii
    for index, (p, radius) in enumerate(zip(path, radius_at)):
        before = path[index - 1] if index > 0 or loop else path[0]
        after = path[(index + 1) % len(path)] if index + 1 < len(path) or loop else path[-1]
        direction = (after - before).normalized()
        if radial is None:
            vertical = Vector((0, 0, 1)) if abs(direction.z) < .9 else Vector((1, 0, 0))
            radial = direction.cross(vertical)
        radial = (radial - direction * direction.dot(radial)).normalized()
        up = direction.cross(radial)
        for j in range(sides):
            a = tau * j / sides
            vertices.append(p + radius * (radial * cos(a) + up * sin(a)))
            colors.append(rgb(color) if glaze is None else
                          shade(rgb(color), rgb(glaze), .5 + .5*sin(a)))
    for i in range(len(path) if loop else len(path) - 1):
        a, b = i * sides, ((i + 1) % len(path)) * sides
        for j in range(sides):
            k = (j + 1) % sides
            faces.append((a + j, a + k, b + k, b + j))
    if not loop:
        faces += [tuple(reversed(range(sides))), tuple(range(len(vertices) - sides, len(vertices)))]
    part.append(vertices, faces, colors)


def dome(part, center, axes, bottom, top, radial_steps=20, bands=10):
    """Faceted color wash over a smooth ellipsoid, with single-vertex poles."""
    def p(x, y, z):
        return center + axes[0]*x + axes[1]*y + axes[2]*z

    vertices, faces, colors = [p(0, 0, -1)], [], [rgb(bottom)]
    for i in range(1, bands):
        latitude = -pi/2 + pi*i/bands
        height, radius = sin(latitude), cos(latitude)
        for j in range(radial_steps):
            a = tau * j / radial_steps
            vertices.append(p(radius*cos(a), radius*sin(a), height))
            colors.append(shade(rgb(bottom), rgb(top), smooth(-.92, .68, height)))
    vertices.append(p(0, 0, 1))
    colors.append(rgb(top))
    for j in range(radial_steps):
        k = (j + 1) % radial_steps
        faces.append((0, 1 + k, 1 + j))
        for i in range(bands - 2):
            a, b = 1 + i * radial_steps, 1 + (i + 1) * radial_steps
            faces.append((a + j, a + k, b + k, b + j))
        end = len(vertices) - 1 - radial_steps
        faces.append((end + j, end + k, len(vertices) - 1))
    part.append(vertices, faces, colors)


def spans(part, origin, sizes, bottom, top, radial_steps=16, bands=8):
    dome(part, Vector(origin), [Vector(a) for a in [
        (sizes[0], 0, 0), (0, sizes[1], 0), (0, 0, sizes[2])]],
        bottom, top, radial_steps, bands)


FRONT = ((0, .385), (.085, .095), (.205, -.26), (.41, -.427), (.61, -.38),
         (.77, -.282), (.9, -.115), (1, .115))
BACK = ((0, .547), (.19, .528), (.43, .472), (.63, .415), (.84, .343), (1, .161))


def canopy(side, u, v):
    x = mix(.622, 2.395, u)
    aft = mix(profile(FRONT, u), profile(BACK, u), v)
    dihedral = .015 + .34*u**1.7
    tension = (.135*sin(pi*v)**1.04 - .10*v) * sin(pi*u)**.70
    scallop = .010 * sin(8*pi*u) * smooth(.52, .92, v) * sin(pi*u)
    return point(side, x, aft, dihedral + tension + scallop)


def canopy_paint(u, v, inside):
    c = shade(rgb('116977' if inside else '168676'), rgb('61bf98' if inside else '63d3a0'),
              .18 + .71*sin(pi*v*.82)**1.3)
    # Light carried by the curved canopy, softly broken by the stretch ribs.
    c = shade(c, rgb('aee7b8'), .29 * smooth(.42, .88, u) * smooth(.30, .94, v))
    wash = .91 + .065*cos(26*u - 2.4*v) + .043*sin(39*v + 11*u)
    c = tuple(channel * wash for channel in c)
    vellum = .78*smooth(.65, .86, v)*smooth(.94, .77, v)*smooth(.82, .47, u)
    c = shade(c, rgb('cee5bd'), vellum)
    return shade(c, rgb(DEEP), .32*smooth(.91, 1, v))


def shifted(p, z):
    return p + Vector((0, 0, z))


def embroidery(part, side):
    def on(u, v, lift=.013):
        return shifted(canopy(side, u, v), lift)

    # A satin applique in the milk-drop shape, with the foil stitched with its edge.
    drop = []
    curves = (
        ((.518, .225), (.513, .324), (.430, .458), (.430, .574)),
        ((.430, .574), (.430, .768), (.609, .779), (.612, .573)),
        ((.612, .573), (.613, .452), (.552, .376), (.518, .225)),
    )
    for a, b, c, d in curves:
        drop.extend(bezier(Vector(a), Vector(b), Vector(c), Vector(d), t)
                    for t in samples(12)[:-1])
    center = Vector((.521, .562))
    vertices, faces, colors = [on(*center, .020)], [], [rgb('fff8e6')]
    n = len(drop)
    for scale, lift, color in ((.72, .020, MILK), (.92, .018, 'fff1c9'),
                               (1, .011, IVORY)):
        vertices.extend(on(*center.lerp(p, scale), lift) for p in drop)
        colors.extend([rgb(color)] * n)
    for j in range(n):
        k = (j + 1) % n
        faces.extend(((0, 1 + j, 1 + k), (1 + j, 1 + n + j, 1 + n + k, 1 + k),
                      (1 + n + j, 1 + 2*n + j, 1 + 2*n + k, 1 + n + k)))
    # Keep this open applique's exterior normal pointing up on both mirrored panels.
    if side > 0:
        faces = [face[::-1] for face in faces]
    part.append(vertices, faces, colors)
    pipe(part, [on(*p, .012) for p in drop], .006, HONEY, sides=5, loop=True, glaze=GOLD)

    def thread(points, start, thick, end, ink, gleam):
        # Preserve the span/chord sampling on the curved membrane.
        path = [on(*uv, .016) for uv in chain(points, 24)]
        radii = [bezier(start, thick, thick, end, t) for t in samples(24)]
        pipe(part, path, radii, ink, sides=6, glaze=gleam)

    # Flowing veins bracket the inlay and point into the outer primaries.
    thread(((.095, .43), (.177, .21), (.601, .09), (.828, .46)), .003, .013, .004, HONEY, GOLD)
    thread(((.18, .54), (.215, .39), (.276, .29), (.367, .30)), .003, .009, .002, GOLD, MILK)
    thread(((.606, .713), (.690, .601), (.846, .603), (.938, .335)), .003, .011, .003, HONEY, GOLD)
    thread(((.653, .808), (.749, .738), (.785, .71), (.837, .665)), .002, .009, .002, GOLD, MILK)
    # Paired inlaid lozenges at the ends of the scroll, visible from the chase camera.
    for u, v in ((.279, .56), (.325, .49), (.699, .412), (.744, .421)):
        contour = [(u - .013, v), (u, v - .036), (u + .013, v), (u, v + .035)]
        ring = [on(a, b, .018) for a, b in contour]
        ring += [on(a, b, .009) for a, b in contour]
        part.append(ring, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1),
                           (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], 'f7d48a')


FEATHERS = (
    (.052, .58, .845, .893, .138, '89d2a5', 'd5e8bd'),
    (.176, .71, 1.197, .897, .167, '48b99e', 'f0e7be'),
    (.343, .73, 1.564, .866, .176, '36af9d', 'd9e9c3'),
    (.513, .72, 1.896, .775, .173, '37b4a2', 'f8ebc5'),
    (.666, .69, 2.191, .633, .151, '45b9a6', 'e4edcc'),
    (.810, .73, 2.426, .429, .111, '72c8ae', 'f6ecca'),
)


def feather(part, trim, side, index, spec):
    at, row, x_end, aft_end, width, silk, tip = spec
    root = canopy(side, at, row)
    a = root
    b = root + point(side, .10, .091, -.057)
    c = point(side, x_end - .11, aft_end - .121, root.z - .085)
    d = point(side, x_end, aft_end, root.z - .09 + .043*index/5)

    def shape(t, v):
        p = bezier(a, b, c, d, t)
        tangent = ((b - a)*(1 - t)**2 + 2*(c - b)*t*(1 - t) + (d - c)*t*t).normalized()
        normal = Vector((-tangent.y, tangent.x, 0)).normalized() * side
        bulge = max(0, sin(pi*t))**.86 * (1.26 - .52*t)
        w = width*(.012 + .988*bulge)
        arch = .048 * bulge * sin(pi*v)
        return p + normal * ((v*2 - 1) * w) + Vector((0, 0, arch - .058 + .008*sin(tau*v + t*pi)))

    def color(t, v, lower):
        c = shade(rgb(TEAL), rgb(silk), smooth(0, .58, t))
        c = shade(c, rgb(tip), .96*smooth(.45, .92, t + .085*cos(pi*v)))
        c = shade(c, rgb(IVORY), .14*sin(pi*v)**3)
        c = shade(c, rgb(DEEP), .33 if lower else 0)
        return tuple(k*(.94 + .06*cos(pi*(1 - v))) for k in c)

    sheet(part, shape, color, 15, 6, .007)
    stem = [shifted(shape(t, .49), .008) for t in (mix(.40, .97, t) for t in samples(13))]
    pipe(trim, stem, [mix(.009, .0025, t) for t in samples(13)], HONEY, 5, glaze=GOLD)
    # A raised whipped cord only on the exposed part of the outer hem.
    edge = [shape(t, .965) for t in (mix(.49, .99, t) for t in samples(12))]
    pipe(trim, edge, [mix(.006, .0025, t) for t in samples(12)], TEAL, 5, glaze=IVORY)


def right_or_left(collection, material, side):
    fabric = Part('01 · 弧面青绢')
    sheet(fabric, lambda u, v: canopy(side, u, v), canopy_paint, 34, 16, .009)
    fabric.commit(collection, material)

    stems = Part('02 · 分羽羽脉与锁边')
    for i, spec in enumerate(FEATHERS):
        blade = Part('分羽 %02d' % (i + 1))
        feather(blade, stems, side, i, spec)
        blade.commit(collection, material)
    stems.commit(collection, material)

    border = Part('03 · 蜜金滚边与织线')
    get = lambda u, v, h=0: shifted(canopy(side, u, v), h)
    pipe(border, [get(u, .007) for u in samples(45)],
         [mix(.024, .009, u) for u in samples(45)], HONEY, 8, glaze=GOLD)
    pipe(border, [get(u, .054, .006) for u in samples(34)], .007, DEEP, 6, glaze=JADE)
    pipe(border, [get(u, .981, -.004) for u in samples(38)],
         [mix(.014, .005, u) for u in samples(38)], TEAL, 7, glaze='c7ba76')
    for i in range(33):
        u = .093 + i*.024
        path = [get(u, .029, .017), get(u + .007, .036, .017)]
        pipe(border, path, .0027, MILK, 5)
    border.commit(collection, material)

    motif = Part('04 · 奶滴嵌纹与绣线')
    embroidery(motif, side)
    motif.commit(collection, material)

    frame = Part('05 · 竹骨、箍和拉线')
    root = point(side, .231, .556, -.095)
    joint = point(side, .648, .398, -.011)
    frame_curve = chain([root, point(side, .383, .346, -.055),
                         point(side, .531, .439, -.039), joint], 20)
    pipe(frame, frame_curve, [mix(.033, .024, t) for t in samples(20)], BARK, 9, glaze=GOLD)
    cap = [get(t, .039, -.026) for t in samples(28)]
    pipe(frame, cap, [mix(.027, .009, t) for t in samples(28)], BARK, 8, glaze=HONEY)
    for bind in (0, .15, .35, .58):
        t = min(bind + .008, .98)
        loc = get(t, .039, -.026)
        radii = [mix(.031, .019, t)] * 2
        pipe(frame, [loc, get(t + .016, .039, -.026)], radii, HONEY, 9, glaze=MILK)
    for sign in (-1, 1):
        loc = joint + Vector((.046 * sign * side, .005, .005))
        pipe(frame, [shifted(loc, -.018), shifted(loc, .033)], .027, HONEY, 8, glaze=GOLD)
    for u, v in ((.23, .88), (.45, .9), (.69, .88), (.88, .94)):
        end = get(u, v, -.012)
        wire = chain([root, root.lerp(end, .38) + Vector((0, 0, -.044)),
                      root.lerp(end, .75) + Vector((0, 0, -.043)), end], 12)
        pipe(frame, wire, .007, BARK, 6, glaze=HONEY)
        pipe(frame, wire[-3:], .009, HONEY, 6, glaze=GOLD)
    frame.commit(collection, material)


def saddle(collection, material):
    rig = Part('01 · 背鞍与乳滴扣')
    origin = (0, -.575, -.115)
    spans(rig, origin, (.251, .126, .097), BARK, '997052', 22, 10)
    spans(rig, (0, -.630, -.081), (.177, .093, .071), DEEP, TEAL, 20, 8)
    rim = [Vector((.208*cos(tau*t), -.564 + .096*sin(tau*t), -.074))
           for t in samples(25)[:-1]]
    pipe(rig, rim, .011, HONEY, 7, loop=True, glaze=GOLD)
    for side in (-1, 1):
        # Two short straps on the back of the neck and an eye bolt at the lever.
        belt = chain([point(side, .145, .573, -.106), point(side, .280, .531, -.154),
                      point(side, .265, .508, -.269), point(side, .217, .465, -.349)], 12)
        pipe(rig, belt, [mix(.028, .018, t) for t in samples(12)], BARK, 8, glaze='c28f62')
        pipe(rig, belt[2:5], .032, HONEY, 8, glaze=GOLD)
        spans(rig, point(side, .221, .619, -.119), (.043, .042, .043), BARK, GOLD, 14, 7)
    rig.commit(collection, material)

    ribbon = Part('02 · 杏红收束带')
    for side in (-1, 1):
        def wrap(u, v):
            start = point(side, .213, .626, -.107)
            controls = (start, point(side, .449, .665, -.16), point(side, .381, .830, -.265),
                        point(side, .613, .883, -.294))
            p = bezier(*controls, u)
            across = (v*2 - 1) * mix(.048, .027, u)
            p.x += across*side*.75
            p.y += across*(.70 - .28*sin(pi*u)) + (.021 * (1 - abs(v*2-1)) * u**18)
            p.z += across*sin(u*2.8 + .27) + (.022 * sin(3*pi*u)*sin(pi*v))
            return p

        def ink(u, v, inside):
            border = smooth(.07, 0, v) + smooth(.93, 1, v)
            return shade(shade(rgb(CORAL), rgb(APRICOT), .76*sin(pi*u/2)), rgb(GOLD), border*.72)

        sheet(ribbon, wrap, ink, 17, 8, .007)
        path = [wrap(t, .11) for t in samples(17)]
        pipe(ribbon, path, .004, HONEY, 6, glaze=GOLD)
    ribbon.commit(collection, material)

    bead = Part('03 · 青瓷风响')
    center = Vector((0, -.731, -.195))
    pipe(bead, [point(1, 0, .658, -.146), point(1, 0, .687, -.191), center],
         .017, HONEY, 8, glaze=GOLD)
    spans(bead, center, (.101, .064, .092), '144c78', GLAZE, 24, 12)
    rim = [center + Vector((.070*cos(tau*t), -.050, .068*sin(tau*t)))
           for t in samples(24)[:-1]]
    pipe(bead, rim, .007, HONEY, 7, loop=True, glaze=GOLD)
    # Porcelain slip drop treated as part of the silhouette on the outward face.
    drop = [(-.007, .052), (-.014, .028), (-.039, -.004), (-.041, -.024), (-.024, -.042),
            (0, -.046), (.024, -.037), (.036, -.018), (.03, .002), (.012, .027)]
    curve = [center + Vector((x, -.057, z)) for x, z in drop]
    bead.append(curve + [center + Vector((0, -.067, -.012))],
                [(10, j, (j + 1) % 10) for j in range(10)], MILK)
    bead.commit(collection, material)


def cloth_material():
    mat = bpy.data.materials.new('风叶滑翔翼 · 线性顶点色')
    mat.use_nodes = True
    mat.use_backface_culling = False
    nodes = mat.node_tree.nodes
    pigment = nodes.new('ShaderNodeVertexColor')
    pigment.layer_name = PAINT
    pigment.location = (-260, 90)
    bsdf = nodes.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value = .69
    mat.node_tree.links.new(pigment.outputs['Color'], bsdf.inputs['Base Color'])
    return mat


def collection(name, parent):
    result = bpy.data.collections.new(name)
    parent.children.link(result)
    return result


def form():
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    root = collection('风叶滑翔翼｜编辑组件', scene.collection)
    material = cloth_material()
    for side, name in ((-1, '左翼'), (1, '右翼')):
        right_or_left(collection(name, root), material, side)
    saddle(collection('背鞍与饰件', root), material)
    return root


def export(root, path):
    export_parts = collection('GLB 导出暂存', bpy.context.scene.collection)
    bpy.ops.object.select_all(action='DESELECT')
    duplicates = []
    for obj in root.all_objects:
        if obj.type == 'MESH':
            duplicate = obj.copy()
            duplicate.data = obj.data.copy()
            export_parts.objects.link(duplicate)
            duplicate.select_set(True)
            duplicates.append(duplicate)
    bpy.context.view_layer.objects.active = duplicates[0]
    bpy.ops.object.join()
    wing = bpy.context.object
    wing.name = 'Wing'
    wing.data.name = 'Wing'
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.export_scene.gltf(filepath=str(path), use_selection=True, export_format='GLB',
        export_apply=True, export_yup=True, export_normals=True, export_texcoords=False,
        export_all_vertex_colors=True, export_vertex_color='ACTIVE', export_animations=False)
    mesh = wing.data
    bpy.data.objects.remove(wing, do_unlink=True)
    bpy.data.meshes.remove(mesh)
    bpy.data.collections.remove(export_parts)


def validate(glb):
    data = glb.read_bytes()
    size = struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:20 + size])
    payload = memoryview(data)[28 + size:]
    assert doc['nodes'] == [{'mesh': 0, 'name': 'Wing'}]
    assert doc['scenes'][0]['nodes'] == [0]
    assert not any(doc.get(key) for key in ('animations', 'skins', 'images', 'textures'))
    (mesh,) = doc['meshes']
    (primitive,) = mesh['primitives']
    assert primitive.get('mode', 4) == 4
    material = doc['materials'][primitive['material']]
    assert material['doubleSided'] and material.get('alphaMode', 'OPAQUE') == 'OPAQUE'

    def read(index):
        accessor = doc['accessors'][index]
        view = doc['bufferViews'][accessor['bufferView']]
        offset = view.get('byteOffset', 0) + accessor.get('byteOffset', 0)
        count = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[accessor['type']]
        component = {5123: 'H', 5125: 'I', 5126: 'f'}[accessor['componentType']]
        layout = struct.Struct('<' + component*count)
        stride = view.get('byteStride', layout.size)
        return [layout.unpack_from(payload, offset + i*stride) for i in range(accessor['count'])]

    attrs = primitive['attributes']
    assert set(attrs) == {'POSITION', 'NORMAL', 'COLOR_0'}
    assert doc['accessors'][attrs['COLOR_0']]['componentType'] == 5126
    positions = list(map(Vector, read(attrs['POSITION'])))
    normals = read(attrs['NORMAL'])
    colors = read(attrs['COLOR_0'])
    indices = [i for i, in read(primitive['indices'])]
    assert len(positions) == len(normals) == len(colors)
    assert all(.998 < Vector(n).length < 1.002 for n in normals)
    assert all(all(0 <= v <= 1 for v in c) and (len(c) == 3 or c[3] == 1) for c in colors)
    min_area = min((positions[b] - positions[a]).cross(positions[c] - positions[a]).length/2
                   for a, b, c in zip(indices[::3], indices[1::3], indices[2::3]))
    assert min_area > 1e-10, min_area
    mins = [min(p[i] for p in positions) for i in range(3)]
    maxs = [max(p[i] for p in positions) for i in range(3)]
    assert 4.5 < maxs[0] - mins[0] < 4.95
    assert -.465 < mins[2] < -.39 and .85 < maxs[2] < .925
    assert min(p.z for p in positions if abs(p.x) < .57) > .34
    assert 15000 < len(indices)//3 < 32000 and len(data) < 1700000
    print(json.dumps(dict(file=glb.name, bytes=len(data), vertices=len(positions),
        triangles=len(indices)//3, minimum_area=min_area, minimum=mins, maximum=maxs)))


def camera_pose(camera, eye, target, scale):
    camera.location = eye
    camera.rotation_euler = (Vector(target) - camera.location).to_track_quat('-Z', 'Y').to_euler()
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = scale


def studio():
    scene = bpy.context.scene
    fixtures = collection('检视｜相机与光源', scene.collection)
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 10
    scene.cycles.max_bounces = 3
    scene.cycles.use_denoising = True
    scene.cycles.denoising_use_gpu = False
    scene.cycles.denoiser = 'OPENIMAGEDENOISE'
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = 3
    scene.view_settings.view_transform = 'AgX'
    world = bpy.data.worlds.new('晴日青灰环境')
    world.use_nodes = True
    world.node_tree.nodes.get('Background').inputs[0].default_value = (.12, .205, .25, 1)
    world.node_tree.nodes.get('Background').inputs[1].default_value = 1.06
    scene.world = world

    def lamp(name, location, target, energy, color, size, kind='AREA'):
        data = bpy.data.lights.new(name, kind)
        data.energy, data.color = energy, color
        if kind == 'AREA':
            data.size = size
        else:
            data.angle = size
        ob = bpy.data.objects.new(name, data)
        fixtures.objects.link(ob)
        ob.location = location
        ob.rotation_euler = (Vector(target) - ob.location).to_track_quat('-Z', 'Y').to_euler()

    lamp('暖阳', (1.26, -3.05, 6.9), (0, 0, 0), 2.0, (1.0, .89, .73), .23, kind='SUN')
    lamp('青空回光', (-2.3, 3.1, 5.1), (0, 0, 0), 470, (.64, .85, 1), 5.0)
    lamp('下方反光', (2.1, -2.6, -4.4), (0, 0, 0), 170, (.73, .90, 1), 5.0)
    camera = bpy.data.objects.new('后上方检视', bpy.data.cameras.new('后上方检视'))
    fixtures.objects.link(camera)
    scene.camera = camera
    camera_pose(camera, (0, -7.2, 4.3), (0, -.2, 0), 5.48)
    scene.render.resolution_x, scene.render.resolution_y = (1060, 550)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == 'VIEW_3D':
                area.spaces.active.shading.type = 'SOLID'
                area.spaces.active.shading.color_type = 'VERTEX'
                region = area.spaces.active.region_3d
                region.view_rotation = camera.rotation_euler.to_quaternion()
                region.view_distance = 5.9
                region.view_location = (0, -.2, 0)
                region.view_perspective = 'ORTHO'
    return camera


def render_export(glb, directory, root, camera):
    # Re-import the bytes the game will load. Keep the source components out of the preview.
    directory.mkdir(exist_ok=True, parents=True)
    root.hide_render = True
    bpy.ops.import_scene.gltf(filepath=str(glb))
    scene = bpy.context.scene
    for name, eye, target, scale, dimensions in (
        ('chase', (0, -7.2, 4.3), (0, -.20, 0), 5.42, (960, 500)),
        ('bank', (4.3, -5.8, 6.8), (0, -.15, 0), 5.12, (720, 460)),
        ('underside', (-2.0, 3.9, -4.8), (0, -.15, 0), 5.42, (640, 380)),
    ):
        camera_pose(camera, eye, target, scale)
        scene.render.resolution_x, scene.render.resolution_y = dimensions
        scene.render.filepath = str(directory / (name + '.png'))
        bpy.ops.render.render(write_still=True)


def main():
    cli = ArgumentParser(description=__doc__)
    cli.add_argument('--glb', type=Path, default=ROOT / 'game/assets/valley-breezewing.glb')
    cli.add_argument('--blend', type=Path, default=HERE / 'BreezeWing.blend')
    cli.add_argument('--preview', type=Path)
    cli.add_argument('--export-edit', action='store_true', help='export from the working .blend passed to Blender')
    args = cli.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
    if args.export_edit:
        root = bpy.data.collections['风叶滑翔翼｜编辑组件']
    else:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.context.preferences.filepaths.save_version = 0
        root = form()
    export(root, args.glb.resolve())
    validate(args.glb)
    if not args.export_edit:
        camera = studio()
        bpy.ops.wm.save_as_mainfile(filepath=str(args.blend.resolve()), compress=True)
    else:
        camera = bpy.context.scene.camera
    if args.preview:
        render_export(args.glb, args.preview.resolve(), root, camera)


if __name__ == '__main__':
    main()
