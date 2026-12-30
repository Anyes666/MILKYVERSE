"""Make UV-preserving rig inputs. Source files stay outside game/."""
from pathlib import Path
import sys
import json
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "starfall"))
import prepare

SOURCES = {
    "tide_hammer": ("绯跳_右肩扛锤_混元3D八视图", 116000),
    "tide_swift": ("千折_放飞纸燕_混元3D八视图", 108000),
    "tide_petal": ("照棠_自然长发版_混元3D八视图", 126000),
    "tide_reel": ("绛梨_钓竿与透明金鱼_混元3D八视图", 124000),
}
prepare.SOURCES.update(SOURCES)
WORK = prepare.WORK
OUT = prepare.REPO / "verification/valley/tide/rig"

def preserve_face(key):
    """Lock the original lash, mouth, jaw and nose samples during body reduction."""
    from scipy.spatial.transform import Rotation
    doc, _, array=prepare.load(prepare.source(key))
    surface=doc['meshes'][0]['primitives'][0]
    xyz=array(surface['attributes']['POSITION'])*1000.
    origin={'tide_hammer':[-12.,0,36.],'tide_swift':[40.,.121057,22.],
            'tide_petal':[20.,0,21.],'tide_reel':[48.,0,35.]}[key]
    q=xyz-origin
    if key=='tide_petal': q=Rotation.from_euler('y',-13,degrees=True).apply(q)
    spec=json.loads((HERE/'faces.json').read_text('utf8'))[key]
    cx,cy=(np.array(spec['right'][:2])+spec['left'][:2])*.5
    rx,ry,z0,z1=spec['face']
    x,y,z=q.T
    mask=(((x-cx)/rx)**2+((y-cy+.23*ry)/(.91*ry))**2<1.025)&(z>z0*.75)&(z<z1+.32*ry)
    path=WORK/(key+'.face-lock')
    mask.astype('uint8').tofile(path)
    print(key,int(mask.sum()),'original portrait samples',flush=True)
    return path,int(mask.sum()*1.68)

if __name__ == "__main__":
    WORK.mkdir(exist_ok=True, parents=True)
    for key in (sys.argv[1:] or SOURCES):
        lock,extra=preserve_face(key)
        prepare.prepare(key, SOURCES[key][1]+extra,lock=lock)
