"""Build the editable character and its three portable action clips inside Blender."""
from pathlib import Path
from math import pi, sin, cos, exp
import json
import pickle
import sys
import bpy
import bmesh
import numpy as np
from mathutils import Vector, Quaternion

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
sys.path.insert(0,str(ROOT/'source'))
from rig_character import Pose, rot, rest_arm, direction
QA=ROOT/'verification'/'milk_mouse'
WORK=QA/'work'
OUT=ROOT/'model'/'milk_mouse'
OUT.mkdir(exist_ok=True,parents=True)
SIDES=[(1,'.L'),(-1,'.R')]
CLIPS={'Idle':96,'Walk':24,'Greet':64}
TAU=2*pi

def ease(t):
    t=max(0,min(1,t))
    return t*t*(3-2*t)
def between(a,b,u):return ease((u-a)/(b-a))
def collection(name):
    c=bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    return c
def select(o):
    for ob in bpy.context.selected_objects: ob.select_set(False)
    o.select_set(True)
    bpy.context.view_layer.objects.active=o
def make_rig(c,tail):
    data=bpy.data.armatures.new('Milk Mouse • Skeleton')
    rig=bpy.data.objects.new('RIG-MilkMouse',data);c.objects.link(rig)
    select(rig);data.display_type='OCTAHEDRAL';rig.show_in_front=True
    def bone(name,head,tip,parent=None,group='Body',deform=True):
        b=data.edit_bones.new(name);b.head=head;b.tail=tip;b.use_deform=deform
        if parent:
            b.parent=data.edit_bones[parent]
            b.use_connect=(b.parent.tail-b.head).length<.00001 and parent!='Root'
        groups[group].assign(b)
        return b
    groups={k:data.collections.new(k) for k in ('Body','Arms','Legs','Face','Ears','Tail')}
    bpy.ops.object.mode_set(mode='EDIT')
    bone('Root',(0,0,0),(0,0,.07),deform=False)
    bone('Hips',(0,.012,.126),(0,.008,.28),'Root')
    bone('Spine',(0,.008,.28),(0,.003,.40),'Hips')
    bone('Chest',(0,.003,.40),(0,-.002,.52),'Spine')
    bone('Head',(0,-.002,.52),(0,-.016,.836),'Chest')
    bone('Jaw',(0,-.139,.635),(0,-.215,.592),'Head','Face')
    for s,side in SIDES:
        shoulder=(s*.192,-.003,.490); elbow=(s*.260,-.027,.374)
        wrist=(s*.294,-.052,.318)
        bone('Clavicle'+side,(s*.030,0,.481),shoulder,'Chest','Arms')
        bone('UpperArm'+side,shoulder,elbow,'Clavicle'+side,'Arms')
        bone('Forearm'+side,elbow,wrist,'UpperArm'+side,'Arms')
        bone('Hand'+side,wrist,(s*.311,-.073,.274),'Forearm'+side,'Arms')
        knee=(s*.132,-.036,.113);ankle=(s*.136,.009,.048)
        bone('Thigh'+side,(s*.125,.009,.188),knee,'Hips','Legs')
        bone('Shin'+side,knee,ankle,'Thigh'+side,'Legs')
        bone('Foot'+side,ankle,(s*.135,-.105,.022),'Shin'+side,'Legs')
        bone('EarBase'+side,(s*.146,.044,.747),(s*.231,.061,.847),'Head','Ears')
        bone('EarTip'+side,(s*.231,.061,.847),(s*.305,.073,.969),'EarBase'+side,'Ears')
        bone('Eye'+side,(s*.103,-.142,.717),(s*.121,-.213,.731),'Head','Face')
    for j in range(len(tail)-1):
        bone('Tail.%02d'%(j+1),tail[j],tail[j+1],'Hips' if j==0 else 'Tail.%02d'%j,'Tail')
    bpy.ops.object.mode_set(mode='OBJECT')
    for b in data.bones:
        b.color.palette=('THEME04' if b.name.endswith('.L') else 'THEME03' if b.name.endswith('.R')
                         else 'THEME09' if b.name.startswith('Tail') else 'THEME13')
    rig['Facing']='Blender -Y, Z-up. Footprint origin is centred between the feet.'
    rig['Walk travel (m/cycle)']=.172
    rig['Clips']='Idle (4 s) / Walk (1 s, in place) / Greet (2.67 s)'
    return rig

