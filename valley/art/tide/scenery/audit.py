"""Validate local inputs, packaged VST2 data and the rendered front/side views.
All generated PNG/JPEG evidence here is CPU rasterization, not Unity or device output.
"""
import csv
import hashlib
from collections import Counter
from inspect_views import *
from landforms import SKY

def sha256(file):
    h=hashlib.sha256()
    with file.open('rb') as stream:
        for chunk in iter(lambda:stream.read(4<<20),b''):
            h.update(chunk)
    return h.hexdigest()

def source_checks(archive,i,rehash):
    base=path(i)
    hashes={}
    for ext in ('spz','jpg','ply'):
        f=base.with_suffix('.'+ext)
        key=f.relative_to(IN.parent).as_posix()
        record=archive[key]
        expected=record['SHA256']
        assert f.stat().st_size==int(record['字节'])
        if rehash:assert sha256(f)==expected,key
        hashes[ext]=expected
    with gzip.open(base.with_suffix('.spz'),'rb') as fp:
        tag,ver,points,deg,shift,aa,_=struct.unpack('<4sIIBBBB',fp.read(16))
        assert (tag,ver,deg)==(b'NGSP',3,0)
    with base.with_suffix('.ply').open('rb') as fp:
        assert fp.readline().strip()==b'ply'
        assert fp.readline().strip()==b'format binary_little_endian 1.0'
        while True:
            row=fp.readline().decode('ascii').strip()
            if row.startswith('element vertex'): n=int(row.split()[-1])
            if row.startswith('element face'): count=int(row.split()[-1])
            if row=='end_header': break
            if not row: raise ValueError((i,'header'))
        pos=np.fromfile(fp,dtype='<f8',count=n*3).reshape(-1,3)
        face=np.fromfile(fp,dtype=[('n','u1'),('idx','<u4',3)],count=count)
        assert len(face)==count and np.all(face['n']==3) and np.max(face['idx'])<n and not fp.read(1)
        assert np.isfinite(pos).all()
    data=dict(source=f'世界_{i:03}',hashes=hashes,splats=points,ply_triangles=count,
              ply_extent=np.ptp(pos,axis=0).round(4).tolist())
    if i not in NEW:
        with np.load(CACHE/f'{i:03}.npz') as cap:
            assert cap['point_count']==points
            data.update(in_view=int(cap['used']),missing_fraction=float(cap['missing']))
    return data

