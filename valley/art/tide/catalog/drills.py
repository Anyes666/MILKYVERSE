"""Second set of practice opponents. Matching telegraph/strike/recovery contracts."""
import numpy as np
from rig import pulse,ramp

DRILLS={1924,1929,1911,1878,1889}

def branch(r,name,parent,pivot,mask):
    # Split one parent influence, leaving the pose of the old gestures intact.
    old=r.names.index(parent)
    r.joint(name,parent,pivot,0.)
    r.weights[-1]=r.weights[old]*mask
    r.weights[old]*=1.-mask

def stages(r):
    for phase,sec in [('windup',1.),('strike',.68),('stagger',1.24)]:
        t,_=r.clip(phase,sec,41)
        zero=np.zeros_like(t)
        hold=ramp(t,0,.82) if phase=='windup' else ramp(t,.325,0) if phase=='strike' else zero
        hit=pulse(t,.35,.35) if phase=='strike' else zero
        recoil=pulse(t,.618,.328) if phase=='strike' else zero
        stun=pulse(t,.21,.21)-.28*pulse(t,.55,.31) if phase=='stagger' else zero
        yield phase,t,hold,hit,recoil,stun

def panther(r):
    # Settle the forequarters, freeze the tail, then pounce to the right.
    x,y,z=r.x,r.y,r.z
    for s,k in ((1,'L'),(-1,'R')):
        mask=ramp(z,.18,.405)*ramp(s*x,-.044,.065)*ramp(y,.409,.207)
        branch(r,'pad'+k,'base',(.13*s,.31,.5),mask)
    for phase,t,hold,hit,follow,stun in stages(r):
        twitch=np.sin(t*3*np.pi)*pulse(t,.292,.288) if phase=='windup' else 0.
        r.move('body',8*hold-6*hit+3*follow-9*stun,-7*hold+12*hit+4*follow,4*hold-7*hit+7*stun,
               dx=-.035*hold+.085*hit,dy=-.074*hold+.026*hit-.012*follow,dz=-.049*hold+.095*hit-.078*stun)
        r.move('head',-4*hold+9*hit-7*stun,11*hold-4*hit,-3*hold+5*hit)
        r.move('tail',-7*hold+11*hit,13*twitch-9*hold+14*hit-8*follow,5*stun)
        r.move('padL',-18*hit+4*follow,10*hit,7*hit,dx=.053*hit,dy=.079*hit,dz=.073*hit)
        r.move('padR',-6*hit-9*follow,0,4*hit,dx=.031*hit,dy=.041*hit+.035*follow,dz=.02*hit+.04*follow)

def phantom(r):
    # Skim down to the water, scoop with both fins, release in a fan.
    for phase,t,hold,hit,follow,stun in stages(r):
        r.move('disc',5*hold-11*hit+4*follow+12*stun,5*hold-5*hit,3*hold-5*hit+15*stun,
               dy=-.089*hold+.13*hit+.029*follow-.07*stun,dz=-.035*hold+.076*hit)
        r.move('streamer',-10*hold+16*follow,8*hold-14*hit+12*stun)
        r.move('ribbon',-17*hold+18*follow,-13*hold+12*hit-17*stun)
        for s,k in ((1,'L'),(-1,'R')):
            r.move('fin'+k,4*hold-9*hit,s*(7*hold-5*hit),s*(-23*hold+18*hit+3*follow-17*stun))
            r.move('tip'+k,-5*hold,0,s*(-14*hold+12*hit+10*follow-12*stun))

def sweep(r):
    # The near-side leg lifts first. The scanner turns toward the open sector.
    x,y,z=r.x,r.y,r.z
    claw=ramp(z,.234,.507)*ramp(x,.082,-.044)*ramp(y,.474,.297)
    branch(r,'rail','base',(-.175,.299,.322),claw)
    branch(r,'toe','rail',(-.167,.249,.554),ramp(y,.268,.117))
    for phase,t,hold,hit,follow,stun in stages(r):
        r.move('radar',6*hold-4*hit-8*stun,-11*hold+12*hit+5*follow,3*hold-8*stun)
        r.move('iris',3*hold+7*hit,8*hold-12*hit,15*hold-8*hit)
        r.move('rail',-23*hold-14*hit+2*follow-5*stun,-21*hold+25*hit+9*follow,5*hold-7*hit,
               dy=.04*hold+.046*hit+.021*follow)
        r.move('toe',4*hold-13*hit,17*hold-4*hit,4*hold-13*hit)

def armor(r):
    # Short load on the shield side, then the torso and weapon-side arm sweep past.
    x,y,z=r.x,r.y,r.z
    branch(r,'guard','turntable',(.19,.712,0),ramp(x,.148,.245)*ramp(y,.304,.48))
    for phase,t,hold,hit,follow,stun in stages(r):
        r.move('turntable',8*hold+3*hit-9*stun,-13*hold+16*hit+6*follow,6*hold-6*hit+6*stun,
               dy=-.04*hold+.009*hit,dz=.04*hit-.045*stun)
        r.move('sensor',-5*hold+4*hit,8*hold-12*hit,5*stun)
        r.move('guard',-23*hold+11*hit,7*hold-5*hit,5*hold)
        r.move('shoulder',-12*hold-26*hit-8*follow+5*stun,-8*hold+15*hit,-10*hold+6*hit)
        r.move('tool',-14*hold-21*hit,6*hold+13*hit,-5*hold+7*hit)

def porcelain(r):
    # Mirror a sidestep by loading one foot, pivoting and sending the other palm ahead.
    x,y,z=r.x,r.y,r.z
    branch(r,'balance','turntable',(-.124,.693,0),ramp(-x,.092,.171)*ramp(y,.344,.481))
    for phase,t,hold,hit,follow,stun in stages(r):
        r.move('turntable',3*hold+8*hit-8*stun,10*hold-13*hit,-6*hold+6*hit+9*stun,
               dx=.042*hold-.044*hit-.016*follow,dy=-.034*hold+.006*hit,dz=.034*hit-.036*stun)
        r.move('sensor',-3*hold+2*hit,-14*hold+7*hit,-6*stun)
        r.move('balance',-24*hold+19*hit,0,-5*hold-6*hit)
        r.move('shoulder',11*hold-39*hit-7*follow,4*hold-9*hit,6*hold+5*hit)
        r.move('tool',-38*hold-12*hit+4*stun,7*hold-12*hit,5*hold-6*hit)

def add_drill(r):
    {1924:panther,1929:phantom,1911:sweep,1878:armor,1889:porcelain}[r.key](r)