def material(name,file,rough,color):
    mat=bpy.data.materials.new(name);mat.diffuse_color=(*color,1);mat.use_nodes=True
    nodes=mat.node_tree.nodes
    p=nodes.get('Principled BSDF')
    p.inputs['Roughness'].default_value=rough
    p.inputs['IOR'].default_value=1.43
    p.inputs['Specular IOR Level'].default_value=.26 if file=='Coat' else .30
    if file=='Coat':
        p.inputs['Subsurface Weight'].default_value=.055
        p.inputs['Subsurface Radius'].default_value=(.010,.006,.0028)
    tex=nodes.new('ShaderNodeTexImage');tex.image=bpy.data.images.load(str(WORK/(file+'.png')))
    tex.image.name='MilkMouse • '+file;tex.image.pack();tex.location=(-450,210)
    mat.node_tree.links.new(tex.outputs['Color'],p.inputs['Base Color'])
    nodes.active=tex
    return mat

def mesh_object(c,data,rig,mat):
    me=bpy.data.meshes.new(data['name'].replace('GEO-','')+' • topology')
    me.from_pydata(data['vertices'],[],data['faces']);me.update()
    bm=bmesh.new();bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(me);bm.free()
    o=bpy.data.objects.new(data['name'],me);c.objects.link(o);o.parent=rig
    o.data.materials.append(mat)
    uv=me.uv_layers.new(name='MilkMouse UV')
    for poly in me.polygons:
        poly.use_smooth=True
        loops=poly.loop_indices
        mapping=[data['uv'][me.loops[j].vertex_index] for j in loops]
        if mat.name.startswith('01'):
            body=[i for i,(u,v) in enumerate(mapping) if u<.695]
            other=[i for i,(u,v) in enumerate(mapping) if u>=.695]
            if body and other:
                # Keep the UV islands separated at the ear rim and lip margin.
                extra=[mapping[i] for i in other]
                if min(v for u,v in extra)>.56:
                    for i in body:
                        near=min(other,key=lambda k:min(abs(i-k),len(mapping)-abs(i-k)))
                        u0,v0=mapping[near]
                        mapping[i]=(.842+(u0-.842)*1.035,.783+(v0-.783)*1.035)
                else:
                    for i in body: mapping[i]=(.85,.145)
            elif len(body)==len(mapping) and max(u for u,v in mapping)-min(u for u,v in mapping)>.36:
                mapping=[(.68 if u<.12 else u,v) for u,v in mapping]
        for j,p in zip(loops,mapping):uv.data[j].uv=p
    names=sorted({b for entry in data['weights'] for b in entry})
    groups={n:o.vertex_groups.new(name=n) for n in names}
    for i,weights in enumerate(data['weights']):
        for k,w in weights.items():groups[k].add([i],w,'REPLACE')
    mod=o.modifiers.new('Milk Mouse • Skeleton','ARMATURE');mod.object=rig
    mod.use_deform_preserve_volume=False
    if data['blinks']:
        o.shape_key_add(name='Basis')
        rest=np.asarray(data['vertices'],dtype=np.float32).ravel()
        for key,coords in data['blinks'].items():
            block=o.shape_key_add(name=key,from_mix=False)
            block.data.foreach_set('co',rest)
            for index,co in coords.items():block.data[index].co=co
            block.slider_min=0;block.slider_max=1
        keys=o.data.shape_keys
        for _,side in SIDES:
            b=keys.key_blocks['LidArc'+side]
            driver=b.driver_add('value').driver
            variable=driver.variables.new();variable.name='blink';variable.type='SINGLE_PROP'
            variable.targets[0].id_type='KEY';variable.targets[0].id=keys
            variable.targets[0].data_path='key_blocks["Blink'+side+'"].value'
            driver.expression='4*blink*(1-blink)'
    return o

