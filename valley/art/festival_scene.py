"""Assemble the editable Fifth Bowl valley from the shipped map. No game assets are written.
Blender 5.2 --background --factory-startup --python-exit-code 1 --python valley/art/festival_scene.py
Append -- --preview to render the local assembly views after saving.
"""
import bpy
import hashlib, json, re, sys
import numpy as np
from math import sin,cos,pi,tau,hypot,ceil
from collections import Counter
from pathlib import Path
from mathutils import Vector
from tempfile import TemporaryDirectory

sys.dont_write_bytecode=True
ART=Path(__file__).resolve().parent
ROOT=ART.parents[1]
sys.path.insert(0,str(ART))
import layout as layout

MODELS=ROOT/'model/valley'
ASSETS=ROOT/'game/assets'
DOC=ROOT/'verification/valley/echo-3/art/supper'
DOC.mkdir(parents=True,exist_ok=True)
DEST=MODELS/'第五只碗-全谷.blend'
sources=['回响谷-场景与生灵.blend','第五只碗-饭铃节.blend','第五只碗-山谷邻居.blend','第五只碗-山谷守护者.blend','第五只碗-山野野餐.blend','第五只碗-留声与灯会.blend']
sources.extend(['第五只碗-水帘邮局.blend','第五只碗-栗壳车.blend','第五只碗-蜜果坡.blend','第五只碗-六色碗琴.blend'])
blob=(ASSETS/'valley.json').read_bytes()
data=json.loads(blob)
if not data.get('village'): raise ValueError('需要带 village 的新版 valley.json')
parts=json.loads((ASSETS/'supper-friends.json').read_text(encoding='utf-8'))
guardians=json.loads((ASSETS/'supper-guardians.json').read_text(encoding='utf-8'))
picnic=json.loads((ASSETS/'supper-picnic.json').read_text(encoding='utf-8'))
raw_story=(ROOT/'valley/src/story.ts').read_text(encoding='utf-8')
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.name='第五只碗 · 回响谷'
scene.unit_settings.system='METRIC'
scene['layout_sha256']=hashlib.sha256(blob).hexdigest()
scene['source']='game/assets/valley.json'
groups={}
def layer(name,parent=scene.collection):
    key=(parent.name,name)
    if key not in groups:
        groups[key]=c=bpy.data.collections.new(name)
        parent.children.link(c)
    return groups[key]

land=layer('01 · 地形与流域')
nature=layer('02 · 原野植被')
cliffs=layer('03 · 山石与遗迹')
festival=layer('04 · 饭铃节村落')
people=layer('05 · 山谷邻居')
objects=layer('06 · 宝箱与采集')
mobs=layer('07 · 野兽与守卫')
marks=layer('08 · 任务点与飞信路线（空物体）')
marks.hide_render=True
camera_group=layer('09 · 取景')
items={item['id']:item for item in data['items']}
item_types={'stone':'Rune','chest':'Chest','fruit':'Fruit','vine':'Vine','seal':'Seal','chime':'Chime'}
foes={'beast':'Beast','boss':'Boss','wisp':'Wisp'}
meshes={}

# Append only archetypes, avoiding the original scene's placement copies and old terrain.
def prototypes(file,names):
    with bpy.data.libraries.load(str(MODELS/file),link=False) as (src,dst):
        missing=names-set(src.objects)
        if missing: raise KeyError((file,sorted(missing)))
        dst.objects=sorted(names)
    for obj in dst.objects:
        assert obj.type=='MESH' and obj.name not in meshes,obj.name
        meshes[obj.name]=obj.data
    for obj in dst.objects: bpy.data.objects.remove(obj,do_unlink=True)

prototypes(sources[0],{p['k'] for p in data['props']}|set(item_types.values()))
mounts={'MillHouse':('MillWheel',(1.45,-2.05,1.60)),'WindMast':('WindRotor',(0,-1.35,7.15))}
# The original replay markers used the picnic lectern. Keep the forest score stand intact.
replay_ids={p['id'] for p in items.values() if p['kind']=='replay'}
village=[dict(p,k='EchoDesk') if p['k']=='MusicStand' and p.get('tag') in replay_ids else p
         for p in data['village']]
