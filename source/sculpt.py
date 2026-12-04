"""Build the closed sculpt in reference-image coordinates (X, forward, image row)."""
from pathlib import Path
import sys

import cv2
import numpy as np
from scipy.interpolate import CubicSpline, PchipInterpolator
from scipy.ndimage import gaussian_filter, gaussian_filter1d

ROOT = Path(__file__).resolve().parents[1]
BUILD = ROOT / 'verification' / 'build'
BUILD.mkdir(parents=True, exist_ok=True)
SCALE = 160.0
CX = 279.0

# Body half-widths, measured on exposed front contours and followed under the arms.
ROWS = np.array([35.5,40,45,55,65,80,100,125,150,175,190,210,240,265,290,312,330,350,375,398,418,430,441,450,455,458])
WIDTH = np.array([0,33,48,63,76,86.7,98,105,110,117,121,127,135,141,148,152.2,153.5,152.6,146.5,137.4,124,110,91,65,40,0])
# Side bounds mapped from the LEFT SIDE panel onto the master vertical scale.
SIDE_ROWS = np.array([41,44,48,53,60,70,85,100,115,130,145,160,175,185,195,210,225,240,255,270,290,310,330,355,380,400,415,425,435,440,444,448,452,455,458.8])
SIDE_BACK = np.array([1178,1152,1137,1128,1115,1103,1088,1080,1073,1069,1065,1060,1056,1051,1047,1040,1034,1028,1024,1019,1014,1012,1011,1014,1023,1034,1044,1055,1071,1079,1090,1104,1121,1136,1170])
SIDE_FRONT = np.array([1178,1210,1223,1231,1244,1255,1269,1279,1285,1290,1294,1296,1298,1298,1299,1299,1303,1309,1315,1321,1328,1330,1332,1328,1320,1309,1300,1286,1271,1263,1253,1236,1220,1204,1170])
SIDE_SCALE = 453 / 448
VR = 35.5 + (SIDE_ROWS - 41) * SIDE_SCALE
VR[-3:] = [451.2, 455.2, 458]
def fair_profile(knots, values, sigma):
    # Regularize pixel-scale variation in a measured silhouette. Preserving
    # both endpoints of the squared-radius function keeps the caps closed.
    curve = PchipInterpolator(knots, values)
    grid = np.arange(knots[0]-50,knots[-1]+50,.5)
    at = np.clip(grid,knots[0],knots[-1]); raw = curve(at)+(grid-at)*curve(at,1)
    fair = CubicSpline(grid,gaussian_filter1d(raw,sigma/.5))
    sample = np.linspace(knots[0],knots[-1],280)
    correction = np.interp(sample,knots[[0,-1]],values[[0,-1]]-fair(knots[[0,-1]]))
    return CubicSpline(sample,fair(sample)+correction)


radius2 = fair_profile(ROWS, WIDTH**2, 7.5)
depth2 = fair_profile(VR, ((SIDE_FRONT-SIDE_BACK)*SIDE_SCALE/2)**2, 10.5)
depth_center = fair_profile(VR, ((SIDE_FRONT+SIDE_BACK)/2-1171)*SIDE_SCALE, 10.0)
x_center = CubicSpline([35.5,120,210,330,458],[2.4,1.9,0.1,-0.8,-0.5],bc_type='natural')


def section(v):
    t = np.clip(v, ROWS[0]+.015, ROWS[-1]-.015)
    r2 = np.maximum(radius2(t), .01)
    d2 = np.maximum(depth2(t), .01)
    aspect = np.sqrt(d2/r2)
    exponent = 2.03 + .12*np.exp(-((t-138)/56)**2) + .12*np.exp(-((t-321)/87)**2)
    return t, r2, aspect, exponent


def front_surface(x, v):
    t, r2, aspect, p = section(v)
    rx = np.sqrt(r2)
    frac = np.clip(np.abs((x-x_center(t))/rx),0,1)
    return depth_center(t) + rx*aspect*(1-frac**p)**(1/p)


