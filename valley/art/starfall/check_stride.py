"""Read back the delivered GLBs. Inspect skinned boots, not just animation keys."""
import argparse
import json

import numpy as np
from scipy.spatial.transform import Rotation, Slerp
from prepare import load, ASSETS, SOURCES, HERE
from motion import MOVES
from gait import STRIDE


def read_rig(key):
    asset=ASSETS/('party-'+key+'.glb')
    doc,_,get=load(asset)
    joints=doc['skins'][0]['joints']
    names=[doc['nodes'][j]['name'] for j in joints]
    parents={c:i for i,n in enumerate(doc['nodes']) for c in n.get('children',[])}
    inv=get(doc['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
    prim=doc['meshes'][0]['primitives'][0]
    attr=prim['attributes']
    coords,idx,weights=[get(attr[name]) for name in ('POSITION','JOINTS_0','WEIGHTS_0')]
    assert (weights.sum(1)==65535).all()
    assert (idx<len(joints)).all()
    assert np.isfinite(coords).all() and np.isfinite(get(attr['NORMAL'])).all()
    assert len(doc['animations'])==20 and len(set(n['name'] for n in doc['animations']))==20
    def pose(clip,phase):
        track=next(x for x in doc['animations'] if x['name']==clip)
        local=np.tile(np.eye(4),(len(phase),len(joints),1,1))
        local[:,:,:3,3]=[doc['nodes'][i]['translation'] for i in joints]
        for channel in track['channels']:
            target=channel['target']
            sample=track['samplers'][channel['sampler']]
            times=get(sample['input']).ravel().astype(float)
            t=phase*times[-1]
            assert np.all(np.diff(times)>0)
            out=get(sample['output'])
            if target['path']=='rotation':
                local[:,target['node'],:3,:3]=Slerp(times,Rotation.from_quat(out))(t).as_matrix()
            else:
                local[:,target['node'],:3,3]=np.stack([np.interp(t,times,k) for k in out.T],1)
        world=local.copy()
        for i in joints:
            if i in parents: world[:,i]=world[:,parents[i]] @ local[:,i]
        return local,world,world @ inv
    return names,coords,idx,weights/65535.,pose


def support(key):
    names,p,idx,w,pose=read_rig(key)
    scale=MOVES[key]['scale']
    phase=np.linspace(0.,1.,81)
    local,world,skin=pose('Run',phase)
    assert np.max(np.abs(world[0]-world[-1]))<1e-5
    sensors={}
    report={}
    heights=[]
    for side in ('L','R'):
        def bone(b):return names.index(b+'.'+side)
        boot=(p[:,1]<.075)&((w*np.isin(idx,[bone('Foot'),bone('Toe')])).sum(1)>.75)
        raw=p[boot]
        assert len(raw)>12
        inside=raw[raw[:,1]<.028]
        angles=np.arange(0,2*np.pi,np.pi/5)
        probes=[inside[np.argmin(inside[:,1]*1.3+np.cos(a)*inside[:,0]+np.sin(a)*inside[:,2])] for a in angles]
        probes.append(raw[np.argmin(raw[:,1])])
        sensors[side]=np.unique(np.rint(np.array(probes)*scale*1000).astype(int),axis=0).tolist()
        y=np.zeros((len(phase),len(raw)))
        for i in range(4):
            mat=skin[:,idx[boot,i],1]
            y+=(np.einsum('kij,ij->ki',mat[:,:,:3],raw)+mat[:,:,3])*w[boot,i]
        sole=y.min(1)*scale
        heights.append(sole)
        support=np.abs(phase-(.25 if side=='L' else .75))<=.075001
        forward=world[:,bone('Foot'),2,3]*scale+STRIDE[key]*phase
        knee=Rotation.from_matrix(local[::2,bone('Shin'),:3,:3])
        delta=(knee[:-1].inv()*knee[1:]).magnitude()*180/np.pi
        report[side]={
            'maxKneeStepDegrees':round(float(delta.max()),2),
            'minSoleMm':round(float(sole.min()*1000),2),
            'supportClearanceMm':round(float(sole[support].max()*1000),2),
            'ankleDriftMm':round(float(np.ptp(forward[support])*1000),2),
            'heelLiftMm':round(float(sole.max()*1000),2)}
    report['airMm']=round(float(np.min(heights,axis=0).max()*1000),2)
    return report,sensors


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--sensors',action='store_true')
    parser.add_argument('--report')
    args=parser.parse_args()
    output={}
    soles={}
    for name in SOURCES:
        result,points=support(name)
        output[name]=result
        print(name,result,flush=True)
        soles[name]=points
        for side in ('L','R'):
            foot=result[side]
            assert foot['maxKneeStepDegrees']<17 and foot['minSoleMm']> -2
            assert foot['supportClearanceMm']<1.5 and foot['ankleDriftMm']<7
        assert 30<result['airMm']<43
    if args.sensors:
        (HERE/'soles.json').write_text('{\n'+',\n'.join(
            '  "'+name+'":'+json.dumps(v,separators=(',',':')) for name,v in soles.items())+'\n}\n',encoding='utf8')
    if args.report:
        with open(args.report,'w',encoding='utf8') as stream:
            json.dump(output,stream,ensure_ascii=False,indent=2)
