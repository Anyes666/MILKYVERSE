"""Per-rig foot placement, heel recovery and support on the actual shoe mesh.

All world-space points here are in metres. Only local TRS curves go into the
GLB. The skinned creature stays in place, looking down its positive Z.
"""
from dataclasses import dataclass
from math import pi, tau
import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.spatial import ConvexHull
from scipy.spatial.transform import Rotation as Rot

from gltf_tracks import array, DISTANCES, LOOPS


@dataclass(frozen=True)
class Style:
    lean: float        # torso pitch on the run
    transfer: float    # side-to-side motion in mm
    hips: float        # pelvic yaw
    spring: float      # knee drive and flight
    width: float       # lateral foot displacement in mm
    seat: float        # relative flex of the support leg
    wave: float        # upper-arm amplitude
    brake: float       # counter pitch
    swing: float       # forward bias of the free foot


STYLES = {
    'frog':   Style( 7.5, 29, 4.8,1.16,  2,1.00,.97,14,.02),
    'mouse':  Style(10.7, 15, 4.1, .88, -7,1.02,1.13,10,.12),
    'aban':   Style( 5.4, 17, 3.6, .81, -3, .88,.72, 7,.08),
    'ember':  Style( 6.1, 18, 3.8, .96, -6, .93,.64, 8,.07),
    'brook':  Style( 8.9, 26, 6.1, .87, 11,1.10,.69,12,.05),
    'gale':   Style(11.4, 10, 4.7, .76,-15, .78,.88, 7,.16),
    'moss':   Style( 8.2, 23, 5.4,1.22, -5, .81,1.06,12,.12),
    'volt':   Style( 5.1, 13, 3.4, .72,-13, .92,.52, 6,.04),
    'frost':  Style( 7.6, 21, 4.2,1.17,  2, .92,.93, 9,.13),
    'dune':   Style( 9.2, 24, 5.9, .82, 14,1.37,.57,15,.03),
    'luna':   Style( 4.6, 12, 3.2, .66, -9, .76,.65, 5,.14),
    'sunny':  Style( 8.8, 23, 4.5,1.11, -8, .90,1.04,12,.13),
    'eve':    Style( 8.5, 17, 4.2, .91, -1, .85,.85, 8,.05),
    'verna':  Style(10.6, 16, 5.1, .94,-10, .94,.85,11,.06),
    'peach':  Style( 7.5, 19, 4.6, .96, -5,1.03,.88, 9,.08),
    'aster':  Style(11.4, 16, 5.2, .91, -3,1.10,.97,12,.15),
    'shiori': Style( 9.6, 19, 4.0, .98, -2, .96,.78,10,.12),
    'mio':    Style( 8.1, 17, 4.3, .86,-10, .94,.73, 8,.06),
    'milu':   Style( 9.5, 16, 3.2, .88,  2, .97,.45, 7,.09),
    'serenna':Style( 6.1, 14, 3.1, .82,  0, .90,.61, 6,.03),
}


def smooth(a):
    x = np.clip(a,0,1)
    return x*x*(3-2*x)


def window(t,a,b,c,d):
    return smooth((t-a)/(b-a))*smooth((d-t)/(d-c))


def xyz(x,y,z):
    return np.stack(np.broadcast_arrays(x,y,z),axis=-1)


def angles(x,y,z):
    return Rot.from_euler('xyz',xyz(x,y,z),degrees=True)


def unit(v):
    return v / np.linalg.norm(v,axis=-1,keepdims=True)


def arc(a,b):
    a,b = unit(a),unit(b)
    return Rot.from_quat(np.column_stack([np.cross(a,b),1+(a*b).sum(axis=-1)]))


def solve(rig,out,side,hip,pelvis,target,shoe,splay):
    # The original rigs include Blender-oriented joints and straight Y-down
    # joints. Solve from the original world vectors, including their twists.
    suffix = '.'+side
    thigh,shin,foot = [s+suffix for s in ('Thigh','Shin','Foot')]
    upper = rig.at[shin]-rig.at[thigh]
    lower = rig.at[foot]-rig.at[shin]
    a,b = np.linalg.norm(upper),np.linalg.norm(lower)
    delta = target-hip
    ray = unit(delta)
    pole = np.array([splay,0.,1.])
    pole = unit(pole-ray*(ray@pole)[:,None])
    d = np.linalg.norm(delta,axis=1)
    along = (a*a-b*b+d*d)/(2*d)
    knee = ray*along[:,None]+pole*np.sqrt(np.maximum(0.,a*a-along**2))[:,None]
    top = arc(upper,knee)*rig.basis[thigh]
    calf = arc(lower,delta-knee)*rig.basis[shin]
    out[rig.index[thigh],'rotation'] = (pelvis.inv()*top).as_quat()
    out[rig.index[shin],'rotation'] = (top.inv()*calf).as_quat()
    out[rig.index[foot],'rotation'] = (calf.inv()*shoe*rig.basis[foot]).as_quat()
    for extra in ('Toe'+suffix,'Knee'+suffix):
        if extra in rig.index:
            # Toe geometry and the sole now rotate as one rigid surface.
            # The knee sleeve covers the inside of the bend.
            q = Rot.from_quat(rig.bind(extra,'rotation'))
            if extra.startswith('Knee') and rig.parents[extra]==thigh:
                swing = top.inv()*calf*rig.basis[shin].inv()*rig.basis[thigh]
                q = Rot.from_rotvec(.44*swing.as_rotvec())*q
            out[rig.index[extra],'rotation'] = np.broadcast_to(q.as_quat(),(len(d),4)).copy()


