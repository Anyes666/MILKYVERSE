"""Adaptive curvature samples on the *rigged* head. Keep the source vertices.

Sizes and centres are in rest-space mm in the same frame as starSilkFace.
Subdivision runs after skin separation. The UV islands remain independent,
but both copies of an edge receive a coincident midpoint. No subdivision
runs on the train, soles or arms, or at runtime.
"""
import numpy as np

# eye line centre, half width, height to the chin, cheek depth, spacing
FACES={
    'eve':(-10,1004,58,61,11,4.8),'verna':(-3.35,1005.35,45,55,10,4.25),
    'sunny':(0,865,137,121,70,10.2),'peach':(1.25,777.5,180,135,66,11.7),
    'aster':(0,727,181,124,73,10.4),'shiori':(-.9,1050.35,61,65,35,4.85),
    'mio':(10.5,1048,46,57,16,4.35),'milu':(11.8,917.4,93,85,72,8.9),
    'serenna':(-3.5,1004.8,38.6,47,2.34,3.35)
}


def unit(v):
    return v/np.maximum(1e-12,np.linalg.norm(v,axis=1,keepdims=True))


def dot(a,b):
    return np.einsum('ij,ij->i',a,b)


def connect(f,mid):
    """Green/red triangle templates. Triangles around a split edge all
    use that split, including their neighbours outside the selected patch.
    Parents are also recorded for the winding and sliver checks.
    """
    code=(mid[:,0]>=0)+2*(mid[:,1]>=0)+4*(mid[:,2]>=0)
    groups=[]
    records=[]
    def make(rows,*faces):
        for tri in faces:
            groups.append(np.column_stack(tri))
            records.append(rows)
    ix=np.where(code==0)[0]
    groups.append(f[ix]);records.append(ix)
    for i in range(3):
        a,b,c=i,(i+1)%3,(i+2)%3
        ix=np.where(code==1<<a)[0]
        x,y,z=f[ix,a],f[ix,b],f[ix,c]
        u=mid[ix,a]
        make(ix,(x,u,z),(u,y,z))
        ix=np.where(code==7-(1<<c))[0]
        x,y,z=f[ix,a],f[ix,b],f[ix,c]
        u,v=mid[ix,a],mid[ix,b]
        make(ix,(x,u,v),(u,y,v),(x,v,z))
    ix=np.where(code==7)[0]
    x,y,z=f[ix].T
    u,v,w=mid[ix].T
    make(ix,(x,u,w),(y,v,u),(z,w,v),(u,v,w))
    return np.vstack(groups).astype(np.int32),np.concatenate(records)


def contour_guide(key,centre):
    """Positions of the original high-resolution scan in the rig's frame."""
    from prepare import load,source
    from scipy.spatial import cKDTree
    data,_,access=load(source(key))
    prim=data['meshes'][0]['primitives'][0]
    raw=access(prim['attributes']['POSITION']).astype(float)
    faces=access(prim['indices']).reshape(-1,3)
    if key=='aster':
        # Follow the head's existing clearance above the collar in aster.bind.
        from aster import _ease
        margin=np.maximum(_ease(abs(raw[:,0]-.003),.053,.078),_ease(-raw[:,2],.037,.082))
        raw[:,1]+=.003*margin*_ease(raw[:,1],.707,.597)
    raw=(raw-centre)*1000
    if key=='eve':
        angle=np.deg2rad(11.)
        raw=raw@np.array([[np.cos(angle),0,np.sin(angle)],[0,1,0],[-np.sin(angle),0,np.cos(angle)]])
    cx,cy,rx,ry,cz,_=FACES[key]
    x,y,z=((raw-[cx,cy,cz])/[rx,ry,rx]).T
    subset=(np.abs(x)<1.32)&(y<.82)&(y>-1.65)&(z>-.85)&(z<1.52)
    tri=raw[faces[subset[faces].any(1)]]
    tree=cKDTree(tri.mean(axis=1))
    return tri,tree


def restore(guide,mid,direction,guess,distance):
    """Intersect the chord's normal with nearby source faces. Ignore layers
    facing away from the sample and hits too far from the smooth prediction.
    The predicted curvature supplies a stable fallback on any open borders.
    """
    triangles,tree=guide
    neighbours=28
    _,ix=tree.query(mid,neighbours)
    a,b,c=triangles[ix].reshape(-1,3,3).transpose(1,0,2)
    v=direction.repeat(neighbours,axis=0)
    m=mid.repeat(neighbours,axis=0)
    # Ray/triangle intersection without culling close back edges by epsilon.
    e=b-a;f=c-a
    normal=unit(np.cross(e,f))
    facing=dot(v,normal)
    step=dot(a-m,normal)/np.maximum(1.e-8,facing)
    inside=facing>.57
    sample=m+step[:,None]*v
    for start,end in ((a,b),(b,c),(c,a)):
        inside&=dot(np.cross(end-start,sample-start),normal)>=-1.e-6
    t=step.reshape(-1,neighbours)
    preferred=dot(guess,direction)
    scores=np.where(inside.reshape(t.shape),np.abs(t-preferred[:,None]),1e6)
    best=scores.argmin(axis=1)
    score=scores[np.arange(len(t)),best]
    exact=t[np.arange(len(t)),best]
    # A sleeve, side lock or contact seam can approach the projection ray.
    # Reaching across one should never pull a point away from its own layer.
    ok=(score<np.minimum(1.55,.23+.157*distance))&(abs(exact)<1.64)
    target=np.where(ok,.72*exact+.28*preferred,preferred)
    return direction*target[:,None],int(ok.sum())


