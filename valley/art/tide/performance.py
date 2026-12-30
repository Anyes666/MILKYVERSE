"""Character acting for the four Tide travellers. Rotation values are local
degrees relative to each performer's neutral bind, not an assumed T pose.
"""
from math import sin, cos, tau
import json
import numpy as np
from scipy.spatial.transform import Rotation

from sources import HERE
from locomotion import Steps, CONTACT, DURATION, GAITS, TRAVEL, SIDES, window
from motion import BEATS, CAST, LOOPS, accents

MOVES=json.loads((HERE/'party-moves.json').read_text(encoding='utf8'))
HAMMER='tide_hammer'
SWIFT='tide_swift'
PETAL='tide_petal'
REEL='tide_reel'


def arm(q,side,upper,fore=(0.,0.,0.),hand=(0.,0.,0.),amount=1.):
    for joint,angles in (('UpperArm',upper),('Forearm',fore),('Hand',hand)):
        v=q[joint+'.'+side]
        v[:]=v+(np.asarray(angles)-v)*amount


def idle(key,q,loc,u):
    # Different breathing and gaze beats. The supported load stays seated.
    c=tau*u
    breathe=sin(2*c-.76)
    sway=sin(c-.35)
    glance=window(u,.11,.27,.36,.52)-.65*window(u,.61,.76,.82,.97)
    loc[1]=-.004+.0015*breathe
    loc[0]=.008*sway
    q['Hips'][:]=[0.,1.25*sway,.65*sway]
    q['Spine'][:]=[.55*breathe,-.6*sway,-.45*sway]
    q['Chest'][:]=[-1.1*breathe,-1.4*sway-.83*glance,.52*sway]
    q['Neck'][:]=[.46*breathe,1.5*glance,0.]
    q['Head'][:]=[.55*breathe+.8*sway,5.6*glance,.55*breathe]
    if key==HAMMER:
        q['Head'][2]+=1.8*glance
        q['Chest'][2]+=1.5
        arm(q,'L',[-2.5*sway,1.,-9.+1.3*breathe],[-5.+1.5*sway,0.,-2.])
        arm(q,'R',[1.2*sway,0.,-2.],[-.5*sway,0.,0.],[1.6*breathe,0.,2.])
    elif key==SWIFT:
        q['Head'][0]+=4.*glance
        q['Head'][1]-=10*glance
        arm(q,'R',[21.+2.*sway,4.,-2.],[-4.*glance,-2.,1.],[3.*breathe,0.,-3.*glance])
        arm(q,'L',[2.*sway,-1.,2.+1.5*breathe],[-3.*breathe,0.,0.])
    elif key==PETAL:
        q['Head'][2]-=2.1*glance
        for side,s in SIDES:
            arm(q,side,[-5.-s*2.*sway,0.,s*(6.+1.4*breathe)],
                [-6.-2.*breathe-(11.*glance if s<0 else 0.),0.,-s*3.],[-3.*sway,0.,0.])
    else:
        q['Head'][1]+=4.*glance
        q['Head'][0]+=2.7*glance
        arm(q,'L',[6.+2.*sway,-3.,1.],[-6.*glance,0.,0.],[2.7*breathe,0.,2.*sway])
        arm(q,'R',[1.3*breathe,1.,2.],[-1.4*sway,0.,0.],[-1.*breathe,0.,0.])


