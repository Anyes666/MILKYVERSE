"""Milk-family travellers. Rig + original actor timing are from the local game.
Author in glTF metres, +Y up, +Z facing. Run using Python 3.10 with numpy/scipy."""
import sys
import json
from math import pi, sin, cos, sqrt, radians
from pathlib import Path
from copy import deepcopy
from functools import lru_cache
import numpy as np
from scipy.spatial.transform import Rotation
from scipy.interpolate import PchipInterpolator
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent))
from party_assets import Asset, OUT
from party_motion import curve

# Coat, fur shadow, jacket, trim, contrasting accessory, iris
PAL={
 'ember': 'ED562B 943037 B32A37 FF9232 3E2532 FFAE25',
 'brook': '68CBE7 3575AB 294990 59CEEF E83D47 28E5E8',
 'gale':  '2CB89A 0E625E 155757 A5ED9D EFA942 D4ED54',
 'moss':  'C86B35 753B27 458440 ABD652 F3AF32 81DB36',
 'volt':  'B496EE 614792 412A73 A65BE8 F6BB4B 66E5F5',
 'frost': 'F7FBFF 8FCFEF 3786C4 86E6FF B8AAFA 43C8FF',
 'dune':  'F6B744 A85926 69402C D38835 57BCBB F5A02F',
 'luna':  '6961BF 34376F 2E276D 8664D7 FCD061 8AF5FE',
}
MILK='FFF4D9'
WHITE='FFFDF3'
GOLD='FFBC44'
INK='20172A'
ROSE='F98879'
ALL=list(PAL)
SOURCE=Asset(HERE.parent/'refined'/'base'/'party-frog.glb')
V=np.asarray
@lru_cache(None)
def rgb(h):
    c=V(list(bytes.fromhex(h)))/255.
    return np.where(c>.04045, ((c+.055)/1.055)**2.4, c/12.92)

def unit(v):
    return v/np.linalg.norm(v,axis=-1,keepdims=True).clip(1e-12)

