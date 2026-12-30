"""Read a core 2.0 GLB sampled at its authored or interpolated pose."""
from copy import deepcopy
import numpy as np
from scipy.spatial.transform import Rotation,Slerp

def pose(doc,array,clip=None,t=0):
    nodes=deepcopy(doc['nodes'])
    if clip:
        anim=next(row for row in doc['animations'] if row['name']==clip)
        for channel in anim['channels']:
            sampler=anim['samplers'][channel['sampler']]
            times=array(sampler['input']).ravel()
            vals=array(sampler['output'])
            path=channel['target']['path']
            idx=channel['target']['node']
            i=np.searchsorted(times,t,side='right')
            if i==0 or i==len(vals) or sampler.get('interpolation')=='STEP':
                sample=vals[max(i-1,0)]
            elif path=='rotation':
                sample=Slerp(times[i-1:i+1],Rotation.from_quat(vals[i-1:i+1]))([t]).as_quat()[0]
            else:
                sample=vals[i-1]+(vals[i]-vals[i-1])*((t-times[i-1])/(times[i]-times[i-1]))
            nodes[idx][path]=sample
    world={}
    def visit(j,parent):
        n=nodes[j]
        local=np.eye(4)
        if 'matrix' in n:
            local=np.array(n['matrix']).reshape(4,4).T
        else:
            local[:3,:3]=Rotation.from_quat(n.get('rotation',[0,0,0,1])).as_matrix()*n.get('scale',[1,1,1])
            local[:3,3]=n.get('translation',[0,0,0])
        world[j]=parent@local
        for k in n.get('children',[]):
            visit(k,world[j])
    for j in doc['scenes'][doc['scene']]['nodes']:
        visit(j,np.eye(4))
    skin=doc['skins'][0]
    inverse=array(skin['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
    matrices=np.array([world[j] for j in skin['joints']])@inverse
    return matrices,world,nodes


def apply(mats,p,j,w,n=None):
    w=w/np.maximum(w.sum(1,keepdims=True),1.e-12)
    posed=np.zeros_like(p)
    normal=np.zeros_like(p)
    for i in range(4):
        m=mats[j[:,i]]
        posed+=(np.einsum('ijk,ik->ij',m[:,:3,:3],p)+m[:,:3,3])*w[:,i,None]
        if n is not None:
            normal+=np.einsum('ijk,ik->ij',m[:,:3,:3],n)*w[:,i,None]
    if n is None:
        return posed
    return posed, normal/np.maximum(np.linalg.norm(normal,axis=1,keepdims=True),1.e-12)
