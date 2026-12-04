"""Build the frog's connected skin in metres. Body rings follow the measured front and profile.

The shoulder sockets share vertices with the arm tubes. The hand and foot isosurfaces
are cut at the wrist/ankle and stitched to the limbs; they stay independent of the belly.
"""
import json
import math
import sys
from collections import Counter
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter
from scipy.sparse import coo_matrix, diags

SRC = Path(__file__).resolve().parent
ROOT = SRC.parents[1]
QA = ROOT / 'verification' / 'milk_frog'
sys.path.insert(0, str(SRC.parent))
from sculpt import surface_nets, smooth_union

TAU = 2*math.pi
N = 64
V = lambda *xyz: np.array(xyz, dtype=float)

def unit(a):
    return a / np.linalg.norm(a)

def smooth(a,b,x):
    t = np.clip((x-a)/(b-a),0,1)
    return t*t*(3-2*t)

# z, horizontal half-width, front and rear y, with the foreground arms removed.
PROFILE = np.array([
    [.165,.165,-.092,.073],[.18,.185,-.147,.105],[.21,.229,-.200,.157],
    [.24,.242,-.235,.199],[.28,.262,-.262,.231],[.32,.276,-.281,.247],
    [.36,.282,-.290,.257],[.4,.282,-.291,.262],[.445,.275,-.288,.260],
    [.49,.264,-.278,.253],[.54,.252,-.258,.241],[.59,.236,-.230,.224],
    [.64,.223,-.197,.204],[.68,.212,-.176,.188],[.71,.201,-.166,.172],
    [.735,.190,-.165,.163],[.76,.1805,-.170,.155],[.79,.171,-.185,.143],
    [.811,.165,-.201,.136],[.822,.164,-.210,.133],[.83,.162,-.211,.131],
    [.841,.161,-.216,.128],[.853,.158,-.214,.122],[.87,.154,-.208,.116],
    [.89,.149,-.201,.109],[.91,.144,-.191,.099],[.93,.136,-.179,.089],
    [.95,.121,-.160,.075],[.97,.101,-.136,.051],[.985,.076,-.111,.031],
    [.995,.045,-.080,.000],[1,0,-.040,-.040]])
WIDTH = PchipInterpolator(PROFILE[:,0], PROFILE[:,1]**2)
CENTER = PchipInterpolator(PROFILE[:,0],(PROFILE[:,2]+PROFILE[:,3])/2)
DEPTH = PchipInterpolator(PROFILE[:,0],((PROFILE[:,3]-PROFILE[:,2])/2)**2)

def parameters(z):
    z = np.clip(z,.165,1)
    return np.sqrt(np.maximum(WIDTH(z),0)), CENTER(z), np.sqrt(np.maximum(DEPTH(z),0))

def section(theta,z):
    rx,cy,ry=parameters(z)
    # The short muzzle projects only at the centre of the face. Applying its profile
    # to every meridian would leave a horizontal crease around the back of the head.
    ct=math.cos(theta)
    muzzle=.018*math.exp(-((z-.842)/.035)**2)
    return V(rx*math.sin(theta),cy-ry*ct+muzzle*(.5*(1+ct)-max(0,ct)**5),z)

def front_y(x,z):
    rx,cy,ry=parameters(z)
    return cy-ry*np.sqrt(np.maximum(0,1-(x/rx)**2))

def blend(a,b,t):
    w=Counter({k:v*(1-t) for k,v in a.items()})
    w.update({k:v*t for k,v in b.items()})
    return dict(w)

def bw(name):
    return {name:1.}

def joint(a,m,b,t):
    middle=.84*(1-abs(2*t-1))
    return {a:1-t-middle/2,m:middle,b:t-middle/2}

def side(s):
    return '.L' if s==1 else '.R'