class Model:
    def __init__(self,k):
        self.k=k
        self.idx=ALL.index(k)
        self.parts=[[],[],[],[]]
        self.extra={}
        self.bone='Head'
        self.mat=0
        self.fur,self.shade,self.coat,self.trim,self.pop,self.iris=PAL[k].split()
        self.names={SOURCE.nodes[n]['name']:i for i,n in enumerate(SOURCE.joints)}
        self.rx=[.258,.275,.241,.258,.265,.252,.253,.253][self.idx]
        self.ry=[.196,.206,.211,.198,.2,.206,.207,.207][self.idx]
        self.ey=[.816,.821,.818,.821,.818,.819,.81,.818][self.idx]
        for s,l in ((-1,'R'),(1,'L')):
            self.add('Blink.'+l,'Head',(s*.105,self.ey,.19))
            self.add('Ear.'+l,'Head',(s*.14,.929,0))
            if k in ['gale','luna']:
                self.add('Plume.'+l,'Chest',(s*.11,.565,-.13))
        if k!='luna':self.add('Tail','Hips',(0,.323,-.12))

    def add(self,name,parent,p):
        self.extra[name]=(parent,p)
        self.names[name]=len(self.names)

    def mesh(self,xyz,tri,col,bone=None,mat=None,smooth=None):
        xyz=V(xyz,float).reshape(-1,3)
        tri=V(tri,int).reshape(-1,3)
        a,b,c=xyz[tri.T]
        normals=np.cross(b-a,c-a)
        n=np.zeros_like(xyz)
        for row in tri.T: np.add.at(n,row,normals)
        n=unit(n)
        if smooth is not None:n=smooth
        if isinstance(col,str):col=rgb(col)
        color=np.broadcast_to(col,xyz.shape).copy()
        # Three-quarter ambient modelling. Keep the upper planes light in game shade.
        color*=np.clip(.91+.115*n[:,1:2]+.045*n[:,2:3],.67,1)
        j=np.zeros((len(xyz),4),np.uint8)
        w=np.zeros((len(xyz),4),np.float32)
        bone=bone or self.bone
        if isinstance(bone,str):
            j[:,0]=self.names[bone]
            w[:,0]=1
        else:
            for i,(b,v) in enumerate(bone(xyz).items()):
                j[:,i]=self.names[b];w[:,i]=v
            w/=w.sum(axis=1,keepdims=True)
            j[w==0]=0
        self.parts[self.mat if mat is None else mat].append((xyz,n,color,j,w,tri))

    def loft(self,centers,u,v,col,N=16,bone=None,mat=None):
        """Closed elliptical sections. Tangent x u = v. One vertex per terminal pole."""
        centers=V(centers,float);u=V(u);v=V(v)
        k=len(centers)-2
        a=np.arange(N)*2*pi/N
        rings=centers[1:-1,None,:]+np.cos(a)[None,:,None]*u[1:-1,None,:]+np.sin(a)[None,:,None]*v[1:-1,None,:]
        xyz=np.vstack([centers[0],rings.reshape(-1,3),centers[-1]])
        f=faces(k,N)
        if isinstance(col,tuple):
            lo,hi=map(rgb,col)
            t=np.r_[0,np.repeat(np.linspace(0,1,k+2)[1:-1],N),1][:,None]
            col=lo+(hi-lo)*t
        self.mesh(xyz,f,col,bone,mat)
    def ball(self,p,r,col,rot=0,N=14,M=9,bone=None,mat=None,power=1):
        """Rounded profiles, including broad-toed boots and softly squared paws."""
        if np.isscalar(r):r=(r,r,r)
        z=np.linspace(-pi/2,pi/2,M+1)
        rad=np.cos(z).clip(0)**power
        h=np.sign(z)*np.abs(np.sin(z))**power
        if np.isscalar(rot):rot=(0,0,rot)
        x,y,d=Rotation.from_euler('xyz',rot,degrees=True).as_matrix().T
        self.loft(V(p)+h[:,None]*r[1]*y,rad[:,None]*r[0]*x,-rad[:,None]*r[2]*d,col,N,bone,mat)
    def path(self,ps,rs,col,N=10,bone=None,mat=None,axis=(0,0,1),flat=1,sub=1):
        ps=V(ps,float)
        rs=np.broadcast_to(rs,(len(ps),))
        if sub>1:
            t=np.arange(len(ps))
            p=PchipInterpolator(t,np.column_stack((ps,rs)),axis=0)(np.linspace(0,len(ps)-1,(len(ps)-1)*sub+1))
            ps=p[:,:3];rs=p[:,3]
        tan=unit(np.gradient(ps,axis=0))
        u=np.cross(tan,axis)
        if np.any(np.linalg.norm(u,axis=1)<.04):
            alt=np.eye(3)[np.argmin(np.max(abs(tan),axis=0))]
            u=np.cross(tan,alt)
        u=unit(u)
        v=np.cross(tan,u)
        left=1 if rs[0]>0 else 0
        right=1 if rs[-1]>0 else 0
        if left or right:
            ps=np.pad(ps,((left,right),(0,0)),mode='edge')
            u=np.pad(u,((left,right),(0,0)),mode='edge');v=np.pad(v,((left,right),(0,0)),mode='edge')
            rs=np.pad(rs,(left,right))
        self.loft(ps,rs[:,None]*u,rs[:,None]*v*flat,col,N,bone,mat)
    def ring(self,p,r,t,col,front=False,mat=None,N=22):
        a=np.linspace(0,2*pi,N+1)
        u=np.cos(a)[:,None]*V((r[0],0,0))
        v=np.sin(a)[:,None]*V((0,r[1],0) if front else (0,0,r[1]))
        self.path(p+u+v,t,col,N=7,axis=(0,0,1) if front else (0,1,0),mat=mat)
    def glint(self,p,r,c=WHITE):
        for d in (0,90):
            self.ball(p,(r*.25,r if d==0 else .73*r,r*.2),c,d,8,6,mat=2)
    def drop(self,p,r,base=GOLD,inside=WHITE):
        x,y,z=p
        for j,c in enumerate((base,inside)):
            if not c:continue
            rr=r*(1-.29*j)
            pts=[(x+dx*rr,y+dy*rr,z+.26*j*r) for dx,dy in ((0,-1),(0,-.85),(0,-.55),(0,-.14),(.08,.25),(.15,.69),(0,1.52))]
            self.path(pts,V([0,.5,.76,.84,.73,.47,0])*rr,c,14,flat=.44,mat=1+j)
    def body(self):
        outfit=Tailoring(self)
        outfit.coat()
        outfit.collar()
        for side,label in ((-1,'R'),(1,'L')):
            outfit.leg(side,label)
            outfit.sleeve(side,label)
        self.bone='Head'


# Shoulder, waist, hem half-width, hem level, pleat count, sleeve scale, shoe scale.
# Keep the centres of the cuffs, the palms and the ankles on the actor rig.
CUTS={
    'ember':(.184,.158,.239,.213,8,  1.00,.95),
    'brook':(.196,.181,.214,.248,0,  1.04,1.03),
    'gale': (.178,.164,.196,.287,0,   .90,.92),
    'moss': (.185,.176,.229,.246,8,   .98,.96),
    'volt': (.166,.148,.236,.235,6,   .92,.90),
    'frost':(.186,.167,.246,.206,10, 1.10,.97),
    'dune': (.209,.202,.222,.248,0,  1.17,1.09),
    'luna': (.166,.149,.248,.178,8,   .87,.86),
}

def blend(a,b,t):
    return V(a)+(V(b)-V(a))*np.expand_dims(t,-1)

def ease(t):
    t=np.clip(t,0,1)
    return t*t*(3-2*t)

def profile(x,power):
    return np.sign(x)*np.abs(x)**power


