"""Check real vertex and index buffers after GLB decode, including the shared plinth mesh."""
import json, math, subprocess, tempfile
from pathlib import Path
from vistas import shoot
from collections import Counter,defaultdict
from math import floor,ceil
from lantern_sky import ROOT,OUT,GAME,sha

def verify(src,world):
    raw=json.loads((src/'feet.json').read_text(encoding='utf-8'))
    g=world['grid']
    def ground(x,z):
        u=(x-g['x'])/g['step'];v=(z-g['z'])/g['step']
        i=max(0,min(g['nx']-2,floor(u)));j=max(0,min(g['nz']-2,floor(v)))
        u=max(0,min(1,u-i));v=max(0,min(1,v-j))
        a=i+g['nx']*j;h=g['heights']
        b,c=h[a+1],h[a+g['nx']]
        return (h[a]*(1-u-v)+b*u+c*v if u+v<1 else h[a+g['nx']+1]*(u+v-1)+b*(1-v)+c*(1-u))/100
    root=raw['roots']
    rows=root['rows']
    for mid in (False,True):
        block=[r for r in rows if r['middle']==mid]
        stats={k:sum(r[k] for r in block) for k in ('ground','skipped','changed','vertices','before','after')}
        peaks={k:max(r[k] for r in block) for k in ('peak','maxGap','peakError')}
        print('roots',mid,stats,peaks)
        assert len(block)==6 and stats['ground']>=1691 and stats['skipped']>=10
        assert stats['before']>0 and stats['after']==0 and stats['changed']==0 and peaks['peakError']<.0001
    root['method']='WebGL2 transform feedback on near/mid GLB vertices at local y <= -2 cm using production shader, packed heights and instance matrices. Rule grid checked independently. Rock crown and out-of-bounds trees must not move.'
    feet=raw['feet']
    piers=[p for p in feet if p['gap']>=.014]
    verts,tri=raw['piers']['vertices'],raw['piers']['indices']
    assert all(math.isfinite(n) for v in verts for n in v)
    assert min(tri)==0 and max(tri)==len(verts)-1
    caps=defaultdict(list)
    for i in range(0,len(tri),3):
        a,b,c=[verts[tri[i+k]] for k in range(3)]
        if not a[1]==b[1]==c[1]:continue
        for x in range(floor(min(a[0],b[0],c[0])),floor(max(a[0],b[0],c[0]))+1):
            for z in range(floor(min(a[2],b[2],c[2])),floor(max(a[2],b[2],c[2]))+1):
                caps[x,z].append((a,b,c))
    def supported(x,y,z):
        for a,b,c in caps[floor(x),floor(z)]:
            if not -.0065<a[1]-y<.0075:continue
            ds=[(x-m[0])*(n[2]-m[2])-(z-m[2])*(n[0]-m[0]) for m,n in [(a,b),(b,c),(c,a)]]
            if max(ds)<.000008 or min(ds)>-.000008:return True
        return False
    # Construction materials deliberately below the feet are buried. The
    # contact surface of the ferry and the ford is the water, not the bed.
    ungraded={'FordStone','MeadowRail','FestivalOar','SnowLook'}
    toes=lifted=0;bare=[];gaps=[];by_kind=Counter()
    for house in raw['buildings']:
        if house['kind'] in ungraded:continue
        by_kind[house['kind']]+=1
        for x,y,z in house['toes']:
            gap=y-ground(x,z);gaps.append(gap);toes+=1
            if gap<.014:continue
            lifted+=1
            if supported(x,y,z):continue
            bare.append([house['kind'],x,y,z,gap])
    low=[]
    for foot in piers:
        x,z=foot['x'],foot['z']
        box=foot['halfU']+foot['halfV']+.27
        ring=[(u,y,v) for u,y,v in verts if abs(y-foot['bottom'])<.000012 and abs(x-u)<box and abs(z-v)<box]
        assert len(ring)>=8,(foot,len(ring))
        low.extend(ground(u,v)-y for u,y,v in ring)
        assert supported(x,foot['level'],z)
    print('bases',sum(by_kind.values()),'feet',len(feet),'piers',len(piers),'vertices',toes,
          'supported',lifted-len(bare),'unsupported',len(bare),'lowest embed',min(low),'highest',max(gaps))
    if bare:print(Counter(a[0] for a in bare),sorted(bare,key=lambda b:-b[4])[:6])
    moves={(k,x,z):(u,v,y) for k,x,z,u,v,y in raw['beds']}
    assert len(moves)==len(raw['beds'])
    blooms=[q for q in world['props'] if q['k'].startswith('Flowers')]
    longest=0;misplaced=[]
    for p in blooms:
        x,z,y=moves.get((p['k'],p['x'],p['z']),(p['x'],p['z'],p['y']))
        dist=math.hypot(x-p['x'],z-p['z']);longest=max(dist,longest)
        if dist>0:assert abs(ground(x,z)-y)<.0001
        for f in feet:
            if f['kind']=='MilkTree':continue
            dx=x-f['x'];dz=z-f['z'];c=math.cos(f['a']);s=math.sin(f['a'])
            u=max(0,abs(dx*c-dz*s)-f['halfU']);v=max(0,abs(dx*s+dz*c)-f['halfV'])
            if math.hypot(u,v)<p['s']*.84+.068-.00001:
                misplaced.append([p['k'],x,z,f['kind']])
    print('beds',len(blooms),len(moves),longest,len(misplaced),misplaced[:3])
    assert len(raw['buildings'])==sum(p['k']!='LeafTile' for p in world['village'])
    assert not bare and lifted>0 and min(low)>0 and not misplaced
    assert len(piers)<len(feet) and 0<len(moves)<len(blooms) and longest<2.56
    def summary(a):
        return dict(minimum=min(a),maximum=max(a),n=len(a))
    views=json.loads((src/'vistas.json').read_text(encoding='utf8'))
    return dict(javascript=sha(GAME),layout=sha(ROOT/'game/assets/valley.json'),vistasBundle=views['testBundleSha256'],
        method='Babylon decoded world-space lowest vertices within 6 mm of the local minimum. Compare against the two heightfield triangles and horizontal support triangles. Test floor protrusions of at least 14 mm. Sample the base rim vertices for burial. Flower test uses conservative bounding circles against oriented support boxes.',
        exclusions=['FordStone (ford)','MeadowRail (rails)','FestivalOar (boat)','SnowLook (separate level plate test)','MilkTree excluded only from flower clearance'],
        roots=root,decoded=len(raw['buildings']),checked=sum(by_kind.values()),byModel=dict(by_kind),feet=len(feet),piers=len(piers),triangles=len(tri)//3,
        toeClearanceM=summary(gaps),raisedToes=lifted,uncovered=bare,bottomEmbedM=summary(low),
        flowers=len(blooms),relocated=len(moves),maxRelocationM=longest,overlaps=misplaced)

if __name__=='__main__':
    world=json.loads((ROOT/'game/assets/valley.json').read_text(encoding='utf8'))
    with tempfile.TemporaryDirectory(dir=ROOT/'valley/node_modules',prefix='foundation-test-') as temp:
        folder=Path(temp)
        bundle=folder/'foundation.js'
        subprocess.run(['node','tests/vistas.mjs',str(bundle)],cwd=ROOT/'valley',check=True)
        shoot(folder,bundle,['contact'],'high',1280)
        result=verify(folder,world)
    dest=OUT/'world'/'footings.json'
    dest.parent.mkdir(parents=True,exist_ok=True)
    dest.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
