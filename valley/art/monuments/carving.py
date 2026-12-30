"""Lantern monuments. Coordinates in metres. The facade faces -Y in Blender."""
import sys
from pathlib import Path
from math import pi, tau, cos, sin, sqrt, atan2, dist
from random import Random

import bpy
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import supper_shapes as S
from supper_shapes import at, loft, turn, rod, pipe, plank, ring, box, bean, scene, kit

rng = Random(9381)
sides = (-1, 1)
ink, deep, teal, jade, mint = '20374a','204e5b','237980','47b29d','98e4bc'
rock, shade, chalk, marble = '849ca0','536c76','e6ddbd','b8c9bb'
wood, bark, cedar, honey = 'aa5e38','533031','804235','dd9454'
gold, light, bronze, patina = 'f5b957','ffe18b','b7753e','7bb9a6'
red, coral, berry, milk = 'db4235','ff7751','9a2933','fff6d7'
moss, green, lime = '507b4e','86b94f','c6db68'

def begin(name):
    S.begin(name)
    # No auto-centring. Bell pivots from its crown. Bridge parts share z=0.
    S.axes[name] = (0,0,0)

def finish():
    S.finish()
    mesh = kit[S.current].data
    # Paint short-range contact shadows into the vertex layer. Broad, cool shade
    # at intersections leaves the directional sunlight to the engine.
    tree = BVHTree.FromPolygons([v.co for v in mesh.vertices],
                                [f.vertices[:] for f in mesh.polygons])
    c = mesh.color_attributes['Paint'].data
    for v in mesh.vertices:
        normal = v.normal.normalized()
        t = normal.orthogonal().normalized()
        b = normal.cross(t)
        p = v.co + normal*.005
        shade_sum = 0
        for i in range(12):
            theta = i*2.399963
            d = sqrt((i+.5)/12)
            ray = (cos(theta)*t+sin(theta)*b)*d + normal*sqrt(1-d*d)
            hit = tree.ray_cast(p,ray,.32)[3]
            if hit is not None:
                shade_sum += (1-hit/.32)/12
        x,y,z = v.co
        grain = .038*sin(8*x+2*z)*sin(4*y+6*z) + .018*cos(11*y+23*x)
        f = 1 + grain - .53*shade_sum
        col = c[v.index].color
        c[v.index].color = tuple(min(1,col[i]*(f+.055*i*shade_sum)) for i in range(3))+(1,)

def bevel(p,r,h,color,n=12,b=.03):
    m = min(b,.42*h,.28*r)
    turn(p,[(r-m,0),(r,m),(r,h-m),(r-m,h)],color,n,False)

def drop(x,y,z,r,c=milk):
    # A milk drop with a celadon glint. A small shoulder breaks the symmetry.
    shape=[(0,-.67),(.34,-.57),(.53,-.33),(.56,-.08),(.47,.16),
           (.19,.55),(-.08,.96),(-.19,.58),(-.49,.15),(-.55,-.14),(-.41,-.46)]
    with at((x,y,z),scale=r):
        loft([[(a*k,off,b*k) for a,b in shape]
              for k,off in ((.97,.056),(1,-.082),(.85,-.151))],c,False)
        plank([(-.32,-.12),(-.20,-.25),(-.24,.09),(-.34,.02)],-.16,.026,mint)

def badge(x,y,z,r):
    with at((x,y,z),scale=r):
        rod((0,.115,0),(0,-.042,0),1,bronze,20)
        rod((0,-.039,0),(0,-.091,0),.938,deep,20)
        ring((0,-.078,0),.918,.078,gold,True,20,5)
        drop(0,-.096,-.038,.76)
        for s in sides:
            plank([(s*.49,-.1),(s*.64,.11),(s*.75,.13),(s*.64,-.19),(s*.25,-.55)],
                  -.107,.047,jade)

