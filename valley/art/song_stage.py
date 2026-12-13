"""饭铃节 · 六色碗琴。琴沿朝 -Y，六只音碗均以足圈底面中心为原点。"""
from pathlib import Path
from tempfile import TemporaryDirectory
import sys
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
import supper_shapes as shapes
from supper_shapes import *

OUT=shapes.OUT=ROOT/'verification/valley/echo-3/art/song'
OUT.mkdir(parents=True,exist_ok=True)
GLB=ROOT/'game/assets/supper-song.glb'
BLEND=ROOT/'model/valley/第五只碗-六色碗琴.blend'
notes=['f58e7c','f3b15c','e1d669','81c997','67c5db','b8a1e2']
gallery={}
lake,glaze,pearl,midnight,russet='117578','175b74','fffae6','17394f','7e3832'

def part(k,pos):
    axes[k]=pos
    gallery[k]=pos
    begin(k)

def wave(width,y,z,height,thickness,ink):
    pipe([(width*(i/24-1),y,z+.035*cos(i*pi/4)+height*(i/24-1)**4)
          for i in range(49)],thickness,ink,6)

# One shared sound box: dovetailed feet, scalloped aprons and brass nails.
part('SingingTable',(0,0,0))
for side in [-1,1]:
    for corner in [-1,1]:
        with at((side*1.745,.267*corner,0)):
            turn((0,0,0),[(.122,-.105),(.148,.042),(.12,.092),(.075,.37),(.103,.53),(.113,.57)],wood,10)
            turn((0,0,0),[(.13,.049),(.131,.073),(.117,.121),(.101,.137)],lake,10)
            ring((0,0,.132),.108,.014,gold,False,10,5)
            ring((0,0,.407),.092,.019,brass,False,10,5)
    box((1.745*side,0,.245),(.135,.67,.093),cedar,.017)
    box((1.95*side,0,.53),(.09,.85,.30),red,.022)
    for x in (1.60,1.87):
        bean((x*side,-.415,.516),(.038,.021,.038),gold,8)
    # A pair of curled lyre horns carry little rice bells at each end.
    pipe([(1.87*side,.1,.574),(2.012*side,.1,.605),(2.16*side,.1,.710),
          (2.24*side,.1,.959),(2.21*side,.1,1.096),(2.098*side,.1,1.142),
          (2.057*side,.1,1.095)],(.126,.123,.095,.081,.068,.055,.033),maple,9)
    pipe([(1.938*side,-.01,.625),(2.12*side,.005,.745),
          (2.235*side,.029,.954),(2.212*side,.036,1.064),(2.131*side,.04,1.134)],.019,gold,6)
    rod((2.079*side,.1,1.096),(2.079*side,.1,1.027),.013,red,5)
    bell((2.079*side,.1,.963),.337)
    petal((side*2.137,-.042,.71),.084,cream)
box((0,0,.599),(3.93,.755,.293),russet,.037)
box((0,0,.414),(4.04,.79,.111),cedar,.024)
box((0,0,.685),(4.13,.861,.078),gold,.018)
box((0,0,.758),(4.22,.955,.123),maple,.024)
for i in range(4):
    box((0,(i-1.5)*.222,.819),(4.06,.216,.032),wood if i%2 else cedar,.009)
box((0,-.391,.538),(3.835,.074,.213),lake,.017)
wave(1.9,-.439,.522,.02,.011,mint)
wave(1.9,-.442,.568,.02,.009,lemon)
for i,c in enumerate(notes):
    x=(i-2.5)*.638
    # Felt on each resonance seat and a painted flower on its key.
    turn((x,0,.832),[(.159,0),(.19,.006),(.21,.032),(.18,.048)],midnight,16)
    ring((x,0,.867),.17,.017,c,False,16,5)
    with at((x,-.446,.553),pi/4,'Y'):
        box((0,0,0),(.164,.039,.164),gold,.014)
        box((0,-.023,0),(.132,.026,.132),midnight,.008)
    petal((x,-.469,.553),.061,c)
    # Sound holes in the main box.
    bean((x,-.405,.40),(.108,.015,.034),bark,8)
finish()

for i,c in enumerate(notes):
    size=1-.041*i
    part('SingingBowl'+str(i),((i-2.5)*.638,0,.879))
    with at((0,0,0),scale=size):
        # The return wall and the inner well share the rounded porcelain lip.
        turn((0,0,0),[(.097,.001),(.11,.002),(.116,.018),(.12,.044),
                       (.168,.06),(.206,.089),(.236,.128),(.263,.186),(.275,.235),
                       (.283,.263),(.281,.278),(.267,.281),(.26,.264),(.24,.193),
                       (.21,.145),(.175,.106),(.112,.079),(.038,.068)],c,24)
        turn((0,0,0),[(.107,.003),(.119,.011),(.119,.027),(.108,.031)],glaze,18)
        ring((0,0,.045),.128,.012,gold,False,18,5)
        ring((0,0,.138),.244,.009,ivory,False,24,5)
        ring((0,0,.229),.275,.006,cream,False,24,5)
        ring((0,0,.274),.277,.012,gold,False,24,6)
        # A shallow filling and brushstrokes catch the light from the high-angle camera.
        turn((0,0,0),[(.208,.159),(.24,.18),(.236,.187)],mint if i<3 else sky,24)
        for j in [-1,1]:
            pipe([(.196*cos(.32+n/8+pi*j*.5),.196*sin(.32+n/8+pi*j*.5),.19)
                  for n in range(9)],(.002,.004,.005,.007,.007,.006,.005,.004,.002),pearl,4)
        for k in range(9):
            with at((0,0,0),k*2*pi/9):
                with at((0,-.266,.186),.4,'X'):
                    plank([(0,.031),(-.024,.004),(0,-.028),(.024,.004)],0,.008,pearl)
        ring((0,0,.190),.092,.005,ivory,False,14,4)
    finish()

bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(GLB),use_selection=True,export_format='GLB',export_yup=True,
    export_apply=True,export_normals=True,export_all_vertex_colors=True,export_animations=False)
validate_glb(GLB,'manifest.json')
for name,ob in kit.items():
    ob.location=gallery[name]
    ob.select_set(False)
    if name!='SingingTable':ob['pitch']=['D4','E4','F#4','A4','B4','D5'][int(name[-1])]
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        view=area.spaces.active
        view.shading.color_type='VERTEX'
        view.region_3d.view_distance=5.3
        view.region_3d.view_location=(0,0,.48)
        view.region_3d.view_rotation=V((0,1,-.48)).to_track_quat('-Z','Y')
with TemporaryDirectory(dir=BLEND.parent,prefix='.song-') as tmp:
    dest=Path(tmp)/BLEND.name
    bpy.ops.wm.save_as_mainfile(filepath=str(dest),compress=True,copy=True)
    dest.replace(BLEND)
camera=lighting()
scene.render.resolution_x=1250
scene.render.resolution_y=655
scene.render.threads_mode='FIXED'
scene.render.threads=5
scene.cycles.samples=12
camera.data.ortho_scale=5.3
camera.location=(3,-12,6.4)
camera.rotation_euler=(V((0,0,.6))-camera.location).to_track_quat('-Z','Y').to_euler()
scene.render.filepath=str(OUT/'song.png')
bpy.ops.render.render(write_still=True)
