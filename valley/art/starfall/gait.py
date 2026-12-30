"""Authored support, toe-off, heel recovery and knee drive on the imported bodies."""
from functools import lru_cache
from math import atan2, cos, sin, degrees, acos, radians, tau, sqrt
import numpy as np
from scipy.interpolate import CubicHermiteSpline, PchipInterpolator
from scipy.ndimage import gaussian_filter1d
from scipy.spatial.transform import Rotation

SIDES = (('L',1), ('R',-1))
# Metres per two footsteps on level ground. Matched by GroundStride.
STRIDE = dict(eve=2.16,verna=2.34,sunny=1.72,peach=1.63,aster=1.54,shiori=2.11,mio=2.19,milu=1.53,serenna=2.04)
# Fore/aft shape in leg lengths. Hermite slopes match the stationary shoe
# precisely through the support interval, including at the cycle boundary.
@lru_cache(None)
def track(speed):
    h=.30/speed
    xs=[0,h,h+.065,.295,.392,.52,.678,1-h-.075,1-h,1.]
    assert all(a<b for a,b in zip(xs,xs[1:]))
    z=CubicHermiteSpline(xs, [0,-.30,-.43,-.52,-.34,.113,.435,.418,.30,0],
                          [-speed,-speed,-1.27,0,3,3.3,.52,-1,-speed,-speed])
    raise_foot=PchipInterpolator([0,h*.78,h+.037,.295,.385,.52,.655,1-h,1],
                                  [0,0,.038,.204,.23,.148,.066,0,0])
    toe=PchipInterpolator([0,.046,h+.027,.288,.383,.525,.655,1-h,.975,1],
                          [0,0,20,53,46,19,-2,-5,0,0])
    return z,raise_foot,toe


def angle(v):
    return degrees(atan2(-v[2],-v[1]))


def setup(scene, scale):
    profile={}
    for side,sign in SIDES:
        hip,knee,ankle,toe=[scene.points[s+'.'+side] for s in ('Thigh','Shin','Foot','Toe')]
        a,b=knee-hip,ankle-knee
        A,B=np.linalg.norm(a[1:]),np.linalg.norm(b[1:])
        points=scene.soles[side]-ankle
        # A heel and the edge of the toe cap can take turns carrying weight.
        # Sample the whole sole for the exact boot/support relationship.
        pitches=np.arange(-28.,83.)
        support=np.array([-np.min(points[:,1]*cos(radians(i))-points[:,2]*sin(radians(i)))
                          for i in pitches])
        z,lift,toe=track(STRIDE[scene.key]/scale/(A+B))
        profile[side]=(A,B,angle(a),angle(b),hip,ankle,z,lift,toe,pitches,support)
    return profile


def shoe_tracks(scene, angles, loc):
    """World samples in bind units. Track the lowest part of each rolling sole."""
    out = {}
    for side, _ in SIDES:
        point = loc.copy()
        rotation = Rotation.identity(len(angles))
        for joint in ('Root','Hips','Thigh.'+side,'Shin.'+side,'Foot.'+side):
            point += rotation.apply(scene.local[joint])
            rotation *= Rotation.from_euler('zyx', angles[:, scene.idx[joint], ::-1],degrees=True)
        pad = scene.soles[side]-scene.points[joint]
        height = point[:,1] + np.min(rotation.as_matrix()[:,1] @ pad.T,axis=1)
        out[side] = np.column_stack([height,point[:,2]])
    return out


def finish_stride(scene,angles,loc,scale):
    """Round the knee's transition through its extension limit on a closed loop.

    Filter *local* rotations before the quaternion conversion. Then re-anchor
    the pelvis against the actual sole, including the character's heel height.
    Let both shoes leave the ground only between the two support intervals.
    """
    n=len(loc)-1
    phase=np.arange(n)/n
    angles[:n] = gaussian_filter1d(angles[:n],1.17,axis=0,mode='wrap')
    shoes=shoe_tracks(scene,angles[:n],loc[:n])
    if scene.key in ('sunny','peach','aster','milu'):
        # A short shank and a long toe need a faster roll-off. Carry the
        # ankle a little further through mid-stance, rotating about the hip
        # instead of asking for extra leg length. Preserve ankle pitch.
        for side,sign in SIDES:
            rel=(phase+(.25 if sign==1 else .75))%1-.5
            reach=np.linalg.norm(scene.local['Shin.'+side])+np.linalg.norm(scene.local['Foot.'+side])
            z=shoes[side][:,1]
            slip=z-z[np.argmin(abs(rel))]+rel*STRIDE[scene.key]/scale
            factor=np.clip((.16-abs(rel))/.085,0.,1.)
            d=np.clip(slip/(.90*reach),-.097,.097)*factor**2*(3.-2.*factor)
            adjustment=np.degrees(gaussian_filter1d(d,.63,mode='wrap'))
            angles[:n,scene.idx['Thigh.'+side],0]+=adjustment
            angles[:n,scene.idx['Foot.'+side],0]-=adjustment
            if scene.key=='aster':
                # Tuck the shoe after toe-off, or the rear toe will take
                # the entire load while the leading foot is still in the air.
                recovery=(rel+1.)%1.
                angles[:n,scene.idx['Foot.'+side],0]-=10.8*np.exp(-((recovery-.443)/.123)**2)
        shoes=shoe_tracks(scene,angles[:n],loc[:n])
    low=np.minimum(shoes['L'][:,0],shoes['R'][:,0])
    # Short, soft flight at step exchange. Avoid solving a leg to full
    # extension, which would re-introduce the sudden change of knee speed.
    crest=np.maximum(0.,np.cos(phase*2.*tau))
    target=(.037/scale)*crest**1.55
    neutral=loc[:n,1]-low
    loc[:n,1]=np.maximum(neutral,gaussian_filter1d(neutral+target,.68,mode='wrap'))


