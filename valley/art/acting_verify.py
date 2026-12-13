"""Verify the shipped representation. Decode the staged GLBs, don't sample authoring controls."""
from hashlib import sha256
import json
import shutil

import numpy as np
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation

from acting import ROOT, STAGE, EVIDENCE, CAST, OUT, title, LENGTHS, FPS, Asset, compose, restore, digest


def sample(a, anim, count):
    t,q,s = [np.repeat(x[None],count,axis=0) for x in (a.t,a.q,a.s)]
    max_turn, fastest = 0.,None
    for ch in anim['channels']:
        node,path = (ch['target'][x] for x in ('node','path'))
        sampler = anim['samplers'][ch['sampler']]
        times = a.read(sampler['input']).ravel()
        value = a.read(sampler['output']).reshape(len(times),-1)
        assert np.allclose(times,np.linspace(0,(count-1)/(2*FPS),len(times)),atol=1e-6)
        assert np.isfinite(value).all() and np.allclose(value[0],value[-1],atol=1e-6), (anim['name'],a.nodes[node]['name'],path)
        if path == 'weights':
            assert value.min()>=-1e-7 and value.max()<=1.000001
            continue
        if path == 'rotation':
            assert np.allclose(np.linalg.norm(value,axis=1),1,atol=1e-6)
            dot = (value[1:]*value[:-1]).sum(1)
            assert np.all(dot>0), (anim['name'],node)
            turn = 2*np.degrees(np.arccos(np.minimum(1,dot.min())))
            if turn>max_turn and 'Lid' not in a.nodes[node]['name']:
                max_turn,fastest = float(turn),a.nodes[node]['name']
        dst = {'rotation':q,'translation':t,'scale':s}[path]
        if len(times)==2:
            dst[:,node]=value[0]
        else:
            dst[::2,node]=value
            # Midpoint of the shortest quaternion arc = normalized sum.
            dst[1::2,node]=(value[1:]+value[:-1])*.5
    assert np.ptp(t[:,a.names['Root']],axis=0).max()<1e-7
    assert np.allclose(q[:,a.names['Root']],a.q[a.names['Root']])
    assert np.allclose(s[:,a.names['Root']],a.s[a.names['Root']])
    world = np.array([a.world(*pose) for pose in zip(t,q,s)])
    return world,round(max_turn,3),fastest


class Skin:
    """Linear blend skinning on both weight sets, including all sole vertices."""
    def __init__(self,a,actor):
        self.scale = 3 if actor=='aban' else 1
        self.inv = a.inverse
        self.joints = a.joints
        self.rest = a.world(a.t,a.q,a.s)
        self.parts = []
        self.points = []
        for n in a.nodes:
            if 'skin' not in n:
                continue
            for prim in a.g['meshes'][n['mesh']]['primitives']:
                at = prim['attributes']
                v = a.read(at['POSITION'])/self.scale
                if len(v)<3000:
                    continue
                ids,weights = [np.column_stack([a.read(at[k+'_'+slot]) for slot in ('0','1') if k+'_'+slot in at])
                               for k in ('JOINTS','WEIGHTS')]
                # Group vertex probes by strongest influence.
                names = np.array([a.nodes[a.joints[i]]['name'] for i in ids[np.arange(len(v)),weights.argmax(1)]])
                sole = v[:,1]<.009
                trunk = np.isin(names,['Hips','Spine','Chest','Head'])
                left = np.isin(names,['Hand.L','Thumb.L','Index.L','Middle.L','Little.L'])
                right = np.isin(names,['Hand.R','Thumb.R','Index.R','Middle.R','Little.R'])
                mask = sole | trunk | left | right
                self.parts.append(np.column_stack([x[mask] for x in (sole,trunk,left,right)]))
                self.points.append((v[mask],ids[mask],weights[mask]))
        self.masks = np.vstack(self.parts).T
        v,ids,weights = (np.vstack(x) for x in zip(*self.points))
        self.rest_xyz = v
        p = np.column_stack([v*self.scale,np.ones(len(v))])
        self.blocks = []
        for j in np.unique(ids):
            w = np.sum(weights*(ids==j),axis=1)
            index = np.flatnonzero(w>1e-7)
            if len(index):
                self.blocks.append((j,index,p[index]*w[index,None]))

    def skin(self, world):
        rows = (world[self.joints]@self.inv)[:,:3,:]
        v = np.zeros_like(self.rest_xyz)
        for j,index,p in self.blocks:
            v[index] += p@rows[j].T
        return v/self.scale

    def probes(self, world):
        foot,trunk,left,right = self.masks
        contact = self.skin(self.rest)[foot]
        result = dict(soleVertices=int(foot.sum()),groundError=0.,soleShift=0.)
        assert len(contact)>0
        for step,m in enumerate(world):
            v = self.skin(m)
            result['groundError']=max(result['groundError'],float(abs(v[:,1].min())))
            diff = v[foot]-contact
            result['soleShift']=max(result['soleShift'],float(np.linalg.norm(diff[:,[0,2]],axis=1).max()))
            if left.any():
                # Signed radial distance to closest torso sample is a probe, not a proof of non-intersection.
                tree = cKDTree(v[trunk])
                l,r = v[left],v[right]
                for key,hand in [('left',l),('right',r)]:
                    _,k = tree.query(hand)
                    nearest = v[trunk][k]
                    center = m[self.joints[2],:3,3]/self.scale
                    radial = nearest-center
                    radial[:,1]=0
                    radial /= np.maximum(1e-7,np.linalg.norm(radial,axis=1,keepdims=True))
                    clearance = float(((hand-nearest)*radial).sum(1).min())
                    if key not in result or result[key][0]>clearance:
                        result[key]=[round(clearance,6),step/(2*FPS)]
                result['handsGap']=min(result.get('handsGap',10),float(cKDTree(l).query(r)[0].min()))
        return result


