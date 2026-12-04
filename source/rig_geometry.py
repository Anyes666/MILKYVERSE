"""Separate the hands in an open meshing pose and retain surface-membership guides."""
from pathlib import Path

import numpy as np

from sculpt import arm_path, body_field, make_body, smoothstep

ROOT = Path(__file__).resolve().parents[1]
BUILD = ROOT / 'verification' / 'rig' / 'build'
RELEASE = 32.0


def arm_guides(vertices):
    x, d, v = vertices.T
    path = arm_path(RELEASE)
    nearest = np.full(len(x), np.inf)
    progress = np.zeros(len(x))
    for index, (a, b) in enumerate(zip(path[:-1],path[1:])):
        depth_scale = (a[3]+b[3])/(a[4]+b[4])
        delta = (b[:3]-a[:3])*[1,depth_scale,1]
        offset = np.column_stack((np.abs(x+.1)-a[0],(d-a[1])*depth_scale,v-a[2]))
        t = np.clip((offset @ delta)/np.dot(delta,delta),0,1)
        dist = np.linalg.norm(offset-t[:,None]*delta,axis=1)-(a[3]+t*(b[3]-a[3]))
        use = dist < nearest
        progress[use] = (index+t[use])/(len(path)-1)
        nearest = np.minimum(nearest,dist)
    torso = body_field(x,d,v)
    blend = 2.8+37*(1-smoothstep(228,264,v))
    share = smoothstep(-blend,blend,torso-nearest)
    return share,progress


def build():
    BUILD.mkdir(exist_ok=True,parents=True)
    v,faces = make_body(RELEASE)
    share,progress = arm_guides(v)
    xyz=np.column_stack((v[:,0],-v[:,1],489-v[:,2]))/160
    np.savez_compressed(BUILD/'released.npz',vertices=xyz.astype('float32'),faces=faces.astype('int32'),
                        arm=share.astype('float32'),progress=progress.astype('float32'),release_angle=RELEASE)
    print('Open wrist mesh:',len(v),'vertices',len(faces),'quads')


if __name__=='__main__':
    build()
