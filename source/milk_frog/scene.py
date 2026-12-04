"""Native Blender materials, facial rig, animation, studio and checked game export."""
import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree

SRC=Path(__file__).resolve().parent
ROOT=SRC.parents[1]
QA=ROOT/'verification'/'milk_frog'
OUT=ROOT/'model'/'奶蛙'
OUT.mkdir(exist_ok=True,parents=True)
sys.path.insert(0,str(SRC.parent))
from rig_character import Pose, rot, rest_arm

TAU=math.tau
SIDES=[(1,'.L'),(-1,'.R')]
CLIPS={'Idle':96,'Walk':32,'Wave':72}
HAND_D=Vector((-.735,-.635,-.191)).normalized()
HAND_H=Vector((0,0,1)).cross(HAND_D).normalized()
HAND_U=HAND_D.cross(HAND_H).normalized()
Z=Vector((0,0,1))
def sstep(a,b,x):
    t=max(0,min(1,(x-a)/(b-a)))
    return t*t*(3-2*t)

def rgba(rgb):
    def sr(x):
        x=x/255
        return x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4
    return (*[sr(x) for x in rgb],1)

def mat(name,color,rough,spec=.28):
    m=bpy.data.materials.new(name);m.diffuse_color=rgba(color);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=rgba(color)
    p.inputs['Roughness'].default_value=rough;p.inputs['Specular IOR Level'].default_value=spec
    return m,p

def materials():
    gold,p=mat('Skin · buttercup and cream',(250,195,53),.64,.26)
    image=bpy.data.images.load(str(QA/'Skin-BaseColor.png'));image.name='MilkFrog · skin pigment';image.pack()
    tex=gold.node_tree.nodes.new('ShaderNodeTexImage');tex.image=image;tex.location=(-430,340)
    gold.node_tree.nodes.active=tex;gold.node_tree.links.new(tex.outputs['Color'],p.inputs['Base Color'])
    noise=bpy.data.images.load(str(QA/'Skin-Normal.png'));noise.name='MilkFrog · micro surface';noise.colorspace_settings.name='Non-Color';noise.pack()
    sampler=gold.node_tree.nodes.new('ShaderNodeTexImage');sampler.image=noise;sampler.location=(-660,30)
    normal=gold.node_tree.nodes.new('ShaderNodeNormalMap');normal.location=(-340,30);normal.inputs['Strength'].default_value=.62
    gold.node_tree.links.new(sampler.outputs['Color'],normal.inputs['Color']);gold.node_tree.links.new(normal.outputs['Normal'],p.inputs['Normal'])
    p.inputs['Subsurface Weight'].default_value=.035;p.inputs['Subsurface Scale'].default_value=.003
    pads,p=mat('Pads · chestnut',(149,112,69),.70,.21)
    tint=pads.node_tree.nodes.new('ShaderNodeVertexColor');tint.layer_name='PadPigment'
    pads.node_tree.links.new(tint.outputs['Color'],p.inputs['Base Color'])
    mouth,p=mat('Mouth · inner lip',(49,27,21),.8,.12)
    eyes,p=mat('Eyes · moss iris and ink pupil',(135,155,69),.40,.14)
    node=eyes.node_tree.nodes.new('ShaderNodeVertexColor');node.layer_name='IrisPigment'
    eyes.node_tree.links.new(node.outputs['Color'],p.inputs['Base Color'])
    return [gold,pads,mouth,eyes]

def new_coll(name):
    coll=bpy.data.collections.new(name);bpy.context.scene.collection.children.link(coll)
    return coll

