"""Character acting for The Borrowed Sky. Angles are in local degrees, Y up, Z forward."""
from math import cos,sin,tau,pi,exp
import json
import re
import numpy as np
from scipy.spatial.transform import Rotation
from prepare import HERE
from gait import setup, arm_profile, run, SIDES, finish_stride

MOVES=json.loads((HERE.parent/'party-moves.json').read_text(encoding='utf8'))
CAST={'JabL':'light','JabR':'follow','Bash':'finish','Slam':'cast','Burst':'ultimate'}
LOOPS={'Idle','Run','Climb','Glide','Groove','Drive','Taste'}
BEATS=dict(Idle=5.6,Run=.56,Climb=1.18,Glide=2.8,Jump=1.08,Evade=.42,Hurt=.27,
           Groove=3.24,Drive=1.7,Taste=2.,Knock=.65,Offer=1.15,Greet=1.35,
           Charged=.65,Welcome=2.55)
YOUNG=('peach','sunny','aster','milu')


def smooth(x):
    t=min(1,max(0,x))
    return t*t*(3-2*t)


def window(u,a,b,c,d):
    return smooth((u-a)/(b-a))*(1-smooth((u-c)/(d-c)))


def blend(q, name, angles, weight):
    if name not in q:
        return
    q[name][:]=q[name]*(1-weight)+np.asarray(angles)*weight


def arm(q, side, angle, reach, bend, twist, w=1.,wrist=0.,inside=0.):
    k='.'+side
    s=1 if side=='L' else -1
    blend(q,'Shoulder'+k,[-.024*reach,s*twist*.12,s*max(angle-15,0)*.15],w)
    blend(q,'UpperArm'+k,[-reach,s*twist,s*angle],w)
    blend(q,'Forearm'+k,[-bend,-s*inside*.47,-s*inside],w)
    blend(q,'Hand'+k,[wrist,-s*inside*.15,-s*3.],w)


def feet(q, loc, prof, bend, lean=0., step=0.):
    """Short grounded weight transfer about the hip; heel height is preserved."""
    a,b=prof['L'][:2]
    knee=max(0.,bend)
    rise=(a+b)*(1.-cos(knee*pi/360))
    loc[1]-=rise
    for side, s in SIDES:
        k='.'+side
        thigh=-knee*b/(a+b)-s*step
        q['Thigh'+k][:]=[thigh,0,-lean]
        q['Shin'+k][0]=knee
        q['Foot'+k][:]=[-thigh-knee,0,lean]


def idle(key,prof,q,loc,u):
    c=tau*u
    small=key in YOUNG
    breath=sin(2*c-.75)
    sway=sin(c-.4)
    tilt={'eve':-1.65,'verna':1.4,'sunny':3.,'peach':-2.6,'aster':-.65,'shiori':-2.3,'mio':1.3,'milu':-3.4,'serenna':-.35}[key]
    # A glance over a shoulder, a pause to concentrate, a small response.
    glance=window(u,.12,.27,.4,.56)-.64*window(u,.64,.75,.83,.98)
    q['Hips'][:]=[0.,1.1*sway,.66*sway]
    q['Spine'][:]=[.44*breath,-.64*sway,-.42*sway]
    q['Chest'][:]=[-.8*breath,-1.15*sway-.6*glance,.7*sway]
    q['Neck'][:]=[.52*breath,1.4*glance,0.]
    q['Head'][:]=[.62*breath+.88*sway, (3.8 if small else 6.8)*glance,tilt*(.7+.65*glance)+.5*breath]
    for side,s in SIDES:
        spread={'eve':19.,'verna':13.,'sunny':28.,'peach':24.,'aster':26.,'shiori':12.,'mio':10.,'milu':17.,'serenna':13.}[key]
        lift={'eve':-3.,'verna':1.,'sunny':-6.,'peach':-3.,'aster':-1.5,'shiori':-1.,'mio':.2,'milu':-3.,'serenna':0.}[key]
        arm(q,side,spread-prof['arms'][side]+s*.62*breath,lift+s*1.7*sway,
            (9. if key=='peach' else 5.)+1.1*breath, s*2.1,inside=3)
    if key=='verna':
        q['Head'][0]-=3.
        q['UpperArm.L'][2]+=4
        q['Hand.R'][1]=5.5
    elif key=='aster':
        q['Head'][0]+=1.25*glance
    elif key=='sunny':
        q['Head'][2]+=.72*sin(3*c)
    feet(q,loc,prof,(3.8+2.*breath) if small else 2.3+.86*breath, .66*sway)


