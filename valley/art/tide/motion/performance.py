"""Author the torso, hands, props, secondary motion and four travel accents."""
import re
from math import tau
import numpy as np
from scipy.ndimage import gaussian_filter1d,maximum_filter1d
from scipy.spatial.transform import Rotation as Rot

from gltf_tracks import PROFILE, DISTANCES, LOOPS, array
from footwork import STYLES, angles, plant, shell, window


def adjust(rig,out,name,x=0.,y=0.,z=0.,replace=False):
    if name not in rig.index:
        return
    k = rig.index[name],'rotation'
    basis = rig.basis[name]
    source = Rot.from_quat(rig.bind(name,'rotation') if replace or k not in out else out[k])
    q = (source*basis.inv()*angles(x,y,z)*basis).as_quat()
    count = len(next(iter(out.values())))
    out[k] = np.broadcast_to(q,(count,4)).copy()


def gesture(rig,t,clip):
    # Preserve the original shoulder, hand and costume blocking. Walking
    # is lighter, and carrying arms remain closer to the idle silhouette.
    idle = rig.sample(rig.source['Idle'],0.*t)
    if clip not in LOOPS:
        return idle
    walk = rig.sample(rig.source[PROFILE[rig.key]['walk']],t)
    i = LOOPS.index(clip)
    for k,q in walk.items():
        if k[1]!='rotation' or k not in idle:
            continue
        name = rig.nodes[k[0]]['name']
        if re.match(r'^(UpperArm|Forearm|Hand|Shoulder|Clavicle)',name):
            ratio = (.36,.94,1.)[i]*STYLES[rig.key].wave
            if rig.key=='mio' and name.endswith('.R'):
                ratio = (.58,1.,1.)[i]
            if rig.key=='milu':
                ratio = (.32,.57,.69)[i]
        else:
            ratio = (.48,1.,1.025)[i]
        start = Rot.from_quat(idle[k])
        delta = (start.inv()*Rot.from_quat(q)).as_rotvec()
        walk[k] = (start*Rot.from_rotvec(delta*ratio)).as_quat()
    return {**idle,**walk}


def hold(rig,out,t,clip,move):
    # Palm target in the source mesh's bind space. The prop actually has
    # Chest as parent, so convert the hand socket back to that local frame.
    key = rig.key
    name = 'Keepsake'
    if key not in ('ember','brook','dune'):
        return
    sign = 1 if key=='ember' else -1
    hand = 'Hand.'+('L' if sign==1 else 'R')
    anchor = np.array([sign*.19,.417,.231])*rig.scale
    local = rig.basis[hand].inv().apply(anchor-rig.at[hand])
    p,q = rig.fk(out,hand,len(t))
    chest,basis = rig.fk(out,'Chest',len(t))
    out[rig.index[name],'translation'] = basis.inv().apply(p+q.apply(local)-chest)/rig.scale
    out[rig.index[name],'scale'] = np.ones((len(t),3))
    push,follow,turn = move
    cycle = clip in LOOPS
    carry = (0.,.55,1.)[LOOPS.index(clip)] if cycle else 0.
    sway = np.sin(tau*t-.32) if cycle else turn
    if key=='brook':
        adjust(rig,out,name,34.-76*carry-21*push+4*sway,-8+7*sway,33+9*carry+8*turn,True)
    elif key=='ember':
        adjust(rig,out,name,12+5*follow,5*sway,-29+9*carry-5*turn,True)
    else:
        adjust(rig,out,name,6+9*carry-8*follow,-5*sway,14+6*push+5*turn,True)


