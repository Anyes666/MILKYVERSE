"""Split the queen's gloved palm and robin in the release close-up.
Store a reversible index mask and the two seams, with no second texture.
Run after baking party-serenna.glb. The rig, texture and original stay intact.
"""
import hashlib, io, json, struct
from collections import defaultdict
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components, maximum_flow, breadth_first_order
from prepare import ASSETS


def read_hand():
    original = (ASSETS / 'party-serenna.glb').read_bytes()
    n, = struct.unpack_from('<I', original, 12)
    data = json.loads(original[20:20+n])
    raw = memoryview(original)[28+n:]
    def stream(key):
        view = data['bufferViews'][key]
        start = view.get('byteOffset', 0)
        return raw[start:start+view['byteLength']]
    def array(index):
        a = data['accessors'][index]
        by_type = {5121:'u1', 5123:'<u2', 5125:'<u4', 5126:'<f4'}
        row = np.frombuffer(stream(a['bufferView']), by_type[a['componentType']], offset=a.get('byteOffset', 0))
        return row.reshape(a['count'], -1)
    m = data['meshes'][0]['primitives'][0]
    names = [data['nodes'][i]['name'] for i in data['skins'][0]['joints']]
    def vertex(key):
        return array(m['attributes'][key])
    weights = vertex('WEIGHTS_0')
    w = (weights * (vertex('JOINTS_0') == names.index('Robin'))).sum(1)
    image = np.asarray(Image.open(io.BytesIO(stream(data['images'][0]['bufferView']))))
    return original, vertex('POSITION')*1000, array(m['indices']).reshape(-1,3), w, vertex('TEXCOORD_0'), image


def separate(p, tri, weights, uv, image):
    # Reconnect the UV islands before finding the closed forearm component.
    pts, inverse = np.unique(p.round(3), axis=0, return_inverse=True)
    vertices = inverse[tri].reshape(tri.shape)
    start, stop = vertices.ravel(), np.roll(vertices,-1,axis=1).ravel()
    adjacency = coo_matrix((np.ones(len(start),'B'),(start,stop)),(len(pts),)*2)
    group = connected_components(adjacency, directed=False)[1][inverse]
    section = np.flatnonzero(group[tri[:,0]] == group[np.argmax(weights)])
    faces = tri[section]
    x,y,z = p[faces].mean(1).T
    iuv = np.rint(uv[faces].mean(1)*(np.array(image.shape[1::-1])-1)).astype(int)
    color = image[iuv[:,1],iuv[:,0]].astype(float)
    red = color[:,0]
    # These distances are millimetres in bind space. Dark glove, pale belly,
    # warm back. The beak and eye are dark seeds on the far side of the seam.
    y0 = 801+.31*abs(x-51)
    score = np.minimum.reduce([(red-57)*.66,(y-y0+3)*1.37,((z-53)+.31*(x-40))*1.6,(99-x)*1.4])
    score = np.maximum(score,np.minimum((y-819)*1.42,(98-x)*1.41))
    score[(x<31)&(y>825)] = 25
    score[(x<85)&(y>=817)&(z>=55)] = 35
    score[(x>86)&(y<810)] = -45
    score[(red<35)&(y<810)] = -32
    pair, edges = {}, []
    for index, face in enumerate(vertices[section]):
        for first,second in zip(face, np.roll(face,-1)):
            key = tuple(sorted((first,second)))
            if key in pair:
                edges.append((index,pair.pop(key),*key))
            else:
                pair[key] = index
    assert not pair
    a,b,l,r = np.array(edges).T
    contrast = np.linalg.norm(color[a]-color[b],axis=1)
    length = np.linalg.norm(pts[l]-pts[r],axis=1)
    cost = 12*(np.minimum(length,10)/4+.7)*(.235+.765*np.exp(-.021*contrast))
    n = len(section)
    face = np.arange(n)
    source = np.full(n,n)
    capacity = np.r_[cost,cost,np.maximum(score,0),np.maximum(-score,0)]
    flow_graph = coo_matrix((np.rint(capacity*50).astype(int),(np.r_[a,b,source,face],
                      np.r_[b,a,face,source+1])),shape=(n+2,n+2)).tocsr()
    residual = flow_graph - maximum_flow(flow_graph,n,n+1).flow
    residual.eliminate_zeros()
    bird = np.isin(face,breadth_first_order(residual,n,directed=True,return_predecessors=False))
    # A cap per contact, at the index of the welded vertices on each side.
    cuts = bird[a]!=bird[b]
    border = defaultdict(list)
    for u,v in zip(l[cuts],r[cuts]):
        border[u].append(v)
        border[v].append(u)
    assert all(len(q)==2 for q in border.values())
    visits = set()
    loops = []
    for start in sorted(border):
        if start in visits:
            continue
        walk = [start]
        visits.add(start)
        while nexts:=[k for k in border[walk[-1]] if k not in visits]:
            walk.append(nexts[0])
            visits.add(walk[-1])
        assert start in border[walk[-1]]
        loops.append(pts[walk].round(2).astype(float).round(2).tolist())
    assert 295<bird.sum()<470 and sorted(map(len,loops))==[4,10]
    return section[bird].tolist(), loops


if __name__=='__main__':
    original, positions, faces, weights, uv, texture = read_hand()
    pieces, seams = separate(positions,faces,weights,uv,texture)
    out = dict(source=hashlib.sha256(original).hexdigest(),count=len(faces),pieces=pieces,
               seams=seams,sample=positions[faces[pieces[0]]].mean(0).astype(float).round(3).tolist())
    path = Path(__file__).with_name('robin.json')
    path.write_text(json.dumps(out,separators=(',',':'))+'\n',encoding='utf8',newline='\n')
    print(len(pieces),'triangles. Seam lengths',list(map(len,seams)),path.name)
