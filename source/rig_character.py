"""Bind the character, author three looping Blender actions and export their shared rig."""
import json
import math
from pathlib import Path
import sys

import bpy
import numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector, kdtree

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import build_scene as studio

ROOT = HERE.parent
OUT = ROOT / 'verification' / 'rig'
BUILD = OUT / 'build'
MODEL = ROOT / 'model'
FPS = 24
TAU = 2 * math.pi
CLIPS = {'Groove': 96, 'Hop': 48, 'Wave': 72}
SIDES = [(1, '.L'), (-1, '.R')]


def smooth(lo, hi, value):
    t = np.clip((value - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def rot(x=0, y=0, z=0):
    return Euler(tuple(math.radians(a) for a in (x, y, z)), 'XYZ').to_quaternion()


def create_skeleton(collection):
    armature = bpy.data.armatures.new('Character skeleton')
    rig = bpy.data.objects.new('RIG · 叉腰小黄', armature)
    collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    rig.show_in_front = True
    armature.display_type = 'OCTAHEDRAL'
    groups = {s:armature.collections.new(s) for s in ['Body','Arms','Legs','Volume support']}
    bpy.ops.object.mode_set(mode='EDIT')

    def bone(name, head, tail, parent=None, group='Body', connected=False):
        b = armature.edit_bones.new(name)
        b.head, b.tail = head, tail
        if parent:
            b.parent = armature.edit_bones[parent]
            b.use_connect = connected
        b.use_deform = name != 'Root'
        groups[group].assign(b)

    bone('Root',(0,0,0),(0,0,.24))
    bone('Hips',(0,0,.70),(0,0,1.02),'Root')
    bone('Spine',(0,0,1.02),(0,.012,1.53),'Hips',connected=True)
    bone('Chest',(0,.012,1.53),(0,.016,1.81),'Spine',connected=True)
    bone('Head',(0,.016,1.81),(0,0,2.77),'Chest',connected=True)
    for sign,s in SIDES:
        sh,el,wr,tip = [(sign*x/160,-d/160,(489-v)/160) for x,d,v in
                         [(110,-9,214),(179,-14,256),(165,4.3,296),(159,6,320)]]
        hip = (sign*.44,.03,.735)
        knee = (sign*.465,-.111,.411)
        ankle = (sign*.465,.024,.145)
        bone('Clavicle'+s,(sign*.10,.016,1.69),sh,'Chest','Arms')
        bone('UpperArm'+s,sh,el,'Clavicle'+s,'Arms',True)
        bone('Forearm'+s,el,wr,'UpperArm'+s,'Arms',True)
        bone('Hand'+s,wr,tip,'Forearm'+s,'Arms',True)
        # Same pivot and bind axes as their driven joint. The exported transforms
        # preserve the thickness of the rounded shoulder and elbow under rotation.
        bone('ShoulderSupport'+s,sh,el,'Clavicle'+s,'Volume support',True)
        bone('ElbowSupport'+s,el,wr,'UpperArm'+s,'Volume support',True)
        bone('Thigh'+s,hip,knee,'Hips','Legs')
        bone('Shin'+s,knee,ankle,'Thigh'+s,'Legs',True)
        bone('Foot'+s,ankle,(sign*.465,-.24,.09),'Shin'+s,'Legs',True)
    bpy.ops.object.mode_set(mode='OBJECT')
    for b in armature.bones:
        b.color.palette = 'THEME04' if b.name.endswith('.L') else 'THEME03' if b.name.endswith('.R') else 'THEME09'
    for _,s in SIDES:
        for target, helper in [('UpperArm','ShoulderSupport'),('Forearm','ElbowSupport')]:
            follow=rig.pose.bones[helper+s].constraints.new('COPY_ROTATION')
            follow.name='Follow half of joint rotation'
            follow.target=rig;follow.subtarget=target+s
            follow.target_space='LOCAL';follow.owner_space='LOCAL';follow.influence=.5
    groups['Volume support'].is_visible=False
    # Include exact bind-space endpoints for the optional web skeleton overlay.
    rig['boneSegments']=json.dumps({b.name:[[p.x,p.z,-p.y] for p in (b.head_local,b.tail_local)]
                                    for b in armature.bones if 'Support' not in b.name},separators=(',',':'))
    return rig


def surface_diffusion(mesh, xyz):
    # A screened Laplace solve uses a physical smoothing radius even on the
    # irregular decimated triangles. Distant points on nearby sheets cannot mix.
    mesh.calc_loop_triangles()
    tri=np.array([f.vertices[:] for f in mesh.loop_triangles])
    points=xyz[tri].astype(float)
    double_area=np.linalg.norm(np.cross(points[:,1]-points[:,0],points[:,2]-points[:,0]),axis=1)
    area=np.bincount(tri.ravel(),weights=np.repeat(double_area/6,3),minlength=len(xyz))
    edges=[];weights=[]
    for i in range(3):
        j,k=(i+1)%3,(i+2)%3
        edges.append(np.sort(tri[:,[j,k]],axis=1))
        weights.append(.5*np.einsum('ij,ij->i',points[:,j]-points[:,i],points[:,k]-points[:,i])/double_area)
    unique, inverse=np.unique(np.concatenate(edges),axis=0,return_inverse=True)
    conductance=np.clip(np.bincount(inverse,weights=np.concatenate(weights)),0,12)
    a,b=unique.T;src=np.r_[a,b];dst=np.r_[b,a];conductance=np.tile(conductance,2)
    def diffuse(field,radius,fixed):
        stiffness=conductance*radius**2
        diag=area+np.bincount(src,weights=stiffness,minlength=len(xyz))
        def multiply(v):
            return diag*v-np.bincount(src,weights=stiffness*v[dst],minlength=len(xyz))
        result=field.copy()
        residual=area*field-multiply(result);residual[fixed]=0
        search=residual/diag;norm=residual@search
        for _ in range(180):
            applied=multiply(search);applied[fixed]=0
            alpha=norm/max(search@applied,1e-30)
            result+=alpha*search;residual-=alpha*applied
            preconditioned=residual/diag
            next_norm=residual@preconditioned
            if next_norm<1.e-15: break
            search=preconditioned+(next_norm/norm)*search;norm=next_norm
        return np.clip(result,0,1)
    return diffuse


def joint_weights(t):
    # Mix through a real halfway orientation at the crease. Keep the mean
    # rotation parameter t and avoid a hard change in weight slope at its center.
    middle=np.sqrt(1.04)-np.sqrt((2*t-1)**2+.04)
    return 1-t-.5*middle, middle, t-.5*middle


def attach_skin(objs, rig):
    data = np.load(BUILD/'released.npz')
    high = data['vertices']; tree = kdtree.KDTree(len(high))
    for i,co in enumerate(high): tree.insert(co,i)
    tree.balance()
    mesh = objs[0].data; n = len(mesh.vertices)
    xyz = np.empty(n*3,'float32'); mesh.vertices.foreach_get('co',xyz); xyz=xyz.reshape(-1,3)
    nearest = [tree.find(co)[1] for co in xyz]
    membership=data['arm'][nearest].astype(float)
    x,y,z=xyz.T; ax=np.abs(x)
    diffuse=surface_diffusion(mesh,xyz)
    fixed=((membership<.002)&((z<1.33)|(z>2.14)|(ax<.40)|(np.abs(y)>.71)))
    fixed|=(membership>.998)&(ax>1.03)&(z<1.40)
    arm=diffuse(membership,.145,fixed)
    angle=float(data['release_angle'])
    shoulder_bone=rig.data.bones['UpperArm.L']
    sh,el=np.array(shoulder_bone.head_local),np.array(shoulder_bone.tail_local)
    hand_bone=rig.data.bones['Hand.L']
    open_elbow=np.array(rot(y=-angle).to_matrix())
    wr=el+open_elbow@(np.array(hand_bone.head_local)-el)
    tip=el+open_elbow@(np.array(hand_bone.tail_local)-el)
    def unit_axis(v): return v/np.linalg.norm(v)
    up_axis=unit_axis(el-sh);fore_axis=unit_axis(wr-el);hand_axis=unit_axis(tip-wr)
    mirrored=xyz.copy();mirrored[:,0]=ax
    # The sleeve is continuous at the shoulder only. Past this section the
    # whole limb follows its own chain, including the surface facing the waist.
    distal=(mirrored-sh)@up_axis
    released=smooth(.82,.985,membership)*smooth(.18,.38,distal)
    arm+=(1-arm)*.77*released
    names=[b.name for b in rig.data.bones if b.use_deform]
    w=np.zeros((n,len(names)))
    def add(name,val): w[:,names.index(name)]+=val
    # The underside of each foot is rigid. Only the ankle, knee and hip blend.
    influence = (1-smooth(.27,.80,z)) * np.exp(-((ax-.46)/.45)**4-(y/.55)**4)
    leg = np.maximum(influence,1-smooth(.16,.30,z))
    arm = arm*(1-leg)
    core=1-leg-arm
    collar = core*.66*smooth(.32,.77,ax)*np.exp(-((z-1.68)/.255)**2-(y/.53)**2)
    core -= collar
    spine=smooth(.69,1.13,z); chest=smooth(1.18,1.58,z); head=smooth(1.59,1.835,z)
    add('Hips',core*(1-spine)); add('Spine',core*spine*(1-chest))
    add('Chest',core*spine*chest*(1-head)); add('Head',core*spine*chest*head)
    # Joint cross-sections are planes across the open limb. Nearest capsule
    # indices jump on the inside of a bend and used to put distant joint
    # weights on adjacent vertices, leaving a visible notch in raised poses.
    upper=smooth(-.20,.33,distal)
    fore=smooth(-.32,.32,(mirrored-el)@unit_axis(up_axis+fore_axis))
    hand=smooth(-.095,.145,(mirrored-wr)@unit_axis(fore_axis+hand_axis))
    base,shoulder_support,raised=joint_weights(upper)
    straight,elbow_support,bent=joint_weights(fore)
    thigh=smooth(.32,.53,z); shin=smooth(.185,.342,z)
    for sign,s in SIDES:
        side=(x*sign>=0) if sign==1 else (x*sign>0)
        add('Clavicle'+s,side*(collar+arm*base))
        add('ShoulderSupport'+s,side*arm*shoulder_support)
        add('UpperArm'+s,side*arm*raised*straight)
        add('ElbowSupport'+s,side*arm*raised*elbow_support)
        add('Forearm'+s,side*arm*raised*bent*(1-hand))
        add('Hand'+s,side*arm*raised*bent*hand)
        add('Thigh'+s,side*leg*shin*thigh); add('Shin'+s,side*leg*shin*(1-thigh))
        add('Foot'+s,side*leg*(1-shin))
    # Fair the entire transition, including the collar and shoulder support,
    # along the skin. Keep disconnected hand/waist sheets independent.
    band=smooth(.40,.65,ax)*smooth(1.21,1.36,z)*(1-smooth(1.98,2.16,z))*(1-smooth(.43,.69,np.abs(y)))
    band*=1-.68*smooth(.26,.48,distal)
    for j,name in enumerate(names):
        if name.startswith(('Foot','Thigh','Shin','Hips')): continue
        w[:,j]+=band*(diffuse(w[:,j],.095,band<.0001)-w[:,j])
    # Preserve the continuous transition of all contributing shoulder joints.
    # glTF stores more than four influences as a second standard attribute set.
    cutoff=np.partition(w,-9,axis=1)[:,-9,None]
    w=np.maximum(w-cutoff,0)
    w[w<.0001]=0;w/=w.sum(axis=1,keepdims=True)

    # Close the meshing pose without welding its two contacting surfaces.
    closed=xyz.copy()
    for sign,s in SIDES:
        pivot=np.array(rig.data.bones['Forearm'+s].head_local)
        fraction=arm*raised*fore*(x*sign>0)
        turn=np.radians(sign*angle)*fraction
        dx,_,dz=(xyz-pivot).T
        closed[:,0]+=(np.cos(turn)-1)*dx+np.sin(turn)*dz
        closed[:,2]+=-np.sin(turn)*dx+(np.cos(turn)-1)*dz
    mesh.vertices.foreach_set('co',closed.astype('float32').ravel());mesh.update()
    for j,name in enumerate(names):
        group=objs[0].vertex_groups.new(name=name)
        for i in np.flatnonzero(w[:,j]): group.add([int(i)],float(w[i,j]),'REPLACE')
    for ob in objs:
        if ob!=objs[0]:
            group=ob.vertex_groups.new(name='Head');group.add(list(range(len(ob.data.vertices))),1,'REPLACE')
        ob.parent=rig
        modifier=ob.modifiers.new('Character skin','ARMATURE');modifier.object=rig
        modifier.use_deform_preserve_volume=False
    mesh.calc_loop_triangles()
    tri=np.array([f.vertices[:] for f in mesh.loop_triangles])
    edges=np.sort(np.concatenate([tri[:,[0,1]],tri[:,[1,2]],tri[:,[2,0]]]),axis=1)
    unique,counts=np.unique(edges,axis=0,return_counts=True)
    euler=len(closed)-len(unique)+len(tri)
    stats={'bones':len(rig.data.bones),'deforming_bones':len(names),'body_vertices':len(closed),
           'max_influences':int(np.max(np.count_nonzero(w,axis=1))),
           'max_weight_sum_error':float(np.abs(w.sum(axis=1)-1).max()),
           'nonmanifold_body_edges':int(np.count_nonzero(counts!=2)),'body_euler_characteristic':int(euler)}
    if euler!=2 or stats['nonmanifold_body_edges'] or stats['max_weight_sum_error']>1e-6:
        raise RuntimeError('Body topology or skin weights invalid: '+str(stats))
    return stats,closed,tri


class Pose:
    """Set editable local bone channels while solving foot placement in world space."""
    def __init__(self, rig, frame, previous):
        self.rig,self.frame,self.previous=rig,frame,previous
        self.delta={};self.world={}

    def set(self,name,turn=None,shift=(0,0,0),world_orientation=None):
        bone=self.rig.data.bones[name];rest=bone.matrix_local
        base=rest.to_quaternion();parent=self.delta[bone.parent.name] if bone.parent else Matrix.Identity(4)
        if world_orientation is None:
            q=base.inverted() @ (turn if turn is not None else Quaternion()) @ base
        else:
            q=base.inverted() @ parent.to_quaternion().inverted() @ world_orientation
        q.normalize()
        if name in self.previous and q.dot(self.previous[name])<0: q.negate()
        self.previous[name]=q.copy()
        loc=base.inverted() @ Vector(shift)
        pb=self.rig.pose.bones[name];pb.rotation_mode='QUATERNION';pb.rotation_quaternion=q;pb.location=loc
        if self.frame%2==0 or name in ('Root','Hips') or name.startswith(('Thigh','Shin','Foot')):
            pb.keyframe_insert('rotation_quaternion',frame=self.frame,group=name)
        if name in ('Root','Hips'): pb.keyframe_insert('location',frame=self.frame,group=name)
        self.world[name]=parent @ rest @ Matrix.LocRotScale(loc,q,Vector((1,1,1)))
        self.delta[name]=self.world[name] @ rest.inverted()

    def aim(self,name,direction):
        b=self.rig.data.bones[name];p=self.delta[b.parent.name].to_quaternion()
        axis=p @ (b.tail_local-b.head_local).normalized()
        absolute=axis.rotation_difference(direction.normalized()) @ p @ b.matrix_local.to_quaternion()
        self.set(name,world_orientation=absolute)

    def arm(self,side,upper_direction,fore_direction,wrist):
        upper=self.rig.data.bones['UpperArm'+side];fore=self.rig.data.bones['Forearm'+side]
        a=(upper.tail_local-upper.head_local).normalized()
        b=(fore.tail_local-fore.head_local).normalized()
        parent=self.delta['Clavicle'+side].to_quaternion()
        chest_to_collar=parent.inverted() @ self.delta['Chest'].to_quaternion()
        upper_direction=chest_to_collar @ upper_direction
        fore_direction=chest_to_collar @ fore_direction
        aim=a.rotation_difference(upper_direction)
        # Share part of the change of elbow plane with the humerus. A pure
        # hinge rotating in the front plane gives the gesture a kink from the side.
        bent=aim @ b
        previous=(bent-upper_direction*bent.dot(upper_direction)).normalized()
        desired=(fore_direction-upper_direction*fore_direction.dot(upper_direction)).normalized()
        roll=math.atan2(upper_direction.dot(previous.cross(desired)),previous.dot(desired))
        spread=Quaternion(upper_direction,.28*roll) @ aim
        self.set('UpperArm'+side,world_orientation=parent @ spread @ upper.matrix_local.to_quaternion())
        self.aim('Forearm'+side,parent @ fore_direction)
        self.set('Hand'+side,wrist)

    def leg(self,s,offset,foot_tilt):
        thigh=self.rig.data.bones['Thigh'+s];shin=self.rig.data.bones['Shin'+s];foot=self.rig.data.bones['Foot'+s]
        hip=self.delta['Hips'] @ thigh.head_local
        target=self.delta['Root'] @ (foot.head_local+Vector(offset))
        aim=(target-hip).normalized();distance=(target-hip).length
        a,b=thigh.length,shin.length
        if not abs(a-b)+.0001 < distance < a+b-.0001:
            raise ValueError(f'Unreachable ankle target, frame {self.frame} {s}: {distance:.3f} / {a+b:.3f}')
        along=(a*a-b*b+distance*distance)/(2*distance)
        rest_axis=(foot.head_local-thigh.head_local).normalized()
        pole=shin.head_local-thigh.head_local;pole-=rest_axis*pole.dot(rest_axis)
        pole=self.delta['Root'].to_quaternion() @ pole
        lateral=(pole-aim*pole.dot(aim)).normalized()
        knee=hip+aim*along+lateral*math.sqrt(max(0,a*a-along*along))
        self.aim('Thigh'+s,knee-hip); self.aim('Shin'+s,target-knee)
        self.set('Foot'+s,world_orientation=rot(x=foot_tilt) @ foot.matrix_local.to_quaternion())


def direction(side,x,y,z):
    return Vector((side*x,y,z)).normalized()


def rest_arm(p,side):
    bones=(p.rig.data.bones[name+side] for name in ('UpperArm','Forearm'))
    return tuple((b.tail_local-b.head_local).normalized() for b in bones)


def dance_pose(p,t):
    beat=TAU*t; s,c=math.sin(beat),math.cos(beat)
    phrase=.5-.5*math.cos(TAU*t/4)
    dip=.5+.5*math.cos(2*beat-.48)
    p.set('Root');p.set('Hips',rot(2,2.4*s,4.5*s),(-.13*s,.012*c,-.062-.043*dip))
    p.set('Spine',rot(1.8*c,-8.8*s,-5.3*s));p.set('Chest',rot(-2.2*c,-3.7*s,-9*s))
    p.set('Head',rot(-3.5*dip,5.2*math.sin(beat-.31),8*math.sin(beat-.23)))
    for sign,side in SIDES:
        lead=(1+sign*math.sin(beat+.19))/2
        follow=(1+sign*math.sin(beat-.32))/2
        p.set('Clavicle'+side,rot(0,-sign*(1+11*lead),-sign*(1+7*lead)))
        high=direction(sign,.95,-.36,.10+.18*phrase)
        upper=direction(sign,.82,.12,-.58).slerp(high,lead)
        raised=direction(sign,.56+.20*phrase,-.70,.46+.20*phrase)
        fore=direction(sign,-.22,-.45,-.87).slerp(raised,follow)
        p.arm(side,upper,fore,rot(-3+3*follow,sign*5*math.sin(beat-.66),sign*4*c))
        swing=max(0,sign*s)**1.65
        p.leg(side,(sign*(.07+.065*phrase)*swing,-(.065+.09*phrase)*swing,.209*swing),-9*swing)


def wave_pose(p,t):
    u=t/3;lift=float(smooth(.01,.23,u)*(1-smooth(.74,.985,u)))
    fore_lift=float(smooth(.045,.30,u)*(1-smooth(.775,.998,u)))
    swing=math.sin(TAU*(u-.23)*3.8); follow=math.sin(TAU*(u-.23)*3.8-.63)
    p.set('Root');p.set('Hips',rot(0,-1.4*lift,0),(-.062*lift,0,-.041*lift))
    p.set('Spine',rot(0,-4*lift,2*lift));p.set('Chest',rot(-2*lift,1.4*lift,3*lift))
    p.set('Head',rot(-4*lift,4.5*lift,-8*lift))
    for sign,side in SIDES:
        if sign==1:
            p.set('Clavicle'+side,rot(0,-13*lift,-8*lift))
            a,b=rest_arm(p,side)
            upper=a.slerp(direction(sign,.94,-.28,.22+.045*swing),lift)
            fore=b.slerp(direction(sign,.12+.34*swing,-.40,.90),fore_lift)
            p.arm(side,upper,fore,rot(-3*fore_lift,-12*follow*fore_lift,5*fore_lift))
        else:
            p.set('Clavicle'+side);p.set('UpperArm'+side,rot(0,2*lift));p.set('Forearm'+side);p.set('Hand'+side)
        p.leg(side,(0,0,0),0)


def hop_pose(p,t):
    u=t/2
    def bump(a,b,c): return float(smooth(a,b,u)*(1-smooth(b,c,u)))
    launch,landing=12/48,28/48
    prep=bump(0,.15,launch);land=bump(landing,.67,.89)
    flight=np.clip((u-launch)/(landing-launch),0,1);air=float(4*flight*(1-flight))
    arms=float(smooth(.14,.32,u)*(1-smooth(.50,.71,u)))
    follow=float(smooth(.17,.37,u)*(1-smooth(.54,.77,u)))
    p.set('Root',shift=(0,0,.43*air));p.set('Hips',rot(8*prep+6*land-4*air),
                                             (0,.028*(prep+land),-.145*prep-.126*land-.055*air))
    p.set('Spine',rot(4*prep+3*land-3.5*air,2*air));p.set('Chest',rot(-3*arms));p.set('Head',rot(-8*prep-6*land+3*air))
    for sign,side in SIDES:
        p.set('Clavicle'+side,rot(0,-sign*13*arms,-sign*7*arms))
        a,b=rest_arm(p,side)
        upper=a.slerp(direction(sign,.83,.19,-.55),prep).slerp(direction(sign,.93,-.24,.35),arms)
        fore=b.slerp(direction(sign,-.17,.10,-.98),prep).slerp(direction(sign,.62,-.43,.73),follow)
        p.arm(side,upper,fore,rot(-4*air,sign*4*follow))
        p.leg(side,(sign*.085*air,.052*air,.095*air),10*air)


GEN = {'Groove':dance_pose,'Hop':hop_pose,'Wave':wave_pose}


def author_actions(rig):
    ad=rig.animation_data_create()
    for name,length in CLIPS.items():
        action=bpy.data.actions.new(name);action.use_fake_user=True;ad.action=action
        previous={}
        for frame in range(length+1): GEN[name](Pose(rig,frame,previous),frame/FPS)
        action.use_frame_range=True;action.frame_start=0;action.frame_end=length
        for layer in action.layers:
            for strip in layer.strips:
                for bag in strip.channelbags:
                    for fc in bag.fcurves:
                        for key in fc.keyframe_points:
                            key.interpolation='BEZIER';key.handle_left_type='AUTO_CLAMPED';key.handle_right_type='AUTO_CLAMPED'
        action.asset_mark()
    ad.action=bpy.data.actions['Groove']


def vertex_positions(obj,graph):
    mesh=obj.evaluated_get(graph).data; data=np.empty(len(mesh.vertices)*3,'float32')
    mesh.vertices.foreach_get('co',data);return data.reshape(-1,3)


def audit(rig,objs,rest,tri,stats):
    scene=bpy.context.scene;graph=bpy.context.evaluated_depsgraph_get()
    sides=[(rest[:,0]*s>0)&(rest[:,2]<.026) for s,_ in SIDES]
    edges=tri[:,[0,1]];dist=np.linalg.norm(rest[edges[:,0]]-rest[edges[:,1]],axis=1)
    valid=dist>.015;edges=edges[valid];dist=dist[valid]
    anchors={};snapshots={};stats['actions']={}
    for name,end in CLIPS.items():
        rig.animation_data.action=bpy.data.actions[name];foot_z=[];stance_drift=[];ratios=[];hand_heights=[]
        anchors[name]={};first=None
        for f in range(end+1):
            scene.frame_set(f);v=vertex_positions(objs[0],graph)
            for mask,sign in zip(sides,(1,-1)):
                sole=v[mask]; height=float(sole[:,2].min());foot_z.append(height)
                is_ground=(name=='Wave' or (name=='Groove' and sign*math.sin(TAU*f/FPS)<=1e-5)
                           or (name=='Hop' and not 12<f<28))
                if is_ground:
                    stance_drift.append(float(np.linalg.norm(sole.mean(axis=0)-rest[mask].mean(axis=0))))
            hand_heights.append(float(rig.pose.bones['Hand.L'].tail.z))
            if f%4==0:
                ratios.append(np.linalg.norm(v[edges[:,0]]-v[edges[:,1]],axis=1)/dist)
            if f in [0,end//4,end//2,3*end//4,end]:
                anchors[name][str(f)]={b.name:[round(float(q),7) for q in (b.head.x,b.head.z,-b.head.y)] for b in rig.pose.bones}
            if f in [0,end//4,end//2]:
                for stem,obj in zip(studio.STEMS,objs): snapshots[f'{name}_{f}_{stem}']=vertex_positions(obj,graph)
            if first is None: first=v.copy()
        loop=float(np.linalg.norm(v-first,axis=1).max());stretch=np.concatenate(ratios)
        vals={'frames_sampled':end+1,'duration_s':end/FPS,'lowest_sole':min(foot_z),'highest_sole':max(foot_z),
              'max_planted_sole_centroid_drift':max(stance_drift),'loop_max_vertex_error':loop,
              'edge_length_ratio_p01_p99':np.percentile(stretch,[1,99]).tolist(),
              'left_hand_height_range':[min(hand_heights),max(hand_heights)]}
        stats['actions'][name]=vals
        if min(foot_z)<-.0005 or max(stance_drift)>.003 or loop>.0005:
            raise ValueError(f'{name} ground contact / loop failed: {vals}')
    np.savez_compressed(BUILD/'poses.npz',**snapshots)
    (OUT/'blender-joints.json').write_text(json.dumps(anchors,separators=(',',':')),encoding='utf-8')
    (OUT/'rig-check.json').write_text(json.dumps(stats,indent=2),encoding='utf-8')
    print(json.dumps(stats),flush=True)


def run():
    bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0
    scene=bpy.context.scene
    collection=bpy.data.collections.new('Character · 叉腰小黄');scene.collection.children.link(collection)
    lights=bpy.data.collections.new('Studio');scene.collection.children.link(lights)
    meshes=studio.build_meshes(collection,BUILD/'released.npz')
    # Maintain a continuous shallow lip relief after remeshing and skinning.
    for v in meshes[-1].data.vertices: v.co.y-=.0075
    meshes[-1].data.update()
    studio.bake_contact(meshes,snapshot_path=None);studio.add_studio(lights)
    rig=create_skeleton(collection);stats,rest,faces=attach_skin(meshes,rig)
    snapshot={}
    for stem,ob in zip(studio.STEMS,meshes):
        m=ob.data;m.calc_loop_triangles();m.update()
        for key,attr in [('v','co'),('n','normal')]:
            a=np.empty(len(m.vertices)*3,'float32');m.vertices.foreach_get(attr,a);snapshot[stem+'_'+key]=a.reshape(-1,3)
        c=np.empty(len(m.vertices)*4,'float32');m.color_attributes['StudioColor'].data.foreach_get('color',c)
        snapshot[stem+'_c']=c.reshape(-1,4)[:,:3];snapshot[stem+'_f']=np.array([f.vertices[:] for f in m.loop_triangles],dtype='int32')
    np.savez_compressed(BUILD/'mesh_final.npz',**snapshot)
    scene.render.fps=FPS;scene.frame_start=0;scene.frame_end=95
    author_actions(rig);audit(rig,meshes,rest,faces,stats)
    rig.animation_data.action=bpy.data.actions['Groove'];scene.frame_set(0)
    for ob in list(bpy.context.selected_objects): ob.select_set(False)
    rig.select_set(True);bpy.context.view_layer.objects.active=rig
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            s=area.spaces.active;s.overlay.show_overlays=True;s.overlay.show_floor=False
            s.overlay.show_axis_x=False;s.overlay.show_axis_y=False;s.overlay.show_extras=False
            s.region_3d.view_perspective='ORTHO';s.region_3d.view_location=(0,0,1.43);s.region_3d.view_distance=5
            s.region_3d.view_rotation=Euler((math.radians(86),0,math.radians(-10)),'XYZ').to_quaternion()
    bpy.ops.wm.save_as_mainfile(filepath=str(MODEL/'character-rigged.blend'),compress=True)
    for ob in meshes: ob.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(MODEL/'character-rigged.glb'),export_format='GLB',use_selection=True,
        export_yup=True,export_animations=True,export_skins=True,export_animation_mode='ACTIONS',
        export_frame_range=False,export_force_sampling=True,export_frame_step=1,export_anim_slide_to_zero=True,
        export_rest_position_armature=True,export_influence_nb=8,export_optimize_animation_size=True,export_texcoords=False,
        export_vertex_color='MATERIAL',export_all_vertex_colors=False,export_cameras=False,export_lights=False,export_extras=True)


if __name__=='__main__':
    run()
