"""Mobile set dressings with separate mechanical pivots and restrained motion."""
import numpy as np
from motion import ramp, region, pulse, actions

def fitting(r):
    x,y,z=r.x,r.y,r.z
    u,v,d=r.whd
    k=r.key
    if k in (1852,1903,1946):
        h,back={1852:(.415,-.292),1903:(.39,-.165),1946:(.54,-.33)}[k]
        r.joint('lid','base',(0,h,d*back),ramp(y,h-.023,h+.044)*ramp(z/d,.052,-.107))
        if k==1946:
            r.joint('orrery','base',(0,.71,-.115),ramp(y,.53,.67)*region(z/d,-.24,.16,.066)*region(x/u,-.29,.21,.064))
        for name,t,a,b,w,g,q,*_ in actions(r):
            r.move('lid',b*1.4+9*w+13*g-5*q)
            if k==1946:
                r.move('orrery',0,9*b+25*w-14*g,4*g)
    elif k in (1898,1931,1941):
        h={1898:.613,1931:.626,1941:.656}[k]
        r.joint('gimbal','base',(0,h,0),ramp(y,.225,.347))
        m=region(x/u,-.258,.258,.057)*region(y,h-.224,h+.207,.051)
        r.joint('dial','gimbal',(0,h,0),m*ramp(y,.267,.325))
        for name,t,a,b,w,g,q,*_ in actions(r):
            r.move('gimbal',4*b+5*w,8*b+14*w-14*g+8*q)
            r.move('dial',1.5*b-1.8*w,2*g,(-3 if k==1941 else 4)*np.sin(a)+4*w+3*g)
    elif k in (1874,1869,1921,1926,1936):
        px,h,pz={1874:(.413,.78,0),1869:(.225,.457,.006),1921:(-.26,.618,.03),1926:(.31,.789,0),1936:(.387,.756,.022)}[k]
        if k in (1874,1936):
            m=ramp(x/u,px-.08,px-.02)*ramp(y,h+.02,h-.073)*ramp(y,.036,.104)
        elif k==1869:
            m=ramp(x/u,.044,.246)*ramp(y,.06,.18)
        elif k==1921:
            m=region(x/u,-.391,-.149,.05)*region(y,.214,.56,.102)
        else:
            m=ramp(y,.641,.75)
        r.joint('pendant','base',(u*px,h,d*pz),m)
        for name,t,a,b,w,g,q,*_ in actions(r):
            r.move('pendant',7*b+5*w-8*g,4*b+8*q,(5 if k!=1926 else 2)*np.sin(a)+7*w*np.cos(2*a)+3*g)
    elif k==1918:
        r.joint('shoot','base',(0,.466,0),ramp(y,.408,.531)*ramp(abs(x/u),.318,.22))
        for name,t,a,b,w,g,q,*_ in actions(r):
            r.move('shoot',5*b+9*g,3*np.sin(a)+7*w,5*np.sin(a)+7*w+4*q)
    else:
        # Headset, docking pads, lantern leaves and exhaust vanes.
        for s,side in ((1,'L'),(-1,'R')):
            cutoff,h={1857:(.331,.462),1862:(.178,.576),1880:(.34,.47),1905:(.217,.7)}[k]
            m=ramp(s*x/u,cutoff-.047,cutoff+.028)*ramp(y,.11,.197)
            if k==1880:
                m*=ramp(z/d,.15,.38)
            r.joint('latch'+side,'base',(u*s*cutoff,h,0),m)
        for name,t,a,b,w,g,q,*_ in actions(r):
            for s,side in ((1,'L'),(-1,'R')):
                r.move('latch'+side,3*b+3*w+2*g,s*(3*b+9*g+4*q),s*(2*b+7*w+3*g))

def vehicle(r):
    x,y,z=r.x,r.y,r.z
    k=r.key
    u,v,d=r.whd
    sailing=k in (1875,1919,1922,1942)
    parked=k in (1894,1904,1937,1947)
    flight=k in (1891,1908,1913,1927,1932)
    r.joint('hull','base',(0,.31,0),ramp(y,.06,.302) if parked or flight else 1.)
    if sailing:
        r.joint('mast','hull',(0,.397,0),ramp(y,.328,.508))
    if k in (1922,1942,1947) or flight or k in (1894,1904):
        for s,side in ((1,'L'),(-1,'R')):
            m=ramp(x/u*s,.195,.319)*ramp(y,.15,.271)
            if k in (1922,1942,1947):
                m*=ramp(y,.458,.597)
            r.joint('foil'+side,'mast' if sailing else 'hull',(s*.21*u,.561 if not parked else .532,0),m)
    elif k==1937:
        r.joint('beacon','hull',(0,.855,0),ramp(y,.822,.897))
    for name,t,a,b,w,g,q,*_ in actions(r):
        if sailing:
            r.move('hull',1.9*b+2.3*w,1.5*b+3.5*q+3.1*g,1.6*np.cos(a)+1.5*g,dy=.021*b+.02*w)
            r.move('mast',1.6*b+3*g,3*np.sin(a-.35)+7*w-3*q,1.5*b)
        elif parked:
            r.move('hull',1.2*b+2*w-3*g,2*b-4*q,1.2*b,dy=.008*b+.021*g)
        else:
            r.move('hull',1.1*b+2*w-2*g,1.3*b+3*q,1.7*b+3*g,dy=.007*b+.016*w)
        if 'foilL' in r.names:
            for s,side in ((1,'L'),(-1,'R')):
                amp=1.5 if parked else 3.
                r.move('foil'+side,amp*b+3*w+4*g,s*(2*b+3*q),s*(amp*np.sin(a-.41)+4*w+6*g))
        if 'beacon' in r.names:
            r.move('beacon',0,11*np.sin(a)+18*g+11*w)


