"""Art direction for the three companions. Units are metres, glTF is Y up and +Z faces forward."""
import math
from math import sin, cos, pi, radians


def curve(frame, *points):
    if frame <= points[0][0]:
        return points[0][1]
    for (a, start), (b, end) in zip(points, points[1:]):
        if frame <= b:
            t = (frame-a)/(b-a)
            return start+(end-start)*t*t*(3-2*t)
    return points[-1][1]


class Pose:
    def __init__(self):
        self.rot = {}
        self.lift = 0.
        self.height = 1.
        self.depth = 0.
        self.morph = {}

    def turn(self, bone, pitch=0, yaw=0, roll=0):
        self.rot[bone] = (pitch, yaw, roll)


def leg(p, side, hip, knee, ankle):
    p.turn('Thigh.'+side, hip)
    p.turn('Shin.'+side, knee)
    p.turn('Foot.'+side, ankle)


def arm(p, side, shoulder, elbow, wrist=(0,0,0)):
    p.turn('UpperArm.'+side, *shoulder)
    p.turn('Forearm.'+side, *elbow)
    p.turn('Hand.'+side, *wrist)


def movement(p, species, slot, t):
    wave=sin(2*pi*t)
    if slot=='Glide':
        p.turn('Chest' if species!='egg' else 'Body', 9+2*wave)
        p.turn('Head', -6+2*wave)
        p.height=1+.016*wave
        if species!='egg':
            for s,sg in [('L',1),('R',-1)]:
                arm(p,s,(-25,0,sg*(55+4*wave)),(-8,0,sg*7))
                leg(p,s,18+sg*5*wave,18,-18)
    elif slot=='Climb':
        if species=='egg':
            p.turn('Body',-16+6*wave,0,11*wave);p.turn('Head',6,6*wave)
            p.height=.94+.07*cos(4*pi*t);p.lift=.023*(1-cos(4*pi*t))
        else:
            p.turn('Spine',11,3*wave,5*wave)
            for s,sg in [('L',1),('R',-1)]:
                w=sg*wave
                arm(p,s,(-73-31*w,sg*4,sg*18),(-16-10*w,0,-sg*9))
                leg(p,s,-22+23*w,32-15*w,-12)
    elif slot=='Jump':
        amount=curve(t,(0,0),(.19,.9),(.43,1),(.78,.44),(1,0))
        p.height=1-.075*amount
        p.turn('Head',-8*amount)
        if species!='egg':
            for s,sg in [('L',1),('R',-1)]:
                arm(p,s,(-24*amount,0,sg*21*amount),(-15*amount,0,0))
                leg(p,s,-32*amount,46*amount,-16*amount)
        else:p.turn('Belly',-9*amount)
    elif slot=='Evade':
        a=curve(t,(0,0),(.17,.65),(.43,1),(.75,.7),(1,0))
        p.height=1-.14*a
        if species=='egg':
            p.turn('Root',0,0,-360*curve(t,(0,0),(.88,1),(1,1)))
        else:
            p.turn('Hips',9*a,0,19*a);p.turn('Chest',-4*a,-11*a,-6*a)
            for s,sg in [('L',1),('R',-1)]:
                arm(p,s,(-18*a,-sg*9*a,sg*18*a),(-11*a,0,0))
                leg(p,s,-21*a+sg*11*a,29*a,-12*a)
    elif slot=='Hurt':
        a=curve(t,(0,0),(.24,1),(.6,.48),(1,0))
        p.height=1-.075*a;p.turn('Head',-17*a,3*a,-6*a)
        p.turn('Belly' if species=='egg' else 'Chest',-9*a,0,8*a)
        p.morph.update({'Blink.L':.70*a,'Blink.R':.70*a,'MouthO':.41*a})
    else:
        return False
    return True


