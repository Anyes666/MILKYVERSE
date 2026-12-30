"""Compare original samples to the rigged face at rest, in authoring space.

This check estimates distance to the local triangle surface, not identity
or an end user's judgement of the turntable. Candidate triangles are the
nearest 40 by centre. Use exactly the same original sample in both runs.
"""
from pathlib import Path
from hashlib import sha256
import io,json,numpy as np,sys,argparse
from scipy.spatial import cKDTree
from PIL import Image
base=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(base/'art/starfall'))
from prepare import load,ASSETS,source
from contour import FACES,dot


def game(path):
    d,v,a=load(path)
    m=d['meshes'][0]['primitives'][0]
    p,n,uv=[a(m['attributes'][k]) for k in ('POSITION','NORMAL','TEXCOORD_0')]
    j,w=[np.frombuffer(v(d['accessors'][m['attributes'][k]]['bufferView']),
                       dtype=np.uint8 if k=='JOINTS_0' else '<u2').reshape(-1,4)
         for k in ('JOINTS_0','WEIGHTS_0')]
    head=[d['nodes'][i]['name'] for i in d['skins'][0]['joints']].index('Head')
    assert np.all(w.sum(axis=1)==65535)
    return p.astype(float)*1000,n,uv,(w*(j==head)).sum(1)/65535,a(m['indices']).reshape(-1,3),d


def region(key,p):
    X,Y,W,H,F,_=FACES[key]
    return ((p-[X,Y,F])/[W,H,W]).T


def source_points(key,before):
    file=source(key)
    d,v,a=load(file);m=d['meshes'][0]['primitives'][0]
    p,n,uv=[a(m['attributes'][k]) for k in ('POSITION','NORMAL','TEXCOORD_0')]
    p=p.astype(float)*1000
    if key=='eve':
        angle=np.deg2rad(11.)
        yaw=np.array([[np.cos(angle),0,np.sin(angle)],[0,1,0],[-np.sin(angle),0,np.cos(angle)]])
        p=p@yaw
        n=n@yaw
    fitted,normal,tex,weights=before[:4]
    x,y,z=region(key,fitted)
    face=(abs(x)<.94)&(y>-.986)&(y<.11)&(z>-.16)&(z<1.24)&(weights>.98)&(normal[:,2]>.15)
    ids=np.where(face)[0]
    # Recover the centre used when moving the selected root to the origin.
    # UV pairs are retained from the original, even along atlas boundaries.
    by=np.ascontiguousarray(uv).view('<u8').ravel()
    ix=np.argsort(by)
    use=np.ascontiguousarray(tex[ids]).view('<u8').ravel()
    raw=ix[np.searchsorted(by,use,sorter=ix)%len(ix)]
    ok=by[raw]==use
    delta=p[raw[ok]]-fitted[ids[ok]]
    assert len(delta)>60,(key,len(delta))
    offset=np.median(delta,axis=0)
    err=np.linalg.norm(delta-offset,axis=1)
    assert np.median(err)<.45,(key,offset,np.quantile(err,[.5,.9]))
    p-=offset
    x,y,z=region(key,p)
    take=(abs(x)<.965)&(y>-1.16)&(y<.183)&(z>-.16)&(z<1.17)&(n[:,2]>-.18)
    candidates=np.flatnonzero(take)
    # Prefer warm cheek/chin pixels over eyelashes, headpieces and fringe.
    slot=d['materials'][m.get('material',0)]['pbrMetallicRoughness']['baseColorTexture']['index']
    image=d['textures'][slot]['source']
    with Image.open(io.BytesIO(v(d['images'][image]['bufferView']))) as skin:
        u,h=skin.size
        coords=(uv[candidates]*[u,h]).astype(int)
        r,g,b=np.array([skin.getpixel((x%u,y%h))[:3] for x,y in coords],float).T
    skin=(r>=171)&(r>g+4)&(r>b-4)&(g>105)&(abs(g-b)<52)
    pts=np.unique(p[candidates[skin]],axis=0)
    if len(pts)>18000:pts=pts[np.linspace(0,len(pts)-1,18000).round().astype(int)]
    assert len(pts)>100,key
    return pts,{'original':sha256(file.read_bytes()).hexdigest(),'uvPairs':len(delta),
                'centre':offset.tolist(),'medianOffsetError':round(float(np.median(err)),5),
                'points':len(pts)}


