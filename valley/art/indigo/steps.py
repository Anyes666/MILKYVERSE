"""Indigo's pleated skort, knee socks and court shoes. All distances in SCULPT pixels."""

from math import pi

import numpy as np
from scipy.interpolate import CubicSpline, PchipInterpolator


def _unit(v):
    return v / np.linalg.norm(v, axis=-1, keepdims=True)


def _smooth(x, lo, hi):
    t = np.clip((x-lo)/(hi-lo), 0., 1.)
    return t*t*(3-2*t)


def _cloth_legs(side, p):
    r = p[:, 2]
    hip = 1 - _smooth(r, 1080, 1196)
    knee = _smooth(r, 1186, 1255)*(1-hip)
    ankle = _smooth(r, 1357, 1417)
    return {'Pelvis': hip, 'Thigh'+side: 1-hip-knee, 'Shin'+side: knee-ankle, 'Foot'+side: ankle}


def _hem(p):
    x, d, r = p.T
    # Cloth bones follow the thighs with limited flexion. Keeping the pelvis
    # contribution here keeps the far side from flipping on a high step.
    swing = np.clip((r+12*(x/210)**4-1091)/71.,0.,1.)*(.52+.48*_smooth(d,-91,80))
    left = _smooth(x, -61, 61)
    return {'Pelvis': 1.-swing, 'Skirt.L': left*swing, 'Skirt.R': (1-left)*swing}


def skirt_pose(angle_forward_in_degrees, angle_out_in_degrees, side_sign):
    """Local translation in source pixels, rotation in exported XYZ degrees.

    Keep the upper pleats tucked in the waistband. The hem swings away first,
    then lifts over the knee during the last part of a climbing or sitting pose.
    """
    a = float(np.clip(angle_forward_in_degrees, -38, 64))
    b = float(np.clip(angle_out_in_degrees, -12, 26))
    up, back = max(0.,a)/64., max(0.,-a)/32.
    shift = (side_sign*12.*max(0.,b)/26., 32*up**1.65-27*back**1.2, -55*up**3.9)
    return shift, (-min(.39*a,24.), 0., .38*b*side_sign)


def _grid(m, name, points, colors, bind, surface='cloth', loop=True, reverse=False,
          caps=False, normals=None, around=False):
    """Sweep a grid. Ring tangent follows the path tangent in the cross product."""
    p = np.asarray(points, dtype=float)
    rows, cols = p.shape[:2]
    idx = np.arange(rows*cols).reshape(rows, cols)
    n = rows if around else rows-1
    k = cols if loop else cols-1
    a = idx[:n,:k].ravel()
    b = np.roll(idx,-1,axis=0)[:n,:k].ravel()
    c = np.roll(idx,(-1,-1),axis=(0,1))[:n,:k].ravel()
    e = np.roll(idx,-1,axis=1)[:n,:k].ravel()
    f = np.vstack((np.column_stack((a,b,c)), np.column_stack((a,c,e))))
    rgb = np.broadcast_to(colors,p.shape).reshape(-1,3)
    p = p.reshape(-1,3)
    if caps:
        centers = np.array([p[idx[i]].mean(axis=0) for i in (0,-1)])
        crgb = np.array([rgb[idx[i]].mean(axis=0) for i in (0,-1)])
        for i, end in enumerate((idx[0],idx[-1,::-1])):
            f = np.vstack((f, np.column_stack((end,np.roll(end,-1),np.full(cols,len(p)+i)))))
        p = np.vstack((p,centers))
        rgb = np.vstack((rgb,crgb))
    if reverse:
        f = f[:,::-1].copy()
    if normals is None:
        # Corner angles keep narrow bevels and non-uniform sample spacing from
        # distorting the highlight across the larger adjacent faces.
        t = p[f]
        edges = _unit(np.roll(t,-1,axis=1)-t)
        prev = -np.roll(edges,1,axis=1)
        fn = _unit(np.cross(edges[:,0],prev[:,0]))
        angles = np.arccos(np.clip((edges*prev).sum(axis=-1), -1., 1.))
        normals = np.zeros_like(p)
        np.add.at(normals, f, fn[:,None]*angles[:,:,None])
        normals = _unit(normals)
        # The rolled hem is almost a hairpin in the fold valleys. Limit its
        # smooth normals to the hemisphere of every face touching a vertex.
        for _ in range(12):
            dot = np.einsum('ijk,ik->ij', normals[f],fn)
            tri,corner = np.where(dot < .01)
            if not len(tri):
                break
            vertex = f[tri,corner]
            np.add.at(normals,vertex,(.012-dot[tri,corner,None])*fn[tri])
            normals[vertex] = _unit(normals[vertex])
    m.add('steps_'+name, p, f, np.clip(rgb,0,255), bind(p) if callable(bind) else bind,
          surface=surface, normals=normals.reshape(-1,3))