class Skin:
    def __init__(self):
        self.v=[];self.w=[];self.uv=[];self.f=[];self.mat=[];self.pigment=[]
    def vertex(self, point, weights, uv, pigment=1.):
        idx=len(self.v);self.v.append(np.asarray(point));self.w.append(weights);self.uv.append(uv);self.pigment.append(pigment)
        return idx
    def face(self, indices, material=0):
        self.f.append(list(indices));self.mat.append(material)
    def rings(self, a,b, material=0):
        for j in range(len(a)):
            k=(j+1)%len(a)
            self.face([a[j],a[k],b[k],b[j]],material)
    def join_rings(self, a,b, center,axis1,axis2,material):
        def ordered(ring):
            raw=np.array([self.v[i]-center for i in ring])
            angles=np.mod(np.arctan2(raw@axis2,raw@axis1),TAU)
            ids=np.argsort(angles)
            return [ring[i] for i in ids], [*angles[ids],angles[ids[0]]+TAU]
        a,ta=ordered(a);b,tb=ordered(b)
        i=j=0
        while i<len(a) or j<len(b):
            ai,bi=a[i%len(a)],b[j%len(b)]
            if j==len(b) or (i<len(a) and ta[i+1]<tb[j+1]):
                self.face([ai,a[(i+1)%len(a)],bi],material);i+=1
            else:
                self.face([ai,b[(j+1)%len(b)],bi],material);j+=1

def trunk_weights(x,y,z):
    hips_spine=smooth(.275,.47,z); spine_chest=smooth(.445,.66,z); chest_head=smooth(.69,.823,z)
    w={'Hips':1-hips_spine,'Spine':hips_spine*(1-spine_chest),
       'Chest':hips_spine*spine_chest*(1-chest_head),'Head':hips_spine*spine_chest*chest_head}
    s=1 if x>=0 else -1
    collar=.56*smooth(.10,.225,abs(x))*math.exp(-((z-.615)/.095)**2-((y+.010)/.135)**2)
    suff=side(s)
    w=blend(w,bw('Clavicle'+suff),collar)
    sleeve=.28*smooth(.12,.23,abs(x))*math.exp(-((z-.622)/.093)**2-((y+.035)/.125)**2)
    w=blend(w,bw('ShoulderFlex'+suff),sleeve)
    leg=(1-smooth(.165,.305,z))*smooth(.045,.135,abs(x))*.90*math.exp(-((y-.002)/.153)**4)
    return blend(w,bw('Thigh'+suff),leg)

S_LEVELS = np.array([.21,.222,.239,.258,.28,.303,.327,.352,.377,.4,.425,.45,.475,.5,
              .522,.544,.566,.588,.61,.632,.654,.676,.698,.72,.738,.756,.774,.791,.804,
              .815,.823,.83,.838,.847,.861,.877,.894,.91,.926,.942,.956,.969,.979,
              .986,.992,.996,.9985])
SOCKET_LOW,SOCKET_HIGH=14,23
SOCKET_C,SOCKET_HALF=14,6

def socket_boundary():
    lo,hi=SOCKET_C-SOCKET_HALF,SOCKET_C+SOCKET_HALF
    zl,zh=SOCKET_LOW,SOCKET_HIGH
    return ([(i,zl) for i in range(lo,hi)]+[(hi,j) for j in range(zl,zh)]+
            [(i,zh) for i in range(hi,lo,-1)]+[(lo,j) for j in range(zh,zl,-1)])

