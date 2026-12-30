"""Read final GLB accessors and compare the original game assets. Python standard library."""
import json
import hashlib
import math
import struct
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
ASSETS = HERE.parents[2]/'game/assets'
SOURCES = {'supper-picnic':['Stove','StoveSoup'], 'supper-orchard':['FruitBucket','RestTrough'],
           'supper-kit':['DryingRack']}


def glb(path):
    b=path.read_bytes()
    magic,v,size,n,j=struct.unpack_from('<4s4I',b)
    assert magic==b'glTF' and v==2 and size==len(b) and j==0x4e4f534a
    return json.loads(b[20:20+n]),b,28+n


def reference_data():
    refs={}
    for src,names in SOURCES.items():
        doc,_,_=glb(ASSETS/(src+'.glb'))
        for node in doc['nodes']:
            if node['name'] not in names:
                continue
            p,=doc['meshes'][node['mesh']]['primitives']
            a=doc['accessors'][p['attributes']['POSITION']]
            refs[node['name']]=dict(bounds=[a['min'],a['max']],
                                    previous=doc['accessors'][p['indices']]['count']//3)
    assert len(refs)==5
    return refs


reference=reference_data()


def verify(path):
    doc,b,start=glb(path)
    pivot=json.loads((ASSETS/'supper-picnic.json').read_text(encoding='utf8'))['Stove']
    assert pivot['StoveSoup']=={'parent':'Stove','pivot':[0,0,.921]}
    assert len(doc['nodes'])==len(doc['meshes'])==len(reference)
    assert set(doc['scenes'][doc['scene']]['nodes'])==set(range(len(reference)))
    assert {n['name'] for n in doc['nodes']}==set(reference)
    assert len(doc['materials'])==1
    assert not doc.get('images') and not doc.get('animations')
    assert len(b)<=2_600_000
    def fetch(idx):
        acc=doc['accessors'][idx]
        v=doc['bufferViews'][acc['bufferView']]
        fmt='<'+{'VEC3':'3','VEC4':'4','SCALAR':'1'}[acc['type']]+{5126:'f',5123:'H',5125:'I'}[acc['componentType']]
        assert 'byteStride' not in v
        i=start+v.get('byteOffset',0)+acc.get('byteOffset',0)
        return list(struct.iter_unpack(fmt,b[i:i+struct.calcsize(fmt)*acc['count']]))
    meshes={}
    for o in doc['nodes']:
        name=o['name']
        assert not set(o)&{'translation','scale','matrix','rotation','children'}
        p,=doc['meshes'][o['mesh']]['primitives']
        assert p.get('mode',4)==4
        pts,normals,colors=[fetch(p['attributes'][k]) for k in ('POSITION','NORMAL','COLOR_0')]
        assert len(pts)==len(normals)==len(colors)
        assert all(math.isfinite(v) for pt in pts for v in pt)
        assert all(abs(math.hypot(*n)-1)<.001 for n in normals)
        assert all(0<=x<=1 for col in colors for x in col)
        idx=[v for v, in fetch(p['indices'])]
        assert len(idx)%3==0 and set(idx)==set(range(len(pts)))
        fingerprints=set()
        min_area=math.inf
        for i in range(0,len(idx),3):
            a,c,d=[pts[k] for k in idx[i:i+3]]
            fingerprints.add(tuple(sorted((a,c,d))))
            x,y,z=[t-r for t,r in zip(c,a)]
            u,v,w=[t-r for t,r in zip(d,a)]
            area=math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)/2
            assert area>1e-12,(name,i,a,c,d)
            min_area=min(area,min_area)
        assert len(fingerprints)==len(idx)//3,name
        bounds=[[fun(v) for v in zip(*pts)] for fun in (min,max)]
        err=max(abs(u-v) for r,s in zip(reference[name]['bounds'],bounds) for u,v in zip(r,s))
        assert err<.000001,(name,err)
        meshes[name]=dict(vertices=len(pts),triangles=len(fingerprints),previous=reference[name]['previous'],
                          bounds_gltf=bounds,max_error_m=err,min_area_m2=min_area)
    total=sum(r['triangles'] for r in meshes.values())
    assert total<=62000
    return dict(sha256=hashlib.sha256(b).hexdigest(),bytes=len(b),triangles=total,
                previous=sum(r['previous'] for r in meshes.values()),pivot_blender=pivot['StoveSoup'],
                meshes=meshes)


if __name__=='__main__':
    tmp=HERE.parents[1]/'node_modules/lantern-pantry'
    draft='--draft' in sys.argv
    report=verify((tmp if draft else ASSETS)/'valley-pantry.glb')
    print(json.dumps(report,indent=2))
    ((tmp if draft else HERE)/'audit.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8')