def pad_pigment(mesh,shades):
    mesh.calc_loop_triangles()
    regions={}
    for t in mesh.loop_triangles:
        if t.material_index!=1:continue
        f=tuple(t.vertices);p=mesh.vertices[f[0]].co
        regions.setdefault((p.x>0,p.z>.2),[]).append(f)
    verts=[v.co.copy() for v in mesh.vertices]
    swatch=np.array(rgba((149,112,69))[:3]);colors=np.ones((len(verts),4),np.float32)
    # The pad pigment may interpolate across a material boundary during subdivision.
    # Keep neighbouring source colours chestnut as well; the golden shader ignores them.
    colors[:,:3]=swatch
    samples=[]
    for j in range(32):
        r=math.sqrt((j+.5)/32);a=j*2.39996323
        samples.append((r*math.cos(a),r*math.sin(a),math.sqrt(1-r*r)))
    for faces in regions.values():
        tree=BVHTree.FromPolygons(verts,faces,all_triangles=True)
        for i in {i for face in faces for i in face}:
            n=mesh.vertices[i].normal.normalized();t=n.cross(Z if abs(n.z)<.91 else Vector((0,1,0))).normalized()
            b=n.cross(t);start=verts[i]+n*.00030;occ=0
            for x,y,z in samples:
                hit,_,_,length=tree.ray_cast(start,t*x+b*y+n*z,.044)
                if hit is not None:occ+=(1-length/.044)**1.25
            a=max(.34,(1-.86*occ/len(samples))*shades[i])
            colors[i,:3]=swatch*np.array([a**.92,a**1.07,a**1.22])
    col=mesh.color_attributes.new(name='PadPigment',type='BYTE_COLOR',domain='POINT')
    mesh.color_attributes.active_color=col;col.data.foreach_set('color',colors.ravel())

def body_mesh(coll,mats):
    d=np.load(QA/'skin.npz');lens=d['lengths'];flat=d['faces'];uv=d['uv']
    faces=np.split(flat,np.cumsum(lens,dtype=int)[:-1])
    mesh=bpy.data.meshes.new('Skin cage · shoulder / wrist / ankle loops')
    mesh.from_pydata(d['v'].tolist(),[],[f.tolist() for f in faces]);mesh.update()
    ob=bpy.data.objects.new('MilkFrog · skin',mesh);coll.objects.link(ob)
    for m in mats[:3]:mesh.materials.append(m)
    mesh.polygons.foreach_set('material_index',np.asarray(d['materials'],dtype=np.int32))
    uvl=mesh.uv_layers.new(name='PigmentUV')
    for p in mesh.polygons:
        coords=uv[list(p.vertices)].copy()
        if coords[:,0].max()-coords[:,0].min()>.60:coords[coords[:,0]<.3,0]+=1
        for loop,co in zip(p.loop_indices,coords):uvl.data[loop].uv=co
    bm=bmesh.new();bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
    if bm.calc_volume(signed=True)<0:bmesh.ops.reverse_faces(bm,faces=bm.faces[:])
    bad=sum(not e.is_manifold for e in bm.edges);bm.to_mesh(mesh);bm.free()
    if bad:raise RuntimeError(f'Continuous skin has {bad} boundary/non-manifold edges')
    mesh.polygons.foreach_set('use_smooth',np.ones(len(mesh.polygons),bool))
    mesh.update();pad_pigment(mesh,d['pad_shade'])
    names=json.loads((QA/'skeleton.json').read_text())
    gs=[ob.vertex_groups.new(name=n) for n in names]
    for i,(indices,weights) in enumerate(zip(d['joints'],d['weights'])):
        for gi,w in zip(indices,weights):
            if w:gs[gi].add([i],float(w),'REPLACE')
    sub=ob.modifiers.new('Sculpt finish · editable quad cage','SUBSURF');sub.levels=1;sub.render_levels=1
    sub.uv_smooth='PRESERVE_BOUNDARIES'
    return ob

def ocular(s):
    c=Vector((s*.089,-.125,.899))
    n=Vector((s*.475,-.861,.177)).normalized()
    h=Z.cross(n).normalized()
    u=n.cross(h).normalized()
    return c,n,h,u,.052

