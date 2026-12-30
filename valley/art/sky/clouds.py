"""Project a small ensemble of synthetic cumulus volumes into the valley sky.

The drawing is not a colour plate. RGB encode angular extinction, daytime
scattering and sunset scattering. The second texture holds cirrus coverage.
All fields wrap around the meridian. No external assets, models or GPU.
"""
from pathlib import Path
from math import cos, sin, pi, radians
import numpy as np
import cv2

ROOT = Path(__file__).resolve().parents[3] / 'game/assets'
W, H = 4096, 1024
SY = H/(W/(2*pi)*1.4)
rng = np.random.default_rng(20261226)
random = rng.uniform
cv2.setNumThreads(2)


def band(a, b, data):
    x = np.clip((data-a)/(b-a), 0, 1)
    return x*x*(3.-2*x)


def wind(shape, base, gain=0.51):
    """Fractal 3D condensation noise in a compact local box."""
    nz, ny, nx = shape
    out = np.zeros(shape, 'f')
    scale = base
    amp = 1.
    while scale >= 1.23:
        m = (np.array(shape) / scale).astype('i')+2
        noise = rng.standard_normal(m, dtype='f')
        for i in range(nz):
            k = int(i / scale)
            t = i / scale - k
            t = t*t*(3-2*t)
            slab = noise[k]*(1-t)+noise[k+1]*t
            out[i] += cv2.resize(slab, (nx,ny), interpolation=cv2.INTER_CUBIC)*amp
        scale /= 2
        amp *= gain
    return out


def irradiance(volume, longitude, sunheight, factor):
    """March from the brightest face. A little diffusion models multiple scattering."""
    a = radians(-117.26-longitude)
    sun = np.array([cos(a), sunheight, sin(a)])
    k = np.argmax(abs(sun))
    axes = [k]+[i for i in range(3) if i!=k]
    i,j,h = sun[axes]
    step = (np.linalg.norm(sun)/abs(i))*factor
    ray = np.float32([[1, 0, h/abs(i)], [0, 1, j/abs(i)]])
    slices = volume.transpose(axes)[::-1 if i>0 else 1]
    result = np.empty_like(volume)
    light = result.transpose(axes)[::-1 if i>0 else 1]
    size = (light.shape[2],light.shape[1])
    depth = np.zeros(slices.shape[1:], 'f')
    for layer, visibility in zip(slices,light):
        front = cv2.warpAffine(depth,ray,size,flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP)
        tau = layer*step
        visibility[:] = np.exp(-.156*(front+tau*.45))
        depth = cv2.GaussianBlur(front+tau,(5,5),.86)
    return result