def knot(x,y,z,k,tail=1):
    with at((x,y,z),scale=k):
        for s in sides:
            pipe([(0,0,0),(.18*s,-.01,.153),(.223*s,0,.074),(.17*s,0,.015),(0,-.04,-.023)],
                 .026,red,5)
            pipe([(0,0,.034),(.047*s,0,-.15),(.067*s,.028,-.27),(.059*s,.019,-.31)],
                 [.032,.022,.018,.031],berry,5)
            u=s*.059
            turn((u,.019,-.3),[(.057,-(.19+.05*s)*tail),(.042,-.09),(.031,-.019)],red,7)
            bevel((u,.019,-.35),.045,.054,gold,7,.008)
        bean((0,-.035,0),(.075,.055,.079),gold,6)

def chime(x,y,z,k):
    with at((x,y,z),scale=k):
        pipe([(0,0,0),(0,0,-.19)],.022,berry)
        turn((0,0,0),[(.16,-.404),(.184,-.38),(.129,-.278),(.119,-.217),(.077,-.175),(.037,-.16)],gold,10)
        turn((0,0,0),[(.174,-.409),(.188,-.383),(.176,-.369)],bronze,10)
        bean((0,0,-.43),(.046,.046,.071),red,6)
        knot(0,0,-.49,.56)

def blossom(p,k,c=milk):
    with at(p,scale=k):
        for j in range(5):
            with at((0,0,0),j*tau/5,'Y'):
                loft([[(-r,y,z),(0,y-r*.42,z),(r,y,z),(0,y+r*.45,z)]
                      for z,r,y in ((.03,.10,0),(.64,.36,-.12),(.94,.19,-.057))],c)
        bean((0,-.22,0),(.28,.21,.27),gold,5)

def leaf(p,q,w,c):
    a,b = V(p),V(q)
    axis=(b-a).normalized()
    n = axis.cross(V((0,1,.29))).normalized()
    out = n.cross(axis).normalized()
    rows=[]
    for t,f in ((0,.06),(.32,1),(.68,.79),(1,.04)):
        mid=a.lerp(b,t) - out*(w*sin(pi*t)*.51)
        r=w*f
        rows.append([mid+r*n,mid-out*r*.5,mid-r*n,mid+out*r*.165])
    loft(rows,c)

def trail(p,k,length,phase=0,flowers=2):
    x,y,z=p
    def point(t):
        return V((x+k*(.077*sin(t*8+phase)+.066*t), y-k*.051*sin(6*t), z-t*length))
    count=max(5,round(length/(.116*k)))
    pipe([point(j/count) for j in range(count+1)],.015*k,moss,5)
    for i in range(count):
        s=(-1)**i
        a=point(i/count)
        u=k*rng.uniform(.68,1.25)
        b=a+u*V((s*rng.uniform(.074,.187),-.06,-rng.uniform(.095,.19)))
        leaf(a,b,.068*u,rng.choice([moss,green,green,lime]))
        if i in [2+j*4 for j in range(flowers)]:
            blossom(a+V((s*.046,-.077,-.045))*k,.097*u,coral if i%3==0 else milk)

def spray(x,y,z,k):
    for j in range(8):
        t=(j-3.5)/3.6
        p=(x+k*.23*t,y+k*rng.uniform(-.05,.05),z)
        q=(x+k*.49*t,p[1]-k*.135,z+k*(.17+rng.uniform(.13,.41)*(1-t*t)))
        leaf(p,q,k*.082,[green,lime,moss][j%3])
    for j in range(3):
        blossom((x+k*.19*(j-1),y-k*.12,z+k*(.204+.104*(j%2))),
                k*(.10+.029*(j%2)),[milk,coral,milk][j])

def grain(p,u,w,c=cedar):
    # Inlaid dark and pale tapered strokes on long timber faces.
    x,y,z=p
    for j in range(4):
        start=rng.uniform(-.48,.02)*u
        l=rng.uniform(.31,.47)*u
        h=z+w*(j-1.5)*.207
        pts=[(x+start+l*i/6,y,h+w*.022*sin(1.55*i+j)) for i in range(7)]
        pipe(pts,[w*r for r in (.002,.009,.015,.018,.011,.008,.002)],c if j%3 else honey,4)

