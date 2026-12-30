"""Baked soft light and repeated microstructure for the two source models."""
from sculpt import *
from scipy.spatial import cKDTree
from functools import lru_cache
def cloud(m):
    points=[]
    for p in m.parts:
        if p.name.startswith(('white.','pupil.','aurora-iris','waterlight','reflection','lower-lid','summer-freckle','cheek-dash','smile','nose-reflex')):continue
        f=p.xyz[p.f]
        points.append(p.xyz)
        for _ in range(5):
            points.append(f.mean(1))
            large=((f-np.roll(f,1,1))**2).sum(2).max(1)>9**2
            if not np.any(large):break
            a,b,c=f[large].transpose(1,0,2);ab,bc,ca=(a+b)/2,(b+c)/2,(c+a)/2
            f=np.vstack([np.stack(row,1) for row in ((a,ab,ca),(b,bc,ab),(c,ca,bc),(ab,bc,ca))])
    return cKDTree(np.vstack(points))
def ambient(m):
    tree=cloud(m)
    lengths=[len(p.xyz) for p in m.parts]
    x=np.vstack([p.xyz for p in m.parts])
    n=np.vstack([p.normals for p in m.parts])
    shade=np.zeros(len(x))
    for radius,weight in [(6,.14),(13,.2),(23,.24),(42,.26),(84,.16)]:
        dist=tree.query(x+n*radius,workers=3,distance_upper_bound=radius)[0]
        shade+=weight*np.clip((1-dist/radius)*1.28,0,1)
    for p,o in zip(m.parts,np.split(shade,np.cumsum(lengths)[:-1])):
        t=p.f.ravel()
        if p.surface in ('eye','ink') or p.name.startswith(('summer','cheek-dash','nose-reflex')):continue
        for _ in range(2):
            along=np.bincount(t,weights=np.repeat(o[p.f].mean(1),3),minlength=len(o))
            count=np.bincount(t,minlength=len(o))
            o=.52*o+.48*along/np.maximum(1,count)
        o=o[:,None];z=p.xyz[:,2:3]
        if p.surface=='hair':
            rose=p.color[:,0].mean()>136
            dark=np.array([.49,.71,.60]) if rose else np.array([.77,.78,.51])
            p.color=p.color*(1-o*dark)
            p.color+=np.maximum(0,-p.normals[:,2:3])*[2.,2.5,2.]
        elif p.surface=='skin':
            mask=.57 if p.name.startswith('face-cheek') else .80
            p.color*=1-o*np.array([.36,.56,.63])*mask
        elif p.surface in ('satin','lace'):
            p.color*=1-o*np.array([.33,.39,.49])
        else:
            p.color*=1-o*np.array([.49,.58,.58])
        p.color=np.clip(p.color,0,255)
def tex(surface,u,v):
    if surface=='cable':
        from rose.cardigan import texture
        return texture(surface,u,v)
    if surface in ('plaid','lace'):
        from rose.skirt import texture
        return texture(surface,u,v)
    tau=np.pi*2
    if surface=='hair':
        # Directional filament structure follows the swept frame of every lock.
        A=tau*(u+.003*np.sin(v*tau))
        thin=np.sin(89*A)*.019+np.sin(A*44)*.018+.013*np.sin(A*70+v*tau)
        band=np.sin(A*11+1.72)*.016+np.cos(A*29+v*tau)*.009
        gloss=(np.maximum(0,np.sin(16*A+.3))**18)*np.cos(v*tau*1.5-2.8)**4
        g=1+(thin+band)*.97+gloss*.054
        return g[:,None]*np.ones((1,3))
    if surface=='cloth':
        r=np.sin(tau*u*60);s=np.cos(tau*v*41)
        g=1+.028*r*.7+.028*s*.7+.019*r*s+.016*np.sin(tau*89*(u+v))
        return g[:,None]*np.ones((1,3))
    raise ValueError(surface)
def uv_of(p):
    if p.uv is not None:return p.uv
    return np.c_[p.xyz[:,0]+.72*p.xyz[:,1],p.xyz[:,2]+.16*p.xyz[:,1]]/160.
def map_channels(m,owner,idx,faces,bc,linear):
    uv=uv_of
    U=np.vstack([uv(p) for p in m.parts])
    tags=np.array([p.surface for p in m.parts])[owner[idx]]
    for surface in ('cloth','cable','lace','plaid','hair'):
        here=tags==surface
        if not np.any(here):continue
        u,v=np.einsum('ijk,ij->ik',U[faces[here]],bc[here]).T%1.
        linear[here]*=tex(surface,u,v)
    return linear
