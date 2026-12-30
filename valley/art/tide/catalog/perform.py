"""Twelve individual occupations and eleven automata, including the signalling pair."""
import numpy as np
from motion import ramp, region, pulse, actions

# Chest centre, shoulder line, head height, arm separation, action side, bend,
# forearm stroke and whether a fixed prop must remain aligned with the hand.
JOBS={
  1854:(.026,.774,.841,.102,-1,7,7,'belt'),
  1864:(-.016,.764,.817,.126,1,4,8,'helmet'),
  1871:(.064,.742,.814,.112,-1,5,4,'sword'),
  1892:(-.036,.726,.816,.111,-1,6,8,'reader'),
  1895:(.014,.754,.814,.116,-1,4,7,'route'),
  1900:(-.014,.757,.818,.12,1,6,7,'pack'),
  1920:(-.012,.701,.788,.183,-1,7,13,'forge'),
  1923:(-.028,.749,.827,.12,1,5,7,'open'),
  1928:(-.026,.741,.813,.1,-1,6,6,'chart'),
  1933:(-.018,.634,.748,.16,1,4,3,'plant'),
  1938:(-.006,.731,.819,.1,1,7,7,'strap'),
  1943:(-.032,.742,.814,.112,1,5,7,'wand'),
}

def person(r):
    x,y,z=r.x,r.y,r.z
    c,h,head,arm,side,bend,stroke,prop=JOBS[r.key]
    r.joint('spine','base',(c,.512,0),ramp(y,.386,.593))
    r.joint('neck','spine',(c,head,.02),ramp(y,head-.022,head+.046)*ramp(abs(x-c),arm+.065,arm+.004))
    if prop=='plant':
        # Both arms and the flowerpot move as one cradle.
        r.joint('cradle','spine',(.015,.568,.042),ramp(z,.071,.162)*ramp(y,.379,.496))
    else:
        stop={'sword':.02,'helmet':.386,'reader':.408,'open':.49,'wand':.464}.get(prop,.319)
        mask=ramp(side*(x-c),arm-.018,arm+.033)*region(y,stop,h+.038,.079)
        if prop in ('sword','wand'):
            mask=np.maximum(mask,ramp(side*(x-c),arm+.025,arm+.091)*ramp(y,.8 if prop=='sword' else 1.2,h))
        r.joint('taskArm','spine',(c+side*arm,h,0),mask)
        fore_mask=mask*ramp(y,h-.098,h-.223)
        if prop in ('reader','wand','open','sword','helmet'):
            fore_mask*=0
        else:
            r.joint('elbow','taskArm',(c+side*(arm+.034),h-.164,.033),fore_mask)
        if prop in ('sword','route','open','wand'):
            r.joint('hem','base',(c,.38,-.023),ramp(y,.435,.147)*ramp(abs(x-c),.076,.168)*(1-mask))
    for name,t,a,b,w,g,q,*_ in actions(r):
        tap=w*(.72-.28*np.cos(3*a))
        check=1 if prop in ('helmet','chart','reader','plant') else -1
        r.move('spine',1.45*b+bend*w+3.8*g-2.5*q,
               side*(1.6*b+4*w-8.6*q+2*g),side*(.6*b+1.1*w-3.25*q),dx=-side*.021*q,dy=.0034*b)
        r.move('neck',-1.35*b+(6 if check==1 else 3)*tap+6.5*g+1.9*q,
               side*(3*np.sin(a)+6*w+8*g-13*q),side*(2*b-2*w+4*g))
        if prop=='plant':
            r.move('cradle',-4*tap-2*g,1.5*w,0,dy=.006*tap+.007*g)
        else:
            r.move('taskArm',-stroke*tap-(3 if prop=='sword' else 7)*g+1.35*b,
                   side*(3*w*np.sin(a)-3.5*g),side*(2*b+2.7*w+4*g-2*q))
            if 'elbow' in r.names:
                r.move('elbow',-stroke*tap-3*g,side*2*w,side*2.8*g)
            if 'hem' in r.names:
                r.move('hem',1.3*b-1.4*w,-side*(2*q+1.6*g),side*.65*b)