def puff(az, elev, span, rise, bend=.0):
    """A wind-leaning bank. Clumps grow out of the previous volume instead
    of sharing a common centre or repeating the same scalloped silhouette."""
    px = W/360.
    res = 2.42 if span>=24. else 1.73 if span>=12. else 1.12
    w, h = span*px*.5/res, rise*px/res
    ox, oy = int(w*1.24+5), int(h*.39+5)
    oz = int(min(w*.72,h*.89)+5)
    volume = np.full((2*oz+1,int(h*1.29+oy+7),ox*2+1), -99, 'f')

    def mass(x, y, z, rx, ry, rz):
        x+=ox+y*bend
        z+=oz
        y+=oy
        xa,ya,za = np.maximum(0, (np.array([x-rx,y-ry,z-rz])-6).astype('i'))
        xb,yb,zb = np.minimum(volume.shape[::-1], (np.array([x+rx,y+ry,z+rz])+7).astype('i'))
        if xa>=xb or ya>=yb or za>=zb:
            return
        depth=((np.arange(za,zb,dtype='f')-z)/rz)**2
        vertical=((np.arange(ya,yb,dtype='f')-y)/ry)**2
        side=((np.arange(xa,xb,dtype='f')-x)/rx)**2
        inside=(1.-depth[:,None,None]-vertical[None,:,None]-side[None,None,:])*(.51*min(rx,ry,rz))
        tile=volume[za:zb,ya:yb,xa:xb]
        np.maximum(inside,tile,out=tile)

    hump = random(-.34,.37)*w
    # Flat shaded shelf, two sloping flanks and a few strong updrafts.
    for i in range(11):
        u=random(-.86,.85)
        mass(u*w,random(.005,.084)*h,random(-.21,.21)*oz,
             random(.15,.32)*w,random(.037,.157)*h,.38*oz)
    for i in range(11):
        x=(-.85+.17*i+random(-.051,.045))*w
        bulge=np.exp(-((x-hump)/(.49*w))**2)
        top=h*(.16+.91*bulge)*random(.618,.95)
        r=min((.14+.61*random())*w,top*.58,w*random(.15,.36))
        z=random(-.16,.19)*oz
        y=top*.49
        length=min(.61*oz,.86*r)
        if abs(x)+r>w:r=min(r,w*1.04-abs(x))
        mass(x,y,z,r,.56*top,length)
        # Round mound and overlapping side bubbles.
        for j in range(10):
            a = random(0,2*pi)
            up = random(-.65,1)
            if j==0:up=1.
            width = (1-up*up)**.5
            sub = min(.154*w,random(.182,.53)*r)
            xx=x+width*r*cos(a)*.95
            yy=y+up*top*.46
            zz=z+width*length*sin(a)*.86
            b=sub*random(.61,.94)
            mass(xx,yy,zz,sub,b,b)
            for f in range(5):
                a1=random(0,2*pi)
                high=random(-.84,.99)
                d=(1.-high*high)**.5
                s=random(.154,.42)*b
                mass(xx+.95*sub*d*cos(a1),yy+b*.94*high,zz+b*d*sin(a1),s,s*.86,s)
    offset=wind(volume.shape,max(3.6,min(w,h)*.161),.59)
    yy=np.arange(volume.shape[1],dtype='f')[None,:,None]-oy
    edge=offset*(.48+min(h,w)*.018)
    storm=band(-1.52,2.6,np.minimum(volume+edge, yy+h*.088+edge*.75))
    del volume,edge,offset
    # Integrate the transmittance from the observer. Weight each sample by
    # the part of the cloud behind it that it hides.
    transmit=np.ones(storm.shape[1:],'f')
    accum=np.empty_like(storm)
    for layer,weight in zip(storm,accum):
        absorb=1.-np.exp(-layer*(res*.168))
        weight[:]=transmit*absorb
        transmit*=1.-absorb
    alpha=1.-transmit
    def shade(elevation):
        direct=irradiance(storm,az,elevation,res)
        solar=(direct*accum).sum(0)
        # Cooler occlusion along the wet underside, warm light in the crest.
        sky=band(-.12,.81,yy[0]/h)
        scatter=solar*(.667+.263*sky)+alpha*(.058+sky*.18)
        return np.minimum(alpha,scatter)
    ink=np.stack([alpha,shade(1.347),shade(.188)],axis=-1)
    new_w, new_h=int(ink.shape[1]*res),int(ink.shape[0]*res*SY)
    pixels=cv2.resize(ink,(new_w,new_h),interpolation=cv2.INTER_CUBIC)
    return (round(W*(.5+az/360)-.5*new_w),round(elev*px*SY-oy*SY*res),np.clip(pixels,0,1))


def layer(c, bank, strength):
    x0,y0,data=bank
    height,width=data.shape[:2]
    y1,y2=max(0,y0),min(H,height+y0)
    for x in (x0-W,x0,x0+W):
        left,right=max(x,0),min(W,x+width)
        if left>=right:continue
        src=data[y1-y0:y2-y0,left-x:right-x]*strength
        dest=c[y1:y2,left:right]
        dest[:]=dest*(1-src[:,:,:1])+src


def field(x,y=None):
    nx,ny=round(W/x),round(H/(y or x))
    g=rng.standard_normal((ny,nx),dtype='f')
    return cv2.remap(g,X*(nx/W),Y*(ny/H),cv2.INTER_CUBIC,borderMode=cv2.BORDER_WRAP)


