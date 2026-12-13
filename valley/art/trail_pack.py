"""饭铃挎包和山谷信物。Blender 5.2，用米建模，人物面向 -Y，包的外侧朝 +Y。"""
from pathlib import Path
from tempfile import TemporaryDirectory
import sys
sys.dont_write_bytecode = True
sys.path.insert(0,str(Path(__file__).resolve().parent))
import supper_shapes as shapes
from supper_shapes import *

OUT=shapes.OUT=ROOT/'verification/valley/echo-3/art/pack'
OUT.mkdir(parents=True,exist_ok=True)
GLB=ROOT/'game/assets/supper-pack.glb'
BLEND=ROOT/'model/valley/第五只碗-饭铃挎包与信物.blend'
gallery={}
lake,sea,fern,coffee,coal,honey,porcelain,pink='0e7777','1a9796','378f69','6b3224','143d51','f9a133','fff4ce','ff8c72'

def mount(name,pos):
    axes[name]=(0,0,0)
    gallery[name]=pos
    begin(name)

def rounded(x):
    return math.copysign(abs(x)**.65,x)

def textile(width,depth,centre,h):
    return [(width*rounded(cos(i*tau/24)),centre+depth*rounded(sin(i*tau/24)),h) for i in range(24)]

# Padded main pocket and gusset. A double stitched border follows the flap.
mount('TrailPack',(0,0,.43))
loft([textile(w,d,y,z) for w,d,y,z in [
    (.186,.063,.094,-.238),(.241,.099,.096,-.217),(.268,.124,.106,-.158),
    (.275,.128,.103,-.04),(.256,.092,.098,.095),(.232,.066,.084,.144),
    (.208,.038,.063,.152)]],lake)
pipe(textile(.265,.118,.101,-.142),.008,sea,6,True)
pipe(textile(.236,.091,.087,-.216),.012,coffee,6,True)
for side in (-1,1):
    # Curved loops, polished brass corner rivets and a little side pocket.
    x=side*.231
    pipe([(x,.027,-.169),(x*1.14,.1,-.142),(x*1.12,.17,-.104),(x,.198,.073),
          (x*.91,.172,.117),(x*.87,.095,.18)],.014,brass,7)
    bean((x*.965,.212,-.112),(.016,.011,.016),lemon,7)
    box((side*.256,.093,-.066),(.082,.159,.198),sea,.032)
    bean((side*.264,.093,.027),(.056,.086,.026),pine,8)
    pipe([(side*.282,.017,-.006),(side*.303,.066,-.01),(side*.303,.129,-.01),
          (side*.282,.174,-.006)],.012,cream)
# Broad hand-shaped curved flap, bowed to fit the front of the pocket.
def flap(scale,offset,colour):
    rows=[]
    for j in range(17):
        u=(j-8)/8
        x=.252*u*scale
        drop=math.sqrt(max(0,1-u*u))
        y=.231-(1-drop)*.048+offset
        base=.017-.071*drop
        row=[(x,.057,.155),(x,.151,.176),(x,y-.001,.119),
             (x,y+.004,.069),(x,y+.01,base),(x,y-.008,base-.002),
             (x,y-.015,.064),(x,y-.021,.108),(x,.14,.156),(x,.056,.139)]
        rows.append(row)
    loft(rows,colour,True,strip_caps=True)
flap(1,0,red)
pipe([(.252*u,.242-.048*(1-sqrt(max(0,1-u*u))),.017-.071*sqrt(max(0,1-u*u)))
      for u in [(j-12)/12 for j in range(25)]],.010,cream,6)
for side in (-1,1):
    x=.177*side
    box((x,.226,.007),(.047,.025,.203),cedar,.012)
    box((x,.242,-.022),(.055,.022,.052),gold,.009)
    box((x,.255,-.022),(.027,.01,.025),bark,.005)
    bean((x,.245,.069),(.012,.008,.012),lemon,7)
# Rolled travelling mat and its concentric ends.
with at((0,.075,.192),pi/2,'Y'):
    turn((0,0,0),[(.056,-.291),(.07,-.282),(.072,-.18),(.076,.1),(.069,.282),(.057,.292)],straw,14)
    for side in (-1,1):
        ring((0,0,side*.269),.07,.0065,ivory,False,14,5)
        ring((0,0,side*.29),.044,.006,maple,False,12,5)
        ring((0,0,side*.292),.021,.004,cream,False,10,5)
        turn((0,0,side*.172),[(.073,-.025),(.079,-.021),(.079,.021),(.073,.025)],berry,14)
# A corked bottle and a leaf-shaped letter.
turn((-.253,.091,.023),[(.043,-.016),(.043,.097),(.034,.115),(.026,.121),(.026,.153)],sky,10)
turn((-.253,.091,.166),[(.027,-.014),(.027,.015),(.023,.021)],maple,8)
ring((-.253,.091,.156),.028,.006,ivory,False,10,5)
with at((.251,.121,.061),.22,'Y'):
    box((0,0,0),(.075,.034,.14),ivory,.005)
    bean((.017,.021,.039),(.016,.008,.019),red,6)
with at((.242,.114,.027),-.16,'Y'):
    pipe([(0,0,0),(.026,.015,.032),(.062,.014,.064),(.063,.008,.131)],(.009,.023,.029,.003),mint,6)