def make_rig(coll):
    bones=json.loads((QA/'skeleton.json').read_text())
    for s,suf in SIDES:
        c,n,h,u,r=ocular(s)
        for name,vec in [('Eye',n),('UpperLid',(u*.88+n*.48)),('LowerLid',(-u*.88+n*.48))]:
            bones[name+suf]={'head':tuple(c),'tail':tuple(c+vec*r),'parent':'Head'}
    arm=bpy.data.armatures.new('MilkFrog skeleton');rig=bpy.data.objects.new('MilkFrog_Rig',arm);coll.objects.link(rig)
    rig.select_set(True);bpy.context.view_layer.objects.active=rig
    bpy.ops.object.mode_set(mode='EDIT')
    for n,value in bones.items():
        b=arm.edit_bones.new(n);b.head=value['head'];b.tail=value['tail']
        if value['parent']:
            parent=arm.edit_bones[value['parent']];b.parent=parent
            b.use_connect=(b.head-parent.tail).length<.00001
        b.use_deform=n!='Root'
    bpy.ops.object.mode_set(mode='OBJECT')
    groups={n:arm.collections.new(n) for n in ['Body','Arms','Hands','Legs','Face','Volume support']}
    for b in arm.bones:
        n=b.name.split('.')[0]
        group='Face' if n in ('Eye','UpperLid','LowerLid') else 'Hands' if n in ('Thumb','Index','Middle','Little') else 'Arms' if n in ('Clavicle','UpperArm','Forearm','Hand') else 'Legs' if n in ('Thigh','Shin','Foot','Toe') else 'Body'
        if 'Flex' in n:group='Volume support'
        groups[group].assign(b);b.color.palette='THEME04' if b.name.endswith('.L') else 'THEME03' if b.name.endswith('.R') else 'THEME09'
    for s,suf in SIDES:
        for driver,helper in [('UpperArm','ShoulderFlex'),('Forearm','ElbowFlex')]:
            follow=rig.pose.bones[helper+suf].constraints.new('COPY_ROTATION')
            follow.name='Half joint turn';follow.target=rig;follow.subtarget=driver+suf
            follow.target_space='LOCAL';follow.owner_space='LOCAL';follow.influence=.5
    groups['Volume support'].is_visible=False
    arm.display_type='OCTAHEDRAL';rig.show_in_front=True
    rig['forward_axis']='-Y in Blender';rig['character_height_m']=1.
    rig['action_notes']='Idle / Walk loop. Wave returns to rest. Walk is in-place.'
    return rig

def attach(ob,rig):
    ob.parent=rig;mod=ob.modifiers.new('Skin · game linear blend','ARMATURE');mod.object=rig

def smooth_mesh(coll,name,vs,faces,material,weights,colors=None):
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(vs,[],faces);mesh.update()
    ob=bpy.data.objects.new(name,mesh);coll.objects.link(ob);mesh.materials.append(material)
    groups={}
    for i,n in enumerate(weights):
        if n not in groups:groups[n]=ob.vertex_groups.new(name=n)
        groups[n].add([i],1,'REPLACE')
    if colors is not None:
        col=mesh.color_attributes.new(name='IrisPigment',type='BYTE_COLOR',domain='POINT')
        mesh.color_attributes.active_color=col;col.data.foreach_set('color',np.asarray(colors,dtype=np.float32).ravel())
    else:
        uv=mesh.uv_layers.new(name='PigmentUV')
        for lp in uv.data:lp.uv=(.09,.92)
    bm=bmesh.new();bm.from_mesh(mesh);bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
    # Each open lid is an outward-facing spherical patch. Its original parameterization
    # is checked geometrically after the polygons are built, independently for each lid.
    if colors is not None and bm.calc_volume(signed=True)<0:bmesh.ops.reverse_faces(bm,faces=bm.faces[:])
    bm.to_mesh(mesh);bm.free()
    mesh.polygons.foreach_set('use_smooth',np.ones(len(mesh.polygons),bool));mesh.update()
    return ob