def refine(key,p,f,uv,n,weights,report=None,spacing=1.,guide=None):
    cx,cy,rx,ry,cz,target=FACES[key]
    samples=p.astype(np.float64)*1000
    x,y,z=((samples-[cx,cy,cz])/[rx,ry,rx]).T
    # Detect both cheeks incl. the jaw in profile. A hard maximum distance
    # from the facial plane avoids cutting the long locks behind the neck.
    mask=(np.abs(x)<1.135)&(y<.59)&(y>-1.415)&(z>-.65)&(z<1.26)
    mask&=(weights['Head']>.94)&(n[:,2]>-.58)
    ids=np.where(mask)[0]
    groups,local=np.unique(samples[ids],axis=0,return_inverse=True)
    welded=np.full(len(p),-1,dtype=int)
    welded[ids]=local.reshape(-1)
    # Also include UV twins whose shading normals point away from the
    # camera or whose skin assignment lies on a different side of a cut.
    outside=np.where((np.abs(x)<1.135)&(y<.59)&(y>-1.415)&(z>-.65)&(z<1.26)&~mask)[0]
    if len(outside):
        keys={tuple(v):i for i,v in enumerate(groups)}
        for k in outside:
            welded[k]=keys.get(tuple(samples[k]),-1)
    samples_n=np.zeros_like(groups)
    np.add.at(samples_n,welded[ids],n[ids])
    normals=unit(samples_n)
    # Every directed edge maps to exactly one geometric edge, possibly
    # with a different UV sample at an atlas boundary.
    i,j=f.ravel(),f[:,[1,2,0]].ravel()
    ok=(welded[i]>=0)&(welded[j]>=0)
    spots=np.flatnonzero(ok)
    i,j=i[ok],j[ok]
    pairs,back=np.unique(np.sort(np.column_stack((i,j)),axis=1),axis=0,return_inverse=True)
    back=back.reshape(-1)
    edges,twins=np.unique(np.sort(welded[pairs],axis=1),axis=0,return_inverse=True)
    twins=twins.reshape(-1)
    a,b=edges.T
    d=groups[b]-groups[a]
    distance=np.linalg.norm(d,axis=1)
    na,nb=normals[a],normals[b]
    similarity=dot(na,nb)
    # Position-normal midpoint of a cubic edge, softened at sharp changes
    # of material. Keep tangent drift and normal displacement bounded.
    shift=(dot(d,nb)[:,None]*nb-dot(d,na)[:,None]*na)/8
    direction=unit(na+nb)
    shift=direction*np.clip(dot(shift,direction),-1.08,1.08)[:,None]
    strength=np.clip((similarity-.34)/.45,0,1)
    shift*=strength[:,None]
    cut=(distance>spacing*target)&(similarity>.39)
    guided=0
    if guide is not None:
        middle=(groups[a[cut]]+groups[b[cut]])*.5
        shift[cut],guided=restore(guide,middle,direction[cut],shift[cut],distance[cut])
    cut&=(np.linalg.norm(shift,axis=1)>.022)
    # An edge-level choice ensures twins cannot be split unequally.
    pick=np.flatnonzero(cut[twins])
    a,b=pairs[pick].T
    mid=(samples[a]+samples[b])*.5
    chord=twins[pick]
    mapping=np.full(len(pairs),-1,dtype=int)
    mapping[pick]=len(p)+np.arange(len(pick))
    cuts=np.full(f.size,-1,dtype=int);cuts[spots]=mapping[back]
    cuts=cuts.reshape(-1,3)
    faces,parents=connect(f,cuts)
    orig=samples[f]
    original=unit(np.cross(orig[:,1]-orig[:,0],orig[:,2]-orig[:,0]))
    # Protect thin triangles where a visibly curved neighbour would turn
    # the inserted sliver inside out. Only the affected chord is flattened.
    guard=0
    changed=np.flatnonzero((faces>=len(p)).any(1))
    for attempt in range(8):
        points=np.vstack((p,(mid+shift[chord])*.001)).astype(p.dtype)
        tri=points[faces[changed]].astype(float)
        normals_new=unit(np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]))
        agreement=dot(normals_new,original[parents[changed]])
        bad=changed[agreement<.881]
        if not len(bad):break
        which=cuts[parents[bad]].ravel()
        flatten=np.unique(chord[which[which>=len(p)]-len(p)])
        shift[flatten]=0
        guard+=len(flatten)
    else:raise ValueError('unstable triangle after subdivision: '+key)
    def extend(v):
        return np.concatenate((v,(v[a]+v[b])*.5)).astype(v.dtype)
    normals_full=np.vstack((n,unit(n[a]+n[b]))).astype(n.dtype)
    skin={k:extend(w) for k,w in weights.items()}
    diff=np.linalg.norm(shift[chord],axis=1)
    if report is not None:
        report.update(beforeVertices=len(p),afterVertices=len(points),beforeTriangles=len(f),
            afterTriangles=len(faces),splitChords=int(np.count_nonzero(cut)),twins=len(pick)-int(np.count_nonzero(cut)),
            guard=int(guard),guided=guided,cosineMin=float(agreement.min()),maxSagittaMm=float(diff.max()),
            samplesOverTenth=int(np.count_nonzero(diff>.1)))
    assert len(points)==len(normals_full) and len(faces)==len(f)+np.count_nonzero(cuts>=0)
    assert np.isfinite(points).all() and np.isfinite(normals_full).all()
    assert np.array_equal(points[:len(p)],p)
    return points,faces,extend(uv),normals_full,skin
