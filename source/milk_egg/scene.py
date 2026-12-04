"""Build the editable character, render actual Blender previews, and export the checked game file."""
import json
import math
import struct
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

SRC=Path(__file__).resolve().parent
sys.path.insert(0,str(SRC))
from geometry import materials,shell,eyes,lids,material,rgba
from rigging import skeleton,connect_face,make_actions,CLIPS,CHANNELS

ROOT=SRC.parents[1]
OUT=ROOT/"model"/"奶蛋"
QA=ROOT/"verification"/"milk_egg"
MASTER=OUT/"奶蛋.blend"

def collection(name):
    c=bpy.data.collections.new(name);bpy.context.scene.collection.children.link(c)
    return c

def studio():
    sc=bpy.context.scene;c=collection("02 · 摄影棚")
    def add(name,data):
        ob=bpy.data.objects.new(name,data);c.objects.link(ob);return ob
    floor,p=material("Studio | warm ivory",.9,.16)
    p.inputs["Base Color"].default_value=rgba((220,214,195))
    # Raise only the distant sweep to near-paper white while keeping the real contact shadow.
    nodes=floor.node_tree.nodes;links=floor.node_tree.links
    geo=nodes.new("ShaderNodeNewGeometry");length=nodes.new("ShaderNodeVectorMath");length.operation="LENGTH"
    links.new(geo.outputs["Position"],length.inputs[0])
    ramp=nodes.new("ShaderNodeMapRange");ramp.clamp=True
    for n,x in [("From Min",.50),("From Max",4.7),("To Min",.10),("To Max",.74)]:
        ramp.inputs[n].default_value=x
    links.new(length.outputs["Value"],ramp.inputs["Value"])
    path=nodes.new("ShaderNodeLightPath");only_camera=nodes.new("ShaderNodeMath");only_camera.operation="MULTIPLY"
    links.new(path.outputs["Is Camera Ray"],only_camera.inputs[0]);links.new(ramp.outputs[0],only_camera.inputs[1])
    links.new(only_camera.outputs[0],p.inputs["Emission Strength"]);p.inputs["Emission Color"].default_value=rgba((255,250,239))
    plane=bpy.data.meshes.new("Studio | sweep")
    plane.from_pydata([(-150,-150,0),(150,-150,0),(150,150,0),(-150,150,0)],[],[(0,1,2,3)])
    ground=add("Studio_Ground",plane);plane.materials.append(floor);ground.location.z=-.00025
    cam=add("Studio_Camera",bpy.data.cameras.new("Portrait lens"));cam.data.type="ORTHO";sc.camera=cam
    def light(name,position,power,size,color,shape="DISK",target=(0,0,.48),specular=1.):
        data=bpy.data.lights.new(name,"AREA");data.shape=shape;data.size=size;data.energy=power
        if shape=="RECTANGLE":data.size_y=size*.74
        data.color=color;data.specular_factor=specular
        ob=add("Studio_"+name,data);ob.location=position
        ob.rotation_euler=(Vector(target)-ob.location).to_track_quat("-Z","Y").to_euler()
    light("Silk",(-1.5,-1.95,3.45),136,2.05,(1,.958,.86),"DISK")
    light("Window",(2.3,-1.0,1.65),53,2.8,(.83,.91,1),"DISK",specular=.36)
    light("Honey_rim",(1.0,1.55,2.7),124,1.7,(1,.90,.69),"DISK",specular=.55)
    light("Eye_card",(-.56,-1.80,1.76),7,.33,(1,.98,.91),"RECTANGLE",target=(0,-.22,.79))
    world=bpy.data.worlds.new("Studio | diffuse daylight");world.use_nodes=True;sc.world=world
    bg=world.node_tree.nodes["Background"];bg.inputs[0].default_value=(.87,.92,1,1);bg.inputs[1].default_value=.33
    sc.render.engine="CYCLES";sc.cycles.samples=40;sc.cycles.use_denoising=True
    pref=bpy.context.preferences.addons["cycles"].preferences
    try:
        pref.compute_device_type="OPTIX";pref.refresh_devices()
        devices=[d for d in pref.devices if d.type=="OPTIX"]
        for d in pref.devices:d.use=d in devices
        if devices:sc.cycles.device="GPU"
    except (TypeError,RuntimeError):pass
    sc.view_settings.view_transform="Khronos PBR Neutral";sc.view_settings.look="None"
    sc.view_settings.exposure=.12
    sc.render.resolution_percentage=100;sc.render.fps=24;sc.frame_start=0;sc.frame_end=96
    sc.unit_settings.system="METRIC";sc.render.image_settings.file_format="PNG";sc.render.image_settings.color_mode="RGBA"
    sc.render.threads_mode="FIXED";sc.render.threads=8
    for ob in c.objects:ob.hide_set(True)