# The ring is where a player-selected charm clicks into place.
ring((0,.252,-.034),.108,.014,gold,True,20,6)
bean((0,.242,-.034),(.109,.025,.109),pine,16)
finish()

# The straps are authored relative to the bag. Endpoints disappear inside the
# clothes. Each yoke fits a different anatomical outline at the rest pose.
for i,(name,back,rise,width,shade) in enumerate([
    ('Frog',.391,.218,.196,clay),('Mouse',.338,.17,.17,brass),
    ('Egg',.516,.214,.256,red),('Aban',.548,.23,.23,berry)]):
    mount('Yoke'+name,(-1.65+i*1.1,1.46,.34))
    for side in [-1,1]:
        x=side*width
        route=[(side*.153,.049,.16),(x,-.038,rise*.97),(x*1.16,-back*.45,rise*1.19),
               (x*1.31,-back*.82,rise*1.13),(x*1.4,-back*1.19,rise*.7),
               (x*1.23,-back*1.55,rise*.02),(x*.71,-back*1.42,-.097)]
        pipe(route,[.027,.032,.034,.032,.031,.028,.011],shade,8)
        pipe([(a,b,c+.027) for a,b,c in route],.008,honey,5)
        pipe([(side*.179,.05,-.156),(x*1.15,-.013,-.166),(x*1.41,-back*.4,-.186),
              (x*1.29,-back*.81,-.168)],.026,cedar,7)
    finish()

# A pale rim, distinct silhouettes and distinct colours make unlocked charms
# legible while running. The charm can swing around its own pivot.
charms=['Hearth','Tide','Wind','Duo','Firefly']
for i,name in enumerate(charms):
    mount('Charm'+name,(-.68+i*.34,-.66,.19))
    color=[red,blue,fern,'704892',clay][i]
    bean((0,0,0),(.091,.023,.091),color,16)
    ring((0,.009,0),.089,.008,cream,True,16,5)
    if name=='Hearth':
        bell((0,.044,.008),.26)
    if name=='Tide':
        bean((-.01,.031,0),(.047,.017,.032),mint,10)
        plank([(.02,.001),(.058,.037),(.063,-.033)],.033,.022,cream)
        bean((-.027,.051,.009),(.009,.006,.01),pine,6)
        pipe([(-.024,.036,.025),(.004,.037,.048),(.013,.038,.021)],.006,gold)
    if name=='Wind':
        for k in range(4):
            with at((0,0,0),k*pi/2,'Y'):
                plank([(0,0),(-.021,.04),(.022,.068),(.031,.044)],.037,.019,mint if k%2 else cream)
        bean((0,.051,0),(.015,.014,.015),honey)
    if name=='Duo':
        for side in [-1,1]:
            with at((side*.029,.039,side*.019),side*.282,'Y'):
                bean((0,0,-.008),(.021,.013,.027),mint if side<0 else gold,7)
                for n in range(-1,2):
                    bean((n*.017,0,.025-.005*abs(n)),(.007,.009,.009),cream,5)
    if name=='Firefly':
        for side in [-1,1]:
            with at((.034*side,.031,.013),side*.801,'Y'):
                bean((0,0,0),(.018,.018,.042),mint,7)
        bean((0,.042,-.01),(.024,.021,.033),lemon)
        bean((0,.045,.024),(.021,.014,.018),coffee)
    rod((0,.008,-.09),(0,.008,-.122),.009,berry)
    bean((0,.008,-.121),(.016,.013,.016),gold)
    turn((0,.008,-.153),[(.023,-.019),(.022,-.003),(.009,.017)],red,8)
    finish()

bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(GLB),use_selection=True,export_format='GLB',export_yup=True,
    export_apply=True,export_normals=True,export_all_vertex_colors=True,export_animations=False)
report=validate_glb(GLB,'manifest.json')
for name,ob in kit.items():
    ob.location=gallery[name]
    ob.select_set(False)
    ob.rotation_euler.z=pi
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        view=area.spaces.active
        view.shading.color_type='VERTEX'
        view.region_3d.view_distance=4.35
        view.region_3d.view_location=(0,.38,.34)
        view.region_3d.view_rotation=V((0,1,-.46)).to_track_quat('-Z','Y')
with TemporaryDirectory(dir=BLEND.parent,prefix='.pack-') as temp:
    path=Path(temp)/BLEND.name
    bpy.ops.wm.save_as_mainfile(filepath=str(path),compress=True,copy=True)
    path.replace(BLEND)

camera=lighting()
angle=.18
scene.render.resolution_x=1220
scene.render.resolution_y=870
scene.cycles.samples=10
camera.data.ortho_scale=1.79
camera.rotation_euler=(pi/2-angle,0,0)
camera.location=(0,-15*cos(angle),.518+15*sin(angle))
for name,ob in kit.items():
    ob.hide_render=name.startswith('Yoke')
    if name.startswith('Charm'):
        ob.scale=(1.38,)*3
        ob.location.z=.243
        ob.rotation_euler.x=-.15
kit['TrailPack'].location.z=.758
kit['TrailPack'].rotation_euler.z=pi+.39
scene.render.filepath=str(OUT/'pack.png')
bpy.ops.render.render(write_still=True)