def _skort(m):
    # Wide box pleats, with a short return into the valley between the panels.
    folds = 20
    profile = np.array([
        (0.,-9,.68), (.063,-8.2,.76), (.078,-2.1,.90), (.117,0.,1.01),
        (.46,1.1,1.035), (.868,.35,1.), (.922,-1.4,.95), (.934,-7.1,.81)])
    offset, tuck, shade = np.tile(profile, (folds,1)).T
    phi = (np.arange(len(offset))//len(profile) + offset - .5) * (2*pi/folds)
    sx, cd = np.sin(phi), np.cos(phi)
    dusk = np.array([39,46,90])
    blue = np.array([69,108,252])
    # The stripe shares the actual fold topology, including its underturn.
    rows = [
        (1069, 176, 119, .13, dusk*.75),
        (1095, 190, 133, .52, dusk*.76),
        (1116, 197, 141, .83, dusk*.97),
        (1138, 203, 147, .95, dusk),
        (1139, 203.3, 147.3, .95, blue*.98),
        (1146.5, 205, 149, 1, blue),
        (1147.5, 205.3, 149.3, 1, dusk*.91),
        (1161.5, 208, 152, 1, dusk),
        (1164, 207.6, 151.8, 1, dusk*.93),
        (1165, 205.4, 149.7, 1, dusk*.79),
        (1163, 201, 146, 1, dusk*.63),
        (1146, 191, 136, .56, dusk*.57),
        (1120, 157, 101, .07, dusk*.51)]
    p, col = [], []
    for r, w, h, amount, color in rows:
        scallop = -15*sx**4 + 1.1*np.cos(phi*2.) + .5*np.sin(phi*5.) + .11*tuck
        y = r + scallop*np.clip((r-1085)/55,0.,1.)
        p.append(np.column_stack(((w+amount*tuck)*sx, -3+(h+amount*tuck)*cd,y)))
        col.append(shade[:,None]*color)
    _grid(m, 'pleated_skirt', p, col, _hem, caps=True)

    # Opaque sports shorts with a closed yoke and independent hemmed legs.
    t = np.arange(24)*2*pi/24
    yoke = [(1030,138,83),(1060,151,92),(1097,149,84),(1118,132,74),(1130,97,61)]
    p = [np.column_stack((w*np.sin(t),h*np.cos(t),np.full_like(t,r))) for r,w,h in yoke]
    _grid(m, 'shorts_yoke', p, (25,31,62), 'Pelvis', caps=True)


def _leg(m, s, side):
    def weight(p):
        return _cloth_legs(side, p)

    def shell(name, rings, color, n=24, skin=False, ribbed=False):
        t = np.arange(n)*2*pi/n
        # Rib crests have a wide face with a narrow channel between each pair.
        groove = np.zeros_like(t)
        if ribbed:
            groove[::3] = 1.
        p, rgb = [], []
        for r, x, d, w, h, level in rings:
            depth = groove*(.86 if r < 1248 else .54)
            xrow = s*x + (w-depth)*np.sin(t)
            drow = d + (h-depth)*np.cos(t)
            yrow = r + (4.3*np.cos(t)-1.5*np.sin(t)*s)*_smooth(r,1195,1214)
            p.append(np.column_stack((xrow,drow,yrow)))
            base = np.array(color)
            if skin:
                base = base + (np.array([255,214,195])-base)*_smooth(abs(r-1194),6,35)
            rgb.append(base * level * (1-groove[:,None]*.105))
        _grid(m,name+side,p,rgb,weight,'skin' if skin else 'cloth',caps=True)

    shell('shorts', [
        (1060,83,0,65,71,.91),(1095,85,1,69,78,1.),
        (1137,88,5,66,71,1.),(1142,88,5,66.4,71.4,1.1),
        (1145,88,5,66,70,1.),(1146,88,5,59,65,.92)
    ], (26,33,69), n=20)
    shell('leg', [
        (1133,88,5,54,58,.85),(1143,88,5,61,65,.89),(1156,89,6,62,66,.94),
        (1171,89,6,60,64,.97),(1195,90,7,57,59,1.),
        (1211,91,7,54.7,55,1.),(1219,91,7,53.8,54,.98),
        (1228,91,7,51,52,.94),(1241,91,6,49,49,.94)
    ], (255,231,215), skin=True)
    shell('knee_socks', [
        (1217,91,7,52,52,.69),(1216,91,7,55,56,.88),
        (1219,91,7,56.7,57.7,1.06),(1226,91,6,57,58,1.02),
        (1241,92,3,57,58,1.),(1244,92,3,56,57,.83),
        (1246,92,3,56.3,57.3,1.),(1266,93,0,56,57,1.),
        (1291,94,-1,54.5,55,.99),(1328,94,-2,49.5,51,.98),
        (1360,93,-2,45.8,47,.98),(1383,92,-1,44,45,.91),
        (1416,92,0,42,43,.8)
    ], (46,50,87), n=84, ribbed=True)


def _tube(m, name, ctrl, width, color, weight, samples, ring=7,
          flat=1., normal=(0.,1.,-.65), surface='cloth', taper=1.):
    """Round-edged woven laces and narrow piping following a spatial spline."""
    ctrl = np.array(ctrl, float)
    u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(ctrl,axis=0),axis=1))]
    curve = CubicSpline(u,ctrl,bc_type='natural')
    a = np.linspace(0,u[-1],samples)
    center = curve(a)
    tangent = _unit(curve(a,1))
    # Parallel transport from the middle avoids a half twist where the
    # lace dives into an eyelet and becomes parallel to its surface normal.
    mid = len(a)//2
    across = np.empty_like(tangent)
    across[mid] = _unit(np.cross(normal, tangent[mid]))
    for step in (-1,1):
        for j in range(mid+step, -1 if step<0 else len(a), step):
            b = tangent[j-step] + tangent[j]
            prev = across[j-step]
            across[j] = _unit(prev - b * (2*np.dot(b,prev)/np.dot(b,b)))
    up = np.cross(tangent, across)
    t = 2*pi*np.arange(ring)/ring
    radius = width*np.interp(a/u[-1],[0,.21,.75,1.],[taper,1.,1.,taper])
    p = (center[:,None,:] + radius[:,None,None] * (
        across[:,None,:]*np.cos(t)[None,:,None] + up[:,None,:]*flat*np.sin(t)[None,:,None]))
    _grid(m,name,p,color,weight,surface,reverse=True,caps=True)


