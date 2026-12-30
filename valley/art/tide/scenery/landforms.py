"""Authored silhouettes, exposed depths and colour treatment for each sector."""
from capture import *
from geometry import Model, unpack
from details import foreground

# Ray cut-offs in source units, independent from the scene placement in metres.
SKY={3:6.1,5:92,10:47,13:19,14:53,17:25,19:65,25:330,28:10,30:135,
     33:157,46:83,48:9,53:8.9,55:168,57:20,61:165,62:14,72:45,74:85,75:12,
     76:41,78:88,84:98,95:58}
WIDTHS={
 5:(.57,.30),33:(.56,.32),74:(.55,.28),53:(.55,.28),97:(.63,.38),
 84:(.69,.27),30:(.55,.29),10:(.57,.31),55:(.53,.27),
 17:(.625,.33),14:(.625,.31),34:(.63,.39),83:(.63,.38),91:(.625,.34),
 72:(.39,.36),78:(.54,.29),18:(.63,.38),95:(.12,.42)}
# Position on the original sensor, before cropping and tone mapping.
PLAQUES={
 53:[((419,277),(578,217),(588,294),(425,345))],
 51:[((333,81),(502,80),(503,160),(327,165)),((649,391),(767,416),(739,558),(634,504)),((550,289),(598,288),(599,352),(551,357))],
 38:[((449,208),(507,208),(508,244),(452,246)),((315,241),(349,243),(353,288),(318,289)),((579,441),(623,451),(622,497),(579,485))],
 80:[((248,69),(560,68),(556,247),(249,246))]}
def emblem(rgb,i,corners):
    # A four-ripple river crest on hand-painted cedar. Use a longer tide chart at the chart table.
    points=np.asarray(corners,'f4')
    w,h=240,112
    v,u=np.mgrid[:h,:w]
    stripe=np.sin(v*1.6+np.sin(u*.044))*.031+np.sin(v*.19+u*.02)*.037
    panel=np.array([57,96,95]) if i!=53 else np.array([82,55,33])
    bronze=(227,185,113)
    paint=np.clip((1+stripe[:,:,None]-.45*np.exp(-v[:,:,None]/20))*panel,0,255).astype('u1')
    cv2.rectangle(paint,(3,3),(236,108),bronze,3)
    for x in (13,226):
        for y in (12,100):
            cv2.circle(paint,(x,y),3,bronze,-1)
    for off in (0,12):
        line=[(x,int(67+off+5*np.sin(.12*x))) for x in range(34,207)]
        cv2.polylines(paint,[np.array(line)],False,(149,193,170),3,cv2.LINE_AA)
    for x in (56,184):
        cv2.fillConvexPoly(paint,np.array([[x,23],[x+6,34],[x,47],[x-6,34]]),bronze)
    if i==80:
        for r in (17,23,32):
            cv2.circle(paint,(120,44),r,bronze,1,cv2.LINE_AA)
        for x in (82,102,138,158):
            cv2.line(paint,(120,44),(x,19),(230,223,169),1,cv2.LINE_AA)
    else:
        cv2.ellipse(paint,(120,47),(25,13),0,0,180,bronze,-1,cv2.LINE_AA)
        for x in (110,120,130):
            cv2.line(paint,(x,38),(x+4,23),(241,203,138),3,cv2.LINE_AA)
    mat=cv2.getPerspectiveTransform(np.float32([[0,0],[w-1,0],[w-1,h-1],[0,h-1]]),points)
    cv2.warpPerspective(paint,mat,(rgb.shape[1],rgb.shape[0]),dst=rgb,borderMode=cv2.BORDER_TRANSPARENT)

def guide(pts,x):
    u,y=np.array(pts).T
    return np.interp(x,u/400,y/300)