def expression(key,prof,q,loc,clip,u):
    c=tau*u
    young=key in YOUNG
    s=sin(c)
    if clip in ('Greet','Welcome'):
        # The arrival is a second, longer greeting confined to the invitation stage.
        a=window(u,0,.25,.72,1.)
        b=window(u,.09,.3,.44,.88)
        if key=='sunny':
            arm(q,'L',39.,48.,60.,-18.,a,-22*sin(3*c)*a,6.)
            arm(q,'R',30.,14.,18.,-8.,a)
            q['Head'][2]-=6.8*b
            loc[1]+=.029*(sin(2*c)**2)*a
        elif key=='verna':
            # A formal salute with one hand, almost no inclination of the crown.
            arm(q,'R',4.,29.,68.,-5.,a,-12.,35.)
            arm(q,'L',9.,-16.,6.,-6.,a)
            q['Chest'][1]+=10*a
            q['Head'][0]+=6*b
            q['Head'][1]-=7*a
        elif key=='eve':
            arm(q,'L',12.,29.,47.,-6.,a,-8.,23.)
            arm(q,'R',8.,22.,49.,-6.,a,-9.,21.)
            q['Spine'][0]+=9.5*b
            q['Head'][0]+=4*b
            q['Head'][2]+=3*a
        elif key=='peach':
            for side,sign in SIDES:
                arm(q,side,-5.,26.,67.,-8.,a,-12.,24.)
            q['Head'][2]-=5*a
            q['Head'][0]+=6.*b
            q['Spine'][0]+=3.*b
        elif key in ('shiori','mio','milu','serenna'):
            q['Head'][1]+=(-7. if key=='shiori' else 3.)*b
            q['Head'][0]+=(2. if key=='serenna' else 5.)*a
        else:
            # An abrupt two-finger command in the direction of the next objective.
            aim=window(u,.15,.32,.58,.79)
            arm(q,'R',-5.,22.+47.*aim,43.-35.*aim,-4.,a,7.,8.)
            arm(q,'L',1.,12.,38.,2.,a,4.,18.)
            q['Head'][1]-=6*b
            q['Head'][0]+=3.5*window(u,.34,.43,.5,.6)
        if clip=='Welcome':
            q['Root'][1]+=(-22. if key=='verna' else 19.)*(1-smooth(u/.4))
            q['Chest'][1]+=4*sin(c)*a
        return .22*a,.32*s
    if clip=='Knock':
        strike=window(u,.02,.21,.27,.54)
        follow=window(u,.24,.49,.56,.91)
        arm(q,'R',10.,46.,38.+24.*strike-22.*follow,0.,window(u,0,.18,.59,1.),20*follow,14.)
        q['Chest'][0]+=6*follow
        q['Head'][0]+=4*follow
        return .12*strike,0.
    if clip in ('Drive','Taste','Offer'):
        mix=1. if clip!='Offer' else window(u,.03,.29,.59,.98)
        sip=(.5-.5*cos(c))**2 if clip=='Taste' else 0.
        for side,sign in SIDES:
            bend=42.+sip*21. if clip=='Taste' else (32. if clip=='Drive' else 16.)
            arm(q,side,-6.,52.+18.*sip if clip!='Drive' else 35.,bend,-7.,mix,-11.,22.)
        q['Head'][0]+=(8.*sip if clip=='Taste' else 2.7*mix)
        q['Chest'][0]+=(4.4+1.7*s)*mix
        if clip=='Drive':
            for side,_ in SIDES:
                k='.'+side
                q['Thigh'+k][0]=-43
                q['Shin'+k][0]=34
                q['Foot'+k][0]=9
        return .12*mix,.12*s
    if clip=='Groove':
        # The two halves trade the leading wrist, with a pause on each heel.
        step={'eve':.7,'verna':.78,'peach':.8,'sunny':1.1,'aster':.87,'shiori':.84,'mio':.64,'milu':.88,'serenna':.55}[key]
        for side,sign in SIDES:
            w=sign*sin(c*2-.4)
            arm(q,side,step*(24+19*w),18.+w*23,38.+w*22,-6.,1.,12.*cos(c*4),7.)
            k='.'+side
            lift=max(0.,sign*s)**2
            q['Thigh'+k][0]-=lift*22
            q['Shin'+k][0]+=lift*39
            q['Foot'+k][0]-=lift*17
        loc[0]=-.032*s
        q['Spine'][2]=6*s*step
        q['Chest'][1]=12*sin(c*2)*step
        q['Head'][2]=-5*sin(c+.55)
        return .54,.9*sin(c*2)
    if clip in ('Jump','Glide','Climb'):
        floating=clip=='Glide'
        crest=1. if floating or clip=='Climb' else window(u,0,.24,.59,1.)
        for side,sign in SIDES:
            k='.'+side
            if clip=='Climb':
                arm(q,side,24.,76.+sign*s*14.,51.-sign*33.*s,-3.,inside=5)
                q['Thigh'+k][0]=-25.-sign*s*18.
                q['Shin'+k][0]=35.+sign*s*27.
                q['Foot'+k][0]=-8.
            else:
                arm(q,side,(65. if not young else 47.)+3.*s,3.-4.*s,12.,-6.,crest,-3.)
                q['Thigh'+k][0]+=((7+sign*5.+2*s) if floating else -10.-sign*21.)*crest
                q['Shin'+k][0]+=(19.+4.*s if floating else 37.+sign*8.)*crest
                q['Foot'+k][0]+=8.*crest
        q['Spine'][0]+=9.*crest
        q['Head'][0]-=6.*crest
        return (.68 if floating else .5)*crest,.4*s
    if clip in ('Evade','Hurt'):
        mix=window(u,0,.23,.43,1.)
        hit=clip=='Hurt'
        feet(q,loc,prof,mix*(19 if hit else 44),0.,10.*mix)
        q['Chest'][0]+=(-15. if hit else 21.)*mix
        q['Spine'][1]+=(-11. if hit else 23.)*mix
        q['Head'][0]+=(6. if hit else -12.)*mix
        for side,sign in SIDES:
            arm(q,side,16.,(-21. if hit else 33.*sign),27.,7.,mix,7.)
        return .85*mix,.7*mix
    return 0.,.05*s