def _sole(m, x, side, weight):
    outline = np.array([
        (0,149), (21,147), (39,140), (52,128), (61,110), (65,86), (66,59), (65,30),
        (64,0), (63,-24), (59,-41), (51,-55), (38,-64), (20,-68), (0,-69)],float)
    u, d = np.vstack((outline,outline[-2:0:-1]*[-1,1])).T
    rows = [
        (1467,.910,(195,198,220)),(1468,.974,(238,238,248)),
        (1470,.997,(250,250,255)),(1476,1.,(249,248,255)),
        (1478,.991,(215,216,233)),(1479,.984,(195,198,223)),
        (1480,1.,(243,242,255)),(1483,1.007,(253,251,255)),
        (1498,1.003,(241,240,251)),(1502,.991,(238,238,251)),
        (1505,.966,(219,221,241)),(1506,.943,(184,186,213)),
        (1507,.922,(138,148,196)),(1508,.888,(155,160,198)),
        (1508,.754,(178,181,212)),(1507,.728,(145,151,189))]
    p, rgb = [], []
    for r, scale, color in rows:
        lift = 1.8*_smooth(d,101,150)**2 + _smooth(-d,45,69)
        p.append(np.column_stack((x+u*scale, 40+(d-40)*scale, r-lift)))
        rgb.append([color])
    _grid(m,'rubber'+side,p,rgb,weight,'satin',caps=True)
    # Shallow curved bars are flush with the outsole rim on the support plane.
    for j,(center,w) in enumerate([(-23,30),(-3,39),(17,42),(38,42),
                                    (59,43),(80,40),(100,33)]):
        t = np.linspace(-1.,1.,6)
        p, rgb = [], []
        for q,h,tone in [(-6.,1506.,.82),(-4.,1508.,1.),(4.,1508.,1.),(6.,1506.,.82)]:
            p.append(np.column_stack((x+w*t,center+q+7*(.5-abs(t)),h-2*t**8)))
            rgb.append([np.array([151,163,208])*tone])
        _grid(m,'tread_'+str(j)+side,p,rgb,weight,'satin',loop=False,reverse=True)