def loose_ends(rig,out,t,clip,move):
    key = rig.key
    push,follow,turn = move
    cycle = clip in LOOPS
    i = LOOPS.index(clip) if cycle else 0
    u = tau*(t-.25)
    run = (.32,.73,1.)[i] if cycle else 0.
    slow = window(t,.21,.61,.68,1) if not cycle else 0*t
    brake = clip=='Stop'
    for name in rig.joints:
        part = name.split('.')[0]
        side = -1 if name.endswith('.R') else 1
        stage = re.search(r'(\d+)$',name)
        tier = int(stage[1]) if stage else 1
        delay = .31+.28*tier
        sway = np.sin(u-delay)*run
        bob = np.sin(2*u-delay)*run
        if part=='Tail':
            g = .21 if key=='mouse' else 1.
            height = {'moss':15.,'ember':9.,'volt':6.,'frost':5.}.get(key,4.)
            pitch = height*(.47*run+.37*bob+(1.5*follow-.52*slow if brake else .11*push))
            yaw = (17 if key in ('ember','moss') else 10)*sway-21*turn
            if key=='ember' and brake:
                yaw += 21*follow-11*slow
            adjust(rig,out,name,g*pitch,g*yaw,g*(-6*sway+6*turn))
        elif part in ('Ear','EarBase','EarTip'):
            fold = (19 if key=='frost' else 7)*run**2
            overshoot = (15 if key=='frost' else 6)*(follow-.49*slow) if brake else 0.
            adjust(rig,out,name,-fold+overshoot+4.6*bob,1.8*side*sway,side*(3*bob+4*follow))
        elif part=='Plume':
            open_wing = (-18 if key=='gale' else -12)*run+23*push*brake
            outside = np.maximum(0.,-side*turn)*21
            adjust(rig,out,name,7*bob+6*push,side*(open_wing+outside),side*(4*sway+5*bob))
        elif re.match(r'^(Hair|Braid|Ribbon|Ahoge|Curl|Cape|Cord|Hood|Satchel|Robin|Kitten)',part):
            amp = 1. if tier<2 else 1.36
            if part.startswith('Cape'):
                amp *= 1.23
            if part.startswith(('Hair','Braid')) and tier>=3:
                amp *= .56
            back = -1. if key in ('eve','mio') and part.startswith('Braid') else 1.
            drag = (2.1*run+1.4*bob+2.3*push-2.1*follow+1.6*slow)
            if key=='serenna' and part=='Robin':
                drag = -.9*bob+.8*turn
            adjust(rig,out,name,back*amp*drag,amp*(.64*sway-1.8*turn),amp*(1.14*sway-3.3*turn+side*.64*bob))
        elif part.startswith('Skirt') and name.endswith(('.F','.FL','.FR')):
            # The front panel follows the leading knee. Its return fold
            # bends the opposite way, with less travel on the outer pleats.
            drape = (1. if name.endswith('.F') else .46)*(-1 if tier==1 else .44)
            adjust(rig,out,name,drape*(2.6*run+3.1*follow+2.5*push))
        elif part=='Keepsake' and key not in ('brook','ember','dune'):
            adjust(rig,out,name,3*bob+2.5*turn,4*sway+3*follow,3*turn)


