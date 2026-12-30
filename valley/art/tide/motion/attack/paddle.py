"""Brook's short oar. Reuse the lacquer primitive and its existing Keepsake joint."""
import numpy as np


def add_paddle(r):
    joint = r.skin['joints'].index(r.names['Keepsake'])
    origin = r.bind[r.names['Keepsake'], :3, 3]
    primitives = r.g['meshes'][0]['primitives']
    for prim in primitives:
        at = prim['attributes']
        mask = (r.read(at['JOINTS_0'])[:, 0] == joint)
        if not mask.any():
            continue
        # The original paper boat now rides just above the hilt.
        pos = r.read(at['POSITION'])
        pos[mask] = origin+(pos[mask]-origin)*.62+[0., .132, 0.]
        at['POSITION'] = r.append(pos, 'VEC3', bounds=True)
    prim = next(item for item in primitives if item['material'] == 1)
    at = prim['attributes']
    attrs = {name: r.read(a) for name, a in at.items()}
    triangles = r.read(prim['indices']).reshape(-1, 3)
    rings, colours = [], []
    azimuth = np.arange(12)*(np.pi/6)
    # Turned grip with brass caps, a pale inlay, dark ocean-blue core and gold edge.
    profile = [
        (-.136, .001, .001, '734638'), (-.133, .023, .022, 'd99d4c'),
        (-.119, .025, .025, 'fff1a4'), (-.110, .016, .016, '855232'),
        ( .079, .015, .015, 'bc7446'), ( .081, .019, .019, 'ffda76'),
        ( .095, .019, .019, 'fff1b7'), ( .098, .015, .015, '06637e'),
        ( .188, .014, .014, '24aeb7'), ( .198, .018, .017, 'f6d084'),
        ( .210, .020, .017, 'fff3be'), ( .218, .025, .016, '216484'),
        ( .252, .057, .014, '288eb3'), ( .264, .062, .014, 'ffe3a0'),
        ( .271, .064, .014, 'fff2c1'), ( .276, .065, .014, '1c8197'),
        ( .390, .074, .013, '269dc5'), ( .407, .069, .012, '63e4e4'),
        ( .418, .062, .011, 'ffdf84'), ( .441, .021, .008, 'fff4b1'),
        ( .445, .001, .001, 'ffdd86'),
    ]
    for h, x, z, colour in profile:
        rings.extend(np.column_stack((x*np.cos(azimuth), np.full(12, h), z*np.sin(azimuth))))
        row = np.tile(np.array(list(bytes.fromhex(colour)))/255., (12, 1))
        if .276 <= h <= .407:
            row[[3, 9]] = [1., .94, .68]
            row[[0, 6]] = [.07, .30, .47]
        colours.extend(row**2.2)
    points = np.asarray(rings)
    faces = []
    for ring in range(len(profile)-1):
        for j in range(12):
            a, b = ring*12+j, ring*12+(j+1)%12
            faces.extend(((a, a+12, b), (a+12, b+12, b)))
    for j in range(1, 11):
        bottom = len(points)-12
        faces.extend(((0, j, j+1), (bottom, bottom+j+1, bottom+j)))
    faces = np.asarray(faces)
    normals = np.zeros_like(points)
    a, b, c = points[faces].transpose(1, 0, 2)
    for idx in faces.T:
        np.add.at(normals, idx, np.cross(b-a, c-a))
    normals /= np.linalg.norm(normals, axis=1, keepdims=True)
    count = len(points)
    rows = dict(POSITION=points+origin, NORMAL=normals,
                COLOR_0=np.column_stack((colours, np.ones(count))),
                JOINTS_0=np.tile([joint, 0, 0, 0], (count, 1)),
                WEIGHTS_0=np.tile([1, 0, 0, 0], (count, 1)))
    base = len(attrs['POSITION'])
    assert base+count < 65535
    for name, arr in attrs.items():
        values = np.vstack((arr, rows[name]))
        src = r.g['accessors'][at[name]]
        if name == 'COLOR_0':
            values = np.rint(values*255)
        at[name] = r.append(values, src['type'], src['componentType'], name == 'POSITION')
        if src.get('normalized'):
            r.g['accessors'][at[name]]['normalized'] = True
    prim['indices'] = r.append(np.vstack((triangles, faces+base)), 'SCALAR', 5123)