def camera(direction,target,scale,w,h):
    sc=bpy.context.scene;cam=sc.camera;vec=Vector(direction).normalized();target=Vector(target)
    cam.location=target+3.4*vec;cam.rotation_euler=(-vec).to_track_quat("-Z","Y").to_euler()
    cam.data.ortho_scale=scale;sc.render.resolution_x=w;sc.render.resolution_y=h

def guides():
    coll=collection("03 · 参考 / 已对齐")
    data=json.loads((QA/"reference_manifest.json").read_text("utf-8"))
    for name,spin in [("front",0.),("side",math.pi/2)]:
        v=data["views"][name];x0,y0,x1,y1=v["crop"];w,h=x1-x0,y1-y0
        im=bpy.data.images.load(str(QA/(name+"_reference.png")));im.name="Reference / "+name;im.pack()
        ob=bpy.data.objects.new("REF_"+name,None);ob.empty_display_type="IMAGE";ob.data=im;coll.objects.link(ob)
        ob.empty_display_size=max(w,h)/v["height"]
        ob.empty_image_offset=(-(v["axis_x"]-x0)/w,-(y1-v["floor"])/h)
        ob.rotation_euler=(math.pi/2,0,spin)
        ob.location=(0,.62,0) if name=="front" else (-.62,0,0)
        ob.color[3]=.45;ob.use_empty_image_alpha=True;ob.hide_render=True
    coll.hide_viewport=True;coll.hide_render=True

def instructions():
    t=bpy.data.texts.new("奶蛋 · 动作与绑定")
    t.write("""奶蛋 | 角色与绑定

打开文件后按空格预览待机。选择 MilkEgg_Rig，在动作编辑器切换 Idle、Waddle、Hop 或 Curious。
动作以每秒 24 帧制作。Idle 和 Waddle 可循环，Hop 与 Curious 从静止开始并回到静止。循环接缝为重复姿势。

姿态模式下开启视图的叠加层即可看到骨骼。Root 用于整体定位，Body 控制承重、起跳和压缩，Belly 和 Head 控制上身的呼吸与倾斜。移动 Gaze.L / Gaze.R 调整视线。
骨架对象的自定义属性有 Blink.L、Blink.R、SmileOpen、MouthO 四个 0–1 控件。左右以角色自身为准。
面部形态键由骨架属性驱动。录制新的表情时给骨架的属性插入关键帧。

Blender 工程比例为一米高，原点在底面中心，前向为 -Y。四个片段均保留原地根节点；Waddle 的前进位移由游戏控制。Hop 的视觉离地已在 Body 上，如游戏逻辑也控制高度，应选择一个高度来源。
MilkEgg.glb 包含网格、蒙皮、可烘焙的表情和动作。摄影棚和参考图仅供 Blender 编辑与渲染。
""")

def set_clip(clip,frame):
    rig=bpy.data.objects["MilkEgg_Rig"]
    rig.animation_data.action=bpy.data.actions[clip]
    bpy.context.scene.frame_set(frame)

def render(path,samples=24):
    sc=bpy.context.scene;sc.cycles.samples=samples;sc.render.filepath=str(path)
    bpy.ops.render.render(write_still=True)

def master():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    coll=collection("01 · 奶蛋 / 角色")
    skin,eye_mat=materials();rig=skeleton(coll)
    body=shell(coll,skin,rig);eyes(coll,eye_mat,rig);eyelids=lids(coll,skin,rig)
    connect_face(rig,(body,eyelids));make_actions(rig,body)
    studio();guides();instructions();set_clip("Idle",0)
    camera((.16,-1,.087),(0,0,.484),1.38,1000,900)
    for area in bpy.context.screen.areas:
        if area.type=="VIEW_3D":
            space=area.spaces.active;space.region_3d.view_perspective="ORTHO"
            space.region_3d.view_rotation=bpy.context.scene.camera.rotation_euler.to_quaternion()
            space.region_3d.view_location=(0,0,.50);space.region_3d.view_distance=1.75
            space.shading.type="MATERIAL";space.shading.studiolight_rotate_z=.45
            space.overlay.show_overlays=False
    bpy.context.view_layer.objects.active=rig;rig.select_set(True)
    bpy.ops.wm.save_as_mainfile(filepath=str(MASTER),compress=True)

