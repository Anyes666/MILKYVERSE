"""Support envelope for the two rigid root rolls, in glTF coordinates."""
import numpy as np
from scipy.spatial import ConvexHull
from scipy.spatial.transform import Rotation,Slerp
from scipy.ndimage import gaussian_filter1d

STEPS=16
TEST_STEPS=512
def sample(time,values,t):
    return np.stack([np.interp(t,time,x) for x in values.T],axis=1)

def supports(g,read,clip,points):
    anim=next(a for a in g['animations'] if a['name']==clip)
    samplers={}
    for ch in anim['channels']:
        i=ch['target']['node']
        path=ch['target']['path']
        slot=anim['samplers'][ch['sampler']]
        assert slot['interpolation']=='LINEAR'
        if g['nodes'][i]['name']=='Root':
            samplers[path]=slot
        else:
            # This projection is valid only when all other bones stay in
            # their bind poses and the shape channels remain at rest.
            default={'translation':[0]*3,'rotation':[0,0,0,1],'scale':[1]*3,'weights':0}[path]
            assert np.allclose(read(slot['output']),g['nodes'][i].get(path,default))
    slot=samplers['translation']
    assert all(x['input']==slot['input'] for x in samplers.values())
    time=read(slot['input']).ravel().astype(float)
    base=read(slot['output'])
    q=read(samplers['rotation']['output'])
    scale=read(samplers['scale']['output'])
    grid=np.arange((len(time)-1)*TEST_STEPS+1)/TEST_STEPS
    t=np.interp(grid,np.arange(len(time)),time)
    rot=Slerp(time,Rotation.from_quat(q))(t)
    nlerp=Rotation.from_quat(sample(time,q,t))
    inv=Rotation.from_quat(q[0]).inv().as_matrix()
    dims=[1,2] if clip=='ShellRoll' else [0,1]
    # The projection is two dimensional. Only convex hull vertices can
    # attain the lowest point under a linear transform.
    def support(vertices,mat):
        xy=vertices[:,dims]
        hull=xy[ConvexHull(xy).vertices]
        vals=[]
        for chunk in np.array_split(mat[:,dims],32):
            vals.append(np.min(chunk@hull.T,axis=1))
        return np.concatenate(vals)
    old=sample(time,base,t)[:,1]
    samples=[]
    for pose in (rot,nlerp):
        proj=(pose.as_matrix()[:,1,:]*sample(time,scale,t))@inv
        assert np.abs(np.delete(proj,dims,axis=1)).max()<1e-6
        samples.append(support(points,proj))
    return slot,time,base,t,old,np.asarray(samples)


def ground_rolls(g,read,accessor,original):
    points=np.vstack([read(p['attributes']['POSITION']) for mesh in g['meshes'] for p in mesh['primitives']])
    assert TEST_STEPS%STEPS==0
    stride=TEST_STEPS//STEPS
    for name in ('ShellRoll','Evade'):
        *_,before,initial=supports(g,read,name,original)
        slot,time,base,t,old,depth=supports(g,read,name,points)
        keys=t[::stride].astype('<f4')
        # Keep every old key and the original horizontal trajectory.
        xyz=sample(time,base,keys)
        assert np.array_equal(keys[::STEPS],time)
        assert np.array_equal(xyz[::STEPS],base)
        # Upper envelope of the glTF SLERP and Blender normalized component
        # interpolation. Smooth the contact point changes within 0.06 frames.
        support=-depth.min(axis=0)
        filtered=gaussian_filter1d(support,TEST_STEPS*.06,mode='nearest')
        xyz[:,1]=np.maximum(filtered,support)[::stride]+.000035
        pinned=[0,len(keys)-1]
        if name=='ShellRoll':pinned.append(12*STEPS)
        # Undo interpolation sag between the stored knots of the exported
        # track, testing 32 substeps for every adjacent pair of keys.
        delta=support-np.interp(t,keys,xyz[:,1])
        blocks=delta[:-1].reshape(-1,stride)
        pad=np.maximum(0,np.max(blocks,axis=1))
        xyz[:,1]+=np.maximum(np.r_[pad,0],np.r_[0,pad])
        xyz[pinned,1]=base[np.asarray(pinned)//STEPS,1]
        # At pinned contacts an exact intersection along the original motion
        # takes priority. Lift only the adjacent knots if needed.
        for i in pinned:
            for sign in (-1,1):
                if not 0<=i+sign<len(keys):continue
                frac=np.arange(1,stride+1)/stride
                ix=i*stride+sign*np.arange(1,stride+1)
                under=support[ix]-np.interp(t[ix],keys,xyz[:,1])
                xyz[i+sign,1]+=max(0,np.max((under-1e-7)/frac))
        slot['input']=accessor(keys[:,None],'SCALAR',bounds=True)
        slot['output']=accessor(xyz)
        stored=read(slot['output'])
        result=sample(read(slot['input']).ravel(),stored,t)
        final=depth+result[:,1]
        drift=abs(result[:,[0,2]]-sample(time,base,t)[:,[0,2]]).max()
        assert drift<1.e-6 and np.min(final)>-2.e-6 and np.max(final)<.012
        print(name,'samples',len(t),'original, before, after, max gap, XZ drift',
              float(np.min(before+initial[0])),float(np.min(old+depth[0])),
              float(np.min(final)),float(np.max(final)),float(drift))

