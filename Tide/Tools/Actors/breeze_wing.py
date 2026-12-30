"""Pack the valley's original Wind Leaf glider as one static Unity vertex/index buffer."""
import struct
from pathlib import Path

import numpy as np

from prepare import Actor, require, save


def pack(source):
    wing = Actor(source, 'Wing')
    mesh, = wing.doc['meshes']
    part, = mesh['primitives']
    attributes = part['attributes']
    points, normals, paint = (wing.data_at(attributes[k]) for k in ('POSITION', 'NORMAL', 'COLOR_0'))
    faces = wing.data_at(part['indices']).reshape(-1, 3)
    require(len(points) <= 65535 and faces.max() < len(points), 'wind leaf index overflow')
    # This mesh faces -Z, unlike the +Z actor exports. Bake the back clasp as origin.
    data = np.empty(len(points), dtype=[('p', '<3f4'), ('n', '<3f4'), ('c', '4u1')])
    data['p'] = (points - [0, -.115, .575]) * [1, 1, -1]
    data['n'] = normals * [1, 1, -1]
    data['c'][:, :3] = np.rint(np.clip(paint, 0, 1) ** (1/2.2) * 255)
    data['c'][:, 3] = 255
    return (struct.pack('<II', len(points), faces.size) + data.tobytes()
            + faces[:, [0, 2, 1]].astype('<u2').tobytes())


if __name__ == '__main__':
    tide = Path(__file__).resolve().parents[2]
    save(tide/'Assets/Resources/ArtKit/BreezeWingMesh.bytes',
         pack((tide.parent/'game/assets/valley-breezewing.glb').read_bytes()))