def upper(rig,out,t,clip,move):
    k = rig.key
    s = STYLES[k]
    cycle = clip in LOOPS
    i = LOOPS.index(clip) if cycle else 0
    push,follow,turn = move
    u = tau*(t-.25)
    weight = (.45,.82,1.)[i] if cycle else 0.
    nod = np.sin(2*u-.51)*weight
    twist = np.sin(u-.47)*weight
    sway = np.cos(u-.24)*weight
    lean = s.lean*(.19,.87,1.43)[i] if cycle else (
        8.4*push if clip=='Start' else -s.brake*push+4.1*follow if clip=='Stop' else 3.1*push)
    advance = weight*weight if cycle else 0.
    look = np.sign(turn)*window(t,0,.15,.26,.75)
    glance = 2.4*np.sin(u-.39)*weight if k=='aster' else 0.
    if k=='aster' and clip=='Stop':
        glance = -13*follow
    if k=='verna':
        twist += 1.28*weight
    # Chest and pelvis counter-rotate. Keep a rider's horizon quiet while
    # the hands follow their own equipment.
    adjust(rig,out,'Spine',.6*lean+.81*nod,-s.hips*twist+7*turn,1.62*sway-4.6*turn,True)
    adjust(rig,out,'Chest',.4*lean+.61*nod,-s.hips*.92*twist+8*turn,1.45*sway-4.6*turn,True)
    adjust(rig,out,'Neck',-.31*lean,1.1*twist,-1.04*sway,True)
    back = -.47 if 'Neck' in rig.index else -.69
    adjust(rig,out,'Head',back*lean-.82*nod,2.1*twist+glance+12*look,-1.12*sway+2.4*turn,True)
    for side,sign in [('L',1),('R',-1)]:
        suffix = '.'+side
        delay = np.sin(u-.87)*weight
        beat = sign*delay
        loaded = (k in ('ember','volt','frost','moss') and sign==1 or
                  k in ('brook','dune','aban','mio','serenna') and sign==-1 or k=='milu')
        swing = (.22 if loaded else 1.)*s.wave
        adjust(rig,out,'UpperArm'+suffix,swing*(-5.2*beat+6.2*turn*sign-7*push),
               2.7*sign*turn,sign*(2.2*advance+3.8*abs(turn)))
        adjust(rig,out,'Forearm'+suffix,-swing*(6*advance+3.3*beat+5*follow),0,sign*2*turn)
    if k=='frog':
        spring = np.cos(u-.45)*weight if clip=='Sprint' else nod
        for hand in ('.L','.R'):
            adjust(rig,out,'UpperArm'+hand,8.1*spring-14*push+5*follow)
            adjust(rig,out,'Hand'+hand,5.6*nod+9*push)
    elif k=='mouse':
        adjust(rig,out,'Clavicle.R',-3*advance,0,4*turn)
        adjust(rig,out,'Clavicle.L',-3*advance,0,-4*turn)
    elif k=='aban':
        adjust(rig,out,'Forearm.R',-11+8*advance-12*follow,8*advance,-7+3*turn)
        adjust(rig,out,'Hand.R',-4.1*weight+9*follow,9*advance,-4*sway)
        adjust(rig,out,'Head',-4.5*push,3*follow)
    elif k=='ember':
        adjust(rig,out,'Forearm.L',-3.6*weight,-8*advance,-2.6*advance)
    elif k=='brook':
        adjust(rig,out,'UpperArm.R',12*advance,-3*weight,-5.2*weight)
    elif k=='volt':
        adjust(rig,out,'Forearm.R',-8.2*weight,-2.3*sway,7*weight)
    elif k=='dune':
        adjust(rig,out,'Chest',3.2*advance-3.8*follow,1.7*twist)
    elif k=='sunny':
        adjust(rig,out,'UpperArm.L',-6*twist,0,4*sway)
    elif k=='eve':
        adjust(rig,out,'Forearm.L',-7.3*advance,6*advance,-7.2*advance)
    elif k=='peach':
        adjust(rig,out,'Hand.L',-9*delay,12*sway,12*advance-8*follow)
        adjust(rig,out,'Hand.R',6*delay,-10*twist,-9*advance+6*follow)
    elif k=='shiori':
        adjust(rig,out,'Forearm.R',-6.5*weight,-2*advance,5*weight)
        adjust(rig,out,'Hand.R',8*follow,1.8*nod)
    elif k=='mio':
        adjust(rig,out,'Umbrella',-3.6*advance-3*follow+1.3*twist,5*turn,-5.1*advance-1.7*nod)
    elif k=='milu':
        adjust(rig,out,'Head',3.5*weight-7*follow)
    elif k=='serenna':
        adjust(rig,out,'Forearm.R',-4.4*advance,2.3*twist,2*follow)
        adjust(rig,out,'Head',0,-3.7*weight)
    loose_ends(rig,out,t,clip,move)
    hold(rig,out,t,clip,move)


