"""Lightweight articulated rigs. Pivots are fractions of the normalized major axis."""
import numpy as np
from scipy.spatial.transform import Rotation
from binary import Model
from sources import CACHE, FILES

def ramp(x,lo,hi):
    t=np.clip((x-lo)/(hi-lo),0,1)
    return t*t*(3-2*t)

def region(x,lo,hi,pad):
    return ramp(x,lo-pad,lo)*ramp(x,hi+pad,hi)

def pulse(t,peak,width):
    return (np.maximum(0,1-((t-peak)/width)**2))**2

class Rig:
    def __init__(self,key,extent,axis=1,heading=0):
        self.key=key
        src=np.load(CACHE/f'{key}.npz')
        self.model=Model(key)
        self.category=FILES[key].parent.name
        self.model.material(src['tex'].tobytes(),metal=.19 if self.category in ('机甲','载具','道具','武器') else .02)
        angle=Rotation.from_euler('y',heading,degrees=True)
        p=angle.apply(src['p'])
        p-=(p.min(0)+p.max(0))*.5
        p[:,1]-=p[:,1].min()
        p/=np.ptp(p[:,axis])
        self.p=p
        self.whd=np.ptp(p,axis=0)
        self.x,self.y,self.z=p.T
        self.scale=extent
        self.normal=angle.apply(src['n'])
        self.uv=src['uv']
        self.ix=src['ix']
        self.size=int(src['size'])
        self.cross=int(src['patches'])
        self.names=[]
        self.pivots=[]
        self.parents=[]
        self.weights=[]
        self.animations={}
        self.joint('base',None,(0,0,0),np.ones(len(p)))

    def joint(self,name,parent,pivot,mask):
        assert name not in self.names
        self.names.append(name)
        self.pivots.append(np.array(pivot,dtype=float)*self.scale)
        self.parents.append(-1 if not parent else self.names.index(parent))
        mask=np.clip(np.broadcast_to(mask,len(self.p)),0,1)
        # A joint takes weight from all prior layers and leaves the edge blend.
        for prev in self.weights:
            prev*=1-mask
        self.weights.append(mask.astype(float))

    def clip(self,name,sec,count=33):
        self.current=self.model.clip(name)
        self.t=np.linspace(0,1,count)
        self.time=self.t*sec
        self.animations[name]=sec
        return self.t,self.t*(2*np.pi)

    def move(self,name,rx=0,ry=0,rz=0,dx=0,dy=0,dz=0):
        idx=self.names.index(name)
        def stack(params):
            return np.stack([np.broadcast_to(x,self.time.shape) for x in params],axis=1)
        tr=stack((dx,dy,dz))
        ang=stack((rx,ry,rz))
        if np.max(np.abs(ang))>1.e-7:
            self.model.track(self.current,idx,'rotation',self.time,
                             Rotation.from_euler('xyz',ang,degrees=True).as_quat())
        if np.max(np.abs(tr))>1.e-7:
            pos=self.pivots[idx].copy()
            if idx:
                pos-=self.pivots[self.parents[idx]]
            self.model.track(self.current,idx,'translation',self.time,pos+tr*self.scale)

    def blend_weights(self):
        # Diffuse skin weights along actual surface edges after welding UV twins.
        # This avoids a weight break at a seam, avoids coupling adjacent limbs
        # across an air gap and leaves resting contacts pinned.
        from scipy.sparse import csr_matrix
        p,unique,remap=np.unique(self.p,axis=0,return_index=True,return_inverse=True)
        src=np.stack(self.weights,1)[unique]
        tri=remap[self.ix]
        i,j=tri.ravel(),np.roll(tri,1,axis=1).ravel()
        edge=np.maximum(1.e-4,np.linalg.norm(p[i]-p[j],axis=1))
        adjacency=csr_matrix((1/edge,(i,j)),shape=(len(p),len(p)))
        adjacency=adjacency+adjacency.T
        degree=np.maximum(adjacency.sum(1).A,1.e-8)
        smooth=src.copy()
        iterations={1896:3,1929:4,1930:8,1865:18,1910:17,1934:11}.get(self.key,12)
        for _ in range(iterations):
            smooth+=.63*((adjacency@smooth)/degree-smooth)
        if self.key not in (1896,1929,1875,1919,1922,1942):
            anchored=ramp(p[:,1],.022,.093)[:,None]
            smooth=src*(1-anchored)+smooth*anchored
        return smooth[remap]

    def finish(self):
        m=self.model
        nodes=m.doc['nodes']
        inv=np.repeat(np.eye(4)[None,:,:],len(self.names),axis=0)
        for i,name in enumerate(self.names):
            pos=self.pivots[i].copy()
            parent=self.parents[i]
            if parent>=0:
                pos-=self.pivots[parent]
                nodes[parent].setdefault('children',[]).append(i)
            nodes.append(dict(name=name,translation=pos.tolist()))
            inv[i,3,:3]=-self.pivots[i]
        m.doc['skins']=[dict(joints=list(range(len(self.names))),skeleton=0,inverseBindMatrices=m.array(inv.reshape(-1,16)))]
        m.doc['scenes'][0]['nodes']=[0,len(nodes)]
        nodes.append(dict(name='Catalog_'+str(self.key),mesh=0,skin=0))
        weights=self.blend_weights()
        if weights.shape[1]<4:
            weights=np.pad(weights,((0,0),(0,4-weights.shape[1])))
        order=np.argsort(-weights,axis=1)[:,:4]
        values=np.take_along_axis(weights,order,axis=1)
        order[values<1.e-8]=0
        m.primitive(self.p*self.scale,self.normal,self.uv,self.ix,order,values)
        length=m.save()
        print(self.key, self.scale, np.round(self.whd*self.scale,3),len(self.names),len(self.ix),length,flush=True)
        return dict(key=self.key,dimensions=np.round(self.whd*self.scale,4).tolist(),bones=len(self.names),clips=self.animations,
                    texture=self.size,seamFaces=self.cross,triangles=len(self.ix),vertices=len(self.p),bytes=length)


