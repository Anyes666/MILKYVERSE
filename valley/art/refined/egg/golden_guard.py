"""MilkEgg | 玉嶂 • procedural pigment, tailored mantle and cloisonné.
Run with Python + numpy, scipy and Pillow, then blender -b -t 6 -P studio.py.
Inputs are the original production skeleton, skin, shape keys and action bytes.
"""
from pathlib import Path
import json, struct, io
import numpy as np
from numpy import pi, cos, sin, exp, abs, hypot
from PIL import Image
from scipy.interpolate import PchipInterpolator

HERE=Path(__file__).resolve().parent
BASE=HERE.parent/'base/party-egg.glb'
OUT=HERE.parents[3]/'game/assets/party-egg.glb'
raw=BASE.read_bytes()
end=20+struct.unpack_from('<I',raw,12)[0]
g=json.loads(raw[20:end])
data=bytearray(raw[end+8:])
tau=2*pi
def read(i):
    ac=g['accessors'][i]
    bv=g['bufferViews'][ac['bufferView']]
    return np.frombuffer(data,'<f4',offset=bv['byteOffset'],count=bv['byteLength']//4).reshape(ac['count'],-1).copy()
def view(blob):
    data.extend(bytes((-len(data))%4))
    v=dict(buffer=0,byteOffset=len(data),byteLength=len(blob))
    data.extend(blob)
    g['bufferViews'].append(v)
    return len(g['bufferViews'])-1
def accessor(x,kind='VEC3',code=5126,bounds=False):
    arr=np.ascontiguousarray(x,dtype={5126:'<f4',5123:'<u2',5121:'u1'}[code])
    assert np.isfinite(arr).all()
    ac=dict(bufferView=view(arr.tobytes()),count=len(arr),componentType=code,type=kind)
    if bounds:ac.update(min=arr.min(0).tolist(),max=arr.max(0).tolist())
    g['accessors'].append(ac)
    return len(g['accessors'])-1
def save():
    g['buffers'][0]['byteLength']=len(data)
    j=json.dumps(g,separators=(',',':')).encode('utf8')
    j+=b' '*((-len(j))%4)
    data.extend(bytes((-len(data))%4))
    OUT.write_bytes(struct.pack('<4s4I',b'glTF',2,28+len(j)+len(data),len(j),0x4e4f534a)+j+struct.pack('<2I',len(data),0x004e4942)+data)
    tri=sum(g['accessors'][p['indices']]['count']//3 for m in g['meshes'] for p in m['primitives'])
    print(OUT, OUT.stat().st_size,'bytes',tri,'triangles')
    assert tri<65000 and OUT.stat().st_size<7000000
def texture(name,rgb,replace=False):
    b=io.BytesIO()
    Image.fromarray(np.clip(rgb+.5,0,255).astype('uint8')).save(b,format='PNG')
    image=dict(name=name,mimeType='image/png',bufferView=view(b.getvalue()))
    if replace:
        g['images'][0]=image
        return 0
    idx=len(g['images'])
    g['images'].append(image)
    g['textures'].append(dict(sampler=0,source=idx))
    return len(g['textures'])-1
def smooth(x,a,b):
    t=np.clip((x-a)/(b-a),0,1)
    return t*t*(3-2*t)
def mix(a,b,t):
    return np.asarray(a)+(np.asarray(b)-np.asarray(a))*np.asarray(t)[...,None]
def coords(w,h):
    return np.meshgrid((np.arange(w,dtype='f')+.5)/w,(np.arange(h,dtype='f')+.5)/h)
def paint_iris():
    u,v=coords(512,512)
    x,y=2*u-1,1-2*v
    r=hypot(x,y)
    a=np.arctan2(y,x)
    c=mix([208,247,110],[21,105,75],smooth(y,-.83,.45))
    rays=.5+.18*sin(a*39+.2*sin(r*19))+.21*cos(a*63+.2*sin(a*21))+.11*sin(a*103)
    c=mix(c,[253,255,178],rays*.47*smooth(y,.37,-.66)*smooth(r,.95,.71))
    c=mix(c,[14,55,57],.82*smooth(y,-.13,.84)+.12*smooth(r,.78,.9))
    # Deep upper pupil, luminous lower iris and soft green caustic.
    d=hypot(x/.632,(y-.13)/.702)
    c=mix(c,[39,98,48],.62*smooth(d,1.09,1.025))
    c=mix(c,mix([38,36,57],[12,17,30],smooth(y,-.5,.49)),smooth(d,1.02,.97))
    c=mix(c,[30,29,39],smooth(r,.844,.934))
    c=mix(c,[184,228,250],.15*exp(-((y-.56-.22*x)**2/.036+x*x/.78)))
    # Two windows and a reflected point of warm light, painted on the moving cornea.
    for xx,yy,w,h,b in [(-.33,.38,.207,.234,1),(.38,-.38,.09,.098,.98),(-.54,.03,.048,.053,.91)]:
        k=hypot((x-xx)/w,(y-yy)/h)
        c=mix(c,[255,255,235],exp(-k*k*.41)*.29)
        c=mix(c,[255,255,252],b*smooth(k,1.05,.89))
    texture('Jade iris | twin windows',c,True)
    g['materials'][0]['pbrMetallicRoughness']['roughnessFactor']=.26
    g['materials'][0]['extensions']['KHR_materials_specular']['specularFactor']=.38
    # Darken the existing lid margin, leaving its corrective blend shapes untouched.
    lid=read(9)
    upper=smooth(lid[:,0],.64,.51)
    lower=smooth(lid[:,0],.95,.705)
    pigmentation=mix([255,206,50],[255,221,80],smooth(read(7)[:,1],.60,1))
    lid=((pigmentation/255+.055)/1.055)**2.4
    lid=mix(lid,[.074,.033,.028],lower*.58)
    lid=mix(lid,[.016,.012,.024],upper*.99)
    g['materials'][1]['pbrMetallicRoughness']['roughnessFactor']=.49
    g['materials'][1]['extensions']['KHR_materials_specular']['specularFactor']=.39
    g['meshes'][1]['primitives'][0]['attributes']['COLOR_0']=accessor(lid)

def paint_shell():
    u,v=coords(2048,1024)
    a=abs(u-.5)*tau
    h=1-v
    # Cylindrical UV. Match the eye area to the sliding eyelid pigment.
    c=mix([251,182,40],[255,206,50],smooth(h,.04,.55))
    c=mix(c,[255,221,80],smooth(h,.60,1))
    nacre=sin(86*h+4*cos(5*a+2*h)+.36*sin(a*16))*sin(a*9-10*h)
    c=mix(c,[255,249,199],(.051+.044*nacre)*smooth(h,.79,.64))
    c=mix(c,[255,245,178],.30*smooth(h,.904,1))
    q=.134+.014*cos(12*a)+.008*cos(6*a)
    c=mix(c,[255,237,172],smooth(h,q+.005,q-.007))
    c=mix(c,[255,251,225],smooth(h,.125,.035))
    # Warm cheeks feathered into the shell. The small dots follow the head.
    blush=((a-.66)/.246)**2+((h-.713)/.033)**2
    c=mix(c,[255,124,86],.48*exp(-blush*.56)+.41*smooth(blush,1.34,.28))
    for aa,z,d in [(.54,.716,.006),(.623,.722,.008),(.704,.724,.0055)]:
        c=mix(c,[255,246,186],.94*smooth(hypot((a-aa)*.298,h-z),d+.0015,d-.001))
    # Three little pearl glints, and a sparse field of flecks over the back.
    for aa,z,w,d in [(.0,.949,.076,.011),(.162,.945,.037,.005),(.247,.94,.021,.003),
                       (1.10,.675,.022,.008),(1.21,.694,.045,.015),(1.33,.691,.024,.008),
                       (2.51,.781,.06,.019),(2.69,.793,.03,.011),(2.83,.785,.018,.006),
                       (1.74,.759,.028,.008),(2.02,.721,.018,.006)]:
        c=mix(c,[255,249,207],.77*smooth(hypot((a-aa)/w,(h-z)/d),1.12,.83))
    rng=np.random.default_rng(157)
    for _ in range(165):
        aa=rng.uniform(0,tau)
        z=rng.uniform(.07,.945)
        if z>.49 and abs(aa-pi)<1.36: continue
        size=rng.uniform(.0009,.0038)
        j,i=int((1-z)*1024),int(aa/tau*2048)
        ys,xs=np.s_[max(0,j-6):j+7,max(0,i-8):i+9]
        k=hypot((u[ys,xs]*tau-aa)*.29,h[ys,xs]-z)
        c[ys,xs]=mix(c[ys,xs],[255,249,221] if rng.uniform()>.21 else [232,133,42],.37*smooth(k,size+.001,size-.001))
    idx=texture('Cultured pearl | saffron shell',c)
    mat=dict(name='Egg | saffron pearl',pbrMetallicRoughness=dict(roughnessFactor=.49,metallicFactor=.015,baseColorTexture=dict(index=idx)),
             extensions={'KHR_materials_specular':dict(specularFactor=.39)})
    g['materials'].append(mat)
    m=g['meshes'][2]['primitives'][0]
    m['material']=len(g['materials'])-1
    pos=read(21)
    col=read(24)
    # Preserve the mouth's vertex painted shadows, remove the old shell tint.
    shell=col/np.stack([np.interp(pos[:,1],[0,.6,1],arr) for arr in [[.863,.956,1],[.546,.644,.753],[.095,.1,.202]]],axis=1)
    shell=np.clip(shell,0,1)
    lip=(abs(pos[:,0])<.13)&(pos[:,1]>.68)&(pos[:,1]<.76)&(pos[:,2]>.285)
    shell[~lip]=1
    shell[lip&(col[:,0]<.52)]*=np.array([.75,.81,1.83])
    m['attributes']['COLOR_0']=accessor(np.clip(shell,0,1))

# Reconstruct the mantle on the production belly. Each row follows its own level
# and inherits the original skin weights. No fixed attachments or extra bones.
P=read(21)
levels,counts=np.unique(P[:,1],return_counts=True)
levels=levels[(counts>45)&(levels>.085)&(levels<.811)]
rings=[P[P[:,1]==z] for z in levels]
rx=PchipInterpolator(levels,[p[:,0].max() for p in rings])
rz=PchipInterpolator(levels,[(p[:,2].max()-p[:,2].min())*.5 for p in rings])
cz=PchipInterpolator(levels,[(p[:,2].max()+p[:,2].min())*.5 for p in rings])
def surface(a,h,depth):
    return np.stack(((rx(h)+depth)*sin(a),h,(rz(h)+depth)*cos(a)+cz(h)),axis=-1)
def hem(a):
    return .383-.129*exp(-((1-cos(a))/.15)**.75)-.121*exp(-((1+cos(a))/.24)**.79)-.015*cos(6*a)
def neck(a):
    return .613-.042*cos(a)-.027*cos(2*a)-.013*exp(-(1-cos(a))/.032)
def relief(a,t):
    return .010+.004*sin(pi*t)+.003*cos(16*a)*sin(pi*t)**2
def cloth_pigment():
    u,v=coords(2048,512)
    a=(u-.5)*tau
    h=1-v
    c=mix([18,60,79],[22,137,140],smooth(h,.045,.75))
    c=mix(c,[24,68,83],smooth(h,.77,.985))
    # Tonal woven diamonds, stylized layered crags and their snow caps.
    fold=cos(16*a)
    c*=1+.031*fold[...,None]+.009*(cos(a*216+h*100)+cos(a*216-h*100))[...,None]
    def tent(n,phase=0):
        return 1-abs(((a*n/tau+phase+.5)%1)-.5)*2
    m1=.33+tent(12)*.335+.034*cos(2*a)
    m2=.24+tent(12,.4)*.234
    m3=.13+tent(24,.2)*.141
    for line,n,b,d in [(m1,12,[50,166,156],[41,112,123]),(m2,12,[45,135,143],[20,81,96]),(m3,24,[39,95,106],[15,66,84])]:
        c=mix(c,mix(d,b,smooth(h,.07,line)),smooth(h,line+.006,line-.006))
        c=mix(c,[180,233,186],.72*smooth(abs(h-line),.009,.003))
    # Split each high summit into a light and a shadow facet. Add short
    # striations underneath the ridges, like a polished slice of agate.
    face=((a*12/tau+.5)%1)-.5
    slope=smooth(h,m2,m2+.014)*smooth(h,m1-.006,m1-.018)
    c=mix(c,[9,88,112],.30*slope*smooth(face,-.002,.003))
    c=mix(c,[199,254,206],.17*slope*smooth(face,.002,-.003))
    for d in [.034,.049]:
        c=mix(c,[202,235,191],.42*slope*smooth(abs(h-m1+d),.0045,.0015))
    # The reflected peaks form a row of stylized gilded lozenges.
    q=abs(((a*12/tau+.5)%1)-.5)
    mask=q/.067+abs(h-.784)/.077
    c=mix(c,[250,211,115],smooth(mask,1.10,.93))
    c=mix(c,[255,245,202],smooth(mask,.55,.39))
    for t,w in [(.841,.007),(.113,.008)]:
        c=mix(c,[248,209,116],smooth(abs(h-t),w+.004,w-.003))
    # A pinstripe and paired embroidered stars. These are
    # inlaid in the weave so they cannot lift off when the egg rolls.
    for sign in (-1,1):
        for center in (.608,pi-.676):
            x=(a-sign*center)*.41*sign
            y=(h-.667)*.25
            mask=abs(x/.015)**.63+abs(y/.023)**.63
            c=mix(c,[255,231,141],smooth(mask,1.12,.86))
            c=mix(c,[255,255,216],smooth(mask,.72,.51))
            mask=abs((x-.038)/.007)**.68+abs((y-.014)/.010)**.68
            c=mix(c,[255,237,166],smooth(mask,1.14,.87))
    return texture('Jade damask | crags at dawn',c)
def layer(name,rough,metal,tex=None):
    p=dict(roughnessFactor=rough,metallicFactor=metal)
    if tex is not None:p['baseColorTexture']=dict(index=tex)
    g['materials'].append(dict(name=name,pbrMetallicRoughness=p,doubleSided=True))
    return len(g['materials'])-1
def emit(name,groups,mat):
    vertices=[];normals=[];trials=[];colors=[];uv=[]
    shift=0
    for points,pigment,tex,*opts in groups:
        rows,cols,_=points.shape
        # Each strip repeats its first angular vertex at the seam.
        dx=np.roll(points[:,:-1],-1,axis=1)-np.roll(points[:,:-1],1,axis=1)
        dx=np.concatenate((dx,dx[:,:1]),axis=1)
        if opts and not opts[0]: dx=np.gradient(points,axis=1)
        dy=np.gradient(points,axis=0)
        n=np.cross(dx,dy)
        n=n/np.linalg.norm(n,axis=2)[...,None]
        normals.append(n.reshape(-1,3))
        i=np.arange(rows*cols).reshape(rows,cols)[:-1,:-1].ravel()+shift
        trials.append(np.array([i,i+1,i+1+cols,i,i+1+cols,i+cols]).T.ravel())
        vertices.append(points.reshape(-1,3))
        if pigment is not None:
            colors.append(np.broadcast_to(pigment,points.shape).reshape(-1,3))
        if tex is not None:uv.append(tex.reshape(-1,2))
        shift+=rows*cols
    xyz=np.vstack(vertices)
    z=xyz[:,1]
    belly=smooth(z,.085,.43)
    head=smooth(z,.405,.625)
    weights=np.stack([1-belly,belly*(1-head),belly*head,z*0],axis=-1)
    joints=np.tile([1,2,3,0],(len(xyz),1))
    tri=np.concatenate(trials)
    assert tri.max()<65535
    attr=dict(POSITION=accessor(xyz,bounds=True),NORMAL=accessor(np.vstack(normals)),
              WEIGHTS_0=accessor(weights,'VEC4'),JOINTS_0=accessor(joints,'VEC4',5121))
    if colors:
        rgb=np.vstack(colors)/255
        attr['COLOR_0']=accessor(np.where(rgb<=.04045,rgb/12.92,((rgb+.055)/1.055)**2.4))
    if uv:attr['TEXCOORD_0']=accessor(np.vstack(uv),'VEC2')
    prim=dict(attributes=attr,indices=accessor(tri,'SCALAR',5123),material=mat)
    g['nodes'][9]['children'].append(len(g['nodes']))
    g['nodes'].append(dict(name='MilkEgg_'+name,mesh=len(g['meshes']),skin=0))
    g['meshes'].append(dict(name=name,primitives=[prim]))

def guards():
    a,t=np.meshgrid(np.linspace(-pi,pi,193),np.linspace(0,1,25))
    h=hem(a)*(1-t)+neck(a)*t
    surface_uv=np.stack((.5+a/tau,1-t),axis=-1)
    emit('JadeMantle',[(surface(a,h,relief(a,t)),None,surface_uv)],layer('Silk | mountains',.65,.02,cloth_pigment()))
    gold=layer('Gilt | warm enamel',.34,.325)
    jade=layer('Lacquer | cloisonne',.33,.075)
    ribbons=[]
    # Rolled mouldings with a darker undersurface and narrow polished bevel.
    def ribbon(level,profile):
        a=np.linspace(-pi,pi,193)[None,:]
        y=np.array([r[0] for r in profile])[:,None]+level(a)
        d=np.array([r[1] for r in profile])[:,None]
        cols=np.asarray([r[2] for r in profile])[:,None,:]
        ribbons.append((surface(a,y,d),cols,None))
    shadow=[118,61,25]; gold1=[221,136,46]; gold2=[255,192,80]; gold3=[255,235,163]
    ribbon(hem,[(-.004,-.004,shadow),(-.005,.010,shadow),(-.003,.015,gold1),(.001,.018,gold2),
                (.005,.017,gold3),(.008,.016,gold2),(.010,.012,gold1),(.012,.006,shadow)])
    ribbon(neck,[(-.024,.006,shadow),(-.022,.014,shadow),(-.019,.019,gold1),(-.015,.021,gold2),
                 (-.010,.020,gold3),(-.007,.017,gold1),(-.004,.016,gold2),(.002,.021,[255,242,188]),
                 (.008,.019,[255,248,206]),(.012,.015,gold2),(.014,.009,gold1),(.012,-.005,shadow)])
    # Front crest and rear shield are rounded relief panels formed directly on
    # the mantle. Build an inward sweep for each fill.
    enamel=[]
    def stamp(dst,angle,y0,path,layers):
        x,y=path
        scale=np.array([l[0] for l in layers])[:,None]
        a=angle+scale*x[None,:]/.416
        h=y0+scale*y[None,:]
        d=np.array([l[1] for l in layers])[:,None]
        cols=np.array([l[2] for l in layers])[:,None,:]
        dst.append((surface(a,h,d),cols,None))
    def polygon(points,steps=7):
        pts=np.array(points)
        coords=[]
        for i,b in enumerate(pts):
            p=pts[i-1]*.5+b*.5
            q=pts[(i+1)%len(pts)]*.5+b*.5
            t=np.linspace(0,1,steps,endpoint=False)[:,None]
            coords.extend(((1-t)**2*p+2*t*(1-t)*b+t*t*q))
        coords.append(coords[0])
        return np.array(coords).T
    # Draw the shield outline clockwise.
    shield=polygon([(0,.118),(.055,.092),(.117,.083),(.110,.002),(.088,-.055),
                    (0,-.125),(-.088,-.055),(-.110,.002),(-.117,.083),(-.055,.092)])
    # Reverse the outline for a counterclockwise boundary and inward sweep.
    shield=shield[:,::-1]
    def crest(angle,y,s):
        stamp(ribbons,angle,y,s*shield,[(1.0,.008,shadow),(1.0,.023,shadow),(.97,.030,gold1),(.921,.033,gold3),(.893,.033,gold2),(.868,.030,gold1),(.843,.027,shadow)])
        stamp(enamel,angle,y,s*shield,[(.872,.027,[11,44,60]),(.835,.031,[12,57,72]),(.804,.032,[36,98,104]),(.737,.033,[27,80,89]),(.71,.033,[12,49,63]),(.55,.035,[17,62,78]),(.32,.037,[19,73,86]),(.003,.038,[22,79,86])])
    crest(0,.497,1.01)
    crest(pi,.459,1.38)
    droplet=polygon([(-.016,.080),(.016,.048),(.047,.009),(.051,-.022),(.035,-.049),
                     (.009,-.060),(-.023,-.056),(-.046,-.036),(-.051,-.007),(-.026,.034),(-.014,.060)],8)[:,::-1]
    stamp(ribbons,0,.503,droplet,[(1.06,.029,shadow),(1.06,.040,gold1),(.990,.045,gold2),(.925,.048,gold3),(.85,.048,gold2),(.79,.043,gold1)])
    stamp(enamel,0,.503,droplet,[(.82,.043,[245,195,126]),(.78,.049,[255,228,183]),(.69,.055,[255,245,207]),(.47,.059,[255,250,230]),(.25,.061,[255,254,243]),(.003,.062,[255,254,244])])
    # A folded mountain and a tiny cut gem in the centre of the back.
    gem=polygon([(0,.028),(.021,.000),(0,-.028),(-.021,0)])[:,::-1]
    # A bevelled, connected double summit. The centre of each annular
    # profile is its own medial curve, so neither arm collapses at the joint.
    def peak(y,width,height,offset):
        x=np.linspace(-1.,1.,41)
        top=height*(1-np.sqrt(x*x+.005))
        j=np.array([-.010,-.009,-.006,-.001,.004,.008,.010])[:,None]
        z=y+top+j*(1-.73*x*x)
        d=offset+np.asarray([-.009,.002,.005,.006,.005,.002,-.009])[:,None]
        pts=surface(pi+x*width/.416,z,d)
        pigment=np.asarray([shadow,gold1,gold2,gold2,gold3,gold2,gold1])[:,None,:]
        ribbons.append((pts,pigment,None,False))
    peak(.420,.092,.111,.040)
    peak(.417,.068,.082,.040)
    cut=np.asarray([[0,.036],[-.025,0],[0,-.038],[.025,0],[0,.036]]).T
    stamp(ribbons,pi,.427,cut*1.18,[(1.04,.031,shadow),(1.04,.043,gold1),(.94,.047,gold3),(.83,.047,gold2),(.75,.041,shadow)])
    # Each facet has its own tint, edges and normal.
    for i,tint in enumerate([[87,228,200],[27,137,141],[23,165,154],[172,248,213]]):
        x,y=cut[:,i:i+2]
        r=np.array([.98,.76,.015])[:,None]
        depth=np.array([.044,.052,.059])[:,None]
        pts=surface(pi+x*r/.416,.427+r*y,depth)
        pigment=np.array([[18,103,103],tint,[193,255,224]])[:,None,:]
        enamel.append((pts,pigment,None,False))
    for sx in [-1,1]:
        stamp(ribbons,pi+sx*.164,.500,gem*.46,[(1,.023,gold1),(1,.037,gold2),(.57,.04,gold3),(.003,.041,gold2)])
    emit('Gilding',ribbons,gold)
    emit('Emblems',enamel,jade)
def refine_shell():
    """Quadratic edge interpolation. Keep all original vertices and shape deltas."""
    m=g['meshes'][2]['primitives'][0]
    attr=m['attributes']
    def raw_view(i,dtype):
        v=g['bufferViews'][i]
        return np.frombuffer(data,dtype,count=v['byteLength']//np.dtype(dtype).itemsize,offset=v['byteOffset']).copy()
    def unpack(i,dtype):
        return raw_view(g['accessors'][i]['bufferView'],dtype)
    f=unpack(m['indices'],'<u2').reshape(-1,3)
    edges=np.sort(np.stack((f,np.roll(f,-1,axis=1)),axis=-1).reshape(-1,2))
    edges,inverse=np.unique(edges,axis=0,return_inverse=True)
    i,j=edges.T
    a,b,c=f.T
    d,e,k=inverse.reshape(-1,3).T+len(P)
    faces=np.stack((a,d,k,d,b,e,k,e,c,d,e,k),axis=-1).ravel()
    m['indices']=accessor(faces,'SCALAR',5123)
    def split(x):
        return np.vstack((x,(x[i]+x[j])*.5))
    n=read(22)
    p=split(P)
    norm=split(n)
    norm/=np.linalg.norm(norm,axis=1)[:,None]
    mid=p[len(P):]
    # Keep the facial patch anchored to the cornea and the original mouth.
    face=smooth(mid[:,2],.11,.19)*smooth(mid[:,1],.63,.67)*smooth(mid[:,1],.92,.88)*smooth(abs(mid[:,0]),.245,.196)
    amount=np.sum((P[j]-P[i])*(n[j]-n[i]),axis=1)/8
    amount*=smooth(mid[:,1],.0005,.015)*(1-face)
    mid+=np.clip(amount,0,.0016)[:,None]*norm[len(P):]
    attr['POSITION']=accessor(p,bounds=True)
    attr['NORMAL']=accessor(norm)
    attr['TEXCOORD_0']=accessor(split(read(23)),'VEC2')
    attr['COLOR_0']=accessor(split(read(attr['COLOR_0'])))
    bone=unpack(25,'u1').reshape(-1,4)
    w=read(26)
    canonical=np.zeros_like(w)
    for jn in [1,2,3]:
        canonical[:,jn-1]=(w*(bone==jn)).sum(axis=1)
    weights=split(canonical)
    assert np.max(abs(weights.sum(axis=1)-1))<1e-5
    attr['JOINTS_0']=accessor(np.tile([1,2,3,0],(len(p),1)),'VEC4',5121)
    attr['WEIGHTS_0']=accessor(weights,'VEC4')
    for target in m['targets']:
        for prop in ['NORMAL','POSITION']:
            source=g['accessors'][target[prop]]['sparse']
            idx=raw_view(source['indices']['bufferView'],'<u2')
            delta=np.zeros_like(P)
            delta[idx]=raw_view(source['values']['bufferView'],'<f4').reshape(-1,3)
            target[prop]=accessor(split(delta),bounds=prop=='POSITION')
if __name__=='__main__':
    import sys
    sys.dont_write_bytecode=True
    from ground import ground_rolls
    original=np.vstack([read(p['attributes']['POSITION']) for mesh in g['meshes'] for p in mesh['primitives']])
    paint_iris()
    paint_shell()
    guards()
    refine_shell()
    ground_rolls(g,read,accessor,original)
    save()
