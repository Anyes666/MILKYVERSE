"""Pose-space checks for hand props on the eight final game meshes.
Checks vertices and triangle centroids against authored head and coat profiles.
Run with -B. LANTERN_STAGE selects an isolated export for development.
"""
from pathlib import Path
import hashlib, json, os, sys
import numpy as np
from refined_art import ROOT, TRAVELLERS, Asset, tracks, duration, evaluate
sys.path.insert(0, str(ROOT/'valley/art/lantern'))
from travellers import Model, Tailoring
from faces import Skull
from heirlooms import SIDE

stage=os.environ.get('LANTERN_STAGE')
base=Path(stage) if stage else ROOT/'game/assets'
out=Path(stage) if stage else ROOT/'verification/valley/lantern/rig'
out.mkdir(parents=True,exist_ok=True)
def check(actor):
    src=base/f'party-{actor}.glb'
    a=Asset(src)
    joint=a.names['Keepsake']
    index=a.joints.index(joint)
    points=[]
    for p in a.g['meshes'][0]['primitives']:
        v,j,w=[a.read(p['attributes'][k]) for k in ('POSITION','JOINTS_0','WEIGHTS_0')]
        subset=(j[:,0]==index)&(w[:,0]>.999)
        triangles=a.read(p['indices']).reshape(-1,3)
        keep=subset[triangles]
        assert np.array_equal(keep.any(1),keep.all(1)),actor
        points.extend([v[subset],v[triangles[keep.all(1)]].mean(1)])
    pts=np.unique(np.vstack(points),axis=0)
    assert len(pts)>50
    head=a.names['Head']
    chest=a.names['Chest']
    hand=a.names['Hand.'+('L' if SIDE[actor]==1 else 'R')]
    m=Model(actor);sk=Skull(m);tailoring=Tailoring(m)
    home=np.r_[a.inverse[index][:3,3]*-1.,1.]
    grip=np.array([.190*SIDE[actor],.417,.231,1.])
    report={}
    for animation in a.g['animations']:
        name=animation['name']
        stream=tracks(a,animation)
        clip=duration(stream)
        n=int(round(clip*24))
        times=np.linspace(0,clip,n*2+1)
        world,_=evaluate(a,stream,times)
        def skin(i):return world[:,i]@a.inverse[a.joints.index(i)]
        prop=skin(joint)
        size=np.linalg.norm(prop[:,:3,0],axis=1)
        on=size>.01
        if not np.any(on):continue
        held=name in ('Idle','BubbleSpit','BellyChorus','Walk')
        assert held or actor=='dune',name
        headspace=np.linalg.inv(skin(head))@prop
        body=np.linalg.inv(skin(chest))@prop
        tip=(prop@home)[:,:3]
        pawn=(skin(hand)@grip)[:,:3]
        errors=np.linalg.norm(pawn-tip,axis=1)
        def coords(transform):
            return ((transform[:,:3,:3]@pts.T)+transform[:,:3,3,None]).transpose(1,0,2)
        worst=belly=0.
        low=10.
        count=0
        # Bound intermediate arrays even on long clips and dense ornaments.
        for f in range(0,len(times),16):
            group=np.arange(f,min(f+16,len(times)))
            group=group[on[group]]
            if not len(group):continue
            count+=len(group)
            x,y,z=coords(headspace[group])
            width,offset,depth=sk.section(y)
            active=(width>0)&(np.abs(x)<width)
            edge=np.sqrt(np.maximum(0,1-(x/width.clip(1e-7))**2))
            delta=np.minimum(offset+edge*(depth+sk.relief(x,y))-z,z-offset+edge*depth)
            worst=max(worst,float(np.max(np.where(active,delta,0))))
            x,y,z=coords(body[group])
            rx,rz=tailoring.radius(y)
            rho=np.hypot(x/rx,z/rz)
            overlap=np.where((y>.31)&(y<.63),(1-rho)*np.minimum(rx,rz),0)
            belly=max(belly,float(overlap.max()))
            low=min(low,float(coords(prop[group])[1].min()))
        report[name]=dict(evaluated=len(times),visible=count,headDepthMm=round(worst*1000,3),
            torsoDepthMm=round(belly*1000,3),minYmm=round(low*1000,2),
            maxGripOffsetMm=round(float(errors.max())*1000,3) if held and actor in ('dune','ember') else None)
    assert all(c in report for c in ('Idle','BubbleSpit','BellyChorus'))
    return dict(sha256=hashlib.sha256(src.read_bytes()).hexdigest(),samplesPerPose=len(pts),clips=report)
if __name__=='__main__':
    results={};issues=[]
    for actor in TRAVELLERS:
        row=results[actor]=check(actor)
        for name,clip in row['clips'].items():
            if (clip['headDepthMm']>.01 or clip['torsoDepthMm']>.01 or
                (clip['maxGripOffsetMm'] or 0)>4 or clip['minYmm']<0):
                issues.append([actor,name,clip])
                print('check',actor,name,clip,flush=True)
        print(actor,'visible samples',sum(c['visible'] for c in row['clips'].values()),flush=True)
    doc={'description':'Hand items, 48 Hz, vertices and triangle centroids against authored head and jacket cross-sections. Positive Y is above the local ground. Not a collision proof for every accessory.',
         'actors':results,'issues':issues}
    (out/'keepsakes.json').write_text(json.dumps(doc,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    if issues:raise SystemExit(1)
