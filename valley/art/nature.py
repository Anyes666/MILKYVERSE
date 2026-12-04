"""Sculpted vegetation and stone. All geometry, pigments and impostor sources are original."""
import math,random
from math import sin,cos,pi,tau,sqrt
from mathutils import Vector,noise
import numpy as np
V=Vector
def mix(a,b,t):
    t=max(0,min(1,t));return ''.join(f'{round(int(a[i:i+2],16)*(1-t)+int(b[i:i+2],16)*t):02x}' for i in (0,2,4))
def tinted(t,vs,faces,colors,smooth=True):
    n=len(t.v);t.v.extend(tuple(v) for v in vs);t.f.extend(tuple(n+i for i in f) for f in faces);t.soft.extend([smooth]*len(faces));t.c.extend(colors)
def col(h):
    return tuple(((int(h[i:i+2],16)/255+.055)/1.055)**2.4 if int(h[i:i+2],16)>10 else int(h[i:i+2],16)/3294.6 for i in (0,2,4))+(1,)
def twig(t,coords,radii,bark='73614b',n=8,rough=0):
    pts=[V(p) for p in coords];vs=[];cs=[];fs=[];jitter=[t.r.uniform(.89,1.11) for _ in range(n)]
    for j,p in enumerate(pts):
        axis=(pts[min(len(pts)-1,j+1)]-pts[max(0,j-1)]).normalized()
        u=axis.cross(V((0,1,0)) if abs(axis.y)<.94 else V((1,0,0))).normalized();v=axis.cross(u)
        for i in range(n):
            a=tau*i/n;r=radii[j]*jitter[i]*(1+rough*.10*sin(a*3+j*.72))
            vs.append(p+r*(u*cos(a)+v*sin(a)));cs.append(col(mix(mix(bark,'393d34',.16+.14*sin(a*3+.44*j)), 'b5a07b',.10+.14*max(0,cos(a-.8)))))
            if j:
                k=(j-1)*n+i;l=(j-1)*n+(i+1)%n;fs.append((k,l,l+n,k+n))
    fs.extend([tuple(reversed(range(n))),tuple(range(len(vs)-n,len(vs)))]);tinted(t,vs,fs,cs,True)
def blade(t,a,b,w,pigment,arch=.20,aspect=0,point=True):
    a,b=V(a),V(b);d=b-a;side=V((-d.y,d.x,0))
    if side.length<.001:side=V((1,0,0))
    side.normalize();side.z=aspect;side.normalize();v=[];cs=[];faces=[]
    for j,(u,width) in enumerate([(0,.028),(.26,.79),(.57,1),(.82,.62),(1,.012)]):
        m=a+d*u+V((0,0,w*arch*sin(pi*u)));ww=width*w
        v.extend([m+side*ww,m+V((0,0,w*.18*sin(pi*u))),m-side*ww])
        cs.extend([col(mix(pigment,'d4d293',.05+.08*u)),col(mix(pigment,'d7d293',.16+.12*u)),col(mix(pigment,'43684f',.14-.07*u))])
        if j:
            k=(j-1)*3;faces.extend([(k,k+3,k+4,k+1),(k+1,k+4,k+5,k+2)])
    tinted(t,v,faces,cs,True)
def leaflet(t,a,b,w,h):
    # A folded lamina with a visible midrib. The short petiole enters the branch.
    a,b=V(a),V(b);v=b-a;axis=v.normalized();side=V((-v.y,v.x,.08*v.length)).normalized()
    roll=t.r.uniform(-1.03,1.09);side=(side*cos(roll)+axis.cross(side)*sin(roll))*w
    curl=axis.cross(side)*(.16+t.r.random()*.22);vs=[];cs=[];fs=[]
    for j,(u,width) in enumerate([(0,.015),(.21,.59),(.4,.96),(.62,1),(.80,.61),(1,.012)]):
        m=a+v*u+curl*sin(pi*u);ww=side*width;vs.extend([m+ww,m+axis.cross(ww)*.14,m-ww*(.9+.12*sin(u*7))])
        cs.extend([col(mix(h,'b6c580',.055+.08*u)),col(mix(h,'d1cc88',.17+.10*u)),col(mix(h,'42634b',.17-.08*u))])
        if j:
            k=(j-1)*3;fs.extend([(k,k+3,k+4,k+1),(k+1,k+4,k+5,k+2)])
    tinted(t,vs,fs,cs)
