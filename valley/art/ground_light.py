"""Bake sun visibility (R), meadow pigment (G), and contact light (B).
Rule-space x,z are east,north. A metre above ground casts .66 east, .34 north.
"""
import json
from math import cos, sin, tau
from pathlib import Path
from random import Random

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parents[2] / 'game' / 'assets'
world = json.loads((OUT / 'valley.json').read_text('utf-8'))
g = world['grid']
size = 2048
supersample = 2
res = size * supersample
sx = res / ((g['nx'] - 1) * g['step'])
sz = res / ((g['nz'] - 1) * g['step'])
sun = Image.new('L', (res, res), 255)
roots = Image.new('L', (res, res), 255)
direct, ambient = ImageDraw.Draw(sun), ImageDraw.Draw(roots)
r = Random(527)


def draw(p):
    x, z, kind = p['x'], p['z'], p['k']
    scale = p['s']
    a, b = cos(p['a']), sin(p['a'])
    w, h, d = scale if isinstance(scale, list) else [scale] * 3

    def pos(u=0, v=0, y=0):
        return ((x - g['x'] + w*u*a + d*v*b + .66*y*h)*sx,
                (z - g['z'] + d*v*a - w*u*b + .34*y*h)*sz)

    def spot(layer, level, rx, rz, u=0, v=0, y=0):
        # The rotated shape is independent of map aspect ratio and azimuth.
        layer.polygon([pos(u+rx*cos(t*tau/16), v+rz*sin(t*tau/16), y) for t in range(16)], fill=level)

    def post(u, v, radius, height):
        direct.line([pos(u, v), pos(u, v, height)], fill=46, width=max(1, round(radius*w*sx*2)))
        spot(ambient, 15, radius+.21, radius+.21, u, v)

    def roof(rx, rz, y, height):
        # West and south walls plus the overhang. Retain open space below tables.
        corners = [(rx, rz), (rx, -rz), (-rx, -rz), (-rx, rz)]
        for i, u in enumerate(corners):
            v = corners[i-1]
            direct.polygon([pos(*u, y), pos(*v, y), pos(*v, height), pos(*u, height)], fill=42)
        direct.polygon([pos(*u, height) for u in corners], fill=45)
        if y == 0:
            ambient.polygon([pos(u*1.13, v*1.13) for u, v in corners], fill=10)

    if kind.startswith('Tree'):
        post(0, 0, .22, 5)
        pine = kind in ('Tree2', 'Tree4')
        # Vary crown density and leave pockets through which grass can catch light.
        for i in range(39):
            angle = r.random()*tau
            radius = r.random()*(1.56 if pine else 2.46)
            limb = r.uniform(.38, .92)
            spot(direct, r.randint(42, 100), limb, limb*.92,
                 radius*cos(angle), radius*sin(angle), r.uniform(3.2, 7.2))
        spot(ambient, 12, .65, .62)
    elif kind.startswith('Rock') or kind == 'CragPillar':
        spot(ambient, 16, 1.09, .92)
        for level in range(6):
            spot(direct, 65, .97, .84, y=level*.16)
    elif kind.startswith(('Shrub', 'Flowers', 'Meadow')):
        if p['q'] == 0:
            spot(ambient, 95, .49, .4)
            spot(direct, 160, .52, .38, y=.36)
    elif kind in ('BellFrame', 'MemoryArch', 'FloralGate', 'RiftArch', 'DryingRack'):
        span, rad, top = {'BellFrame':(2.47,.62,6.9), 'MemoryArch':(2.47,.53,3.85),
                          'FloralGate':(2.47,.22,3.8), 'RiftArch':(2.05,.66,3.4),
                          'DryingRack':(1.6,.1,1.9)}[kind]
        for side in (-span, span):
            post(side, 0, rad, top)
        direct.line([pos(-span,0,top), pos(span,0,top)], fill=64, width=max(2,round(rad*w*sx*2)))
    elif kind == 'SupperHouse':
        spot(ambient, 6, 2.68, 2.68)
        spot(direct, 45, 2.49, 2.49)
        spot(direct, 32, 3.1, 3.1, y=2.91)
    elif kind == 'MillHouse':
        roof(2.54, 1.96, 0, 4.2)
        spot(ambient, 25, .94, .5, 1.45, -2.05)
    elif kind == 'Tent':
        roof(1.83, 1.88, 0, .53)
        roof(.69, 1.92, .3, 2.48)
    elif kind in ('SupperTable', 'SoupStall'):
        roof(1.42, .72, .63, .91 if kind == 'SupperTable' else 2.39)
        spot(ambient, 80, 1.58, .87)
        for i in (-1.07, 1.07):
            for j in (-.48, .48):
                post(i, j, .1, .86)
    elif kind == 'Bounce':
        post(0, 0, .76, .85)
        spot(direct, 50, 1.55, 1.55, y=1.14)
    elif kind == 'BridgeFrame':
        for i in (-7.15, 7.15):
            for j in (-1.42, 1.42):
                post(i, j, .14, 1.47)
    elif kind in posts:
        post(0, 0, *posts[kind])


posts = {'Fire':(.94,.76), 'Crate':(.58,.79), 'Lantern':(.2,2.2), 'Pennant':(.15,2.85),
         'SnowLight':(.64,4.5), 'WindMast':(1.07,7.4), 'CourtPillar':(.63,2.8), 'PostBox':(.4,1.88),
         'Stove':(.73,1.13), 'EchoBowl':(.65,.98), 'MusicStand':(.33,1.42),
         'RopePost':(.17,1.6), 'FordStone':(.75,.2), 'Angler':(.34,1.1), 'Nest':(.63,.39),
         'chest':(.58,.82), 'chime':(.31,2.4), 'stone':(.55,1.86)}
for placement in world['props'] + world['village']:
    draw(placement)
for item in world['items']:
    if item['kind'] in posts:
        draw(dict(item, k=item['kind'], s=1, a=0))


def soften(layer, radius):
    return layer.filter(ImageFilter.GaussianBlur(radius*sx)).resize((size,size), Image.Resampling.LANCZOS)


rng = np.random.default_rng(283)
pigment = np.zeros((size,size), dtype=np.float32)
for n, weight in ((25,.35), (83,.36), (227,.21), (535,.08)):
    tex = rng.integers(0,256,(n,n),dtype=np.uint8)
    pigment += np.asarray(Image.fromarray(tex).resize((size,size),Image.Resampling.BICUBIC))*weight
color = Image.fromarray(np.clip((pigment-127)*1.32+127, 0, 255).astype('uint8'))
Image.merge('RGB', (soften(sun,.14), color, soften(roots,.22))).save(
    OUT/'valley-ground.jpg', quality=91, subsampling=0, optimize=True)
