"""Small, solid foreground features built in area coordinates. All lengths are per unit width."""
from math import sin, cos, pi
import numpy as np
from geometry import hue

def stone(m,x,y,z,r,c,rng):
    n=7
    a=np.arange(n)*2*pi/n
    rings=[]
    for angle,level,width in [(0,-.62,.88),(.22,.05,1),(.38,.77,.62)]:
        radial=rng.uniform(.81,1.1,n)*width
        ring=np.column_stack((np.cos(a+angle)*radial,level+rng.uniform(-.15,.15,n),np.sin(a+angle)*radial))
        rings.append(ring*r+[x,y,z])
    mid=(x,y,z)
    m.face(rings[0],c,mid)
    m.face(rings[-1],hue(c)*1.12,mid)
    for j in range(n):
        for t,b in zip(rings[1:],rings[:-1]):
            col=hue(c)*rng.uniform(.83,1.15)
            m.face([b[j-1],b[j],t[j]],col,mid)
            m.face([b[j-1],t[j],t[j-1]],col*.94,mid)

def pine(m,x,y,z,h,rng,base='27534a'):
    m.rod((x,y,z),(x,y+h*.91,z),h*.034,'70493a',h*.012,n=6)
    for k in range(4):
        c=hue(base)*(.68+.16*k)
        start=h*(.2+k*.177)
        end=start+h*(.4-k*.033)
        tip=(x,y+end,z)
        r=h*(.26-.04*k)
        low=[]
        for j in range(16):
            angle=2*pi*j/16+.42*k
            radius=r*rng.uniform(.89,1.15)*(1 if j%2 else .67)
            low.append((x+radius*cos(angle),y+start+rng.uniform(-.04,.04)*h,z+radius*sin(angle)))
        for j in range(16):
            m.face([low[j-1],low[j],tip],c*rng.uniform(.87,1.24),(x,y+start+.05*h,z))
        m.face(low,c*.62,(x,y+start+.05*h,z))

def leaf(m,a,b,width,bend,c):
    a,b=np.array(a),np.array(b)
    u=b-a
    perp=np.cross(u,[0,0,1.])
    perp*=width/max(.00001,np.linalg.norm(perp))
    spine=a*.48+b*.52+bend
    l=spine+perp
    r=spine-perp
    vein=spine+np.array([0,.19,-.42])*width
    for start,end,k in ((a,l,.83),(l,b,1.0),(b,r,.81),(r,a,.68)):
        face=[start,end,vein]
        m.face(face,hue(c)*k,flat=True)
        m.face(face[::-1],hue(c)*k,flat=True)

def spray(m,pos,r,rng,flower=None,base='5f953c',n=10):
    x,y,z=pos
    for j in range(n):
        ang=j*2*pi/n
        off=r*(.5+rng.random()*.42)
        t=x+off*cos(ang),y+r*rng.uniform(.35,1.1),z+off*sin(ang)
        bend=np.array([0,r*.3,0])
        leaf(m,pos,t,r*.18,bend,hue(base)*rng.uniform(.69,1.31))
    if flower:
        for j in range(5):
            ang=j*2*pi/5
            a=x+.5*r*cos(ang),y+r*rng.uniform(.65,1.21),z+.5*r*sin(ang)
            m.rod(pos,a,r*.017,'557743',n=4)
            for q in range(5):
                theta=2*pi*q/5
                p=a[0]+.125*r*cos(theta),a[1]+.125*r*sin(theta),a[2]
                leaf(m,a,p,r*.052,(0,0,-.04*r),flower)
            m.rod(a,(a[0],a[1],a[2]-.046*r),.048*r,'ffcc54',n=6,flat=True)

