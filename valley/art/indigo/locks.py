"""Broad sculpted locks with elliptical roots, tapered seams and ribbon UVs."""
from curves import *
from porcelain import gauss
INDIGO={'light':'526BFF','dark':'1931AB','well':'0C176B','middle':'284BE1','sheen':'AFCAFF'}
ROSE={'light':'FFB9C7','dark':'F186A0','well':'A54360','middle':'FF92AC','sheen':'FFF6FC'}
def cap(m,name,levels,hem,offset,kind,after=None):
    # azimuth-dependent opening, kept behind the layers of locks.
    n,k=17,52
    a=2*pi*np.arange(k)/k
    need=np.abs(np.arctan2(np.sin(a),np.cos(a)))
    bottom=catmull(hem,need)[...,0]
    u=np.linspace(0.,1.,n)[:,None]
    z=levels[0][0]+(bottom[None]-levels[0][0])*u
    x,front,back=catmull(levels,z).transpose((2,0,1))
    d=(back+front)/2+np.cos(a)*(front-back)/2
    x=x*np.sin(a)+offset
    q=np.stack([x,d,z],-1)
    col=mix(kind['dark'],kind['well'],smooth(220,660,z)*.75)
    rad=q-[0,-45,430];rad[:,:,2]*=.57
    if after:q,col=after(q,col)
    patch(m,name,q,col,'Head','hair',rad,uv=np.stack((np.broadcast_to(a*2,q.shape[:-1]),u+z*0),-1))

def stroke(m,name,pts,guide=None,kind=INDIGO,steps=21,k=16,shade=0.,width=1.,anchor=None,weights=None,braid=False,colour=None):
    centres,spline,u=smoothpath(pts,steps,True)
    p=centres[:,:3]
    t=unit(spline(u,1)[:,:3])
    rose=kind is ROSE
    radial=p-[0,-55,398]
    radial[:,2]=np.clip(radial[:,2],-390,0)
    radial=unit(radial)
    if guide is not None:
        if callable(guide):guide=guide(p)
        guide=unit(np.broadcast_to(guide,p.shape))
        guide=unit(guide*(1-smooth(.7,.98,np.abs((guide*t).sum(1))))[:,None]+radial*.13)
        if not braid:
            v=smooth(280,110,p[:,2])[:,None]
            guide=unit(guide*(1-v)+radial*v)
    else:guide=radial
    A=unit(np.cross(t,guide))
    for j in range(1,len(A)):
        if A[j]@A[j-1]<0:A[j]*=-1
        if A[j]@A[j-1]<.62:
            a=unit(A[j-1]-t[j]*np.dot(t[j],A[j-1]))
            A[j]=unit(.55*a+.45*A[j])
    B=unit(np.cross(A,t))
    # A and B form an oriented tangent frame, including curved wisps.
    ax=centres[:,3:4]*width
    bx=centres[:,4:5]
    a=2*pi*np.arange(k)/k
    SIN=np.sin(a);COS=np.cos(a)
    band=(np.cos(3*a)[None,:]*.021+np.cos(6*a)[None,:]*.012)*np.sin(u[:,None]*pi)
    q=p[:,None]+A[:,None]*((SIN*ax)[:,:,None])+B[:,None]*(((COS+band)*bx)[:,:,None])
    rad=q-p[:,None]
    local=unit(A[:,None]*(SIN/ax)[:,:,None]+B[:,None]*(COS/bx)[:,:,None])
    # A rolled edge and a short, soft underside shadow, separated from the UE light.
    front=(local*guide[:,None]).sum(-1)
    tip=smooth(.81,1,u)[:,None]
    rr=smooth(130,612,q[:,:,2])
    grade=smooth(-.42,.97,front)
    col=mix(kind['well'],kind['dark'],.47+.47*grade)
    col=mix(col,kind['middle'],.15+.49*grade)
    col=mix(col,kind['light'],(.1+.88*grade)*(1-.57*rr))
    sheen=gauss((q[:,:,2]+.17*q[:,:,0])-(264 if not rose else 237),68)*(.23 if not rose else .49)
    sheen+=gauss(q[:,:,2]-468+.095*q[:,:,0],60)*(.065 if not rose else .12)
    sheen*=(.04+.94*grade**2)
    col=mix(col,kind['sheen'],sheen)
    col*=1.+.026*np.cos(a*5+u[:,None]*2)[:,:,None]
    if rose:
        col=mix(col,'F8BCD5',smooth(539,950,q[:,:,2])*(.38+.29*grade))
    col*=1.+shade
    if colour is not None:col=colour(u[:,None],a[None],q,col,grade)
    # Small UV pitch across a lock, independent of mesh edge count.
    uv=np.stack((np.broadcast_to(np.sin(a)*np.max(ax)/127+.5,q.shape[:-1]),np.broadcast_to(u[:,None],q.shape[:-1])),-1)
    if weights is None:
        if anchor:
            amp=smooth(.13,.98,u)
            weights={'Head':1-amp,anchor:amp}
        else:weights='Head'
    # Profile derivatives capture tapered ends without broken vertex normals.
    dv=np.gradient(q,axis=0);dh=np.roll(q,-1,axis=1)-np.roll(q,1,axis=1)
    normal=unit(np.cross(dv,dh))
    normal*=np.where((normal*rad).sum(2)<0,-1.,1.)[:,:,None]
    normal=unit(.91*normal+.09*local)
    patch(m,name,q,col,weights,'hair',rad,normal,uv)