def pose_frame(rig,name,f,end,previous):
    p=Pose(rig,f,previous)
    u=f/end;a=TAU*u
    wave=between(.025,.31,u)*(1-between(.69,.98,u)) if name=='Greet' else 0
    follow=between(.075,.355,u)*(1-between(.72,.996,u)) if name=='Greet' else 0
    walk=float(name=='Walk');idle=float(name=='Idle')
    breath=sin(a-.30)*idle
    sway=sin(a)
    p.set('Root')
    p.set('Hips',rot(.65*breath+.8*walk,-2.0*walk*cos(a)-1.9*wave,2.3*walk*sin(a)),
          (-.008*walk*cos(a)+.006*wave,.0016*breath,-.0055*walk+.0035*walk*cos(2*a)-.0024*idle+.0018*breath-.003*wave))
    p.set('Spine',rot(.9*breath+1.9*walk,1.5*walk*cos(a)-1.3*wave,-2.0*walk*sin(a)))
    p.set('Chest',rot(-.85*breath+.85*walk,-1.1*walk*cos(a)-1.7*wave,-2.9*walk*sin(a)-3.1*wave))
    glance=.5*(1-cos(a))*.5*(1+sin(a+.35))*idle
    p.set('Head',rot(-1.1*breath-2.3*wave-1.0*walk*cos(2*a),1.65*idle*sin(a)+7.3*wave+1.6*walk*cos(a-.25),
                     5.8*glance+6.5*wave+1.4*walk*sin(a-.26)))
    p.set('Jaw',rot(1.3*(.5+.5*breath)*idle+4.6*wave+.7*walk*(1-cos(2*a))))
    for s,side in SIDES:
        raise_hand=wave if s<0 else 0
        late=follow if s<0 else 0
        wrist_wave=sin(3.15*TAU*(u-.24))
        p.set('Clavicle'+side,rot(.55*breath,(-s)*5.5*raise_hand,s*(1.25*walk*sin(a)+.8*breath)))
        arm,fore=rest_arm(p,side)
        if raise_hand or late:
            arm=arm.slerp(direction(s,.81,-.41,.34),raise_hand)
            fore=fore.slerp(direction(s,.19+.18*wrist_wave,-.24,.97),late)
        else:
            swing=s*walk*cos(a)
            arm=rot(x=-13*swing+2.2*breath,y=-s*(1.3*walk+1.5*wave)) @ arm
            fore=rot(x=-17*swing-3.5*walk+3*breath-2.8*wave) @ fore
        p.arm(side,arm,fore,rot(-2.2*breath-3.5*walk,-s*(9*wrist_wave*late+4*late),s*(10+s*4*wrist_wave)*late))
        if late:
            name_hand='Hand'+side;b=rig.data.bones[name_hand]
            rest_axis=(b.tail_local-b.head_local).normalized()
            spread=rest_axis.cross(Vector((0,s,0))).normalized()
            delta=p.delta[name_hand].to_quaternion();axis=delta@rest_axis;current=delta@spread
            target=Vector((.91,.40,0));target=(target-axis*target.dot(axis)).normalized()
            if target.dot(current)<0:target.negate()
            from math import atan2
            angle=atan2(axis.dot(current.cross(target)),current.dot(target))
            p.set(name_hand,world_orientation=Quaternion(axis,angle*late)@p.world[name_hand].to_quaternion())
        phase=(u+(.5 if s<0 else 0))%1
        if walk:
            if phase<=.50: shift=-.043+.172*phase; lift=0
            else:
                t=(phase-.5)*2
                # Cubic Hermite maintains continuous forward velocity at heel strike and toe off.
                shift=.043*(1-2*ease(t))+.086*t*(1-t)*(1-2*t)
                lift=.035*sin(pi*t)**2
            tilt=(-5*sin(TAU*(phase-.5))*sin(pi*(phase-.5)*2) if phase>.50 else 0)
        else:shift=lift=tilt=0
        p.leg(side,(s*.0025*walk*max(0,sin(TAU*(phase-.5))),shift,lift),tilt)
        twitch=idle*(exp(-((u-.60-(.10 if s<0 else 0))/.043)**2)-.42*exp(-((u-.665-(.1 if s<0 else 0))/.055)**2))
        p.set('EarBase'+side,rot(2.4*walk*sin(2*a-.5)+1.1*breath+s*4*twitch,
                                     -s*(5.5*twitch+2*wave)+s*1.5*walk*cos(a-.4),
                                     s*(1.6*breath+3.2*wave+2.0*walk*sin(a-.6))))
        p.set('EarTip'+side,rot(1.15*walk*sin(2*a-.95)+s*2*twitch,-s*(2.2*twitch+1.4*wave),s*.8*breath))
        p.set('Eye'+side,rot(.7*breath-.7*wave,0,1.5*glance+1.3*wave))
    for j in range(6):
        phase=a-j*.31
        p.set('Tail.%02d'%(j+1),rot((.8+j*.12)*idle*sin(phase-.45)+1.55*walk*sin(2*a-j*.35)
                                    +1.4*wave*cos(j*.45),.45*sin(phase+.4)*idle,
                                    (2.3+j*.28)*idle*sin(phase+.23)+2.35*walk*sin(phase)+wave*(-3.2+1.45*cos(7*u-j*.39))))