echo_names={'EchoDesk','StepBlue','StepGold','LanternBoat','MoodLamp','FestivalOar','WoodPaddle'}
village_names={p['k'] for p in village}
post_names={'MailLodge','LeafTile','MossLamp'}
orchard_names={'FruitBucket','MeadowRail','RestTrough'}
prototypes(sources[1],(village_names-picnic.keys()-echo_names-post_names-orchard_names-{'SingingTable'})|{v[0] for v in mounts.values()})
prototypes(sources[2],{k for sub in parts.values() for k in sub})
prototypes(sources[3],{k for sub in guardians.values() for k in sub})
prototypes(sources[4],{k for sub in picnic.values() for k in sub})
prototypes(sources[5],(village_names&echo_names)|({'StepBlue','StepGold'} if data.get('stages') else set()))
prototypes(sources[6],village_names&post_names)
prototypes(sources[7],{'ChestnutCart','ChestnutWheel'})
prototypes(sources[8],village_names&orchard_names)
prototypes(sources[9],{'SingingTable'}|{f'SingingBowl{j}' for j in range(6)})
tint=meshes['Tent'].materials[0]
grid=data['grid']; nx,nz=grid['nx'],grid['nz']
height=np.array(grid['heights'],dtype=np.float64).reshape(nz,nx)/100
def ground(x,z):
    u=(x-grid['x'])/grid['step'];v=(z-grid['z'])/grid['step']
    i=max(0,min(nx-2,int(u))); j=max(0,min(nz-2,int(v)))
    u=max(0,min(1,u-i)); v=max(0,min(1,v-j))
    a,b,c,d=height[j:j+2,i:i+2].flatten()
    return a*(1-u-v)+b*u+c*v if u+v<1 else d*(u+v-1)+b*(1-v)+c*(1-u)

def link(name,mesh,collection,p,parent=None,s=1,a=0):
    ob=bpy.data.objects.new(name,mesh)
    collection.objects.link(ob)
    ob.parent=parent
    ob.location=p
    ob.scale=(s,s,s) if isinstance(s,(float,int)) else (s[0],s[2],s[1])
    ob.rotation_euler.z=-a
    if mesh is None:
        ob.empty_display_type='CIRCLE';ob.empty_display_size=.52
    return ob

def place(row,k,col,name=None):
    obj=link(name or k,meshes[k] if k else None,col,(row['x'],row['z'],row['y']),
             s=row.get('s',1),a=row.get('a',0))
    if row.get('tag'): obj['tag']=row['tag']
    if row.get('id'): obj['id']=row['id']
    return obj

def surface(name,vertices,faces,colors,origin=(0,0,0)):
    m=bpy.data.meshes.new(name)
    m.from_pydata((np.asarray(vertices)-origin).tolist() if any(origin) else vertices,[],faces)
    m.update()
    m.polygons.foreach_set('use_smooth',np.ones(len(faces),dtype=np.bool_))
    col=m.color_attributes.new(name='Paint',type='FLOAT_COLOR',domain='POINT')
    rgba=np.ones((len(vertices),4),dtype=np.float32)
    rgba[:,:3]=np.clip(colors,0,1)
    col.data.foreach_set('color',rgba.ravel())
    m.materials.append(tint)
    return link(name,m,land,origin)

# Runtime triangle diagonal and heights. Colours approximate groundPaint for a static viewport.
X,Z=np.meshgrid(grid['x']+np.arange(nx)*grid['step'], grid['z']+np.arange(nz)*grid['step'])
trail=np.full_like(X,1e6,dtype=float)
for path in data['paths']:
    for (x,z),(xx,zz) in zip(path,path[1:]):
        dx=xx-x; dz=zz-z
        t=np.clip(((X-x)*dx+(Z-z)*dz)/max(.00001,dx*dx+dz*dz),0,1)
        trail=np.minimum(trail,(X-x-t*dx)**2+(Z-z-t*dz)**2)
