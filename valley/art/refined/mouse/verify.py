"""Read-only check of the game GLB. Run python -B verify.py after courier.py."""
from courier import asset, Asset, OUT, np

game=OUT/'party-mouse.glb'
new=Asset(game)
assert new.joints==asset.joints
assert np.array_equal(new.inverse,asset.inverse)
assert all(new.nodes[i]==asset.nodes[i] for i in asset.joints)
assert new.g['animations']==asset.g['animations']
assert len(new.g['animations'])==19 and len(new.joints)==32
assert new.g['meshes'][0]['extras']==asset.g['meshes'][0]['extras']
assert game.stat().st_size<8000000
# Compare sparse morph values, indices, and all animation keys against the old skin.
def buffer(a,idx):
    v=a.g['bufferViews'][idx]
    return a.binary[v['byteOffset']:v['byteOffset']+v['byteLength']]
morphs=new.g['meshes'][0]['primitives'][0]['targets']
for morph in morphs:
    for idx in morph.values():
        sparse=new.g['accessors'][idx]['sparse']
        for field in ['indices','values']:
            i=sparse[field]['bufferView']
            assert buffer(asset,i)==buffer(new,i)
samples=0
largest=0
for anim in new.g['animations']:
    for sampler in anim['samplers']:
        for key in ('input','output'):
            i=sampler[key]
            assert np.array_equal(asset.read(i),new.read(i))
    # Compare the lowest skinned point at all regular key times with the original sole.
    tracks=[]
    for ch in anim['channels']:
        i=ch['target']['node']
        path=ch['target']['path']
        if path=='weights':continue
        sampler=anim['samplers'][ch['sampler']]
        assert sampler['interpolation'] in ('LINEAR','STEP')
        times=new.read(sampler['input']).ravel()
        val=new.read(sampler['output'])
        tracks.append((i,path,times,val,sampler['interpolation']))
    clock=max([r[2] for r in tracks],key=len)
    for time in clock:
        rest=dict(translation=new.t.copy(),rotation=new.q.copy(),scale=new.s.copy())
        for i,path,t,v,mode in tracks:
            k=max(0,min(len(t)-2,np.searchsorted(t,time)-1))
            u=np.clip((time-t[k])/(t[k+1]-t[k]),0,1)
            rest[path][i]=v[k]*(1-u)+v[k+1]*u if mode=='LINEAR' else v[max(0,np.searchsorted(t,time,side='right')-1)]
        old_sole=asset.sole(*(v[:len(asset.nodes)] for v in rest.values()))
        new_sole=new.sole(*rest.values())
        largest=max(abs(new_sole-old_sole),largest)
        samples+=1
tri=0
for mesh in new.g['meshes']:
    for p in mesh['primitives']:
        attr={k:new.read(i) for k,i in p['attributes'].items()}
        assert all(np.isfinite(v).all() for v in attr.values())
        pos=attr['POSITION']
        faces=new.read(p['indices']).reshape(-1,3)
        assert faces.max()<len(pos) and np.max(attr['JOINTS_0'])<32
        assert np.max(np.abs(np.sum(attr['WEIGHTS_0'],axis=1)-1))<1e-5
        assert np.max(np.abs(np.linalg.norm(attr['NORMAL'],axis=1)-1))<1e-4
        assert len(set(map(len,attr.values())))==1
        assert all(new.g['accessors'][v]['count']==len(pos) for t in p.get('targets',[]) for v in t.values())
        tri+=len(faces)
assert tri<80000
print('Verified',game.stat().st_size,'bytes',tri,'triangles',len(morphs),'morphs',len(new.joints),'bones',len(new.g['animations']),'clips',samples,'frames','maximum sole change in metres',largest)


