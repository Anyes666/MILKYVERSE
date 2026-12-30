"""Two-link leg IK in bind space. Positive Z is forward; a cycle is two steps.

No animation contains world travel. During contact the target ankle retreats
by exactly the distance advanced by the game's stride clock. The swing uses
matched endpoint velocities and a separate shoe pitch and heel recovery.
"""
from dataclasses import dataclass
from math import cos, sin, pi, tau, sqrt

import numpy as np
from scipy.spatial.transform import Rotation


@dataclass(frozen=True)
class Motion:
    Walk: float
    Run: float
    Sprint: float
    lean: float
    shift: float
    tuck: float
    bounce: float


TRAVEL = {
    'tide_hammer': Motion(1.02,1.84,2.45,12.7,.023,1.04,.88),
    'tide_swift': Motion(.98,1.74,2.43,13.8,.016,1.11,1.08),
    'tide_petal': Motion(1.18,2.13,2.83,11.6,.014,1.01,.91),
    'tide_reel': Motion(1.08,1.96,2.64,12.2,.019,1.03,.93),
}
SIDES = [('L',1),('R',-1)]
GAITS = ('Walk','Run','Sprint')
CONTACT = dict(Walk=.256,Run=.119,Sprint=.088)
DURATION = dict(Walk=.86, Run=.56, Sprint=.46, Start=.18, Stop=.30, TurnL=.26, TurnR=.26)


def smooth(u):
    u=min(1.,max(0.,u))
    return (3.-2.*u)*u*u


def window(u,start,peak,hold,end):
    return smooth((u-start)/(peak-start))*(1.-smooth((u-hold)/(end-hold)))


def rotation(angles):
    return Rotation.from_euler('zyx',angles[::-1],degrees=True)


def euler(r):
    return r.as_euler('zyx',degrees=True)[::-1]


def unit(v):
    return v/np.linalg.norm(v)


def arc(a,b):
    a,b=unit(a),unit(b)
    return Rotation.from_quat(np.r_[np.cross(a,b),1.+np.dot(a,b)])


def solve_leg(leg,q,hip_rot,hip,target,pitch):
    """Lift the knee in the sagittal plane. Rest offset between thigh and
    shank is included in the solution, even for the splayed work boots.
    """
    a,b,upper,lower,_,_,_,suffix,sign = leg
    v=target-hip
    distance=min(np.linalg.norm(v),a+b-1.e-5)
    ray=unit(v)
    knee_direction=np.array([.115*sign,0.,1.])
    pole=unit(knee_direction-ray*np.dot(ray,knee_direction))
    along=(a*a-b*b+distance*distance)/(2*distance)
    knee=ray*along+pole*sqrt(max(0.,a*a-along*along))
    thigh=arc(upper,knee)
    shin=arc(lower,ray*distance-knee)
    q['Thigh'+suffix][:]=euler(hip_rot.inv()*thigh)
    q['Shin'+suffix][:]=euler(thigh.inv()*shin)
    q['Foot'+suffix][:]=euler(shin.inv()*rotation([pitch,0.,0.]))


def foot_curve(phase,length,gait,leg,style):
    a,b,_,_,_,_,pad,suffix,_ = leg
    h=CONTACT[gait]
    u=(phase-(.25 if suffix=='.L' else .75)+.5)%1.-.5
    if abs(u)<=h:
        return -u*length,0.,0.
    # Hermite interpolation on the flight interval joins two straight
    # stance curves with equal slopes. Bias lift toward the trailing leg.
    f=((u+1. if u<0 else u)-h)/(1.-2.*h)
    z=length*(smooth(f)-h-f*(1.-2.*h))
    arc=sin(pi*f)**2
    # Recover toward the hip before reaching for the next foot plant. A
    # long straight leg at the apex made a run read as an extended march.
    z+=length*arc*(-.018*cos(pi*f)-.024)
    z+=length*(.0,.020,.032)[GAITS.index(gait)]*sin(tau*f)*arc
    i=GAITS.index(gait)
    height=(a+b)*style.tuck*(.083,.191,.287)[i]*sin(pi*f**.68)**2
    pitch=(16.,42.,58.)[i]*window(f,0,.19,.31,.65)
    pitch-=(6.,5.,3.)[i]*window(f,.52,.76,.79,1.)
    return z,height,pitch


