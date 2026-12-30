"""Rebuild the two RGB masks with python valley/art/groundpaint/paint.py.

Draw in world metres for the court, in centimetres for the ground brush.
Channels are independent, so keep the files lossless and opaque.
"""
from argparse import ArgumentParser
from math import cos, sin, tau
from pathlib import Path
from random import Random

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import zoom
from scipy.spatial import cKDTree


SIZE = 1024
ASSETS = Path(__file__).resolve().parents[3] / 'game' / 'assets'


def wash(seed, w, h):
    """Periodic underpainting. Use different aspect ratios for dry brush."""
    a = np.random.default_rng(seed).uniform(-1, 1, (h, w)).astype('f')
    return zoom(a, (SIZE / h, SIZE / w), grid_mode=True, mode='grid-wrap')


def channel(values):
    return Image.fromarray(np.clip(values.round(), 0, 255).astype('uint8'))


class Paper:
    """Supersample the pen marks, stamping across the edges of the tile."""
    def __init__(self, base=128):
        self.sheet = Image.new('L', (SIZE * 2, SIZE * 2), base)
        self.draw = ImageDraw.Draw(self.sheet)

    def stamp(self, x, y, angle, outline, tone):
        a, b = cos(angle), sin(angle)
        pts = [(x + u*a - v*b, y + v*a + u*b) for u, v in outline]
        # Translate the bounding box into every intersected copy of the sheet.
        xs, ys = zip(*pts)
        for i in range(int(min(xs) // SIZE), int(max(xs) // SIZE) + 1):
            for j in range(int(min(ys) // SIZE), int(max(ys) // SIZE) + 1):
                self.draw.polygon([(round((p-i*SIZE)*2), round((q-j*SIZE)*2))
                                   for p, q in pts], fill=tone)

    def dry(self):
        return np.asarray(self.sheet.resize((SIZE, SIZE), Image.Resampling.LANCZOS), dtype='f')


def trail():
    blades, sand, blossom = Paper(), Paper(), Paper(48)
    r = Random(52139)
    u = r.uniform
    for _ in range(1350):
        x, y, angle = u(0, SIZE), u(0, SIZE), u(-1.5, .7)
        length = u(6, 25)
        for i in range(r.randint(2, 5)):
            l = length*u(.58, 1.17)
            w = l*u(.08, .23)
            a = angle + (i-1)*u(.28, .82)
            leaf = [(0, 0), (.35*l, -w), (.68*l, -.84*w), (l, .63*w),
                    (.72*l, .49*w), (.42*l, w)]
            blades.stamp(x+1, y-.67, a, leaf, 66)
            blades.stamp(x, y, a, leaf, r.randint(78, 212))
            if i % 2:
                blades.stamp(x, y, a, [(0, 0), (.42*l, w), (l, .63*w)], r.randint(160, 234))

    # Scuffed streaks in fine sand, then clusters of flat, chipped stones.
    for _ in range(3900):
        x, y, angle = u(0, SIZE), u(0, SIZE), u(-.64, .35)
        l, w = u(3, 24), u(.6, 2.4)
        sand.stamp(x, y, angle, [(0, 0), (l*.38, -w), (l, 0), (l*.66, w*.62)], r.randint(89, 165))
    for _ in range(460):
        x, y, angle = u(0, SIZE), u(0, SIZE), u(0, tau)
        radius = 2 + 15*r.random()**4
        for i in range(r.randint(2, 5)):
            l = radius/(1 + i*.97)
            w = l*u(.41, .82)
            n = r.randint(5, 9)
            shell = [(l*cos(a)*u(.77, 1.21), w*sin(a)*u(.8, 1.2)) for a in np.arange(n)*tau/n]
            sand.stamp(x+l*.14, y-l*.13, angle, shell, 57)
            sand.stamp(x, y, angle, shell, r.randint(100, 179))
            sand.stamp(x-.18*l, y+.14*l, angle, [(p*.83, q*.83) for p, q in shell], r.randint(150, 212))
            sand.stamp(x-.23*l, y+.24*l, angle, [(p*.74, q*.63) for p, q in shell], r.randint(140, 193))
            x += l*cos(angle)*1.9
            y += l*sin(angle)*1.9

    # Scattered, folded petals. A handful of flowers still have all five lobes.
    for _ in range(115):
        x, y, angle = u(0, SIZE), u(0, SIZE), u(0, tau)
        whole = r.random() < .16
        for i in range(5 if whole else r.randint(2, 7)):
            l = u(5, 8) if whole else u(5.5, 13)
            w = l*u(.23, .45)
            a = angle + i*tau/5
            petal = [(0, 0), (.46*l, -w), (.87*l, -.92*w), (l, -.39*w),
                     (.87*l, 0), (l, .51*w), (.67*l, w), (.34*l, .71*w)]
            blossom.stamp(x+1.4, y-1.2, a, petal, 2)
            blossom.stamp(x, y, a, petal, r.randint(146, 230))
            blossom.stamp(x, y, a, [(0, 0), (.87*l, 0), *petal[5:]], 252)
            if not whole:
                x += u(-18, 24)
                y += u(-16, 16)
    turf = blades.dry() + 29*wash(4, 23, 41) + 20*wash(8, 57, 91)
    earth = sand.dry() + 22*wash(43, 14, 28) + 14*wash(6, 37, 87) + 10*wash(7, 189, 310)
    return Image.merge('RGB', (channel(turf), channel(earth), channel(blossom.dry())))


def slate():
    """Round off broken shale along the narrow, shadowed cracks."""
    rng = np.random.default_rng(191)
    seeds = rng.random((236, 2))*SIZE
    y, x = np.indices((SIZE, SIZE), dtype='f')
    x += 6*wash(11, 31, 36) + 1.3*wash(12, 112, 129)
    y += 4*wash(13, 25, 43) + 1.4*wash(14, 117, 112)
    dist, index = cKDTree(seeds, boxsize=SIZE).query(np.stack((x, y), axis=-1), k=2)
    gap = dist[:, :, 1] - dist[:, :, 0]
    bevel = np.clip((gap - 1)/7, 0, 1)
    shade = np.roll(bevel, -2, axis=0) - np.roll(bevel, 3, axis=1)
    face = rng.uniform(116, 164, len(seeds))[index[:, :, 0]]
    return channel(face - 80*(1-bevel) + 31*shade + 14*wash(9, 22, 36) + 6*wash(45, 55, 76))


def stone():
    # The G/B channels cover one 32 m square around the six pillars.
    # Radial joints on adjoining courses are staggered, like a masonry arch.
    y, x = (np.indices((SIZE, SIZE), dtype='f') + .5)/32 - 16
    angle = np.arctan2(y, x)
    radius = np.hypot(x, y)
    chipped = wash(3, 148, 153)*.022 + wash(32, 61, 76)*.025
    rng = np.random.default_rng(198)
    face = np.full_like(radius, 133)
    gap = np.abs(radius - 2.28)
    inner = 2.28
    for i, (outer, blocks) in enumerate([(3.78, 12), (5.47, 16), (7.27, 20), (8.9, 26),
                                         (10.51, 30), (11.7, 24), (13.58, 36), (15.15, 42)]):
        a = (angle/tau*blocks + .193*i) % blocks
        seam = np.abs(a - np.round(a))*tau*radius/blocks
        ring = (radius >= inner) & (radius < outer)
        gap[ring] = np.minimum(np.minimum(radius-inner, outer-radius), seam)[ring]
        face[ring] = rng.uniform(114, 149, blocks)[a[ring].astype(int) % blocks]
        inner = outer
    bevel = np.clip((gap + chipped - .012)/.059, 0, 1)
    face -= 79*(1-bevel)
    face += 28*(np.roll(bevel, -2, axis=0) - np.roll(bevel, 2, axis=1))
    face += 12*wash(1, 30, 37) + 7*wash(2, 96, 105)

    def line(distance, width):
        return np.clip((width - np.abs(distance))*32 + .5, 0, 1)

    # Two strands alternate over/under. The brass sits below the rim of its groove.
    strand = .274*np.sin(24*angle)
    crossing = np.sign(np.cos(24*angle))
    r = radius - 11.1
    braid = np.maximum(line(r-strand*crossing, .075),
                       line(r+strand*crossing, .075)*(1-line(r-strand*crossing, .144)))
    gold = np.maximum(braid, line(np.abs(r)-.47, .038))
    face -= 33*line(r, .5)
    # Five petals form the family flower. Keep the central inlay more muted.
    a = (angle - tau/4 + tau/10) % (tau/5) - tau/10
    u, v = radius*np.cos(a), radius*np.sin(a)
    bud = np.hypot((u-1.23)*.64, v)
    flower = np.maximum(line(bud-.535, .043), line(radius-.30, .061))
    flower = np.maximum(flower, line(v, .033)*line(u-1.2, .32))
    gold = np.maximum(gold, .68*flower)
    # Diamond-shaped studs on the axes of the pillars.
    offset = np.abs((angle + tau/12) % (tau/6) - tau/12)
    diamond = np.abs(radius-9.7) + offset*7.7
    gold = np.maximum(gold, .85*np.maximum(line(diamond-.49, .068), line(diamond, .17)))
    face -= 27*gold
    return Image.merge('RGB', (slate(), channel(face), channel(255*gold)))


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=ASSETS)
    out = parser.parse_args().out
    out.mkdir(parents=True, exist_ok=True)
    for name, make in [('trail', trail), ('stone', stone)]:
        path = out / f'valley-brush-{name}.webp'
        tile = make()
        tile.save(path, lossless=True, method=5)
        with Image.open(path) as check:
            assert check.size == (SIZE, SIZE) and np.array_equal(tile, check)
        print(name, path.stat().st_size)