def face_geo(coll,rig,mats):
    # The pigmented globe and the two sliding caps share one pivot. Eye gaze can move
    # independently while the eyelids follow a spherical arc around the cornea.
    vs=[];fs=[];cs=[];ws=[];lv=[];lf=[];lw=[]
    stops=np.array([0,22.0,24.5,25.5,26.4,27.8,30,37,49,59,64,72,100,180])
    sw=np.array([(12,18,14),(13,19,15),(17,24,19),(34,45,31),(179,192,133),
                 (135,155,83),(136,157,73),(132,154,66),(143,162,76),(117,139,65),
                 (90,111,56),(79,96,48),(78,95,48),(78,95,48)])
    for s,suf in SIDES:
        c,n,h,u,r=ocular(s);seg=48
        def iris_vertex(aa,phi):
            a=math.radians(aa);ray=n*math.cos(a)+(h*math.cos(phi)+u*math.sin(phi))*math.sin(a)
            col=np.array([np.interp(aa,stops,sw[:,j]) for j in range(3)])
            fibers=(3*math.sin(31*phi+2*a)+1.9*math.sin(47*phi-2.3*a)+1.2*math.sin(19*phi-.8))*sstep(24,31,aa)*(1-sstep(60,68,aa))
            col+=fibers*np.array([1,.95,.56])
            vs.append(tuple(c+ray*r));cs.append(rgba(col));ws.append('Eye'+suf)
            return len(vs)-1
        pole=iris_vertex(0,0);prev=None
        for angle in sorted(set([6,13,29.5,33,42,54,67,78,88,102,120,138,155,169,*stops[1:-1]])):
            ring=[iris_vertex(angle,TAU*k/seg) for k in range(seg)]
            for k in range(seg):
                kk=(k+1)%seg
                fs.append((pole,ring[k],ring[kk]) if prev is None else (prev[k],ring[k],ring[kk],prev[kk]))
            prev=ring
        end=iris_vertex(180,0)
        for k in range(seg):fs.append((prev[k],end,prev[(k+1)%seg]))
        for name,top,start,stop in [('UpperLid',True,66,160),('LowerLid',False,-73,-160)]:
            last=None
            for j,meridian in enumerate(np.linspace(start,stop,11)):
                row=[]
                for a in np.linspace(-1.50,1.50,33):
                    # At the corners the lid margin returns slightly toward the socket.
                    angle=math.radians(meridian-(8 if top else -5)*math.sin(a)**2)
                    ray=h*math.sin(a)+(n*math.cos(angle)+u*math.sin(angle))*math.cos(a)
                    lv.append(tuple(c+ray*(r+.00095)));lw.append(name+suf);row.append(len(lv)-1)
                if last:
                    for k in range(len(row)-1):
                        face=(last[k],last[k+1],row[k+1],row[k])
                        lf.append(face if top else face[::-1])
                last=row
    eye=smooth_mesh(coll,'MilkFrog · eyes',vs,fs,mats[3],ws,cs)
    lid=smooth_mesh(coll,'MilkFrog · eyelids',lv,lf,mats[0],lw)
    bm=bmesh.new();bm.from_mesh(lid.data)
    for f in bm.faces:
        c=ocular(1 if f.calc_center_median().x>0 else -1)[0]
        if f.normal.dot(f.calc_center_median()-c)<0:f.normal_flip()
    bm.to_mesh(lid.data);bm.free();lid.data.update()
    for ob in (eye,lid):attach(ob,rig)

def quaternion_axes(d,h):
    d=d.normalized();h=(h-d*d.dot(h)).normalized();u=d.cross(h)
    return Matrix((d,h,u)).transposed().to_quaternion()

def blink(u,center):
    return sstep(center-.035,center-.005,u)*(1-sstep(center+.001,center+.050,u))

def greeting_leg(p,s,suf,t,lift):
    side_step=(sstep(.065,.25,t)*(1-sstep(.735,.944,t))) if s==1 else 0
    elevation=0.
    if s==1:
        for start,end in [(.065,.25),(.735,.944)]:
            if start<t<end:elevation=.024*math.sin(math.pi*(t-start)/(end-start))**2
    thigh,shin,foot=(p.rig.data.bones[n+suf] for n in ['Thigh','Shin','Foot'])
    hip=p.delta['Hips']@thigh.head_local
    ankle=foot.head_local+Vector((.057*side_step,.004*side_step,elevation))
    ray=(ankle-hip).normalized();dist=(ankle-hip).length
    a,b=thigh.length,shin.length
    along=(a*a-b*b+dist*dist)/(2*dist)
    pole=(shin.head_local-thigh.head_local)
    rest=(foot.head_local-thigh.head_local).normalized();pole-=rest*pole.dot(rest)
    pole+=Vector((s*.64*lift*pole.length,0,0))
    bend=(pole-ray*pole.dot(ray)).normalized();knee=hip+ray*along+bend*math.sqrt(max(0,a*a-along**2))
    p.aim('Thigh'+suf,knee-hip);p.aim('Shin'+suf,ankle-knee)
    p.set('Foot'+suf,world_orientation=foot.matrix_local.to_quaternion())