def branch_color(t,p,h,base,top):
    sun=(p.z/h)*.71+.14*math.sin(p.x*.8-p.y*.3)+t.r.uniform(-.19,.15)
    return mix(base,top,sun)
def broadleaf(t,i,h):
    r=t.r;birch=i==5;oak=i in (0,1);lean=r.uniform(-.69,.62)
    bark='b9b69a' if birch else ['766149','776a4a','796249','76604c'][i if i<4 else 0]
    bottom,top={0:('224e40','9fb954'),1:('345738','b9c45c'),3:('855134','e8ab47'),5:('386751','adc681')}[i]
    def trunk(q):return V((lean*q+.29*sin(q*6+i*.4),.32*sin(q*4+i),h*q))
    coords=[trunk(q) for q in (0,.06,.20,.36,.53,.70,.85,.97)];width=.34 if oak else .22
    twig(t,coords,[width*v for v in (1.67,1.12,.91,.80,.64,.42,.22,.08)],bark,14,1)
    for j in range(7):
        a=j*tau/7+r.uniform(-.26,.26);d=V((cos(a),sin(a),0));s=V((-d.y,d.x,0))
        p=trunk(.065);run=r.uniform(.68,1.21)*(.79 if birch else 1);bend=r.uniform(-.24,.24)
        root=[p]
        for u,z in ((.28,.17),(.59,.058),(.83,.017),(1,-.055)):
            v=p+d*(u*run)+s*(bend*sin(u*pi));v.z=z;root.append(v)
        twig(t,root,[width*k for k in (.70,.53,.30,.15,.027)],bark,8)
    if birch:
        for j in range(32):
            q=r.uniform(.07,.80);a=r.random()*tau;p=trunk(q);rr=width*(1.04-.89*q)
            t.rope([p+V(((rr+.012)*cos(a+k*.16),(rr+.012)*sin(a+k*.16),.018*sin(k*.7))) for k in range(r.randrange(2,5))],.012,'676c60')
    else:
        for j in range(11):
            ang=j*tau/11;path=[]
            for k in range(9):
                q=.025+k*.067;rr=width*(1.22-.93*q);a=ang+.14*sin(q*8+j)
                path.append(trunk(q)+V((rr*cos(a),rr*sin(a),0)))
            t.rope(path,.014 if j%2 else .021,'8a7758' if j%2 else '5c5645')
    # Scaffold boughs rise through the crown with distinct crotches and small tapered side branches.
    for j in range(22 if oak else 24):
        cap=j>=16;q=(.32+.48*j/16+r.uniform(-.036,.038)) if not cap else (.78+.17*(j-16)/7);ang=j*2.399+r.uniform(-.56,.56)
        rad=(1.0+1.08*sin(pi*(q-.22)))*(.87 if birch else 1.22)*r.uniform(.70,1.16) if not cap else r.uniform(.13,.91)
        D=V((cos(ang),sin(ang),0));S=V((-D.y,D.x,0));p=trunk(q);dy=r.uniform(.2,.97)
        m=p+D*(rad*.45)+V((0,0,.25+dy*.35));end=p+D*rad+S*r.uniform(-.43,.43)+V((0,0,dy+(.82 if cap else .48)))
        twig(t,[p,m,end-D*.36+V((0,0,-.18)),end],[.13*(1.2-q*.65),.084,.046,.021],bark,8)
        for k in range(6):
            st=m.lerp(end,k/7);a=ang+(1 if k%2 else -1)*r.uniform(.36,1.4);d=V((cos(a),sin(a),0));tip=st+d*r.uniform(.58,1.10)+V((0,0,r.uniform(.37,.89)))
            twig(t,[st,st.lerp(tip,.58)+V((0,0,-.11)),tip],[.042,.028,.009],bark,5)
            for f in range(4):
                root=st.lerp(tip,.39+.16*f);a2=a+(1 if f%2 else -1)*r.uniform(.42,1.8);n=V((cos(a2),sin(a2),r.uniform(-.69,.86)));l=r.uniform(.59,1.03)
                final=root+n*l;twig(t,[root,final],[.013,.0035],'87916a',4)
                for m2 in range(5):
                    at=root.lerp(final,.18+.17*m2)
                    for side in (-1,1):
                        aa=a2+side*r.uniform(.54,1.18);ll=r.uniform(.27,.49) if not birch else r.uniform(.21,.38)
                        dest=at+V((ll*cos(aa),ll*sin(aa),ll*r.uniform(-.93,.83)))
                        leaf=branch_color(t,at,h,bottom,top);leaflet(t,at,dest,ll*(.33 if oak else .26),leaf)