def swing_curve(t,style,key,i,leg,side):
    length = DISTANCES[key][i]
    frog = key=='frog' and i==2
    center = .25 if side=='L' else (.285 if frog else .75)
    # Half stance is constrained by anatomy. For a walk both feet must be
    # on the ground at the exchange, even on a short-legged animal.
    h = .26 if i==0 else min((.26,.148,.113)[i],leg*(.43+.02*style.spring)/length)
    u = (t-center+.5)%1.-.5
    x = np.abs(u)
    f = np.clip(((u+1)%1-h)/(1-2*h),0.,1.)
    # Constant world velocity at landing. Taper the reverse motion over a
    # short interval so a fast swing never asks the knee to stretch.
    stop = min((.5-h)*.29,.13*leg/length)
    lim = (h+.5*stop)*length
    back = np.where(x<h+stop,length*(x-np.maximum(x-h,0)**2/(2*stop)),
                    lim*np.cos(np.pi*.5*(x-h-stop)/(.5-h-stop)))
    arc = np.sin(pi*f)**2
    dz = -np.sign(u)*back+leg*style.swing*arc
    lift = leg*style.spring*(.107,.222,.286)[i]*np.sin(pi*f**.84)**2
    if frog:
        lift = .153*np.sin(pi*f)**2
    if key=='sunny':
        lift *= 1.12
    roll = (13.,31.,39.)[i]*(.65 if leg<.41 else 1)
    if key=='moss':
        roll *= 1.22
    pitch = roll*window(f,0,.21,.26,.67)-(7. if key=='sunny' else 4.5)*window(f,.53,.77,.8,1.)
    yaw = (3.5 if key=='sunny' else 1.6)*arc
    lateral = (style.width + (7 if i==0 else -4*i) + (13 if key=='sunny' else 5)*arc)*.001
    return dz,lift,pitch,yaw,lateral,(center,h)