def pose_frame(p,clip,t):
    phase=TAU*t;si=math.sin(phase);co=math.cos(phase)
    walk=clip=='Walk';wave=clip=='Wave';idle=clip=='Idle'
    lift=sstep(.07,.33,t)*(1-sstep(.72,.97,t)) if wave else 0
    anticipate=math.sin(math.pi*min(1,t/.17))**2 if wave and t<.17 else 0
    sway=math.sin(phase*3.1-1.6)*lift
    breath=(1-co)*.5 if idle else 0
    p.set('Root')
    p.set('Hips',rot(1.8*lift+2.6*walk,-2.1*lift+2.1*si*walk,3.4*si*walk),
          (-.024*lift+.0075*math.sin(phase+.3)*walk,.008*lift,
           -.030*lift-.008*anticipate-.0028*breath-(.011+.007*math.cos(2*phase))*walk))
    p.set('Spine',rot(-.6*breath+1.8*lift,-2.2*lift-.9*si*walk,2.6*lift-2.3*si*walk))
    p.set('Chest',rot(-.85*breath-1.7*lift,.85*breath+1.6*lift,2.7*lift-3.0*si*walk))
    p.set('Head',rot(.6*breath-2.7*lift-1.1*math.cos(2*phase)*walk,2.8*lift-.45*si*walk,
                      -7*lift+1.7*si*idle+1.4*si*walk))
    for s,suf in SIDES:
        active=wave and s==1
        p.set('Clavicle'+suf,rot(0,-s*(7*lift if active else .8*breath),-s*(7*lift if active else 0)))
        a,b=rest_arm(p,suf)
        if active:
            upper=a.slerp(Vector((.94,-.20,.20+.05*sway)).normalized(),lift)
            lower=b.slerp(Vector((.60+.14*sway,-.35,.79-.045*sway)).normalized(),lift)
            p.arm(suf,upper,lower,rot())
            desired=Vector((.53+.23*sway,-.10,.88)).normalized()
            restbasis=quaternion_axes(HAND_D,HAND_H)
            target=quaternion_axes(desired,Vector((.035,1,.09)))@restbasis.inverted()
            forebone=p.rig.data.bones['Forearm'+suf];foreq=p.delta['Forearm'+suf].to_quaternion()
            foreaxis=foreq@(forebone.tail_local-forebone.head_local).normalized()
            diff=target@foreq.inverted()
            twist=2*math.atan2(Vector((diff.x,diff.y,diff.z)).dot(foreaxis),diff.w)
            twist=(twist+math.pi)%TAU-math.pi
            foreq=Quaternion(foreaxis,.50*twist*lift)@foreq
            p.set('Forearm'+suf,world_orientation=foreq@forebone.matrix_local.to_quaternion())
            hb=p.rig.data.bones['Hand'+suf]
            delta=p.delta['Forearm'+suf].to_quaternion().slerp(target,lift)
            p.set('Hand'+suf,world_orientation=delta@hb.matrix_local.to_quaternion())
        elif walk:
            sw=s*math.cos(phase)
            # During locomotion the fingers point toward the ground. The backward swing
            # travels around the widest part of the abdomen instead of cutting through it.
            upper=Vector((s*(.668+.055*sw),-.065+.39*sw,-.775)).normalized()
            lower=Vector((s*(.33+.075*sw),-.605+.247*sw,-.730-.105*sw)).normalized()
            p.arm(suf,upper,lower,rot())
            rest_d=Vector((s*HAND_D.x,HAND_D.y,HAND_D.z))
            rest_h=Vector((s*HAND_H.x,HAND_H.y,HAND_H.z))
            target=quaternion_axes(Vector((s*(-.015),-.35+.13*sw,-.92)),Vector((s*.95,-.23,.11)))@quaternion_axes(rest_d,rest_h).inverted()
            forebone=p.rig.data.bones['Forearm'+suf];q=p.delta['Forearm'+suf].to_quaternion()
            axis=q@(forebone.tail_local-forebone.head_local).normalized();delta=target@q.inverted()
            roll=(2*math.atan2(Vector((delta.x,delta.y,delta.z)).dot(axis),delta.w)+math.pi)%TAU-math.pi
            p.set('Forearm'+suf,world_orientation=Quaternion(axis,.42*roll)@q@forebone.matrix_local.to_quaternion())
            hb=p.rig.data.bones['Hand'+suf]
            p.set('Hand'+suf,world_orientation=target@hb.matrix_local.to_quaternion())
        else:
            p.set('UpperArm'+suf,rot(-.65*breath,0,0));p.set('Forearm'+suf,rot(1.2*breath,0,0))
            p.set('Hand'+suf)
        if walk:
            ph=(t+(0 if s==1 else .5))%1
            # Constant rearward travel on the planted half of an in-place stride.
            if ph<.5:travel=-.058+.232*ph;rise=0
            else:
                u=(ph-.5)*2;travel=.058-.116*sstep(0,1,u);rise=.045*math.sin(math.pi*u)**2
            p.leg(suf,(s*.003*rise/.045,travel,rise),-7*rise/.045)
        elif wave:greeting_leg(p,s,suf,t,lift)
        else:p.leg(suf,(0,0,0),0)
        p.set('Toe'+suf)
        for k,name in enumerate(['Thumb','Index','Middle','Little']):
            spread=[11,4,-4,-11][k]*lift if active else 0
            flex=(-3+1.5*k)*breath if idle else (3.8+1.3*k)*math.cos(phase+.4)*s if walk else 0
            # Curl across the palm and splay within its plane, both in bind coordinates.
            mir=Vector((HAND_H.x*s,HAND_H.y,HAND_H.z));across=Vector((HAND_U.x*s,HAND_U.y,HAND_U.z))
            p.set(name+suf,Quaternion(mir,math.radians(-s*spread))@Quaternion(across,math.radians(s*flex)))
        close=(blink(t,.60) if idle else blink(t,.19) if wave else 0)
        c,n,h,u,r=ocular(s)
        p.set('Eye'+suf,rot(.45*breath,0,1.4*si*idle-3.5*lift))
        p.set('UpperLid'+suf,Quaternion(h,math.radians(77)*close))
        p.set('LowerLid'+suf,Quaternion(h,math.radians(-64)*close))

