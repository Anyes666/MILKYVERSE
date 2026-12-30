"""Painted architectural primitives. Units are metres, local front faces -Y."""
from pathlib import Path
import sys, json, math, random, struct
from mathutils.bvhtree import BVHTree

HERE = Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent))
import supper_shapes as S
from supper_shapes import bpy, scene, ROOT, V, loft, turn, box, plank, pipe, ring, rod, at, bean, sin, cos, pi, tau, sqrt

S.OUT=HERE
S.paint.name='MAT-高台_珐琅与金线_Paint'
S.shader.inputs['Roughness'].default_value=.73
gold,brass,silk,cream,milk,glow='ffbe50','b97532','ffdf86','fce4b0','fff4d7','ffec8c'
dark,wood,redwood,elm='512735','954633','702f2c','cd793f'
ink,fir,teal,jade,surf='153041','145362','147576','29a28c','76e7c9'
red,clay,ruby='e43d3a','ff7143','992239'
navy,dusk,blue,iris,ice,opal='182452','243879','3650a1','6f8fdd','86e9ff','ccf6ff'
stone,ivory,shade='9c949a','f8edd7','baadc0'
O=(0,0,0)
sides=(-1,1)
groups={}

def start(name,far):
    global rng
    rng=random.Random(119)
    S.axes[name]=(0,0,0)
    groups.clear()
    S.begin(name)
    part('地基')

def part(label):
    groups[label]=(len(S.verts),len(S.polys))

def tint(i,k):
    S.colors[i]=tuple(min(1,c*(k+.06*j*(1-k))) for j,c in enumerate(S.colors[i][:3]))+(1,)

def finish(far):
    S.finish()
    ob=S.kit[S.current]
    me=ob.data
    me.name=ob.name
    spans=list(groups.values())+[(len(S.verts),len(S.polys))]
    for i,label in enumerate(groups):
        a,b=spans[i]
        u,v=spans[i+1]
        ob.vertex_groups.new(name=label).add(list(range(a,u)),1,'REPLACE')
        print(label,sum(len(p)-2 for p in S.polys[b:v]),flush=True)
    tree=BVHTree.FromPolygons(S.verts,[tuple(p.vertices) for p in me.polygons])
    rays=[V((cos(i*2.39996)*sqrt(1-z*z),sin(i*2.39996)*sqrt(1-z*z),z))
          for i in range(24) for z in [(i+.5)/12-1]]
    for v in me.vertices:
        n=v.normal
        start=v.co+.006*n
        ao=0
        for d in rays:
            dot=d.dot(n)
            if dot<.05: continue
            length=tree.ray_cast(start,d,.43)[3]
            if length is not None: ao+=dot*(1-length/.43)
        r,g,b,_=S.colors[v.index]
        if not (r>.79 and g>.64 and b<.4):
            tint(v.index,(1-min(.51,.12*ao))*(.72+.28*max(0,min(1,start.z/.53))))
    me.color_attributes['Paint'].data.foreach_set('color',[k for color in S.colors for k in color])
    me.update()
    print('Radii',max(math.hypot(v.x,v.y) for v in S.verts if v.z<=2.2),max(math.hypot(v.x,v.y) for v in S.verts),flush=True)

def slab(x,y,z,w,d,h,c):
    plank([(x-w/2,z-h/2),(x+w/2,z-h/2),(x+w/2,z+h/2),(x-w/2,z+h/2)],y,d,c)

def gem(x,y,z,w,h,c,d=.026):
    plank([(x-w,z),(x,z+h),(x+w,z),(x,z-h)],y,d,c)

def spark(x,y,z,w,h,c):
    plank([(x+w*u,z+h*v) for u,v in ((0,1),(.21,.19),(1,0),(.21,-.19),(0,-1),(-.21,-.19),(-1,0),(-.21,.19))],y,.034,c)

def pin(x,y,z,r,c=gold,n=8):
    rod((x,y+.04,z),(x,y-.012,z),r,c,n)

def seal(x,y,z,r,inside=milk):
    profile=[(0,1.25),(.36,.59),(.64,.08),(.68,-.36),(.46,-.74),(0,-.91),(-.46,-.74),(-.68,-.36),(-.64,.08),(-.36,.59)]
    for t,c,k in ((1,gold,0),(.76,inside,.03)):
        plank([(x+t*r*a,z+t*r*b) for a,b in profile],y-k,.04,c)
    gem(x-.24*r,y-.056,z-.18*r,.07*r,.166*r,'ffffff')

def drum(z0,z1,r,c,n=24,slant=None):
    with at(O,pi/n):
        turn(O,[(r,z0),(r if slant is None else slant,z1)],c,n,False)

def lamp(x,y,z,c,scale=1):
    with at((x,y,z),scale=scale):
        rod((0,0,.38),(0,0,.59),.024,brass,5)
        turn(O,[(.108,-.32),(.188,-.14),(.161,.148),(.084,.294)],c,8,False)
        turn(O,[(.194,.128),(.214,.176),(.114,.315),(.05,.408)],gold,8,False)
        turn(O,[(.033,-.49),(.137,-.29),(.173,-.218)],brass,8,False)
        for i in range(4):
            with at(O,i*pi/2):
                pipe([(0,-.128,-.273),(0,-.197,-.14),(0,-.174,.156)],.016,brass,4)

def arc(w,z,h,n=8,point=.24):
    return [(w*cos(t*pi/n),z+h*(sin(t*pi/n)*(1-point)+point*(1-abs(1-2*t/n)))) for t in range(n+1)]

def arch(w,y,z,h,bottom,c,point=.24,n=10):
    plank([(-w,bottom),(w,bottom)]+arc(w,z,h,n,point),y,.074,c)

def portico(w,y,z,h,bottom,r,c,point=.24,n=10):
    pipe([(w,y,bottom)]+[(x,y,t) for x,t in arc(w,z,h,n,point)]+[(-w,y,bottom)],r,c,6)

def medallion(y,z,r,c,border,far):
    pin(0,y,z,r,c,12 if far else 24)
    ring((0,y-.025,z),r,.068*r,border,True,12 if far else 28,4 if far else 6)