def distance_to_triangles(key,points,mesh):
    xyz,n,uv,w,f,_=mesh
    x,y,z=region(key,xyz)
    selection=(abs(x)<1.42)&(y>-1.77)&(y<.74)&(z>-.98)&(z<1.83)
    faces=xyz[f[selection[f].any(1)]]
    tree=cKDTree(faces.mean(axis=1))
    result=[]
    for block in np.array_split(points,1+len(points)//640):
        _,ix=tree.query(block,40)
        a,b,c=faces[ix].reshape(-1,3,3).transpose(1,0,2)
        p=block.repeat(40,axis=0)
        normal=np.cross(b-a,c-a)
        sq=dot(normal,normal)
        best=np.full(len(p),np.inf)
        inside=np.ones(len(p),dtype=bool)
        for start,stop in ((a,b),(b,c),(c,a)):
            l,rel=stop-start,p-start
            inside&=dot(np.cross(l,rel),normal)>=-1e-10
            t=np.clip(dot(l,rel)/np.maximum(1.e-20,dot(l,l)),0,1)
            diff=rel-t[:,None]*l
            best=np.minimum(best,dot(diff,diff))
        projected=dot(normal,p-a)**2/np.maximum(1.e-20,sq)
        best=np.where(inside&(sq>1.e-16),np.minimum(best,projected),best)
        result.append(np.sqrt(best.reshape(-1,40).min(axis=1)))
    return np.concatenate(result)


def compare(key,old,new):
    a,b=game(old),game(new)
    for i in [0,2,3]:assert np.array_equal(b[i][:len(a[i])],a[i]),(key,i)
    for k in ('animations','skins','nodes','images','materials'):
        assert a[-1][k]==b[-1][k],(key,k)
    old_file,old_chunk,_=load(old)
    new_file,new_chunk,_=load(new)
    # Byte-compare the skeleton, all animation curves and every texture.
    changed_views={old_file['accessors'][i]['bufferView'] for i in range(1,7)}
    for i in range(len(old_file['bufferViews'])):
        if i not in changed_views:assert old_chunk(i)==new_chunk(i),(key,i)
    points,stats=source_points(key,a)
    stats['inputs']=[sha256(p.read_bytes()).hexdigest() for p in (old,new)]
    stats['triangles']=[len(item[4]) for item in (a,b)]
    e0=distance_to_triangles(key,points,a)
    e1=distance_to_triangles(key,points,b)
    def errors(d):
        return {k:round(float(v),5) for k,v in zip(('mean','median','p95','p99','max'),
             (np.mean(d),*np.quantile(d,[.5,.95,.99]),d.max()))}
    _,y,_=region(key,points)
    for label,pick in [('face',np.ones(len(y),dtype=bool)),('lower',y<-.41)]:
        stats[label]=[errors(d[pick]) for d in (e0,e1)]
    stats['meanChangeMm']=round(float(np.mean(e1-e0)),6)
    return stats


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('candidate',type=Path)
    parser.add_argument('keys',nargs='*')
    parser.add_argument('--baseline',type=Path,default=ASSETS)
    parser.add_argument('--out',type=Path,required=True)
    o=parser.parse_args()
    data={}
    for k in o.keys or FACES:
        name='party-'+k+'.glb'
        r=compare(k,o.baseline/name,o.candidate/name)
        data[k]=r
        print(k,r['points'],r['triangles'],'mean',*[j['mean'] for j in r['face']],
              'lower',*[j['mean'] for j in r['lower']],'p95',*[j['p95'] for j in r['face']],flush=True)
        o.out.write_text(json.dumps(data,indent=2)+'\n',encoding='utf8')
