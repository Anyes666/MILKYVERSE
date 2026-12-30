"""Second courses of fabric, split skirts and ornamental seams.

Dress units are native metres. All panels use the garment's existing
pelvis/thigh skinning field, including on the inner folds of a turn.
"""
import numpy as np
from travellers import pi, rgb, blend, unit, V, WHITE, MILK
from wardrobe_forms import panel, cut, LIGHT, METAL

TAU=2*pi
# Inner dye, piping, facing, scallop frequency, exposed drop, flare.
FLOUNCES={
    'ember':('BC3926','FFC45A','FFEDCF',16,.029,.005),
    'moss': ('689842','FFF5CB','FFFFF0',16,.039,.009),
    'volt': ('75309C','FEE9AA','F5CAFE',12,.041,.013),
    'frost':('668BCD','D7F7FF','FFFDFC',20,.042,.014),
    'luna': ('6147AE','FFE698','D5BEFF',16,.034,.009)
}


def sew_together(m,points,color):
    """Wrap one uninterrupted strip, including the underturn, around the body."""
    h,n=len(points),len(points[0])
    i=np.arange(n*(h-1)).reshape(h-1,n)
    j=np.roll(i,-1,axis=1).ravel()
    i=i.ravel()
    tri=np.vstack((np.c_[i,j,j+n],np.c_[i,j+n,i+n]))
    m.mesh(np.vstack(points),tri,np.vstack(color))


def flounce(m,edge):
    """The hem has a turned edge and a second gathered lining at the seam."""
    under,trim,face,count,width,flare=FLOUNCES[m.k]
    under,trim,face=map(rgb,(under,trim,face))
    n=len(edge)*2
    a=np.arange(n)*TAU/n
    # Sample the same vertices that control the first layer, including
    # the raised front and the bias of the asymmetrical cat-musician dress.
    seam=np.empty((n,3))
    seam[::2]=edge
    seam[1::2]=(edge+np.roll(edge,-1,axis=0))*.5
    out=unit(seam*V([1,0,1]))
    ruffle=.5+.5*np.cos(a*count+.44*np.sin(3*a))
    arc=.5+.5*np.cos(.5*a*count)
    hang=width*(.62+.23*arc+.29*ruffle)
    if m.k=='luna':hang*=.85+.19*np.cos(a)
    hang=np.minimum(hang,np.maximum(.009,seam[:,1]-.151))
    # A narrow shadow at the seam, a light-facing ridge and a contrasting edge.
    points=[];colors=[]
    for t,r,ink in (
            (.06,-.038,under*.41),(.85,-.015,under*.48),
            (1,-.006,under*.76),(1.015,.001,face*.88),
            (.925,.003,face),(.8,.003,trim),(.72,.002,face*.74),
            (.53,0,face),(.23,-.003,blend(under,face,.69)),
            (-.09,-.014,under*.57)):
        gather=(.012*(ruffle-.54)+.003*np.cos(a*3*count))*max(0,t)
        drift=flare*t+r+gather
        p=seam+out*drift[:,None]
        p[:,1]-=t*hang
        points.append(p)
        colors.append((.65+.35*ruffle[:,None])*ink)
    sew_together(m,points,colors)


class Seam:
    """Interpolate along sections of the cut skirt, in angular coordinates."""
    def __init__(self,rows):
        self.samples=V([rows[i][0] for i in (2,8,9,10,11,12)])
        self.n=self.samples.shape[1]
        self.stops=V([0,.028,.056,.098,.146,.175])/.175

    def at(self,angle,t,lift=0):
        a,t=np.broadcast_arrays(V(angle),V(t))
        u=a*self.n/TAU
        i=np.floor(u).astype(int)
        j=np.searchsorted(self.stops,t,side='right').clip(1,len(self.stops)-1)
        f=(t-self.stops[j-1])/(self.stops[j]-self.stops[j-1])
        def ring(h):
            return blend(self.samples[h,i%self.n],self.samples[h,(i+1)%self.n],u-i)
        p=blend(ring(j-1),ring(j),f)
        return p+unit(p*[1,0,1])*np.asarray(lift)[...,None]


def split_panel(m,seam,a0,a1,bottom,dye,edge,lift=.008,top=.948):
    """Curved, bound overskirt. The lower border may hang below the base coat."""
    n=max(9,round(abs(a1-a0)*13)+1)
    v,u=np.meshgrid(V([0,.034,.094,.138,.31,.59,.82,1.]),
                    np.linspace(0,1,n),indexing='ij')
    hem=bottom(u)
    t=hem+(top-hem)*v
    a=a0+(a1-a0)*u
    grid=seam.at(a,np.clip(t,0,1),lift+.004*(1-v)*np.sin(pi*u))
    grid[:,:,1]+=np.minimum(0,t)*.115
    light=.83+.14*np.cos(4*pi*u)+.05*np.cos(6*pi*u)
    tone=blend(rgb(dye[0]),rgb(dye[1]),v**.72)
    color=tone*light[...,None]
    color[0]*=.72
    color[1]=rgb(edge)
    color[2]=rgb(edge)*.90
    color[3]*=.71
    panel(m,grid,color,.006,lining=rgb(dye[0])*.54)
    return grid


