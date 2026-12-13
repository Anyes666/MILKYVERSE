"""Fifth Bowl. Author in rig-rest coordinates, +Y up and +Z forward.
Hand targets are in the unbent rib-cage frame. Hold both ankles in world space.
"""
from functools import lru_cache
from math import cos, pi, sin
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.spatial.transform import Rotation

FPS = 40
LENGTHS = dict(Drive=60, Greet=54, Knock=26, Offer=46, Taste=80)
SIDES = (('L', 1), ('R', -1))
CAST = {'frog': '奶蛙', 'mouse': '阿鼠', 'egg': '奶蛋', 'aban': '阿斑'}


def title(actor, clip):
    return 'GreetEar' if actor == 'mouse' and clip == 'Greet' else clip


@lru_cache(None)
def interpolant(points):
    times, values = zip(*points)
    # Flat bookends keep the first and last pose still, including the soup loop.
    return PchipInterpolator([times[0]-1, *times, times[-1]+1], [values[0], *values, values[-1]])


def curve(f, *points):
    return interpolant(points)(np.clip(f, points[0][0], points[-1][0]))


def turn(x=0, y=0, z=0):
    return Rotation.from_euler('xyz', (x,y,z), degrees=True)


def unit(v):
    return v / np.linalg.norm(v)


def aim(u, v):
    """Minimal twist, in the original joint's parent space."""
    a, b = unit(u), unit(v)
    return Rotation.from_quat([*np.cross(a,b), 1 + a@b])


def bend(start, middle, end, target, pole):
    """Two rigid links, constrained to the plane containing the guide point."""
    upper, lower = middle-start, end-middle
    a, b = np.linalg.norm(upper), np.linalg.norm(lower)
    axis = unit(target-start)
    d = np.clip(np.linalg.norm(target-start), abs(a-b)+.0001, a+b-.0001)
    x = (a*a-b*b+d*d)/(2*d)
    guide = pole-start
    elbow = axis*x + unit(guide-axis*(guide@axis)) * np.sqrt(max(0,a*a-x*x))
    first = aim(upper, elbow)
    second = aim(first.apply(lower), axis*d-elbow)*first
    return first, second


# x y z at wrist, inward swing of clavicle, elbow guide xyz, and palm pitch / yaw / roll.
# ABAN's sign-negative hand carries a permanent magnifying glass. Keep it outside the cheek.
POSES = {
'frog': {
    'wheel': (.202,.575,.352,24, .34,.46,.17, -22,-16,6),
    'balance': (.369,.634,.247,10, .39,.54,.07, -10,21,4),
    'open': (.385,.496,.187,6, .36,.47,.03, -9,14,4),
    'tap': (.175,.493,.27,19, .33,.47,.14, -7,-11,-6),
    'wave': (.315,.861,.165,5, .38,.63,.10, -49,32,-28),
    'fan': (.451,.723,.145,3, .39,.58,.07, -42,41,-20),
    'cup': (.138,.532,.304,24, .316,.45,.18, -14,-11,-4),
    'give': (.14,.637,.371,37, .25,.464,.23, -27,-16,-6),
    'sip': (.125,.749,.302,32, .29,.61,.25, -48,-17,-17),
},
'mouse': {
    'wheel': (.187,.466,.28,33, .316,.35,.20, -55,-30,-8),
    'balance': (.353,.505,.116,4, .32,.373,.069, -34,0,32),
    'open': (.349,.389,.109,8, .337,.36,.035, -33,0,19),
    'tap': (.183,.368,.167,21, .31,.35,.14, -47,-40,-9),
    'wave': (.288,.627,.142,14, .365,.5,.097, -95,3,94),
    'fan': (.383,.523,.071,3, .317,.39,.082, -78,0,69),
    'cup': (.135,.413,.247,37, .30,.36,.14, -53,-30,-21),
    'give': (.098,.506,.306,51, .27,.37,.22, -76,-24,-21),
    'sip': (.111,.592,.274,45, .297,.43,.25, -78,-30,-22),
},
'aban': {
    'wheel': (.298,.537,.304,32, .44,.44,.15, -44,-26,1),
    'balance': (.45,.595,.173,12, .43,.47,.069, -31,0,13),
    'open': (.438,.445,.127,9, .431,.428,.046, -12,0,7),
    'tap': (.281,.458,.252,30, .448,.44,.11, -32,-30,-12),
    'wave': (.368,.754,.126,10, .43,.595,.086, -52,6,62),
    'fan': (.469,.637,.118,10, .43,.52,.082, -47,11,34),
    'cup': (.259,.506,.304,36, .436,.44,.20, -47,-27,-24),
    'give': (.155,.655,.401,50, .373,.44,.22, -70,-30,-22),
    'sip': (.179,.658,.382,50, .39,.49,.238, -81,-26,-12),
    'lens': (.374,.501,.195,18, .459,.421,.08, -6,-12,4),
    'look': (.330,.575,.281,24, .427,.453,.143, -12,-22,9),
    'chime': (.388,.405,.116,14, .442,.437,.09, 9,7,-8),
}
}