def conifer(t,i,h):
    r=t.r;base,tip=(('234d50','84b6a1') if i==2 else ('2d503f','adc27d'))
    def center(q):return V((.09*sin(i+q*5)+.12*q*q,.07*sin(q*6),h*q))
    twig(t,[center(j/10) for j in range(11)],[.32*(1-j/10)**.88+.008 for j in range(11)],'756651',12)
    for layer in range(15):
        q=.17+layer*.056;span=(1-q)**(.79 if i==2 else .92)*(3.02 if i==2 else 2.65)+.10
        n=9 if layer<8 else 7 if layer<12 else 5
        for k in range(n):
            a=tau*(k/n+layer*.072)+r.uniform(-.16,.16);d=V((cos(a),sin(a),0));side=V((-d.y,d.x,0));p=center(q+r.uniform(-.025,.025))
            l=span*r.uniform(.76,1.16);bend=r.uniform(-.23,.23);sag=r.uniform(.18,.46);lift=r.uniform(.07,.22)
            def spine(u):return p+d*l*u+side*bend*l*u*u+V((0,0,l*(-sag*sin(pi*u*.74)+lift*u**3+q*.10*u)))
            twig(t,[spine(f/4) for f in range(5)],[.071*(1-q)+.009,.04,.025,.014,.004],'736a50',5)
            for j in range(9):
                u=.10+.102*j;at=spine(u);extension=(1-u*.69)*l*r.uniform(.31,.46)
                for sg in (-1,1):
                    b=at+d*(.13+.14*u)+side*(extension*sg)+V((0,0,-extension*(.27+.47*(1-q))+.13*u))
                    tone=mix(base,tip,q*.32+u*.24+r.uniform(-.18,.22))
                    # Tapered needle fans with a feathered, asymmetric trailing edge.
                    axis=b-at;perp=V((-axis.y,axis.x,0)).normalized();wv=max(.038,extension*.35)
                    outline=[at]
                    for f in range(1,8):
                        kf=f/8;outline.append(at+axis*kf+perp*wv*(1-kf*.65)*(1 if f%2 else .42)+V((0,0,-.065)))
                    outline+=[b]
                    for f in range(7,0,-1):
                        kf=f/8;outline.append(at+axis*kf-perp*wv*(1-kf*.64)*(.9 if f%2 else .39)+V((0,0,-.045)))
                    mid=at+axis*.48+V((0,0,.045));colors=[col(mix(tone,tip,.04+.15*((v-at).length/max(.001,axis.length)))) for v in outline]
                    tinted(t,outline+[mid],[(z,(z+1)%len(outline),len(outline)) for z in range(len(outline))],colors+[col(mix(tone,tip,.43))])
def tree(t,i):
    h=[6.5,5.8,7.8,6.6,8.5,7.3][i];conifer(t,i,h) if i in (2,4) else broadleaf(t,i,h)