class Tailoring:
    """Contoured ring meshes. Colour breaks, folded edges and joint weights
    all share one set of sections, including at the elbows and the boot tops."""
    def __init__(self,m):
        self.m=m
        self.k=m.k
        self.shoulder,self.waist,self.flare,self.hem,self.pleats,self.arm,self.shoe=CUTS[m.k]
        self.cloth,self.trim,self.pop,self.fur,self.shade=map(rgb,(m.coat,m.trim,m.pop,m.fur,m.shade))
        self.gilt=rgb(GOLD)
        self.ivory=rgb(MILK)
        self.dark=blend(self.cloth,rgb(INK),.71)
        self.edge=blend(self.gilt,self.ivory,.42)
        self.belt={
            'ember':self.pop,'brook':self.dark,'gale':rgb('824525'),
            'moss':rgb('865126'),'volt':self.dark,'frost':self.cloth,
            'dune':self.dark,'luna':self.cloth,
        }[m.k]

    def tube(self,sections,weights=None,mat=0,paw=False):
        xyz,colors=zip(*sections)
        n=len(xyz[0])
        def capped(rows):
            return np.vstack((rows[0].mean(0),*rows,rows[-1].mean(0)))
        shades=[np.broadcast_to(c,(n,3)) for c in colors]
        if weights is not None:
            # Weights are defined along the seam, not by the projected height
            # of a vertex. An entire cuff follows the same forearm rotation.
            joint={name:np.r_[v[0],np.repeat(v,n),v[-1]] for name,v in weights.items()}
            weights=lambda xyz:joint
        points,colors=capped(xyz),capped(shades)
        tri=faces(len(xyz),n)
        if paw:
            # Stitch the two sides across the finger pads at equal heights,
            # avoiding a triangle fan at the centre of the knuckles.
            front=(len(xyz)-1)*n+1
            right=front+np.arange(-n//4,n//4+1)%n
            left=front+np.arange(3*n//4,n//4-1,-1)
            patch=[]
            for r,s,l,q in zip(right,right[1:],left,left[1:]):
                if r!=l:patch.append((r,s,l))
                if q!=s:patch.append((l,s,q))
            tri=np.vstack((tri[:-n],patch))
            points,colors=points[:-1],colors[:-1]
            joint={name:w[:-1] for name,w in joint.items()}
        self.m.mesh(points,tri,colors,weights,mat)

    @staticmethod
    def trunk(x):
        chest=ease((x[:,1]-.392)/.158)
        hips=ease((.39-x[:,1])/.146)
        return {'Spine':1-chest-hips,'Hips':hips,'Chest':chest}

    def skirt(self,x):
        # Lift the leading quadrant with the thigh, keep the centre flexible.
        t=ease((.335-x[:,1])/.173)*.49
        left=t*ease((x[:,0]+.09)/.18)
        hips=ease((.39-x[:,1])/.146)
        return {'Spine':1-hips,'Hips':hips-t,'Thigh.L':left,'Thigh.R':t-left}

    def radius(self,y):
        w=self.waist
        height=[.306,.353,.389,.43,.485,.535,.572,.604,.633,.67]
        rx=[w+.022,w,w,w+.009,w+.017,self.shoulder,self.shoulder,self.shoulder-.014,.132,.09]
        rz=[.165,.152,.152,.158,.163,.157,.15,.129,.104,.078]
        return np.interp(y,height,rx),np.interp(y,height,rz)+.34*(w-.165)

    def surface(self,a,y,lift):
        rx,rz=self.radius(y)
        return np.stack(((rx+lift)*np.sin(a),y,(rz+lift)*np.cos(a)),axis=-1)

    def panel(self,rows,mat=0):
        """A curved, edge-bound panel pinned to the jacket by angular spans.
        Rows run from bottom to top. Lift is measured from the chest surface."""
        m=self.m
        verts=[];colors=[];tri=[]
        u=V([-1.,-.95,-.8,-.53,-.27,0,.27,.53,.8,.95,1.])
        n=len(u)
        for i,(y,c,span,drop,lift,color) in enumerate(rows):
            a=c+span*u
            pts=self.surface(a,y+drop*u*u,lift-.0035*np.abs(u)**5)
            verts.extend(pts)
            colors.extend(blend(color,color*.62,np.abs(u)**9))
            if i:
                for j in range((i-1)*n,i*n-1):
                    tri.extend(((j,j+1,j+n),(j+n,j+1,j+n+1)))
        m.mesh(verts,tri,colors,mat=mat)

    def coat(self):
        m=self.m
        k=self.k
        c,t,d,g,p,w=self.cloth,self.trim,self.dark,self.gilt,self.pop,self.ivory
        apron=k in ('moss','dune')
        m.bone=self.trunk
        # Seat and waistband lining, hidden inside the legs and tunic.
        a=np.arange(24)*2*pi/24
        self.tube([(np.column_stack((r*np.sin(a),a*0+y,-.012+r*.79*np.cos(a))),d*f)
                   for y,r,f in ((.246,.044,.47),(.251,.107,.68),(.265,.141,.82),(.293,.154,1),(.337,.139,.82))])
        a=np.arange(40)*2*pi/40
        rows=[]
        jacket=rgb('F5F3FF') if k=='brook' else c
        shirt={'brook':rgb('FFF7F2'),'moss':blend(self.ivory,t,.48),'dune':blend(c,t,.58),
               'frost':blend(t,w,.24),'gale':blend(c,self.fur,.36)}.get(k,blend(c,t,.22))
        for y,tint in ((.348,.59),(.388,.69),(.412,.95),(.427,1),(.44,.96),(.486,1),
                       (.533,.94),(.578,.75),(.61,.54),(.645,.42),(.67,.35)):
            fold=.5+.5*np.cos(10*a+(y-.46)*13)
            gather=np.exp(-((y-.42)/.04)**2)
            lift=.007*gather*fold
            yy=y+.004*gather*np.cos(4*a)
            color=blend(jacket,shirt,ease((y-.35)/.14))*tint
            rows.append((self.surface(a,yy,lift),color*(1-.13*gather*(1-fold[:,None]))))
        self.tube(rows)

        m.bone=self.skirt
        # Fluted, cutaway and scalloped hems. Fold both colour and the actual
        # edge back underneath so a low camera sees lining instead of a disk.
        n=max(48,self.pleats*10)
        a=np.arange(n)*2*pi/n
        x,z=np.sin(a),np.cos(a)
        flutes=np.cos(a*self.pleats)
        hem=self.hem
        if k=='ember':hem=hem+.017*z+.012*(1-flutes)+.023*np.abs(x)
        elif k=='volt':hem=hem+.040*z-.033*x+.013*(1-flutes)
        elif k=='frost':hem=hem+.01*(1-flutes)+.012*z
        elif k=='luna':hem=hem+.042*z+.018*(1-flutes)
        elif k=='brook':hem=hem+.021*z**16-.009*x
        elif k=='gale':hem=hem+.015*z
        elif k=='dune':hem=hem+.019*np.abs(x)
        else:hem=hem-.015*z
        contrast=t if k in ('moss','gale','dune') else (w if k in ('brook','frost') else self.edge)
        if k=='brook':c0=rgb('243B78');contrast=w
        elif k=='frost':c0=blend(rgb('5391D5'),rgb('D4E8FF'),.55)
        elif k=='luna':c0=blend(c,t,.55)
        elif k=='moss':c0=blend(c,t,.32)
        elif k=='volt':c0=blend(c,rgb('863CD0'),.58)
        else:c0=c
        rows=[]
        for h,inset,col in (
                (0,-.067,d*.54),(0,-.013,d*.71),(0,-.003,c0*.76),
                (.004,.001,contrast*.75),(.012,0,contrast),(.014,0,c0*.75),
                (.023,0,c0),(.025,0,blend(contrast,c0,.24)),(.028,0,c0),
                (.056,0,blend(c0,t,.16)),(.098,0,c0),(.146,-.002,c0*.69),(.175,-.005,c0*.54)):
            u=h/.175
            y=hem+(.379-hem)*u
            f=(1-u)**1.20
            pleat=np.cos(self.pleats*(a+.065*u)) if self.pleats else np.zeros_like(x)
            ripple=f*(.012*pleat-.004*np.cos(2*a*self.pleats)) if self.pleats else .003*f*np.cos(6*a)
            r=self.waist+(self.flare-self.waist)*f+ripple+inset
            depth=.152+.34*(self.waist-.165)
            rz=depth+(.86*self.flare-depth)*f+ripple+inset
            shade=1-.24*f*(1-pleat)*.5
            # Jacquard highlights stay in the weave as each pleat turns.
            if self.pleats:
                shade*=.88+.12*np.cos(self.pleats*a)
                if h==.056:
                    col=blend(col,t,.24*ease((flutes+.6)/1.5))
            rows.append((np.column_stack((r*x,y,rz*z)),col*shade[:,None]))
        self.tube(rows)
        from hemwork import hemwork
        hemwork(self,rows)
        if self.pleats and k!='moss':
            # Raised embroidery follows the local cloth rather than a flat plane.
            for i in range(self.pleats):
                j=i*10
                top=rows[10][0]
                lower=rows[8][0]
                def stitch(dx,dy):
                    base=blend(lower,top,dy)
                    # A broader embroidered motif spanning the slope of the fold.
                    at=j+dx*1.56
                    idx=int(np.floor(at))
                    pt=blend(base[idx%n],base[(idx+1)%n],at-idx)
                    return pt+unit(pt*V([1,0,1]))*.0044
                if k=='ember':
                    shape=[(0,0),(.09,.22),(.59,.12),(.45,.31),(.96,.51),(.48,.51),(.58,.78),
                           (.19,.61),(0,1.02),(-.19,.61),(-.58,.78),(-.48,.51),(-.96,.51),
                           (-.45,.31),(-.59,.12),(-.09,.22)]
                elif k=='frost':
                    shape=[(0,0),(.18,.21),(.68,.27),(.2,.35),(0,.77),(-.2,.35),(-.68,.27),(-.18,.21)]
                elif k=='volt':
                    shape=[(0,0),(.55,.24),(.0,.66),(-.55,.24)]
                else:
                    shape=[(0,0),(.24,.27),(.9,.35),(.23,.45),(0,.94),(-.23,.45),(-.9,.35),(-.24,.27)]
                points=[stitch(0,.32)]+[stitch(*pt) for pt in shape]
                tri=[(0,q+1,(q+1)%len(shape)+1) for q in range(len(shape))]
                jewel=blend(g,w,.72) if k=='frost' else g
                m.mesh(points,tri,[w]+[jewel]*len(shape),mat=3)
                if k=='luna' and i==0:
                    # A gilded crescent bridging the centre pleat.
                    qs=np.linspace(-2.31,2.31,17)
                    m.path([stitch(.74-.77*cos(a),.67+.43*sin(a)) for a in qs],
                           .0063*np.cos(qs*.664).clip(.05),GOLD,6,mat=3)
        m.bone=self.trunk
        # Belt woven around the same curved waist, with a narrow turned edge.
        a=np.arange(36)*2*pi/36
        belt=self.belt
        rows=[]
        for dy,lift,col in ((-.035,.004,d*.67),(-.027,.01,belt*.65),(-.023,.013,g),
                            (-.020,.014,belt),(.010,.012,belt*.8),(.019,.014,belt),
                            (.021,.013,self.edge),(.025,.009,belt*.77),(.027,.003,belt*.6)):
            tilt=(.021*np.sin(a) if k in ('gale','volt') else -.012*np.cos(a))
            y=.373+dy+tilt
            rows.append((self.surface(a,y,lift),col))
        self.tube(rows)
        if apron:
            # Rounded canvas bib, reinforced shoulder tapes and pocket welt.
            leather=blend(self.belt,t,.49) if k=='dune' else c
            self.panel([(.31,0,.63,.024,.027,leather*.62),(.335,0,.73,.008,.026,leather),
                        (.384,0,.71,.0,.026,leather),(.47,0,.624,.017,.012,blend(leather,t,.33)),
                        (.502,0,.64,.01,.012,leather),(.512,0,.632,.012,.01,leather*.7)])
            for s in (-1,1):
                self.panel([(.483,s*.546,.106,0,.021,leather),(.528,s*.613,.106,0,.015,leather),
                            (.59,s*.772,.111,0,.014,leather),(.632,s*.971,.125,0,.014,leather)])
                self.stud(s*.55,.494,.024,.011)
                # Back of the same apron. The straps cross below the collar.
                self.panel([(.374,pi-s*.45,.098,0,.011,leather*.67),
                            (.427,pi-s*.19,.098,0,.013,leather),
                            (.49,pi+s*.14,.092,0,.014,leather),
                            (.558,pi+s*.508,.105,0,.013,leather),
                            (.617,pi+s*.874,.124,0,.012,leather*.81)])
            self.panel([(.315,0,.338,.019,.04,leather*.58),(.336,0,.415,.013,.041,leather*.72),
                        (.373,0,.421,.006,.047,leather),(.378,0,.425,.006,.046,g),
                        (.383,0,.424,.006,.042,self.edge)])
            # Folded lip and stitched seam. The pocket follows the jacket's
            # spine weights instead of floating ahead of a bending torso.
            from wardrobe_forms import gem, star
            m.path([self.surface(a,.336+.014*(a/.36)**2,.046) for a in np.linspace(-.36,.36,15)],
                   .0021,'FFE2A5',6,mat=0)
            if k=='dune':
                for i,a in enumerate((-.195,.005,.197)):
                    xyz=self.surface(a,.393+.007*i,.033)
                    if i==0:
                        m.path([xyz+[0,-.013,0],xyz+[-.01,.032,.002]],.0058,'555468',7,mat=3)
                        m.ring(xyz+[-.012,.041,0],(.012,.014),.0046,GOLD,True,3,12)
                    else:
                        gem(m,xyz,.027 if i==1 else .035,('DD510D','FFAA11','FFF8A0'),.42)
            else:
                for i,a in enumerate((-.20,.02,.214)):
                    xyz=self.surface(a,.394,.031)
                    star(m,xyz,.019 if i!=1 else .028,'FFFABC')
        elif k=='brook':
            # Double piped V on a broad sailor flap above the red bow.
            for s in (-1,1):
                self.panel([(.488,s*.19,.12,.006,.022,c),(.531,s*.548,.287,.006,.017,c),
                            (.581,s*.913,.346,.009,.014,c),(.602,s*1.01,.332,.008,.009,c)])
                for offset in (0,.068):
                    m.path([self.surface(s*a,y,.022) for a,y in ((.19+offset,.496),(.65+offset,.543),(1.08+offset,.583))],
                        .0026,WHITE,5,sub=3)
            for a in (-.588,.588):
                for y in (.414,.458):self.stud(a,y,.009,.011)
        elif k!='gale':
            # Two contrasting folded lapels, narrowing toward the waist.
            lining=blend(c,t,.56) if k=='ember' else c
            for s in (-1,1):
                self.panel([(.391,s*.04,.033,.003,.013,lining*.7),
                            (.447,s*.21,.098,.009,.01,lining),
                            (.514,s*.462,.187,.012,.013,lining),
                            (.577,s*.78,.209,.009,.013,blend(lining,t,.36)),
                            (.609,s*.91,.17,0,.01,lining*.83)])
                m.path([self.surface(s*a,y,.017) for a,y in ((.01,.397),(.127,.45),(.29,.511),(.55,.572),(.73,.605))],
                       [.002,.004,.005,.005,.003],MILK if k=='frost' else GOLD,7,sub=2,mat=1)
            # Enamel lozenge on a brass setting in the sash.
            phi=np.arange(8)*pi/4
            x=profile(np.cos(phi),1.71)
            y=profile(np.sin(phi),1.71)
            buckle=[]
            for h,r,col in ((.008,.8,d),(.017,1,g),(.021,.83,self.edge),
                            (.022,.63,self.belt),(.025,.47,p),(.029,.21,w)):
                buckle.append((self.surface(.222*r*x,.361+.033*r*y,h),col))
            self.tube(buckle,mat=3)
        else:
            m.path([self.surface(.03,y,.009) for y in (.396,.428,.488,.549,.591)],.005,'E6AB57',7)
        if k in ('ember','volt','luna','frost'):
            for s in (-1,1):
                self.stud(s*.283,.373+.021*sin(s*.283) if k=='volt' else .361,.017,.005)
        m.bone='Chest'

    def stud(self,a,y,h,r):
        self.m.ball(self.surface(a,y,h),(r,r,r*.51),GOLD,(0,np.degrees(a),0),10,6,mat=3,power=.8)

    def collar(self):
        m=self.m;k=self.k
        m.bone='Chest'
        c,t,d,g,p,w=self.cloth,self.trim,self.dark,self.gilt,self.pop,self.ivory
        plush=k in ('frost','luna')
        scarf={'brook':self.cloth,'ember':blend(self.cloth,rgb('FF4623'),.26),'gale':self.ivory,'moss':self.ivory,
               'dune':w,'volt':self.trim,'frost':rgb(WHITE),'luna':self.ivory}[k]
        a=np.arange(80 if plush else 48)*2*pi/(80 if plush else 48)
        x,z=np.sin(a),np.cos(a)
        scallop=(1-np.cos(10*a))*.5 if plush else np.zeros_like(x)
        front=np.maximum(z,0)**3
        width=self.shoulder+(.024 if plush else .008)
        sections=[]
        for y,inset,col in ((.59,-.028,d*.49),(.586,-.006,scarf*.71),(.591,0,w if k=='brook' else scarf),
                            (.598,.004,scarf),(.612,0,scarf*.84),(.617,-.007,scarf*.66),
                            (.621,.001,scarf*.91),(.637,.004,scarf),(.655,-.018,scarf*.81),(.657,-.055,c*.57)):
            fold=.013*scallop
            slope=.014*x*z*ease((y-.59)/.034)
            yy=y-.037*front+fold+slope
            radius=inset-.008*scallop+.005*np.sin(3*a+19*y)
            sections.append((np.column_stack(((width+radius)*x,yy,(.166+.028*front+radius)*z)),
                             col*(1-.09*scallop[:,None])))
        self.tube(sections)
        # Enamel drop, turned brass rim and milk-white face form one bezel.
        a=np.arange(22)*2*pi/22
        x,y=np.cos(a),np.sin(a)
        rows=[]
        for z,r,col in ((.159,.48,d),(.183,.86,g*.52),(.197,1,g*.76),(.208,1,g),
                        (.212,.9,self.edge),(.212,.78,g*.61),(.216,.72,w),(.223,.51,rgb(WHITE))):
            rows.append((np.column_stack((.043*r*x*(1-.44*y),.546+.052*r*(y+.21*y*y),z+x*0)),col))
        self.tube(rows,mat=1)

    def leg(self,s,label):
        m=self.m;k=self.k
        c,t,d,w=self.cloth,self.trim,self.dark,self.ivory
        pants={'ember':blend(w,rgb('F8D8BF'),.24),'brook':blend(self.fur,rgb('6198D8'),.58),'gale':blend(self.fur,rgb('95DDAD'),.52),'moss':self.fur,'volt':blend(self.fur,w,.43),
               'frost':blend(w,rgb('DFE8FF'),.5),'dune':blend(rgb('DF8F24'),self.gilt,.58),'luna':blend(w,rgb('C39AE9'),.37)}[k]
        leather={'ember':blend(c,self.pop,.57),'brook':c,'gale':self.belt,
                 'moss':self.belt,'volt':d,'frost':c,'dune':c,'luna':c}[k]
        cuff=w if k=='frost' else (self.edge if k in ('brook','ember','luna','volt','dune') else t)
        n=20
        a=np.arange(n)*2*pi/n
        x,z=np.sin(a),np.cos(a)
        rows=[]
        # The same last runs from outsole through instep to ankle. Roll up the
        # toe, narrow the heel and flatten the base where it meets the ground.
        for y,rx,rz,cz,col in (
                (.002,.067,.109,.058,d*.61),(.003,.081,.119,.058,d*.67),
                (.008,.086,.123,.058,d),(.021,.086,.123,.058,d),
                (.024,.087,.124,.058,cuff*.78),(.029,.087,.124,.058,cuff),
                (.032,.085,.122,.058,leather*.56),(.041,.085,.122,.058,leather*.89),
                (.061,.083,.119,.057,leather),(.076,.078,.11,.05,leather),
                (.087,.071,.095,.036,leather),(.098,.066,.078,.022,leather*.9),
                (.111,.063,.068,.015,leather*.84),(.122,.065,.069,.016,leather),
                (.126,.071,.073,.018,cuff*.72),(.138,.073,.075,.019,cuff),
                (.142,.07,.073,.02,cuff*.88),(.143,.057,.06,.021,pants*.41),
                (.152,.058,.061,.023,pants*.76),(.175,.062,.067,.024,pants),
                (.186,.068,.071,.019,pants*.76),(.193,.067,.072,.017,pants*.97),
                (.221,.071,.078,.01,pants),(.252,.066,.077,.001,pants*.9),
                (.286,.060,.071,-.004,pants*.71),(.316,.044,.055,-.007,pants*.5)):
            boot=ease((.128-y)/.052)
            foot=self.shoe
            height={'volt':.35,'gale':.21,'dune':.19,'moss':.1,'brook':-.14,'ember':-.17,'luna':.065}.get(k,0)
            stretch=1+height*ease((y-.075)/.064)*(1-ease((y-.143)/.096))
            xx=rx*foot*profile(x,1-.21*boot)*(1+.103*z*boot)
            zz=rz*foot*profile(z,1-.25*boot)+cz
            angle=s*radians(10)
            cx=s*(.139-.031*ease((y-.193)/.095)-.02*ease((y-.262)/.057))
            yy=.066+(y-.066)*stretch+.006*boot*np.maximum(z,0)**5
            yy+=.009*ease((y-.108)/.025)*(1-ease((y-.143)/.05))*np.cos(2*a)
            if k in ('volt','ember','luna'):
                yy+=.01*np.maximum(z,0)**6*ease((y-.104)/.026)*(1-ease((y-.14)/.046))
            if .032<y<.122:
                # Contrasting side gussets follow the vamp, leaving the toe clean.
                col=blend(col,blend(leather,t,.47),ease((abs(x)-.71)*5)*ease((y-.04)/.037))
            rows.append((np.column_stack((cx+xx*cos(angle)+zz*sin(angle),yy,zz*cos(angle)-xx*sin(angle))),col))
        shin=ease((V([r[0][0,1] for r in rows])-.075)/.055)
        thigh=ease((V([np.mean(r[0][:,1]) for r in rows])-.134)/.058)
        self.tube(rows,{'Foot.'+label:1-shin,'Shin.'+label:shin-thigh,'Thigh.'+label:thigh})
        # Two laces or a single band over the vamp. Sample both ends directly
        # from the last so the trim stays on the boot for each foot width.
        vamp_height=V([np.mean(row[0][:5,1]) for row in rows[10:13]])
        def lace_weights(xyz):
            joint=np.interp(xyz[:,1],vamp_height,shin[10:13])
            return {'Foot.'+label:1-joint,'Shin.'+label:joint}
        m.bone=lace_weights
        from wardrobe_forms import star, gem
        toe=rows[11][0][0]+V((0,.004,.0018))
        if k in ('volt','luna','frost'):
            star(m,toe,.017 if k!='frost' else .021,WHITE if k=='frost' else GOLD,mat=3)
        if k in ('ember','dune'):
            gem(m,toe,.017,('AA3B12','F89C18','FFF99E'),width=.77)
        for sign in ((-1,1) if k in ('brook','moss','gale','dune') else (0,)):
            line=[]
            for j in range(-2,3):
                f=.5+.21*j*sign
                pos=blend(rows[10][0][j],rows[11][0][j],2*f) if f<.5 else blend(rows[11][0][j],rows[12][0][j],2*f-1)
                line.append(pos+V((0,.001,.0007)))
            m.path(line,[.002,.004,.005,.004,.002] if sign else [.003,.007,.01,.007,.003],
                   MILK if k in ('frost','brook','gale','moss') else GOLD,7,axis=(0,1,0),flat=.63,sub=2)

    def sleeve(self,s,label):
        k=self.k
        c,t,d,g,w=self.cloth,self.trim,self.dark,self.gilt,self.ivory
        cloth={'moss':blend(w,t,.52),'dune':blend(c,t,.5),'frost':blend(t,w,.3),
               'gale':blend(c,self.fur,.33),'brook':rgb('FAF8FF')}.get(k,blend(c,t,.28))
        cuff=w if k in ('brook','frost','luna') else (t if k in ('gale','moss') else g)
        band=blend(c,d,.26) if k!='dune' else self.belt
        glove=blend(self.fur,w,.56) if k not in ('gale','dune') else blend(self.belt,t,.36)
        if k=='ember':glove=rgb('592E35')
        if k=='dune':glove=rgb('694130')
        if k=='brook':glove=blend(self.fur,rgb('8BB4F6'),.4)
        # A single curved tube runs from shoulder to the end of the paw. Its
        # local axes turn gradually through the elbow. The thumb is a ridge in
        # the same palm surface and the fingertips indent the terminal contour.
        path=V([(.126,.639,.006),(.178,.605,.026),(.221,.561,.047),(.25,.505,.081),
                (.248,.478,.116),(.22,.445,.168),(.206,.426,.199),
                (.196,.42,.224),(.185,.414,.244),(.174,.408,.261)])
        path[:,0]*=s
        curve=PchipInterpolator(np.arange(len(path)),path,axis=0)
        n=36
        a=np.arange(n)*2*pi/n
        x,z=np.cos(a),np.sin(a)
        rows=[];times=[]
        for u,r,col in (
                (.03,.028,cloth*.56),(.37,.057,cloth*.79),(.87,.071,cloth*.91),
                (1.39,.077,cloth),(1.85,.074,cloth),(2.35,.068,cloth*.96),
                (2.73,.065,cloth*.87),(2.94,.065,cloth*.71),(3.18,.064,cloth*.94),
                (3.52,.066,cloth),(4.01,.064,cloth*.97),(4.28,.061,cloth*.79),
                (4.37,.064,band*.69),(4.44,.065,cuff),(4.56,.065,cuff),
                (4.62,.064,band),(4.92,.062,band),(4.98,.063,cuff*.78),
                (5.09,.063,cuff),(5.15,.061,band*.74),(5.18,.043,glove*.48),
                (5.45,.041,glove*.76),(5.96,.046,glove),
                (6.46,.051,glove),(7.1,.05,glove),(7.65,.045,glove),
                (8.14,.038,glove),(8.58,.029,glove),(8.87,.016,glove*.93)):
            pos=curve(u)
            tangent=unit([s*np.interp(u,[0,1,2,3,4,5,6,7],[.46,.57,.53,.2,-.23,-.38,-.40,-.47]),
                          np.interp(u,[0,1,2,3,4,5,6,7],[-.69,-.72,-.77,-.77,-.61,-.51,-.36,-.28]),
                          np.interp(u,[0,1,2,3,4,5,6,7],[.26,.31,.44,.66,.8,.85,.89,.89])])
            # Parallel handling of each arm keeps the inside wrist facing in.
            up=unit(np.cross(tangent,V((1.,0.,0.))))
            across=np.cross(up,tangent)
            if u<5.16:
                scale=self.arm
                if k=='moss':
                    scale*=1+.088*np.exp(-((u-3.94)/.46)**2)
                    if u>=4.37:col=t if u<=4.92 else c
                elif k=='frost':
                    if u>=4.28:
                        scale*=1+.096*np.cos((u-4.66)*2)
                        col=blend(w,rgb(WHITE),.77) if u<5.15 else c
                elif k=='dune':
                    if u>=3.18:
                        scale*=1.05
                        col=band if u<4.3 else col
                elif k=='ember':
                    if 4.37<=u<=4.98:col=w
                    if 4.98<=u<=5.09:col=g
                elif k=='luna':
                    if 4.44<=u<=4.92:col=t
                elif k=='volt':
                    if 2.35<=u<2.94:col=g if u==2.35 else d
                    elif 2.94<=u<=4.28:col=blend(d,c,.32)
                if k=='volt':scale*=1+.19*np.exp(-((u-1.74)/.72)**2)-.12*ease((u-2.6)/.7)
                if k in ('luna','ember'):scale*=1+.15*ease((u-3.01)/1.24)
                if k=='gale':scale*=1-.08*ease((u-3)/1.27)
                gathered=np.exp(-((u-4.19)/.39)**2)+.59*np.exp(-((u-2.89)/.42)**2)
                rr=r*scale*(1+.051*gathered*np.cos(6*a+s*u))
                dx=rr*x
                dy=rr*z
                along=.003*np.sin(3*a)*gathered
                if k in ('ember','luna'):
                    sweep=ease((u-3.42)/.78)
                    dy-=sweep*.024*(1-z)**1.4
                    along+=sweep*.006*np.cos(5*a)
                if k in ('dune','gale') and 3.18<=u<=4.62:
                    col=blend(col,t,ease((s*x-.55)*3)*.47)
                col=col*(1-.11*gathered*(.5-.5*np.cos(6*a+s*u)))[:,None]
            else:
                thumb=ease((u-5.32)/1.22)*(1-ease((u-6.9)/1.21))*np.maximum(.72*z-.694*s*x,0)**6
                finger=ease((u-6.87)/1.95)
                pad=np.interp(u,[5,5.45,6,6.46,7.1,7.65,8.14,8.58,8.87],
                              [.04,.042,.049,.053,.055,.054,.051,.047,.044])
                crease=np.exp(-((abs(z)-.34)/.10)**2)
                thick=np.interp(u,[5,6,7,7.65,8.14,8.58,8.87],[.042,.043,.042,.036,.027,.015,.004])
                dx=thick*x*(1-.27*crease*finger)-s*.021*thumb
                dy=pad*z+.016*thumb
                along=finger*(.004*np.cos(3*pi*z)-.009*z*z-.004*crease)
                col=blend(col,blend(glove,w,.41),finger*.52)*(1-.19*crease*finger)[:,None]
            verts=pos+dx[:,None]*across+dy[:,None]*up+along[:,None]*tangent
            rows.append((verts,col))
            times.append(u)
        times=V(times)
        upper=ease((times-.06)/1.24)
        fore=ease((times-2.31)/1.38)
        hand=ease((times-5.20)/1.23)
        self.tube(rows,{'Chest':1-upper,'UpperArm.'+label:upper-fore,
                        'Forearm.'+label:fore-hand,'Hand.'+label:hand},paw=True)


@lru_cache(None)
def faces(k,n):
    ids=np.arange(n)+1
    nxt=np.roll(ids,-1)
    f=[np.column_stack((ids*0,nxt,ids))]
    for i in range(k-1):
        a=ids+n*i;b=nxt+n*i
        f.extend((np.column_stack((a,b,b+n)),np.column_stack((a,b+n,a+n))))
    f.append(np.column_stack((ids+n*(k-1),nxt+n*(k-1),ids*0+1+k*n)))
    return np.vstack(f)
