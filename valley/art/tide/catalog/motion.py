"""Performance controls for the plaza files. Axis +Z faces a visitor."""
import numpy as np
from rig import Rig, ramp, pulse, region, whale, keeper
from sources import FILES
from angles import HEAD

# Scale by Y for standing characters and by the indicated axis for long shapes.
HEIGHT={
    1852:.76,1854:1.72,1855:2.4,1857:.56,1860:1.32,1862:1.52,1864:1.78,1865:1.51,
    1869:.68,1871:1.9,1872:2.1,1873:2.37,1874:1.26,1875:3.33,1878:2.69,1880:.91,
    1883:.69,1884:2.56,1888:1.79,1889:1.83,1891:1.47,1892:1.69,1893:.73,1894:2.03,
    1895:1.84,1896:8,1897:2.45,1898:1.32,1899:1.08,1900:1.74,1902:1.75,1903:.54,
    1904:1.88,1905:1.76,1908:1.27,1910:1.56,1911:1.35,1913:1.49,1918:.86,1919:3.1,
    1920:1.68,1921:1.27,1922:1.74,1923:1.8,1924:1.04,1925:1.86,1926:1.45,1927:1.13,
    1928:1.71,1929:1.07,1930:3.6,1931:1.53,1932:1.32,1933:1.63,1934:.75,1935:1.69,
    1936:.86,1937:1.9,1938:1.7,1939:.88,1941:1.26,1942:2.14,1943:1.79,1945:1.87,
    1946:1.45,1947:1.84,
}
FIGHT={1860,1865,1897,1910,1930}
assert set(HEIGHT)=={x for x in FILES if x<2000}

def actions(r,extra=None):
    cycle=3.47+(r.key*7%11)*.174
    clips={'idle':cycle,'work':cycle*.8,'respond':1.91+.09*(r.key%5),'yield':1.8+.07*(r.key%4)}
    if r.key in FIGHT:
        clips.update(windup=1.,strike=.68,stagger=1.24)
    if extra:
        clips.update(extra)
    for name,sec in clips.items():
        t,a=r.clip(name,sec,41)
        wave=np.sin(a/2)**2
        work=wave if name=='work' else 0.
        reply=wave if name=='respond' else 0.
        give=wave if name=='yield' else 0.
        load=hit=flinch=0.
        if name=='windup':
            load=ramp(t,0,.84)
        if name=='strike':
            load=ramp(t,.33,0)
            hit=pulse(t,.35,.35)
        if name=='stagger':
            flinch=pulse(t,.22,.22)-.25*pulse(t,.52,.29)
        breath=np.sin(a)*(.6 if name=='idle' else .21)
        yield name,t,a,breath,work,reply,give,load,hit,flinch


def large_beast(r):
    x,y,z=r.x,r.y,r.z
    rich=r.key==1910
    depth=r.whd[2]
    r.joint('ribcage','base',(0,.43,.01),ramp(y,.23,.53))
    r.joint('neck','ribcage',(0,.62,.23*depth),ramp(z,.13*depth,.33*depth)*ramp(y,.24,.48))
    r.joint('crest','neck',(0,.63,.35*depth),ramp(z,.31*depth,.42*depth)*ramp(y,.23,.43))
    r.joint('tail','ribcage',(0,.48,-.22*depth),ramp(z,-.17*depth,-.38*depth)*ramp(y,.24,.47))
    r.joint('tip','tail',(0,.48,-.37*depth),ramp(z,-.32*depth,-.45*depth)*ramp(y,.25,.45))
    for s,k in ((1,'L'),(-1,'R')):
        limb=ramp(z,.015*depth,.105*depth)*ramp(x*s,-.06,.07)*ramp(y,.43,.25)
        r.joint('paw'+k,'base',(.22*s,.33,.18*depth),limb)
    for name,t,a,b,w,g,q,load,hit,f in actions(r):
        paw=pulse(t,.29,.17)+.86*pulse(t,.68,.16) if name=='windup' else .34*w*np.sin(a)**2
        r.move('ribcage',1.6*b+4*w+9*load-7*hit-11*f,4*w*np.sin(a)-11*q+3*f,3*g-4*load+5*f,
               dy=.014*b-.067*load+.032*hit,dz=.022*w-.09*load+.112*hit-.071*f)
        r.move('neck',2*b+8*w-11*g+13*load-11*hit+8*f,4*b+13*q+9*g,-3*g)
        r.move('crest',3*b+3*w-4*load-4*hit+6*f,5*w*np.sin(a))
        r.move('tail',7*b+13*g-9*load,14*np.sin(a)+12*q+18*hit)
        r.move('tip',6*b+7*load,11*np.sin(a-.96)+6*g)
        r.move('pawL',(-16 if rich else -12)*paw,0,-5*paw,dy=.095*paw,dz=-.059*paw*np.sin(2*a))
        r.move('pawR',-8*g,0,4*g,dy=.035*g,dz=.042*g)