def rockmass(t,origin,sz,i,seed,mossy=True,res=32):
    r=random.Random(seed);o=V(origin);ax,ay,az=sz
    base=['6a8082','849786','91a3a0','787a80','5e6d68','bc815b'][i%6]
    planes=[(V((r.uniform(-1,1),r.uniform(-1,1),r.uniform(-.70,.84))).normalized(),r.uniform(.78,1.07)) for _ in range(15)]
    n=res;bands=n//2;vs=[];cs=[];fs=[];phase=r.random()*8
    for j in range(bands+1):
        lat=-pi/2+.0002+(pi-.0004)*j/bands
        for k in range(n):
            a=tau*k/n;d=V((cos(a)*cos(lat),sin(a)*cos(lat),sin(lat)));pwr=3.5 if i%3!=2 else 2.2
            rr=(abs(d.x)**pwr+abs(d.y)**pwr+abs(d.z)**pwr)**(-1/pwr)
            for normal,limit in planes:
                dot=d.dot(normal)
                if dot>.52:rr=min(rr,limit/dot)
            nv=noise.noise_vector(d*2.6+V((phase,0,0)));stri=sin(9.2*d.z+2.1*d.x+nv.x*.91)
            rr+=(.045*nv.y+.012*stri)*(.55 if i==2 else 1)
            if i==5:rr+=.034*sin((d.z+.15*d.y)*18+nv.x*.7)
            p=V((d.x*rr,d.y*rr,d.z*rr));v=o+V((ax*(p.x+.11*p.z),ay*p.y,az*(p.z+.73)));vs.append(v)
            f=noise.noise(d*4.6+V((phase,1,3)));grain=noise.noise(d*12+V((phase,7,0)))
            tint=mix(mix(base,'526668',.27-.22*f),'b3b4a1',.18+.23*f+.16*p.z)
            if i==5:
                strata=sin((p.z+.19*p.y)*14+nv.x*.8)
                tint=mix(mix('976a55','cca178',.55+.28*strata+.20*f),'ead0a0',max(0,strata-.38)*.82+.08*p.z)
            vein=max(0,1-abs(stri+.17)*6)*(max(0,f)+.31);tint=mix(tint,'c7c4ab',vein*.67)
            wet=max(0,.23-p.z)*.34;tint=mix(tint,'755b50' if i==5 else '51686b',wet)
            cover=max(0,min(1,(p.z-.41+f*1.11+grain*.38)*3.6)) if mossy else 0
            tint=mix(tint,mix('526c43','a9ac65',.48+f*.54+grain*.25),cover*.93)
            cs.append(col(tint))
            if j:
                a0=(j-1)*n+k;b0=(j-1)*n+(k+1)%n
                fs.extend([(a0,b0,b0+n),(a0,b0+n,a0+n)])
    tinted(t,vs,fs,cs,True)
    if res>=30:
        # Sample the same two triangles as the rock grid, including on a sloping cap.
        def skin(k,j):
            row=int(j);column=math.floor(k);u=k-column;v=j-row;ka=column%n;kb=(ka+1)%n
            a,b,c,d=vs[row*n+ka],vs[row*n+kb],vs[(row+1)*n+ka],vs[(row+1)*n+kb]
            if u>v:p=a*(1-u)+b*(u-v)+d*v;normal=(b-a).cross(d-a)
            else:p=a*(1-v)+d*u+c*(v-u);normal=(d-a).cross(c-a)
            return p+normal.normalized()*.0008
        for l in range(0 if i==2 else 2 if i==5 else 4):
            start=r.uniform(0,n);row=r.uniform(4,bands-3);st=[];faces=[];length=r.uniform(2.3,6.5)
            bend=r.uniform(-.44,.20);phase=r.random()*pi
            for j in range(36):
                q=j/35;k=start+q*length;v=row+bend*q*length+.17*sin(q*7+phase)+.04*sin(q*24)
                w=.003+.039*sin(pi*q)**.65
                st.extend([skin(k,v-w),skin(k,v+w)])
                if j:faces.append((2*j-2,2*j,2*j+1,2*j-1))
            t.part(st,faces,'856d5c' if i==5 else '5d6e6a')
        if mossy:
            for k in range(29):
                col0=r.uniform(0,n);row=r.uniform(bands-5,bands-1.45);rr=r.uniform(.10,.35);height=rr*r.uniform(.31,.66)
                st=[skin(col0,row)]+[skin(col0+rr*cos(a*tau/8)*(1+.15*sin(a*3)),row+height*sin(a*tau/8)) for a in range(8)]
                t.part(st,[(0,a+1,(a+1)%8+1) for a in range(8)],mix('819267','b2b48e',r.random()*.7))