def silhouette(i,rgb,d):
    h,w=d.shape
    v,u=np.mgrid[0:h,0:w].astype('f4')
    u/=w
    v/=h
    if i in SKY:
        keep=d<SKY[i]
        # Remove only the rear sky basin, never a hole through an arch or through a bridge.
        if i not in (74,53,5,14): keep|=v>.60
    else:
        keep=np.ones_like(d,bool)
    if i==5:
        # Suppress the second cut-off cottage at the east edge and let the ridge
        # descend continuously behind the trees on either side of the pier.
        keep &= v>guide([(0,186),(25,154),(44,115),(61,82),(81,52),(117,30),(295,31),
                          (316,78),(339,94),(366,133),(381,166),(400,228)],u)+.008*np.sin(87*u)
    if i==53: keep &= ((v>.1)|(u<.9))&((rgb.min(axis=2)<170)|(v>.62))
    if i in (14,17): keep[:]=True  # These views are enclosed by full height masonry in the high street.
    if i==25:
        crest=guide([(0,19),(19,49),(48,83),(65,60),(85,74),(99,67),(135,102),(149,96),(202,123),
                     (227,121),(243,125),(265,104),(298,75),(320,92),(335,85),(349,92),(356,84),(390,77),(400,83)],u)
        keep=v>crest+.005*np.sin(188*u)
    if i==28:
        keep=~((v<.26)&(rgb.min(axis=2)>150))
    if i==46:keep=v>guide([(0,-2),(161,-2),(169,16),(189,15),(232,34),(249,13),(253,-1),(400,-1)],u)
    if i==48:
        keep=v>guide([(0,-2),(142,-2),(170,76),(164,85),(178,110),(191,97),(193,80),
                      (205,70),(222,78),(224,88),(250,66),(250,46),(238,41),(249,-2),(400,-2)],u)
    if i==62:
        keep=v>guide([(0,-2),(108,-2),(118,89),(164,69),(159,51),(171,6),(184,48),(195,1),(255,52),(272,46),
                      (312,29),(332,-2),(400,-2)],u)
    if i==75:
        keep=v>guide([(0,-1),(103,-1),(126,67),(141,65),(151,32),(158,68),(170,59),(195,117),
                      (214,125),(231,83),(243,91),(252,107),(282,54),(306,80),(319,72),(345,-2),(400,-2)],u)
    if i==76:
        keep &= v>guide([(0,-2),(103,-2),(115,41),(118,91),(148,85),(171,139),(184,143),(251,127),
                         (266,120),(269,70),(293,31),(303,-2),(400,-2)],u)
    if i==13:keep&=~((rgb.min(axis=2)>148)&(v<.24))
    if i==10:
        keep &= (v>.055)|(d<10)
        keep &= v>guide([(0,66),(23,16),(55,83),(150,1),(332,1),(365,9),(400,74)],u)
    if i==72:
        keep=(v>guide([(0,55),(113,60),(151,61),(203,42),(238,27),(276,20),(314,8),(350,4),(400,30)],u))&(d<55)
    if i==95:
        keep=(v>.306)&(d<54)
    if i==84:
        keep=(d<98)&(v>.21)&((u<.83)|(v>.63))&((u>.24)|(v>.59))
        keep &= (rgb.min(axis=2)<184)|(v>.48)
    if i==30:
        keep=(d<85)&(v>guide([(0,192),(21,155),(33,116),(55,83),(79,69),(117,42),(400,4)],u))
    if i==74:
        top=guide([(0,102),(41,86),(58,71),(82,73),(113,38),(151,15),(212,41),(241,35),(269,16),(335,50),(400,131)],u)
        scallop=.013*np.sin(61*u)+.009*np.sin(152*u)+.006*np.cos(378*u)
        keep &= v>top+scallop
        keep &= ~((rgb[:,:,2]>1.45*rgb[:,:,1])&(rgb[:,:,2]>55)&(v<.48))
    if i==33:
        crown=guide([(0,175),(30,135),(48,76),(70,55),(105,64),(134,62),(158,45),(220,44),
                     (295,10),(329,39),(352,64),(380,127),(400,159)],u)
        keep &= v>crown+.029*np.sin(67*u)+.013*np.cos(147*u)+.005*np.sin(413*u)
    if i==55: keep &= v>guide([(0,47),(70,22),(84,8),(119,81),(310,33),(400,88)],u)
    if i==78: keep &= v>guide([(0,91),(71,32),(292,22),(334,24),(400,70)],u)
    if i==61: keep &= ~((v<.17)&(rgb.min(axis=2)>110))
    if i in (5,33,30,10,55,53,72,74,78,84,95):
        # Shaped shoulders. Shadows are carried by a short skirt, separate from walkable terrain.
        edge=np.minimum(u,1-u)
        crop=(.87-v)*.07+.006*np.sin(v*27+i)+.002*np.cos(v*104-i)
        crop+=np.maximum(0,v-.92)**2*1.3
        if i in (5,53,55,78): crop*=.18
        if i in (72,95): crop+=.17*np.maximum(0,u-.61)
        keep &= edge>crop
    if i==55: keep &= ~((v<.15)&(u>.68))
    if i==30: keep &= d<54
    if i in (10,78,5,55):
        keep &= (rgb.min(axis=2)<174)|(v>.42)
    mask=np.array(keep,dtype='u1')
    num,labs,stats,_=cv2.connectedComponentsWithStats(mask)
    valid=stats[:,cv2.CC_STAT_AREA]>max(15,h*w//12000)
    valid[0]=False
    # Keep airborne lanterns and the small blades of the windmill.
    if i in (5,74):valid[1:]=stats[1:,cv2.CC_STAT_AREA]>7
    mask=valid[labs]
    if mask.mean()<.25: raise ValueError((i,mask.mean()))
    return mask

def colors(i,rgb,depth,mask):
    color=rgb.copy()
    for corners in PLAQUES.get(i,[]):emblem(color,i,corners)
    # Open up the deepest shadows for phone displays. Preserve warm local lighting.
    shading=np.array(color,dtype='f4')/255
    shading=shading**(.85 if i in (20,35,39,47,52,71,74,83,86,87,91,95) else .94)
    grey=(shading@np.float32([.26,.62,.12]))[:,:,None]
    shading=grey+(shading-grey)*1.07
    shading=shading*.948+np.float32([.03,.039,.055])
    shading=np.clip(shading*255,0,255).astype('u1')
    if not mask.all():
        # Extending colours under transparency avoids blue fringes at distance.
        _,labels=cv2.distanceTransformWithLabels((~mask).astype('u1'),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
        shading[~mask]=shading[mask][labels[~mask]-1]
    size=(1024,768) if i in KEY else (512,384)
    rgb=cv2.resize(shading,size,interpolation=cv2.INTER_AREA)
    alpha=cv2.resize((mask*255).astype('u1'),size,interpolation=cv2.INTER_AREA)
    return np.dstack((rgb,alpha))

def frame(m,i,height,depth):
    wood,gold='603d31','c79658'
    if i in (1,6,14,17,22,26,27,34,47,52,63,70,83,90,91,93):wood,gold='436468','9caa93'
    if i in (11,15,18,60,80):wood,gold='264d4f','cf9660'
    for s in [-1,1]:
        m.box((s*.486,height*.5,depth*.5),(.027,height,depth),wood)
        m.box((s*.466,height*.5,.018),(.017,height-.015,.025),gold)
        for y in [.043,height-.043]:
            m.box((s*.469,y,.025),(.046,.053,.048),wood)
            m.rod((s*.469,y,.006),(s*.469,y,.0003),.011,gold,n=6)
    for y in [.012,height-.009]:
        m.box((0,y,depth*.5),(.99,.018,depth),wood)
    m.box((0,.021,.018),(.95,.008,.032),gold)

def mesh(i,depth,mask):
    m=Model()
    indoor=i in INDOOR or i in (14,17,34,51,91)
    H,D=WIDTHS.get(i,(.625,.365) if indoor else (.57,.32))
    nx,ny=(80,55) if i in KEY else (48,33)
    v,u=np.mgrid[0:ny+1,0:nx+1].astype('f4')
    u/=nx
    v/=ny
    ld=np.log(depth+.05)
    lo,hi=np.percentile(ld[mask],[3,92])
    z=np.clip((ld-lo)/max(.2,hi-lo),0,1)
    if not mask.all():
        _,labels=cv2.distanceTransformWithLabels((~mask).astype('u1'),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
        z[~mask]=z[mask][labels[~mask]-1]
    z=cv2.resize(z,(nx+1,ny+1),interpolation=cv2.INTER_AREA)
    z=cv2.GaussianBlur(z,(5,5),.92)
    z=np.clip((z-z.min())/max(.0001,z.max()-z.min()),0,1)
    if i==84:
        # The western platform sees the bridge obliquely. Fit a continuous deck
        # across piers and openings, without pulling its span into the backdrop.
        weight=np.clip((u-.54)*8,0,1)*np.clip((v-.45)*9,0,1)
        deck=np.clip(.85-(v-.43)*1.28-(u-.54)*.19,.05,.92)
        z=(1-weight)*z+weight*deck
    if i==95:
        z=.4*z+.6*(1-v)
    if i==72:
        z=.6*z+.4*(1-v)
    # Perspective compression: depth varies along the original camera ray.
    s=(.8+.2*z) if indoor else (.765+.235*z)
    x=(u-.5)*s
    y=(1-v)*H*s
    if indoor:
        border=(2*np.abs(u-.5))**6
        x=x*(1-border)+(u-.5)*.966*border
        y=y+(1-s)*(1-v)**7*H
        z=np.clip(z*.735+.253,0,1)
        # Extend the floor and cornice all the way to the entrance.
        z*=np.clip(np.minimum(v,1-v)*28,0,1)
        frame(m,i,H,D)
    if i in (95,72):
        # Keep water low, preserving the island's rock and the higher eastern headland.
        if i==95:
            rock=np.exp(-((v-.625+.10*(u-.5))/.046)**2-((u-.527)/.127)**4)
            y=(1-v)*.091+.056*rock
        else:
            coast=guide([(0,62),(148,64),(210,96),(253,101),(269,133),(325,107),(400,86)],u)
            edge=guide([(0,220),(135,205),(199,177),(263,158),(299,127),(400,92)],u)
            y=(1-v)*.105+.65*np.maximum(0,coast-v)+np.maximum(0,v-edge)*.03
    if not indoor and i not in (72,95,84):
        z=.19+.81*z
        if i!=30:z*=np.clip((1-v)*17,0,1)
    if i in (5,10,30,33,53,55,74,78):
        # Bend and lower the side returns instead of leaving a vertical seam
        # when a player moves across a gate. Preserve the central vista at full height.
        edge=np.clip((np.abs(2*u-1)-.69)/.31,0,1)
        edge=edge*edge*(3-2*edge)
        if i==30: edge*=u<.5
        y*=1-edge*(.087 if i in (5,30,33,78) else .04)
        amount=edge*.21*np.clip((1-v)*5.,0.,1.)
        z=z*(1-amount)+amount
    xyz=np.stack((x,y,z*D),axis=-1).reshape(-1,3)
    uv=np.stack((u,1-v),axis=-1).reshape(-1,2)
    a=np.arange((nx+1)*(ny+1)).reshape(ny+1,nx+1)[:-1,:-1].ravel()
    b,c,d=a+1,a+nx+1,a+nx+2
    # Alternate the diagonals along ridges, keeping the projected folds small.
    e=z.ravel()
    diag=np.abs(e[a]-e[d])<np.abs(e[b]-e[c])
    t=np.where(diag[:,None],np.stack((a,b,d,a,d,c),1),np.stack((a,b,c,b,d,c),1))
    visible=cv2.resize(mask.astype('f4'),(nx,ny),interpolation=cv2.INTER_AREA)
    visible=cv2.dilate(visible,np.ones((3,3),'u1'))>.001
    t=t[visible.ravel()].reshape(-1,3)
    m.add(xyz,t,uv)
    foreground(m,i)
    return m

def bake(i):
    data=np.load(CACHE/f'{i:03}.npz')
    rgb,depth=data['rgb'],data['depth'].astype('f4')
    if not np.isfinite(depth).all() or depth.min()<=0: raise ValueError(i)
    mask=silhouette(i,rgb,depth)
    rgba=colors(i,rgb,depth,mask)
    m=mesh(i,depth,mask)
    raw=m.encode(True)
    p,uv,shade,t,_=unpack(raw)
    # Always write the same extension for a given id. Only exteriors require a cutout.
    light=Image.fromarray(rgba)
    if i in SKY:
        light.save(OUT/f'v{i:03}_light.png',compress_level=5)
    else:
        light.convert('RGB').save(OUT/f'v{i:03}_light.jpg',quality=93,subsampling=0)
    (OUT/f'v{i:03}.bytes').write_bytes(raw)
    print('%03d %d / %d depth %.3f visible %.2f'%(i,len(p),len(t),p[:,2].max(),mask.mean()),flush=True)

if __name__=='__main__':
    import sys
    for i in map(int,sys.argv[1:]) if len(sys.argv)>1 else ORDER:
        bake(i)