def travel(key,q,clip,u,drive,turn):
    """Let an arm carrying a prop counter-rotate the shoulder before adding
    a swing. The free arm supplies most of the momentum."""
    c=tau*(u-.25)
    cycle=clip in GAITS
    stop=clip=='Stop'
    sprint=clip=='Sprint'
    swing=sin(c-.54) if cycle else (window(u,0,.28,.43,1) if stop else -.86*drive)
    flap=sin(2*c-.37) if cycle else sin(tau*u)*drive
    check=window(u,.18,.44,.57,1) if stop else 0.
    force=1. if cycle else min(1.,drive*1.4)
    running=clip in ('Run','Sprint')
    # Forward hand arrives just behind the opposite knee. Allow the elbow to
    # close on the upswing and to open as the hand passes the hip.
    pump=sin(c-.28) if cycle else swing
    close=sin(c-.46) if cycle else swing
    for side,s in SIDES:
        q['Shoulder.'+side][:]=[-s*drive*1.8*swing,s*drive*2.2*swing,s*.62*flap]
    if key==HAMMER:
        # Keep the mallet over the right shoulder, unseat it outside the
        # ponytail for acceleration and let the head dip after braking.
        off=1. if sprint else .36*drive
        arm(q,'R',[2.6*flap+10*off,5.*off,-4.-12.*off],
            [2.*flap-4.*off,0.,3.*off],[-3.*flap-20.*off-19.*check,4.*off,5.+13.*off],force)
        arm(q,'L',[5.-33.*drive*swing,-4.,-6.+4.*swing+6.*abs(turn)],
            [-9.-34.*drive-10.*drive*swing,3.,-6.*drive],[5.*flap,0.,0.],force)
        if running:
            arm(q,'L',[16.-(41. if sprint else 32.)*pump,-4.,-11.+3.*flap],
                [-13.-52.*drive-12.*close,5.,-7.],[4.*flap,0.,-2.])
        q['Chest'][2]+=2.2*drive
        q['Head'][2]-=1.6*drive
    elif key==SWIFT:
        # A lifted, open pointing hand becomes a short forward slipstream.
        # The other elbow fans out to balance the paper on the fingertips.
        q['Head'][0]+=2.6*drive
        arm(q,'R',[32.+14.*drive+13.*drive*swing,2.+5.*turn,-2.],
            [-13.*drive+4.*flap,-4.,-2.],[-10.+3.*swing,0.,3.],force)
        arm(q,'L',[-3.-19.*drive*swing,2.,3.+12.*abs(turn)],
            [-7.-11.*drive,-5.,-3.],[3.*flap,0.,4.],force)
        if running:
            arm(q,'L',[3.-33.*drive*pump,1.,6.+3.*flap],
                [-7.-14.*drive-9.*close,-6.,-5.],[5.*flap,2.*close,2.])
        if sprint:
            # Meet the cap's brass side button with the thumb. The paper
            # swallow stays perched above the brim on the same finger.
            arm(q,'R',[-43.3,-15.8,20.3],[-61.1,20.8,-85.9],[46.3,-58.5,-39.6])
        q['Head'][1]-=4.*swing*drive
    elif key==PETAL:
        for side,s in SIDES:
            arm(q,side,[3.-s*23.*drive*swing,s*2.,s*(7.+2.4*flap+7.*abs(turn))],
                [-7.-18.*drive-6.*s*swing*drive,-s*3.,-s*5.],
                [-5.*flap,s*3.,-s*4.],force)
        if running:
            for side,s in SIDES:
                # Keep the flower in front on the rise, the free wrist rolls
                # palm inward at the hip. Avoid a locked left arm over the train.
                delta=1. if s>0 else .88
                lift=s*close
                arm(q,side,[14.-s*(42. if sprint else 32.)*pump*delta,s*(3.-5.*lift),s*(5.+1.6*flap)],
                    [-12.-(55. if sprint else 42.)*delta-(12.+3.*delta)*lift,-s*6.,-s*(12.+5.*lift)],
                    [7.*lift-6.*flap,s*(8.-3.*lift),-s*3.])
        q['Chest'][1]*=.93
    else:
        arm(q,'R',[4.*drive*swing+5.*drive,1.,4.+2.*swing],
            [-4.*drive,0.,0.],[-5.*swing*drive-7.*check,0.,0.],force)
        arm(q,'L',[10.-8.*swing*drive,-4.,4.+5.*turn],
            [-9.*drive,2.*swing,3.],[4.*flap,0.,0.],force)
        if sprint:
            arm(q,'L',[16.-14.*pump,-5.,4.+2.*flap],[-16.-7.*close,-8.,0.],[5.+5.*pump,0.,0.])
            q['Hand.R'][0]-=11.


