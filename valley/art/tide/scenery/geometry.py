"""Single-pass, quantized vista geometry. Local Y is up, viewer at -Z."""
import struct
import math
import numpy as np

def hue(c):
    if isinstance(c,str):
        return np.array(tuple(bytes.fromhex(c.strip('#'))),float)
    return np.array(c,float)

class Model:
    def __init__(self):
        self.v=[]
        self.t=[]
        self.uv=[]
        self.colors=[]
        self.light=np.array([-.48,.73,-.486])
    def add(self,vertices,triangles,uv=None,color=None):
        n=len(vertices)
        self.t.extend(np.asarray(triangles,'i4').reshape(-1,3)+len(self.v))
        self.v.extend(vertices)
        self.uv.extend(np.zeros((n,2)) if uv is None else uv)
        if color is None:
            self.colors.extend(np.full((n,4),255))
        else:
            colors=np.broadcast_to(color,(n,3))
            self.colors.extend(np.column_stack((colors,np.zeros(n))))
    def face(self,vertices,c,center=None,flat=False):
        v=np.asarray(vertices)
        normal=np.cross(v[1]-v[0],v[2]-v[0])
        d=np.linalg.norm(normal)
        if d<.0000001:return
        normal=normal/d
        if center is not None and np.dot(normal,v.mean(axis=0)-center)<0:
            v=v[::-1]
            normal=-normal
        strength=1 if flat else .74+.30*normal.dot(self.light)+.08*normal[1]
        self.add(v,[(0,j,j+1) for j in range(1,len(v)-1)],color=hue(c)*strength)
    def box(self,pos,size,c,angle=0,flat=False):
        v=np.asarray([[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]])*np.array(size)*.5
        co,si=math.cos(angle),math.sin(angle)
        v=v@np.array([[co,0,-si],[0,1,0],[si,0,co]])+pos
        for f in ([0,1,2,3],[4,5,6,7],[0,4,7,3],[1,2,6,5],[2,3,7,6],[0,1,5,4]):
            self.face(v[f],c,pos,flat)
    def rod(self,a,b,r,c,end=None,n=8,flat=False):
        a,b=np.array(a),np.array(b)
        u=b-a
        u=u/np.linalg.norm(u)
        t=np.cross(u,[0,1,0] if abs(u[1])<.98 else [1,0,0])
        t/=np.linalg.norm(t)
        l=np.cross(u,t)
        theta=np.arange(n)*2*np.pi/n
        off=np.cos(theta)[:,None]*t+np.sin(theta)[:,None]*l
        front=a+r*off
        back=b+(r if end is None else end)*off
        mid=(a+b)*.5
        for j in range(n):
            self.face([front[j-1],front[j],back[j],back[j-1]],c,mid,flat)
        self.face(front,c,mid,flat)
        self.face(back,c,mid,flat)
    def orb(self,pos,r,c,n=7,flat=False):
        a=np.arange(n)*2*np.pi/n
        # Poles and three rings, with slight ambient occlusion around the base.
        latitude=np.array([-.93,-.46,.14,.68,.96])
        ring=[]
        for y in latitude:
            s=np.sqrt(1-y*y)
            ring.append(np.column_stack((s*np.cos(a),np.full(n,y),s*np.sin(a)))*r+pos)
        self.face(ring[0],c,pos,flat)
        self.face(ring[-1],c,pos,flat)
        for k in range(1,len(ring)):
            for j in range(n):
                self.face([ring[k-1][j-1],ring[k-1][j],ring[k][j],ring[k][j-1]],c,pos,flat)
    def encode(self,textured):
        v=np.array(self.v)
        uv=np.array(self.uv)
        color=np.clip(np.round(self.colors),0,255).astype('u1')
        t=np.array(self.t)
        if not np.all(np.abs(v)<1) or not np.all((uv>=0)&(uv<=1)):raise ValueError('bounds')
        assert len(t)>0 and t.min()>=0 and t.max()<len(v)
        pos=np.round(v*32767).astype('<i2')
        st=np.round(uv*65535).astype('<u2')
        # Discard sub-quantization details, compact shared corners.
        a,b,c=np.transpose(pos[t].astype('f8'),(1,0,2))
        t=t[(np.cross(b-a,c-a)!=0).any(axis=1)]
        packed=np.concatenate([x.view('u1').reshape(len(x),-1) for x in (pos,st,color)],axis=1)
        used,indices=np.unique(t,return_inverse=True)
        packed=packed[used]
        rows,indices2=np.unique(packed,axis=0,return_inverse=True)
        faces=indices2.ravel()[indices.ravel()].astype('<u2')
        return struct.pack('<4sHHH',b'VST2',len(rows),len(t),int(textured))+rows.tobytes()+faces.tobytes()

def unpack(blob):
    tag,n,f,mode=struct.unpack_from('<4sHHH',blob)
    assert tag==b'VST2' and n>=3 and f>0 and len(blob)==10+n*14+f*6
    a=np.frombuffer(blob,dtype=[('p','<i2',3),('uv','<u2',2),('color','u1',4)],count=n,offset=10)
    t=np.frombuffer(blob,dtype='<u2',offset=10+n*14).reshape(-1,3)
    assert t.max()<n
    return a['p'].astype('f4')/32767,a['uv'].astype('f4')/65535,a['color'],t,mode