def hemwork(outfit,rows):
    m=outfit.m
    k=m.k
    edge=rows[2][0]
    seam=Seam(rows)
    if k in FLOUNCES:
        flounce(m,edge)
    if k=='brook':
        # The twin stripes meet beneath the open front of the sailor tunic.
        grid=split_panel(m,seam,-1.53,1.53,
                         lambda u:.022+.14*(1-abs(2*u-1))**5+.07*(2*u-1)**4,
                         ('132F6E','334DA0'),WHITE,.006,top=.687)
        ridge=grid[4]+unit(grid[4]*[1,0,1])*.0036
        m.path(ridge,.0023,WHITE,5,axis=(0,1,0))
        for s in (-1,1):
            m.ball(seam.at(.53*s,.565,.013),(.010,.010,.005),LIGHT,N=8,M=5,mat=3)
    if k=='gale':
        # Cutaway panels follow the wing sweep and the contrasting mail strap.
        for side in (-1,1):
            split_panel(m,seam,side*.23,side*1.72,
                        lambda u:.16+.21*(1-u)**3-.37*np.sin(pi*u)**2,
                        ('176E60','4FBF83'),LIGHT,top=.44 if side<0 else .8)
            for t in (.075,.20):
                u=np.linspace(0,1,9)
                a=side*(.66+.62*u)
                y=t+.18*u**2
                m.path(seam.at(a,y,.014),.0056*np.where((u>0)&(u<1),np.sin(pi*u)**.55,0),MILK,6,axis=(0,1,0))
    if k=='moss':
        # Leaf-shaped side openings bordered in a softer lime-green silk.
        for side in (-1,1):
            u=np.linspace(0,1,23)
            a=side*(.09+1.15*u)
            t=.64-.48*np.sin(pi*u**.8*.82)
            m.path(seam.at(a,t,.0068),.007*np.where((u>0)&(u<1),np.sin(pi*u)**.41,0), 'E4F380',6,axis=(0,1,0))
            stem=seam.at(a,.105+t,.008)
            m.path(stem,.0028, 'FFDE79',5,axis=(0,1,0),mat=METAL)
    if k=='dune':
        # A broad leather tool-guard, double stitched at the two bottom corners.
        grid=split_panel(m,seam,-1.075,1.04,
                         lambda u:-.28+.50*np.abs(u*2-1)**3,
                         ('68321D','A85C2E'),'F3B266',.012)
        lower=grid[3]+unit(grid[3]*[1,0,1])*.004
        m.path(lower,.0026,'FFD17B',5,axis=(0,1,0))
        for side in (-1,1):
            for col in (3,6):
                v=lower[col if side<0 else -col-1]
                m.ball(v+[0,.013,.004],(.008,.008,.005),LIGHT,N=8,M=5,mat=METAL)
        stamp=seam.at(0,.18,.024)
        cut(m,stamp,V([(0,.024),(.024,0),(0,-.024),(-.024,0)]),.006,'E29036')
        cut(m,stamp+[0,0,.004],V([(0,.013),(.013,0),(0,-.013),(-.013,0)]),
            .008,('25313C','3A826E','9AFBCA'),1)
    if k in ('volt','luna','ember'):
        # Pin the two ends into the waistband. The lowest part of the chain
        # follows the surface of the folds instead of swinging through a leg.
        for side in (-1,1):
            u=np.linspace(0,1,36)
            angle=(.13+u*1.51)*side
            t=.84-np.sin(pi*u)*(.29 if k=='volt' else .215)
            if k=='volt':t+=.044*side*np.sin(angle)
            m.path(seam.at(angle,t,.008),.0037,LIGHT,5,axis=(0,1,0),mat=3)
            mid=.87*side
            p=seam.at(mid,.50 if k=='volt' else .59,.013)
            normal=unit(p*[1,0,1])
            ax=V([normal[2],0,-normal[0]])
            outline=V([(0,.018),(.012,0),(0,-.025),(-.012,0)])
            cut(m,p,outline,.007,LIGHT,axis=ax)
            jewel={'volt':'E866BB','luna':'6E81FF','ember':'C62E22'}[k]
            cut(m,p+normal*.005,outline*.67,.006,('651F32',jewel,WHITE),1,axis=ax)