def rocks(t,i):
    r=t.r;dims=[(.98,.71,.56),(.74,.94,.77),(1.07,.74,.32),(.78,.71,.62),(1.0,.82,.95),(.82,.77,.49)][i]
    rockmass(t,(0,0,-.05),dims,i,717+i,i not in (2,5),40)
    for j in range(2 if i!=2 else 1):
        a=i*2.3+j*2.6;s=r.uniform(.18,.40);rockmass(t,(cos(a)*dims[0]*.83,sin(a)*dims[1]*.92,-.01),(s*1.2,s,s*.66),i,822+i*8+j,i not in (2,4,5),16)
def petal(t,origin,a,l,w,zdrop,pigment,cup=.12):
    p=V(origin);d=V((cos(a),sin(a),0));s=V((-d.y,d.x,0));vs=[];cs=[];fs=[]
    count=4 if getattr(t,'lite',False) else 9
    for j in range(count):
        u=j/(count-1);sw=(sin(pi*u*.95)**.62+.025)*(w*(.65+.63*u))
        for k in range(count):
            f=2*k/(count-1)-1;fold=sin(3*pi*f+u*.8)
            z=cup*sin(pi*u)+zdrop*u+.17*w*f*f+.085*w*fold*u+.035*w*sin(u*9+k*.53)
            vs.append(p+d*(l*u+.06*w*cos(f*6)*u**4)+s*f*sw+V((0,0,z)))
            tint=mix(mix(pigment,'a67c73',.17*(1-u)),'fff2d2',.025+.21*u+.065*(1-abs(f))+.07*max(0,fold))
            cs.append(col(tint))
            if k and j:
                n=j*count+k;fs.append((n-count-1,n-count,n,n-1))
    tinted(t,vs,fs,cs,True)
def flower(t,i):
    r=t.r;lite=getattr(t,'lite',False)
    for j in range(3 if lite else 6):
        a=j*2.4+r.random()*.7;rr=.12+r.random()*.42;x=rr*cos(a);y=rr*sin(a);h=r.uniform(.31,.83)*(1.15 if i==1 else 1)
        base=V((x,y,.008));mid=base+V((.037*sin(a),.028*cos(a),h*.55));top=base+V((.13*cos(a),.09*sin(a),h))
        twig(t,[base,mid,top],[.010,.0065,.0045],'648158',7)
        for n in range(4):
            aa=a+n*2.16;q=.13+.135*n;st=base.lerp(mid,2*q) if q<=.5 else mid.lerp(top,2*q-1);ll=r.uniform(.16,.32)
            blade(t,st,st+V((ll*cos(aa),ll*sin(aa),.06+.055*n)),.032+.014*(n%2),'789053',.6,.25*sin(aa))
        bud_start=len(t.v)
        if i==0:
            for k in range(13):
                aa=k*tau/13+a;petal(t,top,aa,r.uniform(.108,.16),r.uniform(.021,.037),r.uniform(-.032,.025),'f3e9c9',.018)
            for k in range(14):
                th=k*2.4;rad=.049*sqrt(k/14);p=top+V((rad*cos(th),rad*sin(th),.020+.029*(1-rad/.055)));t.rod(p,p+V((0,0,.011)),.008,.006,'dfaa46' if k%2 else 'f0c663',5)
        elif i==1:
            for n in range(1 if lite else 3):
                aa=a+n*2.11;st=mid.lerp(top,.52+n*.20);neck=st+V((.075*cos(aa),.075*sin(aa),.075))
                hook=st.lerp(neck,.61)+V((0,0,.026))
                twig(t,[st,hook,neck],[.009,.006,.0045],'788b5e',6);vs=[];cs=[];fs=[]
                for sepal in range(5):
                    a0=aa+sepal*tau/5
                    blade(t,neck,neck+V((.028*cos(a0),.028*sin(a0),-.044)),.010,'6f8760',.18)
                for level,(z,rad) in enumerate([(0,.018),(-.022,.038),(-.048,.049),(-.089,.059),(-.122,.068),(-.144,.079),(-.157,.101)]):
                    sides=15 if lite else 40
                    for k in range(sides):
                        u=tau*k/sides;fl=cos(5*u);radius=rad*(1+.055*fl)
                        arc=level/6
                        vs.append(neck+V((radius*cos(u)+arc*arc*.043*cos(aa),radius*sin(u)+arc*arc*.043*sin(aa),z+(.025*fl if level==6 else .003*fl))))
                        cs.append(col(mix('5e528e','c8b9ee',.14+level/10+fl*.17)))
                        if level:
                            ka=(level-1)*sides+k;kb=(level-1)*sides+(k+1)%sides;fs.append((ka,kb,kb+sides,ka+sides))
                tinted(t,vs,fs,cs);style=neck+V((.034*cos(aa),.034*sin(aa),-.167))
                t.rod(neck-V((0,0,.053)),style,.004,.006,'f1d08b',6)
                t.blob(style,(.009,.009,.013),'dfad58',6,True)
        elif i==2:
            for k in range(6):
                aa=k*tau/6+a;petal(t,top,aa,r.uniform(.14,.18),.091+r.random()*.023,.034+.044*r.random(),mix('ba3434','ef7049',r.random()*.70),.051)
            t.blob(top+V((0,0,.025)),(.038,.038,.032),'616349',8,True)
            for k in range(13):
                aa=k*tau/13;st=top+V((.034*cos(aa),.034*sin(aa),.018));t.rod(st,st+V((.011*cos(aa),.011*sin(aa),.031)),.004,.007,'d5ab55',4)
        else:
            for k in range(11):
                aa=k*2.4;rr=.15*sqrt(k/11);p=top+V((rr*cos(aa),rr*sin(aa),.044*(1-rr/.15)));twig(t,[mid.lerp(top,.87),p],[.0045,.003],'89915c',4)
                for f in range(4):petal(t,p,f*tau/4+aa,.044,.020,.001,'e4c763',.012)
        if i!=1:
            from mathutils import Quaternion
            rotation=Quaternion(V((cos(a+.7),sin(a+.7),0)),r.uniform(.16,.92));t.v[bud_start:]=[tuple(top+rotation@(V(p)-top)) for p in t.v[bud_start:]]