def animate(rig,coat):
    keys=coat.data.shape_keys
    ad=rig.animation_data_create();kd=keys.animation_data_create()
    for name,end in CLIPS.items():
        a=bpy.data.actions.new(name);a.use_fake_user=True
        objs=a.slots.new('OBJECT','MilkMouse');face=a.slots.new('KEY','Eyelids')
        ad.action=a;ad.action_slot=objs;kd.action=a;kd.action_slot=face
        prev={}
        for f in range(end+1):pose_frame(rig,name,f,end,prev)
        for side,offset in [('.L',0),('.R',.35)]:
            peak={'Idle':61,'Walk':None,'Greet':17}[name]
            times=[(0,0),(end,0)]
            if peak is not None:times+= [(peak-3.5+offset,0),(peak-1.0+offset,.81),(peak+offset,1),(peak+.75+offset,1),(peak+2.4+offset,.36),(peak+4.8+offset,0)]
            b=keys.key_blocks['Blink'+side]
            for f,v in sorted(times):b.value=v;b.keyframe_insert('value',frame=f,group='Eyelids')
        for layer in a.layers:
            for strip in layer.strips:
                for bag in strip.channelbags:
                    for fc in bag.fcurves:
                        for k in fc.keyframe_points:
                            k.interpolation='BEZIER';k.handle_left_type='AUTO_CLAMPED';k.handle_right_type='AUTO_CLAMPED'
        a.use_frame_range=True;a.frame_start=0;a.frame_end=end;a.asset_mark()
    set_clip(rig,coat,'Idle',0)

def set_clip(rig,coat,name,frame):
    a=bpy.data.actions.get(name) if name else None
    for ad,id_type in [(rig.animation_data,'OBJECT'),(coat.data.shape_keys.animation_data,'KEY')]:
        ad.action=a
        if a: ad.action_slot=next(s for s in a.slots if s.target_id_type==id_type)
    if not a:
        for b in rig.pose.bones:b.matrix_basis.identity();b.location=(0,0,0);b.rotation_quaternion=(1,0,0,0);b.scale=(1,1,1)
        for b in list(coat.data.shape_keys.key_blocks)[1:]:b.value=0
    bpy.context.scene.frame_set(frame)
    bpy.context.view_layer.update()

def track(o,point):o.rotation_euler=(Vector(point)-o.location).to_track_quat('-Z','Y').to_euler()
def camera(c,name,pos,target,scale):
    d=bpy.data.cameras.new(name);o=bpy.data.objects.new(name,d);c.objects.link(o)
    o.location=pos;track(o,target);d.type='ORTHO';d.ortho_scale=scale;d.lens=55;return o