def torso(mesh):
    rings=[]
    mouth_low=int(np.flatnonzero(S_LEVELS==.823)[0]);mouth_high=mouth_low+1
    mouth_half=5
    for j,height in enumerate(S_LEVELS):
        ring=[]
        for i in range(N):
            signed_i=i if i<=N/2 else i-N
            s=1 if signed_i>=0 else -1
            a=(abs(signed_i)-SOCKET_C)/SOCKET_HALF
            cz=(S_LEVELS[SOCKET_LOW]+S_LEVELS[SOCKET_HIGH])/2
            half_z=(S_LEVELS[SOCKET_HIGH]-S_LEVELS[SOCKET_LOW])/2
            b=(height-cz)/half_z
            # Concentric rounded-square mapping gives the arm an oval socket and fair corners.
            influence=(1-smooth(1,1.7,max(abs(a),abs(b))))
            aa=a*(1-.287*min(b*b,1)*influence)
            bb=b*(1-.287*min(a*a,1)*influence)
            th=s*(SOCKET_C+aa*SOCKET_HALF)/N*TAU
            z=cz+bb*half_z
            mouth_edge=j in (mouth_low,mouth_high) and abs(signed_i)<=mouth_half
            if mouth_edge:
                t=signed_i/mouth_half
                half_gap=.00043+.00335*(1-t*t)**.84
                z=.8275-.0006*t*t+(half_gap if j==mouth_high else -half_gap)
            p=section(th,z)
            if mouth_edge:p[1]-=(.0018 if j==mouth_high else .0006)*(1-t*t)
            uv=((th/TAU+.5)%1,.19+.80*z)
            ring.append(mesh.vertex(p,trunk_weights(*p),uv))
        rings.append(ring)
    for j in range(len(rings)-1):
        for i in range(N):
            mid=i+.5 if i+.5<N/2 else i+.5-N
            if SOCKET_LOW<=j<SOCKET_HIGH and abs(abs(mid)-SOCKET_C)<SOCKET_HALF:
                continue
            if j==mouth_low and abs(mid)<mouth_half:continue
            k=(i+1)%N
            mesh.face([rings[j][i],rings[j][k],rings[j+1][k],rings[j+1][i]])
    pole=mesh.vertex(V(0,-.04,1),bw('Head'),(.5,.99))
    for i in range(N):
        mesh.face([rings[-1][i],rings[-1][(i+1)%N],pole])
    inner=[]
    for i in range(-mouth_half,mouth_half+1):
        lo,hi=rings[mouth_low][i%N],rings[mouth_high][i%N]
        p=(mesh.v[lo]+mesh.v[hi])/2
        p[1]+=.00035+.0040*(1-(i/mouth_half)**2)
        inner.append(mesh.vertex(p,bw('Head'),(.5,.85)))
    for k in range(2*mouth_half):
        a,b=(k-mouth_half)%N,(k-mouth_half+1)%N
        mesh.face([rings[mouth_low][a],rings[mouth_low][b],inner[k+1],inner[k]],2)
        mesh.face([inner[k],inner[k+1],rings[mouth_high][b],rings[mouth_high][a]],2)
    for k,i in [(0,-mouth_half),(len(inner)-1,mouth_half)]:
        mesh.face([rings[mouth_low][i%N],inner[k],rings[mouth_high][i%N]],2)
    return rings

SH,EL,WR=V(.182,-.026,.625),V(.252,-.082,.500),V(.205,-.199,.426)
HIP,KNEE,ANK=V(.127,.006,.245),V(.139,-.042,.153),V(.137,.005,.066)
D=unit(V(-.735,-.635,-.191));H=unit(np.cross(V(0,0,1),D));U=unit(np.cross(D,H))
def hand_point(f,h,u):
    center=WR+D*f-H*(f*f/.62)+U*u
    # The relaxed digits drape over the convex abdomen. Place each digit's centre
    # just outside the local skin instead of letting the fingertips disappear inside it.
    center[1]+=smooth(.010,.081,f)*(front_y(center[0],center[2])-.018-center[1])
    return center+H*h

DIGITS = {
 'Thumb':[(.019,.001,.031,.020),(.054,.005,.042,.016),(.081,-.003,.050,.0135)],
 'Index':[(.030,.002,.012,.021),(.075,.007,.015,.016),(.108,-.004,.012,.0140)],
 'Middle':[(.030,0,-.009,.021),(.075,.004,-.017,.016),(.104,-.007,-.020,.0140)],
 'Little':[(.025,-.001,-.025,.019),(.062,.001,-.039,.015),(.088,-.009,-.051,.0125)]}

