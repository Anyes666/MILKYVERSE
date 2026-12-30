"""Validate the delivered GLBs, including skinning between authored keys.

All distances are measured in world millimetres after applying party scale.
Support windows come from the animation itself. Root travel is added back
for shoe-slip measurement, not during playback.
"""
import argparse
import json
import numpy as np
from scipy.spatial.transform import Rotation, Slerp

from tide_assets import CACHE, OUT, SOURCES, HERE, prepare
from performance import MOVES, CAST, GAITS


def read_rig(path):
    d,_,get=prepare.load(path)
    joints=d['skins'][0]['joints']
    names=[d['nodes'][j]['name'] for j in joints]
    parent={j:i for i,n in enumerate(d['nodes']) for j in n.get('children',[])}
    inv=get(d['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
    prim=d['meshes'][0]['primitives'][0]
    attr=prim['attributes']
    p,idx,w=[get(attr[k]) for k in ('POSITION','JOINTS_0','WEIGHTS_0')]
    assert (w.sum(1)==65535).all() and (idx<len(joints)).all()
    assert np.isfinite(p).all() and np.isfinite(get(attr['NORMAL'])).all()
    assert np.allclose(np.linalg.norm(get(attr['NORMAL']),axis=1),1.,atol=1e-5)
    animations={a['name']:a for a in d['animations']}
    assert len(animations)==len(d['animations'])==26
    def pose(clip,phase):
        track=animations[clip]
        local=np.tile(np.eye(4),(len(phase),len(joints),1,1))
        local[:,:,:3,3]=[d['nodes'][i]['translation'] for i in joints]
        for channel in track['channels']:
            target=channel['target']
            sample=track['samplers'][channel['sampler']]
            times=get(sample['input']).ravel().astype(float)
            t=phase*times[-1]
            assert (np.diff(times)>0).all()
            v=get(sample['output'])
            node=target['node']
            if target['path']=='rotation':
                local[:,node,:3,:3]=Slerp(times,Rotation.from_quat(v))(t).as_matrix()
            else:
                values=np.stack([np.interp(t,times,k) for k in v.T],1)
                if target['path']=='scale':
                    local[:,node,:3,:3]*=values[:,None,:]
                else:
                    local[:,node,:3,3]=values
        world=local.copy()
        for j in joints:
            if j in parent:world[:,j]=world[:,parent[j]]@local[:,j]
        return local,world,world@inv
    return d,get,names,p,idx,w/65535.,animations,pose


def soles(data,scale):
    d,get,names,p,idx,w,animations,pose=data
    feet={}
    probes={}
    for side in ('L','R'):
        foot=names.index('Foot.'+side)
        toe=names.index('Toe.'+side)
        boot=(p[:,1]<.078)&((w*np.isin(idx,[foot,toe])).sum(1)>.9)
        raw=p[boot]
        assert len(raw)>12
        inside=raw[raw[:,1]<.028]
        ring=[inside[np.argmin(inside[:,1]*1.3+np.cos(a)*inside[:,0]+np.sin(a)*inside[:,2])]
              for a in np.arange(0,2*np.pi,np.pi/5)]
        ring.append(raw[np.argmin(raw[:,1])])
        probes[side]=np.unique(np.rint(np.array(ring)*scale*1000).astype(int),axis=0).tolist()
        feet[side]=boot
    return probes,feet


def check(key,path):
    data=read_rig(path)
    d,get,names,p,idx,w,animations,pose=data
    moves=MOVES[key]
    scale=moves['scale']
    probes,feet=soles(data,scale)
    result={}
    for clip in (*GAITS,*CAST,'Charged'):
        track=animations[clip]
        extra=track['extras']
        seconds=get(track['samplers'][0]['input']).ravel().astype(float)
        if clip not in GAITS:
            marker=moves.get(CAST.get(clip))
            hit=marker['hit']/24 if marker else .34
            length=marker['frames']/24 if marker else .65
            assert abs(length-seconds[-1])<1.e-6 and abs(hit-extra['contactSeconds'])<1.e-6
            keyed=get(max(track['samplers'],key=lambda s:len(get(s['input'])))['input']).ravel()
            eps=float(np.min(np.abs(keyed-hit)))
            assert eps<1.e-6
            result[clip]={'duration':round(length,5),'contact':round(hit,5),'timingMs':round(eps*1000,5)}
            continue
        phase=np.linspace(0,1,257)
        local,world,skin=pose(clip,phase)
        assert np.max(abs(world[0]-world[-1]))<1.e-5
        heights=[]
        report={}
        for side,boot in feet.items():
            lo,hi=extra['support'][side]
            support=abs((phase-.5*(lo+hi)+.5)%1.-.5)<=(hi-lo)*.5+1.e-6
            raw=p[boot]
            y=np.zeros((len(phase),len(raw)))
            for i in range(4):
                mat=skin[:,idx[boot,i],1]
                y+=(np.einsum('kij,ij->ki',mat[:,:,:3],raw)+mat[:,:,3])*w[boot,i]
            sole=y.min(1)*scale*1000
            heights.append(sole)
            # Measure the same physical points over the contact interval.
            # Choose vertices on the sole at rest, then apply all four
            # skinning influences and restore the world-space travel.
            bottom=boot&(p[:,1]<.008)
            points=p[bottom]
            assert len(points)>2
            contacts=np.zeros((int(support.sum()),len(points),3))
            for i in range(4):
                m=skin[support][:,idx[bottom,i]]
                contacts+=(np.einsum('tvij,vj->tvi',m[:,:,:3,:3],points)+m[:,:,:3,3])*w[bottom,i,None]
            contacts*=scale
            contacts[:,:,2]+=extra['stride']*((phase[support,None]-.5*(lo+hi)+.5)%1.-.5)
            sole_drift=float(np.linalg.norm(np.ptp(contacts[:,:,[0,2]],axis=0),axis=1).max())*1000.
            assert sole_drift<min(20.,100.*np.ptp(raw[:,2])*scale)
            assert sole.min()>-10.
            j=names.index('Foot.'+side)
            forward=world[:,j,2,3]*scale+extra['stride']*((phase-.5*(lo+hi)+.5)%1.-.5)
            lateral=world[:,j,0,3]*scale
            thigh=Rotation.from_matrix(local[:,names.index('Thigh.'+side),:3,:3])
            knee=Rotation.from_matrix(local[:,names.index('Shin.'+side),:3,:3])
            dif=(knee[:-4].inv()*knee[4:]).magnitude()*180./np.pi
            report[side]=dict(minSole=round(float(sole.min()),2),
                supportGap=round(float(sole[support].max()),2),
                drift=round(float(np.hypot(np.ptp(forward[support]),np.ptp(lateral[support])))*1000,2),
                solePoints=len(points),soleDrift=round(sole_drift,2),
                high=round(float(sole.max()),2),
                kneeStepDeg=round(float(dif.max()),2),
                thighDeg=round(float(np.min(thigh.as_euler('zyx',degrees=True)[:,2])),2))
        report['flight']=round(float(np.min(heights,axis=0).max()),2)
        report['stride']=extra['stride']
        result[clip]=report
        print(key,clip,report,flush=True)
    return result,probes


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--draft',action='store_true')
    parser.add_argument('--soles',action='store_true')
    args=parser.parse_args()
    folder=CACHE if args.draft else prepare.ASSETS
    report,probes={},{}
    for key in SOURCES:
        report[key],probes[key]=check(key,folder/f'party-{key}.glb')
    (CACHE if args.draft else OUT).joinpath('feet.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8')
    if args.soles:
        (HERE/'soles.json').write_text('{\n'+',\n'.join(
            '  "'+k+'":'+json.dumps(v,separators=(',',':')) for k,v in probes.items())+'\n}\n',encoding='utf8')
