"""Author game clips on the repaired rig and export matched four/eight-influence assets."""
from pathlib import Path
import math
import sys
import json
import bpy
import numpy as np
from mathutils import Vector

ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'source'))
from rig_character import Pose,rot,SIDES,rest_arm,direction,vertex_positions
from check_arm_deformation import surface_patches,describe,coordinates

ASSETS=ROOT/'game'/'assets'
SOURCE=ROOT/'model'/'valley'
QA=ROOT/'verification'/'valley'
for path in (ASSETS,SOURCE,QA): path.mkdir(parents=True,exist_ok=True)
bpy.context.preferences.filepaths.save_version=0
rig=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
body=bpy.data.objects['GEO-body_arms_feet']
scene=bpy.context.scene
scene.render.fps=24
TAU=math.tau
LENGTHS={'Idle':48,'Run':16,'Jump':16,'Glide':36,'Climb':32,'JabL':10,'JabR':12,'Bash':18,'Slam':30,'Evade':12,'Hurt':12,'Cheer':36}
CONTACT={'JabL':4,'JabR':5,'Bash':8,'Slam':16}

def ease(x):
    x=max(0,min(1,x))
    return x*x*(3-2*x)

def curve(t,keys):
    for (a,v),(b,w) in zip(keys,keys[1:]):
        if t<=b: return v+(w-v)*ease((t-a)/(b-a))
    return keys[-1][1]

def animate(p,name,u):
    phase=TAU*u
    sine=math.sin(phase); cosine=math.cos(phase)
    hit=curve(u,[(0,0),(.16,-.13),(CONTACT.get(name,8)/LENGTHS[name],1),(.72,.68),(1,0)]) if name in CONTACT else 0
    slam=curve(u,[(0,0),(.2,-.13),(.36,-.08),(16/30,1),(.64,.94),(.81,.34),(1,0)]) if name=='Slam' else 0
    stride=1 if name in ('Run','Climb') else 0
    recoil=math.sin(math.pi*u)**2
    lean=1.4*cosine if name=='Idle' else 0
    lean+=5 if name=='Run' else 0
    lean+=8*hit if name=='Bash' else 0
    dip=-.07-.055*abs(cosine) if stride else -.035
    if name=='Slam': dip=-.04-.33*max(slam,0)
    if name in ('Hurt','Evade'): dip-=.13*recoil
    twist=hit*(13 if name=='JabL' else -13 if name=='JabR' else 9 if name=='Bash' else 0)
    p.set('Root')
    p.set('Hips',rot(lean+34*slam,(-2.3*sine*stride)+(8*recoil if name=='Evade' else 0),twist*.36),
          (.032*sine*stride,-.045*max(slam,0),dip))
    p.set('Spine',rot(33*slam+(-7*recoil if name=='Hurt' else 0),2*sine*stride,twist*.40))
    p.set('Chest',rot(8*slam+(3 if name=='Glide' else 0),-2*sine*stride,twist*.24))
    p.set('Head',rot(-13*slam+.9*cosine,-1.7*sine*stride,-.45*twist))
    for sign,side in SIDES:
        a,b=rest_arm(p,side)
        target_a,target_b=a,b
        amount=0
        shoulder=0
        if name=='Run':
            amount=1
            target_a=direction(sign,.76,-sign*.42*sine,-.63)
            target_b=direction(sign,-.16,-.53-sign*.30*sine,-.83)
        elif name in ('Jump','Cheer'):
            amount=.16+.63*math.sin(math.pi*u)**2
            target_a=direction(sign,.95,-.19,.16)
            target_b=direction(sign,.42,-.55,.62)
            shoulder=7*amount
        elif name=='Glide':
            amount=1
            target_a=direction(sign,1,.12,.06+.04*cosine)
            target_b=direction(sign,.80,-.25,-.18)
            shoulder=6
        elif name=='Climb':
            amount=.95;reach=.5+.5*sign*sine
            target_a=direction(sign,.69,-.55,-.30+.51*reach)
            target_b=direction(sign,.13,-.74,.27+.54*reach)
            shoulder=7*reach
        elif name in ('JabL','JabR','Bash'):
            active=(name=='JabL' and sign==1) or (name=='JabR' and sign==-1) or (name=='Bash' and sign==1)
            amount=max(0,hit) if active else .14*max(0,hit)
            target_a=direction(sign,.63,-.76,-.20)
            target_b=direction(sign,.12,-.96,.13)
            shoulder=6*amount
        elif name=='Slam':
            amount=max(0,slam)
            inverse=p.delta['Chest'].to_quaternion().inverted()
            target_a=inverse @ direction(sign,.52,-.25,-.82)
            target_b=inverse @ direction(sign,.16,-.20,-.98)
        elif name=='Evade':
            amount=.42*recoil;target_a=direction(sign,.9,.2,-.4);target_b=direction(sign,.1,-.5,-.7)
        p.set('Clavicle'+side,rot(0,-sign*shoulder,-sign*3*amount))
        if amount:
            p.arm(side,a.slerp(target_a,amount),b.slerp(target_b,amount),rot(x=-3*amount))
        else:
            p.set('UpperArm'+side);p.set('Forearm'+side);p.set('Hand'+side)
        if name=='Run':
            # Constant-speed stance half; bring the free foot forward on a smooth arc.
            t=(u+(0 if sign==1 else .5))%1
            travel=-.22+.88*t if t<.5 else .22-.44*ease((t-.5)*2)
            lift=0 if t<.5 else .17*math.sin(TAU*(t-.5))**2
            p.leg(side,(0,travel,lift),-6*lift/.17)
        elif name=='Climb': p.leg(side,(0,-.07,.10+.085*sign*sine),0)
        elif name=='Jump': p.leg(side,(0,.065*recoil,.14*recoil),-6*recoil)
        elif name=='Glide': p.leg(side,(0,.12,.10+.016*sign*sine),7)
        else: p.leg(side,(0,0,0),0)