def bell(r):
    # One hanging fist and one offered palm. The round drum face follows
    # the chest while the head and two task arms counter-rotate.
    x,y,z=r.x,r.y,r.z
    r.joint('housing','base',(-.022,.411,0),ramp(y,.332,.452))
    r.joint('optic','housing',(-.03,.82,-.083),ramp(y,.784,.85))
    for s,k in ((1,'L'),(-1,'R')):
        mask=ramp(s*(x+.013),.202,.259)*ramp(y,.171,.222)
        r.joint('yoke'+k,'housing',(.217*s,.691,-.042),mask)
        elbow=mask*(ramp(x,.286,.347) if s==1 else ramp(y,.534,.463))
        r.joint('piston'+k,'yoke'+k,(.32*s,.51,-.005),elbow)
    for name,t,a,b,w,g,q,load,hit,f in actions(r):
        r.move('housing',1.65*b+5*w-4.5*load+10*hit-10*f,4*b-14*load+15*hit+12*q,2.1*g-5*f)
        r.move('optic',2*b+8*w+5*g+5*load-4*hit,6*np.sin(a)+13*q-11*g+6*load-9*hit,4*g)
        r.move('yokeR',3*b-16*w+19*load-45*hit+13*f,9*hit,-6*load+4*hit)
        r.move('pistonR',-3*b-12*w-65*load-14*hit-13*f)
        r.move('yokeL',-8*w-18*g+15*hit-4*q,3*np.sin(a),7*g+13*load)
        r.move('pistonL',-10*w-18*g+12*hit,-13*w+8*q,8*g+6*load)

def automaton(r):
    x,y,z=r.x,r.y,r.z
    k=r.key
    if k==1911:
        r.joint('radar','base',(0,.445,0),ramp(y,.41,.515))
        r.joint('iris','radar',(.054,.715,.01),ramp(y,.524,.65)*ramp(abs(x),.29,.18))
        for name,t,a,b,w,g,q,*_ in actions(r):
            r.move('radar',4*b-6*w-9*g,8*np.sin(a)+10*w+6*g-11*q)
            r.move('iris',7*np.sin(2*a)+11*g,12*w-7*q,7*b)
        return
    # Upper sensor line, shoulder separation, active side and throw.
    neck,arm,s,throw={
        1873:(.787,.163,1,12),1878:(.728,.215,-1,7),1884:(.772,.198,1,11),
        1889:(.802,.119,1,15),1902:(.621,.217,-1,9),1925:(.754,.147,-1,12),
        1935:(.652,.196,1,10),1945:(.727,.214,-1,7),
    }[k]
    r.joint('turntable','base',(0,.456,0),ramp(y,.346,.512))
    r.joint('sensor','turntable',(0,neck,0),ramp(y,neck-.012,neck+.074)*ramp(abs(x),arm+.04,arm))
    h=neck-.08
    mask=ramp(s*x,arm-.008,arm+.041)*region(y,.328,h+.067,.081)
    if k in (1925,1945):
        mask=np.maximum(mask,ramp(s*x,arm+.01,arm+.117)*ramp(y,.347,.465))
    r.joint('shoulder','turntable',(s*arm,h,0),mask)
    r.joint('tool','shoulder',(s*arm*1.32,h-.168,.047),mask*ramp(y,h-.103,h-.208))
    for name,t,a,b,w,g,q,*_ in actions(r):
        r.move('turntable',1.6*b+4*w+3*g,3*b+s*(4*w-12*q),1.7*g)
        r.move('sensor',3*b+7*w+6*g,s*(5*np.sin(a)+7*w+10*g-8*q),-4*g)
        r.move('shoulder',-throw*w-throw*.65*g+2*b,3*s*w,s*(6*g+3*w))
        r.move('tool',2*b-throw*w*np.sin(a)-10*g,0,s*4*g)


