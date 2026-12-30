"""Paired eyelid curves and a tiny rounded laugh, sculpted in object space.
The compressed iris retracts behind the face before the lid meets the cheek.
"""
from porcelain import *
from actor_rig import SIDES

KEYS=['Blink.L','Blink.R','Laugh','Arc.L','Arc.R']
def mount(rose,x,r):
    # Measure in the same face plane as the point on the open model.
    a=Face(rose)
    fc=15 if rose else 19
    d=a.depth(x-fc,r-a.tilt*(x-fc))
    return d

def add(m,rose):
    # Closed rests inside the skin. Posing pushes the cavity and tongue over
    # the face surface, under the original raised line of the smiling mouth.
    x0,r0=(24,599) if rose else (19,587)
    t=np.linspace(-1,1,26)
    x=x0+t*22
    r=r0-5.7*t*t-1.15*t**6
    u=np.linspace(0,1,8)[:,None]
    r=r+.22*u
    x=x+r*0
    z=mount(rose,x,r)-1.8
    rim=1-t**2
    interior=mix('782640','C24B56',smooth(.06,.63,u))
    tongue=mix('E66178','FF9988',smooth(.65,.99,u))
    color=mix(interior,tongue,smooth(.53,.67,u-t*t*.42))
    q=np.stack([x,z,r],-1)
    patch(m,'laugh-interior',q,color,'Smile','eye',[0,1,0],loop=False)
def expression(p,rose):
    changes=np.zeros((len(KEYS),len(p.xyz),3))
    x,d,r=p.xyz.T
    if p.name=='laugh-interior':
        t=(x-(24 if rose else 19))/22
        u=np.broadcast_to(np.linspace(0,1,8)[:,None],(8,26)).ravel()
        amp=1-t*t
        y=r-(1.4+3.1*amp)+u*(20 if rose else 18)*np.maximum(amp,0)**.68
        y+=u*1.4*amp
        z=mount(rose,x,y)+2.1
        changes[2]=np.c_[x,z,y]-p.xyz
    elif p.name.startswith('smile'):
        t=(x-(24 if rose else 19))/22
        changes[2,:,2]=-1.4-3.1*(1-t*t)
        changes[2,:,1]=2.1
    for index,(s,dot) in enumerate(SIDES):
        if 'Eye'+dot not in p.weights and 'Iris'+dot not in p.weights and p.name!='lid-crease'+dot:continue
        x0=15 if rose else 19
        e=514-s*6 if rose else 492-s*.26
        cx=113.7 if rose else 97.5
        w=61.5 if rose else 54.5
        def arc(a):return e+10-17*(1-a*a)-4.5*a
        u=(s*(x-x0)-cx)/w
        if p.name=='upper-lid'+dot:
            t=np.repeat(np.linspace(0,1,35),10)
            u=(t-.5)*2.
            a=np.tile(2*np.pi*np.arange(10)/10,35)
            width=.4+(5.5+4.9*t)*np.sin(t*np.pi)**.71
            xx=x0+s*(cx+u*(w-2))
            y=arc(u)+np.cos(a)*width
            z=mount(rose,xx,y)+3.5+.42*np.sin(a)*width
        elif p.name.startswith('lashes-'):
            k=int(p.name.split('-')[1][0])
            t=np.repeat(np.linspace(0.,1.,11),7)
            a=np.tile(2*np.pi*np.arange(7)/7,11)
            u=.47+.145*k
            xx=x0+s*(cx+u*(w-2)+(8+3*k)*t)
            width=np.maximum(.01,(1-t))**1.42*(3.9+k*.78)
            y=arc(u)-(.1+k)*2*t+np.sin(np.pi*t)*2+width*np.cos(a)
            z=mount(rose,xx,y)+5+8*t*t+.46*width*np.sin(a)
        else:
            xx=x
            y=arc(u)+.016*(r-e)
            z=mount(rose,xx,y)-6.0
            if p.name.startswith('lid-crease'):
                y-=12;z=mount(rose,xx,y)-2.8
        changes[index]=np.c_[xx,z,y]-p.xyz
        if 'Iris'+dot in p.weights:
            # Corrective pose. Move the visible lids over an almost round iris.
            # Compress its polar caps and their inset detail as they disappear.
            radial=np.sqrt(np.maximum(.0,1-u*u))
            seam=arc(u)
            top=e-8*u-(48 if rose else 45)*radial
            bottom=e-8*u+(48 if rose else 45)*radial
            bottom-=(9 if rose else 3.4)*smooth(.62,1.,radial)
            lo=(top+seam)*.5
            hi=(bottom+seam)*.5
            front=np.clip((r-e)/43.,-1,1)
            projected=e+(r-e)*.955
            # Smooth shoulders instead of a hard collapse at the eye rim.
            def shoulder(a):
                return np.logaddexp(0.,.35*a)/.35
            target=lo+shoulder(projected-lo)-shoulder(projected-hi)
            delta=target-(r+y)*.5
            # Preserve depth ordering inside the lens; a few pixels under
            # the lids hide the contours curling away behind the cheek.
            mid=(z+d)*.5
            target_d=mid+.58*(mount(rose,x,target)-mount(rose,x,e))
            target_d+=1.6+1.8*front*front
            changes[index+3,:,2]=delta
            changes[index+3,:,1]=target_d-mid
    return changes