def arms(mesh,rings,s):
    suff=side(s);mirror=V(s,1,1)
    rim=[rings[j][s*i%N] for i,j in socket_boundary()]
    coords=np.array([[(i-SOCKET_C)/SOCKET_HALF,(2*j-SOCKET_HIGH-SOCKET_LOW)/(SOCKET_HIGH-SOCKET_LOW)]
                     for i,j in socket_boundary()])
    ang=np.arctan2(coords[:,1],coords[:,0]);previous=rim
    stations=np.array([
      [.206,-.037,.596,.087,.068],[.217,-.041,.580,.085,.070],[.230,-.047,.559,.080,.071],
      [.240,-.055,.539,.074,.070],[.248,-.066,.517,.069,.068],[*EL,.066,.065],
      [.253,-.095,.486,.062,.062],[.250,-.115,.475,.060,.061],[.243,-.136,.465,.058,.059],
      [.232,-.158,.451,.055,.056],[.219,-.182,.436,.051,.052],[*(WR-D*.003),.045,.050]])
    centers=stations[:,:3]
    arc=np.r_[0,np.cumsum(np.linalg.norm(np.diff(np.vstack(([.184,-.008,.625],centers)),axis=0),axis=1))]
    def arm_w(t):
        w=joint('Clavicle'+suff,'ShoulderFlex'+suff,'UpperArm'+suff,smooth(-.020,.115,t))
        elbow=joint('UpperArm'+suff,'ElbowFlex'+suff,'Forearm'+suff,smooth(arc[6]-.065,arc[6]+.063,t))
        w=blend(w,elbow,smooth(arc[6]-.066,arc[6]-.025,t))
        return blend(w,bw('Hand'+suff),smooth(arc[-1]-.04,arc[-1]+.026,t))
    last_back=None
    for j,(x,y,z,rback,rup) in enumerate(stations):
        p=V(x,y,z)
        prev=V(.184,-.008,.625) if j==0 else centers[j-1]
        nex=WR+D*.012 if j==len(stations)-1 else centers[j+1]
        tangent=unit(nex-prev)
        back=unit(V(0,1,0)-tangent*tangent[1]) if last_back is None else unit(last_back-tangent*np.dot(last_back,tangent))
        up=unit(np.cross(tangent,back));last_back=back
        # Blend to the wrist's flattened cross-section while keeping the seam continuous.
        handmix=float(smooth(arc[-1]-.075,arc[-1],arc[j+1]))
        ring=[]
        for a in ang:
            radial=back*math.cos(a)+up*math.sin(a)
            radial=unit(radial)
            ell=1/math.sqrt((np.dot(radial,H)/.045)**2+(np.dot(radial,U)/.050)**2+max(0,np.dot(radial,D)**2)/.047**2)
            off=(rback*back*math.cos(a)+rup*up*math.sin(a))*(1-handmix)+radial*ell*handmix
            v=(p+off)*mirror
            # Longitudinal and circumferential coordinates both vary so the packed
            # tangent-space pore normal has a defined basis at the wrist and elbow.
            ucoord=(.70 if s==1 else .13)+.14*((a+math.pi)/TAU)
            vcoord=.19+.80*(.628-.202*arc[j+1]/arc[-1])
            ring.append(mesh.vertex(v,arm_w(arc[j+1]),(ucoord,vcoord)))
        if j==0:
            for mix in [.23,.48,.74]:
                bridge=[]
                for k,(a,outer,inner) in enumerate(zip(ang,rim,ring)):
                    start=mesh.v[outer]*mirror;end=mesh.v[inner]*mirror;z0=start[2]
                    rx,cy,ry=parameters(z0)
                    th=math.atan2(start[0]/rx,(cy-start[1])/ry)
                    tang=unit(section(th+.003,z0)-section(th-.003,z0))
                    vert=unit(section(th,z0+.001)-section(th,z0-.001))
                    normal=unit(np.cross(tang,vert))
                    inward=unit(-math.cos(a)*tang-math.sin(a)*vert+.21*normal)
                    length=np.linalg.norm(end-start);t=mix
                    pos=((2*t**3-3*t*t+1)*start+(t**3-2*t*t+t)*inward*length*.90+
                         (-2*t**3+3*t*t)*end+(t**3-t*t)*tangent*length*.74)
                    w=blend(mesh.w[outer],mesh.w[inner],t)
                    v=pos*mirror;uv=(1-t)*np.array(mesh.uv[outer])+t*np.array(mesh.uv[inner])
                    bridge.append(mesh.vertex(v,w,uv))
                mesh.rings(previous,bridge);previous=bridge
        mesh.rings(previous,ring);previous=ring
    # A regular brown ring carries the pigment border across the irregular palm topology.
    brown=[]
    for i in previous:
        v=mesh.v[i]+D*mirror*.002
        brown.append(mesh.vertex(v,mesh.w[i],(.16,.12)))
    mesh.rings(previous,brown,1)
    return brown