road=np.clip((3.2-np.sqrt(trail))/2.7,0,1)[...,None]
bank=np.clip(((np.array([layout.world_water(v) for v in Z[:,0]])[:,None]+1.2-height)*.73),0,1)
bank[Z>=layout.warp(42,'z')]=0
# Carry the wet-earth tint along the banks that stream_beds cut in the height grid.
for f in data.get('falls',[]):
    pool=f.get('pool');outlet=f.get('outlet',[])
    if pool:
        radius=np.hypot((X-pool['x'])/pool['rx'],(Z-pool['z'])/pool['rz'])
        bank=np.maximum(bank,np.clip((1.69-radius)*1.55,0,1))
    for a,b in zip(outlet,outlet[1:]):
        dx=b['x']-a['x'];dz=b['z']-a['z']
        u=X-a['x'];v=Z-a['z']
        t=np.clip((dx*u+dz*v)/max(.00001,dx*dx+dz*dz),0,1)
        edge=np.hypot(u-t*dx,v-t*dz)-a['halfWidth']-t*(b['halfWidth']-a['halfWidth'])
        bank=np.maximum(bank,np.clip(1.47-edge*.63,0,1))
leaf=(.94+.067*np.sin(X*.55+Z*.42)+.047*np.cos(X*.31-Z*.25))[...,None]*[.285,.461,.128]
grass=leaf+(np.array([.53,.485,.19])-leaf)*bank[...,None]
colors=grass+road*(np.array([.689,.467,.219])-grass)
idx=np.arange(nx*nz).reshape(nz,nx)[:-1,:-1].ravel()
faces=np.vstack([np.column_stack([idx,idx+1,idx+nx]),np.column_stack([idx+1,idx+nx+1,idx+nx])])
terrain=surface('原野与小径',np.column_stack([X.ravel(),Z.ravel(),height.ravel()]).tolist(),
                faces.tolist(),colors.reshape(-1,3))
terrain['source']='grid.heights / 100'
terrain['path_count']=len(data['paths'])
vs=[];fs=[];cs=[]
river_end=layout.warp(42,'z')
for step in range(int(np.ceil((river_end+66)*2))+1):
    z=-66+.5*step
    x=layout.world_river(z);y=layout.world_water(z)
    half=5.7*max(.025,min(1,(river_end-z)/7))
    for j in range(5):
        vs.append((x+half*(j-2)/2,z,y))
        cs.append([.115,.5,.514] if j==2 else [.26,.657,.602])
        k=len(vs)-1
        if j and k>5: fs.append((k-6,k-5,k,k-1))
surface('溪流',vs,fs,cs)

# Preserve the game water anchors and cross sections from waterfalls.ts, without shader motion.
def pool_mesh(index,p):
    x,z,y=p['x'],p['z'],p['y']
    vs=[(x,z,y)];fs=[];cs=[(.71,.956,.9)]
    slices=38
    for r in (.27,.41,.452,.54,.73,.93,1.08,1.13):
        j=len(vs)
        for i in range(slices):
            a=tau*i/slices
            d=r*(1+.064*sin(3*a+.8)+.035*sin(7*a))
            u=x+cos(a)*d*p['rx'];v=z+sin(a)*d*p['rz']
            level=min(y-.012,ground(u,v)+(.022 if r<=1.08 else -.022)) if r>1 else y
            vs.append((u,v,level))
            foam=.72*(1-r)**4+.32*r**4+.06*cos(7*a)
            if r==.452: foam+=.43*max(0,sin(4*a+.12))
            cs.append((.081+.61*foam,.49+.47*foam,.562+.318*foam))
            k=j+i;l=j+(i+1)%slices
            fs.append((0,k,l) if j==1 else (k-slices,k,l,l-slices))
    return surface(f'浅潭 {index}',vs,fs,cs,vs[0])

