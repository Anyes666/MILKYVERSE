"""Bluebell & Rose. The profiles are measured in rows on the two front sheets.
The head, lids, sclera, irises, individual lashes, smile and cheeks are true
three-dimensional surfaces. Eye and smile groups deform independently.
"""
from curves import *
from scipy.interpolate import CubicSpline
# source row | half-width | frontal plane | rear skull
BLUE=[
 (164,6,-52,-63),(185,106,36,-149),(246,177,119,-213),
 (310,202,149,-233),(367,215,165,-236),(408,218,167,-230),
 (441,218,164,-219),(476,214,165,-209),(498,209,169,-194),
 (518,200,174,-171),(533,190,178,-151),(547,178,181,-125),
 (565,159,181,-85),(583,137,176,-46),(598,119,170,-6),
 (611,96,162,33),(620,73,153,63),(626,51,144,83),(630,28,135,100),(632,3,119,114)]
PINK=[
 (142,5,-52,-62),(171,105,48,-159),(245,191,131,-223),
 (317,223,171,-237),(363,235,190,-238),(420,235,190,-232),
 (456,235,187,-221),(480,234,188,-211),(508,231,191,-196),
 (525,227,195,-179),(541,221,199,-161),(552,215,202,-148),
 (565,207,204,-128),(586,191,204,-88),(606,169,202,-50),
 (623,147,192,-18),(635,126,181,6),(647,91,166,34),
 (653,63,152,54),(657,29,136,88),(658,3,114,110)]
def gauss(v,s):return np.exp(-((v/s)**2))
def gradient(t,stops):
    axis=[x[0] for x in stops];colors=np.array([rgb(x[1]) for x in stops])
    return np.stack([np.interp(t,axis,channel) for channel in colors.T],-1)
def side(s):return '.L' if s>0 else '.R'