def bezier_path(start, segments, steps=16):
    pts = []
    a = np.asarray(start, float)
    for b, c, d in segments:
        b, c, d = map(np.asarray, (b,c,d))
        t = np.arange(steps)[:,None] / steps
        pts.extend((1-t)**3*a+3*(1-t)**2*t*b+3*(1-t)*t**2*c+t**3*d)
        a = d
    return np.asarray(pts)


# Described in (distance outwards from the facial midline, image row).
EYE = bezier_path((35.7,134.15), [((51,129),(73.4,119.5),(86.8,114.2)),
    ((89.9,122.1),(90.4,136.0),(87.0,144.6)), ((83.6,154.4),(75.1,159.1),(65.2,159.25)),
    ((50.5,159.7),(37.8,151.8),(35.7,134.15))], 24)
PUPIL = bezier_path((44.0,131.6), [((52.1,128.5),(64.5,123.4),(71.7,120.8)),
    ((76.7,127.2),(75.2,137.2),(69.5,141.35)),((61.0,147.8),(47.7,144.7),(44.0,131.6))], 20)
FACE_X = 283.4 - CX


def eye_distance_image():
    # A subpixel signed distance field of the eyelid opening, sampled by both
    # the body displacement and the separate curved eye inserts.
    image = np.zeros((360,220),np.uint8)
    cv2.fillPoly(image, [np.rint(EYE*2).astype('int32')], 255)
    inside = cv2.distanceTransform(image,cv2.DIST_L2,cv2.DIST_MASK_PRECISE)
    outside = cv2.distanceTransform(255-image,cv2.DIST_L2,cv2.DIST_MASK_PRECISE)
    return (inside-outside)/2


EYE_DISTANCE = eye_distance_image()


def eye_distance(u, v):
    u,v = np.broadcast_arrays(u,v)
    x,y = np.clip(u*2,0,218.99), np.clip(v*2,0,358.99)
    i,j = x.astype(int), y.astype(int)
    fx,fy = x-i,y-j
    a = EYE_DISTANCE[j,i]*(1-fx)+EYE_DISTANCE[j,i+1]*fx
    b = EYE_DISTANCE[j+1,i]*(1-fx)+EYE_DISTANCE[j+1,i+1]*fx
    return (1-fy)*a+fy*b


def smoothstep(a,b,x):
    t = np.clip((x-a)/(b-a),0,1)
    return t*t*(3-2*t)


def smooth_union(a,b,k):
    return np.minimum(a,b) - np.maximum(k-np.abs(a-b),0)**2 / (4*k)


def body_field(x,d,v):
    t,r2,aspect,p = section(v)
    u = np.abs(x-FACE_X)
    distance = eye_distance(u,v)
    recess = 9*smoothstep(-2.8,3.6,distance)
    lidline = 134.4-.383*(u-35.7)
    brow = 2.4*np.exp(-((v-lidline+2.3)/4)**2) * smoothstep(30,44,u)*(1-smoothstep(83,94,u))
    deformed = d + (recess-brow)*smoothstep(10,48,d)
    dx = np.abs(x-x_center(t))
    dd = np.abs((deformed-depth_center(t))/aspect)
    radial2 = (dx**p + dd**p)**(2/p)
    dr = radius2(t,1)
    # Linear continuation of squared radius makes both cap poles round.
    implicit = radial2-r2-dr*(v-t)
    field = implicit / np.sqrt(4*radial2 + dr**2 + 8)
    return np.asarray(field,dtype=np.float32)


def arm_path(release_angle=0):
    # The elbow stands away from the waist. The hand returns towards the hip
    # and towards the viewer. The sections are deeper than they look head-on.
    points = np.array([[96,-8,210,25,33],[122,-11,222,27.5,38],[150,-14,229.8,27.6,37],
        [170,-15,244,25.8,36],[179,-14,256,24.9,34.5],[177.3,-10,269,24.5,32],
        [169.4,-1,284.5,23,28],[164,4.7,300,19.8,24.8],[160.8,5.5,307.8,17.9,22.7]])
    u = np.linspace(0,len(points)-1,33)
    path = CubicSpline(np.arange(len(points)),points,bc_type='natural')(u)
    if release_angle:
        # Open the elbow in the meshing pose so the wrist has its own topology.
        a = np.radians(release_angle)*smoothstep(3.8,5.35,u)
        dx,dv = path[:,0]-points[4,0],path[:,2]-points[4,2]
        path[:,0] = points[4,0]+np.cos(a)*dx+np.sin(a)*dv
        path[:,2] = points[4,2]-np.sin(a)*dx+np.cos(a)*dv
    return path