def mantis(r):
    x,y,z=r.x,r.y,r.z
    # Six-leg stance. Hind feet stay on the floor while the two scythes draw apart.
    r.joint('thorax','base',(0,.35,.02),ramp(y,.19,.38))
    r.joint('abdomen','thorax',(0,.39,-.11),ramp(z,-.08,-.29)*ramp(y,.23,.37))
    r.joint('mask','thorax',(0,.60,.38),ramp(y,.55,.70))
    for s,k in ((1,'L'),(-1,'R')):
        arm=ramp(x*s,.026,.145)*ramp(z,.235,.35)*ramp(y,.07,.265)*ramp(y,.7,.542)
        r.joint('raptorial'+k,'thorax',(.107*s,.47,.324),arm)
        r.joint('blade'+k,'raptorial'+k,(.173*s,.52,.517),arm*ramp(z,.364,.516))
        r.joint('feeler'+k,'mask',(.044*s,.77,.433),ramp(y,.75,.84)*ramp(s*x,-.033,.041))
    for name,t,a,b,w,g,q,load,hit,f in actions(r):
        r.move('thorax',2*b+6*w-8*load+11*hit-14*f,6*w-9*q,3*g,dy=.009*b+.038*load,dz=.063*hit-.07*f)
        r.move('abdomen',4*b-8*w+13*load-9*hit,3*np.sin(a)-7*q)
        r.move('mask',4*g+6*w+13*load-9*hit,7*np.sin(a)+11*q-5*f,8*g)
        for s,k in ((1,'L'),(-1,'R')):
            raise_arm=.52*w+.35*g+load
            r.move('raptorial'+k,-21*raise_arm+23*hit+10*f,
                   s*(7*raise_arm+4*w-12*hit),s*(2*b+17*raise_arm-14*hit+7*f))
            r.move('blade'+k,-10*raise_arm+17*hit,0,s*(4*b-10*raise_arm+12*hit))
            r.move('feeler'+k,6*np.sin(a*2+s*.4)+11*f,s*(4*b+8*g),s*6*np.sin(a))

def ray(r):
    x,y,z=r.x,r.y,r.z
    r.joint('disc','base',(0,.422,0),1)
    for s,k in ((1,'L'),(-1,'R')):
        r.joint('fin'+k,'disc',(.23*s,.405,.225),ramp(s*x,.128,.4)*ramp(z,-.46,-.12))
        r.joint('tip'+k,'fin'+k,(.51*s,.586,.144),ramp(s*x,.4,.62))
    r.joint('streamer','disc',(0,.46,-.27),ramp(z,-.18,-.48))
    r.joint('ribbon','streamer',(0,.35,-.67),ramp(z,-.41,-.69))
    for name,t,a,b,w,g,q,*_ in actions(r,{'swim':2.6}):
        amp=1.15 if name=='swim' else .7
        r.move('disc',4*b-8*g,7*np.sin(a)-13*q,8*q-4*g,dy=.063*amp*np.sin(a-.7)+.06*w)
        r.move('streamer',11*np.sin(a-.85),16*np.sin(a-.4))
        r.move('ribbon',14*np.sin(a-1.34),19*np.sin(a-1.09))
        for s,k in ((1,'L'),(-1,'R')):
            r.move('fin'+k,2*np.cos(a),0,s*(16*amp*np.sin(a)-13*w+7*g))
            r.move('tip'+k,4*np.sin(a-.6),0,s*(21*amp*np.sin(a-.83)-12*w))

