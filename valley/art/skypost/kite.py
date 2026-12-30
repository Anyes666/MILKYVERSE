"""Gale's swallow. Rebuild with Blender 5.2, in a new background process."""
from pathlib import Path
import sys, json, struct, hashlib
from math import sin, cos, pi, tau, radians
import bpy
from mathutils import Matrix, Vector as V

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import supper_shapes as S
from supper_shapes import at, loft, pipe, rod, bean, ring, box, turn, scene

S.OUT = HERE
S.paint.name = '云上家书 · 竹骨彩绢'
bpy.context.preferences.filepaths.save_version = 0
PITCH = radians(26)
KNOT = Matrix.Rotation(-PITCH, 3, 'X') @ V((.62,-1.24,-.60))
SIDES = (-1, 1)
ink, teal, lake, jade, mint = '142742','105067','067d87','22b8a1','97f3cd'
plum, wine, red, flame, peach = '552036','aa1639','ef3036','ff6236','ff9847'
bronze, honey, gold, light, milk = 'ac522a','ee9237','ffbf41','ffe384','fff8dc'
groups, panels = {}, {}

def section(name):
    groups[name] = len(S.verts)

def samples(n):
    return [i/n for i in range(n+1)]

def lerp(a,b,u):
    return a+(b-a)*u

def bezier(a,b,c,d,u):
    t = 1-u
    return a*t**3+3*b*t*t*u+3*c*t*u*u+d*u**3