def run(key, profile, pose, location, phase, small):
    # A complete stride includes two support intervals. Mid-stance at .25
    # corresponds to the left, .75 to the right; there is a short flight.
    c=tau*(phase-.25)
    swing=sin(c-.43)
    bob=cos(2*c-.11)
    reach=sum(profile['L'][:2])
    drop=reach*(.040+.046*bob)
    location[:]=[.015*cos(c-.16) if small else .011*cos(c-.21),-drop,0]
    pose['Hips'][:]=[0,4.4*swing,-1.35*cos(c-.14)]
    lean={'sunny':8.8,'peach':7.5,'aster':11.4,'eve':8.5,'verna':12.5,'shiori':9.8,'mio':8.1,'milu':9.5,'serenna':6.1}[key]
    pose['Spine'][:]=[lean*.58+1.2*sin(2*c),-4.7*swing,1.8*cos(c-.34)]
    pose['Chest'][:]=[lean*.42+.9*cos(2*c-.66),-6.5*sin(c-.69),2.2*cos(c-.53)]
    pose['Neck'][:]=[-.34*lean,1.9*sin(c-.65),-1.6*cos(c-.86)]
    pose['Head'][:]=[-.48*lean-.96*sin(2*c-.32),3.1*sin(c-.9),-.9*cos(c-.6)]
    for side, sign in SIDES:
        k='.'+side
        A,B,base1,base2,hip,ankle,Z,lift,toe,pitches,support=profile[side]
        u=(phase-.25+(0 if sign==1 else .5))%1
        alpha=tau*u
        pitch=float(toe(u))*(.72 if small else .88)
        # Heel recovery is shorter in a fitted skirt. The shoe rolls over
        # its ball at take-off and levels before the next landing.
        ground = np.interp(pitch,pitches,support)
        swing_height=(A+B)*float(lift(u))*(.81 if key in ('eve','aster','serenna','milu','mio') else .98)
        forward=(A+B)*float(Z(u))
        if u>.16 and u<.68 and key=='aster':swing_height*=.80
        dy=hip[1]-drop-swing_height-ground
        dz=forward+ankle[2]-hip[2]+hip[0]*sin(radians(pose['Hips'][1]))
        d=min(A+B-.0003,max(abs(A-B)+.0002,sqrt(dy*dy+dz*dz)))
        upper=degrees(atan2(-dz,dy)-acos(np.clip((d*d+A*A-B*B)/(2*A*d),-1,1)))
        bend=degrees(acos(np.clip((d*d-A*A-B*B)/(2*A*B),-1,1)))
        bend=min(bend,84. if not small else 77.)
        upper=max(-44.,min(24.,upper))
        if key in ('eve','serenna','mio'):upper=max(-38.,min(21.,upper))
        # Counterbalance torso roll without pulling the feet together.
        pose['Thigh'+k][:]=[upper-base1,-pose['Hips'][1]*.77,
                            -pose['Hips'][2]*.66+sign*(-3.4 if key=='verna' else -1.25)]
        pose['Shin'+k][0]=bend-(base2-base1)
        pose['Foot'+k][:]=[pitch-upper-bend+base2,sign*(1.2+1.5*sin(alpha)),0]
        # Opposing arm swings from the shoulder, with the forearm arriving
        # later. The lead wrist rises toward the collar, never past the chin.
        wave=sin(alpha-.66)
        arm_yaw=sign*(3.5-3.5*wave)
        spread={'eve':21.,'verna':13.,'sunny':31.,'peach':26.,'aster':24.,'shiori':17.,'mio':18.,'milu':22.,'serenna':14.}[key]
        rest=arm_rest(profile,side)
        pose['Shoulder'+k][:]=[-2.8*wave,sign*2.3*wave,sign*.7*cos(alpha)]
        pose['UpperArm'+k][:]=[7.-(28. if small else 35.)*wave,arm_yaw,
                               sign*(spread-rest+(2.6 if small else 2.2)*sin(alpha+.5))]
        elbow={'eve':54.,'verna':66.,'sunny':45.,'peach':52.,'aster':58.,'shiori':54.,'mio':51.,'milu':48.,'serenna':50.}[key]
        pose['Forearm'+k][:]=[-elbow-12*sin(alpha-.30),-sign*9,-sign*(12. if not small else 8.)]
        pose['Hand'+k][:]=[4.*sin(alpha-1.2),-sign*6,-sign*(3+5*wave)]
    return 1.,.35*swing


def arm_rest(profile, side):
    return profile['arms'][side]


def arm_profile(scene, profile):
    profile['arms']={}
    for side,_ in SIDES:
        a=scene.points['Forearm.'+side]-scene.points['UpperArm.'+side]
        profile['arms'][side]=abs(degrees(atan2(a[0],-a[1])))
    return profile