def bird(r):
    x,y,z=r.x,r.y,r.z
    r.joint('breast','base',(0,.19,0),ramp(y,.11,.241))
    r.joint('face','breast',(0,.55,.116),ramp(y,.495,.628))
    r.joint('plume','face',(.008,.774,.14),ramp(y,.745,.886))
    r.joint('train','breast',(-.09,.246,-.113),ramp(z,-.083,-.21)*ramp(y,.37,.23))
    for s,k in ((1,'L'),(-1,'R')):
        r.joint('wing'+k,'breast',(.171*s,.461,.03),
                ramp((x-.017)*s,.094,.242)*region(y,.284,.482,.086)*ramp(z,.176,.055))
    for name,t,a,b,w,g,q,*_ in actions(r,{'fly':.63}):
        flight=name=='fly'
        r.move('breast',(13 if flight else 0)+3*b+12*w-5*g,-9*q,4*g,dy=(.065*np.sin(a) if flight else .012*b+.037*g))
        r.move('face',5*b+13*w*np.sin(2*a)+4*g,12*np.sin(a)+16*q-13*g,12*g-5*w)
        r.move('plume',9*np.sin(a*2)*(.34+g),8*b)
        r.move('train',7*np.sin(a)+14*w+12*g,12*np.sin(a-.3)-12*q)
        for s,k in ((1,'L'),(-1,'R')):
            r.move('wing'+k,3*w+4*g,0,s*(3*b+8*w+12*g+(13+12*np.sin(a) if flight else 0)))

def field_animal(r):
    x,y,z=r.x,r.y,r.z
    k=r.key
    dragon=k in (1855,1899)
    deer=k in (1872,1888)
    lizard=k==1883
    depth=r.whd[2]
    neck_y={1855:.65,1872:.53,1883:.47,1888:.61,1893:.45,1899:.55,1924:.57,1939:.49}[k]
    pivot_z=depth*(.27 if deer or lizard else .2)
    r.joint('body','base',(0,.34,0),ramp(y,.16,.41))
    head=ramp(y,neck_y-.068,neck_y+.13)*ramp(z,-.19*depth,.06*depth)
    r.joint('head','body',(0,neck_y,pivot_z),head)
    tail=ramp(z,-.18*depth,-.36*depth)*ramp(y,.037,.17)
    r.joint('tail','body',(0,.31,-.23*depth),tail)
    if dragon:
        for s,side in ((1,'L'),(-1,'R')):
            r.joint('wing'+side,'body',(.167*s,.574,-.061),
                    ramp(s*x,.14,.31)*ramp(y,.29,.59)*ramp(z,.07,-.096))
    elif k in (1893,1939):
        for s,side in ((1,'L'),(-1,'R')):
            r.joint('ear'+side,'head',(.134*s,.735,.057),head*ramp(s*x,.095,.24)*ramp(y,.705,.82))
    for name,t,a,b,w,g,q,*_ in actions(r):
        r.move('body',1.53*b+4*w-3*g,-8*q,2.3*g,dy=.008*b+.012*g)
        r.move('head',2*b+(21 if deer else 13)*w-9*g+4*g*np.sin(2*a),5*np.sin(a)+12*q+7*g,
               (8 if not deer else 4)*g-4*w)
        r.move('tail',4*np.sin(a-.58)+7*g,9*np.sin(a)+7*w-5*q)
        for s,side in ((1,'L'),(-1,'R')):
            if dragon:
                r.move('wing'+side,3*w,s*5*b,s*(3*np.sin(a)-8*w+12*g))
            elif k in (1893,1939):
                r.move('ear'+side,5*g+4*np.sin(a*2+s),0,s*(6*w+4*np.sin(a)))