class Performer:
    def __init__(self, asset, actor):
        self.a, self.actor = asset, actor
        self.size = 3 if actor == 'aban' else 1
        rest = asset.world(asset.t, asset.q, asset.s)
        self.point = {k:rest[i,:3,3]/self.size for k,i in asset.names.items()}
        self.ground = asset.sole(asset.t, asset.q, asset.s)

    def pose(self, clip, f):
        a, actor = self.a, self.actor
        xyz, quat, scale = a.t.copy(), a.q.copy(), a.s.copy()
        morph = {}
        def rotate(bone, r):
            i, b = a.names[bone], a.axes[bone]
            quat[i] = (Rotation.from_quat(a.q[i])*b.inv()*r*b).as_quat()
        body, expression = self.beat(clip, f)
        down, shift, bow, look, lean, nod, pan, tilt = body
        blink, smile, gaze, flick, tail = expression
        if actor == 'egg':
            # Its broad, flat contact patch belongs to Body. Bend *above* it.
            scale[a.names['Belly']] *= [1+down*.76,1-down*2.8,1+down*.76]
            rotate('Belly', turn(bow*.71, look, lean-shift*155))
            rotate('Head', turn(nod*.79, pan, tilt))
        else:
            hips = np.array((shift,-down,-.0013*bow))
            xyz[a.names['Hips']] += self.size * a.axes['Root'].inv().apply(hips)
            rotate('Spine', turn(bow*.57,look*.39,lean*.61))
            rotate('Chest', turn(bow*.43,look*.61,lean*.39))
            rotate('Head', turn(nod,pan,tilt))
            for side,sg in SIDES:
                thigh, shin, foot = [key+'.'+side for key in ('Thigh','Shin','Foot')]
                hip,knee,ankle = (self.point[k] for k in (thigh,shin,foot))
                first, second = bend(hip,knee,ankle,ankle-hips,knee+np.array((sg*.005,0,.030))*down/.036)
                rotate(thigh,first)
                rotate(shin,first.inv()*second)
                rotate(foot,second.inv())
                self.hand(clip, f, side, sg, rotate)
        if actor == 'mouse':
            rotate('Jaw',turn(5*smile))
            for j in range(1,7):
                lag = f-(1.65 if clip in ('Knock','Offer') else 1.9)*j
                delay = self.beat(clip, lag)[1][4]
                rotate('Tail.%02d'%j,turn(1.8*abs(delay),delay*(7.3+.6*j),1.2*delay))
        for side,sg in SIDES:
            if actor == 'aban':
                break
            lid = blink
            if clip == 'Greet' and actor == 'frog' and side=='R' and 15<f<34:
                lid = max(lid, curve(f,(15,0),(18,1),(23,1),(27,0)))
            if actor == 'frog':
                for key,pitch,roll in [('UpperLid.',66.6,-36.75),('LowerLid.',-55.37,30.54)]:
                    rotate(key+side, Rotation.from_rotvec([pitch*lid,0,sg*roll*lid],degrees=True))
            else:
                morph['Blink.'+side] = lid
                morph[('BlinkArc.' if actor=='egg' else 'LidArc.')+side] = 4*lid*(1-lid)
            if actor == 'mouse':
                lagged = self.beat(clip, f-(3 if sg==1 else 5))[1][3]
                rotate('EarBase.'+side,turn(16*flick,sg*4*flick,sg*8*lagged))
                rotate('EarTip.'+side,turn(11*lagged,0,sg*4*lagged))
            if actor == 'egg':
                morph.update(SmileOpen=max(0,smile),MouthO=max(0,-smile))
            eye = ('Gaze.' if actor=='egg' else 'Eye.')+side
            rotate(eye,turn(gaze*(1-lid),pan*.20*(1-lid)))
            if actor in ('egg','mouse'):
                # Lids and eyes use different influences. Recess the cornea while covered.
                xyz[a.names[eye]] += a.axes['Head'].inv().apply([0,0,-.009*lid**3])
        xyz[a.names['Root'],1] -= self.ground
        return xyz, quat, scale, morph

    def hand(self, clip, f, side, sg, rotate):
        actor = self.actor
        clav,upper,lower,palm = [key+'.'+side for key in ('Clavicle','UpperArm','Forearm','Hand')]
        pivot,start,elbow,wrist = (self.point[k] for k in (clav,upper,lower,palm))
        mirror = np.array([sg,1,1])
        rest = (*np.round(wrist*mirror,7),0,*np.round(elbow*mirror,7),0,0,0)
        # The original relaxed hand lies partly inside the belly. Open it just off the surface.
        if actor == 'frog':
            rest = (.232,.448,.237,10,.291,.49,.101,0,0,0)
        elif actor == 'aban':
            rest = (.369,.403,.043,4,.391,.48,-.018,0,0,0)
        def path(*keys):
            return curve(f,*[(time, rest if name=='rest' else POSES[actor][name]) for time,name in keys])
        lens = actor == 'aban' and side == 'R'
        if clip == 'Drive':
            t = 2*pi*f/LENGTHS[clip]
            lead = sg == (-1 if actor=='mouse' else 1)
            p = np.array(POSES[actor]['lens' if lens else 'wheel' if lead else 'balance'])
            p[:3] += [.021*sg*sin(t-.6), .014*cos(2*t-.9)+.022*sg*sin(t), .012*sin(t+.4)]
            p[7] += 7*cos(2*t-.9)
        elif clip == 'Greet':
            if lens:
                p = path((0,'rest'),(9,'chime'),(23,'look'),(34,'lens'),(42,'chime'),(54,'rest'))
            elif actor == 'aban':
                p = path((0,'rest'),(7,'open'),(18,'cup'),(30,'cup'),(40,'open'),(54,'rest'))
            elif actor == 'mouse':
                p = (path((0,'rest'),(7,'open'),(13,'wave'),(21,'fan'),(29,'wave'),(37,'balance'),(48,'rest'))
                     if sg<0 else path((0,'rest'),(9,'open'),(17,'balance'),(23,'wave'),(33,'fan'),(40,'open'),(51,'rest')))
            else:
                p = (path((0,'rest'),(6,'open'),(15,'wave'),(22,'fan'),(29,'wave'),(37,'fan'),(42,'balance'),(54,'rest'))
                     if sg>0 else path((0,'rest'),(8,'tap'),(19,'open'),(31,'balance'),(41,'open'),(54,'rest')))
        elif clip == 'Knock':
            if lens:
                p = path((0,'rest'),(3,'lens'),(6,'chime'),(12,'look'),(19,'lens'),(26,'rest'))
            else:
                echo = actor=='mouse' and sg>0
                p = path((0,'rest'),(3,'open'),(6,'tap'),(10,'open' if echo else 'wheel'),
                         (13,'tap' if echo else 'wheel'),(18,'open'),(26,'rest'))
        elif clip == 'Offer':
            if lens:
                p = path((0,'rest'),(10,'look'),(23,'chime'),(32,'chime'),(46,'rest'))
            else:
                p = path((0,'rest'),(5,'open'),(13,'cup'),(22,'give'),(29,'give'),(36,'cup'),(41,'open'),(46,'rest'))
        else:
            if lens:
                p = path((0,'chime'),(12,'look'),(25,'lens'),(40,'chime'),(62,'lens'),(80,'chime'))
            else:
                p = path((0,'cup'),(9,'give'),(19,'sip'),(26,'sip'),(33,'give'),(41,'cup'),
                         (52,'open' if actor!='mouse' else 'balance'),(61,'balance' if actor=='frog' else 'open'),(73,'cup'),(80,'cup'))
        shoulder = turn(0,-sg*p[3])
        delta = pivot+shoulder.apply(start-pivot)-start
        first,second = bend(start,elbow,wrist,p[:3]*mirror-delta,p[4:7]*mirror-delta)
        rotate(clav,shoulder)
        arm = shoulder.inv()*first
        forearm = first.inv()*second
        rotate(upper,arm)
        rotate(lower,forearm)
        rotate(palm,second.inv()*turn(p[7],sg*p[8],sg*p[9]))
        if actor != 'mouse':
            for helper,r in [('Shoulder',arm),('Elbow',forearm)]:
                key = helper+('Flex.' if actor=='frog' else 'Support.')+side
                rotate(key,Rotation.from_rotvec(.5*r.as_rotvec()))
        if actor == 'frog':
            curl = (6+4*sin(f*pi/15)) if clip=='Drive' else -p[7]*.28
            if clip=='Greet': curl=0
            for digit in ('Thumb','Index','Middle','Little'):
                rotate(digit+'.'+side,turn(-curl if digit!='Thumb' else curl*.45))

    def beat(self, clip, f):
        """Hips drop / sway, trunk xyz, head xyz; eyelids, smile, gaze, ears and tail."""
        who = self.actor
        if clip == 'Drive':
            phase = {'frog':0,'egg':.26,'mouse':-.5,'aban':.8}[who]
            t = 2*pi*f/60 + phase
            sway, bump = sin(t), cos(2*t)
            drop,pitch = {'frog':(.031,12),'mouse':(.024,16),'egg':(.038,11),'aban':(.025,8)}[who]
            body = (drop*(1+.34*bump),.018*sway,pitch+3*cos(2*t-.4),6*sin(t+.33),
                    -5*sway,-pitch*.85-3*cos(2*t-.96),-3*sin(t-.27),3*sin(t-.8))
            blink = curve(f,(39,0),(42,1),(45,0))
            return body,(blink,.32+.18*sway,-1,1.02+.38*cos(2*t-.43),.82*sin(t-.62))
        if clip == 'Greet':
            if who == 'aban':
                body = curve(f,(0,NEUTRAL),(7,(.009,-.01,-6,-7,3,-3,5,-5)),
                             (19,(.031,.017,20,10,-3,7,-6,4)),(26,(.032,.013,19,10,-4,1,-4,3)),
                             (36,(.004,-.004,-4,-3,1,-6,1,-6)),(44,(.007,.002,1,0,0,1,0,1)),(54,NEUTRAL))
            elif who == 'frog':
                body = curve(f,(0,NEUTRAL),(6,(.03,.009,9,6,-3,4,-4,2)),
                             (15,(.001,-.022,-6,-11,7,-2,9,5)),(23,(.012,-.014,-1,-5,4,1,4,3)),
                             (30,(.002,-.024,-5,-10,6,-4,9,5)),(41,(.013,.003,4,3,-2,-3,0,-4)),(54,NEUTRAL))
            elif who == 'mouse':
                body = curve(f,(0,NEUTRAL),(6,(.032,-.012,11,-9,3,-2,7,1)),
                             (14,(.003,.018,-4,11,-6,-6,-6,-5)),(23,(.012,-.024,2,-8,8,-1,8,3)),
                             (31,(.002,.022,-5,9,-6,-2,-6,-4)),(41,(.019,-.005,6,-2,2,4,1,3)),(54,NEUTRAL))
            else:
                body = curve(f,(0,NEUTRAL),(8,(.063,0,14,4,-4,4,-3,4)),
                             (16,(-.022,0,-8,-9,14,-3,2,6)),(23,(.028,0,1,1,4,2,2,3)),
                             (32,(-.011,0,-6,10,-11,2,-6,-8)),(41,(.026,0,12,2,0,9,0,0)),(54,NEUTRAL))
            blink = curve(f,(3,0),(6,1),(9,0),(37,0),(40,1),(43,0))
            return body,(blink,curve(f,(0,0),(6,-.36),(16,.85),(35,.72),(47,0)),body[5]*.27,
                         curve(f,(0,0),(6,1.2),(13,-1.1),(19,.7),(23,-.72),(30,.87),(37,-.63),(47,0)),
                         curve(f,(0,0),(8,-.82),(16,.92),(25,-1),(33,.53),(41,0)))
        if clip == 'Knock':
            yaw = {'frog':1,'mouse':-1,'egg':-.65,'aban':1.35}[who]
            body = curve(f,(0,NEUTRAL),(3,(.004,-.011,-8,-8,5,-6,4,-3)),
                         (6,(.038,.009,13,7,-4,4,-4,3)),(8,(.027,.013,8,6,-4,8,-5,2)),
                         (12,(.000,-.009,-7,-4,3,-6,3,-4)),(18,(.011,.001,2,2,0,-2,0,1)),(26,NEUTRAL))
            body[[1,3,4,6,7]] *= yaw
            if who=='egg':
                body[[0,2,5]] *= 1.6
            elif who=='mouse':
                body[0] += curve(f,(10,0),(13,.02),(17,0))
                body[5] += curve(f,(10,0),(13,9),(17,0))
            return body,(curve(f,(4,0),(6,1),(9,0)),curve(f,(0,0),(5,-.68),(11,.5),(24,0)),body[2]*.25,
                         curve(f,(0,0),(4,-.65),(8,1.3),(12,-1),(17,.5),(21,0)),
                         curve(f,(0,0),(5,-.58),(11,1),(15,0)))
        if clip == 'Offer':
            # Eyes go down to the fruit before the ribs turn. Look back up during the hold.
            body = curve(f,(0,NEUTRAL),(6,(.012,-.009,-4,-4,3,7,3,4)),
                         (12,(.023,-.011,6,-3,4,10,5,1)),(22,(.028,.008,19,3,-2,-8,-2,-4)),
                         (29,(.024,.012,16,5,-3,-17,-3,-6)),(38,(.01,.003,5,2,0,-4,-2,1)),(46,NEUTRAL))
            body[[1,3,4,6,7]] *= {'frog':1,'mouse':-1,'egg':-1.25,'aban':1.7}[who]
            if who=='egg':
                body[0] *= 1.7
            if who=='aban':
                body[2] *= .78
            return body,(curve(f,(12,0),(15,1),(18,0)),curve(f,(0,0),(9,-.31),(28,.52),(45,0)),
                         curve(f,(0,0),(8,4),(16,3),(24,-3),(36,-1),(46,0)),
                         curve(f,(0,0),(14,-.42),(22,.6),(28,-.52),(39,0)),
                         curve(f,(0,0),(11,-.8),(24,.62),(35,0)))
        # Taste. Two sips, a moment to swallow, then show the others how good it was.
        body = curve(f,(0,NEUTRAL),(9,(.015,-.008,8,-4,1,9,2,-3)),
                     (18,(.021,-.01,10,-2,2,11,2,0)),(22,(.013,-.01,7,0,2,4,1,1)),
                     (26,(.019,-.008,9,0,2,9,0,0)),(34,(.004,0,-4,1,0,-7,-1,0)),
                     (42,(.029,0,7,2,0,6,-1,0)),(53,(.002,.019,-9,10,-6,-9,-3,-6)),
                     (62,(.012,-.01,-2,-9,3,-3,3,6)),(73,NEUTRAL),(80,NEUTRAL))
        body[[1,3,4,6,7]] *= {'frog':1,'mouse':-1,'egg':1.5,'aban':-.78}[who]
        if who=='egg':
            body[0] *= 2
            body[0] -= curve(f,(43,0),(53,.03),(61,0))
        if who=='aban':
            body[5] *= .67
        return body,(curve(f,(12,0),(16,1),(27,1),(31,0),(47,0),(51,1),(57,1),(62,0)),
                     curve(f,(0,0),(16,-.68),(24,-.8),(35,0),(44,0),(54,.86),(68,0)),
                     curve(f,(0,0),(10,3),(24,2),(33,0)),
                     curve(f,(0,0),(13,.61),(27,-.51),(41,.92),(51,-1),(61,.51),(70,0)),
                     curve(f,(0,0),(18,.54),(33,-.62),(46,.45),(55,-.88),(65,0)))


NEUTRAL = (0,)*8
