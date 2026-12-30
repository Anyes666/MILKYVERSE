"""Rose's lavender skort, eyelet edging and patent Mary Janes.

Source units are orthographic drawing pixels (x, depth towards viewer, row).
The woven checks follow the cloth into each tuck. The eyelet repeat has a
different pitch, so that each flower registers with its own scallop.
"""
from math import pi
import numpy as np
from sculpt import rgb, mix, unit, smooth, linear, strip, tris


def texture(surface, u, v):
    """Seamless linear RGB multiplier, one check or one eyelet per repeat."""
    u, v = np.broadcast_arrays(u, v)
    x, y = u % 1 - .5, v % 1 - .5
    if surface == 'plaid':
        def stripe(a, p, w):
            return smooth(w+.009, w-.009, abs(a-p))
        # Broad dyed warp, crossed by a softer weft and two cream threads.
        warp = stripe(x, 0, .265)
        weft = stripe(y, 0, .366)
        fine = stripe(x, -.055, .045) + stripe(x, .052, .035)
        white = stripe(y, -.093, .034) + stripe(y, .075, .045)
        check = (warp*.42 + weft*.31 + fine*.21 + white*.23)
        base = mix('B68ABD', 'F2DDEB', np.minimum(1, check))
        base += (fine*white)[...,None]*[5, 4, 3]
        # Alternating twill interlace. It filters out at gameplay distances.
        thread = np.cos(2*pi*26*(x+y))*1.65 + np.cos(2*pi*42*y)*.95
        return linear(base+thread[...,None])
    if surface != 'lace':
        raise ValueError(surface)
    # Raised embroidery, a hemstitched lower arc and a fan of cut-work.
    xx = x*1.35
    yy = y+.15
    a = np.arctan2(xx, yy)
    r = np.hypot(xx, yy)
    p = (a+.285) % .57 - .285
    hole = np.hypot(r*np.sin(p)*1.8, r*np.cos(p)-.233)
    hem = abs(y-.333+.14*(x*2)**2)
    petals = smooth(.103, .064, hole)*smooth(1.74, 1.42, abs(a))
    center = smooth(.079, .055, r)
    point = np.hypot((x+.05) % .1-.05, hem-.061)
    thread = np.exp(-((hole-.104)/.021)**2) + np.exp(-(hem/.034)**2)
    shade = .956 + .058*thread - .107*(petals+center) - .084*smooth(.031,.011,point)
    shade += .008*np.cos(2*pi*(x*34+y*28))
    return np.clip(shade[...,None]**2.2*[1, .986, .983], 0, 1)