def mobile_texture_bytes(width,height):
    result=0
    while True:
        result+=16*((width+5)//6)*((height+5)//6)
        if width==1 and height==1:return result
        width,height=max(1,width//2),max(1,height//2)

def check(i):
    path=OUT/f'v{i:03}.bytes'
    p,uv,tint,tri,texture=open_model(i)
    assert np.isfinite(p).all() and np.isfinite(uv).all()
    assert (np.abs(p[:,0])<.53).all() and p[:,1].min()>-.04 and p[:,1].max()<.75
    assert p[:,2].min()>-.05 and p[:,2].max()<.5
    assert set(np.unique(tint[:,3]))==({0} if i in NEW else {0,255})
    assert np.all(np.ptp(tint[tri,3],axis=1)==0)
    a,b,c=p[tri].transpose(1,0,2)
    assert np.all(np.linalg.norm(np.cross(b-a,c-a),axis=1)>0)
    assert len(np.unique(tri))==len(p) and len(tri)<11000
    assert np.ptp(p[:,2])>.18
    # RMS distance from the least-squares plane across the surface vertices.
    sample=p[tint[:,3]>0] if i not in NEW else p
    rms=float(np.linalg.svd(sample-sample.mean(axis=0),compute_uv=False)[-1]/np.sqrt(len(sample)))
    assert rms>.003,(i,rms)
    texture_bytes=0
    tex_hash=None
    source_bytes=path.stat().st_size
    if i not in NEW:
        f=OUT/(f'v{i:03}_light'+('.png' if i in SKY else '.jpg'))
        source_bytes+=f.stat().st_size
        tex_hash=sha256(f)
        h,w,n=texture.shape
        assert (w,h)==((1024,768) if i in KEY else (512,384)) and n==4
        texture_bytes=mobile_texture_bytes(w,h)
        assert texture[:,:,3].mean()>70 and np.std(texture[:,:,:3])>8
    else:
        assert not list(OUT.glob(f'v{i:03}_light.*'))
    geometry_bytes=24*len(p)+6*len(tri)
    fill=[]
    for yaw,pitch in [(0,3),(-17,12),(17,12)]:
        view,z=render((p,uv,tint,tri,texture),400,300,yaw,pitch,.165 if i in (72,95) else .28)
        fill.append(round(float(np.count_nonzero(z)/z.size),4))
        assert fill[-1]>.035
        assert np.std(np.asarray(view)[z>0])>6
    return dict(triangles=len(tri),vertices=len(p),minimum=p.min(0).round(5).tolist(),
                maximum=p.max(0).round(5).tolist(),depth_span=round(float(np.ptp(p[:,2])),4),
                plane_rms=round(rms,5),lit_texture_sha256=tex_hash,model_sha256=sha256(path),
                mesh_buffer_bytes=geometry_bytes,astc_texture_bytes=texture_bytes,
                input_bytes=source_bytes,coverage=fill)

def summary(items):
    result={}
    for k in ['triangles','vertices','input_bytes','mesh_buffer_bytes','astc_texture_bytes']:
        result[k]=sum(r[k] for r in items)
    result['count']=len(items)
    return result

def deliver(rehash):
    PROOF.mkdir(exist_ok=True,parents=True)
    with (IN.parent/'文件校验清单.csv').open(encoding='utf-8-sig') as stream:
        archive={row['相对路径']:row for row in csv.DictReader(stream)}
    with (ROOT/'Tide/景物表.tsv').open(encoding='utf-8-sig') as stream:
        places={int(row['编号']):row for row in csv.DictReader(stream,delimiter='\t') if row['素材类型']=='场景'}
    assert set(places)==set(range(1,98))==set(ORDER+NEW)
    assert {int(p.stem[1:]) for p in OUT.glob('v*.bytes')}==set(places)
    assert len([f for f in OUT.glob('v*_light.*') if f.suffix!='.meta'])==len(ORDER)
    rows=[]
    for i in sorted(places):
        spot=places[i]
        assert (spot['计划用途']=='重设')==(i in NEW)
        entry=dict(id=i,zone=spot['区域'],title=spot['名称'],purpose=spot['计划用途'],
                   source_mode='rebuilt' if i in NEW else 'directional',
                   priority=i in KEY,**source_checks(archive,i,rehash),**check(i))
        rows.append(entry)
    assert len(set(r['model_sha256'] for r in rows))==97
    assert len(set(r['lit_texture_sha256'] for r in rows if r['lit_texture_sha256']))==83
    totals=dict(all=summary(rows),key=summary([r for r in rows if r['priority']]),
                rebuilt=summary([r for r in rows if r['source_mode']=='rebuilt']),
                zones={zone:summary([r for r in rows if r['priority'] and r['zone']==zone]) for zone in dict.fromkeys(r['zone'] for r in rows)},
                samples=int(np.median([r['splats'] for r in rows])),
                min_rms=min(r['plane_rms'] for r in rows),max_triangles=max(r['triangles'] for r in rows),
                minimum_coverage=min(min(r['coverage']) for r in rows),rehash=rehash)
    (PROOF/'assets.json').write_text(json.dumps(dict(totals=totals,items=rows),indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
    with (PROOF/'景物分配.tsv').open('w',encoding='utf-8-sig',newline='') as fp:
        csvout=csv.writer(fp,delimiter='\t')
        csvout.writerow(['编号','区域','景物','底册用途','衍生方式','预定用途','三角面','实测包围盒高 / 宽度参数','实测 Z 跨度 / 宽度参数','工程输入字节'])
        for row in rows:
            i=row['id']
            usage='独立观景' if i not in KEY else ('室内与拱廊' if i in (97,17,14,18,34,83,91) else '临水低景' if i==95 else '户外远景')
            csvout.writerow([f'{i:03}',row['zone'],row['title'],row['purpose'],
                             '原创重搭' if i in NEW else '高斯视深网格和前景',usage,row['triangles'],
                             round(row['maximum'][1]-row['minimum'][1],4),row['depth_span'],row['input_bytes']])
    print(json.dumps(totals,indent=2,ensure_ascii=False))
    sheet(KEY,PROOF/'key-front.jpg')
    sheet(KEY,PROOF/'key-angle.jpg',side=True)
    sheet(NEW,PROOF/'rebuilt.jpg',side=True)
    ids=ORDER[len(KEY):]
    for j in range(0,len(ids),24):
        sheet(ids[j:j+24],PROOF/f'collection-{j//24+1}.jpg',cols=4,side=True,tile=356)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--rehash',action='store_true')
    deliver(parser.parse_args().rehash)