def animations(rig):
    rig.animation_data_create()
    for name,end in CLIPS.items():
        action=bpy.data.actions.new(name);rig.animation_data.action=action
        action.use_fake_user=True;action.use_frame_range=True;action.frame_start=0;action.frame_end=end
        prev={}
        for i in range(end+1):pose_frame(Pose(rig,i,prev),name,i/end)
        for layer in action.layers:
            for strip in layer.strips:
                for bag in strip.channelbags:
                    for fc in bag.fcurves:
                        for key in fc.keyframe_points:
                            key.interpolation='BEZIER';key.handle_left_type='AUTO_CLAMPED';key.handle_right_type='AUTO_CLAMPED'
        action.asset_mark()
    rig.animation_data.action=bpy.data.actions['Idle']

def studio():
    sc=bpy.context.scene;stage=new_coll('Studio · camera and lights')
    def obj(name,data):
        ob=bpy.data.objects.new(name,data);stage.objects.link(ob);return ob
    floor,p=mat('Studio · pale lichen',(187,198,186),.92,.14)
    p.inputs['Emission Color'].default_value=(.61,.69,.63,1)
    p.inputs['Emission Strength'].default_value=.48
    me=bpy.data.meshes.new('Studio ground');me.from_pydata([(-200,-200,0),(200,-200,0),(200,200,0),(-200,200,0)],[],[(0,1,2,3)])
    ob=obj('Studio · ground',me);me.materials.append(floor);ob.location.z=.0015
    cam=obj('Studio · portrait',bpy.data.cameras.new('Portrait'));cam.data.type='ORTHO';sc.camera=cam
    def light(name,pos,power,size,color,target=(0,0,.51)):
        l=bpy.data.lights.new(name,'AREA');l.energy=power;l.shape='DISK';l.size=size;l.color=color
        ob=obj(name,l);ob.location=pos;ob.rotation_euler=(Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler()
    light('Key · large silk',(-1.65,-1.9,2.85),107,1.65,(1,.94,.84))
    light('Fill · sky',(2.0,-1.5,1.6),41,2.2,(.82,.92,1))
    light('Edge · sun',(1.05,1.45,2.65),132,1.6,(1,.91,.68))
    light('Eyes · softbox',(-.33,-2.15,1.46),5,.34,(1,1,.97))
    world=bpy.data.worlds.new('Soft outdoor ambient');world.use_nodes=True;sc.world=world
    world.node_tree.nodes['Background'].inputs[0].default_value=(.80,.88,.92,1)
    world.node_tree.nodes['Background'].inputs[1].default_value=.34
    sc.render.engine='CYCLES';sc.cycles.samples=32;sc.cycles.use_denoising=True
    pref=bpy.context.preferences.addons['cycles'].preferences
    try:
        pref.compute_device_type='OPTIX';pref.refresh_devices()
        devices=[d for d in pref.devices if d.type=='OPTIX']
        for d in pref.devices:d.use=d in devices
        if devices:sc.cycles.device='GPU'
    except (TypeError,RuntimeError):pass
    sc.view_settings.view_transform='Khronos PBR Neutral';sc.view_settings.look='None'
    sc.view_settings.exposure=-.16
    sc.render.resolution_percentage=100;sc.render.image_settings.file_format='PNG'
    sc.render.image_settings.color_mode='RGBA';sc.render.threads_mode='FIXED';sc.render.threads=10
    sc.render.fps=24;sc.frame_start=0;sc.frame_end=96;sc.unit_settings.system='METRIC'
    return stage

def camera(direction,look,scale,w,h):
    sc=bpy.context.scene;c=sc.camera
    direction=Vector(direction).normalized();look=Vector(look)
    c.location=look+3*direction
    c.rotation_euler=(-direction).to_track_quat('-Z','Y').to_euler()
    c.data.ortho_scale=scale;sc.render.resolution_x=w;sc.render.resolution_y=h

def guides():
    coll=new_coll('References · packed / hidden')
    for name,filename,size,off in [('REF · construction views','turnaround.png',1448/409,(-318.5/1448,-(1086-513)/1086)),
                                ('REF · gesture','gesture.png',1.05,(-.52,-.05))]:
        ref=bpy.data.objects.new(name,None);ref.empty_display_type='IMAGE'
        img=bpy.data.images.load(str(SRC/filename));img.pack();ref.data=img
        ref.empty_display_size=size;ref.empty_image_offset=off;ref.rotation_euler.x=math.pi/2;ref.location.y=.45
        coll.objects.link(ref);ref.hide_render=True
    coll.hide_viewport=True;coll.hide_render=True

def set_clip(name,frame):
    rig=bpy.data.objects['MilkFrog_Rig'];rig.animation_data.action=bpy.data.actions[name]
    bpy.context.scene.frame_set(frame)

def render(path,samples=20):
    sc=bpy.context.scene;sc.cycles.samples=samples;sc.render.filepath=str(path)
    bpy.ops.render.render(write_still=True)

def save_master(rig):
    sc=bpy.context.scene;set_clip('Idle',0);sc.frame_end=96
    camera((.37,-1,.11),(0,0,.47),1.23,850,850)
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            v=area.spaces.active;v.region_3d.view_perspective='ORTHO'
            v.region_3d.view_rotation=sc.camera.rotation_euler.to_quaternion()
            v.region_3d.view_distance=1.6;v.region_3d.view_location=(0,0,.50)
            v.shading.type='MATERIAL';v.shading.studiolight_rotate_z=.5;v.overlay.show_overlays=False
    bpy.context.view_layer.objects.active=rig;rig.select_set(True)
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'奶蛙.blend'),compress=True)