class Face:
    def __init__(self,rose=False):
        self.rose=rose
        self.ax=9 if rose else 6
        self.data=PINK if rose else BLUE
        self.profile=PchipInterpolator(np.array(self.data)[:,0],np.array(self.data)[:,1:],axis=0)
        self.eye0=514 if rose else 492
        self.eyes=105 if rose else 87.5
        self.tilt=-.057 if rose else -.003
        self.blush=(125,579) if rose else (105,554)
    def head_relief(self,x,z):
        nose=gauss(x,18 if self.rose else 15)*gauss(z-(554 if self.rose else 538),15)*(19 if self.rose else 15)
        cheeks=gauss(abs(x)-self.blush[0],55)*gauss(z-self.blush[1],36)*7.2
        bridge=gauss(x,26)*gauss(z-self.eye0,41)*3.8
        return nose+cheeks+bridge
    def base(self,z):
        v=self.profile(z);return v[...,0],v[...,1],v[...,2]
    def depth(self,x,z):
        a,f,b=self.base(np.asarray(z))
        ratio=np.clip(x/np.maximum(a,1),-.999,.999)
        t=(1-ratio*ratio)**.54
        return (f+b)*.5+(f-b)*.5*t+self.head_relief(x,z)
    def locate(self,x,z,d=0.):
        return np.stack(np.broadcast_arrays(self.ax+x,self.depth(x,z)+d,z+self.tilt*x),-1)
    def paint(self,X,Z):
        side=sat((np.abs(X)/218)**2*.34)
        c=mix('FFE9DF','FFC3B2',side)
        warm=gauss(abs(X)-self.blush[0],57)*gauss(Z-self.blush[1],29)
        c=mix(c,'FF8981',warm*(.56 if self.rose else .42))
        c=mix(c,'EF9D88',gauss(X,15)*gauss(Z-(557 if self.rose else 543),11)*.20)
        c=mix(c,'FAAE98',gauss(abs(X)-self.eyes,66)*gauss(Z-self.eye0+46,25)*.22)
        c=mix(c,'E1A087',smooth(590,655 if self.rose else 629,Z)*.25)
        return c
    def head(self,m):
        R=self.data[-1][0]
        z=np.unique(np.r_[np.array(self.data)[:,0],np.arange(220,411,25),np.arange(432,R-1,6)])
        # Concentrate edge loops on the visible face and nose ridge.
        t=np.r_[np.linspace(-pi/2,-.32,18,endpoint=False),np.linspace(-.32,.32,23,endpoint=False),
          np.linspace(.32,pi/2,18,endpoint=False),np.linspace(pi/2,3*pi/2,13,endpoint=False)]
        Z,theta=np.meshgrid(z,t,indexing='ij')
        a,f,b=self.base(Z);X=a*np.sin(theta);cos=np.cos(theta)
        D=(f+b)*.5+(f-b)*.5*np.sign(cos)*np.abs(cos)**1.08
        D+=self.head_relief(X,Z)*(cos>0)
        C=self.paint(X,Z)
        q=np.stack([self.ax+X,D,Z+self.tilt*X],-1)
        exterior=q-[self.ax,0,430]
        cn=unit(np.cross(np.roll(q,1,axis=1)-np.roll(q,-1,axis=1),np.gradient(q,axis=0)))
        cn*=np.where((cn*exterior).sum(2)>0,1.,-1.)[:,:,None]
        # The cheek flows smoothly into the jaw. Only the actual bridge and
        # nose ridge catch their local highlight as a separate narrow band.
        soft=unit(np.stack([X/242,(D+42)/235,(Z-451)/(255 if self.rose else 241)],axis=2))
        bias=smooth(385,503,Z)*smooth(R-.5,R-38,Z)*smooth(0,.51,cos)
        normal=unit(cn+(soft-cn)*(.79*bias*(1-gauss(X,20)*gauss(Z-(555 if self.rose else 540),23)))[:,:,None])
        patch(m,'face-cheek-and-brow',q,C,'Head','skin',exterior,normal)
        # Fill the tiny lower end of the chin. The crown sits below the hair cap.
        for j,start in enumerate((0,-1)):
            p=q[start]
            y=np.vstack((p,p.mean(0)))
            F=np.stack([np.arange(len(p)),(np.arange(len(p))+1)%len(p),np.full(len(p),len(p))],1)
            if j:F=F[:,::-1]
            m.add('head-pole-'+str(j),y,F,C[start,0],'Head','skin')
        # Soft continuity from under chin to the collar; open only inside the shirt.
        if self.rose:
            levels=[(590,42,49,-10),(634,45,53,-8),(659,46,49,-4),(670,48,50,-3),(682,51,54,-4),(704,64,63,-7),(718,72,68,-8)]
        else:
            levels=[(565,39,46,-10),(610,38,43,-9),(635,36,41,-7),(650,37,42,-6),(661,42,46,-7),(670,53,49,-6),(689,69,55,-8),(704,73,59,-9)]
        z,rx,rd,c=np.array(levels,float).T
        t=np.arange(28)*2*pi/28
        q=np.stack((rx[:,None]*np.sin(t),c[:,None]+rd[:,None]*np.cos(t),np.broadcast_to(z[:,None],(len(z),len(t)))),-1)
        w=smooth(607 if self.rose else 588,680 if self.rose else 666,z)
        tone=mix('C07A67','FFDFCD',smooth(594,685,z))
        patch(m,'face-neck',q,tone[:,None],{'Head':1-w,'Neck':w},'skin',q*[1,1,0])
    def ear(self,m,s):
        rose=self.rose
        ax=self.ax+(215 if rose else 189)*s
        ar=(554 if rose else 507)+s*(-6 if rose else -2)
        a=np.arange(24)*2*pi/24
        P=np.array([[.03,2],[.29,0],[.43,5],[.55,16],[.65,13],[.71,25],[.82,34],[.94,30],[1,13],[.94,-12],[.61,-27],[.02,-30]])
        r=P[:,0,None];z=r*np.sin(a)
        x=r*np.cos(a)*(1-.11*z)+.12*z
        xx=x*(46 if rose else 37);d=P[:,1,None]-7*z
        q=np.stack([ax+s*(.91*xx+.412*d),15-.412*xx+.91*d,ar+(64 if rose else 45)*z],-1)
        c=gradient(r[:,0],[(0,'DE886E'),(.4,'EF9E82'),(.75,'FFD5BE'),(1,'F5B490')])
        patch(m,'ear'+side(s),q,c[:,None],'Head','skin',q-[ax,15,ar])
    def smile(self,m):
        t=np.linspace(-1,1,20)
        z0=599 if self.rose else 587
        x=22*t+(9 if self.rose else 0)
        z=z0-5.7*t*t-1.15*t**6
        p=self.locate(x,z,1)
        tube(m,'smile',p,1.28-.51*t*t,'A84531' if not self.rose else 'D55C4E','Smile','ink',7)
        for s in [-1,1]:
            pos=self.locate(s*21.7+(9 if self.rose else 0),z0-6,.6)
            dot(m,'smile-end'+side(s),pos,[1.5,1.1,1.5],'BA6246' if not self.rose else 'EF8F79','Smile','ink',6,5)
        pos=self.locate(.6,555 if self.rose else 540,1.2)
        dot(m,'nose-reflex',pos,[2.3,1.7,2.4] if self.rose else [1.8,1.3,1.8],'FFFDF1','Head','skin',7,5)
    def cheeks(self,m,s):
        if self.rose:
            for i in range(5):
                x=100+i*10
                z=578+np.sin(i*pi/4)*4
                r=np.linspace(-1,1,7)
                p=self.locate(s*(x+2*r),z+r*(9+np.sin(i*pi/4)*3),1.2)
                tube(m,'cheek-dash'+str(i)+side(s),p,1.28-.99*r*r,'FB9990','Head','skin',5)
        else:
            for j,(x,z,r) in enumerate([(86,552,2.15),(99,554,2.9),(111,550,2.4),(119,552,1.6)]):
                p=self.locate(s*x,z,1.6)
                dot(m,'summer-freckle'+str(j)+side(s),p,[r,r*.72,r*.95],'FC978E','Head','skin',7,6)
    def eye(self,m,s):
        rose=self.rose
        e=self.eye0
        x0=self.eyes
        w=43 if rose else 34.3
        hi=46 if rose else 43
        cx=x0+(8.7 if rose else 10.)
        wx=61.5 if rose else 54.5
        suffix=side(s)
        blink='Eye'+suffix;gaze='Iris'+suffix
        def vitreous(x,z,offset=0.):
            u=(x-cx)/wx;v=(z-e)/hi
            d=3.4+7.1*np.maximum(-.5,1-u*u-v*v)+4.6*(1-np.clip(v,-1.,1.))
            return self.locate(s*x,z,d+offset)
        # Eccentric, tilted upper eyelid, fuller at the temple.
        def shape(rad,a):
            u=rad*np.cos(a);v=rad*np.sin(a)
            x=cx+wx*u
            z=e-2-8*u+(hi+2)*v-(1 if rose else 0)*u*u+2*rad*rad
            if rose:
                z-=9.0*smooth(.64,1.,v)
                z+=3.2*v*np.maximum(0.,-u)
            else:
                z-=3.4*smooth(.60,1.,v)
            return x,z
        def circle(r,k):
            return np.meshgrid(r,2*pi*np.arange(k)/k,indexing='ij')
        R,A=circle([.004,.21,.54,.78,.90,.975,1,1.018],32)
        X,Z=shape(R,A)
        pos=vitreous(X,Z,-smooth(.98,1.02,R)*3.5)
        snow=mix('FFFBFF','CCB3BC',.63*R**3)
        shadow=smooth(e-6,e-hi,Z)*.88
        snow=mix(snow,'4A3243' if not rose else '703E40',shadow)
        patch(m,'white'+suffix,pos,snow,blink,'eye',[0,1,0])
        # Iris lens. Radial colour ramps and the lower caustic are tied to the eyeball.
        R,A=circle([.002,.16,.31,.4,.47,.55,.64,.71,.78,.86,.905,.93,.951,.975,1,1.015],36)
        U=R*np.cos(A);V=R*np.sin(A)
        X=x0+w*U
        Z=e+hi*V-1-(4 if rose else .5)*U
        if rose:
            Z-=8.1*smooth(.67,.996,V)+U*2.8*np.maximum(V,0)
        else:Z-=2.0*smooth(.63,.99,V)
        def irisDepth(u,v):return 1.1+2.35*(1-u*u-v*v)
        pos=vitreous(X,Z,irisDepth(U,V))
        stops=[(-1,'35284D'),(-.76,'483270'),(-.41,'524C9D'),(.0,'4954A6'),(.31,'438CC5'),(.59,'60BDE4'),(.91,'AFE4F1'),(1,'B5E7E8')] if rose else [
          (-1,'090C28'),(-.71,'18235F'),(-.29,'2D44BA'),(.06,'394BC3'),(.39,'6577EC'),(.68,'A491FF'),(.91,'C29FFC'),(1,'EFDEFF')]
        col=gradient(V,stops)
        thin=(np.cos(14*A+1.2)*.032+np.cos(25*A+.2)*.031+np.sin(8*A)*.045)*smooth(.42,.69,R)
        col=np.clip(col*(1+thin[...,None]),0,255)
        irisEdge=gradient(V,[(-1,'1E1530' if rose else '0A0F2F'),(.2,'332669' if rose else '1F1C62'),(1,'6EBAD2' if rose else '7861CC')])
        col=mix(col,irisEdge,smooth(.825,.975,R))
        col=mix(col,'FFFFEA' if rose else 'FFE6FA',gauss(V-.76,.29)*gauss(U,.53)*.76)
        col=mix(col,'FFE8FF',gauss(V+.58,.195)*gauss(U+.1,.31)*.38)
        patch(m,'aurora-iris'+suffix,pos,col,gaze,'eye',[0,1,0])
        def lens(tag,dx,dy,rx,ry,ramp,angle=0,spec=False):
            r,a=circle([.002,.45,.84,1.],14 if spec else 20)
            u=r*np.cos(a)*rx;v=r*np.sin(a)*ry
            x=x0+dx+u*np.cos(angle)-v*np.sin(angle)
            z=e+dy+u*np.sin(angle)+v*np.cos(angle)
            q=vitreous(x,z,irisDepth((x-x0)/w,(z-e)/hi)+(.98 if spec else .46)+.42*(1-r*r))
            col=gradient(v/ry,ramp) if not isinstance(ramp,str) else ramp
            patch(m,tag+suffix,q,col,gaze,'eye',[0,1,0])
        if rose:
            lens('pupil',-.8,-2,11.6,17.6,[(-1,'232554'),(.25,'25366E'),(1,'4579BA')])
            lens('waterlight',-.8,26.8,17.8,10.4,[(-1,'AEDADD'),(.22,'E1EFF1'),(1,'B5DFDF')],.04,True)
        else:
            lens('pupil',-1,1,8.8,15.5,[(-1,'0C134F'),(.25,'1D207B'),(1,'473EB5')])
            lens('waterlight',-.2,31,12.1,7.6,[(-1,'CBB4FF'),(.22,'F5D9FA'),(1,'F6E2F4')],.04,True)
        if rose:
            sparks=[(1,-31,8.2,6.9,'FFF7FF'),(-24,-13,3.3,4.2,'AD91D1'),(32,14,5.8,3.1,'EBE3FF'),(-1,-19,1.6,1.9,'F5F0FF'),(20,8,3.4,2.6,'8EC6EB'),(-22,26,2.5,2.3,'9AD9F4')]
        else:
            sparks=[(-17,-19,5.7,5.6,'FFFFFF') if s>0 else (21,-18,5.8,5.6,'FFFFFF'),(19,-21,3.7,4.1,'E2CFF3') if s>0 else (-18,-21,2.4,3.6,'EFDDFF'),(17,14,2.35,3.6,'F3C9FD'),(-10,30,2.7,2.7,'EBC3F5')]
        for i,(dx,dy,rx,ry,tone) in enumerate(sparks):
            lens('reflection-'+str(i),dx,dy,rx,ry,tone,.27,True)
        # The lash line sweeps past the corner. Its entire profile is sculpted.
        base='412528' if rose else '160F20'
        shadow='A04C4D' if rose else '5E2632'
        inner='B36962' if rose else '4F1B24'
        def line(name,pts,width,col,g=blink,extra=2.6,k=7):
            pts=np.array(pts)
            X,Z=pts.T
            z=vitreous(X,Z,extra)
            z[:,1]=np.maximum(z[:,1],self.depth(s*X,Z)+3.9)
            tube(m,name+suffix,z,width,col,g,'ink',k,thickness=.54)
        u=np.linspace(0,1,35)
        a=-pi+.20+u*(pi+.15)
        topX,topZ=shape(1,a)
        f=np.sin(pi*u)**.63
        width=.26+f*(6.9+15.0*u**2.1)
        color=mix(base,'6E433B' if rose else '2E2938',.50*np.sin(pi*u*1.15)**2)
        line('upper-lid',np.c_[topX+1.15*np.cos(a),topZ+3.5*np.sin(a)],width,color,extra=6.5,k=10)
        bottom=np.linspace(.10*pi,.83*pi,22)
        x,z=shape(1,bottom)
        line('lower-lid',np.c_[x,z],np.linspace(1.23,.10,len(x)),mix(inner,'F7B4A7',np.linspace(0,1,len(x))),extra=1.7,k=6)
        a=np.linspace(-2.58,-.51,22)
        f=-np.sin(a)
        x,z=shape(1.19 if rose else 1.22,a)
        line('lid-crease',np.c_[x,z-6],.19+1.06*f,'E59679' if rose else 'D58B74','Head',1.4,6)
        def lash(i,root,dx,dz,w):
            X,Z=shape(1.,root)
            v=np.linspace(0.,1.,11)
            x=X+v*dx;z=Z+v*dz+np.sin(pi*v)*4.7
            d=6.4+14.4*(v**1.7)
            # The flared taper is embedded into the live rim before it lifts.
            pts=vitreous(x,z,d)
            pts[:,1]=np.maximum(pts[:,1],self.depth(s*x,z)+4.)
            linecol=mix(base,'5B352E' if rose else '20172D',v)
            tube(m,'lashes-'+str(i)+suffix,pts,w*np.maximum(.022,(1-v**1.5))**1.2,linecol,blink,'ink',7,thickness=.52)
        for i,p in enumerate(((-.99,18,-23,6.5),(-.79,32,-14,9.1),(-.50,28,-8,10.1),(-.21,27,-3,8.8)) if rose else
                              ((-1.05,9,-13,5.1),(-.77,19,-8,7.6),(-.44,29,-7,12.4),(-.21,26,-6,9.0))):
            lash(i,*p)
        # A lifted, fine eyebrow is separate from the lashes and can animate.
        u=np.linspace(0,1,27)
        X=(47 if rose else 42)+u*(115 if rose else 119);Z=e-(136-4*u-74*(u-.53)**2)
        if rose:Z-=9
        pts=self.locate(s*X,Z,4.8)
        tube(m,'eyebrow'+suffix,pts,.45+(3.45 if rose else 4.1)*np.sin(pi*u)**.75,'D97975' if rose else '252573','Brow'+suffix,'ink',8,thickness=.66)
    def make(self,m):
        self.head(m)
        for s in (1,-1):self.ear(m,s);self.eye(m,s);self.cheeks(m,s)
        self.smile(m)
def build(m):Face().make(m)