def arm_field(x,d,v,release_angle=0):
    ax = np.abs(x+.1)
    path = arm_path(release_angle)
    shape = (x.size,d.size,v.size)
    result = np.full(shape,900,dtype='float32')
    # Each segment is a capsule with a linearly interpolated local radius.
    for a,b in zip(path,path[1:]):
        # Work only near the arm, including the small shoulder blend.
        ix = np.flatnonzero(np.abs(ax[:,0,0]-(a[0]+b[0])/2) < 62)
        iy = np.flatnonzero(np.abs(d[0,:,0]-(a[1]+b[1])/2) < 71)
        iz = np.flatnonzero(np.abs(v[0,0,:]-(a[2]+b[2])/2) < 58)
        r = (a[3]+b[3])/(a[4]+b[4]); delta = (b[:3]-a[:3])*[1,r,1]
        xx,yy,zz = ax[ix]-a[0], (d[:,iy]-a[1])*r, v[:,:,iz]-a[2]
        t = np.clip((xx*delta[0]+yy*delta[1]+zz*delta[2])/np.dot(delta,delta),0,1)
        dist = np.sqrt((xx-t*delta[0])**2+(yy-t*delta[1])**2+(zz-t*delta[2])**2) - (a[3]+(b[3]-a[3])*t)
        fi = np.ix_(ix,iy,iz)
        result[fi] = np.minimum(result[fi],dist)
    return result


def foot_field(x,d,v):
    cx = 74.2 - .9*np.clip((v-450)/39,-1,1)
    dx = np.abs(np.abs(x+.5)-cx)
    foot_d = -3.8 + .65*np.clip((v-449)/39,-1,1)
    ry = 51.4 + 6.0*(1-smoothstep(418,448,v))
    h = ((dx/42.25)**2.60 + (np.abs(d-foot_d)/ry)**2.60)**(1/2.60)
    z = np.abs((v-449)/39.4)
    return ((h**5.25 + z**5.25)**(1/5.25)-1)*40


def surface_nets(sdf, axes):
    # One interpolated vertex per boundary cell. Each crossed lattice edge
    # connects the four adjacent cells, forming an oriented manifold quad.
    corners = np.array([[i,j,k] for i in range(2) for j in range(2) for k in range(2)])
    cs = [sdf[i:i+sdf.shape[0]-1,j:j+sdf.shape[1]-1,k:k+sdf.shape[2]-1] for i,j,k in corners]
    inside = sdf<0
    active = (np.minimum.reduce(cs)<0) & (np.maximum.reduce(cs)>=0)
    cell = np.array(np.where(active)).T
    vals = np.stack([f[active] for f in cs],axis=1)
    count = np.zeros(len(cell),np.int16)
    sums = np.zeros((len(cell),3))
    for i,a in enumerate(corners):
        for j in range(i+1,8):
            b = corners[j]
            if np.sum(np.abs(b-a))!=1:
                continue
            mask = (vals[:,i]<0)!=(vals[:,j]<0)
            t = vals[mask,i]/(vals[mask,i]-vals[mask,j])
            sums[mask] += a+t[:,None]*(b-a)
            count[mask] += 1
    vertices = cell+sums/count[:,None]
    vertices = np.asarray([axis[0] for axis in axes]) + vertices*(axes[0][1]-axes[0][0])
    indices = np.full(sdf.shape,-1,dtype=np.int32)
    indices[tuple(cell.T)] = np.arange(len(cell))
    faces = []
    for dim in range(3):
        base = [slice(1,-1)]*3; other = base.copy(); other[dim]=slice(2,None)
        a,b = inside[tuple(base)],inside[tuple(other)]
        ijk = np.array(np.where(a!=b)).T+1
        first = np.eye(3,dtype=int)[(dim+1)%3]; second = np.eye(3,dtype=int)[(dim+2)%3]
        q = np.column_stack([indices[tuple((ijk+off).T)] for off in (-first-second,-second, np.zeros(3,int),-first)])
        reverse = ~inside[tuple(ijk.T)]
        q[reverse] = q[reverse,::-1]
        faces.append(q)
    return vertices,np.concatenate(faces)