def verify(actor):
    name = f'party-{actor}.glb'
    source = Asset(OUT/name)
    restore(source,actor)
    a = Asset(STAGE/name)
    original = len(source.g['animations'])
    assert len(a.g['animations'])==original+len(LENGTHS)
    assert a.binary[:len(source.binary)] == source.binary
    assert a.g['animations'][:original]==source.g['animations']
    stripped = Asset(STAGE/name)
    restore(stripped,actor)
    assert digest(stripped)==digest(source)
    compose(stripped,actor)
    stripped.save(STAGE/('repeat-'+name))
    assert (STAGE/('repeat-'+name)).read_bytes()==(STAGE/name).read_bytes()
    source.save(STAGE/('base-'+name))
    info = dict(baseBytes=(STAGE/('base-'+name)).stat().st_size,
                finalBytes=(STAGE/name).stat().st_size,
                baseSHA256=sha256((STAGE/('base-'+name)).read_bytes()).hexdigest(),
                finalSHA256=sha256((STAGE/name).read_bytes()).hexdigest(),
                originalClips=original,identicalBase=True,repeatIdentical=True,clips={})
    for failure in ('missingMarker','modifiedBase'):
        broken = Asset(STAGE/name)
        if failure=='missingMarker':
            del broken.g['animations'][-5]['extras']
        else:
            broken.g['nodes'][0]['name']='CORRUPT'
        try:
            restore(broken,actor)
        except ValueError:
            info[failure+'Rejected'] = True
        else:
            raise RuntimeError('expected rejection of '+failure)
    skin = Skin(a,actor)
    head = {}
    for anim,(clip,frames) in zip(a.g['animations'][original:],LENGTHS.items()):
        assert anim['name']==title(actor,clip)
        world,turn,bone = sample(a,anim,2*frames+1)
        for frame in {'Drive':[0,15],'Knock':[6],'Greet':[17],'Offer':[22],'Taste':[19,53]}[clip]:
            x,y,z = world[frame*2,a.names['Head'],:3,3]
            head[(clip,frame)] = [x,-z,y]
        report = skin.probes(world)
        assert report['groundError'] < .001 and report['soleShift'] < .001
        assert turn < 40
        if 'left' in report:
            assert min(report['left'][0],report['right'][0]) > -.01
            assert report['handsGap'] > .015
        report.update(seconds=frames/FPS,samples=len(world),maxDegreesPerKey=turn,fastestBoneExceptLids=bone)
        info['clips'][anim['name']] = report
        print(actor,clip,report,flush=True)
    if (STAGE/'blend.json').is_file():
        library = json.loads((STAGE/'blend.json').read_text(encoding='utf8'))[actor]
        if library['sha256']==info['finalSHA256']:
            sequence = [('Drive',0),('Drive',15),('Knock',6),('Greet',17),('Offer',22),('Taste',19),('Taste',53)]
            error = np.max(abs(np.array([head[k] for k in sequence])-library['headSamples']))
            assert error<1e-5
            info['blenderHeadError']=float(error)
    return info


def publish():
    # Local only. Match re-imported Blender libraries and preview hashes before changing the game.
    checks = {actor:verify(actor) for actor in CAST}
    blend = json.loads((STAGE/'blend.json').read_text(encoding='utf8'))
    preview = json.loads((STAGE/'babylon.json').read_text(encoding='utf8'))
    output = ROOT/'model/valley'
    prior = EVIDENCE/'blend.json'
    previous = json.loads(prior.read_text(encoding='utf8')) if prior.exists() else {}
    def checksum(file):
        return sha256(file.read_bytes()).hexdigest()
    for actor,name in CAST.items():
        row = blend[actor]
        assert row['file']==f'第五只碗-{name}-表演.blend'
        assert row['sha256']==preview[actor]['sha256']==checks[actor]['finalSHA256']
        assert row['tracks']==checks[actor]['originalClips']+len(LENGTHS)
        assert checksum(STAGE/row['file'])==row['librarySHA256']
        dest = output/row['file']
        if dest.exists() and checksum(dest) not in (row['librarySHA256'],previous.get(actor,{}).get('librarySHA256')):
            raise ValueError(f'Edited local library, preserve separately before replacing {dest}')
        assert (STAGE/f'{actor}.jpg').is_file()
    EVIDENCE.mkdir(parents=True,exist_ok=True)
    for actor in CAST:
        name = f'party-{actor}.glb'
        library = blend[actor]['file']
        for file,folder in [(name,OUT),(library,output),(f'{actor}.jpg',EVIDENCE)]:
            if (folder/file).exists() and checksum(folder/file)==checksum(STAGE/file):
                continue
            tmp = STAGE/('install-'+file)
            shutil.copyfile(STAGE/file,tmp)
            tmp.replace(folder/file)
            assert checksum(folder/file)==checksum(STAGE/file)
    for file in ('blend.json','babylon.json'):
        shutil.copyfile(STAGE/file,EVIDENCE/file)
    (EVIDENCE/'check.json').write_text(json.dumps(checks,indent=2),encoding='utf8')
    print('Installed',sum(x['finalBytes']-x['baseBytes'] for x in checks.values()),'added bytes')


if __name__ == '__main__':
    reports = {actor:verify(actor) for actor in CAST}
    (STAGE/'check.json').write_text(json.dumps(reports,indent=2),encoding='utf8')