def strike(key,q,loc,clip,u,h):
    # Timing is driven by the same 24 fps hit marker as the rule engine.
    # Follow-through is delayed, never the actual strike or its mount.
    wind=window(u,0,h*.43,h*.50,h)
    hit=window(u,h*.50,h,h+.022,.97)
    trail=window(u,h,h+.12,h+.16,1.)
    full=window(u,0,h*.46,h+.07,.99)
    reverse=clip=='JabR'
    heavy=clip in ('Bash','Charged','Burst')
    charge=clip=='Charged'
    burst=clip=='Burst'
    skill=clip=='Slam'
    s=-1 if reverse else 1
    twist=s*(-12.*wind+14.*hit+4.*trail)
    drop=(.033 if heavy else .016)*wind+(.019 if heavy else .011)*hit
    loc[1]-=drop
    loc[0]+=s*(.014*wind-.015*hit)
    loc[2]+=.035*hit-.017*wind
    q['Hips'][1]+=twist*.22
    q['Spine'][:]+=[4.*wind+3.*hit,twist*.34,0.]
    q['Chest'][1]+=twist*.57
    q['Head'][1]-=twist*.62
    q['Head'][0]-=4.*wind
    if key==HAMMER:
        # J1 presents the end of the shaft. J2 swings across the body.
        # On the heavy downstroke the elbow opens before the wrist rolls.
        high=heavy or skill
        if clip=='JabL':
            arm(q,'R',[6.*wind-37.*hit,-4.*wind,-7.*full],
                [7.*wind+43.*hit,2.*hit,3.*full],[-12.*hit-6.*trail,-8.*hit,8.*full])
        else:
            lead=window(u,h*.34,h*.90,h+.055,.89)
            whip=window(u,h*.54,h,h+.04,.93)
            arm(q,'R',[-22.*wind-(61. if high else 45.)*lead,-4.*wind,-23.*full],
                [18.*wind+(131. if high else 106.)*lead,6.*lead,6.*full],
                [(90. if high else 72.)*whip,14.*wind-8.*whip,26.*full-11.*whip])
            q['Chest'][0]+=(-9.*wind+17.*hit if high else 5.*hit)
            q['Head'][0]+=4.*hit
            q['Chest'][1]+=(9.*wind-19.*hit if reverse else 7.*hit)
            q['Spine'][0]+=6.*hit if burst else 0.
        if charge or burst:
            arm(q,'L',[-23.*wind-55.*hit,-9.*full,-13.*full],
                [-37.*wind-26.*hit,-14.*full,-33.*full],[-5.*hit,0.,-6.*full])
        else:
            arm(q,'L',[-29.*wind+17.*hit,0.,-5.+14.*hit],
                [-18.-12.*wind,0.,-7.],[6.*trail,0.,0.],full)
    elif key==SWIFT:
        elevation={'JabL':19.,'JabR':-28.,'Bash':-6.,'Charged':-16.,'Slam':-12.,'Burst':-35.}[clip]
        arm(q,'R',[32.*wind+elevation*hit+9.*trail,-10.*wind+s*9.*hit,-5.*wind],
            [-17.*wind+5.*hit,-5.*wind+7.*trail,2.*wind],
            [-15.*wind+15.*hit+11.*trail,s*7.*hit,-8.*wind],full)
        arm(q,'L',[-16.*wind-(29. if heavy else -8.)*hit,3.*wind,16.*hit+5.*trail],
            [-9.*wind-7.*hit,-5.,-4.],[-5.*hit,0.,0.],full)
        q['Head'][0]+=4.*wind+.28*elevation*hit
        q['Chest'][1]+=(-9.*wind+12.*hit)*s
        if burst:q['Spine'][2]-=6.*hit
    elif key==PETAL:
        # Three distinct arcs: lift, brush aside, open both palms.
        for side,sign in SIDES:
            active=heavy or skill or sign==-s
            spread=(31. if burst else 22. if heavy or reverse else 7.) if active else 5.
            lift=(61. if burst else 49. if charge else 43. if skill else 36.) if active else 8.
            arm(q,side,[-10.*wind-lift*hit+3.*trail,sign*(4.*wind-9.*hit),
                        sign*(5.+spread*hit+7.*trail)],
                [-9.-19.*wind-(13. if active else 2.)*hit,-sign*6.,-sign*(5.+14.*wind)],
                [-11.*wind+14.*hit,sign*7.*trail,-sign*2.],full)
        q['Head'][2]+=3.*wind-4.*trail
        q['Chest'][0]-=8.*hit if burst else 2.*hit
        if skill or heavy:
            q['Chest'][1]*=.54
            q['Spine'][1]*=.57
    else:
        # Preserve overhead line clearance. Let the shoulders help the
        # two-handed pull while the rod stays outside the right ponytail.
        power=1. if heavy else .77
        snap=-1. if reverse else 1.
        arm(q,'R',[7.*wind-16.*hit*power,2.*wind,4.+4.*hit],
            [-3.*wind-10.*hit*power,0.,-4.*hit],
            [-7.*wind+snap*11.*hit-5.*trail,0.,3.*hit],full)
        arm(q,'L',[11.*wind-13.*hit*power,-6.*wind,6.*hit],
            [-10.*wind+4.*hit,3.*wind,0.],[-8.*wind+14.*hit,0.,0.],full)
        q['Chest'][1]+=4.*snap*(wind-hit)
        q['Chest'][0]+=6.*wind-7.*hit if charge else 3.*hit
        q['Head'][1]+=5.*wind-7.*hit
    return .89*full,twist*.045


