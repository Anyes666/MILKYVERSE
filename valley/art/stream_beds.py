"""Sculpt the festival headwaters and add water surface geometry anchors to the level data."""

from math import ceil, floor, hypot


def height_at(grid, x, z):
    nx, nz, step = grid['nx'], grid['nz'], grid['step']
    u, v = (x - grid['x']) / step, (z - grid['z']) / step
    i = max(0, min(nx - 2, floor(u)))
    j = max(0, min(nz - 2, floor(v)))
    u, v = max(0, min(1, u - i)), max(0, min(1, v - j))
    k = i + j * nx
    heights = grid['heights']
    if u + v < 1:
        return (heights[k] * (1 - u - v) + heights[k + 1] * u + heights[k + nx] * v) / 100
    return (heights[k + nx + 1] * (u + v - 1) + heights[k + 1] * (1 - v) + heights[k + nx] * (1 - u)) / 100


def fade(value):
    t = max(0, min(1, value))
    return t * t * (3 - 2 * t)


def carve(data):
    falls = data.get('falls', [])
    if not falls:
        return data
    grid = data['grid']
    nx, nz, step = grid['nx'], grid['nz'], grid['step']
    x0, z0 = grid['x'], grid['z']
    heights = grid['heights']

    records = data['props'] + data['items'] + data.get('village', []) + data.get('course', [])
    grounded = [
        (p, height_at(grid, p['x'], p['z'])) for p in records
        if 'y' in p and p.get('k') != 'CragPillar' and p.get('kind') != 'bridge' and
        p.get('id') != 'wind' and not p.get('k', '').startswith(('Spire', 'Bridge')) and
        p['y'] - height_at(grid, p['x'], p['z']) < 2
    ]
    first_bowl = next((p for p in data['items'] if p['id'] == 'spout0'), None)
    bridge = data['bridge']

    def cells(west, east, south, north):
        for j in range(max(0, floor((south - z0) / step)), min(nz, ceil((north - z0) / step) + 1)):
            for i in range(max(0, floor((west - x0) / step)), min(nx, ceil((east - x0) / step) + 1)):
                yield i + j * nx, x0 + step * i, z0 + step * j

    def lower(index, x, z, target, strength):
        if first_bowl and hypot(x - first_bowl['x'], z - first_bowl['z']) <= 1.06:
            return
        if abs(x - bridge['x']) <= 8 and abs(z - bridge['z']) <= 2.8:
            return
        existing = heights[index]
        if existing > target * 100:
            heights[index] = round(existing + (target * 100 - existing) * strength)

    def pond(pool):
        px, pz, y, rx, rz = (pool[k] for k in ('x', 'z', 'y', 'rx', 'rz'))
        for index, x, z in cells(px - rx * 1.4, px + rx * 1.4, pz - rz * 1.4, pz + rz * 1.4):
            radius = hypot((x - px) / rx, (z - pz) / rz)
            margin = 1 - fade((radius - .95) / .45)
            depth = .23 + .28 * (1 - fade(radius))
            lower(index, x, z, y - depth, margin)

    def channel(start, end):
        ax, az, ay, aw = (start[k] for k in ('x', 'z', 'y', 'halfWidth'))
        bx, bz, by, bw = (end[k] for k in ('x', 'z', 'y', 'halfWidth'))
        dx, dz = bx - ax, bz - az
        length_squared = dx * dx + dz * dz
        core = max(aw, bw) + step * .62
        reach = core + 3.5
        for index, x, z in cells(min(ax, bx) - reach, max(ax, bx) + reach, min(az, bz) - reach, max(az, bz) + reach):
            t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / length_squared))
            distance = hypot(x - ax - t * dx, z - az - t * dz)
            y = ay + (by - ay) * t
            width = aw + (bw - aw) * t + step * .62
            cut = max(0, heights[index] / 100 - y)
            bank = max(1.8, min(3.5, cut * 1.15 + 1.5))
            lower(index, x, z, y - .235, 1 - fade((distance - width) / bank))

    def node(x, z, y, half_width):
        return dict(x=x, z=z, y=y, halfWidth=half_width)

    for fall in falls:
        x, z, width = (fall[k] for k in ('x', 'z', 'width'))
        impact_z = z - 2.4
        y = max(fall['base'] + .12, height_at(grid, x, impact_z) + .26)
        outlet = []
        if x < -100 and first_bowl:
            y = max(y, first_bowl['y'] + .18)
            outlet = [
                node(x, impact_z, y, 1.05), node(x + 2.6, z - 3.4, y - .035, .82),
                node(first_bowl['x'] - 6, first_bowl['z'] + .8, first_bowl['y'] + .11, .68),
                node(first_bowl['x'] - 2, first_bowl['z'] - .05, first_bowl['y'] + .075, .54),
                node(first_bowl['x'], first_bowl['z'], first_bowl['y'] + .042, .37)
            ]
        elif z < 100:
            y = max(y, .72)
            outlet = [
                node(x, impact_z, y, 1.42), node(x + 3.1, z - 2.6, .668, 1.17),
                node(-22, 12.5, .625, 1.02), node(-18.4, 13, .583, 1.15),
                node(-12.23, 13, .555, 1.8)
            ]
        else:
            outlet = [
                node(x, impact_z, y, 1.45), node(x + 1.6, z - 4.6, y - .33, 1.20),
                node(-13.8, 257.5, 3.82, 1.06), node(-10.6, 252.5, 2.58, 1.06),
                node(-7.6, 247.6, 1.55, 1.12), node(-4.24, 243, 1.118, 1.57)
            ]
        pool = dict(x=x, z=impact_z, y=round(y, 3), rx=round(width * .65, 3), rz=round(width * .45, 3))
        fall.update(pool=pool, outlet=outlet)
        pond(pool)
        # Cut the downstream segments first. The first segment then keeps the shallow basin lip.
        for start, end in reversed(list(zip(outlet, outlet[1:]))):
            channel(start, end)

    for prop, before in grounded:
        after = height_at(grid, prop['x'], prop['z'])
        if abs(after - before) > .001:
            prop['y'] = round(prop['y'] + after - before, 3)
    return data
