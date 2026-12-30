"""Tailor fitted woven kerchief, hand and ankle bindings, a leather field pack and a milk clasp."""
from tailor import *
from finish import finish
from scipy.interpolate import LinearNDInterpolator
from scipy.ndimage import gaussian_filter1d
from collections import defaultdict
groups=defaultdict(list)
def bind(x):
    return near_weights(x,tree,skin_w,.017)
def near_weights(x,tree,weights,radius):
    ds,i=tree.query(x,k=10)
    f=np.exp(-(ds**2-ds[:,:1]**2)/radius**2)
    return top4((weights[i]*f[...,None]).sum(1))
tree=cKDTree(skin)
def back(x):
    # Distribute the pack's weight down the spine. A slight rotation is shared
    # across each horizontal row to prevent the buckles warping with the arms.
    w=np.zeros((len(x),39))
    w[:,3]=ss((x[:,1]-.426)/.245)
    w[:,2]=1-w[:,3]
    return top4(w)
def collar(x):
    return bind(x)
def static(x):
    w=np.zeros((len(x),39));w[:,3]=1
    return top4(w)
def ring(n):return np.arange(n)*2*pi/n
def powr(t,f):return np.sign(t)*np.abs(t)**f
def mesh(p,co,binder,mat=0,around=True,loop=False,orient=None,uv=None,cap=False):
    h,w,_=p.shape;x=p.reshape(-1,3)
    ids=np.arange(h*w).reshape(h,w)
    A,B,C,D=[np.roll(ids,(i,j),axis=(0,1))[:h if loop else h-1,:w if around else w-1].ravel() for i,j in [(0,0),(0,-1),(-1,-1),(-1,0)]]
    f=np.vstack((np.c_[A,B,C],np.c_[A,C,D]))
    if cap:
        left=np.arange(1,w-1)
        fan=np.c_[np.zeros(len(left),dtype=int),left,left+1]
        f=np.vstack((f,fan[:,::-1],fan+(h-1)*w))
    def calculate():
        s,t,u=x[f.T]
        v=np.cross(t-s,u-s)
        no=np.zeros_like(x)
        for idx in f.T:np.add.at(no,idx,v)
        return norm(no)
    n=calculate()
    if orient is None:orient=x-x.mean(0)
    elif callable(orient):orient=orient(x)
    if (n*orient).sum()<0:f=f[:,::-1];n=-n
    if isinstance(co,str):co=rgb(co)
    colors=np.broadcast_to(co,p.shape).reshape(-1,3).copy()
    colors*=np.clip(.93+.08*n[:,1:2],.8,1)
    if uv is None:uv=np.c_[x[:,0]+x[:,2]*.54,x[:,1]-x[:,2]*.48]/.154
    j,b=binder(x)
    groups[mat].append((x,n,colors,j,b,uv.reshape(-1,2),f))
def path(p,rad,col,binder,mat=1,steps=8,loop=False):
    p=V(p);tan=norm(np.roll(p,-1,axis=0)-np.roll(p,1,axis=0))
    if not loop:tan[0]=norm(p[1]-p[0]);tan[-1]=norm(p[-1]-p[-2])
    v=np.eye(3)[np.argmin(np.abs(tan).max(axis=0))]
    u=norm(np.cross(tan,v));v=norm(np.cross(tan,u))
    theta=ring(steps)[None,:,None]
    d=(cos(theta)*u[:,None,:]+sin(theta)*v[:,None,:])*V(rad).reshape(-1,1,1)
    mesh(p[:,None,:]+d,col,binder,mat,loop=loop,orient=d.reshape(-1,3))