def expression(key,steps,q,loc,clip,u):
    c=tau*u
    sway=sin(c)
    wave=window(u,0,.22,.61,1.)
    actor=1. if key==SWIFT else .72 if key==PETAL else .87
    if clip in ('Greet','Welcome','Offer','Taste','Knock'):
        bow=window(u,.1,.31,.47,.88)
        q['Spine'][0]+=6.*bow
        q['Head'][2]+=actor*5.*wave
        q['Head'][0]+=4.*bow
        if clip=='Knock':
            hit=window(u,.15,.38,.42,.87)
            if key==HAMMER:
                arm(q,'R',[-21.*hit,0.,-8.],[28.*hit,0.,0.],[10.*hit,0.,7.],wave)
            else:
                q['Hand.R'][0]+=14.*hit
                q['UpperArm.R'][0]+=(-14. if key!=SWIFT else 21.)*hit
        elif clip in ('Taste','Offer'):
            take=(1.-cos(c))*.5 if clip=='Taste' else wave
            q['Head'][0]+=8.*take
            for side,s in SIDES:
                strength=(.23 if side=='R' and key in (HAMMER,SWIFT,REEL) else
                          .19 if side=='L' and key==REEL else .89)
                arm(q,side,[-31.-12.*take,-s*8.,-s*5.],[-25.-19.*take,-s*9.,-s*18.],
                    [-4.*take,0.,0.],strength*(1. if clip=='Taste' else wave))
        else:
            if key!=REEL:
                arm(q,'L',[-34.,1.,12.],[-47.,4.,-8.],[-6.,4.,15.*sin(3.*c)],wave)
            else:
                q['Forearm.L'][0]-=14.*wave
                q['Hand.L'][2]+=10.*wave*sin(3.*c)
            if clip=='Welcome':
                q['Chest'][1]+=8.*sway*wave
                q['Head'][1]-=5.*sway*wave
    elif clip in ('Evade','Hurt'):
        recoil=window(u,0,.22,.43,1.)
        hurt=clip=='Hurt'
        loc[1]-=(.023 if hurt else .068)*recoil
        loc[2]+=(-.032 if hurt else .051)*recoil
        q['Spine'][0]+=(-9. if hurt else 12.)*recoil
        q['Chest'][0]+=(-7. if hurt else 10.)*recoil
        q['Chest'][1]+=(-9. if hurt else 19.)*recoil
        q['Head'][0]+=(7. if hurt else -10.)*recoil
        q['UpperArm.L'][2]+=11.*recoil
        q['UpperArm.R'][2]-=5.*recoil
    elif clip=='Groove':
        loc[0]=.026*sway
        loc[1]-=.022*sin(2*c)**2
        q['Chest'][1]+=actor*12.*sin(2*c)
        q['Spine'][2]+=actor*6.*sway
        q['Head'][2]-=5.*sin(c+.4)
        for side,s in SIDES:
            amount=.36 if (key==REEL or (side=='R' and key in (HAMMER,SWIFT))) else 1.
            q['UpperArm.'+side][2]+=amount*s*(15.+13.*s*sin(2*c))
            q['Forearm.'+side][0]-=amount*(14.+13.*s*cos(2*c))
            q['Hand.'+side][0]+=5.*sin(c-.6)
        steps.plant(q,loc,[(0.,.044*max(0.,s*sway)**2,5.*max(0.,s*sway),0.) for _,s in SIDES])
        return .51,.74*sin(2*c)
    elif clip in ('Glide','Jump','Climb','Drive'):
        crest=window(u,0,.23,.55,1.) if clip=='Jump' else 1.
        for side,s in SIDES:
            k='.'+side
            if clip=='Climb':
                thigh,bend=-28.-s*17.*sway,39.+s*27.*sway
            elif clip=='Drive':
                thigh,bend=-50.,43.
            elif clip=='Glide':
                thigh,bend=8.+s*5.*sway,17.+s*4.*sway
            else:
                thigh,bend=-17.-s*21.,42.+s*9.
            q['Thigh'+k][0]=thigh*crest
            q['Shin'+k][0]=bend*crest
            q['Foot'+k][0]=(-.47*(thigh+bend)+7.)*crest
            free=key==PETAL or (side=='L' and key!=REEL)
            if clip in ('Climb','Drive'):
                q['UpperArm'+k][0]-=(39.+12.*s*sway if free else 9.)*crest
                q['Forearm'+k][0]-=(25.-13.*s*sway if free else 6.)*crest
            else:
                q['UpperArm'+k][2]+=s*crest*(38. if free else 5.)
        q['Spine'][0]+=8.*crest
        q['Head'][0]-=5.*crest
        return .56*crest,.25*sway
    steps.steady(q,loc)
    return .34*wave,.22*sway