def _shoe(m, s, side):
    x = s*92

    def weight(p):
        toe = _smooth(p[:,1], 59, 115)
        return {'Foot'+side: 1.-toe, 'Toe'+side: toe}

    _sole(m,x,side,weight)
    white = np.array([249,248,255])
    blue = np.array([56,94,242])
    # Measured longitudinal sections. The front section narrows into the white
    # shell toe. The slight step in the seam turns back into the blue vamp.
    sections = np.array([
        (-66,5,45),(-64,17,68),(-60,29,80),(-54,39,89),(-44,49,92),
        (-30,56,90),(-16,58.7,86),(0,59,84),(17,59,85),(32,59,85),
        (45,59.3,82),(53,59.3,76),(67,60,63),(79,60.7,56),(91,60,50),
        (96,59,47.5),(98,58.1,46.2),(100,55.5,43.4),(102,54.5,43.),
        (114,50,41),(125,44.5,37.),(135,36.,31.),(142,25,22),
        (145,15,14),(146.5,6,7)])
    profile = PchipInterpolator(sections[:,0],sections[:,1:],axis=0)
    bottom = 1475.
    t = np.linspace(-pi/2, pi/2, 21)
    def exponent(d):
        return .54+.3*_smooth(d,33,78)
    p, rgb = [], []
    for d,w,h in sections:
        expo = exponent(d)
        u = w * np.sign(t) * np.abs(np.sin(t))**expo
        r = bottom - h*np.cos(t)**expo
        p.append(np.column_stack((x+u,np.full_like(t,d),r)))
        c = blue if d<98 else (np.array([31,56,171]) if d==98 else white)
        rgb.append([c*(.93 if d==100 else 1.)])
    _grid(m,'vamp'+side,p,rgb,weight,'satin',caps=True)

    def shell_at(sign, d, r, relief=0.):
        w, h = np.moveaxis(profile(d), -1, 0)
        expo = exponent(d)
        u = w * np.maximum(0, 1.-((bottom-r)/h)**(2/expo))**(expo/2)
        return np.array([x+sign*(u+relief),d,r])

    def height(u,d):
        w,h = profile(d).T
        e = exponent(d)
        return bottom-h*(1.-(u/w)**(2/e))**(e/2)

    # Raised white inlay on either quarter. Coordinates are knit to the actual
    # curved side wall, so the tips touch the toe seam and heel counter.
    # The cup wraps all the way around the back with no vertical split.
    p, rgb = [], []
    t = np.linspace(-1,1,21)
    for r,angle,w,h,tone in [(1401,.14,55,49,.74), (1405,.43,57,52,.88),
                              (1412,.72,58,53,1.05), (1422,1.,60,54,1.),
                              (1440,1.34,61,54,.97),(1462,1.56,62,54,.96),
                              (1473,1.62,62,54,.93)]:
        a = angle*t
        inset = _smooth(abs(t),.86,1.)
        p.append(np.column_stack((x+(w-4*inset)*np.sin(a),
                                  -13-(h-4*inset)*np.cos(a),np.full_like(a,r))))
        rgb.append(blue*tone*(1.-.16*inset[:,None]))
    _grid(m,'counter'+side,p,rgb,weight,'satin',loop=False,reverse=True)
    t = np.linspace(-.95,.95,9)
    edge = np.column_stack((x+59*np.sin(t),-13-(52.6+2*t*t)*np.cos(t),1406+17*t**2))
    _tube(m,'heel_join'+side,edge,.95,blue*.82,weight,13,5,
          normal=(0.,-1.,0.),surface='satin',taper=.65)
    for sign, suffix in ((1,'a'),(-1,'b')):
        edge = np.array([
            (-29,1441,1447),(-22,1442,1454),(-13,1443,1457),(0,1442,1460),
            (14,1442,1465),(23,1443,1471),(35,1446,1473),(46,1451,1473),
            (54,1458,1473),(59,1467,1473),(60,1471,1473)])
        p, rgb = [],[]
        for d,top,bot in edge:
            p.append([shell_at(sign,d,top+(bot-top)*a,relief-4*_smooth(-d,16,29))
                      for a,relief in ((0,-.55),(.055,1.65),(.21,2.2),(.64,2.4),
                                       (.94,1.7),(1.,-.65))])
            rgb.append(white[None,:]*np.array([.74,.98,1.,1.,.95,.74])[:,None])
        _grid(m,'swoop_'+suffix+side,p,rgb,weight,'satin',loop=False,reverse=sign<0)

        for number, seam in enumerate([[(68,1429),(70,1447),(72,1459),(74,1470)],
                                       [(25,1394),(39,1407),(60,1422),(80,1432),(98,1436)]]):
            ctrl = [shell_at(sign,d,r,.5) for d,r in seam]
            _tube(m,'panel_join_'+str(number)+suffix+side,ctrl,1.2,blue*.78,
                  weight,9,5,normal=(sign,0.,0.),surface='satin')

        # Three pairs of reinforced eyelets, directly sampled on the upper.
        a = np.arange(10)*2*pi/10
        for j, d0 in enumerate((50,69,89)):
            p, rgb = [], []
            for radius, offset, level in [(3.8,1.6,.48),(5.3,2.2,.69),
                                          (7.2,1.7,1.21),(8.,-.9,.83)]:
                u = 36.5 + radius*np.cos(a)
                d = d0 + .76*radius*np.sin(a)
                p.append(np.column_stack((x+sign*u,d,height(u,d)-offset)))
                rgb.append([blue * level])
            _grid(m,'eyelet_'+str(j)+suffix+side,p,rgb,weight,'satin',reverse=sign>0)

    # A continuous rolled collar dips in the middle on both sides. It is
    # thicker behind the ankle than at the tongue.
    t = 2*pi*np.arange(32)/32
    p = []
    for a in np.arange(10)*2*pi/10:
        w = 49.+8.3*np.cos(a)
        h = 52.+8.7*np.cos(a)
        y = 1387+20*np.sin(t)**2 + 3*np.cos(t) + 12.5*np.sin(a)
        p.append(np.column_stack((x+w*np.sin(t),-3+h*np.cos(t),y)))
    _grid(m,'padded_collar'+side,p,white,weight,'satin',around=True)

    # Broad padded tongue, running underneath the laces into the toe box.
    t = np.arange(18)*2*pi/18
    p, rgb = [], []
    for r,d,w,h,level in [(1356,42,14,3,1.03),(1358,42,26,5,1.07),
                          (1363,43,34,7,1.04),(1372,44,37,9,1.),
                          (1385,50,38,10,1.),(1397,58,39,11,.98),
                          (1408,71,40,10,.94),(1418,83,41,10,.96),
                          (1427,91,40,7,.92),(1436,91,39,6,.8)]:
        p.append(np.column_stack((x+w*np.sin(t), d+h*np.cos(t)-9*(w/40)**2*np.sin(t)**2,
                                  r+4*(w/40)**2*np.sin(t)**2)))
        rgb.append([blue*level])
    _grid(m,'tongue'+side,p,rgb,weight,'satin',caps=True)
    _laces(m,x,side,weight)