def frog_pose(slot, f, n, hit):
    p=Pose();t=f/n;w=sin(2*pi*t)
    if movement(p,'frog',slot,t):
        pass
    elif slot=='Groove':
        p.height=.97+.03*cos(4*pi*t);p.turn('Hips',2,9*w,6*w);p.turn('Head',-3,-7*w,-4*w)
        for s,sg in [('L',1),('R',-1)]:
            beat=(1-cos(2*pi*t+(0 if sg==1 else pi)))*.5
            arm(p,s,(-12-16*beat,sg*7*w,sg*19*beat),(7*beat,-sg*13*beat,0))
            leg(p,s,-11*beat,17*beat,-6*beat)
    elif slot=='cast':
        puff=curve(t,(0,.65),(.22,1),(.38,-.55),(1,0))
        p.turn('Head',-12*puff);p.turn('Chest',-6*puff)
        p.morph['MouthO']=.8*abs(puff);p.height=1-.045*puff;p.depth=.06*(1-t)
        for side,sg in [('L',1),('R',-1)]:
            arm(p,side,(-24*puff,sg*12*puff,-sg*10*puff),(16*puff,sg*8*puff,0))
    elif slot=='burst':
        # Two belly beats. Elbows open on the breath, palms meet the belly at each contact.
        breath=curve(f,(0,0),(7,1),(13,-.55),(18,.72),(24,-.82),(30,.13),(n,0))
        open_arm=curve(f,(0,0),(7,1),(13,-.13),(18,.82),(24,-.11),(30,.19),(n,0))
        p.height=1-.09*max(0,breath)+.035*max(0,-breath)
        p.turn('Chest',-9*breath);p.turn('Head',-8*breath)
        for s,sg in [('L',1),('R',-1)]:
            arm(p,s,(-16*open_arm,sg*10*open_arm,sg*31*open_arm),
                (8*open_arm,sg*6*open_arm,sg*4*open_arm),(-12*open_arm,0,sg*4*open_arm))
            leg(p,s,-18*max(0,breath),24*max(0,breath),-9*max(0,breath))
    else:
        driven='R' if slot=='follow' else 'L'
        snap=curve(f,(0,0),(hit*.48,-.35),(hit,1),(hit+2,.86),(n,0))
        for s,sg in [('L',1),('R',-1)]:
            amt=snap if s==driven or slot=='finish' else -.22*snap
            arm(p,s,(-12*amt,-sg*28*amt,-sg*26*amt),(18*amt,sg*19*amt,-sg*18*amt),(-16*amt,0,sg*6*amt))
            for name in ('Index','Middle','Little','Thumb'):p.turn(name+'.'+s,-9*amt)
        side=0 if slot=='finish' else (1 if driven=='L' else -1)
        p.turn('Spine',7*snap,-8*side*snap,0);p.turn('Head',-7*snap,8*side*snap)
        p.morph['MouthO']=.3*abs(snap)
        p.height=1-.045*abs(snap)
    for s in ('L','R'):
        for helper,main in [('ShoulderFlex','UpperArm'),('ElbowFlex','Forearm')]:
            q=p.rot.get(main+'.'+s)
            if q:p.turn(helper+'.'+s,*(v*.5 for v in q))
    return p


