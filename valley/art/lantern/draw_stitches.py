"""Front mantles, woven bows and waist fittings for the four night travellers."""
import numpy as np
from travellers import V, Tailoring, GOLD, WHITE, pi, unit, sin, cos
from wardrobe_forms import LIGHT, METAL, SIDES, panel, mix, sample, sweep, gem, star, cut


def mantle(m):
    """Drape the front corners from under the pin up and over each shoulder."""
    # Lining, cloth, fold, selvedge, shoulder width, drop below the pin.
    lining, ground, shine, trim, span, fall = {
        'frost': ('9CB0EB','527ACA','B5E9FF',WHITE,.223,.063),
        'luna': ('A07FE4','291662','7952C8',GOLD,.209,.055),
        'dune': ('982D31','C5A393','FFF9E9',GOLD,.248,.026),
        'volt': ('B574DF','371451','A449CD','FFC85A',.211,.053)
    }[m.k]
    m.bone='Chest'
    for s,_ in SIDES:
        # Control points run from the teardrop across the front of the
        # sleeve to the back cape. Both edge cords use the same section.
        rows=sample([
            (.014,.565,.529,.189),(.055,.593,.51-.37*fall,.192),
            (.112,.609,.52-fall,.176),(.171,.63,.556-.78*fall,.142),
            (span,.632,.584-.41*fall,.091),(span-.016,.632,.596,.005),
            (.161,.637,.572,-.105)],15)
        x,top,base,z=rows.T[:,:,None]
        t=np.linspace(0,1,len(rows))[:,None]
        v=V([0,.12,.26,.39,.57,.75,.83,.92,1])[None,:]
        swell=np.sin(pi*t)
        fold=np.sin(3*pi*v+.52*swell)*swell
        drape=.018*fold+.013*swell*v
        xx=x+.014*swell*v+drape*t
        yy=top+(base-top)*v+.006*fold
        zz=z+drape*np.cos(t*pi*.81)-.008*t*v
        col=mix(ground,shine,.58+.36*fold+.18*v)
        col=mix(col,trim,(v==.83)*.84)
        grid=np.stack([s*xx,yy,zz],axis=-1)
        lower=grid[:,-1].copy()
        if m.k=='dune':
            line=grid[1:10,-3]+[0,.003,.006]
            m.path(line,.0028,GOLD,6,mat=METAL)
            for i in (3,5):
                d=V([.015*s,.011,-.005])
                sweep(m,[line[i],line[i]+.51*d,line[i]+d],[0,.005,0],
                      (GOLD,LIGHT),depth=.4,n=6,sub=2,mat=METAL)
        if m.k=='luna':
            curve=grid[1:9,-3]+[0,.013,.008]
            m.path(curve,.0032,GOLD,6,mat=METAL)
            for i,r in ((1,.012),(4,.028),(6,.014)):
                star(m,curve[i]+[0,.002,.005],r,LIGHT,axis=unit(V([1,0,-s*.5])))
        if m.k=='volt':
            vein=grid[1:9,-3]+[0,.017,.01]
            m.path(vein,[0,.002,.003,.003,.003,.002,.002,0],GOLD,6,mat=METAL)
            for i in range(3):
                c=vein[2+i]
                d=V([s*(.004+.007*i),.024+.004*i,-.007])
                sweep(m,[c,c+.61*d,c+d],[0,.0075,0],(GOLD,LIGHT),n=6,sub=2,mat=METAL)
        # The cloth side faces the camera on both shoulders.
        if s>0:
            grid=grid[:,::-1]
            col=col[:,::-1]
        panel(m,grid,col,.009,lining)
        m.path(lower,.006 if m.k!='frost' else .008,trim,7,
               mat=0 if m.k=='frost' else METAL,axis=(0,1,0))
        if m.k in ('frost','luna'):
            # Bands of down lie along the upper fold, their tips fan out
            # over the lower layer instead of rounding into separate beads.
            for i in range(3,-1,-1):
                x0=.037+.039*i
                y0=.573+.013*i
                z0=.211-.004*i*i
                sweep(m,[(s*(x0+.052),y0+.036,z0-.03-.006*i),
                         (s*(x0+.027),y0+.023,z0-.01-.003*i),
                         (s*(x0+.009),y0+.011,z0+.003),
                         (s*(x0-.006),y0-.016+.004*(i%2),z0+.012)],
                      [0,.023,.014,0],('CEDEFF' if m.k=='frost' else 'FFE3B2',WHITE,WHITE),
                      depth=.7,ridge=.16,n=8,sub=2)


