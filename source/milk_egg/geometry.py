"""Editable shell with an inset oral cavity, conformal irises and sliding lids."""
import json
import math
from pathlib import Path

import bpy
import numpy as np

SRC=Path(__file__).resolve().parent
QA=SRC.parents[1]/"verification"/"milk_egg"
PROFILE=json.loads((QA/"profile.json").read_text("utf-8"))
ZS,RX,RY=(np.array(PROFILE[k]) for k in ("z","x","y"))
EYE_X,EYE_Z,EYE_W,EYE_H=.1375,.810,.0540,.0552
SIDES=((1,".L"),(-1,".R"))
TAU=math.tau

def smooth(a,b,v):
    t=min(1.,max(0.,(v-a)/(b-a)))
    return t*t*(3-2*t)

def linear(c):
    c=c/255.
    return c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4

def rgba(rgb):
    return tuple(linear(min(255,max(0,c))) for c in rgb)+(1.,)

def mix(a,b,t):
    return tuple(x+(y-x)*t for x,y in zip(a,b))

def pigment(z):
    core=mix((239,195,87),(250,210,89),smooth(.04,.60,z))
    return mix(core,(255,225,124),smooth(.60,1.,z))

def radii(z):
    cy=-.008*smooth(.45,.96,z)
    return float(np.interp(z,ZS,RX)),float(np.interp(z,ZS,RY)),cy

def surface(x,z):
    rx,ry,cy=radii(z)
    return cy-ry*math.sqrt(max(0.,1-(x/max(rx,.00001))**2))

def body_weights(z):
    belly=smooth(.085,.43,z)
    head=smooth(.405,.625,z)
    return {"Body":1-belly,"Belly":belly*(1-head),"Head":head*belly}

def material(name,roughness,spec):
    m=bpy.data.materials.new(name);m.use_nodes=True
    p=m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Roughness"].default_value=roughness
    p.inputs["Specular IOR Level"].default_value=spec
    return m,p

def materials():
    skin,p=material("Shell | satin custard",.62,.24)
    skin.diffuse_color=rgba((250,211,94))
    color=skin.node_tree.nodes.new("ShaderNodeVertexColor");color.layer_name="Pigment"
    color.label="Shell, lip and mouth pigment";color.location=(-360,240)
    skin.node_tree.links.new(color.outputs["Color"],p.inputs["Base Color"])
    p.inputs["Subsurface Weight"].default_value=.032
    p.inputs["Subsurface Scale"].default_value=.004
    eyes,p=material("Eyes | green iris and dark pupil",.30,.115)
    eyes.diffuse_color=rgba((143,170,80))
    image=bpy.data.images.load(str(SRC/"iris.png"));image.name="MilkEgg / iris pigment";image.pack()
    texture=eyes.node_tree.nodes.new("ShaderNodeTexImage");texture.image=image;texture.location=(-370,230)
    eyes.node_tree.links.new(texture.outputs["Color"],p.inputs["Base Color"])
    return skin,eyes

class Mesh:
    def __init__(self, keys=()):
        self.vertices=[];self.faces=[];self.colors=[];self.weights=[];self.uv=[]
        self.targets={key:[] for key in keys}

    def vertex(self,co,weights,color=None,uv=None,targets=None):
        i=len(self.vertices);self.vertices.append(co);self.weights.append(weights)
        if color is not None:self.colors.append(rgba(color))
        if uv is not None:self.uv.append(uv)
        for k,vs in self.targets.items():vs.append((targets or {}).get(k,co))
        return i

    def emit(self,name,coll,mat,rig,body_uv=False):
        me=bpy.data.meshes.new(name+" / edit mesh");me.from_pydata(self.vertices,[],self.faces);me.update()
        ob=bpy.data.objects.new(name,me);coll.objects.link(ob);me.materials.append(mat)
        me.polygons.foreach_set("use_smooth",np.ones(len(me.polygons),bool))
        if self.colors:
            attr=me.color_attributes.new(name="Pigment",type="BYTE_COLOR",domain="POINT")
            me.color_attributes.active_color=attr
            attr.data.foreach_set("color",np.array(self.colors,dtype="f").ravel())
        if self.uv or body_uv:
            uv=me.uv_layers.new(name="SurfaceUV" if body_uv else "IrisUV")
            arr=np.asarray(self.vertices)
            coords=np.asarray(self.uv) if self.uv else np.column_stack((np.arctan2(arr[:,0],-arr[:,1])/TAU+.5,arr[:,2]))
            for f in me.polygons:
                local=coords[list(f.vertices)].copy()
                if body_uv and np.ptp(local[:,0])>.55:local[local[:,0]<.4,0]+=1
                for li,t in zip(f.loop_indices,local):uv.data[li].uv=t
        groups={}
        for i,w in enumerate(self.weights):
            for key,value in w.items():
                if value<=1e-7:continue
                if key not in groups:groups[key]=ob.vertex_groups.new(name=key)
                groups[key].add([i],float(value),"REPLACE")
        if self.targets:
            ob.shape_key_add(name="Basis")
            for key,vs in self.targets.items():
                block=ob.shape_key_add(name=key)
                block.data.foreach_set("co",np.asarray(vs,dtype="f").ravel())
        ob.parent=rig;mod=ob.modifiers.new("MilkEgg | skin","ARMATURE");mod.object=rig
        me.update()
        return ob

