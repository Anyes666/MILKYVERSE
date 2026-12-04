"""A planted soft-body rig with independently editable facial channels."""
from math import radians, sin, cos, pi, sqrt, exp
import bpy
import numpy as np
from mathutils import Euler, Vector

from geometry import EYE_X,EYE_Z,SIDES,TAU,smooth,surface

CLIPS={"Idle":96,"Waddle":32,"Hop":36,"Curious":72}
CHANNELS=("Blink.L","Blink.R","SmileOpen","MouthO")

def skeleton(coll):
    data=bpy.data.armatures.new("MilkEgg / deformation skeleton")
    rig=bpy.data.objects.new("MilkEgg_Rig",data);coll.objects.link(rig)
    bpy.context.view_layer.objects.active=rig;rig.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    def add(name,head,tail,parent=None):
        b=data.edit_bones.new(name);b.head=head;b.tail=tail
        if parent:b.parent=data.edit_bones[parent]
    add("Root",(0,0,0),(0,.16,0))
    add("Body",(0,0,0),(0,0,.235),"Root")
    add("Belly",(0,0,.235),(0,0,.57),"Body")
    add("Head",(0,0,.57),(0,0,.954),"Belly")
    for s,suffix in SIDES:
        x=s*EYE_X;y=surface(x,EYE_Z)-.017
        add("Gaze"+suffix,(x,y,EYE_Z),(x,y-.060,EYE_Z),"Head")
    bpy.ops.object.mode_set(mode="OBJECT")
    data.bones["Root"].use_deform=False
    col_main=data.collections.new("Body / 身体")
    col_eyes=data.collections.new("Eyes / 眼神")
    for bone in data.bones:
        eye=bone.name.startswith("Gaze")
        (col_eyes if eye else col_main).assign(bone)
        bone.color.palette="THEME04" if eye else ("THEME09" if bone.name=="Root" else "THEME03")
    data.display_type="OCTAHEDRAL";rig.show_in_front=True
    for key,description in zip(CHANNELS,("合上角色左眼","合上角色右眼","微笑时轻轻张嘴","柔和的圆口表情")):
        rig[key]=0.
        rig.id_properties_ui(key).update(min=0.,max=1.,soft_min=0.,soft_max=1.,description=description)
    rig["Forward"]="-Y in Blender / +Z in glTF"
    return rig

def connect_face(rig,meshes):
    for ob in meshes:
        for key in list(ob.data.shape_keys.key_blocks)[1:]:
            driver=key.driver_add("value").driver
            arc=key.name.startswith("BlinkArc");driver.type="SCRIPTED" if arc else "AVERAGE"
            var=driver.variables.new();var.name="amount";var.type="SINGLE_PROP"
            var.targets[0].id=rig;var.targets[0].data_path='["'+key.name.replace("BlinkArc","Blink")+'"]'
            if arc:driver.expression="4*amount*(1-amount)"

def envelope(u,lo,hi,off,end):
    return smooth(lo,hi,u)*(1-smooth(off,end,u))

def blink(f,center):
    return envelope(f,center-2.35,center,center+.8,center+4.1)

def curve(f,keys):
    for (a,x),(b,y) in zip(keys,keys[1:]):
        if f<=b:return x+(y-x)*smooth(a,b,f)
    return keys[-1][1]