def frost(m,coat):
    # The loops turn back underneath themselves. The middle pleat, cut
    # highlights and trailing swallowtails all start inside the milk pin.
    m.bone='Chest'
    for s,_ in SIDES:
        loop=sample([(.014,.545,.18,.012),(.055,.552,.204,.027),
                     (.099,.564,.207,.044),(.124,.572,.194,.039),
                     (.129,.573,.17,.033),(.095,.547,.161,.021),
                     (.043,.54,.179,.014)],13)
        x,y,z,r=loop.T[:,:,None]
        v=V([-1,-.82,-.66,-.41,0,.42,.69,.83,1])[None,:]
        ridge=-np.cos(v*1.68*pi)
        xx=x-.22*v*r
        yy=y+v*r
        zz=z+(.17*ridge-.14*v)*r
        dye=mix('234392','72BDFF',.44+.35*ridge+.11*v)
        dye=mix(dye,'E1FBFF',np.abs(v)==1)
        dye=mix(dye,'F9DB9A',v==-.66)
        panel(m,np.stack([s*xx,yy,zz],axis=-1),dye,.006)
        m.bone=coat.trunk
        t,v=np.meshgrid(np.linspace(0,1,10),V([-1,-.76,-.38,0,.38,.76,1]),indexing='ij')
        t=t-.16*(1-abs(v))*t**5
        a=.115+.55*t+.1*np.sin(1.35*pi*t)+(.067+.11*t)*v
        y=.539-.137*t+.012*v*t+.02*t**5*s
        q=coat.surface(s*a,y,.037-.014*t+.006*np.sin(1.6*pi*v+.41*t))
        dye=mix('284295','6EAFFB',.5+.26*np.sin(1.6*pi*v+.41*t)+.18*t)
        panel(m,q,mix(dye,'DDF7FF',abs(v)==1),.006)
        m.bone='Chest'
    m.bone=coat.trunk
    m.path([(0,.515,.196),(0,.481,.194),(0,.45,.19)],.0036,LIGHT,6,mat=METAL)
    gem(m,(0,.447,.19),.034,('2C5899','4BD3FF','DCFCFF'))
    star(m,(0,.452,.212),.012,WHITE)


def volt(m,coat):
    # Lyre strap with violet piping. It disappears under the shoulder and
    # returns at the waist beside the cluster of wisteria.
    m.bone=coat.trunk
    t,v=np.meshgrid(np.linspace(0,1,15),V([-1,-.8,-.56,.18,.69,.83,1]),indexing='ij')
    a=.95-1.53*t+.085*v
    y=.583-.211*t-.014*v
    belt=coat.surface(a,y,.025+.003*np.cos(pi*v))
    dye=mix('49203E','9B446A',.7-.32*v*v)
    panel(m,belt,mix(dye,'F8B552',abs(v)==1),.009)
    for s,_ in SIDES:
        # A double swag of fine gilt chain dips across the wide sash.
        for j in range(2):
            u=np.linspace(0,1,13)
            a=s*(.193+.97*u)
            y=.359+.021*np.sin(a)+.027*u-(.026+.018*j)*np.sin(pi*u)
            lift=(.015+.007*j)*np.sin(pi*u)+.013-.017*u**7
            m.path(coat.surface(a,y,lift),.0027,LIGHT,5,mat=METAL,axis=(0,1,0))
    c=V([-.071,.389,.169])
    for a in (1.99,2.76,3.85,5.48):
        d=V([.067*cos(a),.055*sin(a),.034*cos(a)])
        sweep(m,[c,c+.57*d+[0,0,.007],c+d],[0,.016,0],
              ('362053','9463D4','F6C7FF'),depth=.36,ridge=.23,n=8,sub=3)
    m.path([c,c+[-.025,-.042,.003],c+[.004,-.063,.018]],.0031,GOLD,6,mat=METAL,sub=2)
    for x,y,r in ((0,0,.051),(-.025,-.043,.028),(.004,-.063,.021)):
        p=c+[x,y,.011+.53*x-.17*y]
        for i in range(5):
            a=2*pi*i/5+.42+y*12
            d=r*V([cos(a),sin(a),.44*cos(a)])
            sweep(m,[p,p+.49*d+[0,0,.006],p+.84*d+[0,0,.004],p+d],
                  r*V([0,.29,.23,0]),('8731B5','D890FB','FFE3FF'),
                  depth=.43,ridge=.27,n=7,sub=2)
        star(m,p+[0,0,.012],r*.34,LIGHT)
    gem(m,[.011,.456,.187],.028,('642495','DF81FF','FFF2FF'),width=.82)