def orthos():
    sc=bpy.context.scene;sc.render.film_transparent=True;bpy.data.objects["Studio_Ground"].hide_render=True
    data=json.loads((QA/"reference_manifest.json").read_text("utf-8"));set_clip("Idle",0)
    for name,axis in [("front",(0,-1,0)),("side",(1,0,0)),("back",(0,1,0))]:
        v=data["views"][name];x0,y0,x1,y1=v["crop"];h=v["height"]
        dx=((x0+x1)*.5-v["axis_x"])/h;z=(v["floor"]-(y0+y1)*.5)/h
        target=(dx,0,z) if name=="front" else (0,dx,z) if name=="side" else (-dx,0,z)
        camera(axis,target,max(x1-x0,y1-y0)/h,x1-x0,y1-y0)
        render(QA/(name+"_preview.png"),16)
    camera((0,-.000001,1),(0,0,.47),1.08,330,330);render(QA/"top_preview.png",12)
    sc.render.film_transparent=False;bpy.data.objects["Studio_Ground"].hide_render=False

def portraits():
    sc=bpy.context.scene;sc.render.film_transparent=False;bpy.data.objects["Studio_Ground"].hide_render=False
    set_clip("Idle",0);camera((.16,-1,.087),(0,0,.484),1.38,1000,900)
    render(OUT/"奶蛋-角色预览.png",56)
    for name,clip,frame,direction in [("blink","Idle",65,(.08,-1,.03)),("curious","Curious",33,(-.16,-1,.05))]:
        set_clip(clip,frame);camera(direction,(0,-.14,.775),.71,450,295);render(QA/(name+"_detail.png"),24)

def bake_morph_tracks(path,clips):
    # NLA's shape-key evaluator can collapse driver motion to a single sampled pose.
    # Use the actual evaluated native keys, in the ordering of each exported glTF mesh.
    data=path.read_bytes()
    json_bytes=struct.unpack_from("<I",data,12)[0]
    doc=json.loads(data[20:20+json_bytes])
    binary=bytearray(data[28+json_bytes:28+json_bytes+doc["buffers"][0]["byteLength"]])
    def floats(values,times=False):
        while len(binary)%4:binary.append(0)
        arr=np.asarray(values,dtype="<f4").reshape(-1)
        offset=len(binary);binary.extend(arr.tobytes())
        views=doc["bufferViews"];views.append(dict(buffer=0,byteOffset=offset,byteLength=arr.nbytes))
        ac=dict(bufferView=len(views)-1,componentType=5126,count=len(arr),type="SCALAR")
        if times:ac.update(min=[float(arr.min())],max=[float(arr.max())])
        doc["accessors"].append(ac)
        return len(doc["accessors"])-1
    for act in doc["animations"]:
        poses=clips[act["name"]]
        input_id=floats(np.arange(len(poses))/bpy.context.scene.render.fps,True)
        for ni,node in enumerate(doc["nodes"]):
            if "mesh" not in node:continue
            mesh=doc["meshes"][node["mesh"]];names=mesh.get("extras",{}).get("targetNames",[])
            if not names:continue
            output=floats([[pose[n] for n in names] for pose in poses])
            sample={"input":input_id,"output":output,"interpolation":"LINEAR"}
            channels=[c for c in act["channels"] if c["target"]=={"node":ni,"path":"weights"}]
            if channels:act["samplers"][channels[0]["sampler"]]=sample
            else:
                act["samplers"].append(sample)
                act["channels"].append({"sampler":len(act["samplers"])-1,"target":{"node":ni,"path":"weights"}})
    doc["buffers"][0]["byteLength"]=len(binary)
    metadata=json.dumps(doc,ensure_ascii=False,separators=(",",":")).encode("utf-8")
    metadata+=b" "*((-len(metadata))%4);binary+=bytes((-len(binary))%4)
    contents=(struct.pack("<II",len(metadata),0x4E4F534A)+metadata+
              struct.pack("<II",len(binary),0x004E4942)+binary)
    temp=path.with_suffix(".tmp")
    temp.write_bytes(struct.pack("<4sII",b"glTF",2,len(contents)+12)+contents);temp.replace(path)