# The skin is star-shaped around the neck. Interpolate radius and source
# weights in cylindrical coordinates, incl. the asymmetrical shoulder loops.
pts=skin[(skin[:,1]>.55)&(skin[:,1]<.81)]
h=pts[:,1]
theta=np.arctan2(pts[:,0],pts[:,2]);r=np.hypot(pts[:,0],pts[:,2])
keep=(abs(theta)<.76)|(abs(theta)>2.34)|(h>.689)
theta,h,r=theta[keep],h[keep],r[keep]
uvs=np.c_[theta*.19,h]
dist=LinearNDInterpolator(np.vstack([uvs+[t*.19,0] for t in [-2*pi,0,2*pi]]),np.tile(r,3))
def drape(t,s,h):
    # s = 0 at the bottom, 1 at the top. The two folds gather at the clasp.
    front=ss((cos(t)-.1)/.9);rear=ss((-cos(t)-.06)/.94)
    low=.702-.066*front-.047*rear-.038*front*np.exp(-(sin(t)/.23)**2)+.004*sin(3*t)
    high=.758-.034*front-.027*rear+.006*sin(2*t+.7)
    y=low+(high-low)*s+.005*sin(2*pi*s)*sin(2*t-.4)
    r=dist(t*.19,y)
    assert np.isfinite(r).all()
    r+=h+.0038*cos(t*8+.27)*sin(pi*s)**2+.004*sin(t*4+.1)*sin(2*pi*s)
    return np.stack([sin(t)*r,y,cos(t)*r],axis=-1)
def scarf():
    t=ring(92)
    section=V([(.005,-.001),(-.012,.006),(-.009,.014),(.021,.021),(.062,.024),(.115,.026),(.173,.027),(.251,.026),(.324,.024),(.388,.020),(.418,.017),(.445,.019),(.47,.024),(.54,.03),(.635,.034),(.702,.033),(.766,.030),(.808,.026),(.827,.025),(.858,.026),(.923,.027),(.974,.024),(1,.020),(1.008,.012),(.998,.003),(.95,-.003)])
    p=drape(t,section[:,0:1],section[:,1:2])
    colors=[rgb(k) for k in ('154447','175051','166568','147274','168889','2ca899','3eb9a6','30ae9c','209688','167a78','11545e','156e71','148d85','23a893','35b29d','33b69c','2aab97','239885','168576','269988','47c4a5','54c8aa','48ba9e','2a9486','166b65','125858')]
    mesh(p,V(colors)[:,None,:],collar,0,True,True,orient=lambda x:x*[1,0,1])
    for s,h,r,col,mat in [(.087,.0254,.0028,'ffca65',1),(.175,.0269,.00136,'c7f0cd',0)]:
        path(drape(t,s,h),r,col,collar,mat,6,True)
    # The teardrop is a rolled gold bezel with a domed enamel inlay.
    t=ring(40)
    def drop(rows,cols,mat):
        data=[]
        for scale,depth in rows:
            x=(.036*sin(t)*(1-.38*cos(t))-.011*np.maximum(0,cos(t))**4)*scale
            y=(.052*cos(t)+.007*cos(t)**2)*scale
            z=.244-.435*y+depth-.35*x*x
            data.append(np.stack((x,.638+y,z),axis=1))
        mesh(V(data),V([rgb(k) for k in cols])[:,None,:],static,mat,orient=[0,.4,1],cap=True)
    drop([(.016,-.021),(.86,-.021),(.978,-.015),(1,-.008),(.999,.000),(.967,.003),(.855,.006),(.781,.005),(.723,.001),(.02,.001)],
         ['844420','a65b20','af5b24','cf822d','e8a132','ffcb58','ffe691','f9b435','b57728','925b20'],1)
    drop([(.79,.002),(.757,.006),(.68,.010),(.47,.014),(.26,.016),(.012,.017)],
         ['edcb88','f4d99d','fff0cd','fffae8','fffdf3','fffef8'],2)