def cast(key,prof,q,loc,clip,u,contact):
    """Anticipation, active pose and follow-through have independent timing."""
    cast,burst=clip=='Slam',clip=='Burst'
    heavy=clip in ('Bash','Charged','Burst')
    charging=clip=='Charged'
    reverse=clip=='JabR'
    h=contact
    wind=window(u,0.,h*.52,h*.56,h*1.03)
    release=window(u,h*.54,h,h+.04,.94)
    finish=window(u,h*.94,h+.14,h+.16,1.)
    weight=window(u,0.,h*.41,h+.055,.975)
    side=-1 if reverse else 1
    tilt=side*(-11.*wind+13.*release+5.*finish)
    crouch=(26 if heavy else 18.)*wind+(14. if heavy else 9.)*release
    feet(q,loc,prof,3.+crouch,0,side*(5.*wind+10.*release))
    q['Chest'][1]+=tilt*.78
    q['Spine'][1]+=tilt*.38
    q['Spine'][0]+=6.*wind+2.8*release
    q['Head'][1]-=.62*tilt
    q['Head'][0]-=4.*wind
    strength=weight*(.84 if heavy or cast else .6)
    if key=='verna':
        # Wind from the right shoulder. The wrist and the live blade use
        # the exact same impact time, including interrupted wind-ups.
        cut=-1 if reverse else 1
        spin=0.
        if burst:
            lift=window(u,.015,h*.58,h*.76,h*1.1)
            arm(q,'R',18.,38.+59.*lift+24.*release,18.+24.*lift,8.,weight,-18.*release,14.)
            arm(q,'L',37.,-14.+23.*wind,23.,-6.,weight,5.)
            q['Chest'][0]+=12.*release-13.*lift
            q['Head'][0]-=10.*release
        elif cast:
            arm(q,'R',8.+22.*wind,11.+69.*release,53.*wind+6.,-4.,weight,1.,9.)
            arm(q,'L',14.+12.*release,-13.-19.*release,15.,7.,weight)
            q['Spine'][0]+=10.*release
            loc[2]+=.10*release
        else:
            high=wind if not reverse else release
            arm(q,'R',14.+31.*wind+11.*finish,37.+22.*high+21.*release,16.+30.*wind,
                -6.+9.*cut*wind,weight,13.*finish,7.+17.*finish)
            arm(q,'L',21.+16.*release,-19.+20.*wind,25.+18.*wind,-6.,weight,8.)
            spin=cut*(-18.*wind+22.*release+29.*finish)
            if heavy:
                spin=spin*1.21
                q['Chest'][2]+=5.*wind-6.*release
        q['Chest'][1]+=spin*.52
        q['Spine'][1]+=spin*.35
        q['Head'][1]-=spin*.27
    elif key=='sunny':
        # Throw a bouncing drop with two palms, then a small boot stamp.
        both=heavy or cast
        for hand,sign in SIDES:
            main=sign==side or both
            spread=(31 if burst else 12)*release
            arm(q,hand,9.+spread,(-22.*wind+(71. if burst else 43.)*release) if main else -21.*release,
                14.+(37 if main else 9)*wind+12.*finish,5.,weight,12.*release,6.)
        if heavy:
            loc[1]+=(.084 if burst else .039)*window(u,h*.41,h*.84,h*.93,h+.16)
            q['Thigh.R'][0]-=23.*wind
            q['Shin.R'][0]+=25.*wind
        q['Head'][2]+=4.1*finish
    elif key=='eve':
        # The brass orbit is balanced on her left palm; the right hand
        # draws the track. The heavy plait is managed in the costume rig.
        for hand,sign in SIDES:
            main=sign==side or heavy or cast
            reach=(45 if main else 17)+(15*sign if cast else 0)
            if burst:reach=41+20*sign
            curl=(12. if main else 18.)+18.*wind+12.*finish
            arm(q,hand,9.+(22.*release if burst else 4.*finish),8.+reach*release-14.*wind,
                curl,-7.+3.*sign,weight,-16.*release,11.+(14. if not burst else 0.)*release)
        q['Chest'][1]+=8.*wind-10.*release
        q['Head'][2]+=4.*wind-4.*release
        if burst:
            q['Root'][1]+=360.*smooth((u-.055)/.72)
            loc[1]+=.051*window(u,.12,.37,.49,.88)
    elif key=='peach':
        # Pull a pair of fine threads in opposite directions; tie a knot at the heart.
        weave=heavy or cast
        for hand,sign in SIDES:
            main=sign==side or weave
            spread=34.*release if weave else 22.*release*(1. if main else .4)
            arm(q,hand,-4.+spread,18.+24.*release if main else 12.,
                (42. if main else 19.)+24.*wind-21.*release+16.*finish,4.,weight,
                -15.*wind,24.*wind+7.+10.*finish)
        if burst:
            q['Root'][1]-=360.*smooth((u-.055)/.74)
            loc[1]+=.062*window(u,.10,.28,.51,.88)
        q['Head'][2]-=4.*finish
    elif key in ('shiori','mio','milu','serenna'):
        # The individual costumes have authored arms for their props. Only
        # transfer the weight here and leave wrist articulation to the rig.
        q['Spine'][0]+=(3. if heavy else 1.7)*release
        q['Head'][0]+=1.8*finish
        if key=='serenna':
            q['Hips'][1]*=.6
            q['Chest'][1]*=.48
    else:
        # A terse signal to the pocket cat. Minimal wind-up and a decisive stop.
        for hand,sign in SIDES:
            main=(sign==side) if not (cast or burst or heavy) else sign==-1
            reach=73. if main else 22.
            arm(q,hand,(-3. if main else 8.)+14.*wind,5.+reach*release-(4 if main else 22)*wind,
                13.+(39 if main else 23)*wind+(6. if main else 19.)*finish,-6.,weight,
                15.*release if main else -4.,8.*wind+7.)
        if burst:
            q['Spine'][0]+=9.*release
            q['Head'][0]-=5.*release
        if heavy and not burst:
            loc[2]+=.067*release
            loc[1]+=.037*window(u,h*.21,h*.78,h,h+.14)
        if 'Kitten.C' in q:q['Kitten.C'][0]-=7.*wind
    if charging:q['Spine'][0]+=3*wind
    return strength,tilt*.045


