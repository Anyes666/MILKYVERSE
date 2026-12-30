"""Author eight looping idle performances and their spell poses against the common bind pose.
Hands are solved in chest space in metres. Only the baked rotations go to the browser.
"""
from functools import lru_cache
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as R
from travellers import SOURCE
# The last three values guide the elbow to the outside of the coat or toward the hips.
# Left side is positive X, right is mirrored. Palm target, then elbow guide.
POSES={
    'low':(.253,.331,.101, .255,.482,.03),
    'loose':(.281,.350,.145, .279,.506,.067),
    'hip':(.195,.425,.163, .309,.509,.025),
    'bow':(.083,.444,.225, .240,.483,.097),
    'pocket':(.118,.394,.198, .246,.475,.052),
    'ribbon':(.104,.527,.222, .245,.503,.102),
    'heart':(.084,.575,.226, .236,.514,.116),
    'cradle':(.157,.463,.235, .255,.494,.089),
    'float':(.178,.516,.229, .257,.510,.104),
    'chin':(.144,.616,.248, .244,.522,.144),
    'beckon':(.304,.573,.217, .301,.540,.104),
    'point':(.368,.513,.210, .305,.570,.099),
    'wide':(.389,.418,.105, .295,.529,.033),
    'offer':(.116,.481,.288, .243,.518,.129),
    'tool':(.212,.505,.221, .270,.505,.058),
    'beat':(.182,.409,.259, .254,.498,.102),
    'guard':(.271,.435,.226, .296,.526,.066),
    'lift':(.322,.660,.214, .295,.558,.105),
    'pour':(.208,.377,.213, .263,.476,.093),
    'push':(.181,.546,.316, .236,.537,.145),
    'arc':(.409,.570,.195, .298,.582,.121),
}
# Paired poses at rest, then at the gesture's apex, head tilt at rest, change, chest rotation,
# and the start and duration within the shared four-second idle.
ROLES={
    'ember':(('guard','ribbon'),('lift','beckon'),(-2,4,4),(-4,-14,5),(0,-6,-1),.13,.63),
    'brook':(('low','guard'),('loose','point'),(-1,-4,-3),(4,15,-2),(-2,5,1),.31,.56),
    'gale':(('guard','hip'),('point','wide'),(-5,7,-3),(-5,11,-4),(-2,7,2),.08,.50),
    'moss':(('pocket','bow'),('offer','offer'),(3,-2,4),(-8,4,-9),(4,-3,1),.18,.70),
    'volt':(('beckon','low'),('tool','point'),(-3,5,-7),(6,-12,9),(0,-8,-4),.27,.46),
    'frost':(('float','cradle'),('beckon','float'),(3,3,6),(4,-12,-6),(3,3,-2),.12,.73),
    'dune':(('low','guard'),('beat','beckon'),(4,-7,0),(-8,12,1),(-2,6,0),.32,.53),
    'luna':(('wide','loose'),('beckon','wide'),(-5,1,-4),(-4,9,6),(-2,4,3),.09,.82),
}
# Analytic skeleton centres and authored mid-palm of the continuous sleeve.
shoulder=np.array([.182,.625,.026])
arm=np.array([.070,-.125,.056])
fore=np.array([-.061,-.083,.150])
@lru_cache(None)
def solve(key):
    goal=np.array(POSES[key])
    def loss(vec):
        r=R.from_rotvec(vec[:3])
        elbow=shoulder+r.apply(arm)
        palm=elbow+(r*R.from_rotvec(vec[3:])).apply(fore)
        return np.r_[palm-goal[:3],.24*(elbow-goal[3:]),.016*vec[:3],.012*vec[3:]]
    fit=least_squares(loss,np.zeros(6),bounds=(-1.24,1.24),ftol=1e-9)
    if not fit.success or np.linalg.norm(fit.fun[:3])>.035:
        raise ValueError((key,fit.fun[:3]))
    return np.degrees(fit.x)