def bindings():
    # Sample each of the actual four wrist/ankle seams. These are not circular.
    pad=a.read(20)
    v=pad[cKDTree(skin).query(pad)[0]<1.e-6]
    for side in (-1,1):
        for arm in (True,False):
            seam=np.unique(v[((v[:,1]>.2)==arm)&(v[:,0]*side>0)],axis=0)
            center=seam.mean(0)
            _,_,basis=np.linalg.svd(seam-center,full_matrices=False)
            axis=basis[2]
            if axis@([.6*side,.42,-.72] if arm else [0,1,0])<0:axis=-axis
            angle=np.arctan2((seam-center)@basis[0],(seam-center)@basis[1])
            ids=np.argsort(angle)
            angles=angle[ids];ringpts=seam[ids]
            keep=np.r_[True,np.diff(angles)>.008]
            angles=angles[keep];ringpts=ringpts[keep]
            sample=ring(32)
            base=np.stack([np.interp(sample,angles,u,period=2*pi) for u in ringpts.T],axis=1)
            base=gaussian_filter1d(base,.75,axis=0,mode='wrap')
            out=norm(base-center)
            sections=[(-.006,-.003),(-.007,.001),(-.005,.006),(.000,.008),(.006,.009),(.015,.009),(.02,.008),(.022,.006),(.023,.002),(.020,-.006)]
            rows=V([base+axis*h+out*(r+h*(.11 if arm else .34)) for h,r in sections])
            colors=V([rgb(c) for c in ('653725','7b4a2a','ce8833','f9b943','205e5e','1f8071','3a9883','41a290','195860','194448')])
            # Restrict to this limb. A global nearest-neighbour search would pull
            # the inside of the wrist back to the belly when a hand lifts.
            joint_set=([8,9] if side==1 else [18,19]) if arm else ([32,33] if side==1 else [36,37])
            mask=(skin_w[:,joint_set].sum(1)>.65)
            weights=skin_w[mask]
            sub_tree=cKDTree(skin[mask])
            def limb(x):return near_weights(x,sub_tree,weights,.013)
            mesh(rows,colors[:,None],limb,0,True,True,orient=(rows-center).reshape(-1,3))
            path(rows[6],.0017,'ffcd74',limb,1,6,True)
def produce():
    y,x=np.mgrid[:256,:256]
    rng=np.random.default_rng(192004)
    warp=np.sin(2*pi*(x/6.4+.11*np.cos(2*pi*y/6.4)))
    weft=np.cos(2*pi*(y/6.4+.17*np.sin(2*pi*x/6.4)))
    thread=(.44*warp+.52*weft+.15*warp*weft)
    weave=np.repeat((239+thread*12+rng.normal(0,4,x.shape))[...,None],3,axis=2)
    normal=norm(np.stack([np.cos(2*pi*x/6.4)*.12,np.sin(2*pi*y/6.4)*.14,np.ones(x.shape)],axis=2))
    wm=image('Twill · spun flax',weave)
    nm=image('Twill · warp & weft',127.5+127.5*normal)
    for mat,group in groups.items():
        v,n,c,j,w,uv,f=zip(*group)
        tri=np.vstack([face+off for face,off in zip(f,np.cumsum([0]+list(map(len,v))))])
        info=dict(name=['Riverbank · woven linen','Riverbank · gilt brass','Riverbank · warm enamel','Riverbank · chestnut leather'][mat],
                 pbrMetallicRoughness=dict(metallicFactor=[0,.53,0,.0][mat],roughnessFactor=[.88,.32,.28,.64][mat]),doubleSided=True)
        if mat==0:info['pbrMetallicRoughness']['baseColorTexture']=dict(index=wm);info['normalTexture']=dict(index=nm,scale=.67)
        if mat==2:info['emissiveFactor']=[.16,.13,.08]
        index=len(g['materials']);g['materials'].append(info)
        g['meshes'][2]['primitives'].append(primitive(np.vstack(v),np.vstack(n),tri,np.vstack(j),np.vstack(w),index,np.vstack(c),np.vstack(uv) if mat==0 else None))
    finish(a,OUT/'party-frog.glb')