def accents(q, t, phase, drive, turn):
    c=tau*phase
    for name in q:
        m=re.match(r'(Hair|Ribbon|Ahoge|Curl|Cape|Braid|Skirt)(\d+)\.(\w+)',name)
        if not m:continue
        kind,k,suffix=m[1],int(m[2]),m[3]
        sign=int('L' in suffix)-int('R' in suffix)
        offset=.33*sign-.72*k
        swing=sin(c+offset);flap=sin(2*c+offset)
        z=turn*(1.7+.6*k)+(1.+4.*drive)*swing
        if kind in ('Hair','Braid','Cape'):
            q[name][:]=[drive*(6./k)+(1.+2.1*drive)*flap,1.6*swing+2*turn,z]
        elif kind=='Skirt':
            front=int('F' in suffix)-int('B' in suffix)
            q[name][:]=[drive*2.-front*(1.+2.3*drive)*flap,1.2*turn,sign*(1.+2.1*drive)+.45*z]
        elif kind=='Ahoge':
            q[name][:]=[(3.+10.*drive)*flap,2.*swing,z*1.28]
        else:
            q[name][:]=[(2.+4.*drive)*flap,2.*swing,z]


def make_pose(key,prof,model,clip,u,t,names):
    q={name:np.zeros(3) for name in names}
    loc=np.zeros(3)
    if clip=='Run':
        drive,turn=run(key,prof,q,loc,u,key in YOUNG)
    else:
        idle(key,prof,q,loc,u if clip=='Idle' else 0.)
        if clip in CAST or clip=='Charged':
            meta=MOVES[key].get(CAST.get(clip,''),{})
            contact=meta['hit']/meta['frames'] if meta else .34/.65
            drive,turn=cast(key,prof,q,loc,clip,u,contact)
        else:
            drive,turn=expression(key,prof,q,loc,clip,u)
    # Angular inertia, then per-costume collision limits and attachment bones.
    accents(q,t,u,drive,turn)
    if hasattr(model,'accents'):model.accents(q,t,u,drive,turn,clip)
    if hasattr(model,'correct'):model.correct(q,loc,prof,t,u,drive,turn,clip)
    return q,loc