def _grid(m, name, p, c, bind, surface='cloth', *, seam=False, uv=None,
          caps=False, reverse=False, closed=False):
    """Profile lofts with welded normals even at the texture seam."""
    p = np.array(p, float)
    n, k = p.shape[:2]
    c = np.broadcast_to(rgb(c), p.shape).reshape(-1,3)
    p = p.reshape(-1,3)
    f = tris(strip(n + int(closed), k, not seam))[:,::-1] % len(p)
    if surface == 'lace':
        # Remove the centre cell on both faces of each scallop. The four
        # walls connect the embroidered face and its turned-in lining.
        start = np.arange(4,k-1,9)
        lo, hi = start+k, start+7*k
        openings = np.r_[lo,hi]
        f = f[~np.isin(f.min(1),openings)]
        outer = np.stack((lo,lo+k,lo+k+1,lo+1),axis=1)
        inner = np.stack((hi+k,hi,hi+1,hi+k+1),axis=1)
        # Narrow each opening to a diamond at the back of the embroidery.
        eye = np.arange(outer.size).reshape(outer.shape)+len(p)
        center = p[outer].mean(1,keepdims=True)*.63+p[inner].mean(1,keepdims=True)*.37
        rim = p[outer]*.63+p[inner]*.37
        rim = center+.32*(rim+np.roll(rim,-1,1)-2*center)
        p = np.vstack((p,rim.reshape(-1,3)))
        c = np.vstack((c,c[outer].reshape(-1,3)*.93))
        uv = np.asarray(uv).reshape(-1,2)
        uv = np.vstack((uv,((uv[outer]+np.roll(uv[outer],-1,1))*.5).reshape(-1,2)))
        for left,right in [(outer,eye),(eye,inner)]:
            walls = np.stack((left,np.roll(left,-1,1),np.roll(right,-1,1),right),axis=2)
            if left is outer:
                walls = np.roll(walls,1,axis=2)
            f = np.vstack((f,tris(walls.reshape(-1,4))))
    if caps == 'ribbon':
        # Join the two faces of a folded ribbon edge by edge. A centre fan
        # would cut through its concave channels at the open ends.
        ids = np.arange(k//2)
        pairs = np.stack((ids, k-1-ids),axis=1)
        cap = pairs.ravel()[tris(strip(len(pairs),2,False))][:,::-1]
        f = np.vstack((f,cap,cap[:,::-1]+(n-1)*k))
    elif caps == 'strap':
        cap = np.array([[13,i,i+1] for i in range(6)] + [[13,6,12]] +
                       [[12,i,i+1] for i in range(6,11)])
        f = np.vstack((f,cap,cap[:,::-1]+(n-1)*k))
    elif caps:
        assert not (seam or closed)
        ends = np.array([np.arange(k), len(p)-1-np.arange(k)])
        centers = np.broadcast_to(len(p)+np.arange(2)[:,None], ends.shape)
        fans = np.stack((ends,np.roll(ends,-1,axis=1),centers),-1)
        f = np.vstack((f,fans.reshape(-1,3)))
        p = np.vstack((p,p[ends].mean(1)))
        c = np.vstack((c,c[ends].mean(1)))
    if reverse:
        f = f[:,::-1]
    # Angle weights give the rolled rim its own specular rolloff without
    # pulling the normals of the much longer panels towards the seam.
    tri = p[f]
    edge = unit(np.roll(tri,-1,axis=1)-tri)
    prev = -np.roll(edge,1,axis=1)
    fn = unit(np.cross(edge[:,0],prev[:,0]))
    angle = np.arccos(np.clip((edge*prev).sum(-1),-1,1))
    normal = np.zeros_like(p)
    np.add.at(normal,f,fn[:,None]*angle[...,None])
    if seam:
        normal[:n*k:k] += normal[k-1:n*k:k]
        normal[k-1:n*k:k] = normal[:n*k:k]
    m.add('rose_'+name, p, f, c, bind(p) if callable(bind) else bind,
          surface=surface, normals=unit(normal), uv=uv)


def skirt_pose(angle_forward_in_degrees, angle_out_in_degrees, side_sign):
    """Local translation in drawing units and GLB xyz Euler angles in degrees."""
    bend, spread = angle_forward_in_degrees, angle_out_in_degrees
    lift = float(smooth(24,65,bend))
    side = float(smooth(4,26,spread))
    swing = np.clip(bend*.23+lift*7, -12.,22.)
    return ((side_sign*side*18, lift*24-float(smooth(0,35,-bend))*11, -lift*9-side*3),
            (-float(swing),0.,side_sign*float(np.clip(spread*.48,-6,14))))


def _swing(p):
    x,_,r = p.T
    exposed = smooth(930,1090,r+32*(x/228)**4)
    side = smooth(-88,88,x)
    return {'Pelvis':1-exposed,'Skirt.L':exposed*side,'Skirt.R':exposed*(1-side)}


def _dress(m):
    # Twenty-two panel returns. The middle of the front panel is just
    # right of centre and the final radius rises on the side seams.
    folds = 22
    samples = [[0,-10,.77],[.045,-8,.82],[.084,-2,.95],[.13,-.6,1.],
               [.39,.05,1.],[.76,-.1,1.],[.922,-.65,.995],[.972,-1.6,.97],
               [.993,-7,.82]]
    samples = np.array(samples)
    z,tuck,shade = np.vstack((np.tile(samples,(folds,1)),samples[0])).T
    panel = z + np.arange(len(z))//len(samples)
    a = (panel-.373)*(2*pi/folds)
    sn, cs = np.sin(a), np.cos(a)
    # Waist joint is hidden in the belt. After the underturn the fabric
    # returns to the inside of the yoke as a fully lined, open bell.
    levels = [
        (903,139,124,.08,.74), (916,145,130,.3,.79),
        (923,148,132,.38,.965), (950,158,140,.62,1),
        (980,170,148,.84,1), (1016,186,158,.95,1),
        (1050,201,171,1,1), (1083,214,181,1,1),
        (1116,227,191,1,1), (1119,227.7,191.2,1,.975),
        (1121,226.2,190,1,.94), (1121,223.2,187,1,.83),
        (1118,221,184,1,.69), (1091,205,169,.56,.64),
        (1045,189,156,.17,.63), (996,169,139,.12,.66),
        (945,148,129,.06,.71), (903,136,122,.03,.73)]
    rows, colors, uv = [], [], []
    for r, w, h, fold, value in levels:
        rise = -23*sn**2 - 4*cs.clip(max=0)**2 + tuck*.29 + np.sin(a*7)*.75
        y = r + smooth(1004,1121,r)*rise
        rows.append(np.column_stack(((w+tuck*fold)*sn, (h+tuck*fold)*cs,y)))
        colors.append((value*(1-(1-shade)*fold))[:,None]*rgb('FFFFFF'))
        uv.append(np.column_stack((panel-.061, np.full_like(panel,.5+(r-1058)/57))))
    _grid(m,'checked_pleats',rows,colors,_swing,'plaid',seam=True,uv=uv,closed=True)

    a = np.linspace(0,2*pi,65)
    p, col, uv = [], [], []
    for r,w,h,tone in [(884,138,126,.8),(882,141,128,.94),(883,144,130,.97),
                       (887,145,130,1),(913,146,131,1),(916,145,131,.96),
                       (918,143,129,.91),(918,139,126,.71)]:
        p.append(np.column_stack((w*np.sin(a),h*np.cos(a),np.full_like(a,r))))
        col.append([rgb('E9DAFA')*tone])
        uv.append(np.column_stack((a*17/(2*pi),np.full_like(a,.5+(r-905)/55))))
    _grid(m,'sash',p,col,'Pelvis','plaid',seam=True,uv=uv,closed=True)
    _flounce(m,'petticoat',32,0,_swing)
    _bow(m)


def _flounce(m,name,count,s,bind):
    # The gathered petticoat and sock ruffs share the embroidery repeat.
    # Each scallop has a softly rolled edge with a separate underside.
    u = np.arange(count*9+1)/9
    a = (u-.5)*2*pi/count
    sn, cs = np.sin(a), np.cos(a)
    lobe = -np.cos(2*pi*u)
    peak = ((1+lobe)*.5)**.68
    scallop = 1-peak
    if s:
        w,h = 67,65
        top, height = 1301,24
        cx,cd = 98*s,-2
        rise = 1.45*np.cos(a*3+.9)
    else:
        w,h = 224,189
        top,height = 1113,37
        cx,cd = 0,0
        rise = -23*sn**2 - 4*cs.clip(max=0)**2
    rows, uv, colors = [], [], []
    for v, offset, shade in [(0,-.49,.79),(.31,-.18,.914),(.61,.007,.984),(.86,.133,1),
                             (.95,.155,1),(1,.1,.99),(.97,.025,.96),
                             (.77,-.045,.88),(.25,-.43,.76)]:
        radius = height*offset + (2.6 if s else 3.8)*lobe
        r = top + rise + height*v - (5 if s else 8)*v*scallop
        # Fit each eyelet within the flower and keep the lining close behind
        # the border to avoid an exaggerated dark outline at small scales.
        hole = (np.arange(len(u)) % 9 == 4) | (np.arange(len(u)) % 9 == 5)
        r += height*hole*{.31:.015,.61:-.134,.25:.048,.77:-.227}.get(v,0)
        rows.append(np.column_stack((cx+(w+radius)*sn,cd+(h+radius)*cs,r)))
        uv.append(np.column_stack((u,np.full_like(u,.035+.91*v))))
        colors.append((shade*(1-.065*scallop))[:,None]*rgb('FFF8F4'))
    _grid(m,name,rows,colors,bind,'lace',seam=True,uv=uv,closed=True)


def _bow(m):
    # Each loop doubles back to the knot. A shallow corrugation flares
    # out from the cinch and dies away as the ribbon rounds its end.
    a = np.array([-1,-.95,-.85,-.53,-.22,0,.22,.53,.85,.95,1])
    cross = np.r_[a,-a]
    side = np.r_[np.ones_like(a),-np.ones_like(a)]
    bevel = np.sqrt(np.maximum(0,1-cross**18))
    # Round the selvedges without duplicate vertices at the sharpest point.
    thickness = side*(.43+.88*bevel)
    base = rgb('E0B9ED')
    for s in [-1,1]:
        p, col = [], []
        for t, inset, tone in [(0,0,.81),(.22,4,.93),(.56,9,1),(.91,8,1),
                               (.985,6,.99),(1,3,.95),(.985,0,.9),
                               (.905,-3,.82),(.56,-5,.73),(.19,-4,.72),(0,-3,.74)]:
            w = (10+9*t)*(1 if s<0 else .84)
            x = 67 + s*t*(51 if s<0 else 44) + cross*6*t
            d = 135 - .43*(x-71) - .004*(x-71)**2 + inset
            d += (1-t)*(1.8-4*np.exp(-(cross/.24)**2)) - 2*cross**4
            y = 901 + w*cross + t*(9 if s<0 else -5)
            p.append(np.column_stack((x,d,y)))
            light = tone*(.966+.043*bevel+.058*np.exp(-((cross+.48)/.26)**2))
            col.append(base*light[:,None])
        p = np.array(p)
        path = unit(np.gradient(p,axis=0))
        width = np.broadcast_to(np.gradient(p[:,:len(a)],axis=1), (len(p),len(a),3))
        across = np.concatenate((width,width[:,::-1]),axis=1)
        p += unit(np.cross(across,path))*s*thickness[None,:,None]
        _grid(m,'bow_loop'+str(s),p,col,'Pelvis','satin',reverse=s>0,caps='ribbon')
        p, col = [], []
        for t, tone in [(0,.76),(.14,.79),(.34,.96),(.62,1),(.90,.99),(.98,.97),(1,.83)]:
            x = 66+s*(t*(24 if s<0 else 28)+cross*(8+10*t))
            d = 135+(19 if s<0 else -4)*t+6*np.sin(t*pi) + thickness
            d += np.cos(pi*(cross+.3*t))*2.5 + .9*bevel
            y = 909+t*(76 if s<0 else 53)-cross*(8*t)-2*t**8*(1-bevel)
            p.append(np.column_stack((x,d,y)))
            col.append(tone*base*(.92+.075*bevel[:,None]))
        _grid(m,'bow_tail'+str(s),p,col,'Pelvis','satin',reverse=s<0,caps='ribbon')
    t = np.arange(14)*2*pi/14
    p, col = [], []
    for r,w,h,tone in [(887,6,5,.86),(888,8,8,.99),(891,9,9.5,1.03),
                       (903,9.5,10,1.),(912,8,8,.94),(914,6,6,.8)]:
        p.append(np.column_stack((67+w*np.sin(t)+.19*(r-900),136+h*np.cos(t),np.full_like(t,r))))
        col.append([base*tone])
    _grid(m,'bow_knot',p,col,'Pelvis','satin',caps=True)


def _shorts(m):
    # Closed upper yoke and two independent, opaque running-short legs.
    a = np.arange(24)*2*pi/24
    p = []
    for y,w,h in [(911,131,115),(955,141,113),(1005,154,111),
                  (1045,156,99),(1070,137,84),(1086,90,64)]:
        p.append(np.column_stack((w*np.sin(a),h*np.cos(a),np.full_like(a,y))))
    _grid(m,'shorts_yoke',p,'44395F','Pelvis',caps=True)


def _leg(m,s,side):
    def weight(p):
        x,d,r = p.T
        hip = 1-smooth(980,1042,r)
        knee = smooth(1168,1276,r-3*d/65)
        ankle = smooth(1321,1376,r+.22*d)
        return {'Pelvis':hip,'Thigh'+side:1-hip-knee,'Shin'+side:knee-ankle,
                'Foot'+side:ankle}

    def rings(name, rows, surface, bind=weight, n=24):
        a = np.arange(n)*2*pi/n
        p,c = [],[]
        for r,x,d,w,h,color in rows:
            p.append(np.column_stack((s*x+w*np.sin(a),d+h*np.cos(a),np.full_like(a,r))))
            c.append([rgb(color)])
        _grid(m,name+side,p,c,bind,surface,caps=True)

    rings('shorts',[
        (991,83,0,65,79,'413358'),(1026,85,0,80,86,'413358'),
        (1057,86,1,85,89,'463A63'),(1098,88,4,85,89,'493D65'),
        (1106,88,5,84,88,'423459'),(1108,88,5,84,88,'574973'),
        (1111,88,5,83,87,'504268'),(1112,88,5,77,80,'3A3050')
    ],'cloth',n=20)

    rings('legs',[
        (1092,88,4,78,79,'EBA993'),(1116,89,6,81,82,'F6BEA8'),
        (1138,90,7,79,80,'FFCFB9'),(1164,90,9,74.5,75,'FFDDCD'),
        (1186,91,10,72,71,'FFE4D4'),(1205,93,11,70,68,'FFDECE'),
        (1222,96,10,68.5,66,'FFD7C2'),(1236,97,6,69,66.7,'FFE0CF'),
        (1252,98,2,69,67.4,'FFE6D8'),(1270,98,-1,66.7,65,'FFE1D0'),
        (1288,98,-2,62,61,'FFD7C3'),(1305,98,-2,58,57,'F7C4AF'),
        (1320,98,-2,53,52,'F7C4AF')
    ],'skin')

    rings('anklet',[
        (1296,98,-2,62,61,'FCE7DE'),(1304,98,-2,63,61,'FCECE5'),
        (1321,98,-2,60,58,'F6DED7'),(1338,97,-2,58,56,'FFF3EB'),
        (1357,96,-2,55.5,54,'FFFAF2'),(1365,95,-1,55,54,'FFF7EF'),
        (1379,94,1,55.5,56,'FCE6E0'),(1394,94,7,56,64,'F7DFD8'),
        (1407,93,14,55,74,'FFFAF5'),(1420,92,21,53,78,'FFF8F2'),
        (1427,92,24,52,80,'FFEEE8'),(1440,91,31,51,83,'F3C8C1'),
        (1458,91,36,51,81,'EEC5BA')
    ],'cloth')
    _flounce(m,'sock_lace'+side,12,s,weight)
    a = np.arange(12*7)*2*pi/(12*7)
    p,col = [],[]
    for r, radius, amp, height, tone in [(1297,61,1,2,.93),(1290,63,2,3,.96),
            (1289,66,2.5,4,1.),(1292,67,2.4,4,1.),
            (1299,66,2,2,.99),(1306,64,1.75,0,.94),(1310,62,1,0,.88)]:
        wave = np.cos(12*a+(r-1290)*.052*s)
        w = radius + amp*wave
        y = r - height*wave*.59
        p.append(np.column_stack((s*98+w*np.sin(a),-2+(w-1)*np.cos(a),y)))
        col.append((tone*(.96+.04*wave))[:,None]*rgb('FFF5F0'))
    _grid(m,'gather'+side,p,col,weight,closed=True)


def _shoe(m,s,side):
    # Local foot outline runs from the toe, around the lateral wall, to
    # the back seam. Both shoe axes turn inward slightly at the toe.
    def warp(u,d,r):
        u,d,r = np.broadcast_arrays(u,d,r)
        return np.stack((u+s*(94-.091*d),d,r),-1)

    def bind(p):
        toe = smooth(51,123,p[:,1])
        return {'Foot'+side:1-toe,'Toe'+side:toe}

    outline = np.array([
        [0,148],[24,146],[40,141],[53,132],[61,119],[65,103],[67,84],
        [67,62],[66,44],[65,25],[65,3],[64,-19],[60,-37],[51,-52],
        [37,-63],[19,-69],[0,-70]],float)
    u,d = np.vstack((outline,outline[-2:0:-1]*[-1,1])).T
    arch = smooth(52,-13,d)
    p,col = [],[]
    for r,scale,level,tone in [
        (1475,.93,10,.78),(1476,.993,10,.98),(1478,1,10,1.06),
        (1480,1.003,10,1.),(1493,1,14,.94),(1496,.992,14,.90),
        (1498,.97,14,.76),(1498,.91,14,.83)]:
        p.append(warp(u*scale,39+(d-39)*scale,r-level*arch-1.4*smooth(103,148,d)))
        col.append([rgb('F8879D')*tone])
    # Keep the arch on the underside instead of closing it with a flat fan.
    p, col = np.array(p), np.array(col)
    k = len(d)
    idx = tris(strip(len(p),k))[:,::-1]
    bottom = np.arange(k//2+1)
    halves = np.stack((bottom,-bottom % k),1)
    cap = tris(strip(len(halves),2,False))
    cap = halves.ravel()[cap]
    cap = cap[np.all(np.diff(np.sort(cap,1),axis=1)>0,axis=1)]
    if np.cross(*np.diff(p[-1][cap[0]],axis=0))[2]<0:
        cap = cap[:,::-1]
    idx = np.vstack((idx,cap[::-1,::-1],cap+(len(p)-1)*k))
    m.add('rose_sole'+side,p,idx,np.broadcast_to(col,p.shape),bind(p.reshape(-1,3)),'satin')

    heel = np.array([[0,5],[44,5],[58,3],[63,-2],[64,-18],[59,-38],[51,-52],
                     [36,-63],[19,-68],[0,-69]],float)
    hu,hd = np.vstack((heel,heel[-2:0:-1]*[-1,1])).T
    p,col = [],[]
    for r,sc,tone in [(1471,.936,.91),(1474,.961,.99),(1493,.965,.93),
                      (1497,.968,.89),(1498,.91,.78)]:
        p.append(warp(hu*sc,-32+(hd+32)*sc,r))
        col.append([tone*rgb('F9849B')])
    _grid(m,'heel'+side,p,col,bind,'satin',caps=True)

    # Cut-out upper. Profile loft from a turned-in binding to the bulbous
    # toe and the rear counter. The vamp is lower and wider than the heel.
    a = np.arange(len(d))*2*pi/len(d)
    x0 = 57.4*np.sin(a)
    d0 = 18+80*np.cos(a)
    y0 = 1387+39*(.5+.5*np.cos(a))**1.65+4*np.sin(a)**2
    # The forefoot follows the sock further forward at the top opening.
    d0 += 10*smooth(55,96,d0)
    floor = 1478-10*arch
    p,col = [],[]
    for f,down,offset,bead,tone in [
            (0,.16,6,-15,.51),(0,.06,5,-6,.65),(0,0,2,-3,.78),(0,0,0,0,1),
            (0,0,.45,2,1.05),(0,0,4,3.2,1.02),(0,0,6.5,2.5,.88),
            (.13,.085,4.5,1.5,.97),(.45,.22,0,0,1.),
            (.76,.335,0,0,1.02),(.914,.49,0,0,1.035),
            (.977,.675,0,0,.989),(.991,.83,0,0,.962),
            (.98,.95,0,0,.94),(.94,1,0,0,.80)]:
        xx = (1-f)*x0 + f*u + bead*np.sin(a)
        dd = (1-f)*d0 + f*d + bead*np.cos(a)
        y = (1-down)*y0+down*floor+offset
        p.append(warp(xx,dd,y))
        reflect = .093*np.exp(-((y-1448)/7)**2)*smooth(92,138,dd)
        reflect += .098*np.exp(-((y-1428)/9)**2)*smooth(-34,-65,dd)
        col.append(mix(tone*rgb('F688A0'),'FFF7F9',reflect))
    _grid(m,'patent'+side,p,col,bind,'satin',closed=True)
    _reflections(m,side,s,bind,np.array(p))
    # The joined counter seam runs under the turned top edge.
    rows = np.array(p)[5:,len(d)//2]
    q = np.array([rows+np.array([u,-v,0]) for u,v in
                  [(-1.35,-.14),(-.85,.5),(0.,.82),(.85,.5),(1.35,-.14)]])
    c = np.array([rgb(c) for c in ['F7879B','E77791','D96C82','FB9FB0','F7879B']])
    f = tris(strip(len(q),len(rows),False))[:,::-1]
    m.add('rose_backseam'+side,q,f,np.broadcast_to(c[:,None],q.shape),bind(q.reshape(-1,3)),'satin')
    _strap(m,side,s,warp,bind)


def _reflections(m,side,s,bind,upper):
    # A small pair of painted reflections rides the curved toe. Interpolate
    # on the same triangles as the upper so the accent cannot float off it.
    for i,(a,b,rx,ry) in enumerate([(-s*.12,9.66,.47,.31),(s*2.13,9.02,.21,.49)]):
        t = np.arange(14)*2*pi/14
        q,colors = [],[]
        for scale,tone in [(1,.18),(.81,.54),(.58,.81),(.025,.88)]:
            x = a + rx*scale*np.cos(t)
            y = b + ry*scale*np.sin(t) - i*s*.28*(x-a)
            col,row = np.floor(x).astype(int),np.floor(y).astype(int)
            u,v = (x-col)[:,None],(y-row)[:,None]
            p = (upper[row,col]*(1-np.maximum(u,v)) + upper[row+1,col+1]*np.minimum(u,v)
                 + upper[row,col+1]*np.maximum(0,u-v) + upper[row+1,col]*np.maximum(0,v-u))
            q.append(p+[0,.31,-.18])
            colors.append([mix('FA8DA1','FFF7FF',tone*(1-.33*i))])
        _grid(m,'toe_glint'+str(i)+side,q,colors,bind,'satin')


def _strap(m,side,s,warp,bind):
    # The instep strap sinks into each quarter. Its cross-section contains
    # a narrow raised piping and a darker line of topstitching.
    a = np.linspace(-1.77,1.77,27)
    def on(t,w,lift):
        # Allow for the sock over the metatarsals, especially under the
        # buckle, and roll the strap tip into each leather quarter.
        turn = smooth(1.55,1.78,abs(t))
        bell = np.sin(t*1.83)**2
        u = (62.3+lift+3*bell-turn*.9)*np.sin(t)
        d = (62+lift)*np.cos(t)+w*.54+3+4.7*bell+turn*(w/12)**4*4
        r = 1382+34*(1-np.cos(t)) + w*.86 - lift*.37*np.cos(t)-turn*(w/12)**4*2
        return warp(u,d,r)
    p,col = [],[]
    for w,lift,tone in [(-12,-1,.82),(-12.5,1,.94),(-11.5,3,1.04),
             (-9,3,1.04),(-8,2.4,.91),(-6,3,1.),(6,3,1.),
             (8,2.4,.91),(9,3,1.05),(11.5,2.9,1.),(12.5,1,.93),(12,-1,.81),
             (9,-3,.72),(-9,-3,.72)]:
        p.append(on(a,w*1.10,lift))
        col.append(mix(tone*rgb('F47C95'),'FFE5ED',.22*np.exp(-((a+.14)/.24)**2)))
    q = np.array(p).transpose(1,0,2)
    c = np.array(col).transpose(1,0,2)
    _grid(m,'instep'+side,q,c,bind,'satin',caps='strap',reverse=True)

    # Rounded rectangular hardware bent round the outer quarter.
    arc = []
    for i,(x,y) in enumerate([(9,10),(-9,10),(-9,-10),(9,-10)]):
        for t in np.linspace(i*pi/2,(i+1)*pi/2,5):
            arc.append((x+6*np.cos(t),y+6*np.sin(t)))
    arc = np.array(arc)
    def buckle_loc(t,w,lift):
        return on(s*(1.015+t/66),w,lift)
    centers = buckle_loc(arc[:,0],arc[:,1],7)
    edge = unit(np.roll(centers,-1,axis=0)-centers)
    tangent = unit(edge+np.roll(edge,1,axis=0))
    n = unit(buckle_loc(arc[:,0],arc[:,1],8)-centers)
    cross = unit(np.cross(tangent,n))
    n = unit(np.cross(cross,tangent))
    a = np.arange(8)*pi/4
    wall = cross[:,None]*np.sin(a)[None,:,None] + n[:,None]*np.cos(a)[None,:,None]
    q = centers[:,None]+3.5*wall
    colors = np.array([rgb(c) for c in ['FFEDA7','EEA24C','B26632','A85924',
                                         '9F5520','E38C3C','FFD67C','FFF6CC']])
    gleam = np.exp(-((arc[:,0]+12)/3)**2)+np.exp(-((arc[:,1]-11)/3)**2)
    sheen = mix(colors,'FFFAE2',np.minimum(.77,.72*gleam[:,None]))
    _grid(m,'gold_buckle'+side,q,sheen,bind,'satin',closed=True,reverse=True)
    t = np.linspace(-15,-6,5)
    center = buckle_loc(t,0,7)
    axis = unit(np.gradient(center,axis=0))
    lateral = unit(np.cross(axis,[s,0,0]))
    normal = unit(np.cross(lateral,axis))
    q = center[:,None]+1.9*(np.cos(a)[None,:,None]*normal[:,None]+np.sin(a)[None,:,None]*lateral[:,None])
    _grid(m,'buckle_pin'+side,q,colors,bind,'satin',caps=True,reverse=True)


def build(m):
    _dress(m)
    _shorts(m)
    for s,side in [(1,'.L'),(-1,'.R')]:
        _leg(m,s,side)
        _shoe(m,s,side)