def export():
    check=json.loads((QA/"front_mask_validation.json").read_text("utf-8"))
    if not check["passed"]:raise RuntimeError("Reference validation is incomplete")
    rig=bpy.data.objects["MilkEgg_Rig"];sc=bpy.context.scene
    key_owners=[o.data.shape_keys for o in rig.children if o.data.shape_keys]
    samples={}
    for name,end in CLIPS.items():
        samples[name]=[]
        for frame in range(end+1):
            set_clip(name,frame)
            samples[name].append({k.name:float(k.value) for owner in key_owners for k in list(owner.key_blocks)[1:]})
    rig.animation_data.action=None
    for key in key_owners:
        for block in list(key.key_blocks)[1:]:block.driver_remove("value")
    def track(owner,action,label):
        ad=owner.animation_data;slot=ad.action_slot
        if slot is None:slot=action.slots[0]
        ad.action=None
        tr=ad.nla_tracks.new();tr.name=label
        item=tr.strips.new(label,0,action);item.action_slot=slot
        tr.mute=True
    for label,end in CLIPS.items():
        act=bpy.data.actions[label];rig.animation_data.action=act;track(rig,act,label)
    for key in key_owners:
        for b in list(key.key_blocks)[1:]:b.value=0.
    sc.frame_set(0)
    bpy.ops.object.select_all(action="DESELECT")
    for ob in [rig,*rig.children]:ob.select_set(True)
    bpy.context.view_layer.objects.active=rig
    bpy.ops.export_scene.gltf(filepath=str(OUT/"MilkEgg.glb"),export_format="GLB",use_selection=True,
        export_yup=True,export_skins=True,export_influence_nb=4,export_animations=True,export_morph=True,
        export_animation_mode="NLA_TRACKS",export_frame_range=False,export_force_sampling=True,
        export_frame_step=1,export_anim_slide_to_zero=True,export_rest_position_armature=True,
        export_vertex_color="MATERIAL",export_lights=False,export_cameras=False)
    bake_morph_tracks(OUT/"MilkEgg.glb",samples)

def movement_frames(probe=False):
    # Export bakes drivers into temporary NLA data. Render the animator's original rig.
    bpy.ops.wm.open_mainfile(filepath=str(MASTER))
    sc=bpy.context.scene
    folder=QA/("motion_probe" if probe else "motion_frames");folder.mkdir(exist_ok=True)
    sc.render.film_transparent=False;bpy.data.objects["Studio_Ground"].hide_render=False
    sc.render.use_persistent_data=True;camera((.23,-1,.095),(0,0,.545),1.68,704,592)
    prefs=bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type="OPTIX";prefs.refresh_devices()
    cards=[d for d in prefs.devices if d.type=="OPTIX"]
    for d in prefs.devices:d.use=d in cards
    if cards:sc.cycles.device="GPU"
    print("MOTION_DEVICE",sc.cycles.device,[d.name for d in cards],flush=True)
    sc.cycles.samples=10 if probe else 20;sc.cycles.max_bounces=4;sc.cycles.diffuse_bounces=2
    sc.cycles.use_denoising=True
    if cards:sc.cycles.denoiser="OPTIX"
    rig=bpy.data.objects["MilkEgg_Rig"];ad=rig.animation_data
    ad.action=None;track=ad.nla_tracks.new();track.name="Preview sequence"
    index=0
    for name,end in CLIPS.items():
        act=bpy.data.actions[name];strip=track.strips.new(name,index,act);strip.action_slot=act.slots[0]
        strip.extrapolation="NOTHING";index+=end
    sc.frame_start=0;sc.frame_end=3 if probe else index-1
    sc.render.filepath=str(folder)+"/";sc.render.image_settings.color_mode="RGB";sc.render.use_overwrite=True
    sc.frame_set(0);bpy.ops.render.render(animation=True)
    print("rendered_motion_frames",sc.frame_end-sc.frame_start+1,flush=True)

if __name__=="__main__":
    jobs=sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else ["build","orthos","portraits"]
    for j in jobs:{"build":master,"orthos":orthos,"portraits":portraits,"export":export,"movie":movement_frames,
                   "probe":lambda:movement_frames(True)}[j]()
