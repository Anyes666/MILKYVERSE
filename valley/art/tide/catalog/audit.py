"""Verify the local source ledger, runtime binary contract and Babylon smoke test."""
from pathlib import Path
from io import BytesIO
import hashlib,csv,json
import numpy as np
from PIL import Image
from sources import FILES,SRC,REPORT,OUT,CACHE
from compact import load
from motion import HEAD, HEIGHT
from resident import HEIGHTS

def art_index():
    # Reuse the project's names and planning zones, keyed by the exact source path.
    from re import finditer
    html=(SRC.parent/'docs/体验优先/素材图册.html').read_text(encoding='utf-8')
    lookup={}
    for match in finditer(r'\{\s*"code":',html):
        item,_=json.JSONDecoder().raw_decode(html[match.start():])
        path=item.get('src','')
        if path.startswith('../../角色资产/') and path.endswith('.glb'):
            lookup[path.removeprefix('../../角色资产/')]=item
    assert len(lookup)==75
    return lookup

ART=art_index()
def digest(file):
    sha=hashlib.sha256()
    with file.open('rb') as f:
        for block in iter(lambda:f.read(2**20),b''):
            sha.update(block)
    return sha.hexdigest()

def inspect(key,entry,test):
    raw=FILES[key]
    assert raw.stat().st_size==int(entry['字节'])
    sha=digest(raw)
    assert sha==entry['SHA256']
    original,_,_=load(raw)
    src_triangles=sum(original['accessors'][p['indices']]['count']//3 for m in original['meshes'] for p in m['primitives'])
    path=OUT/f'{key}.glb'
    runtime=digest(path)
    assert sha!=runtime and path.stat().st_size<raw.stat().st_size
    doc,view,array=load(path)
    assert 'uri' not in doc['buffers'][0] and len(doc['buffers'])==1
    assert all(len(doc[attr])==1 for attr in ['meshes','skins','materials'])
    assert len(doc['meshes'][0]['primitives'])==1
    prim=doc['meshes'][0]['primitives'][0]
    att=prim['attributes']
    bones=len(doc['skins'][0]['joints'])
    vertices=doc['accessors'][att['POSITION']]['count']
    assert vertices==test['vertices'] and vertices<65535
    p,n,w,j=(array(att[k]) for k in ('POSITION','NORMAL','WEIGHTS_0','JOINTS_0'))
    assert all(len(value)==vertices for value in (p,n,w,j))
    assert np.isfinite(p).all() and np.isfinite(w).all()
    assert abs(np.linalg.norm(n,axis=1)-1).max()<.0001
    assert j.max()<bones and w.min()>=0
    total=255 if w.dtype==np.uint8 else 1.
    assert abs(w.sum(1)/total-1.).max()<.0001
    ix=array(prim['indices']).ravel()
    assert ix.max()<vertices and len(ix)%3==0
    triangles=len(ix)//3
    assert triangles==test['triangles'] and triangles<=24000
    tex=[]
    for source in doc.get('images',[]):
        assert 'uri' not in source
        with Image.open(BytesIO(view(source['bufferView']))) as image:
            image.load()
            assert image.mode=='RGB' and max(image.size)<=1024
            tex.append('x'.join(map(str,image.size)))
    if key!=2005:
        assert len(tex)==1 and 'TEXCOORD_0' in att and np.isfinite(array(att['TEXCOORD_0'])).all()
    else:
        assert not tex and 'COLOR_0' in att
    clips={}
    for clip in doc['animations']:
        times=[]
        targets=set()
        for channel in clip['channels']:
            t=channel['target']
            idx=t['node']
            assert idx<len(doc['nodes']) and (idx,t['path']) not in targets
            targets.add((idx,t['path']))
            sampler=clip['samplers'][channel['sampler']]
            ticks=array(sampler['input']).ravel()
            frames=array(sampler['output'])
            assert len(frames)==len(ticks)>1 and np.all(np.diff(ticks)>0)
            assert np.isfinite(frames).all() and np.isfinite(ticks).all()
            if t['path']=='rotation':
                assert np.max(abs(np.linalg.norm(frames,axis=1)-1))<.0001
            times.append(float(ticks[-1]))
        assert clip['name'] not in clips and max(times)>0
        clips[clip['name']]=round(max(times),4)
    assert set(test['clips'])==set(clips) and min(test['clips'].values())>0
    assert {a['name'] for a in original.get('animations',[])}.issubset(clips)
    if key>=2000:
        assert bones==len(original['skins'][0]['joints'])
    extent=(np.ptp(np.asarray(test['bounds']),axis=0) if key>=2000 else np.ptp(p,axis=0)).astype(float)
    target=HEIGHTS[key-2001] if key>=2000 else HEIGHT[key]
    assert abs(extent[2 if key==1896 else 1]-target)<.001
    patches=int(np.load(CACHE/f'{key}.npz')['patches']) if key<2000 else 0
    art=ART[raw.relative_to(SRC).as_posix()]
    return dict(id=key,name=art['name'],plannedZone=art['zone'],plannedRole=art['use'],source=raw.relative_to(SRC).as_posix(),
                sourceSHA256=sha,sourceBytes=raw.stat().st_size,sourceTriangles=src_triangles,
                file=path.name,sha256=runtime,bytes=path.stat().st_size,triangles=triangles,vertices=vertices,
                skinJoints=bones,texture=','.join(tex) or 'COLOR_0',seamFaces=patches,
                correctedYawDegrees=HEAD.get(key,0),runtimeYawDegrees=0,
                dimensions=extent.round(4).tolist(),dimensionPose='idle0' if key>=2000 else 'bind',
                clips=clips,license='仅限本机测试，作者、商用、改作与分发许可未核实')

def audit():
    with (SRC/'文件校验清单.csv').open(encoding='utf-8-sig',newline='') as f:
        entries={r['相对路径']:r for r in csv.DictReader(f)}
    engine={int(Path(r['file']).stem):r for r in json.loads((REPORT/'babylon.json').read_text(encoding='utf-8'))}
    assert set(engine)==set(FILES)=={int(p.stem) for p in OUT.glob('*.glb')}
    result=[]
    for key in sorted(FILES):
        print(key,flush=True)
        result.append(inspect(key,entries[FILES[key].relative_to(SRC).as_posix()],engine[key]))
    assert len(set(r['sha256'] for r in result))==75
    (REPORT/'catalog.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
    with (REPORT/'catalog.csv').open('w',encoding='utf-8-sig',newline='') as f:
        out=csv.writer(f)
        out.writerow('编号 名称 图册建议区域 图册建议用途 GLB 原件 宽米 高米 深米 尺寸基准 运行偏航度 原面数 运行面数 顶点数 骨骼数 贴图 接缝重采样面数 字节 动作秒数 许可'.split())
        for r in result:
            out.writerow([r['id'],r['name'],r['plannedZone'],r['plannedRole'],r['file'],r['source'],*r['dimensions'],r['dimensionPose'],0,r['sourceTriangles'],
                          r['triangles'],r['vertices'],r['skinJoints'],r['texture'],r['seamFaces'],r['bytes'],
                          ' / '.join(f'{k} {v:g}' for k,v in r['clips'].items()),r['license']])
    print({k:sum(x[k] for x in result) for k in ('sourceBytes','bytes','sourceTriangles','triangles','vertices','seamFaces')})
    print('clips',sum(len(x['clips']) for x in result))

if __name__=='__main__':
    audit()

