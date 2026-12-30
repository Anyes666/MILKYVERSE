"""米露 · Preserve the sculpted two-handed grip, with a separate star socket.

All landmarks use thousandths of the source coordinates, Y up, +Z forward.
The boots and the lantern were welded to the rest of the scan. Only the
hidden seams are cut. All exposed triangles keep their original atlas.
"""
from math import sin, cos, tau
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from peach import graph_cut, ramp


def divide(v, f, rgb):
    """Cut the toe bridges and the brace joining the lamp to the bodice."""
    a, ids = np.unique(v, axis=0, return_inverse=True)
    e = ids.ravel()[f]
    u, w = e.ravel(), e[:, [1,2,0]].ravel()
    key = np.minimum(u,w).astype('int64')*len(a) + np.maximum(u,w)
    i, j = np.argsort(key).reshape(-1, 2).T
    assert (key[i] == key[j]).all()
    normal = np.cross(v[f[:,1]]-v[f[:,0]], v[f[:,2]]-v[f[:,0]])
    normal /= np.linalg.norm(normal, axis=1, keepdims=True).clip(min=1e-5)
    fold = np.linalg.norm(normal[i//3]-normal[j//3], axis=1)
    cost = np.linalg.norm(a[u[i]]-a[w[i]], axis=1)*3/(.45+fold)
    cost[(u[i] != w[j]) | (w[i] != u[j])] = 5000
    x,y,z = v[f].mean(1).T
    # Pick both sleeves and the lamp, with an armpit line behind each sleeve.
    center = np.abs(x-10)
    depth = np.interp(center, [0,28,54,95,135,158], [98,99,97,74,67,94])
    depth += np.maximum(0,y-731)*.15
    depth += np.maximum(0,650-y)*.87*np.clip((center-27)/24,0,1)
    r,g,_ = rgb[f].mean(1).T
    cloak = (y>682)&(center>68)&(r<.83)&(r-g<.099)
    belt = (y<664)&(x<-13)&(g<.56)
    depth += 34*cloak + 37*belt
    d = np.minimum.reduce((z-depth, 154-center, y-576,
                           np.interp(center,[0,42,65,110,140],[813,811,766,733,714])-y))
    d[(y<630)&(z<102+.52*(620-y))] = -150
    d[(y<574)|(y>819)] = -1000
    d[(center>73)&(y>685)&(z<116)&(r-g<.115)] = -40
    d[((x<-112)|(x>146))&(y>684)&(z<121)] = -40
    # The boots touch only at the front.
    d = np.where(y<112,x-3.2,d)
    allowed = (y[i//3]>200) | (y[i//3]<90)
    part = graph_cut(d, i[allowed]//3, j[allowed]//3, cost[allowed])
    edges = np.where(part[i//3], i, j)[(part[i//3] != part[j//3]) & allowed]
    # Trace closed, oriented sewing contours. The compressed scan also has
    # duplicate interior edges, so trace the boundary without relying on normals.
    arcs = set(zip(u[edges],w[edges]))
    adj = {}
    for start,end in sorted(arcs):
        adj.setdefault(start,[]).append(end)
        adj.setdefault(end,[]).append(start)
    loops = []
    while adj:
        loop = [next(iter(adj))]
        while True:
            first,last = adj.pop(loop[-1])
            nxt = last if len(loop)>1 and first == loop[-2] else first
            if nxt == loop[0]:
                break
            loop.append(nxt)
        if sum(edge in arcs for edge in zip(loop,loop[1:]+loop[:1])) < len(loop)/2:
            loop.reverse()
        loops.append(a[loop])
    # The tights form their own component up to the waistband.
    low = (a[u,1]<555)&(a[w,1]<555)
    graph = coo_matrix((np.ones(low.sum()),(u[low],w[low])),(len(a),len(a)))
    _, region = connected_components(graph, directed=False)
    leg = region[ids.ravel()] == region[a[:,1].argmin()]
    return part*(1+(y>200).astype(int)), loops, leg


def lining(q, moving):
    """Build a rounded sleeve behind each forearm, and shallow blind patches
    for the placket, fingertips and instep. Preserve every perimeter sample.
    """
    mid = q.mean(0)
    boot = mid[1]<80
    sleeve = len(q)>50 and moving
    target = mid.copy()
    if sleeve:
        target[:] = [112 if mid[0]>0 else -91, 755, 10]
    elif boot:
        target[0] += -2 if moving else 2
    else:
        target[2] += -6 if moving else 5
    layers = [q]
    for t in np.linspace(0,1,11 if sleeve else 4)[1:-1]:
        layer = mid*(1-t) + target*t + (q-mid)*cos(1.52*t)
        layers.append(layer)
    surface = np.array(layers)
    for _ in range(13):
        r = surface[1:]
        r[:] = (np.roll(r,1,1)+np.roll(r,-1,1)+2*r)*.25
    p = np.vstack([surface.reshape(-1,3),target])
    i = np.arange(len(q)*(len(surface)-1))
    j = i - i%len(q) + (i+1)%len(q)
    a = len(i) + np.arange(len(q))
    b = np.roll(a,-1)
    f = np.vstack([np.c_[j,i,i+len(q)],np.c_[j,i+len(q),j+len(q)],
                   np.c_[b,a,np.full(len(q),len(p)-1)]])
    if boot:
        texel = [43,23,102]
    elif mid[1]>760:
        texel = [34,777,146] if moving else [75,807,97]
    else:
        texel = [101,664,129] if moving else [-93,568,93]
    return p, f if moving else f[:,::-1], texel


def refit(v,f,tag):
    """Re-form the curve of the bodice under the two original sleeve joins."""
    x,y,z = v.T
    a = abs(x-9)
    front = (tag==0)*ramp(599,632,y)*ramp(778,706,y)*ramp(-21,34,z)*ramp(177,123,a)
    # Keep the raised diagonal strap. Recess the former contacts between
    # its buckle and the back of the lamp so they cannot protrude.
    front *= np.maximum(ramp(12,44,a),ramp(89,101,z))
    radius = np.hypot((x-6)/106,(z-5)/78).clip(min=.75)
    factor = 1+front*(1/radius-1)
    x[:] = 6+(x-6)*factor
    z[:] = 5+(z-5)*factor
    # The source includes a little of the hood piping at the cuff cut.
    # Relax it into the recovered knit sleeve, leaving wrists and lamp rigid.
    cuff = (tag==2)*ramp(53,78,abs(x-21))*ramp(667,698,y)*ramp(150,128,z)
    x[:] -= .037*(x-19)*cuff
    y[:] -= 3*cuff
    ii,jj = f.ravel(), f[:,[1,2,0]].ravel()
    _,ids = np.unique(np.c_[v,tag],axis=0,return_inverse=True)
    ids = ids.ravel()
    graph = coo_matrix((np.ones(len(ii)),(ids[ii],ids[jj])),(len(v),len(v))).tocsr()
    graph += graph.T
    degree = np.asarray(graph.sum(1)).clip(min=1)
    amount = (.46*front+.71*cuff)[:,None]
    for _ in range(15):
        coord = np.zeros_like(v)
        coord[ids] = v
        v += amount*((graph@coord/degree)[ids]-v)
    return np.maximum(front,cuff)


def sew(v, f, uv, n, rgb):
    parts,loops,leg = divide(v,f,rgb)
    pieces = []
    offset = 0
    for tag in (0,1,2):
        indices,faces = np.unique(f[parts==tag], return_inverse=True)
        pieces.append((v[indices],faces.reshape(-1,3)+offset,uv[indices],n[indices],
                       leg[indices],np.full(len(indices),tag)))
        offset += len(indices)
        for loop in loops:
            boot = loop[0,1]<80
            if tag and tag!=(1 if boot else 2):
                continue
            pts,faces,sample = lining(loop,tag!=0)
            tex = uv[np.argmin(np.linalg.norm(v-sample,axis=1))]
            pieces.append((pts,faces+offset,np.tile(tex,(len(pts),1)),np.zeros_like(pts),
                           np.full(len(pts),boot),np.full(len(pts),tag)))
            offset += len(pts)
    v,f,uv,n,leg,tag = (np.concatenate(group) for group in zip(*pieces))
    changed = refit(v,f,tag)
    # Smooth the new inner faces across their rims but not across a cut.
    _,ids = np.unique(np.c_[v,tag],axis=0,return_inverse=True)
    ids = ids.ravel()
    affected = np.isin(ids,ids[np.linalg.norm(n,axis=1)<1e-6])
    normal = np.zeros_like(v)
    tri = np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])
    for col in f.T:
        np.add.at(normal,ids[col],tri)
    length = np.linalg.norm(normal,axis=1,keepdims=True)
    normal /= length.clip(min=1e-7)
    normal[length[:,0]<1e-7] = (0,0,-1)
    changed[affected] = 1
    n += changed[:,None]*(normal[ids]-n)
    return v,f.astype('int32'),uv,n.astype('float32'),leg,tag


def skeleton():
    bones = {}
    def add(joint,parent,x,y,z):
        bones[joint] = (parent,(x*.001,y*.001,z*.001))
    add('Root',None,4,0,-10)
    add('Hips','Root',4,522,9)
    add('Spine','Hips',4,596,5)
    add('Chest','Spine',7,690,0)
    add('Neck','Chest',9,792,1)
    add('Head','Neck',10,838,0)
    for k,s in (('.L',1),('.R',-1)):
        # Parallel axes in the elbow and wrist pairs maintain an exact
        # closed grip through all rotations and animation cross-fades.
        add('Shoulder'+k,'Chest',8+s*41,768,0)
        add('UpperArm'+k,'Shoulder'+k,9+s*99,772,2)
        add('Forearm'+k,'UpperArm'+k,14+s*94,674,91)
        add('Hand'+k,'Forearm'+k,19+s*49,742,130)
        add('Thigh'+k,'Hips',4+s*54,522,9)
        add('Shin'+k,'Thigh'+k,4+s*46,306,10)
        add('Foot'+k,'Shin'+k,4+s*55,87,-10)
        add('Toe'+k,'Foot'+k,4+s*50,29,57)
        add('Ear'+k,'Head',8+s*127,1052,-11)
        add('Braid1'+k,'Head',16+s*121,873,47)
        add('Braid2'+k,'Braid1'+k,16+s*129,831,57)
        add('Cape1'+k,'Chest',8+s*92,767,-55)
        add('Cape2'+k,'Cape1'+k,8+s*116,653,-124)
        for face,d in (('F',1),('B',-1)):
            add('Skirt1.'+face+k[1],'Hips',4+s*64,581,d*59)
    add('Satchel','Skirt1.FR',-116,565,120)
    # Local core (0,-.117,.003), painted front star (0,-.116,.056).
    add('Lantern','Hand.R',23,761,151)
    return bones


def bind(p,f,uv,n,rgb):
    v,f,uv,n,leg,tag = sew(p*1000,f,uv,n,rgb)
    bones = skeleton()
    x,y,z = v.T
    a = abs(x-9)
    weights = {name: np.zeros(len(v),dtype='f') for name in bones}
    def put(name,w):
        weights[name][:] += w

    # Keep the entire glass, lid and handle rigid, including the small finial.
    # The squeezed fingers have exactly the same rigid transform on both sides.
    arms = tag==2
    lantern = arms & (abs(x-23)<61) & (y<735) & (z>91)
    lantern |= arms & (abs(x-23)<32) & (y<758) & (z>131)
    put('Lantern',lantern)
    wrist = np.maximum(ramp(677,728,y),ramp(93,51,abs(x-20)))
    wrist *= ramp(55,113,z)
    wrist = np.maximum(wrist,ramp(709,740,y)*ramp(53,95,z))
    elbow = ramp(16,158,z)
    shoulder = ramp(28,8,z)
    body = ~arms & ~leg
    # Weight the outside of the hood from the neck up. The chin, eyelids
    # and hairline remain in a single frame when the head looks down.
    outside = np.maximum(ramp(83,150,a),ramp(-44,-126,z))
    head = ramp(782-outside*57,838-outside*32,y)
    neck = ramp(753-outside*26,804-outside*26,y)
    braid = ramp(90,124,abs(x-16))*ramp(197,163,abs(x-16))*ramp(20,52,z)
    braid *= ramp(900,851,y)*ramp(736,779,y)
    tip = ramp(852,808,y)
    head = np.maximum(head,braid)
    chest = ramp(609,710,y)
    spine = ramp(535,604,y)
    # The rear folds of the travelling cloak hang free behind the dress.
    cape = ramp(805,736,y)*ramp(497,624,y)*np.maximum(
        ramp(-64,-153,z),ramp(119,184,a)*ramp(116,37,z)*ramp(550,652,y))
    back = ramp(688,568,y)
    free = body*(1-cape)
    ear = ramp(111,181,a)*ramp(984,1046,y)*ramp(-99,-46,z)
    put('Head',free*head*(1-ear)*(1-braid))
    put('Neck',free*(1-head)*neck)
    put('Chest',free*(1-head)*(1-neck)*chest)
    put('Spine',free*(1-head)*(1-neck)*(1-chest)*spine)
    gown = free*(1-spine)
    left,front = ramp(-69,77,x),ramp(-103,98,z)
    pouch = ramp(-63,-104,x)*ramp(-208,-164,x)*ramp(74,112,z)*ramp(409,450,y)*ramp(588,545,y)
    put('Satchel',gown*pouch)
    split = ramp(-21,29,x)
    leg_left = np.where(y<88,tag==1,np.where(y<399,x>4,split))
    knee = ramp(384,242,y)
    ankle = ramp(159,96,y)
    toe = ramp(34,94,z)*ramp(88,46,y)
    hip = ramp(457,528,y)
    put('Hips',leg*hip)
    for k,s in (('.L',1),('.R',-1)):
        arm = arms & ~lantern & ((x>=18) if s>0 else (x<18))
        put('Hand'+k,arm*wrist)
        put('Forearm'+k,arm*(1-wrist)*elbow)
        put('UpperArm'+k,arm*(1-wrist)*(1-elbow)*(1-shoulder))
        put('Shoulder'+k,arm*(1-wrist)*(1-elbow)*shoulder)
        leg_part = leg*(1-hip)*(leg_left if s>0 else 1-leg_left)
        put('Thigh'+k,leg_part*(1-knee))
        put('Shin'+k,leg_part*knee*(1-ankle))
        put('Foot'+k,leg_part*ankle*(1-toe))
        put('Toe'+k,leg_part*ankle*toe)
        side = free*head*((x-9)*s>0)
        put('Ear'+k,side*ear)
        put('Braid1'+k,side*braid*(1-tip))
        put('Braid2'+k,side*braid*tip)
        panel = left if s>0 else 1-left
        put('Cape1'+k,body*cape*panel*(1-back))
        put('Cape2'+k,body*cape*panel*back)
        put('Skirt1.F'+k[1],gown*(1-pouch)*panel*front)
        put('Skirt1.B'+k[1],gown*(1-pouch)*panel*(1-front))
    # Truncate here as well as in the exporter so the Blender rig receives
    # exactly the same four influences at the edge of a panel.
    packed = np.column_stack(list(weights.values()))
    keep = np.argsort(-packed,axis=1,kind='stable')[:,:4]
    reduced = np.zeros_like(packed)
    np.put_along_axis(reduced,keep,np.take_along_axis(packed,keep,axis=1),axis=1)
    assert np.allclose(packed.sum(1),1) and reduced.sum(1).min()>.8
    reduced /= reduced.sum(1,keepdims=True)
    return (v*.001).astype('f'),f,uv,n,bones,dict(zip(bones,reduced.T))


def accents(q,t,u,drive,turn,clip):
    """Cradle first, then commit to a two-handed rescue on the impact beat."""
    from motion import MOVES, CAST, window
    c = tau*u
    breath = sin(2*c-.7) if clip=='Idle' else sin(-.7)
    raise_arm = 4+1.4*breath
    extend = 1+.68*breath
    tip = -1.8+.5*breath
    tuck = 0.
    if clip in ('Welcome','Greet'):
        # Startle. Hide behind the lamp, then check if the visitor is friendly.
        tuck = window(u,.01,.19,.34,.65)
        peek = window(u,.34,.59,.71,.97)
        raise_arm += 19*tuck+4*peek
        extend += 2*tuck+6*peek
        q['Spine'][0] += 7*tuck
        q['Chest'][1] += 12*tuck-5*peek
        q['Head'] += [15*tuck-4*peek,-12*tuck+15*peek,-10*tuck+8*peek]
        if clip=='Welcome':
            nod = window(u,.60,.72,.74,.91)
            q['Head'][0] += 8*nod
            q['Spine'][0] += 5*nod
    elif clip in CAST or clip=='Charged':
        move = MOVES['milu'].get(CAST.get(clip,''),{})
        h = move['hit']/move['frames'] if move else .34/.65
        tuck = window(u,0,h*.42,h*.56,h*.94)
        pulse = window(u,h*.50,h,h+.066,.94)
        reach,up = {'JabL':(16,16),'JabR':(20,21),'Bash':(25,27),
                    'Slam':(12,35),'Burst':(23,43),'Charged':(29,31)}[clip]
        raise_arm += 6*tuck + up*pulse
        extend += reach*pulse
        tip += -3*tuck+3*pulse
        q['Head'][0] += 6*tuck-5*pulse
        if clip in ('Slam','Burst'):
            # Bring the shield up in front of the brow, not through it.
            q['Chest'][1] *= .35
            q['Spine'][1] *= .45
            q['Head'][1] *= .4
            q['Chest'][0] += 6*tuck-(13 if clip=='Burst' else 5)*pulse
    elif clip=='Run':
        raise_arm += 6-3*cos(2*c-.52)
        extend += 4-2*cos(2*c-.8)
        tip += -4+2.3*cos(2*c-1.1)
    elif clip in ('Hurt','Evade'):
        tuck = window(u,0,.20,.46,1)
        raise_arm += 17*tuck
        extend += 4*tuck
        q['Head'][0] += (13 if clip=='Hurt' else 8)*tuck
        q['Head'][2] += 7*tuck
        if clip=='Evade':
            tip -= 7*tuck
    elif clip=='Groove':
        raise_arm += 12-11*cos(2*c)
        extend += 4+3*sin(2*c)
        q['Chest'][1] += 8*sin(2*c)
        q['Head'][2] += 6*cos(c-.45)
    elif clip=='Climb':
        raise_arm += 24+13*sin(2*c-.3)
        extend += 15+6*cos(2*c)
        q['Chest'][1] += 9*sin(c-.3)
        q['Head'][0] -= 7
    elif clip in ('Jump','Glide'):
        up = 1 if clip=='Glide' else window(u,.01,.24,.6,.98)
        raise_arm += (16+4*sin(c))*up
        extend += (7+4*cos(c))*up
        tip -= 4*up
    elif clip=='Knock':
        up = window(u,.02,.22,.28,.68)
        raise_arm += 25*up
        extend += 24*window(u,.20,.41,.47,.86)
    elif clip=='Drive':
        raise_arm += 9+2*cos(2*c)
        extend += 9+2*sin(2*c)
        q['Head'][1] += 5*sin(c)
    elif clip=='Taste':
        sip = (.5-.5*cos(c))**2
        raise_arm += 18*sip
        extend += 5*sip
    elif clip=='Offer':
        give = window(u,.03,.35,.65,.99)
        raise_arm += 22*give
        extend += 27*give

    for k,s in (('.L',1),('.R',-1)):
        q['Shoulder'+k][:] = 0
        q['UpperArm'+k][:] = [-raise_arm,0,0]
        q['Forearm'+k][:] = [raise_arm+extend,0,0]
        q['Hand'+k][:] = [tip-extend,0,0]
        lag = sin(2*c-.62+s*.27)
        q['Ear'+k][:] = [(2+7*drive)*lag+11*tuck,2*turn,
                          -s*(12*tuck+(1+4*drive)*sin(2*c-.17))]
        q['Braid1'+k] *= .75
        q['Braid2'+k][2] += (2+4*drive)*sin(c-1.23+.31*s)
        q['Cape1'+k] *= .55
        q['Cape2'+k] *= .58
        # The front of the dress must clear the advancing knee. The other
        # half trails the rear calf. The satchel inherits the right panel.
        thigh = q['Thigh'+k][0]
        q['Skirt1.F'+k[1]][0] = .49*min(0,thigh) - (1+1.6*drive)*lag
        q['Skirt1.B'+k[1]][0] = .39*max(0,thigh) + (1+2.3*drive)*lag+2*drive
    q['Satchel'][:] = [-1-3*drive+(.5+2.1*drive)*sin(2*c-.8),turn*1.8,
                         -.8+(1+2*drive)*sin(c-1.03)]


def correct(q,loc,prof,t,u,drive,turn,clip):
    from motion import window, MOVES
    if clip=='Burst':
        move = MOVES['milu']['ultimate']
        h = move['hit']/move['frames']
        rise = window(u,h*.43,h,h+.06,.88)
        loc[1] += .063*rise
        loc[2] += .066*rise
        q['Thigh.R'][0] += 9*rise
        q['Shin.R'][0] += 11*rise