def _laces(m,x,side,weight):
    lace = np.array([249,248,255])
    def cord(name,ctrl,width,count,flat=.77,taper=.84):
        _tube(m,'lace_'+name+side,np.array(ctrl)+[x,0,0],width,lace,weight,count,
              ring=7,flat=flat,taper=taper)

    cord('toe',[(-36,82,1438),(-35,92,1430),(-24,96,1424),(0,99,1421),
                (24,96,1424),(35,92,1430),(36,82,1438)],5.35,14)
    for i,sg in enumerate((-1,1)):
        def mirror(points):
            return np.array(points)*[sg,1.,1.]
        cord('cross_'+str(i),mirror([
            (36,64,1426),(36,76,1416),(26,83,1414),(0,86+i*5,1409-i*4),
            (-23,74,1398),(-35,62,1397),(-36,48,1403)]),5.55,14)
        cord('tie_'+str(i),mirror([
            (36,62,1422),(36,73,1412),(27,77,1402),(12,76,1392),(0,74,1389)]),
            5.5,10)
        cord('bow_'+str(i),mirror([
            (4,73,1386),(22,68,1383),(37,64,1385),(44,64,1390),(44,69,1397),
            (39,75,1400),(29,78,1397),(17,79,1393),(4,75,1391)]),5.65,18,.85)
    # A wide rolled central knot. The two bands of eyelets sit under the cords.
    t = 2*pi*np.arange(10)/10
    p, rgb = [], []
    for r,w,h,level in [(1376,6,5,.95),(1377,9,8,1.),(1381,11,10,1.),
                        (1392,10,10,1.),(1396,9,8,.96),(1398,6,5,.85)]:
        p.append(np.column_stack((x+w*np.sin(t),75+h*np.cos(t),np.full_like(t,r))))
        rgb.append([lace*level])
    _grid(m,'bow_knot'+side,p,rgb,weight,caps=True)


def build(m):
    _skort(m)
    for s, side in ((1,'.L'), (-1,'.R')):
        _leg(m,s,side)
        _shoe(m,s,side)
