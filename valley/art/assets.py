"""Editable Echo Valley scenery and creature kit, authored in Blender's XY ground plane."""
from pathlib import Path
import sys, math, random, json
import bpy
import numpy as np
from mathutils import Vector
from math import sin,cos,pi,tau
sys.path.insert(0,str(Path(__file__).resolve().parent))
import layout as L

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
library=bpy.data.collections.new('01 · 造型原件');scene.collection.children.link(library)
paint=bpy.data.materials.new('谷地手绘色 · 逐点色彩');paint.use_nodes=True
shader=paint.node_tree.nodes.get('Principled BSDF');shader.inputs['Roughness'].default_value=.89
ink=paint.node_tree.nodes.new('ShaderNodeVertexColor');ink.layer_name='Paint'
paint.node_tree.links.new(ink.outputs['Color'],shader.inputs['Base Color'])
def color(h,f=1):
    s=[min(1,int(h[i:i+2],16)/255*f) for i in (0,2,4)]
    return tuple(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in s)+(1,)
class Shape:
    def __init__(self,name):
        self.name=name;self.v=[];self.f=[];self.c=[];self.soft=[];self.r=random.Random(name)
    def part(self,vs,fs,h,smooth=False,shades=None):
        n=len(self.v);self.v.extend(tuple(v) for v in vs)
        self.f.extend(tuple(n+i for i in f) for f in fs);self.soft.extend([smooth]*len(fs))
        self.c.extend(color(h,shades[i] if shades else 1) for i in range(len(vs)))
    def loft(self,p,rings,h,n=9,spin=0,noise=0,smooth=False):
        vs=[];cs=[];fs=[];ir=[1+self.r.uniform(-noise,noise) for _ in range(n)]
        for j,(z,rx,ry,ox,oy) in enumerate(rings):
            for i in range(n):
                a=tau*i/n+spin
                vs.append((p[0]+ox+rx*cos(a)*ir[i],p[1]+oy+ry*sin(a)*ir[i],p[2]+z))
                cs.append(.88+.14*j/max(1,len(rings)-1)+.055*cos(a-.4))
                if j: 
                    k=(j-1)*n+i;l=(j-1)*n+(i+1)%n
                    fs.append((k,l,l+n,k+n))
        fs.append(tuple(reversed(range(n))));fs.append(tuple(range(len(vs)-n,len(vs))))
        self.part(vs,fs,h,smooth,cs)
    def blob(self,p,s,h,n=9,smooth=False):
        self.loft(p,[(s[2]*z,s[0]*r,s[1]*r,0,0) for z,r in [(-.98,.18),(-.63,.79),(-.07,1),(.52,.86),(.88,.50),(1,.14)]],h,n,self.r.random(),.13,smooth)
    def rod(self,a,b,r,s,h,n=7):
        a,b=Vector(a),Vector(b);v=(b-a).normalized()
        u=v.cross(Vector((0,0,1)) if abs(v.z)<.92 else Vector((0,1,0))).normalized();w=v.cross(u)
        vs=[p+(u*cos(tau*i/n)+w*sin(tau*i/n))*radius for p,radius in ((a,r),(b,s)) for i in range(n)]
        self.part(vs,[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]+[tuple(reversed(range(n))),tuple(range(n,2*n))],h)
    def box(self,p,s,h):
        x,y,z=p;a,b,c=[i/2 for i in s]
        vs=[(x+i*a,y+j*b,z+k*c) for k in (-1,1) for j in (-1,1) for i in (-1,1)]
        self.part(vs,[(0,2,3,1),(4,5,7,6),(0,1,5,4),(1,3,7,5),(2,6,7,3),(0,4,6,2)],h)
    def leaf(self,a,b,w,h):
        a,b=Vector(a),Vector(b);v=b-a;side=Vector((-v.y,v.x,0))
        if side.length<.01:side=Vector((1,0,0))
        side.normalize();mid=a+.48*v
        vs=[a,mid+side*w,b,mid-side*w,mid+Vector((0,0,w*.44))]
        self.part(vs,[(0,4,1),(1,4,2),(2,4,3),(3,4,0)],h,shades=[.85,.96,1.04,.98,1.1])
    def rope(self,points,r,h):
        for a,b in zip(points,points[1:]):self.rod(a,b,r,r,h,6)
    def finish(self):
        me=bpy.data.meshes.new(self.name);me.from_pydata(self.v,[],self.f);me.update()
        ca=me.color_attributes.new(name='Paint',type='FLOAT_COLOR',domain='POINT')
        ca.data.foreach_set('color',[c for v in self.c for c in v]);me.materials.append(paint)
        for poly,s in zip(me.polygons,self.soft):poly.use_smooth=s
        ob=bpy.data.objects.new(self.name,me);library.objects.link(ob);return ob