scarf()
bindings()
def pack():
    """Saddle-stitched water-lily pouch with a strapped bedroll."""
    def roundbox(x,y,z,rx,ry,rz,co,mat=3,power=.48,tilt=.244,arc=.42,steps=40):
        t=ring(steps)
        q=np.linspace(-pi/2+.007,pi/2-.007,11)[:,None]
        k=powr(cos(q),power)
        U=rx*k*powr(sin(t),power)
        Y=np.broadcast_to(ry*powr(sin(q),power),U.shape)
        Z=rz*k*powr(cos(t),power)+tilt*Y+arc*U**2
        mesh(np.stack([x+U,y+Y,z+Z],axis=-1),co,back,mat,cap=True)
    def panel(x,y,z,rx,ry,rz,co,mat=3,power=.52,tilt=.245,arc=.46):
        # Curved top flap; the lower edge dips towards the central latch.
        t=ring(40)
        q=V([-.993,-.966,-.832,-.49,.05,.46,.78,.925,.985,.997])[:,None]
        k=(1-np.abs(q)**4)**.25
        U=rx*k*powr(sin(t),power)
        Y=ry*k*powr(cos(t),power)+.012*(U/rx)**2
        Z=rz*q+tilt*Y+arc*U**2
        xyz=np.stack([x+U,y+Y,z+Z],axis=-1)
        mesh(xyz,co,back,mat,cap=True)
        return xyz
    def trim(x,y,z,rx,ry,color,r,mat=3):
        t=ring(58);u=rx*powr(sin(t),.5);v=ry*powr(cos(t),.5)+.012*(u/rx)**2
        path(np.c_[x+u,y+v,z+.245*v+.46*u*u],r,color,back,mat,6,True)
    def strap(curve,width,depth,co,mat=3):
        p=CubicSpline(np.linspace(0,1,len(curve)),V(curve))(np.linspace(0,1,18))
        t=ring(12)
        tan=norm(np.gradient(p,axis=0))
        n=norm(np.cross([1,0,0],tan));u=norm(np.cross(tan,n))
        d=width*powr(cos(t),.43)[None,:,None]*u[:,None,:]+depth*powr(sin(t),.43)[None,:,None]*n[:,None,:]
        mesh(p[:,None,:]+d,co,back,mat,orient=d.reshape(-1,3))
    for side in (-1,1):
        strap([[side*.092,.691,-.158],[side*.1,.629,-.197],[side*.118,.565,-.224],[side*.132,.525,-.259]],.021,.006,'79402A')
        strap([[side*.093,.69,-.162],[side*.10,.63,-.202],[side*.118,.568,-.229],[side*.132,.525,-.262]],.015,.003,'B86833')
    roundbox(0,.453,-.285,.149,.110,.049,'86432b')
    roundbox(0,.452,-.296,.145,.104,.045,'AC5A32',power=.461)
    panel(0,.509,-.324,.148,.066,.034,'743a2d')
    panel(0,.514,-.331,.148,.064,.032,'C4753A')
    trim(0,.513,-.363,.135,.052,'FFCA7C',.00148)
    trim(0,.513,-.361,.143,.059,'8C4227',.00245)
    # Two keeper straps and brass studs.
    for side in (-1,1):
        x=.097*side
        roundbox(x,.422,-.349,.014,.050,.007,'692F25',steps=20)
        roundbox(x,.431,-.356,.012,.056,.005,'9A482A',steps=20)
        roundbox(x,.438,-.362,.017,.012,.005,'FFBF51',1,steps=16)
        roundbox(x,.438,-.366,.011,.0062,.0027,'733427',3,steps=12)
        roundbox(x,.435,-.369,.0023,.008,.002,'FFCC66',1,steps=10)
    # A stitched leaf rosette sits below a small enamel dewdrop.
    for side in (-1,1):
        for theta,L,W,co in [(.93,.052,.012,'78B78E'),(.46,.043,.013,'B4D7AB')]:
            t=np.linspace(.004,.996,12)
            start=V([side*.003,.485,-.374])
            line=V([side*sin(theta),cos(theta),cos(theta)*.24])
            lateral=V([side*cos(theta),-sin(theta),-.24*sin(theta)])
            p=start+L*t[:,None]*line
            d=np.sin(pi*t)[:,None,None]**.8*(W*cos(ring(10))[None,:,None]*lateral+.005*sin(ring(10))[None,:,None]*[0,0,1])
            mesh(p[:,None,:]+d,'E7E5B1' if theta<.5 else co,back,2 if theta<.5 else 0,orient=d.reshape(-1,3))
    roundbox(0,.482,-.375,.010,.010,.005,'FFCB5B',1,power=1,steps=16)
    # Clasp hardware, rolled blanket and contrast woven selvedge.
    def roll(x0,y,z,sections,co,mat=0,steps=24):
        t=ring(steps);rows=[]
        for dx,r in sections:rows.append(np.c_[np.full(len(t),x0+dx),y+r*cos(t),z+r*sin(t)])
        mesh(V(rows),co,back,mat)
    y,z=.602,-.271
    roll(0,y,z,[(-.178,.0001),(-.178,.030),(-.176,.038),(-.17,.043),(-.14,.044),(-.095,.042),(-.042,.043),(0,.044),(.042,.043),(.095,.042),(.14,.044),(.17,.043),(.176,.038),(.178,.030),(.178,.0001)],'197875')
    for side in (-1,1):
        for x in [.146,.157]:
            roll(side*x,y,z,[(-.003,.043),(-.002,.0445),(.002,.0445),(.003,.043)],'BDE1BD',0)
        roll(side*.098,y,z,[(-.015,.042),(-.013,.046),(-.01,.047),(.01,.047),(.013,.046),(.015,.042)],'753422',3)
        roll(side*.098,y,z,[(-.01,.046),(-.007,.048),(.007,.048),(.01,.046)],'B8642F',3)
        roundbox(side*.098,.599,-.318,.015,.010,.003,'F5B44D',1,tilt=0,steps=14)
        t=np.linspace(0,pi*4.3,45);r=np.linspace(.004,.039,len(t))
        path(np.c_[np.full(len(t),side*.178),y+r*cos(t),z+r*sin(t)],.0021,'63B6A4',back,0,6)