def mouse_pose(slot,f,n,hit):
    p=Pose();t=f/n;w=sin(2*pi*t);ears=0;tail=0;listen=0
    if movement(p,'mouse',slot,t):
        ears=(12+4*w) if slot=='Glide' else (8*w if slot=='Climb' else 15*sin(pi*t))
        tail=14*w if slot in ('Glide','Climb') else 18*sin(2*pi*t)
    elif slot=='Groove':
        p.turn('Hips',0,12*w,9*w);p.turn('Chest',3,-5*w,-4*w)
        p.turn('Head',-3,7*w,5*w);p.height=.98+.02*cos(4*pi*t)
        ears=12*cos(4*pi*t);tail=18*w
        for s,sg in [('L',1),('R',-1)]:
            lift=(1+sg*w)*.5;arm(p,s,(-24*lift,0,sg*(9+45*lift)),(-18*lift,0,sg*3))
            leg(p,s,-20*lift,25*lift,-7*lift)
    elif slot=='cast':
        listen=curve(f,(0,0),(4,1),(7,.32),(11,0),(n,0))
        dash=curve(f,(0,0),(5,.20),(8,1),(16,.95),(20,-.19),(n,0))
        p.turn('Hips',16*dash);p.turn('Spine',11*dash);p.turn('Head',-15*dash,-7*listen)
        p.height=1-.14*dash;ears=39*dash-18*listen;tail=15*dash
        for s,sg in [('L',1),('R',-1)]:
            stride=sin((f-7)*.70)*dash
            arm(p,s,(31*dash-sg*16*stride,0,sg*9*dash),(-14*dash,0,0))
            leg(p,s,-16*dash+sg*23*stride,26*dash,-9*dash)
    elif slot=='burst':
        spin=curve(t,(0,0),(.22,.24),(.70,.85),(1,1))
        p.turn('Root',0,360*spin);p.turn('Chest',14*sin(pi*t),-20*w)
        p.turn('Head',-14*sin(pi*t),14*w);p.lift=.18*sin(pi*t);p.height=1-.12*sin(pi*t)
        ears=32*sin(pi*t);tail=42*w
        for side,sg in [('L',1),('R',-1)]:
            arm(p,side,(-24*sg*w,0,sg*34*sin(pi*t)),(-12*sg*w,0,0));leg(p,side,30*sg*w,23*sin(pi*t),-9*sg*w)
    elif slot=='finish':
        spin=curve(f,(0,0),(3,-.09),(hit,.57),(n-3,.98),(n,1))
        p.turn('Root',0,360*spin);p.turn('Chest',7*sin(pi*t),-18*sin(2*pi*t))
        p.height=1-.12*sin(pi*t);ears=19*sin(pi*t);tail=31*sin(2*pi*t-.35)*sin(pi*t)
        for s,sg in [('L',1),('R',-1)]:arm(p,s,(-12*sin(pi*t),0,sg*34*sin(pi*t)),(0,0,0))
    else:
        sign=1 if slot=='light' else -1
        a=curve(f,(0,0),(hit*.45,-.27),(hit,1),(hit+1,.85),(n,0))
        p.turn('Chest',7*a,-17*sign*a);p.turn('Head',-4*a,7*sign*a)
        for s,sg in [('L',1),('R',-1)]:
            k=a if sg==sign else -.27*a
            arm(p,s,(-66*k,-sg*9*k,sg*13*abs(k)),(-16*k,0,-sg*7*k),(-9*k,0,0))
        ears=10*a;tail=-12*sign*a
    for s,sg in [('L',1),('R',-1)]:
        p.turn('EarBase.'+s,ears,sg*listen*15,sg*(-.26*ears+listen*10))
        p.turn('EarTip.'+s,ears*.39,0,-sg*ears*.13)
    for j in range(1,7):
        lag=sin(2*pi*t-.28*j)*sin(pi*t) if slot not in ('Climb','Glide','Groove') else sin(2*pi*t-.28*j)
        p.turn('Tail.%02d'%j,-3*lag,tail*(.43+.045*j)+5*lag)
    return p


def egg_pose(slot,f,n,hit):
    p=Pose();t=f/n;w=sin(2*pi*t)
    if slot=='burst':
        turn=curve(t,(0,0),(.14,.06),(.87,.95),(1,1))
        p.turn('Root',720*turn,0,0);p.lift=.12*sin(pi*t);p.height=1-.07*sin(pi*t)
        p.turn('Head',10*sin(pi*t));p.morph['Blink.L']=p.morph['Blink.R']=.6*sin(pi*t)
    elif movement(p,'egg',slot,t):return p
    if slot=='Groove':
        p.turn('Body',4*sin(4*pi*t),9*w,16*w);p.turn('Head',-3*sin(4*pi*t),-6*w,-6*w)
        p.height=.94+.06*cos(4*pi*t);p.lift=.046*(1-cos(4*pi*t));p.morph['SmileOpen']=.19*(1-cos(2*pi*t))
    elif slot=='cast':
        p.height=curve(f,(0,1),(5,.75),(8,.81),(11,1.17),(15,1.05),(18,1.16),(hit,.73),(23,1.10),(27,.97),(n,1))
        p.lift=curve(f,(0,0),(7,0),(11,.44),(13,.66),(15,.65),(18,.22),(hit,0),(n,0))
        p.turn('Body',curve(f,(0,0),(5,-12),(12,9),(17,13),(hit,3),(24,-7),(n,0)))
        p.morph['MouthO']=curve(f,(0,0),(7,.52),(15,.86),(hit,.23),(n,0))
    elif slot=='finish':
        spin=curve(f,(0,0),(4,-.065),(hit,.64),(n-3,.98),(n,1))
        p.turn('Root',360*spin);p.height=1-.13*sin(pi*t);p.depth=.055*sin(pi*t)
    else:
        sg=1 if slot=='light' else -1
        a=curve(f,(0,0),(hit*.5,-.4),(hit,1),(hit+2,.75),(n,0))
        p.turn('Body',20*a,4*sg*a,-16*sg*a);p.turn('Head',5*a,0,-4*sg*a)
        p.height=1-.095*abs(a);p.depth=.105*a
    return p


POSES={'frog':frog_pose,'mouse':mouse_pose,'egg':egg_pose}
EXTRA={'Jump':22,'Glide':48,'Climb':32,'Evade':10,'Hurt':7,'Groove':52}