def outlet_mesh(index,p,path):
    rows=[];dist=0
    for a,b in zip(path,path[1:]):
        length=hypot(b['x']-a['x'],b['z']-a['z'])
        if length<.001: continue
        steps=ceil(length/.82)
        for i in range(steps):
            t=i/steps
            x,z,y,w=(a[k]+(b[k]-a[k])*t for k in ('x','z','y','halfWidth'))
            if hypot((x-p['x'])/p['rx'],(z-p['z'])/p['rz'])>=.79:
                rows.append((x,z,y,w,dist+t*length))
        dist+=length
    if not rows: return None
    last=path[-1]
    rows.append((last['x'],last['z'],last['y'],last['halfWidth'],dist))
    vs=[];fs=[];cs=[]
    for i,(x,z,y,w,d) in enumerate(rows):
        a=rows[max(i-1,0)];b=rows[min(len(rows)-1,i+1)]
        dx=b[0]-a[0];dz=b[1]-a[1]
        length=hypot(dx,dz)
        if length<.001: continue
        width=w*(1+.055*sin(2.1*d))
        # A narrow skirt joins the bank where shader transparency would hide the gap.
        for j,side in enumerate((-1.13,-1,-.56,0,.56,1,1.13)):
            k=len(vs)
            u=x-dz/length*width*side;v=z+dx/length*width*side
            level=y+.011-.031*side**2
            vs.append((u,v,min(level,ground(u,v)-.021) if abs(side)>1 else level))
            foam=.39*side**2+.06*sin(d*3.1+side)
            cs.append((.115+.47*foam,.5+.416*foam,.514+.26*foam))
            if j and k>7: fs.append((k-8,k-1,k,k-7))
    if not fs: return None
    return surface(f'出水道 {index}',vs,fs,cs,vs[3])

waterpieces=[]
for i,f in enumerate(data.get('falls',[])):
    p=f.get('pool')
    if p:
        waterpieces.append(pool_mesh(i+1,p))
        outlet=outlet_mesh(i+1,p,f.get('outlet',[]))
        if outlet is not None: waterpieces.append(outlet)
    else:
        p={'z':f['z']-.8,'y':f['base']}
    crest=max(p['y']+1,f['base']+f['rise'])
    opening=max(.62,min(1.34,.19*f['width']))
    sections=[(0,f['z']+2.9*opening,crest+.04,.57),(.075,f['z']+1.52*opening,crest+.02,.7),
              (.13,f['z']+.74*opening,crest-.23,.79),(.2,f['z']+.48*opening,crest-.72,.83)]
    for j in range(1,8):
        t=j/7
        sections.append((.2+.8*t,(f['z']+.48*opening)*(1-t**1.5)+p['z']*t**1.5,
                        (crest-.72)*(1-t)+(p['y']+.25)*t,.83-.085*sin(pi*t)+.16*t**3))
    sections.append((1,p['z']-.37,p['y']-.065,1.06))
    vs=[];fs=[];cs=[]
    for j,(u,along,h,width) in enumerate(sections):
        for k in range(25):
            v=k/24;side=2*v-1
            x=f['x']+((v-.5)*width+sin(4*u)*.031)*f['width']
            z=along+.56*abs(side)**1.7+.085*sin(24*v+4*u)
            y=h+.11*side*sin(pi*u)
            vs.append((x,z,y))
            w=.41*(.5+.5*sin(v*71+u*2))+.52*u**5
            cs.append([.12+.68*w,.59+.34*w,.66+.25*w])
            n=len(vs)-1
            if j and k: fs.append((n-26,n-1,n,n-25))
    surface(f'瀑布 {i+1} · 静态水幕',vs,fs,cs,vs[12])

def assemble(sub,group,origin,suffix='',root=None):
    rig={}
    for k,p in sub.items():
        parent=p['parent']
        rig[k]=root if not parent and root is not None else link(
            k+suffix,meshes[k],group,p['pivot'] if parent else origin,rig[parent] if parent else None)
        if k in ('BossSmile','TangtangHappy'):
            rig[k].hide_viewport=True
            rig[k].hide_render=True
        assert rig[k].data==meshes[k]
    assert sum(ob.parent is None for ob in rig.values())==1
    return rig

placed=[];picnic_count=Counter();picnic_objects=0
for i,p in enumerate(data['props']):
    k=p['k']
    if k.startswith('Tree'): col=layer('树冠与林木',nature)
    elif k.startswith(('Shrub','Meadow','Flowers')): col=layer('灌木与花草',nature)
    elif k.startswith(('Rock','Spire','CragPillar','Hold')): col=layer('峰石与攀岩',cliffs)
    else: col=layer('营地、吊桥与钟庭',cliffs)
    ob=place(p,k,col,f'{k} · {i:04}')
    placed.append((ob,p))