def skin(rows, hues):
    """Closed paper with shared geometry at the painted seams on both sides."""
    first = len(S.verts)
    for i, row in enumerate(rows):
        for j in range(len(row)):
            panels[first + i*len(row)+j] = (hues, min(j, len(row)-1-j), j>=len(row)//2)
    loft(rows, ink, True, strip_caps=True)

def linear(c):
    return tuple(((int(c[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))

def paint(mesh):
    # The topology of a paper edge is continuous. Paint sharp bands per corner
    # and use split normals around its 14 mm rolled edge, never across the sail.
    attr = mesh.color_attributes['Paint']
    colors = [tuple(c.color) for c in attr.data]
    mesh.color_attributes.remove(attr)
    corner = mesh.color_attributes.new(name='Paint', domain='CORNER', type='FLOAT_COLOR')
    for f in mesh.polygons:
        if f.vertices[0] not in panels:
            for k in f.loop_indices:
                corner.data[k].color = colors[mesh.loops[k].vertex_index]
            continue
        entries = [panels[i] for i in f.vertices]
        front = len(set(s for _,_,s in entries)) == 1
        j = min(i for _,i,_ in entries)
        f.use_smooth = front
        low,high = entries[0][0][j] if front else (ink,teal)
        for k,(_,i,under) in zip(f.loop_indices,entries):
            v = S.verts[mesh.loops[k].vertex_index]
            wash = (.73 if under else 1)*(.95+.045*sin(9*abs(v.x)+v.y*5)+.019*cos(21*v.y-8*v.z))
            rgb = linear(low if i==j else high)
            corner.data[k].color = tuple(min(1,c*wash) for c in rgb)+(1,)
    mesh.update()

def crest(x):
    u = x/1.85
    return .43 + .425*sin(pi*u*.91)+.269*u**5

def wing_z(x,y):
    # Arched bamboo spar. Camber relaxes towards the rising primary.
    t = x/1.85
    return .03+.09*sin(2*pi*t-.43)+.29*t**4 + (.132-.24*(y-.155)**2)*(1-.67*t)

def quill(s, curve, wide, color, lift=.018, n=11):
    a,b,c,d = map(V,curve)
    rows = []
    for t in samples(n):
        p = bezier(a,b,c,d,t)
        tangent = ((b-a)*(1-t)**2 + 2*(c-b)*t*(1-t)+(d-c)*t**2).normalized()
        w = wide*(.035+.965*sin(t*pi)**.76)
        row = []
        for u,h in ((-1,0),(0,.19),(1,0),(0,-.16)):
            x,y = p + V((-tangent.y,tangent.x))*u*w
            thick = -.004 if h<0 else lift*(.34 if u else 1)+h*w
            row.append((s*x,y,wing_z(x,y)+thick))
        rows.append(row)
    loft(rows,color)

def wing(s):
    # Each scallop is pulled up between two lower battens.
    corners = [(.06,-.61),(.44,-.49),(.79,-.41),(1.13,-.36),(1.45,-.23),(1.68,.05),(1.85,crest(1.85)-.024)]
    hues = [(ink,teal),(gold,light),(teal,ink),(lake,jade),(mint,milk),(gold,honey),
            (wine,red),(red,flame),(flame,peach),(wine,red),(gold,light),(ink,teal)]
    rows = []
    for i,((x0,y0),(x1,y1)) in enumerate(zip(corners,corners[1:])):
        for t in samples(6)[int(i>0):]:
            x = lerp(x0,x1,t)
            scallop = sin(t*pi)*(.09 if i<5 else .015)
            rear, fore = lerp(y0,y1,t)+scallop, crest(x)
            arch = lerp(lerp(y0,y1,t),fore,.45-.105*sin(x*2.1)) + .032*sin(t*pi)*(i<5)
            edge = lerp(rear,arch,.18)
            ys = [rear,lerp(rear,edge,.56),edge,lerp(edge,arch,.37),lerp(edge,arch,.78),arch]
            ys.extend(lerp(arch,fore,u) for u in (.059,.18,.62,.793,.884,.94,1))
            assert all(b>a for a,b in zip(ys,ys[1:]))
            row = [V((s*x,y,wing_z(x,y))) for y in ys]
            rows.append(row+[p-V((0,0,.014)) for p in row[::-1]])
    skin(rows,hues)
    # Long, counter-curving warm primary and white-gold secondaries.
    quill(s,[(.24,.025),(.52,.54),(1.29,.765),(1.763,.655)],.052,light)
    quill(s,[(.29,-.035),(.56,.36),(.97,.535),(1.405,.543)],.035,milk)
    for i,(x,y) in enumerate(corners[1:-1]):
        if i==4: continue
        quill(s,[(x-.17,y+.255),(x-.045,y+.23),(x-.024,y+.171),(x,y+.079)],
              .035,light,.016,9)
    # One gilded cloud scroll on each side. The curve follows the billow.
    def curl(path,radii,c,z):
        pipe([(s*x,y,wing_z(x,y)+max(r-.003,z*.25))
              for (x,y),r in zip(path,radii)],radii,c,8)
    curve = [(.51,.011),(.62,.102),(.753,.16),(.888,.186),(.999,.169),
             (1.053,.129),(1.061,.074),(1.027,.024),(.97,.012),(.923,.039),
             (.915,.081),(.942,.113),(.979,.101)]
    curl(curve,[.003,.014,.024,.033,.037,.036,.033,.029,.024,.021,.019,.013,.005],gold,.019)
    quill(s,[(1.077,.136),(1.177,.25),(1.32,.297),(1.575,.39)],.039,light,.017,11)
    quill(s,[(1.14,.053),(1.209,.142),(1.296,.19),(1.398,.22)],.031,peach,.017,9)
    # Tensioned bamboo, bound to the dark border on the reverse.
    def underside(x,y):
        return (s*x,y,wing_z(x,y)-.021)
    pipe([underside(x,crest(x)-.024) for x in [lerp(.07,1.838,t) for t in samples(25)]],.015,honey,6)
    for x,y in corners[1:-1]:
        path = [underside(lerp(.12,x,t),lerp(.33,y,t)) for t in samples(10)]
        pipe(path,.011,bronze,5)
        rod(path[-2],path[-1],.014,gold,6)
    for x in (.55,1.243):
        y = crest(x)-.024
        for d in (-.021,0,.021):
            rod(underside(x+d-.009,y),underside(x+d+.009,y),.021,red if d else gold,6)

def tail(s):
    hues = [(ink,teal),(gold,light),(wine,red),(flame,peach),(milk,light),
            (teal,jade),(lake,teal),(gold,honey),(ink,teal)]
    rows = []
    spine = []
    for u in samples(18):
        x = bezier(.103,.165,.57,.62,u)
        w = bezier(.199,.372,.212,.022,u)
        y = lerp(-.172,KNOT.y,u)
        height = KNOT.z*u+.105*sin(u*tau)-.025*(1-u)
        row = []
        for d in (-1,-.87,-.79,-.52,-.32,-.12,.43,.76,.87,1):
            row.append(V((s*(x+w*d), y-.097*d*sin(pi*u), height + w*(.22*(1-d*d)+.10*d))))
        spine.append(row[5]-V((0,0,.026)))
        rows.append(row+[p-V((0,0,.016)) for p in row[::-1]])
    skin(rows,hues)
    pipe(spine,.016,honey,6)
    x,y,z = s*KNOT.x,KNOT.y,KNOT.z
    with at((x,y,z)):
        for k in SIDES:
            rope = [(k*.012,-.01,0),(k*.079,.026,.027),(k*.107,.089,.014),
                    (k*.073,.101,.012),(k*.022,.068,.034),(0,0,.048)]
            pipe(rope,.016,red,6)
        bean((0,0,0),(.065,.066,.054),red,10)
        for a in (-.018,.018):
            ring((0,a,0),.059,.009,gold,True,12,5)

def body():
    def spindle(profile,c,n=20):
        loft([[(w*cos(tau*i/n),y,h+d*sin(tau*i/n)) for i in range(n)]
              for y,w,h,d in profile],c)
    spindle([(-.87,.019,.007,.022),(-.65,.171,.029,.071),(-.36,.265,.078,.104),
             (.028,.286,.102,.119),(.31,.25,.115,.129),(.54,.179,.093,.11),
             (.76,.212,.112,.126),(.92,.142,.104,.096),(.974,.04,.096,.025)],ink)
    spindle([(.845,.142,.112,.071),(.97,.154,.173,.105),(1.246,.009,.151,.009)],gold,8)
    spindle([(.15,.248,.119,.124),(.32,.266,.124,.145),(.47,.213,.104,.137),
             (.6,.193,.101,.118)],red)
    spindle([(.38,.249,.11,.146),(.439,.235,.105,.152),(.471,.223,.105,.141)],gold)
    spindle([(.45,.212,.108,.144),(.566,.236,.125,.177),(.732,.274,.134,.189),
             (.858,.269,.135,.159),(.963,.187,.134,.121),(1.027,.045,.111,.023)],teal)
    for s in SIDES:
        # Glasses echo Gale's brass flight goggles.
        with at((s*.135,.653,.276),s*.23,'Y'):
            bean((0,.006,-.018),(.146,.185,.074),milk,16)
            bean((0,.023,.015),(.113,.116,.055),bronze,12)
            ring((0,.022,.053),.092,.019,gold,False,18,6)
            bean((0,.023,.046),(.086,.092,.046),ink,14)
            bean((-.021,.043,.091),(.029,.029,.012),milk,8)
            bean((.032,-.003,.087),(.013,.014,.009),mint,6)
    rod((-.057,.666,.34),(.057,.666,.34),.019,honey)
    spindle([(.446,.009,.259,.011),(.556,.073,.296,.023),(.63,.042,.317,.009)],jade,10)
    spindle([(.78,.013,.304,.013),(.878,.082,.287,.032),(.978,.035,.228,.022)],jade,10)
    spindle([(.822,.014,.323,.006),(.875,.028,.319,.011),(.954,.005,.277,.006)],light,8)
    spindle([(-.822,.016,.036,.016),(-.661,.145,.091,.055),(-.456,.191,.136,.077),
             (-.365,.133,.146,.041)],jade,12)
    for s in SIDES:
        pipe([(s*.183,-.413,.198),(s*.15,-.535,.173),(s*.095,-.625,.158),
              (s*.049,-.708,.131),(0,-.78,.092)],[.008,.016,.017,.014,.004],gold,6)
    bean((0,-.52,.218),(.053,.072,.028),gold,9)
    rod((0,-.75,-.027),(0,.918,-.036),.024,honey)
    for y in (-.533,.03,.376,.693):
        for i in (-1,0,1):
            ring((0,y+i*.02,-.036),.028,.01,red if i else gold,True,10,5)
    # A three-leg bridle hangs from the middle spar and the two shoulder rods.
    ring((0,-.119,-.269),.055,.013,honey,True,16,6)
    for s in SIDES:
        p = (s*.376,.208,wing_z(.376,.208)-.024)
        rod(p,(s*.052,-.119,-.264),.008,light,5)
        rod((0,.36,-.029),p,.015,honey,6)
        bean(p,(.033,.021,.027),wine,8)
        rod((s*.018,.695,-.042),(s*.276,.365,.073),.011,bronze,5)
    rod((0,-.533,-.052),(0,-.122,-.22),.009,light,6)

def letter():
    with at((0,-.156,.247),.11,'X'):
        box((0,0,-.03),(.725,.505,.112),ink,.055)
        box((0,0,.009),(.71,.49,.08),bronze,.036)
        box((0,0,.041),(.681,.455,.058),gold,.032)
        box((0,0,.068),(.636,.422,.043),'ffe5a8',.021)
        for s in SIDES:
            pipe([(s*.302,-.193,.091),(s*.123,-.031,.091),(0,.049,.091)],.008,honey,5)
            for i in range(4):
                x = s*(.145+i*.044)
                rod((x,-.188,.092),(x+s*.018,-.161,.092),.01,red if i%2 else teal,5)
        flap = [(-.312,.176),(-.294,.2),(.294,.2),(.312,.176),(.045,-.065),(-.045,-.065)]
        loft([[(x,y,z) for x,y in flap] for z in (.084,.109)],milk,False)
        pipe([(x,y,.108) for x,y in flap[3:]+flap[:1]],.012,bronze,6)
        with at((0,-.054,.106)):
            turn((0,0,0),[(.123,0),(.136,.016),(.12,.041),(.103,.043)],wine,20)
            turn((0,0,.038),[(.11,0),(.11,.012),(.087,.016)],red,20)
            ring((0,0,.052),.104,.01,gold,False,20,5)
            drop = [(-.009,.103),(-.025,.057),(-.061,.001),(-.064,-.031),
                    (-.044,-.059),(0,-.075),(.041,-.06),(.064,-.028),(.057,.008),(.02,.053)]
            loft([[(x*k,y*k,z) for x,y in drop] for k,z in ((1,.049),(1,.072),(.81,.081))],light,False)
            bean((-.029,-.026,.082),(.012,.022,.006),milk,7)

def create():
    S.begin('MailKite')
    S.axes['MailKite']=(0,0,0)
    with at((0,0,0),PITCH,'X'):
        for s in SIDES:
            section('风羽与竹架'+('.R' if s>0 else '.L'))
            wing(s)
            section('燕尾与绳结'+('.R' if s>0 else '.L'))
            tail(s)
        section('逐羽的风镜与燕首')
        body()
        section('家书与奶滴火漆')
        letter()
    S.finish()
    ob = S.kit['MailKite']
    paint(ob.data)
    starts = list(groups.values())+[len(S.verts)]
    for label,a,b in zip(groups,starts,starts[1:]):
        ob.vertex_groups.new(name=label).add(list(range(a,b)),1,'REPLACE')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    return ob

def studio():
    scene.render.engine='CYCLES'
    scene.cycles.device='CPU'
    scene.cycles.samples=4 if '--draft' in sys.argv else 12
    scene.cycles.max_bounces=2
    scene.cycles.use_denoising=True
    scene.cycles.denoising_use_gpu=False
    scene.cycles.denoiser='OPENIMAGEDENOISE'
    scene.render.threads_mode='FIXED'
    scene.render.threads=3
    scene.view_settings.view_transform='Standard'
    scene.world=bpy.data.worlds.new('晴空')
    bg = scene.world.node_tree.nodes['Background']
    bg.inputs[0].default_value=(.52,.76,.93,1)
    bg.inputs[1].default_value=.86
    bpy.ops.object.light_add(type='SUN',location=(0,0,5))
    sun=bpy.context.object
    sun.rotation_euler=(.79,-.46,-.11)
    sun.data.angle=.22
    sun.data.energy=2.56
    sun.data.color=(1,.89,.75)
    bpy.ops.object.camera_add()
    cam=scene.camera=bpy.context.object
    cam.data.lens=85
    cam.location=(0,-9,2.8)
    cam.rotation_euler=(-cam.location).to_track_quat('-Z','Y').to_euler()
    scene.render.resolution_x=880 if '--draft' in sys.argv else 1440
    scene.render.resolution_y=round(scene.render.resolution_x*.63)
    scene.render.resolution_percentage=100
    scene.render.filepath='//chase.png'
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.region_3d.view_perspective='CAMERA'
            view.shading.color_type='VERTEX'
    bpy.ops.object.select_all(action='DESELECT')
    return cam

def audit(glb):
    report = S.validate_glb(glb,'audit.json')
    raw = glb.read_bytes()
    assert len(raw)<1300000 and report['triangles']<28000
    count = struct.unpack_from('<I',raw,12)[0]
    doc = json.loads(raw[20:20+count])
    buf = memoryview(raw)[28+count:]
    assert not any(doc.get(k) for k in ('animations','skins','images','textures'))
    (node,) = doc['nodes']
    assert node == {'mesh':0,'name':'MailKite'}
    (primitive,) = doc['meshes'][0]['primitives']
    assert primitive.get('mode',4)==4
    mat = doc['materials'][primitive['material']]
    assert mat['doubleSided'] and mat.get('alphaMode','OPAQUE')=='OPAQUE'
    def unpack(index):
        spec = doc['accessors'][index]
        view = doc['bufferViews'][spec['bufferView']]
        start = view.get('byteOffset',0)+spec.get('byteOffset',0)
        fmt = '<'+{'SCALAR':'1','VEC3':'3','VEC4':'4'}[spec['type']]
        fmt += {5123:'H',5125:'I',5126:'f'}[spec['componentType']]
        stride = view.get('byteStride',struct.calcsize(fmt))
        return [struct.unpack_from(fmt,buf,start+i*stride) for i in range(spec['count'])]
    attr = primitive['attributes']
    pos = list(map(V,unpack(attr['POSITION'])))
    idx = [x for x, in unpack(primitive['indices'])]
    assert all(.998 < V(n).length < 1.002 for n in unpack(attr['NORMAL']))
    colors = unpack(attr['COLOR_0'])
    assert all(all(0<=v<=1 for v in c) and (len(c)==3 or c[3]==1) for c in colors)
    min_area = min((pos[b]-pos[a]).cross(pos[c]-pos[a]).length*.5
                   for a,b,c in zip(idx[::3],idx[1::3],idx[2::3]))
    assert min_area > 1e-11, min_area
    knots = [(s*.62,-.60,1.24) for s in SIDES]
    for point in knots:
        assert sum((p-V(point)).length<.068 for p in pos)>=40
    report.update(sha256=hashlib.sha256(raw).hexdigest(),vertices=len(pos),
        min_triangle_area_m2=min_area, double_sided=True, opaque=True,
        color_type=doc['accessors'][attr['COLOR_0']]['type'], ribbon_anchors_gltf=knots)
    (HERE/'audit.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')

if __name__=='__main__':
    ob=create()
    glb=(HERE if '--draft' in sys.argv else HERE.parents[2]/'game'/'assets')/'valley-kite.glb'
    bpy.ops.export_scene.gltf(filepath=str(glb),use_selection=True,export_format='GLB',export_yup=True,
        export_apply=True,export_normals=True,export_all_vertex_colors=True,export_animations=False)
    audit(glb)
    cam=studio()
    if '--draft' not in sys.argv:
        bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'MailKite.blend'),compress=True)
    if '--preview' in sys.argv:
        scene.render.filepath=str(HERE/'chase.png')
        bpy.ops.render.render(write_still=True)
        if '--views' in sys.argv:
            for name,eye,width,height in (
                ('underside',(4,4,-8),940,802),
                ('bank',(-5,-6,5),990,852),
                ('small',(0,-9,2.8),296,188),
                ('night',(0,-9,2.8),440,276)):
                if name=='night':
                    bg=scene.world.node_tree.nodes['Background']
                    bg.inputs[0].default_value=(.024,.047,.123,1)
                    light_obj=next(o for o in scene.objects if o.type=='LIGHT')
                    light_obj.data.energy=1.32
                    light_obj.data.color=(.78,.86,1)
                cam.location=eye
                cam.data.lens=85 if name in ('small','night') else 78
                cam.rotation_euler=(-cam.location).to_track_quat('-Z','Y').to_euler()
                scene.render.resolution_x=width
                scene.render.resolution_y=height
                scene.render.filepath=str(HERE/(name+'.png'))
                bpy.ops.render.render(write_still=True)
