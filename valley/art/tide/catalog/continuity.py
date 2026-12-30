"""Check matching poses across the instant that a telegraph becomes an attack."""
import json
import numpy as np
from compact import load
from sources import OUT, REPORT
from motion import FIGHT
from drills import DRILLS
from poses import pose, apply


def continuity(key):
    doc, _, array = load(OUT / f'{key}.glb')
    att = doc['meshes'][0]['primitives'][0]['attributes']
    p, j, w = [array(att[k]) for k in ('POSITION', 'JOINTS_0', 'WEIGHTS_0')]
    def sample(name, t):
        return apply(pose(doc, array, name, t)[0], p, j, w)
    tail = sample('windup', 1.)
    start = sample('strike', 0.)
    contact = sample('strike', .238)
    error = float(np.linalg.norm(start - tail, axis=1).max())
    excursion = float(np.linalg.norm(contact - start, axis=1).max())
    assert error < .0001 and excursion > .01, (key, error, excursion)
    return dict(handoffErrorMetres=error, contactExcursionMetres=excursion)


if __name__ == '__main__':
    results = {key: continuity(key) for key in sorted(FIGHT | DRILLS)}
    (REPORT / 'combat-continuity.json').write_text(json.dumps(results, indent=2), encoding='utf-8')
    print('Maximum pose discontinuity in metres', max(row['handoffErrorMetres'] for row in results.values()))