def export(path,weights):
    for ob in bpy.context.selected_objects: ob.select_set(False)
    for ob in [rig,*[o for o in rig.children if o.type=='MESH']]: ob.select_set(True)
    bpy.context.view_layer.objects.active=rig
    bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',use_selection=True,export_yup=True,
      export_animations=True,export_animation_mode='ACTIONS',export_frame_range=False,export_force_sampling=True,
      export_frame_step=1,export_anim_slide_to_zero=True,export_rest_position_armature=True,export_influence_nb=weights,
      export_skins=True,export_optimize_animation_size=True,export_vertex_color='MATERIAL',
      export_texcoords=False,export_cameras=False,export_lights=False,export_extras=True)

def audit():
    patches=dict(surface_patches(body))
    rest=coordinates(body.data)
    sole=(rest[:,2]<.026)
    ids=[body.vertex_groups['Hand'+s].index for _,s in SIDES]
    palms=[np.array([any(g.group==i and g.weight>.60 for g in v.groups) for v in body.data.vertices]) for i in ids]
    graph=bpy.context.evaluated_depsgraph_get()
    report={}
    for name in list(LENGTHS)+['Wave','Hop','Groove']:
        a=bpy.data.actions[name];rig.animation_data.action=a
        crossing=[];foot=[];touch=None
        for frame in range(int(a.frame_end)+1):
            scene.frame_set(frame);vs=vertex_positions(body,graph)
            if any(describe(vs,part)[2]>0 for part in patches.values()):crossing.append(frame)
            if name in ('Idle','JabL','JabR','Bash','Slam','Evade'):
                foot.append(float(np.linalg.norm(vs[sole]-rest[sole],axis=1).max()))
            if name=='Slam' and frame==CONTACT[name]:
                touch=[round(float(vs[mask,2].min()),5) for mask in palms]
        report[name]={'frames':int(a.frame_end)+1,'crossing':crossing,'planted_error':max(foot,default=None),'palm_height':touch}
    return report

rig.animation_data.action=None
for name,end in LENGTHS.items():
    action=bpy.data.actions.new(name);action.use_fake_user=True
    rig.animation_data.action=action
    previous={}
    for f in range(end+1): animate(Pose(rig,f,previous),name,f/end)
    action.use_frame_range=True;action.frame_start=0;action.frame_end=end
    for layer in action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                for fc in bag.fcurves:
                    for key in fc.keyframe_points:
                        key.interpolation='BEZIER';key.handle_left_type='AUTO_CLAMPED';key.handle_right_type='AUTO_CLAMPED'
    action.asset_mark()
rig.animation_data.action=bpy.data.actions['Idle'];scene.frame_set(0)
bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE/'奶娃-游戏动作.blend'),compress=True)
export(ASSETS/'milkwa-8.glb',8)
report={'8':audit()}
# This also audits the exact four influences and their renormalization in Blender.
for v in body.data.vertices:
    weighted=sorted([(g.group,g.weight) for g in v.groups if g.weight>0],key=lambda pair:-pair[1])
    if len(weighted)>4:
        for i,_ in weighted[4:]: body.vertex_groups[i].remove([v.index])
        total=sum(w for _,w in weighted[:4])
        for i,w in weighted[:4]:body.vertex_groups[i].add([v.index],w/total,'REPLACE')
rig.animation_data.action=bpy.data.actions['Idle'];scene.frame_set(0)
export(ASSETS/'milkwa-4.glb',4)
report['4']=audit()
(QA/'hero-skin.json').write_text(json.dumps(report,indent=2),'utf-8')
print('GAME RIG',[(n,{k:len(v['crossing']) for k,v in clips.items() if v['crossing']},clips['Slam']['palm_height']) for n,clips in report.items()])