def planter(m,x,y,z,r,rng,flower=None,c='b76543'):
    m.rod((x,y,z),(x,y+.75*r,z),r*.55,c,end=r*.92,n=10)
    m.rod((x,y+.75*r,z),(x,y+1.25*r,z),r*.92,c,end=r*.73,n=10)
    m.rod((x,y+1.18*r,z),(x,y+1.35*r,z),r*.8,hue(c)*1.17,n=10)
    m.rod((x,y+1.35*r,z),(x,y+1.38*r,z),r*.65,'452f21',n=10)
    spray(m,(x,y+1.36*r,z),1.52*r,rng,flower,'608734')

def lamp(m,x,y,z,r,base='6e4432',glass='ffca6d'):
    m.rod((x,y,z),(x,y+r*.26,z),r*.82,base,n=6)
    m.rod((x,y+.26*r,z),(x,y+1.55*r,z),.63*r,glass,end=.58*r,n=6,flat=True)
    m.rod((x,y+1.55*r,z),(x,y+1.76*r,z),r*.79,base,n=6)
    m.rod((x,y+1.76*r,z),(x,y+2.28*r,z),r*.91,'ae6c39',.11*r,n=6)
    for j in range(6):
        a=2*pi*j/6
        u,v=x+r*.63*cos(a),z+r*.63*sin(a)
        m.rod((u,y+.2*r,v),(u,y+1.6*r,v),r*.039,base,n=4)

def round_window(m,x,y,z,r,brass='d19d5e',glass='549aaf'):
    m.rod((x,y,z),(x,y,z-.018),r,brass,n=20)
    m.rod((x,y,z-.018),(x,y,z-.022),r*.86,'392f29',n=20)
    m.rod((x,y,z-.022),(x,y,z-.024),r*.77,glass,n=20,flat=True)
    for k in range(8):
        a=k*2*pi/8
        u,v=x+r*.93*cos(a),y+r*.93*sin(a)
        m.rod((u,v,z-.018),(u,v,z-.021),r*.035,'6e513c',n=6)
    for offset in (-.46,.46):
        m.rod((x+offset*r,y-r*.65,z-.025),(x+offset*r,y+r*.65,z-.025),r*.032,brass,n=6)
    m.rod((x-.81*r,y,z-.025),(x+.81*r,y,z-.025),r*.036,brass,n=6)