def dune(m,coat):
    # Reinforced shoulder tapes and two square brass slides above the
    # existing tool pocket. Work in jacket coordinates to follow the bib.
    m.bone=coat.trunk
    for s,_ in SIDES:
        t,v=np.meshgrid(np.linspace(0,1,8),V([-1,-.78,-.62,0,.62,.78,1]),indexing='ij')
        a=s*(.515+.194*t+.112*v)
        y=.446+.111*t+.009*v*v
        q=coat.surface(a,y,.029+.003*(1-v*v))
        panel(m,q,mix('542427','B86839',abs(v)>.7),.009)
        p=coat.surface(s*.58,.482,.039)
        right=unit(V([1,0,-s*.56]))
        up=unit(V([s*.3,1,-.16]))
        shape=[(-1,-.69),(-.87,-.84),(.86,-.84),(1,-.69),(1,.69),
               (.88,.84),(-.87,.84),(-1,.69),(-1,-.69)]
        m.path([p+.027*(x*right+y*up) for x,y in shape],.0051,GOLD,7,mat=METAL)
        m.path([p-.023*up,p+.006*up],.0036,LIGHT,6,mat=METAL)
        cut(m,coat.surface(s*.518,.458,.038),V([(0,.008),(.008,0),(0,-.008),(-.008,0)]),
            .006,GOLD,axis=right)
        # Split leather gussets turn up to meet the straps at either hip.
        t,v=np.meshgrid(np.linspace(0,1,10),V([0,.13,.29,.55,.78,.88,1]),indexing='ij')
        y=.326+.087*v+.039*t-.023*np.sin(pi*t)
        a=s*(.28+.98*t+.097*v)
        q=coat.surface(a,y,.036+.008*np.sin(v*pi)-.016*t)
        dye=mix('521F20','A45434',.33+.52*v)
        panel(m,q,mix(dye,'E79C50',(v==.13)|(v==1)),.008)
        for j in (2,5,8):
            x=q[j,-2]
            cut(m,x+[.006*s,0,.003],V([(-1,-1),(1,-1),(1,1),(-1,1)])*.005,
                .008,GOLD,axis=right)
    # Sloping welt in front of the apron, leaving the tool tips exposed.
    a,v=np.meshgrid(np.linspace(-.505,.505,17),V([0,.12,.24,.51,.75,.85,1]),indexing='ij')
    y=.317+.026*(a/.505)**2+.018*a+v*.052
    q=coat.surface(a,y,.055-.016*a*a+.002*np.sin(pi*v))
    panel(m,q,mix('71312B','B56037',v),.011)
    m.path(q[:,-1],.004,'ECAC65',6,axis=(0,1,0))
    for i in range(0,16,2):
        m.path(q[i:i+2,1]+[0,0,.006],.0016,'FFE295',5)


def luna(m,coat):
    m.bone=coat.trunk
    for s,_ in SIDES:
        # Star trails taper from each shoulder towards the waist.
        u=np.linspace(0,1,15)
        a=s*(.972-.86*u)
        y=.526-.111*u-.018*np.sin(pi*u)
        arc=coat.surface(a,y,.025+.01*u)
        m.path(arc,.008*np.sin(pi*u)**.7+.0013,('D08036','FFDF75'),7,mat=METAL,flat=.42)
        m.path(arc+[0,-.014,0],.0031,LIGHT,6,mat=METAL)
        for f,r in ((.3,.017),(.58,.027)):
            a=s*(1-.92*f)
            p=coat.surface(a,.493-.117*f,.034)
            star(m,p,r,LIGHT,axis=unit(V([1,0,-a])))
        a=s*np.linspace(.19,1.15,14)
        y=.376-.036*np.sin(2.81*abs(a))+.021*abs(a)
        m.path(coat.surface(a,y,.014+.01*np.sin(np.linspace(0,pi,14))),.0035,GOLD,6,mat=METAL,axis=(0,1,0))
        for i in (3,7,10):
            star(m,coat.surface(a[i],y[i]-.004,.025),.017 if i==7 else .011,LIGHT,
                 axis=unit(V([1,0,-a[i]])))
    star(m,[0,.459,.199],.051,GOLD,mat=METAL,scale=.93)
    gem(m,[0,.46,.206],.024,('512D93','B17DF5','FEF4FF'),width=.89)


def details(m):
    builder={'volt':volt,'dune':dune,'frost':frost,'luna':luna}.get(m.k)
    if builder:
        previous=m.bone
        mantle(m)
        builder(m,Tailoring(m))
        m.bone=previous