def whale(r):
    x,y,z=r.x,r.y,r.z
    r.joint('float','base',(0,.29,.03),1.)
    r.joint('tailBase','float',(0,.285,-.047),ramp(z,.045,-.15))
    r.joint('tailBend','tailBase',(0,.302,-.26),ramp(z,-.16,-.34))
    r.joint('fluke','tailBend',(0,.437,-.43),ramp(z,-.36,-.455)*ramp(y,.305,.513))
    for sign,side in ((1,'L'),(-1,'R')):
        w=ramp(x*sign,.105,.18)*ramp(y,.27,.18)*region(z,-.05,.32,.03)
        r.joint('fin'+side,'float',(.127*sign,.189,.197),w)
        r.joint('finTip'+side,'fin'+side,(.242*sign,.115,.112),w*ramp(sign*x,.194,.3))
    for name,duration,drive in [('idle',5.8,.5),('work',4.25,.75),('swim',3.35,1),('respond',3.85,1.15),('yield',4,.87)]:
        t,a=r.clip(name,duration,49)
        greet=pulse(t,.53,.4) if name=='respond' else 0
        turn=pulse(t,.48,.46) if name=='yield' else 0
        lift=pulse(t,.58,.38) if name=='work' else 0
        r.move('float',-2.2*drive*np.sin(a)-6*greet-3.4*lift,2.8*drive*np.sin(a-.3)+9*turn,
               1.7*drive*np.cos(a)+6*greet+5*turn,dy=.016*drive*np.sin(a-.65)+.032*greet+.021*lift)
        r.move('tailBase',9*drive*np.sin(a-.84),3*drive*np.cos(a-.1)-7*turn)
        r.move('tailBend',12*drive*np.sin(a-1.83),3.5*drive*np.sin(a-.3)-7*turn)
        r.move('fluke',17*drive*np.sin(a-2.65),2*np.sin(a-2),3*drive*np.sin(a-.5))
        for sign,side in ((1,'L'),(-1,'R')):
            q=a+.24*sign
            r.move('fin'+side,4*drive*np.cos(q),sign*(6*drive*np.sin(q)+4*greet),
                   sign*(12*drive*np.sin(q-.65)+(25 if sign==1 else 6)*greet)+9*turn)
            r.move('finTip'+side,3*drive*np.cos(q-1),sign*3*drive*np.cos(q),sign*9*drive*np.sin(q-1.53))


def keeper(r):
    x,y,z=r.x,r.y,r.z
    r.joint('chest','base',(0,.504,0),ramp(y,.455,.56))
    r.joint('gaze','chest',(0,.865,0),ramp(y,.86,.903)*ramp(abs(x),.135,.077))
    for s,k in ((1,'L'),(-1,'R')):
        mask=ramp(x*s,.248-.063*ramp(y,.47,.75),.29-.04*ramp(y,.47,.75))*ramp(y,.149,.207)
        r.joint('shoulder'+k,'chest',(.235*s,.775,-.025),mask)
        r.joint('elbow'+k,'shoulder'+k,(.355*s,.582,-.012),mask*ramp(y,.612,.561))
        r.joint('fist'+k,'elbow'+k,(.377*s,.383,.051),mask*ramp(y,.392,.34))
    for name,duration in [('idle',4.25),('work',3.2),('respond',2.3),('yield',1.9),('windup',1),('strike',.68),('stagger',1.24)]:
        t,a=r.clip(name,duration)
        if name=='windup':
            load=ramp(t,0,.84)
            hit=0
        elif name=='strike':
            load=ramp(t,.32,0)
            hit=pulse(t,.35,.35)
        else:
            load=hit=0
        stagger=pulse(t,.24,.24)-.35*pulse(t,.61,.3) if name=='stagger' else 0
        signal=pulse(t,.54,.45) if name=='respond' else 0
        check=pulse(t,.5,.48) if name=='work' else 0
        turn=pulse(t,.5,.49) if name=='yield' else 0
        ambient=np.sin(a)*(1 if name=='idle' else .4)
        r.move('chest', 1.2*ambient-7*load+13*hit-15*stagger+5*check, -18*load+17*hit+14*turn, 3*load-4*hit-5*stagger)
        r.move('gaze',-1.4*ambient+7*load-7*hit+15*check+9*signal, 9*np.sin(a)*(.2+check)+16*load-14*hit-9*turn+9*signal)
        r.move('shoulderR',-2*ambient+38*load-81*hit+17*stagger-28*check, -3*load+17*hit, -16*load-5*stagger)
        r.move('elbowR',-3*ambient-72*load-7*hit-27*check-11*stagger)
        r.move('fistR',12*load-6*hit-5*stagger,26*check,-22*hit)
        r.move('shoulderL',2*ambient-22*load+24*hit+13*stagger-31*signal, 0,13*load+21*signal-7*turn)
        r.move('elbowL',-2*ambient-16*load-25*hit-81*signal-15*turn)
        r.move('fistL',-8*signal,12*check,19*signal*np.sin(a*2))