class Steps:
    def __init__(self,scene,scale,style=None):
        self.style=style or TRAVEL[scene.key]
        self.legs=[]
        self.scale=scale
        for side,sign in SIDES:
            suffix='.'+side
            hip,knee,ankle=[scene.points[k+suffix] for k in ('Thigh','Shin','Foot')]
            upper,lower=knee-hip,ankle-knee
            pad=scene.soles[side]-ankle
            self.legs.append((np.linalg.norm(upper),np.linalg.norm(lower),upper,lower,
                              hip-scene.points['Hips'],ankle,pad,suffix,sign))
        self.hips=scene.points['Hips']
        self.reach=min(a+b for a,b,*_ in self.legs)

    def plant(self,q,loc,targets):
        """Lower both hip sockets together when the farther boot reaches
        extension. Keeping a little knee flex avoids flipping through zero.
        """
        hip_rot=rotation(q['Hips'])
        goals=[]
        for leg,(advance,height,pitch,shift) in zip(self.legs,targets):
            a,b,_,_,socket,ankle,pad,_,_=leg
            hip=self.hips+hip_rot.apply(socket)
            down=-np.min(pad[:,1]*cos(pitch*pi/180.)-pad[:,2]*sin(pitch*pi/180.))
            target=np.array([ankle[0]+shift,down+height,ankle[2]+advance])
            dx,_,dz=target-hip-loc
            limit=target[1]+sqrt(max(.001,(a+b)**2-dx*dx-dz*dz))-hip[1]-.002
            excess=loc[1]-limit
            # Smooth lower envelope in a 7 mm band around extension.
            k=.007
            loc[1]-=max(excess,0.)+max(0.,k-abs(excess))**2/(4.*k)
            goals.append((leg,hip,target,pitch))
        for leg,hip,target,pitch in goals:
            solve_leg(leg,q,hip_rot,hip+loc,target,pitch)

    def swing(self,q,loc,gait,phase):
        s=self.style
        i=GAITS.index(gait)
        stride=getattr(s,gait)/self.scale
        c=tau*(phase-.25)
        sway=cos(c-.13)
        twist=sin(c-.36)
        lean=s.lean*(.21,1.,1.58)[i]
        loc[0]=s.shift*sway*(1.,.69,.47)[i]
        # During a walk both soles are down at exchange. Running has a short
        # ballistic interval, dropping the pelvis as the supporting knee folds.
        drop=(.05-.024*cos(2*c),.048+.037*cos(2*c),.052+.046*cos(2*c))[i]
        loc[1]=-drop*self.reach
        q['Hips'][:]=[0.,(3.4,4.6,6.2)[i]*twist,-1.9*sway]
        q['Spine'][:]=[.59*lean+.83*sin(2*c),-3.8*twist,1.8*cos(c-.34)]
        q['Chest'][:]=[.41*lean+.79*cos(2*c-.61),-(4.,6.,8.)[i]*sin(c-.52),1.7*cos(c-.47)]
        q['Neck'][:]=[-.33*lean,1.4*sin(c-.65),-1.1*cos(c-.64)]
        q['Head'][:]=[-.51*lean-.74*sin(2*c-.26),2.5*sin(c-.78),-.7*cos(c-.73)]
        flight=(0.,.033,.057)[i]*s.bounce/self.scale
        air=flight*max(0.,-cos(2*c))**1.65
        targets=[]
        for leg in self.legs:
            z,height,pitch=foot_curve(phase,stride,gait,leg,s)
            # Narrow the wide stance of the work boots during locomotion.
            ankle=leg[5]
            shift=-leg[-1]*max(0.,abs(ankle[0])-(.072,.063,.058)[i])
            targets.append((z,height+air,pitch,shift))
        self.plant(q,loc,targets)
        return (.33,.73,1.)[i],.35*twist

    def steady(self,q,loc):
        self.plant(q,loc,[(0.,0.,0.,0.)]*2)

    def transition(self,q,loc,clip,u):
        start=clip=='Start'
        stop=clip=='Stop'
        sign=1 if clip=='TurnL' else -1
        push=window(u,0,.25,.39,1)
        follow=window(u,.18,.47,.57,1)
        turn=0. if start or stop else sign*push
        lean=8.*push if start else (-8.*push+4.*follow if stop else 3.4*push)
        q['Hips'][:]=[0.,5.*turn,2.2*turn]
        q['Spine'][:]=[lean*.58,8.*turn,-5.*turn]
        q['Chest'][:]=[lean*.42,9.*turn,-4.*turn]
        q['Head'][:]=[-.64*lean,sign*11.*window(u,0,.16,.29,.74) if turn else 0.,0.]
        loc[0]=.023*turn
        loc[1]-=self.reach*(.053*push+.023*follow)
        targets=[]
        for side,s in SIDES:
            if stop:
                step=.068*push if s==1 else -.041*push
                rise=.026*follow if s==-1 else 0.
            elif start:
                step=-s*.084*smooth(u)
                rise=.052*smooth(u) if s==-1 else 0.
            else:
                step=-s*.052*turn
                rise=.032*follow if s==sign else 0.
            targets.append((step,rise,7.*follow if rise else 0.,0.))
        self.plant(q,loc,targets)
        return .74*push,turn
