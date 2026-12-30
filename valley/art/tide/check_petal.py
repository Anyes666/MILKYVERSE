"""Read the supplied and in-game GLBs without loading a renderer or changing either."""
from pathlib import Path
from hashlib import sha256
import argparse
import json
import math

import numpy as np
from scipy.spatial.transform import Rotation
from scipy.spatial import cKDTree

from sources import prepare

HOME=Path(__file__).resolve().parent
ROOT=HOME.parents[2]
KEY="tide_petal"


def identity(path):
    return dict(size=path.stat().st_size,sha256=sha256(path.read_bytes()).hexdigest())


def source_points(path):
    doc,_,read=prepare.load(path)
    attr=doc['meshes'][0]['primitives'][0]['attributes']
    xyz=read(attr['POSITION'])*1000.
    # Pose all vertices with the same rigid head transform. Do not align the
    # chin separately or use a fitted warp to remove errors under examination.
    xyz=Rotation.from_euler('y',-13,degrees=True).apply(xyz-[20.,0.,21.])
    x,y,z=xyz.T
    spec=json.loads((HOME/'faces.json').read_text('utf8'))[KEY]
    left,right=np.array(spec['left'][:2]),np.array(spec['right'][:2])
    cx,cy=(left+right)*.5
    rx,ry,z0,z1=spec['face']
    keep=(((x-cx)/rx)**2+((y-cy+.23*ry)/(.91*ry))**2<1.025)&(z>z0*.75)&(z<z1+.32*ry)
    return xyz[keep],math.degrees(math.atan2(*(left-right)[::-1]))


def compare(path,points):
    doc,_,read=prepare.load(path)
    mesh=doc['meshes'][0]['primitives'][0]
    a=mesh['attributes']
    joints=[doc['nodes'][i]['name'] for i in doc['skins'][0]['joints']]
    p=read(a['POSITION']).astype(float)*1000.
    idx,w=read(a['JOINTS_0']),read(a['WEIGHTS_0'])
    if not (w.sum(1)==65535).all(): raise ValueError('Invalid authoring weights')
    heads=(w*(idx==joints.index('Head'))).sum(1)==65535
    used=np.unique(read(mesh['indices']))
    distances,nearest=cKDTree(p[used]).query(points)
    rigid=heads[used[nearest]]
    front=(points[:,1]>=926)&(points[:,2]>38)
    result=identity(path)
    for name,mask in [('mask',np.ones(len(points),dtype=bool)),('front',front),
                      ('jaw',front&(points[:,1]<954))]:
        values=distances[mask]
        result[name]={'samples':len(values),'nearestHeadOnly':int(rigid[mask].sum()),
                      'median':float(np.median(values)),'p99':float(np.percentile(values,99)),
                      'max':float(np.max(values))}
    return result


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--prior',type=Path,help='Optional frozen GLB from before the correction')
    args=parser.parse_args()
    artist=prepare.source(KEY)
    points,angle=source_points(artist)
    live=compare(ROOT/'game/assets/party-tide_petal.glb',points)
    summary={'source':identity(artist),'measuredEyeLineDegrees':angle,
             'metric':'source sample to nearest referenced rest vertex, in 1/1000 original GLB unit',
             'current':live}
    if args.prior:summary['prior']=compare(args.prior,points)
    print(json.dumps(summary,indent=2))
    # Regression guard for this artwork only. Report all samples including
    # those covering the neck, but only the front plane must follow Head.
    if live['front']['samples']<10000 or live['jaw']['samples']<1000:
        raise ValueError('Landmark frame or source changed')
    if live['front']['nearestHeadOnly']!=live['front']['samples'] or live['jaw']['p99']>.2:
        raise ValueError('Check jaw fit, simplification locks and head weights')


if __name__=='__main__':main()