for i,p in enumerate(village):
    k=p['k']
    ob=place(p,k,layer(k,festival),f'{k} · {i:03}')
    placed.append((ob,p))
    if k=='SingingTable':
        for j in range(6):
            link('六色碗琴 · '+str(j+1),meshes[f'SingingBowl{j}'],layer(k,festival),((j-2.5)*.638,0,.879),ob)
    if k in mounts:
        child,pivot=mounts[k]
        wheel=link(f'{child} · {i:03}',meshes[child],layer(k,festival),pivot,ob)
        wheel['spin_axis']='Y'
    if k in picnic:
        picnic_count[k]+=1
        picnic_objects+=len(assemble(picnic[k],layer(k,festival),ob.location,f' · {i:03}',ob))
# Parked assembly. The game toggles it with the visitor and driving state.
parking=layer('蜜果坡 · 来客的栗壳车',festival)
a=-.36
cx,cz=6.13-1.98*sin(a),-48.6-1.98*cos(a)
cart=link('栗壳车 · 车斗',meshes['ChestnutCart'],parking,(cx,cz,ground(cx,cz)+.012),a=a)
for side in (-1,1):
    link('栗壳车 · 轮',meshes['ChestnutWheel'],parking,(side*.875,0,.5),cart,a=pi if side<0 else 0)
# Match echoView.ts. Only the footprints are static, the flashing rings are game effects.
echo_count=Counter(p['k'] for p in village if p['k'] in echo_names)
for stage,sequence in enumerate(data.get('stages',[])):
    group=layer(f'脚印灯 · 第{stage+1}段',festival)
    for index,(blue,gold) in enumerate(sequence):
        for k,point in [('StepBlue',blue),('StepGold',gold)]:
            row=dict(point,k=k,y=point['y']+.026,a=0,s=1)
            ob=place(row,k,group,f'{k} · {stage+1}-{index+1}')
            ob['stage']=stage
            ob['index']=index
            placed.append((ob,row))
            echo_count[k]+=1
for p in data['items']:
    if p['kind']=='lost':
        k='Tangtang'
        group=layer(p['title']+' · '+p['id'],people)
        ob=place(p,k,group,k+' · '+p['id'])
        ob['title']=p['title']
        picnic_count[k]+=1
        picnic_objects+=len(assemble(picnic[k],group,ob.location,' · '+p['id'],ob))
    else:
        k=item_types.get(p['kind'])
        ob=place(p,k,objects if k else marks,p['title']+' · '+p['id'])
    ob['kind']=p['kind']
for i,p in enumerate(data.get('course',[])):
    place(p,None,marks,f'飞信 {i+1:02}')

guardian_count=0
for p in data['enemies']:
    k=foes[p['kind']]
    pos=(p['x'],p['z'],ground(p['x'],p['z']))
    nodes=assemble(guardians[k],layer(k+' · '+p['id'],mobs),pos,' · '+p['id'])
    nodes[k]['id']=p['id']
    # All enemies share each named mesh; only their assembly transforms are unique.
    assert all(ob.data==meshes[name] for name,ob in nodes.items())
    guardian_count+=len(nodes)

guides=re.findall(r"place\('([^']+)',\s*'guide',\s*'([^']+)',\s*'([^']+)',\s*([\d.\-]+),\s*([\d.\-]+)\)",raw_story)
assert len(guides)==len(parts),guides
for key,title,anchor,dx,dz in guides:
    sub=parts[key.capitalize()]
    x=items[anchor]['x']+float(dx); z=items[anchor]['z']+float(dz)
    y=ground(x,z)
    for platform in data['platforms']:
        if (x-platform['x'])**2+(z-platform['z'])**2<(platform['r']+.14)**2: y=max(y,platform['top'])
    group=layer(title,people)
    assemble(sub,group,(x,z,y))