def make_body(release_angle=0):
    step = 2.05
    axes = [np.arange(lo,hi,step,dtype=np.float32) for lo,hi in [(-218,220),(-180,180),(25,500)]]
    x,d,v = axes[0][:,None,None],axes[1][None,:,None],axes[2][None,None,:]
    field = body_field(x,d,v)
    arms = arm_field(x,d,v,release_angle)
    # A wide blend at the shoulder and a fine contact seam beside the hand.
    k = 3 + 26*(1-smoothstep(228,260,v))*np.exp(-((d+9)/38)**2)
    field = smooth_union(field,arms,k)
    field = smooth_union(field,foot_field(x,d,v),10.5+5.5*smoothstep(20,46,np.abs(d)))
    field = gaussian_filter(field,.55)
    return surface_nets(field,axes)


def eye_height(u,v):
    e = np.maximum(eye_distance(u,v),0)
    return -2.7 + 5.4*(1-np.exp(-e/6.8))


def eye_patch(path,center,sign,pupil=False):
    rings = 12 if pupil else 23
    n = len(path)
    center = np.asarray(center)
    uv = [center]
    for i in range(1,rings+1):
        uv.extend(center+(path-center)*(i/rings))
    uv = np.asarray(uv)
    u,v = uv.T
    x = FACE_X+sign*u
    d = front_surface(x,v)+eye_height(u,v)
    if pupil:
        d += .49 + .55*np.maximum(0,1-((u-60)/18)**2-((v-131)/15)**2)
    xyz = np.column_stack((x,d,v))
    faces = [(0,1+i,1+(i+1)%n) for i in range(n)]
    for row in range(1,rings):
        a = 1+(row-1)*n; b = a+n
        for i in range(n):
            j=(i+1)%n
            faces.extend(((a+i,b+i,b+j),(a+i,b+j,a+j)))
    faces = np.asarray(faces)
    if sign>0:  # Positive D faces the viewer.
        faces = faces[:,::-1]
    return xyz,faces


def mouth():
    t = np.linspace(-1,1,65)
    vs = []; faces = []
    for i,q in enumerate(t):
        x = (282-CX)+q*27
        v = 187.5+2.6*q*q+.12*q
        edge = .10+.91*(1-q*q)**.42
        for j,s in enumerate([-1,-.45,.45,1]):
            z = v+s*edge
            d = front_surface(x,z)+.32+.46*(1-abs(s))
            vs.append([x,d,z])
            if i and j:
                a = i*4+j
                faces.extend(((a-5,a,a-4),(a-5,a-1,a)))
    return np.asarray(vs),np.asarray(faces)[:,::-1]


def store(name,pair):
    verts,faces = pair
    # Right-handed Blender coordinates. Objects are deliberately at a common origin.
    verts = np.column_stack((verts[:,0],-verts[:,1],489-verts[:,2])) / SCALE
    np.savez_compressed(BUILD / f'{name}.npz',vertices=verts.astype('float32'),faces=faces.astype('int32'))
    print(name, len(verts),len(faces),flush=True)


if __name__=='__main__':
    store('body',make_body())
    for sign,side in [(-1,'L'),(1,'R')]:
        store('eye_'+side,eye_patch(EYE,(63,140),sign))
        store('pupil_'+side,eye_patch(PUPIL,(60.5,132),sign,True))
    store('mouth',mouth())