wood='84563a';bark='795841';timber='a46c43';rope='d1ac70';gold='e3b663';bronze='806b46';stone='849a99';rock='78908d';moss='98b75b'
kit={}
def keep(a):kit[a.name]=a.finish()

import nature as N
import tempfile,subprocess,shutil
from mathutils import noise
with tempfile.TemporaryDirectory(prefix='echo-canopy-') as temp:
    for i in range(6):
        t=Shape('Tree'+str(i));N.tree(t,i);keep(t)
        ob=kit[t.name];me=ob.data;me.calc_loop_triangles()
        np.savez(Path(temp)/(str(i)+'.npz'),v=np.array(t.v,dtype=np.float32),f=np.array([p.vertices[:] for p in me.loop_triangles],dtype=np.int32),c=np.array(t.c,dtype=np.float32))
    subprocess.run([shutil.which('python') or 'python',str(Path(__file__).parent/'bake_canopies.py'),temp,str(L.OUT/'canopies.png')],check=True)
far_paint=bpy.data.materials.new('MAT-远树-烘焙枝叶');far_paint.use_nodes=True
texture=far_paint.node_tree.nodes.new('ShaderNodeTexImage');texture.image=bpy.data.images.load(str(L.OUT/'canopies.png'));texture.image.pack()
bsdf=far_paint.node_tree.nodes.get('Principled BSDF');bsdf.inputs['Roughness'].default_value=.94
far_paint.node_tree.links.new(texture.outputs['Color'],bsdf.inputs['Base Color']);far_paint.node_tree.links.new(texture.outputs['Alpha'],bsdf.inputs['Alpha'])
for i in range(6):
    t=Shape('TreeFar'+str(i))
    t.part([(-4.3,0,-.20),(4.3,0,-.20),(4.3,0,9.25),(-4.3,0,9.25)],[(0,1,2,3)],'ffffff');keep(t)
    me=kit[t.name].data;me.materials[0]=far_paint;uv=me.uv_layers.new(name='树冠图集')
    uv0=(i%3)/3;uv1=1-(i//3+1)/2;coord=[(uv0,uv1),(uv0+1/3,uv1),(uv0+1/3,uv1+.5),(uv0,uv1+.5)]
    for loop in me.loops:uv.data[loop.index].uv=coord[loop.vertex_index]
for i in range(6):
    t=Shape('Rock'+str(i));N.rocks(t,i);keep(t)
for i in range(3):
    t=Shape('Spire'+str(i));r=t.r
    for j in range(5):
        a=j*2.399;s=1 if j==0 else r.uniform(.36,.64);h=1 if j==0 else r.uniform(.39,.76)
        layers=[]
        for k in range(14):
            u=k/13;w=(1.14-.86*u)*(1+.15*sin(u*15+j)+.08*sin(u*31+i))
            layers.append((h*u,w*s,w*s*.84,.32*u*s,.17*sin(u*4+j)*s))
        t.loft((0 if not j else .81*cos(a),0 if not j else .78*sin(a),-.09),layers,['849894','859b9a','96a599'][i],15,.30+j,.29,True)
    keep(t)
for name,count in [('Meadow',3),('Shrub',4),('Flowers',4)]:
    for i in range(count):
        t=Shape(name+str(i))
        if name=='Flowers':N.flower(t,i)
        else:N.meadow(t,i,name=='Shrub')
        keep(t)
        if name=='Flowers' or name=='Shrub' and i%2==0:
            t=Shape(name+'Lite'+str(i));t.lite=True
            if name=='Flowers':N.flower(t,i)
            else:N.meadow(t,i,True)
            keep(t)
t=Shape('Tent')
for side in (-1,1):
    for j in range(7):
        start=-1.88+j*.54;vs=[];cs=[];fs=[]
        for row in range(9):
            u=row/8
            for k in range(6):
                y=start+k*.108
                loose=sin(pi*u)*(.135+.075*cos(y*2.5))+.014*sin(y*14+.3)
                x=side*(.035+1.7*u-loose);z=2.44*(1-u)+.10*u-.135*sin(pi*u)-.034*(1-cos(y*2))
                vs.append((x,y,z));cs.append(N.col(N.mix(['b9693b','c58a53','d3a76d','b87643'][j%4],'e2b57b',.21+.15*cos(y*5+.18)+.06*sin(u*13))))
                if row and k:
                    n=row*6+k;fs.append((n-7,n-6,n,n-1) if side>0 else (n-1,n,n-6,n-7))
        N.tinted(t,vs,fs,cs,True)
        if j<6:
            pts=[vs[u*6+5] for u in range(9)];t.rope(pts,.012,'af8257')
    for y in (-1.92,1.92):
        t.rod((0,y,2.50),(side*1.85,y,.01),.07,.06,wood)
        t.rod((side*1.54,y,.52),(side*2.31,y+(.49 if y>0 else -.49),.04),.020,.019,rope)
        t.rod((side*2.34,y+(.47 if y>0 else -.47),0),(side*2.27,y+(.54 if y>0 else -.54),.21),.048,.04,wood)
    t.part([(0,-1.87,2.39),(side*1.65,-1.87,.12),(side*1.19,-1.98,.67),(side*.88,-2.02,.9),(side*.39,-1.92,1.94)],[(0,1,2,3,4)],'c18d58')
    t.rod((side*.96,-2,.79),(side*1.27,-1.83,.86),.036,.035,rope)
t.rod((0,-2.12,2.46),(0,2.12,2.46),.09,.09,wood);t.part([(-.08,1.82,2.4),(-1.64,1.82,.1),(1.64,1.82,.1)],[(0,1,2)],'d9a76c');keep(t)
t=Shape('Fire')
for j in range(13):
    a=j*tau/13;s=.21+.06*sin(j*3.2);N.rockmass(t,(.77*cos(a),.77*sin(a),.035),(s*1.4,s,s*.86),j%5,77+j,False,12)
for j in range(6):
    a=j*2.4;t.rod((-.61*cos(a),-.61*sin(a),.18+.02*j),(.58*cos(a),.58*sin(a),.25+.025*j),.115,.100,'5d5142',10)
for j in range(13):
    a=j*2.4;r=.35*math.sqrt(j/13);h=.43+.57*(1-r/.46)+.12*cos(j);w=.17+.025*sin(j*3)
    rings=[]
    for k in range(7):
        u=k/6;rw=w*(1-u)**.75*(.62+.48*sin(pi*u));rings.append((u*h,max(.006,rw),max(.006,rw*.8),.13*sin(u*4+a)*u,.09*cos(u*3+a)*u))
    t.loft((r*cos(a),r*sin(a),.21),rings,['ff994a','ec793f','ffbe59','ffcf77'][j%4],10,j,.08,True)
keep(t)
t=Shape('Crate');t.box((0,0,.39),(1.05,.86,.78),timber)
for z in (.1,.68):t.box((0,0,z),(1.12,.92,.12),wood)
for x in (-.47,.47):t.box((x,-.45,.4),(.12,.09,.66),gold)
keep(t)
t=Shape('Sign');t.rod((0,0,0),(.10,.02,1.75),.11,.08,wood)
for z,side in [(1.24,1),(1.57,-1)]:
    t.box((.15*side,0,z),(1.06,.15,.22),timber);t.part([(.63*side,-.081,z-.15),(.88*side,-.081,z),(.63*side,-.081,z+.15)],[(0,1,2)],gold)
keep(t)
t=Shape('Lantern');t.rod((0,0,0),(0,0,2.28),.115,.07,wood);t.rod((-.12,0,2.23),(.68,0,2.22),.075,.06,wood)
t.rod((.5,0,2.21),(.5,0,1.94),.022,.02,rope)
t.loft((.5,0,1.45),[(0,.16,.16,0,0),(.09,.23,.22,0,0),(.39,.21,.2,0,0),(.49,.14,.14,0,0)],'ffca6f',8)
for z in (1.46,1.87):t.box((.5,0,z),(.42,.42,.07),bronze)
keep(t)
t=Shape('Pennant');t.rod((0,0,0),(0,0,3.05),.09,.055,wood);t.rod((-.13,0,2.89),(1.05,0,2.89),.05,.04,gold)
t.part([(.04,0,2.85),(.94,0,2.85),(.85,.10,1.5),(.49,.14,1.76),(.13,.06,1.45)],[(0,1,2,3,4)],'538d84')
t.part([(.25,-.01,2.4),(.49,-.02,2.66),(.71,-.01,2.4),(.49,-.02,2.15)],[(0,1,2,3)],gold)
keep(t)
t=Shape('RiftArch')
for s in (-1,1):
    for j in range(3):t.loft((s*(2.13-j*.20),0,j*.87),[(0,.74,.9,0,0),(.72,.75,.85,0,0),(.99,.59,.72,-s*.22,0)],rock,7,j,.24)
t.blob((0,.12,3.15),(1.63,1,.73),'829585',9)
keep(t)
t=Shape('Seal');t.blob((0,0,1.21),(1.61,.75,1.54),'8c9283',9)
for pts in [[(-.25,-.72,.18),(.06,-.77,.82),(-.24,-.76,1.32),(.19,-.67,1.87),(.05,-.46,2.39)],[(.02,-.76,.81),(.63,-.59,1.14),(.94,-.48,1.57)]]:
    t.rope(pts,.048,'ffd56a')
keep(t)
for deck in (False,True):
    t=Shape('BridgeDeck' if deck else 'BridgeFrame')
    if deck:
        for j in range(31):
            x=-7.23+j*.48
            t.box((x,.037*sin(j),-.1),(.44,2.54+.11*sin(j),.20),['b1895a','bd9665','9a7958'][j%3])
    else:
        for s in (-1,1):
            for x in (-7.18,7.18):
                t.rod((x,s*1.42,-1.03),(x,s*1.42,1.5),.14,.12,wood)
                for z in (.99,1.23):t.rod((x,s*1.42,z),(x,s*1.42,z+.12),.153,.153,rope)
            path=[(j,s*1.41,.63+.65*(j/7)**2) for j in range(-7,8)]
            t.rope(path,.048,rope)
            for j in (-6,-5,5,6):t.rod((j,s*1.4,0),(j,s*1.4,.63+.65*(j/7)**2),.028,.027,rope)
        for x in (-7,-6.6,6.6,7):t.box((x,0,-.14),(.42,2.63,.26),wood)
    keep(t)
t=Shape('CragPillar');r=t.r
n=64;levels=22;vs=[];cs=[];fs=[];rads=[1+.019*sin(k*.65)+.012*cos(k*.39) for k in range(n)]
for j in range(levels):
    u=j/(levels-1)
    for k in range(n):
        a=k*tau/n;wave=.5+.5*sin(u*33+.93*sin(a*4)+a*.63)
        edge=.95+.046*wave+.02*sin(a*7+.28*sin(u*13));rr=rads[k]*edge
        z=u+.005*sin(5*a)*sin(pi*u);v=(rr*cos(a),rr*sin(a),z)
        vs.append(v);tint=N.mix('697b78','a2a99a',.35+.28*wave+.13*sin(9*a)+.12*u)
        tint=N.mix(tint,'8ca65b',max(0,(u-.88)*7.3+.19*sin(a*5)))
        cs.append(N.col(tint))
        if j:
            k0=(j-1)*n+k;l=(j-1)*n+(k+1)%n;fs.append((k0,l,l+n,k0+n))
fs.append(tuple(range(len(vs)-n,len(vs))));N.tinted(t,vs,fs,cs,True)
for j in range(17):
    a=r.random()*tau;rr=.88+r.uniform(-.05,.04)
    for k in range(4):
        b=a+k*.017;t.leaf((rr*cos(b),rr*sin(b),.994),((rr+.035)*cos(b),(rr+.035)*sin(b),1.023+r.random()*.018),.009,'9cb265')
keep(t)
t=Shape('Hold');t.blob((0,0,0),(.49,.27,.14),'d5ab65',8);keep(t)
t=Shape('CourtPillar')
t.loft((0,0,0),[(0,.72,.69,0,0),(.22,.69,.66,0,0),(.30,.48,.46,0,0),(2.52,.42,.42,.05,0),(2.66,.61,.58,0,0),(2.83,.53,.52,0,0)],stone,6)
for z in (.48,2.22):t.loft((0,0,z),[(0,.49,.49,0,0),(.12,.49,.49,0,0)],gold,6)
keep(t)
t=Shape('BellFrame')
for s in (-1,1):
    t.loft((s*2.55,0,0),[(0,.88,.88,0,0),(.36,.82,.82,0,0),(.5,.57,.58,0,0),(7.18,.42,.42,-s*.21,0,)],'84968d',8,pi/8)
    for z in (.62,4.88,6.71):t.box((s*2.46,0,z),(1.06,1.12,.21),bronze)
    t.rod((s*2.42,0,5.07),(s*1.16,0,6.68),.17,.15,wood)
t.box((0,0,6.8),(6.5,1.19,.53),wood);t.box((0,0,7.12),(7.27,1.36,.20),bronze)
for s in (-1,1):
    t.rod((s*3.05,0,7.18),(s*3.82,0,7.7),.18,.08,gold)
    t.rod((s*.44,0,6.72),(s*.3,0,5.52),.07,.08,bronze)
keep(t)
t=Shape('Bell')
t.loft((0,0,0),[(-2.39,1.31,1.31,0,0),(-2.24,1.4,1.4,0,0),(-2.1,1.3,1.3,0,0),(-1.65,1.06,1.06,0,0),(-.45,.92,.92,0,0),(.04,.72,.72,0,0),(.33,.30,.3,0,0)],'81816d',24,smooth=True)
for z,r in [(-2.25,1.42),(-1.74,1.11),(-.58,.976),(.06,.73)]:
    t.loft((0,0,z),[(0,r,r,0,0),(.09,r*.99,r*.99,0,0)],gold,24,smooth=True)
for j in range(14):
    a=j*tau/14;t.blob((.98*cos(a),.98*sin(a),-.91),(.08,.08,.095),gold,6)
t.blob((0,0,-2.44),(.27,.27,.38),bronze);keep(t)
t=Shape('Chime')
for side in (-1,1):
    t.rod((side*.71,0,0),(side*.65,0,2.62),.14,.095,wood)
    t.loft((side*.71,0,0),[(0,.28,.28,0,0),(.26,.25,.25,0,0)],stone,7)
t.rod((-.9,0,2.52),(.9,0,2.62),.105,.11,wood)
for j,x in enumerate([-.36,0,.36]):
    z=1.23+j*.13;t.rod((x,0,z+.54),(x,0,2.56),.024,.021,rope)
    t.loft((x,0,z),[(0,.18,.18,0,0),(.085,.20,.20,0,0),(.46,.12,.12,0,0),(.54,.08,.08,0,0)],gold,10, smooth=True)
    t.rod((x,0,z),(x,0,z-.31),.026,.021,bronze);t.leaf((x,0,z-.20),(x+.13,.06,z-.5),.065,'7bb9a5')
keep(t)
t=Shape('Butterfly')
for side in (-1,1):
    t.leaf((0,0,0),(side*.13,.055,.085),.057,'ffe3a2')
    t.leaf((0,0,0),(side*.083,-.064,.044),.037,'e5b16b')
t.rod((0,-.044,0),(0,.069,.019),.012,.008,wood,5);keep(t)
t=Shape('Rune')
t.loft((0,0,0),[(0,.74,.65,0,0),(.19,.72,.64,0,0),(.28,.44,.37,0,0),(1.38,.46,.35,.02,0),(1.91,.39,.31,-.03,0),(2.2,.13,.18,.09,0)],'637e79',7,.1,.08)
for face in (-1,1):
    y=.355*face;t.rope([(0,y,.44),(-.19,y,.80),(.025,y,1.32),(.20,y,1.05),(.015,y,.82)],.036,'efd18b')
t.loft((0,0,0),[(.28,.51,.41,0,0),(.35,.51,.41,0,0)],gold,8);keep(t)
for opened in (False,True):
    t=Shape('ChestOpen' if opened else 'Chest');t.box((0,0,.34),(1.1,.75,.61),wood)
    if opened:t.box((0,.33,.89),(1.15,.14,.52),timber)
    else:t.loft((0,0,.61),[(0,.66,.46,0,0),(.21,.59,.39,0,0),(.28,.46,.32,0,0)],timber,8,pi/8)
    for x in (-.36,.36):t.box((x,-.01,.38),(.105,.79,.7),gold)
    t.box((0,-.4,.46),(.16,.06,.18),gold);keep(t)
for fruit in (False,True):
    t=Shape('Fruit' if fruit else 'Vine')
    for j in range(9):
        a=j*2.4;r=.32+.3*(j%2);p=(r*cos(a),r*sin(a),.62+.23*(j%3))
        tip=Vector(p);base=Vector((.025*cos(a),.025*sin(a),0));side=Vector((-sin(a),cos(a),0))
        mid=base.lerp(tip,.51)+Vector((0,0,.10))
        N.twig(t,[base,mid,tip],[.033,.020,.008],'798252',7)
        for k in range(3):
            q=.40+.24*k;node=base.lerp(mid,q/.51) if q<=.51 else mid.lerp(tip,(q-.51)/.49);angle=a+(1 if k%2 else -1)*.87
            N.leaflet(t,node,node+Vector((.26*cos(angle),.26*sin(angle),.07+.08*sin(a+k))),.069,['689658','9baa59','76935c'][k])
        if fruit:
            neck=tip+side*.045-Vector((0,0,.045));N.twig(t,[tip,neck],[.010,.006],'806b46',5)
            size=.14+.026*cos(j*3.2)
            t.loft(neck,[(z*size,w*size,w*.95*size,.010*sin(u*pi/7),0) for u,(z,w) in enumerate([(-1.78,.14),(-1.63,.51),(-1.28,.88),(-.82,1),(-.42,.94),(-.16,.68),(0,.26),(-.06,.06)])],['e8a747','ebb44d','d99743'][j%3],14,a,.055,True)
            for k in range(5):
                b=a+k*tau/5;N.blade(t,neck,neck+Vector((.059*cos(b),.059*sin(b),-.025)),.014,'8c9553',.22)
        else:t.rope([p,(p[0]-.15,p[1]-.05,p[2]+.24),(p[0]-.31,p[1]+.04,p[2]+.18)],.031,'9bbf77')
    keep(t)
t=Shape('Beast')
t.blob((0,0,.69),(.68,1.02,.54),'8e7755',12,True)
for j in range(7):
    a=j*2.4;t.blob((.39*cos(a),.65*sin(a),1.03+.1*cos(a)),(.40,.45,.23),['7e9568','97ab6a','647e63'][j%3],8)
t.blob((0,.83,.57),(.53,.56,.42),'8e8263',9,True)
for s in (-1,1):
    t.blob((s*.28,1.25,.69),(.10,.073,.062),'f9d16e',8)
    t.rod((s*.45,1.13,.38),(s*.54,1.34,.63),.095,.016,'e3cfa1')
    for y in (-.62,.52):t.blob((s*.46,y,.25),(.20,.24,.28),'715f4b',8)
keep(t)
t=Shape('Wisp');t.blob((0,0,1.11),(.44,.42,.46),'75bcb6',10,True)
for j in range(7):
    a=j*tau/7;t.leaf((.15*cos(a),.15*sin(a),1.13),(.90*cos(a),.90*sin(a),1.58+.12*cos(2*a)),.175,'bce1b1' if j%2 else '9cd0c0')
for s in (-1,1):t.blob((s*.14,.387,1.17),(.066,.051,.080),'4d686a',7)
t.rod((0,0,.69),(0,0,.38),.12,.016,gold);keep(t)
t=Shape('Boss')
t.loft((0,0,.63),[(0,.68,.49,0,0),(.42,1.01,.68,0,0),(1.4,1.17,.74,0,0),(1.85,.89,.63,0,0),(2.03,.67,.49,0,0)],'788d88',10)
for z,rx,ry in [(1.0,1.0,.7),(2.41,1.03,.71)]:t.loft((0,0,z),[(0,rx,ry,0,0),(.15,rx,ry,0,0)],bronze,10)
t.rod((0,.50,1.75),(0,.87,1.75),.70,.67,gold,20);t.rod((0,.86,1.75),(0,.91,1.75),.55,.55,'6b9e96',20)
t.blob((0,.92,1.75),(.22,.061,.22),'f8d685',8)
t.blob((0,0,2.98),(.81,.57,.55),'8b9c94',9)
for s in (-1,1):
    t.blob((s*.31,.46,3.02),(.18,.083,.074),'f6ce72',7)
    t.blob((s*.58,0,.37),(.45,.57,.39),'74847c',8)
    t.rod((s*.56,0,3.23),(s*.85,0,3.71),.14,.04,gold)
keep(t)
t=Shape('BossArm');t.blob((0,0,-.23),(.53,.49,.51),'84958a',8);t.blob((0,.09,-.91),(.43,.46,.69),'6f847a',9)
t.loft((0,.09,-1.03),[(0,.49,.49,0,0),(.21,.49,.48,0,0)],gold,9);keep(t)
t=Shape('Wing')
for s in (-1,1):
    for j in range(3):
        a=(.85+s*0 if j==0 else 1)
        t.leaf((s*.09,.02,0),(s*(1.25+.46*j),-.63+.38*j,.29+.09*j),.32,['abc977','89b187','bad68e'][j])
    t.rod((s*.08,0,0),(s*2.0,.14,.50),.055,.021,gold)
keep(t)
# Keep lightweight silhouettes alongside the editable full-resolution outcrops.
for family,count,ratio in [('Spire',3,.13),('Rock',6,.22)]:
    for i in range(count):
        src=kit[family+str(i)]
        proxy=src.copy();proxy.data=src.data.copy();proxy.name=family+'Lite'+str(i);library.objects.link(proxy)
        decimate=proxy.modifiers.new('远景轮廓','DECIMATE');decimate.ratio=ratio
        graph=bpy.context.evaluated_depsgraph_get();mesh=bpy.data.meshes.new_from_object(proxy.evaluated_get(graph),preserve_all_data_layers=True,depsgraph=graph)
        original=proxy.data;proxy.modifiers.clear();proxy.data=mesh;bpy.data.meshes.remove(original)
        kit[proxy.name]=proxy
# Export a mesh per archetype; the editable assembly links those same mesh data blocks.
for ob in library.objects:ob.select_set(True)
bpy.context.view_layer.objects.active=next(iter(kit.values()))
bpy.ops.export_scene.gltf(filepath=str(L.OUT/'valley-kit.glb'),use_selection=True,export_animations=False,export_yup=True,export_all_vertex_colors=True,export_draco_mesh_compression_enable=True,export_draco_mesh_compression_level=6,export_draco_position_quantization=15,export_draco_normal_quantization=10,export_draco_color_quantization=10)
data=L.make()
assembly=bpy.data.collections.new('02 · 连续山谷');scene.collection.children.link(assembly)
def link(k,x,y,z,s=1,a=0):
    ob=bpy.data.objects.new(k,kit[k].data);assembly.objects.link(ob);ob.location=(x,z,y);ob.rotation_euler.z=-a
    ob.scale=(s,s,s) if isinstance(s,(int,float)) else (s[0],s[2],s[1]);return ob
for p in data['props']:link(p['k'],p['x'],p['y'],p['z'],p['s'],p['a'])
types={'stone':'Rune','chest':'Chest','fruit':'Fruit','vine':'Vine','seal':'Seal','chime':'Chime'}
for p in data['items']:
    if p['kind'] in types:link(types[p['kind']],p['x'],p['y'],p['z'])
for p in data['enemies']:
    y=L.world_ground(p['x'],p['z']);k={'beast':'Beast','boss':'Boss','wisp':'Wisp'}[p['kind']];link(k,p['x'],y,p['z'])
    if k=='Boss':
        for side in (-1,1):link('BossArm',p['x']+side*1.28,y+2.37,p['z'])
g=data['grid'];terrain=Shape('谷地 · 地形')
for j in range(g['nz']):
    for i in range(g['nx']):
        x=g['x']+g['step']*i;z=g['z']+g['step']*j;y=g['heights'][j*g['nx']+i]/100
        trail=min(L.line_dist(x,z,a,b) for path in data['paths'] for a,b in zip(path,path[1:]))
        terrain.v.append((x,z,y));terrain.c.append(color('c8b185' if trail<1.8 else '8fab67',.96+.04*sin(x*.55+z*.42)))
        if j<g['nz']-1 and i<g['nx']-1:
            k=j*g['nx']+i;n=g['nx'];terrain.f.extend([(k,k+1,k+n),(k+1,k+n+1,k+n)]);terrain.soft.extend([True,True])
def scenery(t):
    ob=t.finish();assembly.objects.link(ob);library.objects.unlink(ob)
scenery(terrain);stream=Shape('谷地 · 溪流')
for z in range(-66,round(L.warp(42,'z'))+1):
    x=L.world_river(z);yw=L.world_water(z);stream.v.extend([(x-4.3,z,yw),(x+4.3,z,yw)]);stream.c.extend([color('61bbb7'),color('81cdc0')])
    if z>-66:
        k=len(stream.v)-4;stream.f.append((k,k+1,k+3,k+2));stream.soft.append(True)
scenery(stream)
library.hide_viewport=True;library.hide_render=True
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        space=area.spaces.active;space.shading.color_type='VERTEX';space.region_3d.view_distance=104;space.region_3d.view_location=(0,9,4)
dest=L.ROOT/'model'/'valley'/'回响谷-场景与生灵.blend'
bpy.ops.wm.save_as_mainfile(filepath=str(dest),compress=True)
print('ORIGINAL_KIT',len(kit),'PLACED',len(assembly.objects))
