"""雾岛栞 · detached sweater sleeves, pleated skirt and shy hairpin gesture.

Measurements are in thousandths of the original glTF coordinate system.
"""
import math

import numpy as np
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial.transform import Rotation

from peach import graph_cut


SIDES = (('L', 1), ('R', -1))


def _cut(p, faces, rgb):
    # A narrow valley runs between the sweater and the cuffs. The two
    # index fingers are also joined to the tails of the orange bow.
    points, ids = np.unique(p, axis=0, return_inverse=True)
    surf = ids.ravel()[faces]
    x, y, z = p[faces].mean(1).T
    X = abs(x-2)
    depth = np.interp(y, [722, 750, 790, 818, 840, 863, 884, 895],
                          [66, 65, 83, 102, 112, 117, 132, 157])
    depth += np.clip(76-X, 0, 38)*.30*np.clip((826-y)/28, 0, 1)
    edge = np.interp(y, [730, 751, 789, 813, 863], [122, 115, 88, 67, 52])
    mid = np.interp(y, [752, 770, 780, 800, 815, 830, 875, 885],
                        [64, 49, 39, 28, 22, 17, 7, 16])
    r, g, b = rgb[faces].mean(1).T
    color = np.minimum((r-.61)*70, (g-.53)*75)
    d = np.minimum.reduce([X-mid, edge-X, z-depth, y-723, 896-y, color])
    # Avoid the outer embroidered edge of the cape and the tails of the bow.
    d = np.minimum(d, np.where(y>845, (b-.52)*55, (b-.60)*90))
    d = np.minimum(d, np.where((X>80)&(y<780), 116-z, 99.))
    d = np.minimum(d, np.where((X>73)&(y<811), (b-g+.095)*140, 99.))
    d = np.minimum(d, np.where((X<29)&(y>864), (b-.64)*85, 99.))
    # Fingers wrap around the bow; only their undersides are attached.
    front = np.interp(y,[814,840,862,881,891,897],[112,113,117,136,141,169])
    tip = np.minimum.reduce([z-front, X-4., y-822, 898-y, 60-X])
    d = np.maximum(d, tip)
    index = (X>18)&(X<47)&(y>888)&(y<914)&(z>123)
    d[index] = np.maximum(d[index],(b[index]-.56)*115)
    d[(X<6)|(y>914)] = -500
    d[(X>40)&(y>829)&(z<117)] = -60.
    u, w = surf.ravel(), surf[:,[1,2,0]].ravel()
    key = np.minimum(u,w).astype('int64')*len(points)+np.maximum(u,w)
    i,j = np.argsort(key).reshape(-1,2).T
    assert (key[i] == key[j]).all()
    normal = np.cross(p[faces[:,1]]-p[faces[:,0]], p[faces[:,2]]-p[faces[:,0]])
    normal /= np.linalg.norm(normal, axis=1, keepdims=True).clip(min=1e-5)
    fold = np.linalg.norm(normal[i//3]-normal[j//3], axis=1)
    cost = np.linalg.norm(points[u[i]]-points[w[i]], axis=1)*2/(.52+fold)
    cost[(u[i] != w[j]) | (w[i] != u[j])] = 1e4
    moving = graph_cut(d, i//3, j//3, cost)
    cut = moving[i//3] != moving[j//3]
    edges = np.where(moving[i//3], i, j)[cut]
    # The left corner of the cape also has a narrow bridge to the skirt.
    lo = np.where((x<85)|(y<500)|(y>810),-1000.,np.where((x>173)&(y<702),1000.,0.))
    cape = graph_cut(lo, i//3, j//3, cost)
    seam = (cape[i//3] != cape[j//3]) & (y[i//3]<680)
    e = np.where(cape[i//3], i, j)[seam]
    return points, ((moving, u[edges], w[edges]), (cape, u[e], w[e]))


def _lining(q, arm, outer):
    # Pair the two long edges by arclength. Round off the hidden half of
    # the knitted sleeve, keeping the boundary and the finger tips intact.
    length = len(q)
    longitudinal = q[:,1]-.53*abs(q[:,0]-2)+.18*q[:,2]
    q = np.roll(q, -longitudinal.argmin(), 0)
    end = np.argmax(q[:,1]-.53*abs(q[:,0]-2)+.18*q[:,2])
    dist = np.r_[0., np.cumsum(np.linalg.norm(q[1:]-q[:-1], axis=1))]
    dist[:end] /= dist[end]
    dist[end:] = 1+(dist[end:]-dist[end])/(dist[-1]+np.linalg.norm(q[-1]-q[0])-dist[end])
    opposite = np.column_stack([np.interp(2-dist, np.r_[dist, 2], np.r_[a, a[0]]) for a in q.T])
    middle = (q+opposite)*.5
    for _ in range(4):
        middle = .5*middle+.25*(np.roll(middle,1,0)+np.roll(middle,-1,0))
    rings = [q]
    radius = np.linalg.norm(q-middle, axis=1)
    for a in np.linspace(.15, .85, 5):
        row = (1-a)*q+a*middle
        offset = np.sin(a*math.pi*.5)*radius
        if arm:
            row[:,2] += (-.80 if outer else .16)*offset
            row[:,0] += np.sign(q[:,0])*np.clip((800-row[:,1])/35,0,1)*(.37 if outer else -.06)*offset
        else:
            row[:,0] += (.73 if outer else -.34)*offset
        rings.append(row)
    # The final inner contour is sewn across its diameter. Retain opposite
    # winding on the two patches, so recomputed normals also work from below.
    ids = np.arange((len(rings)-1)*length)
    nxt = ids-ids%length+(ids+1)%length
    tri = [np.c_[nxt, ids, ids+length], np.c_[nxt, ids+length, nxt+length]]
    left, right = 0, length-1
    strip = []
    while left+1 < right:
        if dist[left+1]<2-dist[right-1]:
            strip.append((left+1,left,right))
            left += 1
        else:
            strip.append((right-1,left,right))
            right -= 1
    tri.append(np.array(strip)+len(ids))
    surface = np.vstack(tri)
    return np.vstack(rings), surface if outer else surface[:,::-1]


def _elbow(s):
    # Recover the portion of the knitted upper sleeve inside the cloak.
    # A rounded elbow extends past the cut in all forearm orientations.
    profile = [(724,1),(726,11),(731,19),(739,25),(750,27),(765,27),
               (783,26),(805,26),(828,25),(858,24),(875,14),(882,1)]
    angle = np.arange(24)*math.tau/24
    points = []
    for height,radius in profile:
        t = np.clip((height-750)/125,0.,1.)
        radius *= 1-.34*_step(742,779,height)
        points.append(np.column_stack((2+s*(105-t*14)+radius*np.cos(angle),
                      np.full(24,height),70-49*t+radius*np.sin(angle)-14*_step(744,787,height))))
    i = np.arange((len(profile)-1)*24)
    j = i-i%24+(i+1)%24
    first = np.arange(1,23)
    last = 24*(len(profile)-1)
    fan = np.c_[first*0,first,first+1]
    return np.vstack(points),np.vstack((np.c_[i,i+24,j],np.c_[j,i+24,j+24],fan,fan[:,::-1]+last))


def _bib(blue,gold,velvet):
    # The imported hand/bow contacts obscure most of the sweater. Continue
    # its narrow ribbing down to the belt and the folded blue inset up to
    # the bow, in chest space. The original bow and piping stay in front.
    pieces = []
    def sheet(x,y,z,tex):
        pos = np.stack((x+2,y,z),axis=-1).reshape(-1,3)
        rows,cols = x.shape
        i = np.arange(rows*cols).reshape(rows,cols)[:-1,:-1].ravel()
        f = np.vstack((np.c_[i,i+1,i+cols],np.c_[i+cols,i+1,i+1+cols]))
        coords = np.broadcast_to(tex,(len(pos),2))
        pieces.append((pos,f,coords,np.zeros_like(pos),4))
    x,y = np.meshgrid(np.arange(-66.,67,1.5),np.linspace(745,898,20))
    # Sample only the intact central strip of the sweater's atlas island.
    width = 1-.23*_step(776,887,y)
    x *= width
    t = np.abs((x+6)%12-6)
    tex = np.column_stack((598+(797-y.ravel())*.55,448+t.ravel()*1.52))
    z = 110+8*(y-741)/130-(x/14)**2-1.35*np.cos(x*.83)
    z -= _step(762,745,y)*21+_step(48,66,abs(x)/width)*13+_step(875,898,y)*30
    sheet(x,y,z,tex/2560)
    # Roll back the edges of the two open cloak panels.
    for s in (-1,1):
        t,y = np.meshgrid(np.linspace(0,1,11),np.linspace(743,893,20))
        w = _step(767,890,y)
        x = (54+6*np.sin((y-742)*.018)-12*w+20*t)*s
        z = 101-(t-.21)**2*49-27*_step(769,743,y)-16*_step(870,893,y)
        if s<0:
            x,y,z = x[:,::-1],y[:,::-1],z[:,::-1]
        sheet(x,y,z,velvet)
    x,y = np.meshgrid(np.linspace(-41,41,13), [853,855,872,890,895,899])
    z = 140-(x/15)**2-9*_step(891,899,y)
    x[0] *= .95
    z[0] -= 20
    z[:,0] -= 18
    z[:,-1] -= 18
    sheet(x,y,z,blue)
    for s in (1,-1):
        x,y = np.meshgrid(np.linspace(0,40,7), [864.,866.])
        y += .48*x
        x *= s
        if s<0:
            x,y = x[:,::-1],y[:,::-1]
        sheet(x,y,141-(x/15)**2-18*_step(34,41,abs(x)),gold)
    return pieces


def _separate(p, f, uv, normal, rgb):
    points, cuts = _cut(p, f, rgb)
    moving = cuts[0][0]
    chunks = []
    # Split only along closed seams. The sleeve cap stays continuous at
    # the shoulder. All new triangles sample existing atlas swatches.
    split = np.zeros(len(f), dtype=int)
    split[moving] = 1
    split[cuts[1][0] & (p[f,1].mean(1)<680)] = 2
    # A shared seam at Y=680 is still welded at bind time.
    def swatch(anchor):
        return uv[np.argmin(np.linalg.norm(p-anchor, axis=1))]
    knit = swatch([0,776,109])
    lining = swatch([141,665,83])
    dark = swatch([-60,537,135])
    skin = swatch([-48,861,141])
    blue = swatch([0,873,140])
    # A strip of sweater originally joined the inside of the mantle
    # to the cast elbow. Continue the dark lining along this hidden strip.
    a,b,c = p[f].mean(1).T
    armpit = (split==0)&(abs(a-2)>53)&(abs(a-2)<141)&(b>715)&(b<866)&(c>-5)&(c<91)
    armpit &= (rgb[f,2].mean(1)>.54)&(rgb[f,1].mean(1)>.56)
    for part in (0,1,2):
        idx, tri = np.unique(f[split==part],return_inverse=True)
        chunks.append((p[idx], tri.reshape(-1,3), uv[idx], normal[idx], part))
    for s in (-1,1):
        pos,tri = _elbow(s)
        ribbing = np.column_stack((598+(782-pos[:,1])*.37,448+np.abs((pos[:,0]+6)%12-6)*1.52))
        chunks.append((pos,tri,ribbing/2560,np.zeros_like(pos),3))
        # Backing of the missing inner wrist. It stays below the textured
        # front of the source ribbing and shares both elbow and cuff motion.
        start = np.array([2+s*99,752.,72.])
        end = np.array([2+s*37,833.,118.])
        axis = _unit(end-start)
        u = _unit(np.cross(axis,[0,0,1]))
        v = np.cross(axis,u)
        angle = np.arange(24)*math.tau/24
        circle = np.cos(angle[:,None])*u+np.sin(angle[:,None])*v
        rows = []
        for t,radius in [(-.14,2.),(-.08,17.),(.03,23.),(.12,24.),(.29,24.),(.44,23.),
                         (.63,22.),(.80,21.),(.92,20.),(1.,19.),(1.04,14.),(1.08,1.)]:
            rows.append(start+t*(end-start)+circle*radius)
        pos = np.vstack(rows)
        ribbing = np.column_stack((598+(782-pos[:,1])*.37,448+np.tile(5.5*(np.arange(24)%2),len(rows))*1.52))
        chunks.append((pos,tri[:,::-1],ribbing/2560,np.zeros_like(pos),1))
    for piece, (_, start, end) in enumerate(cuts, 1):
        assert set(start)==set(end) and len(set(start))==len(start)
        link = dict(zip(start,end))
        while link:
            i = next(iter(link))
            path = []
            while i in link:
                path.append(i)
                i = link.pop(i)
            rim = points[path]
            for part in (piece,0):
                pos, tri = _lining(rim, piece==1, bool(part))
                label = pos[tri].mean(1)
                if piece==1:
                    tex = np.where((label[:,1]>(837 if part else 862))[:,None],skin if part else blue,knit)
                    if not part:
                        tex[(abs(label[:,0]-2)>43)&(label[:,1]<843)] = swatch([-92,831,84])
                else:
                    tex = np.tile(lining if part else dark, (len(tri),1))
                # Share vertices within each material region, but do not
                # interpolate between disjoint UV islands.
                keys, remap = np.unique(np.c_[tri.ravel(),np.repeat(tex,3,axis=0)], axis=0,
                                        return_inverse=True)
                pos = pos[keys[:,0].astype(int)]
                chunks.append((pos,remap.reshape(-1,3),keys[:,1:],np.zeros_like(pos),part))

    chunks.extend(_bib(blue,swatch([-126,911,72]),swatch([-92,831,84])))
    v, faces, tex, nor, arm = [], [], [], [], []
    offset = 0
    for pos,tri,coords,n,part in chunks:
        v.append(pos)
        faces.append(tri+offset)
        tex.append(coords)
        nor.append(n)
        arm.append(np.full(len(pos),part))
        offset += len(pos)
    v, f, tex, nor, part = np.vstack(v), np.vstack(faces).astype('i'), np.vstack(tex), np.vstack(nor), np.concatenate(arm)
    # Flatten the back half of the old cast-in-place wrists onto the chest,
    # retaining the bow and the blue folded letter underneath it.
    x,y,z = v.T
    X = abs(x-2)
    chest = (part==0)*_step(739,751,y)*_step(909,898,y)*_step(77,58,X)*_step(74,101,z)
    back = 102+_step(786,849,y)*6-((x-2)/13)**2
    back += _step(850,868,y)*_step(47,37,X)*18
    chest[(X<24)&(y>891)&(z>141)] *= .08
    # Push remnants of the old finger contacts behind the raised flap.
    mask = (part==0)&(X>21)&(X<54)&(y>869)&(y<906)&(z>114)
    chest[mask] = np.maximum(chest[mask],_step(906,901,y[mask]))
    z -= np.maximum(0,z-back)*chest
    cap = (part==0)*_step(810,780,y)*_step(726,756,y)*_step(50,67,X)*_step(112,89,X)
    z -= np.maximum(z-82,0)*cap
    # Remove the last skin texels from the narrow bridges at the fingertips.
    center = v[f].mean(1)
    a,b,c = center.T
    trim = (part[f[:,0]]==0)&(abs(a-2)<52)&(b>849)&(b<904)&(c>105)&((abs(a-2)>22)|(b<891))
    # Keep the atlas colors from the last fold of the bow off the palm.
    tip = (part[f[:,0]]==1)&(b>847)&((abs(a-2)<20)|(c<126)|((b>892)&(abs(a-2)<32)))
    under = np.zeros(len(f),bool)
    under[:np.sum(split==0)] = armpit[split==0]
    for mask, color in ((trim,blue),(tip,skin),(under,swatch([-92,831,84]))):
        idx, remap = np.unique(f[mask],return_inverse=True)
        f[mask] = len(v)+remap.reshape(-1,3)
        v = np.vstack((v,v[idx]))
        nor = np.vstack((nor,np.zeros_like(nor[idx])))
        tex = np.vstack((tex,np.tile(color,(len(idx),1))))
        part = np.r_[part,part[idx]]
    used, ids = np.unique(f,return_inverse=True)
    return v[used],ids.reshape(-1,3).astype('i'),tex[used].astype('f'),nor[used],part[used]

def _step(a,b,x):
    u = np.clip((x-a)/(b-a),0,1)
    return u*u*(3-2*u)


PANELS = ('F','FL','L','BL','B','BR','R','FR')
NECK = np.array([2.,950.,28.])
HEAD = np.array([2.,989.,28.])
PIN = np.array([-80.,1093.,67.])
SHOULDER = np.array([89.,904.,34.])
ELBOW = np.array([106.,751.,79.])
WRIST = np.array([38.,833.,126.])


def bind(p,f,uv,n,rgb):
    v,f,uv,n,part = _separate(p.astype(float)*1000,f,uv,n.astype(float),rgb)
    # Separate the front of the cuffs from the brooch, and move the cape
    # bridge off the skirt just enough to give its lining a free edge.
    elbow = v - np.c_[2+105*np.sign(v[:,0]-2),np.full(len(v),751.),np.full(len(v),76.)]
    r = np.linalg.norm(elbow,axis=1).clip(min=1)
    v -= (elbow/r[:,None])*((part==1)*_step(776,738,v[:,1])*np.maximum(0,r-22))[:,None]
    v[:,2] += (part==1)*_step(733,818,v[:,1])*7
    v[:,0] += (part==2)*_step(651,634,v[:,1])*5
    welded, first, ids = np.unique(np.c_[v,part==1],axis=0,return_index=True,return_inverse=True)
    ids = ids.ravel()
    q = welded[:,:3]
    x,y,z = q.T
    X = abs(x-2)
    surf = ids[f]
    i,j = surf.ravel(), surf[:,[1,2,0]].ravel()
    shape = (len(q),len(q))
    links = csr_matrix((np.ones(len(i)),(i,j)), shape=shape)
    links += links.T
    degree = np.asarray(links.sum(axis=1)).ravel().clip(min=1.)
    def island(active, anchors):
        valid = active[i] & active[j]
        graph = csr_matrix((np.ones(valid.sum()),(i[valid],j[valid])),shape=shape)
        labels = connected_components(graph,directed=False)[1]
        seeds = [labels[np.argmin(np.linalg.norm(q-a,axis=1))] for a in anchors]
        return np.isin(labels,seeds)
    def diffuse(w, zone, count):
        for _ in range(count):
            w += zone*(links@w/degree-w)
        return w
    legs = island(y<587, [(45,10,30),(-45,10,30)])
    cloak = island((y<755)&(X>85)&(y>487),[(204,656,48),(-204,656,48)])
    if np.max(X[legs])>120 or np.min(y[cloak])<505:
        raise ValueError('雾岛栞裙下腿部或斗篷粘连，请检查网格')
    # The hair swings over the cape. Use graph distance to propagate the
    # back hair mask into the occluded locks without welding across layers.
    free = np.interp(y,[632,694,749,825,929,990],[-60,-56,-64,-50,-43,-21])
    free += _step(123,176,X)*_step(693,739,y)*55
    hair = _step(628,649,y)*_step(free+5,free-3,z)*_step(1050,994,y)
    zone = _step(32,0,abs(z-free))*_step(620,684,y)*_step(1000,950,y)
    hair = diffuse(hair,zone*.75,33)
    # The free ends of the hair and a short cape ruffle interleave at
    # the shoulder blades. Constrain only the upper part of this junction.
    behind = _step(-28,-67,z)*_step(149,93,X)*_step(641,688,y)*_step(848,763,y)
    hair = diffuse(np.maximum(hair,behind),.77*_step(611,672,y)*_step(848,766,y)*_step(-9,-43,z),23)
    upper = (part[first]==3).astype(float)
    sleeve = (part[first]==1).astype(float)
    side = _step(64,112,X)*_step(950,879,y)
    side = np.where(y<755,cloak,side)
    side *= (1-hair)*(1-sleeve-upper)*(part[first]!=4)
    side = diffuse(side,.68*_step(693,733,y)*_step(965,920,y),15)
    side *= 1-_step(146,74,X)*_step(13,-42,z)*_step(635,704,y)
    side = np.minimum(side, (1-hair)*(1-sleeve-upper))
    leg = legs*_step(587,529,y)
    cloth = (~legs)*_step(741,658,y)*(1-sleeve-side-hair-upper)
    cloth *= _step(42,88,np.hypot(x-2,z-35))
    body = np.maximum(0,1-leg-sleeve-side-cloth-hair-upper)
    spine = _step(675,750,y)
    chest = _step(750,845,y)
    neck = _step(937,979,y)
    head = _step(965,1000,y)
    bones, weights = {}, {}
    def add(name,parent,at,w):
        bones[name] = parent,tuple(np.asarray(at)*.001)
        weights[name] = np.broadcast_to(w,len(q)).astype('f')
    add('Root',None,(2,0,23),0.)
    add('Hips','Root',(2,625,33),body*(1-spine))
    add('Spine','Hips',(2,733,34),body*(spine-chest))
    add('Chest','Spine',(2,833,36),body*(chest-neck))
    add('Neck','Chest',NECK,body*neck*(1-head))
    add('Head','Neck',HEAD,body*neck*head)
    for suffix,s in SIDES:
        k = '.'+suffix
        which = s*(x-2)>0
        # The rear seam stays near the shoulder blade as the elbow rises.
        rear = _step(36,-30,z)*_step(162,96,X)*_step(607,698,y)
        arm = side*which*(1-rear)
        def pivot(a):
            return [2+s*a[0],a[1],a[2]]
        shoulder = _step(930,854,y-.3*(X-89))
        fold = _step(809,721,y)
        tail = _step(683,585,y)
        wrist = _step(819,849,y-.31*(X-38))
        add('Shoulder'+k,'Chest',pivot([35,920,28]),arm*(1-shoulder))
        add('UpperArm'+k,'Shoulder'+k,pivot(SHOULDER),arm*shoulder*(1-fold)+upper*which)
        add('Cape3'+k,'Shoulder'+k,pivot([103,872,0]),side*which*rear)
        add('Cape1'+k,'UpperArm'+k,pivot([109,768,40]),arm*fold*(1-tail))
        add('Cape2'+k,'Cape1'+k,pivot([144,638,14]),arm*tail)
        add('Forearm'+k,'UpperArm'+k,pivot(ELBOW),sleeve*which*(1-wrist))
        add('Hand'+k,'Forearm'+k,pivot(WRIST),sleeve*which*wrist)
        limb = leg*which
        knee = _step(424,328,y)
        heel = _step(97,44,y)
        toe = _step(53,91,z)*_step(65,28,y)
        add('Thigh'+k,'Hips',pivot([53,625,34]),limb*(1-knee))
        add('Shin'+k,'Thigh'+k,pivot([48,374,33]),limb*(knee-heel))
        add('Foot'+k,'Shin'+k,pivot([49,65,22]),limb*heel*(1-toe))
        add('Toe'+k,'Foot'+k,pivot([47,21,72]),limb*heel*toe)
    left = _step(10,107,x-2)
    right = _step(-10,-107,x-2)
    for suffix,s,region in [('L',1,left),('R',-1,right),('C',0,1-left-right)]:
        parent = 'Head'
        heights = (1000,910,818,735)
        for i,h in enumerate(heights,1):
            above = _step(h+50,h-50,y) if i>1 else 1
            below = _step(heights[i]+50,heights[i]-50,y) if i<4 else 0
            name = f'Hair{i}.'+suffix
            add(name,parent,[2+s*(54+19*i),h,(-14-11*i if s else -64-12*i)],
                hair*region*(above-below))
            parent = name
    angle = np.arctan2((x-2)*.81,z-35)*4/math.pi
    hem = _step(564,454,y)
    for i,panel in enumerate(PANELS):
        a = i*math.pi/4
        sn,cs = math.sin(a),math.cos(a)
        width = abs((angle-i+4)%8-4)
        pleat = cloth*np.maximum(0.,1-width)
        add('Skirt1.'+panel,'Hips',(2+70*sn,684,33+53*cs),pleat*(1-hem))
        add('Skirt2.'+panel,'Skirt1.'+panel,(2+136*sn,513,33+106*cs),pleat*hem)

    # Blend welded weights along real surface edges, keeping the detached
    # fingers rigid. Recompute normals only along the repaired lining.
    zone = (.58*_step(510,620,y)*_step(1015,944,y))*(1-sleeve)
    for w in weights.values():
        if np.max(w*zone)>0:
            diffuse(w,zone,9)
        np.maximum(w,0,out=w)
    total = sum(weights.values())
    if np.min(total)<.98:
        raise ValueError('未覆盖的蒙皮顶点')
    weights = {k:(w/total)[ids] for k,w in weights.items()}
    # Soften only the faceted underside of the palms and the join inside
    # each elbow. The index finger's pad is the calibrated contact point.
    soften = sleeve*(.34*_step(774,751,y)+.22*_step(847,871,y)*_step(899,880,y)*_step(151,126,z))
    for dim in range(3):
        diffuse(q[:,dim],soften,4)
    v = q[ids]
    face = np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])
    smooth = np.zeros_like(q)
    for col in surf.T:
        np.add.at(smooth,col,face)
    mask = np.isin(ids,ids[np.linalg.norm(n,axis=1)<1e-6]) | (soften[ids]>0)
    n[mask] = smooth[ids[mask]]
    n /= np.linalg.norm(n,axis=1,keepdims=True).clip(min=1e-8)
    return (v*.001).astype('f'),f,uv,n.astype('f'),bones,weights

def _rot(angles):
    return Rotation.from_euler('zyx',angles[::-1],degrees=True)


def _euler(rot):
    return rot.as_euler('zyx',degrees=True)[::-1]


def _unit(v):
    return v/np.linalg.norm(v)


def _aim(a,b):
    a,b = _unit(a), _unit(b)
    return Rotation.from_quat(np.r_[np.cross(a,b),1+a@b])


def _touch(q):
    # Solve in chest space, after the shy turn. Keep the fingertip on the
    # pin as the head nods; position the wrist outside the temple.
    neck = _rot(q['Neck'])
    head = neck*_rot(q['Head'])
    pin = NECK+neck.apply(HEAD-NECK)+head.apply(PIN-HEAD)
    face = np.array([-.74,0,.673])
    fingertip = np.array([-25.,911.,145.])
    shoulder, elbow, wrist = (a*[-1,1,1]+[2,0,0] for a in (SHOULDER,ELBOW,WRIST))
    hand = head*_aim(fingertip-wrist,np.array([39.,59.,-36.]))
    goal = pin+head.apply(face*12.55+[0.,8.,0.])-hand.apply(fingertip-wrist)
    axis = _unit(goal-shoulder)
    distance = np.linalg.norm(goal-shoulder)
    a,b = np.linalg.norm(elbow-shoulder),np.linalg.norm(wrist-elbow)
    along = (a*a+distance**2-b*b)/(2*distance)
    pole = np.array([-.40,-.3,.94])
    outward = _unit(pole-axis*(axis@pole))
    bend = shoulder+axis*along+outward*math.sqrt(max(0.,a*a-along*along))
    upper = _aim(elbow-shoulder,bend-shoulder)
    lower = _aim(upper.apply(wrist-elbow),goal-bend)*upper
    return _euler(upper),_euler(upper.inv()*lower),_euler(lower.inv()*hand)

def _window(u,a,b,c,d):
    return _step(a,b,u)*_step(d,c,u)


def _arms(q,u,clip):
    from motion import MOVES,CAST
    phase = math.tau*u
    greeting = clip in ('Greet','Welcome')
    lift = _window(u,.08,.43,.62,.95) if greeting else 0.
    if greeting:
        glance = _window(u,.025,.275,.55,.89)
        q['Head'][1] -= 3.6*glance
        q['Head'][2] += 6.2*lift
        q['Head'][0] += 2.7*_window(u,.32,.47,.52,.71)
    for side,s in SIDES:
        k = '.'+side
        q['Shoulder'+k][:] = 0
        breath = math.sin(2*phase-.75) if clip=='Idle' else math.sin(-.75)
        # All arm keys are relative to the imported, already folded arms.
        upper = np.array([-2.7-.48*breath,0.,s*(2.6+.55*breath)])
        direction = WRIST-ELBOW
        wrist = np.array([1.2+breath,0.,0.])
        def place(pitch,spread,fore,hand,w=1.):
            upper[:] += w*(np.array([-pitch,0.,s*spread])-upper)
            direction[:] += w*(np.array(fore)-direction)
            wrist[:] += w*(np.array(hand)*[1,s,s]-wrist)
        if greeting:
            if s==-1:
                a,b,c = _touch(q)
                arc = lift*(1.-lift)*4.
                q['UpperArm.R'][:] = upper*(1-lift)+a*lift+[-4*arc,0.,-8*arc]
                q['Forearm.R'][:] = b*lift+[28*arc,0.,0.]
                q['Hand.R'][:] = wrist*(1-lift)+c*lift
                continue
            place(4.,7.,[-66,64,72],[-10,3,3],lift)
        elif clip=='Run':
            w = s*math.sin(phase-math.pi/2-.66)
            place(1.+15*w,13+2*w,[-49,23+41*w,91-8*w],[7.,-3.,-7.])
        elif clip in ('Glide','Jump'):
            h = 1. if clip=='Glide' else _window(u,0,.24,.59,1)
            place(-3.,43+3*math.sin(phase),[58,5,92],[-3,0,-14],h)
        elif clip=='Climb':
            w = s*math.sin(phase)
            place(34+18*w,17-4*w,[-30,74+16*w,85-14*w],[-11,4,3])
        elif clip=='Groove':
            w = s*math.sin(2*phase-.4)
            place(9+10*w,17+11*w,[-43+27*w,75+12*w,65],[8*w,0,7*w])
        elif clip in ('Taste','Drive','Offer','Knock'):
            if clip=='Taste':
                sip = (.5-.5*math.cos(phase))**2
                place(21+3*sip,4,[-61,20+41*sip,97-28*sip],[9-17*sip,0,4])
            elif clip=='Drive':
                place(24,6,[-35,3,110],[14,0,0])
            elif clip=='Offer':
                place(29,4,[-56,5,97],[16,0,-8],_window(u,.03,.29,.59,.98))
            elif s==-1:
                knock = _window(u,.02,.21,.27,.54)
                place(20+17*knock,11,[-47,68-59*knock,79+26*knock],[17*knock,0,9],_window(u,0,.18,.59,1))
        elif clip in ('Hurt','Evade'):
            hurt = clip=='Hurt'
            place(2 if hurt else 17*s,7 if hurt else 21,[-56,73 if hurt else 25,76],
                  [-10,0,-4],_window(u,0,.23,.43,1))
        elif clip in CAST or clip=='Charged':
            action = MOVES['shiori'].get(CAST.get(clip,''))
            hit = action['hit']/action['frames'] if action else .34/.65
            wind = _window(u,0.,hit*.52,hit*.56,hit*1.03)
            snap = _window(u,hit*.54,hit,hit+.04,.94)
            trail = _window(u,hit*.94,hit+.14,hit+.16,1.)
            # Two alternating folds, a two-hand seal, then the paper kites.
            main = clip not in ('JabL','JabR') or side==clip[-1]
            place(4,8,[-70,76,51],[-11,4,-2],wind)
            if main:
                wide = clip=='Burst'
                high = clip in ('Burst','Slam')
                spread = (32 if wide else 8)+(s*7 if high else 0)
                place((44 if high else 34)+s*5,spread,
                      [15 if wide else -49,44 if high else -10,95],
                      [26,6,-17],snap)
                place(13,22 if wide else 12,[-42,29,103],[10,0,-12],trail*(1-.8*snap))
            else:
                place(-6,16,[-66,69,61],[-4,4,3],snap)
        q['UpperArm'+k][:] = upper
        local = _rot(upper).inv().apply(direction*[s,1,1])
        q['Forearm'+k][:] = _euler(_aim((WRIST-ELBOW)*[s,1,1],local))
        q['Hand'+k][:] = wrist


def accents(q,t,u,drive,turn,clip):
    _arms(q,u,clip)
    c = u*math.tau
    front,back = 0.,0.
    for side,s in SIDES:
        k = '.'+side
        angle = q['Thigh'+k][0]
        calf = angle+q['Shin'+k][0]
        front = max(front,-angle-12)
        back = max(back,angle-10,(calf-43)*.55)
        upper = q['UpperArm'+k]
        q['Cape3'+k][:] = [upper[0]*.32+drive*3.,upper[1]*.22,upper[2]*.38+s*drive*2]
        for i in (1,2):
            flutter = math.sin(2*c-.8*i+.24*s)*(1.1+1.7*drive)
            q[f'Cape{i}'+k][:] = [-upper[0]*(.67 if i==1 else .24)+flutter+drive*4,
                                     -.49*upper[1]+turn*1.8,
                                     -upper[2]*(.51 if i==1 else .24)+s*(1.4+drive*3)]
    for i,panel in enumerate(PANELS):
        a = math.pi*i/4
        sn,cs = math.sin(a),math.cos(a)
        flutter = (1.+1.8*drive)*math.sin(2*c-a+.25*turn)
        lift = (-front if cs>0 else back)*abs(cs)**.64+.32*(back-front)*(1-abs(cs))
        q['Skirt1.'+panel][:] = [lift-.6*cs*flutter,1.1*turn,sn*(1.1+1.6*drive)+1.7*turn]
        q['Skirt2.'+panel][:] = [.24*lift-cs*flutter,1.4*turn,sn*(.6+1.4*drive)+turn]
    for side,s in (*SIDES,('C',0)):
        for i in range(1,5):
            lag = c-.51*i+.25*s
            sway = (1.+1.5*drive)*math.sin(lag*2)
            angles = q[f'Hair{i}.'+side]
            angles[:] = [drive*3.+.57*sway,.85*math.sin(lag)+turn,1.4*turn+.8*math.cos(lag)]
            if i<=2:
                angles -= .43*(q['Head']+q['Neck'])
                angles[0] += 1.7