def test_views():
    sc=bpy.context.scene
    manifest=json.loads((QA/'reference_manifest.json').read_text('utf-8'))
    set_clip('Idle',0);sc.render.film_transparent=True;bpy.data.objects['Studio · ground'].hide_render=True
    for name,axis,axis_origin in [('front',(0,-1,0),318.5),('left',(1,0,0),720),('right',(-1,0,0),1100),('back',(0,1,0),318)]:
        v=manifest['views'][name];x0,y0,x1,y1=v['crop'];bx,by,bw,height=v['bbox']
        cx=((x0+x1)/2-axis_origin)/height;cz=(by+height-(y0+y1)/2)/height
        pos=(cx,0,cz) if name=='front' else (-cx,0,cz) if name=='back' else (0,cx if name=='left' else -cx,cz)
        camera(axis,pos,max(x1-x0,y1-y0)/height,x1-x0,y1-y0)
        render(QA/(name+'_preview.png'),12)
    camera((0,-.00001,1),(0,-.01,.45),.85,390,390);render(QA/'top_preview.png',10)

def preview():
    sc=bpy.context.scene;sc.render.film_transparent=False;bpy.data.objects['Studio · ground'].hide_render=False
    set_clip('Idle',0);camera((-.48,-1,.115),(0,-.005,.477),1.20,850,850)
    render(QA/'portrait.png',40)
    set_clip('Wave',31);camera((-.36,-1,.105),(.051,-.015,.46),1.27,850,850)
    render(QA/'greeting.png',40)

def pigment_edges(mesh):
    # The yellow/chestnut border denotes a painted change in the continuous skin.
    # Keep this curve and its skinning intact while collapsing triangles around it.
    mids=np.empty(len(mesh.polygons),np.int32);counts=np.empty_like(mids)
    mesh.polygons.foreach_get('material_index',mids);mesh.polygons.foreach_get('loop_total',counts)
    loop_edges=np.empty(len(mesh.loops),np.int32);mesh.loops.foreach_get('edge_index',loop_edges)
    mask=np.zeros(len(mesh.edges),np.uint8)
    np.bitwise_or.at(mask,loop_edges,(1<<np.repeat(mids,counts)).astype(np.uint8))
    edges=np.empty(len(mesh.edges)*2,np.int32);mesh.edges.foreach_get('vertices',edges)
    return edges.reshape(-1,2)[(mask&3)==3]