def overhang(rig,out,t,clip):
    """An umbrella turns about the grip. Long pleats open at the knee.
    Keep the lowest weighted vertices above the plane even outside Babylon.
    """
    if rig.key not in ('serenna','mio'):
        return
    if not hasattr(rig,'tips'):
        rig.tips = {}
        for mesh in rig.gltf['meshes']:
            for p in mesh['primitives']:
                attrs = p['attributes']
                j = array(rig.gltf,rig.blob,attrs['JOINTS_0'])
                w = array(rig.gltf,rig.blob,attrs['WEIGHTS_0'])
                v = array(rig.gltf,rig.blob,attrs['POSITION'])*rig.scale
                for index,name in enumerate(rig.joints):
                    if name!='Umbrella' and not (rig.key=='serenna' and name.startswith(('Cape2','Skirt2'))):
                        continue
                    pts = v[((j==index)&(w>0)).any(axis=1)&(v[:,1]<.105)]
                    if len(pts):
                        rig.tips.setdefault(name,[]).append(pts-rig.at[name])
    for name,samples in rig.tips.items():
        prop = name=='Umbrella'
        offset = np.vstack(samples)
        p,q = rig.fk(out,name,len(t))
        # World direction of the fold. The ferrule always goes backwards
        # even when directly below the wrist, so it cannot flip across her.
        radial = np.array([0.,0.,-1.]) if prop else np.mean(offset,axis=0)
        radial[1] = 0
        radial /= np.linalg.norm(radial)
        verts = (q*rig.basis[name].inv()).as_matrix()@offset.T
        height = -verts[:,1]
        reach = radial@verts
        allowed = p[:,1,None]-(.034 if prop else .008)
        length = np.hypot(height,reach)
        theta = np.arccos(np.clip(allowed/length,-1.,1.))-np.arctan2(reach,height)
        theta[length<allowed] = 0.
        theta = np.clip(theta.max(axis=1),0.,.56 if prop else .29)
        # Close softly over adjacent samples and avoid a hard corner when
        # a boot takes over from the other foot.
        mode = 'wrap' if clip in LOOPS else 'nearest'
        curve = theta[:-1] if mode=='wrap' else theta
        curve[:] = np.maximum(curve,gaussian_filter1d(maximum_filter1d(curve,5,mode=mode),1.3,mode=mode))
        if mode=='wrap':
            theta[-1] = theta[0]
        axis = np.cross(radial,[0.,1.,0.])
        turn = Rot.from_rotvec(theta[:,None]*axis)
        local = Rot.from_quat(out[rig.index[name],'rotation'])
        out[rig.index[name],'rotation'] = (local*q.inv()*turn*q).as_quat()


def make(rig,clip):
    loop = clip in LOOPS
    t = np.linspace(0.,1.,(81 if clip=='Sprint' else 65) if loop else 25)
    push = 0*t if loop else window(t,0,.24,.34,1.)
    follow = 0*t if loop else window(t,.11,.44,.52,1.)
    turn = push*(1 if clip=='TurnL' else -1 if clip=='TurnR' else 0)
    move = push,follow,turn
    if rig.key=='egg':
        out = rig.sample(rig.source['Idle'],0*t)
        contacts = shell(rig,out,t,clip,move)
    else:
        out = gesture(rig,t,clip)
        contacts = plant(rig,out,t,clip,STYLES[rig.key],move)
        upper(rig,out,t,clip,move)
        overhang(rig,out,t,clip)
    if loop:
        for values in out.values():
            values[-1] = values[0]
        length = DISTANCES[rig.key][LOOPS.index(clip)]
        seconds = (.86 if rig.human else .78) if clip=='Walk' else length/(3.15 if clip=='Run' else 5.25)
    else:
        length = 0.
        seconds = {'Start':.18,'Stop':.30,'TurnL':.26,'TurnR':.26}[clip]
    return seconds,out,dict(stride=length,loop=loop,contacts=contacts)