def pose(key,steps,model,clip,u,t,names,h=None):
    q={name:np.zeros(3) for name in names}
    loc=np.zeros(3)
    if clip in GAITS:
        drive,turn=steps.swing(q,loc,clip,u)
        travel(key,q,clip,u,drive,turn)
    else:
        idle(key,q,loc,u if clip=='Idle' else 0.)
        if clip in DURATION:
            drive,turn=steps.transition(q,loc,clip,u)
            travel(key,q,clip,u,drive,turn)
        elif h:
            drive,turn=strike(key,q,loc,clip,u,h)
            steps.steady(q,loc)
        elif clip=='Idle':
            steps.steady(q,loc)
            drive,turn=.04,.05*sin(tau*u)
        else:
            drive,turn=expression(key,steps,q,loc,clip,u)
    accents(q,t,u,drive,turn)
    c=tau*u
    if key==REEL:
        q['Fish.C'][:]=[4.*sin(c),8.*cos(c)+7.*turn,5.*sin(c-.4)]
        q['FishTail.C'][:]=[2.*cos(c),13.*sin(2.*c-.45),4.*sin(c-.61)]
        q['FishFin.C'][:]=[4.*sin(2*c),12.*sin(2.*c-.96),8.*sin(c)]
    if key==SWIFT and h:
        free=window(u,h*.52,h,h+.12,.95)
        q['Thumb.R'][1]+=4.*free
        q['Digits.R'][0]+=5.*free
    if hasattr(model,'accents'):
        model.accents(q,t,u,drive,turn,clip)
    return q,loc


def animate(scene,model):
    key=scene.key
    moves=MOVES[key]
    steps=Steps(scene,moves['scale'])
    lengths={**BEATS,**DURATION,**{name:moves[k]['frames']/24 for name,k in CAST.items()}}
    for clip,duration in lengths.items():
        samples=64 if clip in GAITS else max(14,round(duration*(17 if clip=='Idle' else 35)))
        phase=np.linspace(0.,1.,samples+1)
        marker=moves.get(CAST.get(clip,''))
        h=marker['hit']/marker['frames'] if marker else .34/.65 if clip=='Charged' else None
        extras={}
        if clip in GAITS:
            extras.update(stride=getattr(TRAVEL[key],clip),
                          support={side:[mid-CONTACT[clip],mid+CONTACT[clip]] for side,mid in [('L',.25),('R',.75)]})
        if h:
            phase=np.unique(np.round(np.r_[phase,h],7))
            extras['contactSeconds']=h*duration
        times=(phase*duration).astype('f')
        assert np.all(np.diff(times)>0)
        poses=[pose(key,steps,model,clip,u,t,scene.names,h) for u,t in zip(phase,times)]
        angles=np.array([[q[name] for name in scene.names] for q,_ in poses])
        loc=np.array([p for _,p in poses])
        if clip in LOOPS or clip in GAITS:
            angles[-1]=angles[0]
            loc[-1]=loc[0]
        quaternion=Rotation.from_euler('zyx',angles.reshape(-1,3)[:,::-1],degrees=True).as_quat().reshape(len(times),-1,4)
        tracks={(name,'rotation'):quaternion[:,i] for i,name in enumerate(scene.names)}
        tracks['Root','translation']=loc
        if key==SWIFT:
            # The rule-side projectile takes over at the marker. Every other
            # clip sets the full scale so an interruption cannot hide the prop.
            size=np.array([1.-.999*window(u,h,h+.04,.74,.95) if h else 1. for u in phase])
            tracks['Swallow.R','scale']=np.repeat(size[:,None],3,axis=1)
        if key==REEL:
            tracks['Fish.C','translation']=np.array([[.018*sin(tau*u),.046+.013*sin(tau*u-.33),.019*cos(tau*u)]
                                                     for u in phase])
        scene.action(clip,times,tracks)
        if extras:scene.d['animations'][-1]['extras']=extras