def preserve_pigment(skin,edge_coords,edge_weights):
    starts=edge_coords[:,0];vec=edge_coords[:,1]-starts
    denom=np.maximum(np.einsum('ij,ij->i',vec,vec),1.e-15)
    for i in np.unique(pigment_edges(skin.data)):
        vert=skin.data.vertices[int(i)];q=np.asarray(vert.co)
        t=np.clip(np.einsum('ij,ij->i',q-starts,vec)/denom,0,1)
        candidates=starts+vec*t[:,None];k=np.argmin(np.sum((q-candidates)**2,axis=1))
        vert.co=candidates[k]
        weights={}
        for collection,factor in zip(edge_weights[k],[1-t[k],t[k]]):
            for group,w in collection.items():weights[group]=weights.get(group,0)+factor*w
        for j in [g.group for g in vert.groups]:skin.vertex_groups[j].remove([int(i)])
        for j,w in weights.items():
            if w>.00001:skin.vertex_groups[j].add([int(i)],float(w),'REPLACE')
    skin.data.update()

def export():
    fit=json.loads((QA/'front_mask_validation.json').read_text('utf-8'))
    if not fit['pass']:raise RuntimeError(f'Reference fit failed: {fit}')
    rig=bpy.data.objects['MilkFrog_Rig'];set_clip('Idle',0)
    # Retain the quad cage in the saved Blender source. In this unsaved export session,
    # bake its smooth surface and spend the runtime triangles at joints and curved outlines.
    skin=bpy.data.objects['MilkFrog · skin'];bpy.context.view_layer.objects.active=skin
    skin.select_set(True);rig.data.pose_position='REST'
    sub=next(m for m in skin.modifiers if m.type=='SUBSURF')
    bpy.ops.object.modifier_apply(modifier=sub.name)
    seam=pigment_edges(skin.data)
    curve=np.array([[skin.data.vertices[int(i)].co[:] for i in edge] for edge in seam])
    seam_w=[[{g.group:g.weight for g in skin.data.vertices[int(i)].groups} for i in edge] for edge in seam]
    skin.data.calc_loop_triangles()
    dec=skin.modifiers.new('Runtime surface','DECIMATE');dec.ratio=min(1,20700/len(skin.data.loop_triangles))
    bpy.ops.object.modifier_move_up(modifier=dec.name)
    bpy.ops.object.modifier_apply(modifier=dec.name)
    preserve_pigment(skin,curve,seam_w)
    for vert in skin.data.vertices:
        groups=sorted([(g.group,g.weight) for g in vert.groups if g.weight>0],key=lambda pair:-pair[1])
        chosen=[(i,w) for i,w in groups[:4] if w>.00001]
        if not chosen:raise ValueError(f'Unweighted game vertex {vert.index}')
        keep={i for i,w in chosen};total=sum(w for i,w in chosen)
        for i,w in groups:
            if i not in keep:skin.vertex_groups[i].remove([vert.index])
        for i,w in chosen:skin.vertex_groups[i].add([vert.index],w/total,'REPLACE')
    rig.data.pose_position='POSE';bpy.context.scene.frame_set(0)
    bpy.ops.object.select_all(action='DESELECT')
    for ob in [rig,*rig.children]:ob.select_set(True)
    bpy.context.view_layer.objects.active=rig
    bpy.ops.export_scene.gltf(filepath=str(OUT/'MilkFrog.glb'),export_format='GLB',use_selection=True,
        export_yup=True,export_skins=True,export_influence_nb=4,export_animations=True,
        export_animation_mode='ACTIONS',export_frame_range=False,export_force_sampling=True,
        export_frame_step=1,export_anim_slide_to_zero=True,export_rest_position_armature=True,
        export_vertex_color='MATERIAL',export_lights=False,export_cameras=False)

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0
    coll=new_coll('Character · 奶蛙')
    mats=materials();skin=body_mesh(coll,mats);rig=make_rig(coll);attach(skin,rig)
    face_geo(coll,rig,mats);animations(rig);studio();guides();save_master(rig)

if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else ['build','views','preview']
    for task in args:
        {'build':build,'views':test_views,'preview':preview,'export':export}[task]()
