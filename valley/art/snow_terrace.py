"""A walkable northern lip; centimetre heights use the same diagonal as Valley.ground."""
from math import hypot, pi, cos, sin


def snow_terrace(data, height, prop, item):
    g=data['grid']
    h=g['heights']
    step=g['step']
    # Preserve the arena and the outer seam with the distant terrain.
    # The accessible limit is z=446. Blend the north face down behind it.
    for j in range(g['nz']):
        z=g['z']+j*step
        if z<=432 or z>=456:
            continue
        for i in range(g['nx']):
            x=g['x']+i*step
            r=abs(x-5)
            if r>32:
                continue
            k=j*g['nx']+i
            cur=h[k]/100
            edge=max(0,r-7)
            shoulder=.31*min(2,edge)+max(0,edge-2)*1.29
            pad=36.10-shoulder
            if r<=7:
                y=pad
            else:
                y=max(cur,pad)+max(0,1.4-abs(cur-pad))**2/5.6
            if z>448:
                a=(456-z)/8
                y=cur+(y-cur)*a*a*(3-2*a)
            h[k]=round(100*y)
    data['paths'].append([[5,431],[5,437],[5,441]])
    # Keep the walk, lanterns and the passage between the two parapets
    # clear. Move existing tufts to the shoulders in their original order.
    rim=[(-1,439.4),(-1,442),(.6,445.6),(2.3,446.9),(7.7,446.95),
         (9.4,445.7),(11.1,442),(10.9,439),(2,435.2),(8,435.2)]
    n=0
    for o in data['props']+data['village']:
        if not o['k'].startswith(('Tree','Rock','Shrub','Flowers','Meadow')):
            continue
        x,z=o['x'],o['z']
        if z<=432 or abs(x-5)>34:
            continue
        if hypot(x-5,z-441)<6.38 or abs(x-5)<2 and 434<=z<=448:
            x,z=rim[n%len(rim)]
            n+=1
            o.update(x=x,z=z,s=round(min(o['s'],.65),3))
        o['y']=height(x,z)
    prop('SnowLook',5,441,tag='snowcourt')
    for sign in (-1,1):
        prop('SnowLight',round(5+sign*4.2,2),443.25,1,.70,sign*pi/10,tag='snowwest' if sign<0 else 'snoweast')
        # Late alpine blooms at the stone rim and by the steps.
        for index in range(13):
            angle=pi*(-.36+.61*index/12)
            spread=6.25+.62*(index%3)
            x=round(5+sign*spread*cos(angle),3)
            z=round(441+spread*sin(angle),3)
            prop('Flowers'+str((0,3,2,3,0)[index%5]),x,z,.67+.074*(index%4),0,angle*7,original=True)
    item('snow','wish','望雪台',5,441)