def setup_studio(c,refs):
    scene=bpy.context.scene
    world=bpy.data.worlds.new('Cream daylight');world.use_nodes=True
    bg=world.node_tree.nodes.get('Background');bg.inputs['Color'].default_value=(.70,.78,.85,1);bg.inputs['Strength'].default_value=.34
    scene.world=world
    def lamp(name,loc,power,size,color,shape='DISK',target=(0,0,.47)):
        l=bpy.data.lights.new(name,'AREA');l.energy=power;l.shape=shape;l.size=size;l.color=color
        o=bpy.data.objects.new(name,l);c.objects.link(o);o.location=loc;track(o,target);o.hide_set(True)
    lamp('Softbox • broad window',(-1.45,-2.15,2.75),100,2.0,(1,.96,.88))
    lamp('Softbox • sky fill',(1.6,-.90,1.35),32,2,(.83,.92,1))
    lamp('Softbox • honey rim',(.65,1.25,1.95),95,1.45,(1,.89,.69))
    lamp('Softbox • bounce',(-1.1,.38,.70),13,1.2,(.95,1,.92))
    me=bpy.data.meshes.new('Studio floor');me.from_pydata([(-100,-100,0),(100,-100,0),(100,100,0),(-100,100,0)],[],[(0,1,2,3)])
    floor=bpy.data.objects.new('Studio • cyclorama',me);c.objects.link(floor)
    m=bpy.data.materials.new('Studio • celadon porcelain');m.diffuse_color=(.58,.68,.63,1);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(.60,.68,.61,1);p.inputs['Roughness'].default_value=.88
    p.inputs['Emission Color'].default_value=(.66,.73,.65,1);p.inputs['Emission Strength'].default_value=.21
    floor.data.materials.append(m);floor.hide_set(True)
    target=(0,0,.50)
    hero=camera(c,'Camera • portrait',(1.38,-3.05,1.075),(.015,.045,.492),1.29)
    for nm,loc in [('front',(0,-4,.50)),('side',(4,0,.50)),('back',(0,4,.50)),('top',(0,0,4.5))]:
        t=(0,0,.5)
        o=camera(c,'Fit • '+nm,loc,t,1.28)
        if nm=='top':o.rotation_euler=(0,0,0)
        o.hide_set(True)
    hero.hide_set(True);scene.camera=hero
    for nm,loc,rotation in [('front',(0,.6,.5),(pi/2,0,0)),('side',(-.53,0,.5),(pi/2,0,pi/2)),('back',(0,-.6,.5),(pi/2,0,pi))]:
        o=bpy.data.objects.new('REF-'+nm,None);refs.objects.link(o);o.empty_display_type='IMAGE'
        image=bpy.data.images.load(str(QA/(nm+'_reference.png')));image.pack();o.data=image
        o.location=loc;o.rotation_euler=rotation;o.empty_display_size=1.28
        o.color=(1,1,1,.43);o.empty_image_depth='BACK';o.show_empty_image_perspective=False;o.hide_render=True
    refs.hide_viewport=True;refs.hide_render=True
    scene.render.engine='CYCLES';scene.cycles.samples=40;scene.cycles.use_denoising=True
    scene.cycles.max_bounces=5;scene.cycles.diffuse_bounces=3;scene.cycles.glossy_bounces=2
    scene.render.resolution_x=960;scene.render.resolution_y=960;scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG';scene.render.film_transparent=False
    scene.view_settings.view_transform='Khronos PBR Neutral'
    scene.view_settings.look='None'
    scene.view_settings.exposure=-.47
    scene.render.fps=24;scene.frame_start=0;scene.frame_end=96
    scene.unit_settings.system='METRIC'
    for s in bpy.data.screens:
        for area in s.areas:
            if area.type=='VIEW_3D':
                sp=area.spaces.active
                sp.region_3d.view_distance=2.11;sp.region_3d.view_location=(0,0,.48)
                sp.region_3d.view_rotation=hero.rotation_euler.to_quaternion()
                sp.region_3d.view_perspective='ORTHO';sp.overlay.show_overlays=False
                sp.shading.type='SOLID';sp.shading.color_type='TEXTURE';sp.shading.light='STUDIO'
                sp.shading.show_cavity=False;sp.shading.show_shadows=True;sp.clip_start=.01
    return hero

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    c=collection('01  •  MILK MOUSE');stage=collection('02  •  STUDIO');refs=collection('03  •  MODEL SHEETS')
    with (WORK/'model_data.pkl').open('rb') as fp:meshes,tail=pickle.load(fp)
    rig=make_rig(c,tail)
    mats=[material('01  •  Buttercream | satin coat','Coat',.61,(.92,.70,.26)),
          material('02  •  Olive | cornea','Eyes',.265,(.29,.36,.12))]
    coat,eyes=[mesh_object(c,data,rig,mat) for data,mat in zip(meshes,mats)]
    setup_studio(stage,refs)
    animate(rig,coat)
    select(rig)
    bpy.context.scene['Milk Mouse']='奶鼠 • character rig / actions / packed UV textures'
    bpy.ops.wm.save_as_mainfile(filepath=str(WORK/'authoring.blend'),compress=True)
    return rig,coat,eyes

if __name__=='__main__':
    build()
