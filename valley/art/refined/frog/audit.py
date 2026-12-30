"""Inspect exported glTF pose channels and signed hand clearance in glTF metres."""
from pathlib import Path
import sys, json,hashlib
import numpy as np
from scipy.spatial import cKDTree
from PIL import Image
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parents[1]))
from party_assets import Asset,OUT
src=HERE.parent/'base'/'party-frog.glb'
dest=OUT/'party-frog.glb'
orig=Asset(src);a=Asset(dest)
assert a.nodes==orig.nodes and np.array_equal(a.inverse,orig.inverse)
assert len(a.names)==39
def arrays(asset,p):
    return [asset.read(p['attributes'][k]) for k in ['POSITION','NORMAL','JOINTS_0','WEIGHTS_0']]
def sample(asset,clip):
    skin,pads=asset.g['meshes'][2]['primitives'][:2]
    v,n,j,w=arrays(asset,skin)
    keep=(v[:,2]>.035)&(v[:,1]>.28)&(v[:,1]<.66)&((w*(j<=3)).sum(1)>.935)
    h,_,k,r=arrays(asset,pads)
    hand=h[:,1]>.255
    def buffer(v,n,j,w,sel):
        return v[sel],n[sel],j[sel],w[sel]
    b=buffer(v,n,j,w,keep);p=buffer(h,h,k,r,hand)
    def skinning(m,part):
        x,n,j,w=part
        blend=(m[j]*w[:,:,None,None]).sum(1)
        vec=blend[:,:3,:3]
        return np.einsum('ijk,ik->ij',vec,x)+blend[:,:3,3],np.einsum('ijk,ik->ij',vec,n)
    tracks=[]
    for c in clip['channels']:
        ss=clip['samplers'][c['sampler']]
        tracks.append((c['target'],asset.read(ss['output'])))
    count=max(len(x) for _,x in tracks)
    frames=[]
    for f in range(count):
        t,q,s=asset.t.copy(),asset.q.copy(),asset.s.copy()
        for target,data in tracks:
            assert len(data) in (count,2)
            {'translation':t,'rotation':q,'scale':s}[target['path']][target['node']]=data[f if len(data)==count else int(f==count-1)]
        m=asset.world(t,q,s)[asset.joints]@asset.inverse
        body,normals=skinning(m,b)
        palm,_=skinning(m,p)
        _,index=cKDTree(body).query(palm)
        # Locally tangent planes estimate overlap. An exact triangle collision
        # test would also need to consider self-contact under the forearm.
        delta=palm-body[index];nn=normals[index];nn/=np.linalg.norm(nn,axis=1)[:,None]
        gap=(delta*nn).sum(1)
        sides=[]
        for side in (1,-1):
            sidegap=gap[p[0][:,0]*side>0]
            finger=(p[0][:,0]*side>0)&np.isin(p[2][:,0],[10,11,12,13,20,21,22,23])
            sides.append([round(float(sidegap.min())*1000,2),round(float((sidegap<-.01).mean()),4),round(float(gap[finger].min())*1000,2)])
        frames.append(sides)
    return np.asarray(frames)
triangles=0
for mesh in a.g['meshes']:
    for prim in mesh['primitives']:
        v,n,j,w=arrays(a,prim)
        assert np.isfinite(v).all() and np.max(abs(np.linalg.norm(n,axis=1)-1))<1e-4
        assert j.max()<39 and w.min()>=0 and np.max(abs(w.sum(1)-1))<1e-5
        f=a.read(prim['indices']).reshape(-1,3)
        assert f.max()<len(v)
        x,y,z=v[f.T]
        area=np.linalg.norm(np.cross(y-x,z-x),axis=1)
        assert area.min()>1e-12,(prim['material'],area.min())
        triangles+=len(f)
assert triangles<90000 and dest.stat().st_size<9_000_000
diff={};motion={};unchanged=[]
assert len(a.g['animations'])==len(orig.g['animations'])==19
for old,clip in zip(orig.g['animations'],a.g['animations']):
    name=clip['name']
    assert name==old['name'] and old['channels']==clip['channels']
    changed=[]
    for ch in clip['channels']:
        s=old['samplers'][ch['sampler']];q=clip['samplers'][ch['sampler']]
        assert s['interpolation']==q['interpolation'] and np.array_equal(orig.read(s['input']),a.read(q['input']))
        before,after=orig.read(s['output']),a.read(q['output'])
        assert np.isfinite(after).all() and after.shape==before.shape
        if np.array_equal(before,after):continue
        assert name in ('BellyLeft','BellyRight','BellyDrum') and ch['target']['path']=='rotation'
        bone=a.nodes[ch['target']['node']]['name']
        assert bone.split('.')[0] in ('UpperArm','Forearm','ShoulderFlex','ElbowFlex','Hand')
        assert np.max(abs(np.linalg.norm(after,axis=1)-1))<1.e-5
        changed.append(bone)
    if changed:
        diff[name]=changed
        motion[name]={}
        for mode,asset,c in [('original',orig,old),('refined',a,clip)]:
            frames=sample(asset,c)
            motion[name][mode]={'samples':len(frames),'minimum_estimated_gap_mm':frames[:,:,0].min(0).tolist(),
                'peak_hand_vertex_fraction_below_minus_10mm':frames[:,:,1].max(0).tolist(),
                'fingers_minimum_estimated_gap_mm':frames[:,:,2].min(0).tolist(),
                'impact_estimated_gap_mm':frames[9 if name=='BellyDrum' else 5,:,0].tolist(),
                'impact_finger_estimated_gap_mm':frames[9 if name=='BellyDrum' else 5,:,2].tolist()}
        print(name,motion[name],flush=True)
    else:unchanged.append(name)
assert len(unchanged)==16
result=dict(base_sha256=hashlib.sha256(src.read_bytes()).hexdigest(),glb_sha256=hashlib.sha256(dest.read_bytes()).hexdigest(),
            glb_bytes=dest.stat().st_size,triangles=triangles,bones=len(a.names),unmodified_clips=unchanged,changed_rotation_tracks=diff,
            all_key_times_unchanged=True,estimates_left_right=motion)
print(triangles,dest.stat().st_size,flush=True)
assert Image.open(OUT/'portrait-frog.webp').size==(384,384)
(HERE/'audit.json').write_text(json.dumps(result,indent=2),'utf8')