def legs(mesh,rings):
    a,b=rings[0][0],rings[0][N//2]
    pa,pb=mesh.v[a],mesh.v[b]
    seam=[]
    for t in np.linspace(0,1,15)[1:-1]:
        p=(1-t)*pb+t*pa
        p[2]-=.043*(math.sin(math.pi*t)**.72)
        seam.append(mesh.vertex(p,bw('Hips'),(.05,.19+.8*p[2])))
    bottom={}
    for s in (1,-1):
        suff=side(s);mirror=V(s,1,1)
        ring=[rings[0][s*i%N] for i in range(N//2+1)]+seam
        raw=np.array([mesh.v[i]*mirror for i in ring])
        ang=np.arctan2((raw[:,1]+.015)/.139,(raw[:,0]-.132)/.095)
        prev=ring
        for t,z,cx,cy,rx,ry in [(.48,.167,.134,-.008,.077,.109),(1,.151,.137,-.007,.067,.088),
               (1,.134,.138,-.006,.059,.077),(1,.115,.138,-.002,.0525,.071),
               (1,.097,.137,.000,.047,.064),(1,.083,.137,.002,.044,.061),
               (1,.072,.137,.004,.043,.0595)]:
            new=[]
            for k,th in enumerate(ang):
                p=V(cx+rx*math.cos(th),cy+ry*math.sin(th),z)
                if t<1:p=raw[k]*(1-t)+p*t
                h=p[2]
                leg=blend(bw('Shin'+suff),bw('Thigh'+suff),smooth(.105,.182,h))
                leg=blend(leg,bw('Foot'+suff),1-smooth(.046,.098,h))
                core=(1-smooth(.165,.246,h))*(.68+.32*smooth(.04,.13,abs(p[0])))
                w=blend(bw('Hips'),leg,core)
                leg_u=(.70 if s==1 else .13)+.14*((th+math.pi)/TAU)
                new.append(mesh.vertex(p*mirror,w,(leg_u,.19+.80*h)))
            mesh.rings(prev,new);prev=new
        brown=[]
        for i in prev:
            v=mesh.v[i]-V(0,0,.0015)
            brown.append(mesh.vertex(v,mesh.w[i],(.15,.12)))
        mesh.rings(prev,brown,1);bottom[s]=brown
    return bottom

def ellipsoid(p, center, radius, exponent=2):
    return ((sum((abs(c-a)/b)**exponent for c,a,b in zip(p,center,radius)))**(1/exponent)-1)*min(radius)

def capsule(p,a,b):
    delta=b[:3]-a[:3]
    t=np.clip(sum((c-v)*d for c,v,d in zip(p,a,delta))/np.dot(delta,delta),0,1)
    return sum((c-a[i]-t*delta[i])**2 for i,c in enumerate(p))**.5-(a[3]+t*(b[3]-a[3]))

def hand_field(p):
    f,h,u=p
    a=np.array([-.042,-.025,0,.023,.037,.049,.061,.073])
    h2=np.array([.041,.044,.045,.042,.036,.029,.019,.001])**2
    u2=np.array([.043,.048,.050,.054,.055,.048,.035,.001])**2
    at=np.clip(f,a[0],a[-1])
    rh=np.maximum(.00003,PchipInterpolator(a,h2)(at))**.5
    ru=np.maximum(.00003,PchipInterpolator(a,u2)(at))**.5
    out=((h/rh)**2+(u/ru)**2)**.5*rh-rh
    out=np.maximum(out,np.maximum(a[0]-f,f-a[-1]))
    for points in DIGITS.values():
        v=np.array(points);d=capsule(p,v[0],v[1]);d=smooth_union(d,capsule(p,v[1],v[2]),.002)
        out=smooth_union(out,d,.009)
    return out

YAW=math.radians(15)
TOE_SIDE=V(math.cos(YAW),math.sin(YAW),0)
TOE_FWD=V(math.sin(YAW),-math.cos(YAW),0)
TOE_C=V(.138,.004,0)
def foot_field(p):
    x,y,z=p
    dx=x-TOE_C[0];dy=y-TOE_C[1]
    a=dx*TOE_SIDE[0]+dy*TOE_SIDE[1]; f=dx*TOE_FWD[0]+dy*TOE_FWD[1]
    # A domed instep and three soft toes, with a rounded, shared ground plane.
    pad=ellipsoid((a,f,z),(0,.014,.039),(.061,.078,.037),2.25)
    ankle=ellipsoid((dx,dy,z),(-.001,0,.079),(.043,.060,.058))
    out=smooth_union(pad,ankle,.009)
    ball=ellipsoid((a,f,z),(.0,.060,.035),(.075,.050,.032),2.15)
    out=smooth_union(out,ball,.010)
    for off,forward,r,w,fan in [(-.049,.112,.027,.055,-.115),(.0,.122,.0285,.056,0),(.048,.103,.027,.052,.080)]:
        d=ellipsoid((a-fan*(f-.055),f,z),(off,forward,.030),(r,w,.034),2.50)
        out=smooth_union(out,d,.0065)
    # Intersection with a plane, filleted at the edges, makes a stable, weight-bearing sole.
    return -smooth_union(-out,z-.0018,.006)

def clipped_implicit(field,limits,step,axis,cut,keep_positive):
    # A surface-net cell can be ambiguous at the saddle between two soft toes. Choose
    # a subcell sampling origin with an unambiguous manifold before cutting the ankle.
    for attempt in range(12):
        offset=np.mod(attempt*np.array([.271,.413,.637]),1)*step
        axes=[np.arange(lo+shift,hi,step) for (lo,hi),shift in zip(limits,offset)]
        vals=gaussian_filter(field(np.ix_(*axes)),.45)
        raw,faces=surface_nets(vals,axes)
        edges=np.sort(np.stack((faces,np.roll(faces,-1,axis=1)),axis=2).reshape(-1,2),axis=1)
        counts=np.unique(edges,axis=0,return_counts=True)[1]
        if np.all(counts==2):break
    else:raise ValueError('Could not sample a manifold digital surface')
    coord=(raw[:,axis]-cut)*(1 if keep_positive else -1)
    vertices=[];poly=[];remap={};crossings={};boundary=set()
    def old(i):
        if i not in remap:remap[i]=len(vertices);vertices.append(raw[i])
        return remap[i]
    def cross(i,j):
        key=(min(i,j),max(i,j))
        if key not in crossings:
            t=coord[i]/(coord[i]-coord[j])
            crossings[key]=len(vertices);vertices.append(raw[i]+t*(raw[j]-raw[i]))
        n=crossings[key];boundary.add(n)
        return n
    for face in faces:
        fi=face.tolist();vs=[]
        for i,j in zip(fi,fi[1:]+fi[:1]):
            if coord[i]>=0:vs.append(old(i))
            if (coord[i]>=0)!=(coord[j]>=0):vs.append(cross(i,j))
        if len(vs)>=3:poly.append(vs)
    return np.array(vertices),poly,list(boundary)

def extremities(mesh,wrists,ankles):
    hv,hf,hb=clipped_implicit(hand_field,[(-.060,.14),(-.065,.07),(-.078,.083)],.0048,0,.001,True)
    fv,ff,fb=clipped_implicit(foot_field,[(.026,.276),(-.208,.106),(-.022,.17)],.00625,2,.069,False)
    for s in (1,-1):
        m=V(s,1,1);su=side(s)
        offset=len(mesh.v)
        for f,h,u in hv:
            share=smooth(.046,.086,f)
            distances=[]
            for pts in DIGITS.values():
                a,b=np.array(pts[-2:])
                t=np.clip((f-a[0])/(b[0]-a[0]),0,1)
                distances.append(((u-(a[2]+t*(b[2]-a[2])))/.013)**2+((h-(a[1]+t*(b[1]-a[1])))/.033)**2)
            rel=np.exp(-.8*(np.array(distances)-min(distances)));rel/=rel.sum()
            w=blend(bw('Hand'+su),{n+su:float(v) for n,v in zip(DIGITS,rel)},share)
            w=blend(w,bw('Forearm'+su),.23*(1-smooth(.001,.022,f)))
            lines=[]
            for pts in DIGITS.values():
                lines.append(np.interp(f,[pt[0] for pt in pts],[pt[2] for pt in pts]))
            borders=(np.array(lines[:-1])+np.array(lines[1:]))*.5
            valley=np.max(np.exp(-((u-borders)/.0051)**2))*smooth(.036,.068,f)*(1-smooth(.093,.113,f))
            mesh.vertex(hand_point(f,h,u)*m,w,(.1,.1),1-.28*valley)
        for face in hf:mesh.face([offset+i for i in face],1)
        mesh.join_rings(wrists[s],[offset+i for i in hb],WR*m,H*m,U*m,1)
        offset=len(mesh.v)
        for p in fv:
            f=float((p-TOE_C)@TOE_FWD)
            w=blend(bw('Foot'+su),bw('Toe'+su),smooth(.052,.132,f))
            w=blend(w,bw('Shin'+su),.48*smooth(.045,.088,p[2]))
            a=float((p-TOE_C)@TOE_SIDE)
            seams=[-.0245-.0575*(f-.055),.024+.040*(f-.055)]
            valley=max(math.exp(-((a-c)/.0055)**2) for c in seams)*smooth(.045,.094,f)*(1-smooth(.154,.177,f))
            mesh.vertex(p*m,w,(.15,.1),1-.38*valley)
        for face in ff:mesh.face([offset+i for i in face],1)
        mesh.join_rings(ankles[s],[offset+i for i in fb],(TOE_C+V(0,0,.0705))*m,V(s,0,0),V(0,1,0),1)

def create_bones():
    bones={}
    def add(name,h,t,parent=None):
        bones[name]={'head':list(h),'tail':list(t),'parent':parent}
    add('Root',[0,0,0],[0,0,.09])
    add('Hips',[0,0,.235],[0,0,.385],'Root')
    add('Spine',[0,0,.385],[0,.005,.54],'Hips')
    add('Chest',[0,.005,.54],[0,.007,.739],'Spine')
    add('Head',[0,.007,.739],[0,-.035,.98],'Chest')
    for s in (1,-1):
        m=V(s,1,1);sf=side(s)
        for name,a,b,parent in [('Clavicle',V(.045,0,.617),SH,'Chest'),('UpperArm',SH,EL,'Clavicle'+sf),
             ('Forearm',EL,WR,'UpperArm'+sf),('Hand',WR,hand_point(.056,0,0),'Forearm'+sf),
             ('Thigh',HIP,KNEE,'Hips'),('Shin',KNEE,ANK,'Thigh'+sf),
             ('Foot',ANK,TOE_C+TOE_FWD*.085+V(0,0,.027),'Shin'+sf),
             ('Toe',TOE_C+TOE_FWD*.085+V(0,0,.027),TOE_C+TOE_FWD*.164+V(0,0,.020),'Foot'+sf)]:
            add(name+sf,a*m,b*m,parent)
        for name,pts in DIGITS.items():
            a=pts[0];b=pts[-1]
            add(name+sf,hand_point(*a[:3])*m,hand_point(*b[:3])*m,'Hand'+sf)
        add('ShoulderFlex'+sf,SH*m,EL*m,'Clavicle'+sf)
        add('ElbowFlex'+sf,EL*m,WR*m,'UpperArm'+sf)
    return bones

def surface_texture():
    width,height=1024,1024
    rng=np.random.default_rng(73213)
    u,v=np.meshgrid((np.arange(width)+.5)/width,1-(np.arange(height)+.5)/height)
    z=(v-.19)/.80;theta=(u-.5)*TAU
    rx,_,_=parameters(z)
    x=rx*np.sin(theta)
    # Pigmentation follows the curved skin. There is no separate floating belly patch.
    dz=(z-.434)/.207
    dx=x/(.227*(1-.08*dz))
    dist=np.sqrt(dx**2+dz**2)
    fade=.018+.105*(1-smooth(-.80,.32,dz))
    cream=(1-smooth(1-fade,1+fade,dist))*(np.cos(theta)>0)
    main=np.array([250.,190.,48.])+smooth(.18,.99,z)[:,:,None]*np.array([3.,10.,9.])
    belly=np.array([250.,214.,151.])+smooth(.22,.64,z)[:,:,None]*np.array([2.,5.,5.])
    col=main*(1-cream[:,:,None])+belly*cream[:,:,None]
    # Fixed, low-contrast pigment and pores, independent of the studio lighting.
    cloud=gaussian_filter(rng.normal(size=(height,width)),10,mode='wrap');cloud/=cloud.std()
    fine=rng.normal(0,.62,size=(height,width))
    freck=gaussian_filter(rng.normal(size=(height,width)),1.4,mode='wrap');freck/=freck.std()
    noise=.48*cloud+fine-.64*np.maximum(freck-1.15,0)**2
    col+=noise[:,:,None]*[.90,1.18,1.22]
    Image.fromarray(np.clip(col,0,255).astype('uint8')).save(QA/'Skin-BaseColor.png',optimize=True)
    heightfield=gaussian_filter(rng.normal(size=(height,width)),1.05,mode='wrap')
    dy,dx=np.gradient(heightfield)
    normals=np.stack([-.31*dx,.31*dy,np.ones_like(dx)],axis=-1)
    normals/=np.linalg.norm(normals,axis=2,keepdims=True)
    Image.fromarray(np.rint((normals*.5+.5)*255).astype('uint8')).save(QA/'Skin-Normal.png',optimize=True)

def fair_weights(points,faces,values):
    # Diffuse only along connected skin edges. Fingers in contact with the abdomen
    # keep their own weights. This distributes scapular and hip movement beyond one edge loop.
    edges=np.unique(np.sort(np.concatenate([np.column_stack((f,np.roll(f,-1))) for f in faces],axis=0),axis=1),axis=0)
    a,b=edges.T
    lengths=np.linalg.norm(points[a]-points[b],axis=1)
    conductance=1/np.maximum(.003,lengths)
    graph=coo_matrix((np.tile(conductance,2),(np.r_[a,b],np.r_[b,a])),shape=(len(points),len(points))).tocsr()
    average=diags(1/np.asarray(graph.sum(axis=1)).ravel())@graph
    x,y,z=points.T
    shoulder=smooth(.105,.22,abs(x))*np.exp(-((y+.042)/.162)**4-((z-.596)/.120)**4)
    hip=np.exp(-((z-.207)/.069)**4)
    strength=(.44*shoulder+.28*hip)[:,None]
    result=values.copy()
    for _ in range(13):
        result+=strength*(average@result-result)
    return result

def build():
    QA.mkdir(exist_ok=True,parents=True)
    skin=Skin();rings=torso(skin)
    wrists={s:arms(skin,rings,s) for s in (1,-1)}
    ankles=legs(skin,rings)
    extremities(skin,wrists,ankles)
    # Remove the unused interior of the shoulder patches before building the armature modifier.
    used=sorted(set(i for f in skin.f for i in f));idx={v:i for i,v in enumerate(used)}
    bones=create_bones();keys=list(bones)
    dense=np.zeros((len(used),len(keys)))
    for k,i in enumerate(used):
        for n,v in skin.w[i].items():dense[k,keys.index(n)]=v
    fs=[[idx[i] for i in f] for f in skin.f];lengths=np.array([len(f) for f in fs],np.int16)
    dense=fair_weights(np.array(skin.v)[used],fs,dense)
    joints=np.argsort(-dense,axis=1)[:,:4].astype(np.int16)
    weights=np.take_along_axis(dense,joints,axis=1)
    weights[weights<.00001]=0;weights=(weights/weights.sum(axis=1,keepdims=True)).astype(np.float32)
    np.savez_compressed(QA/'skin.npz',v=np.array(skin.v)[used],uv=np.array(skin.uv)[used],
                        weights=weights,joints=joints,faces=np.concatenate(fs),lengths=lengths,materials=skin.mat,
                        pad_shade=np.array(skin.pigment)[used])
    (QA/'skeleton.json').write_text(json.dumps(bones,indent=1),'utf-8')
    surface_texture()
    print('Skin',len(used),'vertices',int(np.sum(lengths-2,dtype=int)),'triangles',len(bones),'body joints')

if __name__=='__main__': build()