def foreground(m,i):
    rng=np.random.default_rng(19594+17*i)
    if i in (5,33,10,55,78):
        side=1 if i in (5,10,33) else -1
        for j in range(6):
            x=(.232+.020*j)*side
            r=.024+rng.random()*.024
            stone(m,x,.014,.033,(r,.018+rng.random()*.011,.021),'87805c',rng)
        for j in range(3):
            spray(m,(side*(.237+.043*j),.023,.033),.024+j*.008,rng,
                  ['ffac48','e9dbb2','f68660'][j])
    if i==5:
        for j in range(4):
            x,z=-.31+j*.046,.017+j*.009
            m.rod((x,.001,z),(x,.05,z),.005,'683b22',.004,n=6)
            m.rod((x,.048,z),(x,.053,z),.005,'c18f5f',.004,n=6)
        for h in (.038,.022):
            m.rod((-.317,h,.017),(-.166,h,.044),.003,'ab7b52',n=5)
    elif i==30:
        for j in range(5):
            stone(m,-.353+.034*j,.017,.048,(.038,.037,.033),'656d63',rng)
    elif i==53:
        planter(m,-.315,.015,.039,.033,rng,'f9bc4e')
        planter(m,-.256,.015,.032,.022,rng,None,'307978')
    elif i==74:
        for x,h in [(-.22,.238),(.093,.258)]:
            m.rod((x,h+.026,.088),(x,.373,.105),.0013,'52372c',n=4)
            lamp(m,x,h,.088,.014)
        spray(m,(-.31,.01,.043),.042,rng,'eab069','436939')
    elif i in (72,95):
        side=-1 if i==95 else 1
        for k in range(8):
            x=side*(.168+.019*k)
            stone(m,x,.016+rng.uniform(-.003,.009),.034+rng.uniform(.007,.021),
                  (.024+rng.random()*.011,rng.random()*.015+.015,.024),
                  '382b3a' if i==72 else '203649',rng)
    elif i==84:
        # Satellite is separate geometry, leaving the main island's lower seam to the local cloud bank.
        stone(m,-.327,.37,.183,(.052,.074,.044),'648595',rng)
        stone(m,-.331,.397,.174,(.063,.027,.049),'71a65f',rng)
        for j in range(3):
            x=-.355+.025*j
            m.rod((x,.409,.161),(x,.443+(j%2)*.036,.161),.012,'e0cf9e',n=7)
            m.rod((x,.443+(j%2)*.036,.161),(x,.465+(j%2)*.036,.161),.016,'b49048',.001,n=7)
        for j in range(3):
            x=-.348+.007*j
            m.rod((x,.39,.132),(x,.241+.026*j,.122),.0033,'9bcdd5',end=.0008,n=5,flat=True)
    elif i==17:
        planter(m,-.353,.026,.069,.043,rng,'d85282')
        planter(m,-.262,.026,.052,.029,rng,'ef7795','ca7348')
    elif i==14:
        for j in range(5):
            stone(m,-.405+.036*j,.033,.073,(.053,.045,.045),'ab8963',rng)
        spray(m,(-.372,.042,.066),.079,rng,base='557539')
    elif i==91:
        for side in (-1,1):
            stone(m,side*.321,.025,.071,(.056,.032,.049),'3f5060',rng)
            lamp(m,side*.321,.044,.071,.034,'683721','ffc177')
    elif i==34:
        for x in (-.37,.379):
            stone(m,x,.034,.073,(.076,.046,.052),'446c72',rng)
            spray(m,(x,.05,.071),.062,rng,None,'518d81')
            for k in range(3):
                start=(x-.04,.037,.036)
                tip=(x-.08+.037*k,.128+.02*(k%2),.068)
                m.rod(start,tip,.009,'df8c73',.0024,n=6)
                m.rod(tip,(tip[0]+.015,tip[1]+.012,tip[2]),.004,'ffa886',.002,n=5)
    elif i==97:
        planter(m,-.364,.026,.079,.057,rng,None,'477a6c')
        m.rod((.372,.024,.069),(.372,.045,.069),.054,'654739',.048,n=10)
        m.rod((.372,.04,.069),(.372,.256,.069),.008,'c38645',n=8)
        m.rod((.372,.227,.069),(.372,.31,.069),.068,'ffc974',.041,n=12,flat=True)
        for k in range(12):
            a=k*pi/6
            m.rod((.372+.068*cos(a),.227,.069+.068*sin(a)),(.372+.041*cos(a),.31,.069+.041*sin(a)),.0016,'bc8349',n=4)
        for y,r in [(.227,.068),(.31,.041)]:
            m.rod((.372,y,.069),(.372,y+.004,.069),r,'754335',n=12)
        m.rod((.372,.31,.069),(.372,.325,.069),.013,'845134',n=8)
    elif i==18:
        for x,y in [(-.38,.06),(.392,.06)]:
            m.rod((x,.018,y),(x,.593,y),.019,'b5804e',n=10)
            for h in [.109,.475]:
                m.rod((x,h,y),(x,h+.026,y),.027,'73503b',n=10)
        round_window(m,.36,.201,.055,.054,glass='8cc7cc')
    elif i==83:
        for x in np.linspace(-.44,.44,12):
            m.rod((x,.017,.037),(x,.115,.037),.006,'745641',n=5)
        for y,r in [(.04,.006),(.118,.012)]:
            m.rod((-.454,y,.037),(.454,y,.037),r,'b2986c',n=7)
    if i in (1,8,9,20,31,35,39,40,43,82,87,93):
        # Open ledgers, flower press, pigment or reading by candlelight.
        x=.317 if i%2 else -.326
        z=.077
        wood='76442d' if i in (9,20,35,87) else '97764c'
        m.box((x,.109,z),(.197,.016,.105),wood)
        for s in (-1,1):
            m.box((x+s*.081,.063,z),(.015,.08,.078),wood)
        for j in range(3):
            c=('536b66','834b3c','3c5864')[j]
            m.box((x-.032,.119+.015*j,z),(.092,.014,.067),c,.13*j)
            m.box((x-.032,.119+.015*j,z-.002),(.083,.009,.066),'e5d0a6',.13*j)
        if i==40:
            for j in range(3):
                m.rod((x+.043+j*.014,.12,z),(x+.033+j*.023,.211,z),.0037,'5d3624',n=5)
                m.rod((x+.033+j*.023,.208,z),(x+.031+j*.024,.225,z),.005,
                      ('fb9442','88a498','b15648')[j],.001,n=5)
            m.rod((x+.059,.118,z),(x+.059,.162,z),.023,'b27a51',n=8)
        else:
            lamp(m,x+.054,.117,z,.024,glass='8ed2f2' if i==39 else 'ffce77')
    if i in (3,4,12,16,22,23,27,32,44,49,50,51,59,67,73,90,92):
        x=.31 if i in (3,12,22,44,51,73,92) else -.314
        color={3:'cc6098',27:'6ea181',49:'eabd47',51:'c894ef',59:'ff995d',90:'779555'}.get(i,'ffbc90')
        base=.027 if i in (22,23,27,44,49,50,51,73,90) else .012
        planter(m,x,base,.053,.04,rng,color,'379188' if i in (4,16,27,50,92) else 'b47554')
        if i in (3,4,22,51,59,67,90):
            planter(m,x*.763,base,.042,.027,rng,None,'8b6442')
    if i in (6,11,15,24,26,38,47,52,60,63,68,80):
        # Metal and stone threshold hardware, with a different reveal for each interior.
        cold=i in (6,11,15,26,60,63)
        accent='769697' if cold else 'b97843'
        for side in (-1,1):
            x=.394*side
            r=.035 if cold else .027
            m.rod((x,.023,.053),(x,.071,.053),r*1.24,accent,r,n=8)
            if i in (11,15,60,68,80):
                m.rod((x,.071,.053),(x,.257,.053),r*.43,'976944',n=9)
                round_window(m,x,.235,.048,.042,accent,'7dc8d1' if cold else 'db9267')
            else:
                lamp(m,x,.071,.053,r,base=accent,glass='9be0f7' if cold else 'ffc379')
    if i in (25,29,41,54,70,81):
        # Inset balcony with a thin handrail and two end posts.
        wood='866438' if i in (25,54,70,81) else '635255'
        for k in range(-5,6):
            x=k*.065
            m.rod((x,.02,.032),(x,.089,.032),.009 if k%5==0 else .0047,wood,n=6)
        m.box((0,.019,.032),(.665,.018,.023),wood)
        m.box((0,.094,.032),(.665,.013,.022),wood)
        for x in (-.325,.325):m.orb((x,.116,.032),(.019,.021,.019),'c7a779',n=6)
    if i in (2,7,13,19,21,28,37,46,48,56,57,58,61,62,71,75,76,86):
        x=.303 if i%2 else -.305
        wet=i in (28,46,57,58,76)
        base='8dc1c6' if i==21 else '61734b'
        for k in range(4):
            stone(m,x*.86+k*.021,.017,.037,(.035,.023+rng.random()*.016,.022),
                  '6b8077' if wet else base,rng)
        if i in (2,21,48,56,71,75,86):
            lamp(m,x*.81,.044,.037,.027,glass='77e7eb' if i==86 else 'ffb568')
        else:
            spray(m,(x*.78,.036,.032),.046,rng,'f58372' if i in (7,19,37,76) else None)