def plant(rig,out,t,clip,style,move):
    loops = clip in LOOPS
    i = LOOPS.index(clip) if loops else 0
    hip = rig.at['Hips']
    leg = sum(np.linalg.norm(rig.at[b+'.L']-rig.at[a+'.L']) for a,b in [('Thigh','Shin'),('Shin','Foot')])
    if loops:
        c = tau*(t-.25)
        side = np.cos(c-.12)
        sprint_hop = rig.key=='frog' and i==2
        if sprint_hop:
            side *= .31
        twist = style.hips*(.75,1.,1.13)[i]*np.sin(c-.2)
        # Short legs have much more flex already in the bind pose.
        load = np.cos(c if sprint_hop else 2*c)
        height = (rig.at['Thigh.L'][1]-rig.at['Foot.L'][1])
        drop = (1.-height/leg)
        flex = (.045-.021*load,.064+.041*load,.075+.056*load)[i]*style.seat
        dy = leg*(.36*drop-flex)
        dx = style.transfer*.001*side*(1.,.71,.46)[i]
        dy += ((0,.020,.036)[i]*style.spring)*np.maximum(0.,-load)**1.5
        if sprint_hop:
            dy += .068*np.maximum(0.,-load)
        roll = -side*(1.6 if rig.human else 2.6)
    else:
        push,follow,turn = move
        twist = 5.4*turn
        dx = style.transfer*.001*(turn+.53*push if clip=='Start' else turn-.35*follow)
        dy = -leg*(.049*push+.021*follow)*style.seat
        roll = 1.9*turn
    shift = xyz(dx,dy,0.)
    out[rig.index['Hips'],'translation'] = np.tile(rig.bind('Hips','translation'),(len(t),1))
    pelvis = angles(0,twist,roll)*rig.basis['Hips']
    out[rig.index['Hips'],'rotation'] = (rig.basis['Root'].inv()*pelvis).as_quat()
    out[rig.index['Root'],'rotation'] = np.tile(rig.bind('Root','rotation'),(len(t),1))
    targets,contacts = [],{}
    for s,sign in [('L',1),('R',-1)]:
        if loops:
            dz,lift,pitch,yaw,width,contact = swing_curve(t,style,rig.key,i,leg,s)
            contacts[s] = dict(center=contact[0],halfWidth=round(float(contact[1]),6))
        else:
            # One shoe always carries weight. The other places a short
            # recovery step, so exported standalone pivots also work in Unity.
            push,follow,turn = move
            if clip=='Start':
                dz = -sign*.144*leg*smooth(t)
                lift = .112*leg*smooth(t) if sign<0 else 0.*t
            elif clip=='Stop':
                dz = sign*leg*.125*push
                lift = .087*leg*follow if sign<0 else 0.*t
            else:
                dz = -sign*leg*.119*turn
                lift = .080*leg*follow if (s=='L')==(clip=='TurnL') else 0.*t
            pitch = lift/leg*58
            yaw = (7. if rig.key=='sunny' else 3.)*push + sign*6*turn
            width = .009*push
        pitch *= min(1.,leg/.46)
        foot = rig.at['Foot.'+s]
        sole = rig.soles[s]-foot
        shoe = angles(pitch,sign*yaw,0.)
        contact_height = -np.min(shoe.as_matrix()[:,1,:]@sole.T,axis=1)+.002
        target = xyz(foot[0]+sign*width,contact_height+lift,foot[2]+dz)
        socket = hip+pelvis.apply(rig.bind('Thigh.'+s,'translation'))*rig.scale
        distance = sum(np.linalg.norm(rig.at[b+'.'+s]-rig.at[a+'.'+s]) for a,b in [('Thigh','Shin'),('Shin','Foot')])
        diff = target-socket-shift
        allowed = np.sqrt(np.maximum(.0001,(distance*.992)**2-diff[:,0]**2-diff[:,2]**2))
        max_height = target[:,1]+allowed-socket[:,1]
        extra = shift[:,1]-max_height
        shift[:,1] -= np.maximum(extra,0.)+np.maximum(.011-abs(extra),0.)**2/.044
        targets.append((s,sign,socket,target,shoe))
    # A per-frame minimum alone can insert little extra bounces as the
    # forward heel replaces the toe. Fit a smooth two-beat wave beneath
    # that envelope, preserving the extension margin on both shoes.
    if loops:
        y = shift[:-1,1]
        if rig.human:
            amplitude = min((.046,.044,.073)[i],leg*(.099,.095,.162)[i])*style.spring
            wave = (.5*load[:-1] if i==0 else -.5*load[:-1])*amplitude
            y[:] = wave+np.min(y-wave)
        else:
            filtered = gaussian_filter1d(y,2.05,mode='wrap')
            y[:] = filtered-np.max(filtered-y)
        shift[-1] = shift[0]
    out[rig.index['Root'],'translation'] = shift/rig.scale
    for s,sign,socket,target,shoe in targets:
        solve(rig,out,s,socket+shift,pelvis,target,shoe,sign*(.099 if rig.human else .16))
    return contacts


def shell(rig,out,t,clip,move):
    # The mantle and eye rims also participate in the support hull.
    if not hasattr(rig,'hull'):
        v = np.vstack([array(rig.gltf,rig.blob,p['attributes']['POSITION']) for m in rig.gltf['meshes']
                       for p in m['primitives']])*rig.scale
        rig.hull = v[ConvexHull(v).vertices].astype(float)
    points = rig.hull
    center = np.array([0.,.71,0.])
    u = tau*t
    if clip=='Sprint':
        # Constant distance along a rolling ellipse requires variable angular
        # velocity. Compute its support function over one physical revolution.
        theta = np.linspace(0,tau,721)
        radius = -np.min((points[:,1]-center[1])*np.cos(theta[:,None])-
                         points[:,2]*np.sin(theta[:,None]),axis=1)
        dist = np.r_[0,np.cumsum((radius[1:]+radius[:-1])*pi/720)]
        assert abs(dist[-1]-DISTANCES['egg'][2])<.001
        q = Rot.from_euler('x',np.interp(t*dist[-1],dist,theta))
        lift = 0.
    elif clip in LOOPS:
        walk = clip=='Walk'
        q = angles((2 if walk else 10)-3*np.cos(2*u),2.3*np.cos(u),(-8 if walk else -5.1)*np.sin(u))
        lift = 0. if walk else .099*np.maximum(0.,np.cos(2*u))**1.55
    else:
        push,follow,turn = move
        pitch = (14*push if clip=='Start' else -16*push+11*follow if clip=='Stop' else 3.2*push)
        q = angles(pitch,12*turn,-9*turn+3*follow)
        lift = .015*follow
    for k in rig.joints:
        out[rig.index[k],'rotation'] = np.tile(rig.bind(k,'rotation'),(len(t),1))
        out[rig.index[k],'scale'] = np.ones((len(t),3))
        out[rig.index[k],'translation'] = np.tile(rig.bind(k,'translation'),(len(t),1))
    p = center-q.apply(center)
    p[:,1] = -np.min(q.as_matrix()[:,1,:]@points.T,axis=1)+.002+lift
    out[rig.index['Root'],'translation'] = p/rig.scale
    out[rig.index['Root'],'rotation'] = (q*rig.basis['Root']).as_quat()
    return {}