def camera(name,location,target,mm):
    cam=bpy.data.cameras.new(name)
    cam.lens=mm;cam.clip_end=1300;cam.clip_start=.1
    ob=link(name,cam,camera_group,location)
    ob.rotation_euler=(Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler()
    return ob
home=camera('营地 · 晚饭前',(2.77,-55.48,5.31),(5.72,-34.02,2.11),38)
mill=camera('磨坊 · 取水口',(-179.05,68.61,10.78),(-190.24,89.16,5.57),35)
pond=camera('林间 · 浅潭',(-184.3,69.5,14.7),(-194.0,84.42,4.0),29)
camera('全谷 · 鸟瞰',(43,-298,564),(0,191,9),31)
scene.camera=home
sun=bpy.data.lights.new('山谷午照','SUN')
sun.energy=3.1;sun.color=(1,.865,.654);sun.angle=.191
light=link('山谷午照',sun,camera_group,(0,0,68))
light.rotation_euler=(.484,-.45,-.116)
sky=scene.world=bpy.data.worlds.new('远山天光')
sky.use_nodes=True
sky.node_tree.nodes['Background'].inputs[0].default_value=(.536,.762,1,1)
sky.node_tree.nodes['Background'].inputs[1].default_value=.922
scene.render.engine='CYCLES';scene.cycles.samples=8
scene.cycles.max_bounces=3;scene.cycles.use_denoising=True
scene.render.resolution_x=1280;scene.render.resolution_y=720;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.view_settings.look='AgX - Medium High Contrast'
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        view=area.spaces.active
        view.clip_end=2600
        view.overlay.show_extras=False
        view.overlay.show_relationship_lines=False
        view.shading.color_type='VERTEX'
        rv=view.region_3d
        rv.view_location=(6.37,-34.144,3.18)
        rv.view_distance=21.05
        rv.view_rotation=home.rotation_euler.to_quaternion()

bpy.context.view_layer.update()
for ob,p in placed:
    assert (ob.location-Vector((p['x'],p['z'],p['y']))).length<.0001
    assert abs(ob.rotation_euler.z+p['a'])<.00001
    scale=p['s']; expected=(scale,)*3 if isinstance(scale,(float,int)) else (scale[0],scale[2],scale[1])
    assert (ob.scale-Vector(expected)).length<.00001
    assert ob.data==meshes[p['k']]
bpy.data.orphans_purge(do_recursive=True)
for records in (bpy.data.objects,bpy.data.meshes,bpy.data.materials,bpy.data.images):
    assert not any(block.library for block in records)
summary={'blender':bpy.app.version_string,'layout_sha256':scene['layout_sha256'],
         'grid':[nx,nz],'terrain_triangles':len(terrain.data.loop_triangles),'placements_checked':len(placed),
         'original_props':len(data['props']),'festival_props':len(data['village']),
         'waterfalls':len(data.get('falls',[])),'items':len(items),'enemies':len(data['enemies']),
         'neighbours':len(guides),'shared_archetypes':len(meshes),
         'guardian_objects':guardian_count,'guardian_meshes':sum(map(len,guardians.values())),
         'picnic_roots':dict(picnic_count),'picnic_objects':picnic_objects,
         'picnic_meshes':sum(len(picnic[k]) for k in picnic_count),
         'echo_objects':dict(echo_count),
         'water_surfaces':{ob.name:len(ob.data.loop_triangles) for ob in waterpieces},
         'meshes':len(bpy.data.meshes),'mesh_objects':sum(ob.type=='MESH' for ob in scene.objects),
         'village_parts':sum(int(p['k'] in mounts)+max(0,len(picnic.get(p['k'],{}))-1) for p in village)}
# The assembly is standalone. Saving a temporary copy keeps the original libraries untouched.
with TemporaryDirectory(dir=DEST.parent,prefix='.festival-') as folder:
    path=Path(folder)/DEST.name
    bpy.ops.wm.save_as_mainfile(filepath=str(path),compress=True,copy=True)
    assert path.is_file() and path.stat().st_size>50000
    path.replace(DEST)
summary['scene_bytes']=DEST.stat().st_size
(DOC/'scene.json').write_text(json.dumps(summary,indent=2,ensure_ascii=False),encoding='utf-8')
print('ASSEMBLY',summary,flush=True)

if '--preview' in sys.argv:
    # Only the review renders cull distant high-detail foliage. The saved scene stays complete.
    for cam,file in ((home,'home.png'),(mill,'mill.png'),(pond,'pond.png')):
        scene.camera=cam
        for ob,p in placed:
            dist=(ob.location-cam.location).length
            ob.hide_render=(p['k'].startswith(('Tree','Meadow','Flowers','Shrub')) and dist>75)
        scene.render.filepath=str(DOC/file)
        bpy.ops.render.render(write_still=True)