pack()
def lashes():
    # The upper eyelid sweeps across the iris. Keep the drawn lash on its rim.
    for jid in [29,30]:
        def lid(x):
            j=np.zeros((len(x),4),int);j[:,0]=jid
            w=np.zeros_like(j,dtype=float);w[:,0]=1
            return j,w
        boundary=a.read(0)[a.read(3)[:,0]==jid][:33][3:30]
        radius=.0021*np.sin(np.linspace(.10,pi-.10,len(boundary)))**.48
        path(boundary,radius,'503024',lid,3,6)
lashes()
def correct_strikes():
    from scipy.spatial.transform import Rotation
    # In the 3.0 base asset the two palms crossed behind the belly surface.
    # Keep each original signed beat curve, anticipation, time and finger motion.
    # Solve the shoulder, elbow and palm arcs around the rounded belly instead.
    for clip in g['animations']:
        if clip['name'] not in ('BellyLeft','BellyRight','BellyDrum'):continue
        tracks={ch['target']['node']:clip['samplers'][ch['sampler']] for ch in clip['channels'] if ch['target']['path']=='rotation'}
        for label,sign in [('L',1),('R',-1)]:
            def node(b):return a.names[b+'.'+label]
            i=node('UpperArm')
            axis=a.axes['UpperArm.'+label]
            delta=axis*Rotation.from_quat(a.q[i]).inv()*Rotation.from_quat(a.read(tracks[i]['output']))*axis.inv()
            amount=delta.as_euler('xyz',degrees=True)[:,0]/-12
            hit=np.maximum(0,amount)[:,None];prep=np.maximum(0,-amount)[:,None]
            curve={'UpperArm':([-21.7,-6.7,16.4],[-29,-2,27]),'Forearm':([8,-6.6,-5.2],[20,24,7]),'Hand':([13.3,-7.5,-1.7],[6,32,8])}
            for name,base,ratio in [('UpperArm','UpperArm',1),('Forearm','Forearm',1),('Hand','Hand',1),('ShoulderFlex','UpperArm',.5),('ElbowFlex','Forearm',.5)]:
                x,y=curve[base]
                angles=(hit*x+prep*y)*[1,sign,sign]*ratio
                i=node(name);axis=a.axes[name+'.'+label]
                q=(Rotation.from_quat(a.q[i])*axis.inv()*Rotation.from_euler('xyz',angles,degrees=True)*axis).as_quat()
                assert len(q)==len(a.read(tracks[i]['input']))
                tracks[i]['output']=acc(q,'VEC4')
correct_strikes()
if __name__=='__main__':produce()