def meadow(t,i,shrub):
    r=t.r
    if shrub and i%2==0:
        for j in range(9):
            a=j*2.4;d=V((cos(a),sin(a),0));side=V((-d.y,d.x,0));p=V((r.uniform(-.09,.09),r.uniform(-.09,.09),.008));length=r.uniform(.45,.91)
            def at(u):return p+d*length*u+V((0,0,length*(.84*sin(pi*u*.83)+u*.09)))
            twig(t,[at(k/6) for k in range(7)],[.015-.0017*k for k in range(7)],'84925a',4)
            for k in range(1,13):
                u=k/14;st=at(u);wid=length*.25*(sin(pi*u)**.7)
                for sg in (-1,1):
                    end=st+side*sg*wid+d*wid*.62+V((0,0,.027));tone=mix('406b49','99ae66',u*.72+r.random()*.16)
                    if getattr(t,'lite',False):leaflet(t,st,end,wid*.18,tone);continue
                    twig(t,[st,end],[.0025,.001],tone,4)
                    for f in range(1,7):
                        q=f/7;node=st.lerp(end,q);len2=wid*.38*(1-q*.68)
                        for ss in (-1,1):leaflet(t,node,node+side*sg*len2*.68+d*ss*len2+V((0,0,.010)),len2*.22,tone)
    else:
        for j in range(40 if not shrub else 28):
            a=r.random()*tau;rr=r.uniform(0,.71 if not shrub else .45);p=V((rr*cos(a),rr*sin(a),0));h=r.uniform(.14,.47) if not shrub else r.uniform(.42,.95)
            end=p+V((cos(a)*h*.62,sin(a)*h*.62,h));pigment=mix('597e49','b2b968',r.random()*.8)
            blade(t,p,end,h*(.055 if not shrub else .12),pigment,.70,r.uniform(-.55,.55))
            if not shrub and i==2 and j%6==0:
                stalk=end+V((.035,0,.12));t.rod(end,stalk,.006,.005,'b3a569',4)
                for k in range(6):
                    b=stalk+V((.013*k,0,.026*k));leaflet(t,b,b+V(((-1)**k*.042,.018,.057)),.014,'cbb679')