def idle(k,anim):
    if anim['name']!='Idle':return {}
    first,accent,look,turn,lean,at,duration=ROLES[k]
    tracks={ch['target']['node']:anim['samplers'][ch['sampler']] for ch in anim['channels']
            if ch['target']['path']=='rotation'}
    out={}
    def add(name,rv):
        i=SOURCE.names[name]
        base=R.from_quat(SOURCE.read(tracks[i]['output']))
        axis=SOURCE.axes[name]
        assert len(base)==len(rv)
        q=(base*axis.inv()*R.from_rotvec(np.radians(rv))*axis).as_quat()
        assert np.allclose(q[0],q[-1],atol=2e-5)
        out[i]=q
    t=np.linspace(0,1,len(SOURCE.read(tracks[SOURCE.names['Head']]['input'])))[:,None]
    def swoop(offset):
        return np.sin(np.pi*np.clip((t-at-offset)/duration,0,1))**2
    a=t*2*np.pi
    breath=np.sin(a)
    wave=swoop(0)
    add('Head',look+swoop(-.05)*turn+np.concatenate((1.4*np.sin(2*a),1.3*np.sin(a+.9),1.6*breath),axis=1))
    add('Chest',lean*(.56+.44*swoop(-.025))+breath*[.85,1.08,.72])
    for side,sign,idx in [('L',1,0),('R',-1,1)]:
        start=solve(first[idx]);end=solve(accent[idx])
        mix=swoop(idx*.021)
        pose=(start+mix*(end-start))*[1,sign,sign,1,sign,sign]
        swing=np.sin(2*a+sign*.68)
        upper=pose[:,:3]+breath*[1.4,sign*.67,sign*1.14]
        elbow=pose[:,3:]+swing*[1,sign*.55,sign*.57]
        if k=='ember' and idx==1:elbow+=np.sin(a*5)*wave*[6,-9,10]
        if k=='volt':elbow+=np.sin(a*4)*[3.7,sign*3,sign*1.3]
        if k=='luna':upper+=np.sin(a+sign*.82)*[2,sign*2,sign*6]
        if k=='dune' and idx==1:elbow+=np.sin(a*5)*wave*[9,0,-4]
        add('UpperArm.'+side,upper);add('Forearm.'+side,elbow)
    return out

# Running counterposes, hand restraint factors, forward lean and shoulder sway.
# Keep the foot and pelvis keys intact: the game plants those in world space.
TRAVEL={
    'ember':('tool','loose', .81,.31,  6,5),
    'brook':('low','guard', .31,.52,   8,6),
    'gale': ('loose','wide', .47,.52, 11,4),
    'moss': ('hip','beat', .51,.44,    5,5),
    'volt': ('tool','low', .68,.29,    7,7),
    'frost':('cradle','loose', .51,.53,5,4),
    'dune': ('beat','guard', .55,.80,  9,3),
    'luna': ('beckon','wide', .77,.71, 4,6),
}


def travel(k,anim):
    if anim['name']!='Walk':return {}
    left,right,wl,wr,tilt,sway=TRAVEL[k]
    out={}
    for ch in anim['channels']:
        i=ch['target']['node']
        name=SOURCE.nodes[i]['name']
        if ch['target']['path']!='rotation' or name.split('.')[0] not in ('Chest','Head','UpperArm','Forearm'):
            continue
        axis=SOURCE.axes[name]
        bind=R.from_quat(SOURCE.q[i])
        base=R.from_quat(SOURCE.read(anim['samplers'][ch['sampler']]['output']))
        authored=(axis*bind.inv()*base*axis.inv()).as_rotvec(degrees=True)
        t=np.linspace(0,2*np.pi,len(authored))[:,None]
        stride=np.sin(t+.15)
        bounce=np.cos(2*t)
        if name=='Chest':
            pose=authored+np.column_stack([tilt+.95*bounce,-.4*sway*stride,.57*sway*np.cos(t)])
        elif name=='Head':
            pose=authored+np.column_stack([-.71*tilt-.98*bounce,.25*sway*stride,-.42*sway*np.cos(t)])
        else:
            sign=1 if name.endswith('.L') else -1
            accent,w=(left,wl) if sign==1 else (right,wr)
            upper=name.startswith('UpperArm')
            ready=solve(accent).reshape(2,3)[int(not upper)]*[1,sign,sign]
            # Keep the lantern handle and hammer upright while the free arm
            # follows the opposing thigh and the elbow lags the shoulder.
            arc=np.cos(t-(.04 if upper else .42))
            pose=authored*(1-w)+ready*w
            pose+=arc*[(5.7 if upper else -4.8)*sign*(1-w*.58),1.6,1.1]
            pose+=bounce*[1.6,-.48*sign,sign*.9]
            if not upper:pose[:,0]-=7.6*(1-w)
        out[i]=(bind*axis.inv()*R.from_rotvec(np.radians(pose))*axis).as_quat()
        assert np.allclose(out[i][0],out[i][-1],atol=2e-5)
    return out