def strata(*octaves):
    out=np.zeros_like(Y)
    for dx,dy,gain in octaves:
        out+=field(dx,dy)*gain
    return out


def advect(grid,u,v):
    return cv2.remap(grid,u.astype('f'),v.astype('f'),cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP)


def ice():
    # Wisps in a separate high-altitude jet stream.
    w=strata((293,221,18.2),(145,112,6.25),(72,46,2),(26,13,.83))
    streak=strata((194,26,.56),(117,11,.48),(62,4,.27),(37,2,.17),(10,1,.086))
    wave=26*np.sin(2*pi*X/W*4+Y*.005)
    ribs=advect(streak,X+w,Y+wave+w)
    pocket=field(375,142)*.53+field(135,49)*.28
    feather=band(-.02,1.44,ribs*.71+pocket)
    return feather*band(24,173,Y)*band(1010,670,Y)


def dustband():
    # Great circle of an oblique galactic plane in the sky hemisphere.
    # Two different gas densities cut a dark rift through the brightest arc.
    az=(X/W-.5)*np.float32(2*pi)
    elevation=Y/H*1.4
    normal=np.sin(elevation)*.665+np.cos(elevation)*(.315*np.sin(az)-.677*np.cos(az))
    upper=band(1.,.899,Y/H)*band(.031,.16,Y/H)
    large=strata((167,127,.56),(73,47,.35),(32,27,.24),(17,12,.14))
    speck=strata((6,5,.62),(3,3,.32),(1.62,1.4,.315))
    near=normal+.054*large
    feature=np.exp(-92.*near**2)
    rift=np.exp(-982.*(near-.016*speck+.014*np.sin(az*11.))**2)
    weight=.48+.42*large+.079*speck
    mist=feature*(weight-.31*rift)+.34*np.exp(-19.*normal**2)
    purple=(.44+.37*field(94,91)+.143*speck)*np.exp(-58.*(near+.11)**2)
    return np.minimum(1,upper*mist),np.minimum(1,upper*purple)


def store(name, pixels):
    data=np.rint(np.clip(pixels*255.,0,255)).astype('uint8')
    path=ROOT/('valley-sky-'+name+'.webp')
    assert cv2.imwrite(str(path),data[::-1,:,::-1],[cv2.IMWRITE_WEBP_QUALITY,101])
    assert np.array_equal(data,cv2.imread(str(path))[::-1,:,::-1])
    print(path.name,path.stat().st_size,flush=True)

def bake():
    c=np.zeros((H,W,3),'f')
    for i in range(22):
        low=(-174+16.3*i+random(-5,5),random(1.7,6.2),random(10,29),random(3,9))
        layer(c,puff(*low),.74)
    print('low bank',flush=True)
    for bank in [(-173,11,36,14,-.19),(-147,8,25,7,.29),(-92,7,32,17,.04),
                 (-67,21,13,4),(-53,9,43,21,.23),(-25,14,21,8,-.25),
                 (13,6.5,46,22,.17),(37,15,22,7),(52,22,14,5),
                 (82,8,49,19,.28),(102,18,26,9),(126,13,23,7),(150,6,44,22,-.21)]:
        layer(c,puff(*bank),1)
    print('towers',flush=True)
    for i in range(18):
        layer(c,puff(random(-180,180),random(12.5,33),random(5,18),random(1.6,4)),random(.6,.92))
    u=X+strata((133,104,4.4),(59,44,3.1),(18,16,1.56),(8,7,.72),(3.5,3,.39))
    v=Y+strata((120,72,2.8),(51,36,1.98),(14,16,1.32),(7,6,.78),(3,3,.34))
    c=advect(c,u,np.clip(v,0,H-1))
    c*=band(12,135,Y)[:,:,None]
    store('clouds',c)
    a,b=dustband()
    h=cv2.resize(np.stack([ice(),a,b],axis=-1),(2048,512),interpolation=cv2.INTER_AREA)
    store('cirrus',h)


if __name__=='__main__':
    Y, X = np.mgrid[0:H,0:W].astype('f')
    bake()