def shell(coll,mat,rig):
    body=Mesh(("SmileOpen","MouthO"));n=64;span=6
    # Extra levels on the two poles and near the face. Only the lip patch uses dense topology.
    levels=[.00045,.002,.005,.010,.018,.030,.046,.066,.091,.120,.154,.192,.233,.277,
            .323,.370,.418,.466,.514,.561,.606,.645,.668,.689,.708,.728,.748,.766,.787,
            .810,.837,.867,.895,.920,.941,.959,.973,.983,.991,.996,.999]
    lower,upper=levels.index(.668),levels.index(.787)
    grid={}
    def index(j,k):return grid[j,k%n]
    for j,z in enumerate(levels):
        rx,ry,cy=radii(z)
        for k in range(n):
            signed=(k+n//2)%n-n//2
            if lower<j<upper and -span<signed<span:continue
            a=TAU*k/n
            co=(rx*math.sin(a),cy-ry*math.cos(a),z)
            grid[j,k]=body.vertex(co,body_weights(z),pigment(z))
    for j in range(len(levels)-1):
        for k in range(n):
            signed=(k+n//2)%n-n//2
            if lower<=j<upper and -span<=signed<span:continue
            body.faces.append((index(j,k),index(j,k+1),index(j+1,k+1),index(j+1,k)))
    # A small planar contact patch, with the next rings nearly coplanar.
    base=[]
    for k in range(n):
        a=k*TAU/n;base.append(body.vertex((.066*math.sin(a),-.061*math.cos(a),0.),body_weights(0),pigment(0)))
    bottom=body.vertex((0,0,0),body_weights(0),pigment(0))
    top=body.vertex((0,-.008,1),body_weights(1),pigment(1))
    for k in range(n):
        kn=(k+1)%n
        body.faces.extend([(bottom,base[kn],base[k]),(base[k],base[kn],index(0,kn),index(0,k)),
                           (index(len(levels)-1,k),index(len(levels)-1,kn),top)])
    border=([index(lower,k) for k in range(-span,span)]+[index(j,span) for j in range(lower,upper)]
            +[index(upper,k) for k in range(span,-span,-1)]+[index(j,-span) for j in range(upper,lower,-1)])
    angles=[math.atan2((body.vertices[i][2]-.7275)/.0595,body.vertices[i][0]/.186) for i in border]
    # Concentric, joined loops. The change from raised lip to recess is true geometry.
    rings=[
        # half width, gap, front relief, expression influence, pigment band
        (.152,.040,.0000,.12,"skin"),(.119,.023,.0003,.40,"skin"),
        (.103,.013,.0016,.74,"halo"),(.096,.008,.0040,.92,"lip"),
        (.090,.0047,.0020,1.,"edge"),(.087,.0041,-.0040,1.,"wall"),
        (.081,.0032,-.0100,1.,"inside"),(.061,.0023,-.0140,1.,"back"),
        (.032,.0010,-.0150,1.,"back")]
    def lip_point(row,ang,expr):
        width,gap,height,infl,band=row;u=math.cos(ang);v=math.sin(ang)
        x=width*u;z=.723+.011*u*u+gap*v
        if expr=="SmileOpen":
            x+=infl*.013*u
            z+=infl*(.008*u*u + (.009 if v>0 else .052)*v*(width/.090 if width<.085 else 1))
            z-=infl*.007*(1-u*u)
        elif expr=="MouthO":
            x-=infl*.058*u*min(1,width/.090)
            z+=infl*(-.009-.009*u*u+(.025 if v>0 else .030)*v*min(1,width/.090))
        relief=height+(.0011*max(0,-v) if band=="lip" else 0)
        return x,surface(x,z)-relief,z
    def lip_color(band,z,v):
        base=pigment(z)
        if band=="skin":return base
        if band=="halo":return mix(base,(236,176,75),.20)
        if band=="lip":return mix(base,(220,154,68),.57 if v<0 else .41)
        if band=="edge":return mix((149,88,39),(123,71,34),.5+.5*v)
        if band=="wall":return mix((129,64,42),(67,35,24),.5+.5*v)
        if band=="inside":return mix((160,82,60),(61,33,25),smooth(-.90,-.30,v))
        return mix((180,94,69),(70,36,29),smooth(-.72,-.24,v))
    prev=border
    for row in rings:
        ring=[]
        for a in angles:
            co=lip_point(row,a,"")
            targets={key:lip_point(row,a,key) for key in body.targets}
            ring.append(body.vertex(co,{"Head":1.},lip_color(row[-1],co[2],math.sin(a)),targets=targets))
        for i in range(len(ring)):
            ni=(i+1)%len(ring);body.faces.append((prev[i],prev[ni],ring[ni],ring[i]))
        prev=ring
    def core(z):return (0,surface(0,z)+.0155,z)
    center=body.vertex(core(.723),{"Head":1.},(73,38,31),
                       targets={"SmileOpen":core(.716),"MouthO":core(.714)})
    for i in range(len(prev)):body.faces.append((prev[i],prev[(i+1)%len(prev)],center))
    return body.emit("MilkEgg_Shell",coll,mat,rig,body_uv=True)

def eye_xy(sign,u,v):
    return (sign*EYE_X+EYE_W*u,EYE_Z+EYE_H*v)

def eye_depth(sign,u,v):
    r=math.hypot(u,v);x,z=eye_xy(sign,u,v);shell_y=surface(x,z)
    plane=surface(sign*EYE_X,EYE_Z)+sign*.19*u*EYE_W+.28*v*EYE_H
    substrate=shell_y+(plane-shell_y)*(1-smooth(.37,.99,r))
    return substrate-(.0018+.026*max(0.,1-r*r))+.0040*smooth(.91,1.044,r)

def eyes(coll,mat,rig):
    geom=Mesh();n=48
    for sign,suffix in SIDES:
        def vertex(r,a):
            u,v=r*math.cos(a),r*math.sin(a);x,z=eye_xy(sign,u,v)
            w=1-smooth(.52,.97,r)
            return geom.vertex((x,eye_depth(sign,u,v),z),{"Gaze"+suffix:w,"Head":1-w},
                               uv=(.5+.5*u,.5+.5*v))
        center=vertex(0,0);prev=None
        for r in [.24,.42,.48,.52,.59,.70,.82,.89,.95,.997,1.044]:
            ring=[vertex(r,k*TAU/n) for k in range(n)]
            for k in range(n):
                j=(k+1)%n
                geom.faces.append((center,ring[k],ring[j]) if prev is None else (prev[k],ring[k],ring[j],prev[j]))
            prev=ring
    return geom.emit("MilkEgg_Eyes",coll,mat,rig)

def lids(coll,mat,rig):
    geom=Mesh(("Blink.L","Blink.R","BlinkArc.L","BlinkArc.R"))
    # One user control per side, with an internal midpoint corrector for the real corneal arc.
    for sign,suffix in SIDES:
        for upper in (True,False):
            rows=[]
            for level in [0,.025,.09,.19,.32,.47,.62,.77,.90,1.]:
                row=[]
                for j in range(29):
                    # Very short but distinct endpoints avoid stacked zero-area vertices.
                    u=-1.033+2.066*j/28
                    chord=math.sqrt(max(.004,1-(u/1.037)**2))
                    def pos(amount):
                        rest_edge=(.997 if upper else -1.012)*chord
                        # Closed margin arches upward in the middle like the reference smile-eye.
                        seam=(.18*(1-u*u)-.065)*chord
                        closed_edge=seam+(-.030 if upper else .016)*chord
                        edge=rest_edge+(closed_edge-rest_edge)*amount
                        outer=(1.28 if upper else -1.25)*chord
                        v=edge+(outer-edge)*level
                        x,z=eye_xy(sign,u,v);r=math.hypot(u,v)
                        clearance=(.00265 if upper else .0018)*(.55+.45*chord)
                        y=min(surface(x,z),eye_depth(sign,u,v))-clearance
                        y+=.0038*smooth(1.012,1.16,r)
                        return (x,y,z)
                    co=pos(0);closed=pos(1)
                    arc=tuple(np.asarray(pos(.5))+.5*(np.asarray(co)-np.asarray(closed)))
                    toward=(1-level/.09) if level<.09 else 0.
                    edge_tint=(116,100,44) if upper else (174,143,59)
                    color=mix(pigment(co[2]),edge_tint,max(0,toward)*(.68 if upper else .44))
                    row.append(geom.vertex(co,{"Head":1},color,targets={"Blink"+suffix:closed,"BlinkArc"+suffix:arc}))
                if rows:
                    last=rows[-1]
                    for k in range(len(row)-1):
                        f=(last[k],last[k+1],row[k+1],row[k]);geom.faces.append(f if upper else f[::-1])
                rows.append(row)
    return geom.emit("MilkEgg_Lids",coll,mat,rig)