# Impact pose for a regular skill, the build-up and release of the burst, and its follow-through.
# Distinct silhouette and torso twist, with the same 3/17 and 13/38 game hit timings.
SPELLS={
    'ember':(('point','hip'),('guard','ribbon'),('lift','lift'),('arc','arc'),(3,10,-6)),
    'brook':(('bow','bow'),('arc','point'),('offer','offer'),('wide','wide'),(-6,-3,3)),
    'gale':(('arc','ribbon'),('guard','heart'),('wide','lift'),('point','arc'),(-7,-14,-5)),
    'moss':(('offer','tool'),('pour','pour'),('chin','chin'),('offer','offer'),(7,3,-3)),
    'volt':(('beckon','push'),('beat','heart'),('lift','point'),('beat','lift'),(2,-12,7)),
    'frost':(('push','push'),('ribbon','bow'),('point','point'),('bow','ribbon'),(-2,1,2)),
    'dune':(('guard','point'),('lift','lift'),('pour','wide'),('guard','tool'),(13,-4,4)),
    'luna':(('lift','heart'),('ribbon','chin'),('arc','lift'),('wide','arc'),(-8,5,-6)),
}
def spell(k,anim):
    burst=anim['name']=='BellyChorus'
    if not burst and anim['name']!='BubbleSpit':return {}
    count,hit=(39,13) if burst else (18,3)
    ready=ROLES[k][0]
    cast,warm,peak,echo,turn=SPELLS[k]
    frames=np.arange(count)[:,None]
    def line(keys):
        result=np.zeros((count,len(keys[0][1])))
        for (a,x),(b,y) in zip(keys,keys[1:]):
            mask=(frames[:,0]>=a)&(frames[:,0]<=b)
            u=(frames[mask]-a)/(b-a)
            result[mask]=np.array(x)+(np.array(y)-x)*(u*u*(3-2*u))
        return result
    out={}
    def bind(name,rv):
        i=SOURCE.names[name];axis=SOURCE.axes[name]
        out[i]=(R.from_quat(SOURCE.q[i])*axis.inv()*R.from_rotvec(np.radians(rv))*axis).as_quat()
    effect=np.array(turn)
    if not burst:effect=effect*.78
    start=np.array(ROLES[k][4])*.56
    torso=line([(0,start),(6,-effect*.48),(hit,effect),(24,effect*.38),(38,start)] if burst else
               [(0,start),(hit,effect),(8,effect*.45),(17,start)])
    bind('Chest',torso)
    bind('Head',np.array(ROLES[k][2])*.58+torso*[.32,-.54,-.37])
    for idx,side,sign in [(0,'L',1),(1,'R',-1)]:
        poses=([(0,ready),(7,warm),(hit,peak),(24,echo),(31,echo),(38,ready)] if burst else
               [(0,ready),(hit,cast),(6,cast),(11,echo if k=='brook' else ready),(17,ready)])
        curve=line([(f,solve(pair[idx])) for f,pair in poses])*[1,sign,sign,1,sign,sign]
        if burst:
            flutter=np.sin(np.pi*np.clip((frames-13)/20,0,1))**2
            curve[:,3:]+=np.sin((frames-hit)*(.87 if k in ('dune','volt') else .37)+idx)*flutter*[7,sign*3,sign*3]
        bind('UpperArm.'+side,curve[:,:3]);bind('Forearm.'+side,curve[:,3:])
    return out