def motion(clip,f):
    end=CLIPS[clip];u=f/end;w=TAU*u
    state=dict(base=(0,0,0),belly=(0,0,0),head=(0,0,0),width=1.,chest=1.,
               x=0.,y=0.,air=0.,gaze=(0.,0.),face=[0.,0.,0.,0.])
    if clip=="Idle":
        breath=(1-cos(w))*.5
        glance=envelope(f,22,28,51,61);follow=envelope(f,27,43,50,71)
        state.update(base=(0,.34*sin(w),0),belly=(-.75*breath,.60*sin(w),0),
                     head=(.65*breath,-1.65*follow,-3.15*follow),
                     width=1+.0045*breath,chest=1+.008*breath,
                     gaze=(-.0065*glance,.0015*glance),face=[blink(f,64),blink(f,64.45),.12*breath,0.])
    elif clip=="Waddle":
        step=sin(w);bounce=1-cos(2*w)
        state.update(base=(-1.65*bounce,5.6*step,1.8*step),belly=(1.05*bounce,-2.0*sin(w-.32)+2*sin(-.32),-1.3*step),
                     head=(-1.*bounce,-2.4*sin(w-.54)+2.4*sin(-.54),1.6*step),
                     width=1+.013*bounce-.012*sin(2*w),chest=1-.007*bounce,
                     x=.030*step,y=-.006*bounce,gaze=(.0022*sin(w),.002*bounce),
                     face=[0.,0.,.09*bounce,0.])
    elif clip=="Hop":
        lift,land=10,20
        t=max(0.,min(1.,(f-lift)/(land-lift)))
        air=.5*9.81*((land-lift)/24)**2*t*(1-t)
        prep=envelope(f,0,5.5,6,10)
        settle=envelope(f,19,22,23,30)
        stretch=curve(f,[(0,1),(6,.897),(10,1.077),(13,1.037),(15,1.012),
                         (19,1.060),(20,1.047),(22,.902),(24,.923),(28,1.018),(34,1),(36,1)])
        state.update(base=(-4.2*prep+4.4*settle,-1.3*prep+1.35*settle,0),
                     belly=(2.6*prep-2.1*settle,0,0),head=(-4.*prep+3.7*settle-1.8*sin(pi*t),0,0),
                     width=stretch,chest=1+.012*prep-.008*settle,y=.010*prep+.006*settle,air=air,
                     gaze=(0.,.003*sin(pi*t)),
                     face=[.25*prep+.42*settle,.24*prep+.45*settle,.29*settle,.49*sin(pi*t)])
    else:
        eyes=envelope(f,6,10,44,50)
        lean=envelope(f,10,26,42,64);lag=envelope(f,14,30,44,67)
        mouth=envelope(f,17,31,39,52);smile=envelope(f,45,54,57,68)
        state.update(base=(-.7*lean,1.35*lean,0),belly=(-1.9*lean,1.8*lean,-1.8*lean),
                     head=(-1.6*lag,6.1*lag,-9.2*lean),width=1+.007*lean,
                     x=.006*lean,gaze=(-.010*eyes,.0045*eyes),
                     face=[blink(f,52),blink(f,52.45),.48*smile,.86*mouth])
    return state

def turns(angles):
    return Euler(tuple(radians(v) for v in angles),"XYZ").to_quaternion()

def make_actions(rig,body):
    sc=bpy.context.scene;rig.animation_data_create()
    bottom=np.array([tuple(v.co) for v in body.data.vertices if v.co.z<.085])
    bases={b.name:b.matrix_local.to_quaternion() for b in rig.data.bones}
    def set_local(name,q,location=None,scale=None):
        pb=rig.pose.bones[name];base=bases[name]
        pb.rotation_mode="QUATERNION";pb.rotation_quaternion=base.inverted()@q@base
        pb.keyframe_insert("rotation_quaternion",frame=f,group=name)
        if location is not None:
            pb.location=base.inverted()@Vector(location)
            pb.keyframe_insert("location",frame=f,group=name)
        if scale is not None:
            pb.scale=scale;pb.keyframe_insert("scale",frame=f,group=name)
    for clip,end in CLIPS.items():
        act=bpy.data.actions.new(clip);rig.animation_data.action=act
        act.use_fake_user=True;act.use_frame_range=True;act.frame_start=0;act.frame_end=end
        # The narrow blink closure and ballistic take-off are sampled at the game frame rate.
        for f in range(end+1):
            s=motion(clip,f);v=s["width"];wide=1/sqrt(v);q=turns(s["base"])
            min_z=float(np.min((bottom*np.array([wide,wide,v]))@np.array(q.to_matrix())[2]))
            set_local("Body",q,(s["x"],s["y"],s["air"]-min_z),(wide,v,wide))
            chest=s["chest"]
            set_local("Belly",turns(s["belly"]),scale=(1/sqrt(chest),chest,1/sqrt(chest)))
            set_local("Head",turns(s["head"]))
            for sign,suffix in SIDES:
                dx,dz=s["gaze"];x=sign*EYE_X
                dy=sign*.19*dx+.28*dz
                name="Gaze"+suffix;pb=rig.pose.bones[name]
                pb.location=bases[name].inverted()@Vector((dx,dy,dz))
                pb.keyframe_insert("location",frame=f,group=name)
            for key,value in zip(CHANNELS,s["face"]):
                rig[key]=float(value);rig.keyframe_insert(data_path='["'+key+'"]',frame=f,group="Face / 表情")
        for layer in act.layers:
            for strip in layer.strips:
                for bag in strip.channelbags:
                    for fc in list(bag.fcurves):
                        pts=fc.keyframe_points
                        values=[p.co.y for p in pts]
                        if max(values)-min(values)<1e-7:
                            for i in range(len(pts)-2,0,-1):pts.remove(pts[i],fast=True)
                        for p in pts:
                            p.interpolation="BEZIER";p.handle_left_type="AUTO_CLAMPED";p.handle_right_type="AUTO_CLAMPED"
                        fc.update()
        act.asset_mark()
    rig.animation_data.action=bpy.data.actions["Idle"];sc.frame_set(0)