def animate(scene,model):
    key=scene.key
    prof=arm_profile(scene,setup(scene,MOVES[key]['scale']))
    lengths={**BEATS,**{name:MOVES[key][move]['frames']/24 for name,move in CAST.items()}}
    for clip,duration in lengths.items():
        steps=40 if clip=='Run' else max(14,round(duration*(15 if clip=='Idle' else 30)))
        phase=np.linspace(0.,1.,steps+1)
        if clip in CAST:
            move=MOVES[key][CAST[clip]]
            phase=np.unique(np.round(np.r_[phase,move['hit']/move['frames']],7))
        if clip=='Charged':phase=np.unique(np.r_[phase,.34/.65])
        times=np.array(phase*duration,dtype='<f4')
        assert (np.diff(times)>0).all()
        poses=[make_pose(key,prof,model,clip,float(u),float(t),scene.names) for u,t in zip(phase,times)]
        angles=np.array([[q[name] for name in scene.names] for q,_ in poses])
        loc=np.array([d for _,d in poses])
        if clip=='Run':
            finish_stride(scene,angles,loc,MOVES[key]['scale'])
        if clip in LOOPS:
            angles[-1]=angles[0]
            loc[-1]=loc[0]
        quaternion=Rotation.from_euler('zyx',angles.reshape(-1,3)[:,::-1],degrees=True).as_quat().reshape(len(times),-1,4)
        tracks={(name,'rotation'):quaternion[:,i] for i,name in enumerate(scene.names)}
        tracks['Root','translation']=loc
        scene.action(clip,times,tracks)
