"""花火面包房与蓝瓷窑。Blender 5.2，坐标以 XY 为地面，正面在 -Y。
Run from project root, -- --preview includes gallery renders, -- --draft for fast review.
"""
import sys, json, random, struct
from math import sin, cos, pi, tau, sqrt, hypot, atan2
from pathlib import Path
from mathutils.bvhtree import BVHTree

HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE.parent))
import supper_shapes as S
from supper_shapes import bpy, scene, V, at, loft, turn, plank, pipe, rod, ring, bean

S.OUT = HERE
S.paint.name = '炉火与釉彩 · 手工设色'
GLB = S.ROOT/'game/assets/valley-siller.glb'
O = (0,0,0)
milk, butter, saffron, lit = 'fff1d4', 'ffd890', 'ffb34f', 'ffe879'
wine, brick, clay, ember = '702e39','a44536','d36037','ff8035'
wood, oak, bread, coal = '5c3240','90503b','da8650','342237'
leaf, mint, jade, spruce = '82b64d','84debf','1e9989','17485a'
tin, bronze, copper, brass = '503240','944b31','d27742','ffbc61'
china, shadow, silver = 'fff8e6','90b6c8','c9e5ed'
navy, blue, ai, lake, foam = '172f54','205393','2874bb','28aaca','92e3eb'
sections = {}
draft = '--draft' in sys.argv

def start(name, low):
    global lod, rng
    rng = random.Random(7831)
    lod = low
    name += 'Lod' if low else ''
    S.axes[name] = O
    S.begin(name)
    sections.clear()

def group(name):
    sections[name] = (len(S.verts), len(S.polys))

def wash(k, amp):
    rgba = S.colors[k]
    S.colors[k] = tuple(min(1,rgba[j]*(amp+.08*j*(1-amp))) for j in range(3))+(1,)

def finish():
    S.finish()
    obj = S.kit[S.current]
    me = obj.data
    starts = list(sections.values())+[(len(S.verts),len(S.polys))]
    for i,name in enumerate(sections):
        a,k = starts[i]
        b,l = starts[i+1]
        if b>a:
            obj.vertex_groups.new(name=name).add(list(range(a,b)),1,'REPLACE')
            print('   ',name,sum(len(f)-2 for f in S.polys[k:l]))
    # Ambient occlusion only in contact zones. Don't mute windows for dusk.
    tree = BVHTree.FromPolygons(S.verts,[tuple(p.vertices) for p in me.polygons])
    n = 8 if draft else 28
    rays = [V((cos(i*2.39996)*sqrt(1-z*z),sin(i*2.39996)*sqrt(1-z*z),z))
            for i in range(n) for z in [(i+.5)*2/n-1]]
    for v in me.vertices:
        i = v.index
        r,g,b,_ = S.colors[i]
        if r>.77 and g>.58 and b<.34:
            continue
        p = v.co + .006*v.normal
        occlusion = 0
        for d in rays:
            w = v.normal.dot(d)
            if w>.01:
                dst = tree.ray_cast(p,d,.32)[3]
                if dst is not None:
                    occlusion += w*(1-dst/.32)
        wash(i,(1-min(.51,2.6*occlusion/n))*(.68+.32*min(1,max(0,p.z/.55))))
    me.color_attributes['Paint'].data.foreach_set('color',[u for c in S.colors for u in c])
    me.update()

def block(x,y,z,w,d,h,c):
    plank([(x-w/2,z-h/2),(x+w/2,z-h/2),(x+w/2,z+h/2),(x-w/2,z+h/2)],y,d,c)

def cut(x,y,z,w,d,h,c,a=.05):
    u,v = w/2,h/2
    a = min(a,u*.65,v*.65)
    plank([(x+i,z+j) for i,j in [(-u+a,-v),(u-a,-v),(u,-v+a),(u,v-a),
         (u-a,v),(-u+a,v),(-u,v-a),(-u,-v+a)]],y,d,c)

def lozenge(x,y,z,w,h,c):
    plank([(x-w,z),(x,z+h),(x+w,z),(x,z-h)],y,.024,c)

def button(x,y,z,r,c):
    rod((x,y+.02,z),(x,y-.016,z),r,c,7)

def octagon(profile,c):
    # profile uses the apothem so the decorative planes sit flush.
    with at(O,pi/8):
        turn(O,[(r/cos(pi/8),h) for r,h in profile],c,8,False)

def arch(w,z0,z1,y,d,c,n=12):
    plank([(-w,z0),(w,z0)]+[(w*cos(i*pi/n),z1+w*sin(i*pi/n)) for i in range(n+1)],y,d,c)

def arch_trim(w,z0,z1,y,r,c,n=12):
    pipe([(w,y,z0)]+[(w*cos(i*pi/n),y,z1+w*sin(i*pi/n)) for i in range(n+1)]+[(-w,y,z0)],r,c,6)

def arch_blocks(w,z,y,d,h,colors,n):
    for i in range(n):
        a,b = (i+.032)*pi/n,(i+.968)*pi/n
        v = w+h*(1.29 if i==n//2 else 1)
        plank([(r*cos(q),z+r*sin(q)) for r,q in [(w,a),(v,a),(v,b),(w,b)]],y,
              d+.017*(i%2),colors[i%len(colors)])

def band(x,y,z,r,h,c,n=16):
    turn((x,y,z),[(r,-h/2),(r,h/2)],c,n,True)
    S.smooths[-2:]=[False,False]

def blade(p,a,h,w,c,offset=0):
    with at(p,a,'Y'):
        # raised longitudinal crease on each leaf
        S.add([(0,0,0),(w,0,.41*h),(w*.72,offset*.64,.71*h),(0,offset,h),
               (-w*.75,offset*.55,.68*h),(-w,0,.46*h),(0,-.48*w,.5*h),(0,.27*w,.5*h)],
              [(j,(j+1)%6,6) for j in range(6)]+[((j+1)%6,j,7) for j in range(6)],c,True)
        wash(len(S.verts)-2,1.32)

def flower(x,y,z,r,c):
    for i in range(5):
        blade((x,y,z),i*tau/5,r,r*.36,c,-.02)
    button(x,y-.027,z,r*.26,saffron)

def strands(x,y,z,h,s):
    line = [(x+s*.088*sin(i*1.44),y-.06*sin(i*.69),z-i*h/8) for i in range(9)]
    pipe(line,.018,'3f7145',5)
    for i,(u,v,w) in enumerate(line):
        side = (-1)**i
        blade((u,v,w),side*(2.18+.2*sin(i)),.29-i*.012,.088-i*.005,
              [leaf,'b1d652','52a461','367554'][i%4],-.055)
        if i in (1,3,6): flower(u-.078*s,v-.06,w,.125-i*.006,('ff8673',milk,'ffb1ae')[i%3])

def lamp(x,y,z,c):
    with at((x,y,z)):
        rod((0,0,.28),(0,0,.64),.025,tin,5)
        turn(O,[(.127,-.29),(.226,-.135),(.245,.112),(.147,.28)],lit,8)
        for s in (-1,1):
            turn(O,[(.21,.208*s),(.178,.31*s),(.086,.359*s)],c,8,False)
            if not lod: band(0,0,.218*s,.218,.031,brass,8)
        if not lod:
            for i in range(6):
                with at(O,tau*i/6):
                    pipe([(0,-.169,-.275),(0,-.232,-.128),(0,-.247,.089),(0,-.187,.254)],.014,bronze,4)
            turn(O,[(.067,-.598),(.04,-.428),(.067,-.404),(.046,-.346)],brick,7)

def panes(x,y,z,r):
    with at((x,y,z),scale=r):
        n = 14 if lod else 22
        for depth,rad,c in [(0,1.12,wood),(-.066,1.036,jade),(-.117,.827,lit)]:
            rod((0,depth+.088,0),(0,depth,0),rad,c,n)
        for i in range(2):
            with at(O,i*pi/2,'Y'): block(0,-.145,0,.083,.076,1.64,spruce)
        if lod: return
        for rad,w,y0,c in [(1.046,.044,-.099,brass),(.94,.084,-.095,mint)]:
            ring((0,y0,0),rad,w,c,True,20,5)
        for i in range(4):
            with at(O,i*pi/2,'Y'):
                if r<.8:
                    lozenge(0,-.193,.947,.089,.104,brass)
                    continue
                pipe([(-.376,-.176,.708),(-.31,-.176,.496),(0,-.176,.297),
                      (.31,-.176,.496),(.376,-.176,.708)],.033,jade,5)
                button(0,-.198,.356,.047,brass)
                lozenge(0,-.203,.94,.097,.123,bronze)
                button(0,-.224,.94,.051,milk)
        lozenge(0,-.174,0,.235,.235,spruce)
        lozenge(0,-.194,0,.174,.174,brass)
        button(0,-.227,0,.079,milk)

def door(c,trim):
    arch(.88,-.12,1.57,-2.8,.08,coal,10)
    if lod:
        arch(.78,-.08,1.57,-2.855,.06,c,8)
        return
    for i in range(9):
        x = (i-4)*.177
        a,b = x-.084,x+.084
        top=lambda t:1.57+sqrt(.81**2-t*t)
        plank([(a,.045),(b,.045),(b,top(b)),(a,top(a))],-2.856,.066,c if i%3 else trim)
    arch_trim(.838,.023,1.57,-2.915,.082,trim)
    arch_trim(.733,.083,1.57,-2.909,.02,brass)
    block(0,-2.852,.038,1.92,.413,.14,shadow)
    for x in (-.58,.58):
        for z in (.38,1.18):
            cut(x,-2.927,z,.412,.056,.097,tin)
            for s in (-1,1): button(x+s*.112,-2.967,z,.024,brass)
    lozenge(.19,-2.934,.882,.139,.221,brass)
    ring((.19,-3.01,.801),.084,.019,brass,True,12,5)
    button(.19,-2.996,.89,.055,tin)

def base(warm):
    a,b,c,d = (wood,bread,oak,'ffd293') if warm else (navy,silver,shadow,china)
    # Eight shallow shop bays framed by continuous corner piers.
    octagon([(2.89,-1),(2.89,.18),(2.84,.25)],a)
    octagon([(2.769,.14),(2.769,3.39)],d)
    octagon([(2.855,2.68),(2.9,2.8),(2.93,3.12)],a)
    for i in range(8):
        with at(O,i*pi/4):
            block(1.127,-2.775,1.514,.186,.226,2.875,c if warm else a)
            if lod: continue
            for z,h,w,col in [(.4,.544,.234,a),(.691,.066,.235,b),(2.497,.17,.235,a),(2.594,.056,.23,b)]:
                block(1.121,-2.779,z,w,w,h,col)
            for j in range(2 if warm else 3):
                for k in range(4):
                    x = (k-1.5)*.555
                    if (i==0 or (warm and i==4)) and abs(x)<.9: continue
                    block(x,-2.798,.315*j+.228,.538,.114,.302,
                        rng.choice([bread,'c86743','dc8953','e9a660'] if warm else
                                   ['8198ab','a2b7bb','9daebe','b2c4c5']))
            block(0,-2.815,2.722,2.32,.161,.084,b)
            for s in (-1,1):
                rod((s*1.065,-2.8,2.325),(s*1.218,-3.38,3.056),.081,c,6)
                button(s*1.065,-2.924,2.443,.048,b)
            if i:
                for j in range(5):
                    lozenge((j-2)*.373,-2.933,2.902,.092,.074,b)




def patisserie():
    arch(.958,.76,1.605,-2.798,.073,wood)
    arch(.863,.827,1.605,-2.851,.054,'ffb855')
    if lod:
        block(0,-2.857,.777,1.938,.366,.18,oak)
        for z in (1.302,1.803):
            block(0,-2.917,z,1.73,.271,.11,oak)
        return
    arch_trim(.927,.762,1.605,-2.901,.074,brick)
    arch_trim(.822,.757,1.605,-2.897,.032,butter)
    for x in (-.854,.854): block(x,-2.936,1.267,.082,.121,1.26,oak)
    for z in (.828,1.325,1.823):
        cut(0,-2.922,z,1.891,.345,.094,oak)
        block(0,-3.099,z+.009,1.743,.028,.033,brass)
        cut(0,-2.965,z+.078,1.483,.26,.064,bronze)
    # Sliced country loaves with bright slashed crust, cream buns, and jars.
    for i in range(3):
        x = (i-1)*.494
        bean((x,-2.968,1.035),(.221,.129,.143),bread,8)
        for j in (-1,0,1):
            u = x+j*.094
            blade((u-.045,-3.08,1.018-abs(j)*.022),.426,.149,.029,butter,.05)
        for s in (-1,1):
            u = x+s*.112
            bean((u,-2.978,1.532),(.115,.099,.112),butter,6)
            bean((u,-2.984,1.613),(.064,.066,.044),wine,5)
        with at((x*.82,-2.95,1.928)):
            turn(O,[(.09,0),(.115,.044),(.114,.169),(.076,.201)],['d34443',ember,'ba4461'][i],8)
            band(0,0,.124,.118,.076,milk,8)
            lozenge(0,-.122,.124,.039,.048,brick)
            turn(O,[(.134,.185),(.099,.247),(.087,.26)],milk,8,False)
            band(0,0,.232,.115,.019,jade,8)
    for s in (-1,1):
        rod((s*.707,-2.828,.541),(s*.707,-3.026,.828),.055,wood,5)
    cut(0,-2.915,.491,1.067,.109,.283,jade)
    for s in (-1,1):
        blade((s*.082,-2.986,.438),s*1.252,.354,.069,butter)
    lozenge(0,-3,.489,.092,.113,milk)

def firebox(warm):
    arch(.956,.092,1.179,-2.799,.091,coal)
    arch(.753,.214,1.159,-2.845,.05,'cc4730')
    arch(.669,.247,1.147,-2.884,.046,'ff9a35')
    arch(.622,.263,1.139,-2.915,.032,lit)
    if lod: return
    arch_trim(.73,.158,1.163,-2.935,.068,tin)
    arch_blocks(.804,1.157,-2.868,.216,.219,
                (bread,brick,'eb9753') if warm else (shadow,silver,china),13)
    for s in (-1,1):
        for j in range(4):
            cut(.918*s,-2.871,.271*j+.199,.254,.193,.256,(brick,bread)[j%2] if warm else shadow,.025)
    for j in range(-4,5):
        x = j*.144
        block(x,-2.973,.83,.04,.067,1.11,tin)
        blade((x,-2.994,1.357),0,.167-.012*abs(j),.063,bronze)
    for z in (.37,1.217):
        block(0,-2.987,z,1.499,.059,.083,tin)
        for x in (-.568,0,.568): button(x,-3.036,z,.039,copper)
    cut(0,-2.909,.177,1.728,.343,.19,bronze if warm else navy)
    for i in range(6):
        lozenge((i-2.5)*.251,-3.088,.179,.076,.051,brass)
    cut(0,-2.884,2.341,1.421,.105,.141,tin)
    for s in (-1,1):
        for i in range(3):
            u = s*(.151+i*.201)
            blade((u,-2.961,2.339),s*.558,.296-.055*i,.069,ember if warm else lake)

def loaf_ground():
    group('八角地基与栗木梁')
    base(True)
    group('花火门楣 · 面包架与果酱')
    door(jade,spruce)
    panes(0,-2.914,1.733,.432)
    if not lod:
        arch_blocks(.938,1.565,-2.854,.212,.146,(bread,brick,'e68955'),13)
        for s in (-1,1):
            lamp(s*.939,-3.253,2.844,brick)
    for i in (-1,1):
        with at(O,i*pi/4):
            patisserie()
    group('后院烤炉 · 釉窗花枝')
    with at(O,pi): firebox(True)
    for i in (-2,2,-3,3):
        with at(O,i*pi/4):
            panes(0,-2.875,1.703,.713)
            if lod: continue
            cut(0,-2.91,.902,1.823,.337,.156,oak)
            for s in (-1,1):
                rod((s*.68,-2.838,.643),(s*.68,-3.009,.876),.052,wood,6)
                if abs(i)==2:
                    strands(.889*s,-2.951,2.675,.932,s)
                else:
                    for j in range(3):
                        u = .624*s+s*(j-1)*.123
                        blade((u,-3.008,.94),s*(j-1)*.652,.323,.085,leaf)
                    flower(s*.671,-3.054,1.128,.131,'ff7968')

def skirt():
    # Striped café valance above the counter.
    c = wood
    h = 3.851
    octagon([(2.84,2.994),(3.526,3.054),(3.611,3.149),(2.526,h)],c)
    octagon([(3.554,3.061),(3.619,3.123),(3.61,3.169)],brass)
    if lod:
        octagon([(3.687,3.165),(2.601,h+.025)],'cf573c')
        for j in range(8):
            with at(O,j*pi/4):
                for s in (-1,1):
                    loft([[(s*r*t,-r,z+v) for t,v in ((.106,0),(.184,0),(.184,-.062),(.106,-.062))]
                          for r,z in [(3.709,3.204),(2.604,h+.069)]],milk,False)
        return
    for j in range(8):
        with at(O,pi*j/4):
            for i in range(9):
                # Each tongue has a rounded drip, lateral reveal and painted rolled edge.
                k = i-4
                c = [brick,'d85040',brick,milk][i%4]
                rows=[]
                for u in (-.99,0,.99):
                    t = (k+u/2)*2/9
                    def p(r,z):
                        return (r*t*.4142136,-r,z+.155*t**4)
                    dr = .055*(1-abs(u))
                    rows.append([p(3.694+dr,3.157-dr),p(3.69+dr,3.236-dr),
                               p(3.25,3.236+(h-3.23)*.305+dr),
                               p(2.51,h+.089),p(2.48,h-.163),p(3.24,3.123+(h-3.23)*.305)])
                first=len(S.verts)
                loft(rows,c,True)
                for k0 in range(18): wash(first+k0,[.75,1.26,1.08,.72,.56,.57][k0%6])
            pipe([(1.048,-2.51,h+.248),(1.349,-3.255,3.42+(h-3.23)*.305),
                  (1.533,-3.696,3.394)],.067,copper,7)
            button(1.537,-3.724,3.392,.078,brass)

def corn(x,y,z,s,a):
    # Paired kernels around a bent backbone. Wheat is readable from either side.
    with at((x,y,z),a,'Y',s):
        pipe([(0,0,0),(-.055,0,.48),(.02,0,1.167),(.104,0,1.72)],.034,brass,5)
        for i in range(4):
            for sign in (-1,1):
                blade((-.052+i*.033,-.026,.436+i*.243),sign*.698,.48-i*.029,.116,
                      butter if sign<0 else saffron)
        blade((.076,-.024,1.412),.129,.442,.113,butter)
        for sign in (-1,1):
            blade((0,0,0),sign*.839,.672,.115,jade)

def loaf_sign():
    # Curved honey bread sign in its own layered outline.
    shape=[(-.9,-.08),(-.875,.127),(-.66,.324),(-.282,.458),(.176,.479),(.61,.351),
           (.907,.111),(.969,-.114),(.81,-.322),(.246,-.448),(-.51,-.408),(-.811,-.293)]
    for s,y,d,c in [(1.181,-.016,.186,wood),(1.108,-.127,.062,brass),(1,-.181,.066,bread)]:
        plank([(u*s,v*s) for u,v in shape],y,d,c)
    for j in (-1,0,1):
        with at((j*.42,-.224,.145-.044*j*j),.537,'Y'):
            cut(0,0,0,.141,.033,.527-.109*abs(j),butter,.092)
    for j in (-1,0,1):
        lozenge(.348*j,-.234,-.263,.061,.041,brick)

def loaf_roof():
    group('上层 · 奶油山墙与海棠花窗')
    octagon([(2.679,3.422),(2.684,4.625)],'fec88c')
    for j in range(8):
        with at(O,j*pi/4):
            block(1.088,-2.664,4.128,.163,.176,1.111,wood)
            if not lod:
                block(0,-2.708,3.929,2.28,.14,.127,oak)
                for s in (-1,1):
                    rod((s*1.065,-2.72,4.573),(s*.295,-2.72,3.923),.06,oak,5)
                lozenge(0,-2.755,4.294,.186,.254,jade)
                lozenge(0,-2.779,4.294,.103,.155,milk)
    def slope(t):
        return 3.348*t,8.872-5.903*t+1.632*t*t
    outline=[(-2.714,4.412),(2.714,4.412)]
    outline += [slope(i/10) for i in range(8,-1,-1)]
    outline += [(-slope(i/10)[0],slope(i/10)[1]) for i in range(1,9)]
    plank([(x,z-.204 if z>4.5 else z) for x,z in outline],0,4.72,'ffe0a5')
    for j in (0,1):
        with at(O,j*pi):
            # Projecting gable frames
            block(0,-2.488,4.648,5.289,.318,.242,wood)
            block(0,-2.599,4.51,5.333,.208,.068,brass)
            block(0,-2.391,7.576,.217,.168,2.164,wood)
            for s in (-1,1):
                rod((s*2.491,-2.352,4.62),(s*1.95,-1.775,3.701),.136,wood,6)
                rod((s*1.944,-2.451,4.695),(s*.943,-2.451,6.902),.096,oak,6)
                if not lod:
                    rod((s*.074,-2.452,7.28),(s*.705,-2.452,7.52),.088,wood,5)
            panes(0,-2.546,5.91,1.008)
            if not j:
                for s in (-1,1): corn(s*.826,-2.957,4.589,.943,s*.645)
                with at((0,-2.924,4.706)): loaf_sign()
            elif not lod:
                for s in (-1,1): corn(s*.976,-2.837,4.57,.738,s*.782)
                cut(0,-2.766,4.691,3.017,.558,.16,oak)
            if not lod:
                for s in (-1,1):
                    strands(s*1.451,-2.983,4.903,1.062,s)
                    flower(s*1.341,-3.011,4.719,.178,'ffa2a2')
    group('勾边檐瓦与脊饰')
    for s in (-1,1):
        def p(t,y,dz=0):
            x,z=slope(t)
            return (s*x,y,z+dz+.157*(y/2.737)**4)
        rows = [[p(i/10,-2.712,-.154),p(i/10,2.712,-.154),p(i/10,2.712,-.323),p(i/10,-2.712,-.323)] for i in range(11)]
        loft(rows,'b64439' if lod else wine,False)
        for j in (-1,1):
            pipe([p(i/10,j*2.727,-.028) for i in range(11)],.154,wood,7)
            if not lod:
                pipe([p(i/10,j*2.824,.035) for i in range(11)],.066,butter,6)
                for k in range(1,11):
                    x,y,z = p(k/10,j*2.876,-.046)
                    button(x,y,z,.046,brass)
        if not lod:
            for i in range(9):
                for j in range(11):
                    rows=[]
                    for u in (-.99,0,.99):
                        y = (j-5+u*.5)*.48
                        t = (i+1)/9
                        dr = .017*(1-abs(u))
                        rows.append([p(t-.123,y,.017),p(t-.065,y,.047+dr),p(t+dr,y,.117+dr),
                                     p(t+dr,y,.026),p(t-.061,y,-.061),p(t-.123,y,-.054)])
                    first=len(S.verts)
                    loft(rows,rng.choice(['b44238','ce5038','ce5038','db6442','ce5837','e06543']),True)
                    for k in range(18):
                        wash(first+k,[.49,1.01,1.35,.65,.48,.46][k%6]*(1.12 if 6<=k<12 else .84))
        rod((s*3.346,-2.766,4.512),(s*3.346,2.766,4.512),.143,copper,8)
    rod((0,-2.841,8.986),(0,2.841,8.986),.21,bronze,10)
    for j in (-1,1):
        with at(O,pi if j<0 else 0):
            rod((0,-2.96,8.97),(0,-2.592,8.97),.26,brass,8)
            blade((0,-2.803,9.078),0,.649,.188,jade,.111)
            if not lod:
                for s in (-1,1):
                    blade((0,-2.803,9.078),s*.792,.481,.118,mint,.069)
                button(0,-2.977,8.976,.159,jade)
                lozenge(0,-3.012,8.976,.098,.108,lit)
                for k in range(6):
                    rod((0,-.467*k-.06,8.986),(0,-.467*k+.03,8.986),.234,clay,8)


def chimney():
    group('蜜糖砖与长铜烟道')
    with at((1.88,.48,0)):
        n=10 if lod else 16
        turn(O,[(.972,4.648),(.85,7.651),(.682,8.167),(.637,9.345)],brick,n,False)
        if not lod:
            # Offset courses with chamfered corners. Fired highlights face upward.
            for j in range(8):
                z = 7.103+.252*j
                r = .672+min(.222,max(0,8.167-z)*.4)
                for i in range(10):
                    with at(O,tau*(i+.5*(j%2))/10):
                        block(0,-r+.02,z,r*.621,.097,.239,rng.choice([brick,'b34c32','d67648','da8352']))
        if not lod:
            band(0,0,6.779,.909,.121,tin,16)
            band(0,0,6.815,.916,.052,brass,16)
            for j in range(4):
                for i in range(10):
                    with at(O,tau*(i+.5*(j%2))/10):
                        block(0,-.852,5.835+.257*j,.537,.122,.244,
                              rng.choice(['bc553b','c5774b','db8456','b45239']))
        for h,r in [(7.591,.869),(9.093,.773)]:
            turn((0,0,h),[(r-.126,-.184),(r,-.063),(r,.082),(r-.13,.17)],tin,n,False)
            band(0,0,h,r+.022,.069,brass,n)
        turn(O,[(.66,9.112),(.77,9.244),(.706,9.489),(.484,9.765),(.435,10.721),(.682,11.326)],copper,n)
        for h,r,c in [(9.301,.804,brass),(9.784,.519,bronze),(10.546,.491,brass),(11.25,.693,bronze)]:
            band(0,0,h,r,.114,c,n)
        turn(O,[(.639,11.295),(.783,11.359),(.789,11.491),(.73,11.52),(.57,11.517),(.546,11.316)],brass,n,False)
        band(0,0,11.401,.561,.049,coal,n)
        if lod:
            for s in (-1,1):
                pipe([(s*.392,0,9.83),(s*.836,0,9.904),(s*.932,0,10.31),
                      (s*.836,0,10.473),(s*.432,0,10.407)],.082,bronze,5)
        if not lod:
            for i in range(8):
                with at(O,i*pi/4):
                    lozenge(0,-.481,10.127,.112,.218,brass)
                    lozenge(0,-.512,10.127,.053,.132,spruce)
                    button(0,-.815,9.304,.041,milk)
                    blade((0,-.526,10.698),0,.505,.104,jade,-.165)
            for s in (-1,1):
                pipe([(s*.388,0,9.83),(s*.77,0,9.888),(s*.92,0,10.046),(s*.932,0,10.31),
                      (s*.836,0,10.473),(s*.659,0,10.49),(s*.492,0,10.407)],.077,bronze,8)
                band(s*.932,0,10.19,.106,.105,brass,8)
    # Short second stack feeds the left eave of the bakehouse.
    with at((-2.415,.912,0)):
        turn(O,[(.393,4.91),(.378,6.074),(.225,6.431),(.219,7.264),(.334,7.589)],copper,10)
        for z,r in [(6.093,.411),(6.451,.266),(7.206,.258),(7.626,.379)]:
            band(0,0,z,r,.119,bronze,10)
        band(0,0,7.697,.299,.032,coal,10)

def bakery(low):
    start('LoafHall',low)
    loaf_ground()
    group('奶油篷布')
    skirt()
    loaf_roof()
    chimney()
    finish()



def vase(x,y,z,s,palette):
    c,d = [(china,blue),(ai,foam),(jade,butter),('71c0c1',navy)][palette]
    with at((x,y,z),scale=s):
        turn(O,[(.125,0),(.162,.049),(.213,.232),(.188,.309),(.09,.394),(.089,.469),
                (.129,.474),(.13,.512),(.088,.515),(.079,.457)],c,10)
        band(0,0,.455,.078,.027,navy,10)
        band(0,0,.107,.188,.039,d,10)
        band(0,0,.496,.136,.022,d,10)
        for i in range(3):
            with at(O,(i-1)*.628):
                lozenge(0,-.207,.234,.048,.086,d)

def kiln_shelf(k):
    arch(.997,.681,1.497,-2.788,.093,navy)
    arch(.879,.731,1.497,-2.848,.064,'32608a')
    if lod:
        block(0,-2.934,.718,1.916,.328,.187,shadow)
        turn((0,-2.919,.781),[(.151,0),(.236,.352),(.12,.568)],china,6)
        return
    arch_blocks(.871,1.506,-2.873,.172,.184,(china,shadow,silver),11)
    for s in (-1,1):
        for j in range(3):
            cut(.942*s,-2.89,1.346-j*.249,.187,.148,.237,silver,.032)
        block(.836*s,-2.894,1.109,.069,.133,.981,bronze)
        block(.779*s,-2.929,1.514,.293,.173,.084,brass)
    for z in (.74,1.449):
        cut(0,-2.917,z,1.859,.323,.12,navy)
        block(0,-3.091,z+.016,1.809,.024,.032,silver)
    for i in range(3):
        vase((i-1)*.487,-2.938,.798,1.15-.17*((i+k)%3),(i+k)%4)
    vase(.236,-2.947,1.507,1.261,k)
    vase(-.289,-2.947,1.507,.838,(k+1)%4)
    for s in (-1,1):
        rod((s*.692,-2.811,.479),(s*.692,-3.053,.739),.071,shadow,5)
    lozenge(0,-2.917,.421,.269,.179,navy)
    lozenge(0,-2.946,.421,.19,.127,foam)

def kiln_ground():
    group('水乡窑基 · 银砂石柱')
    base(False)
    group('瓷作间 · 对开门与龛架')
    door('27698c',navy)
    if not lod:
        arch_blocks(.909,1.567,-2.868,.209,.159,(silver,china,'77afc4'),13)
        for s in (-1,1):
            lamp(s*.939,-3.253,2.844,blue)
            for z in (.724,1.129): lozenge(s*.492,-2.923,z,.071,.112,silver)
    for i in (-1,1):
        with at(O,i*pi/4):
            kiln_shelf(0 if i==1 else 1)
    group('背炉 · 护栏与月白石花格')
    with at(O,pi): firebox(False)
    for j in (-3,-2,0,2,3):
        with at(O,pi*j/4):
            with at((0,-2.929,1.669),scale=.537 if j==0 else .852):
                # Onion-shaped fanlight in a cobalt stone surround.
                shape = [(0,-.89),(.442,-.511),(.724,-.239),(.693,.241),(.396,.507),
                         (0,.913),(-.396,.507),(-.693,.241),(-.724,-.239),(-.442,-.511)]
                for s,y,c in [(1.189,.073,navy),(1.054,.016,lake),(.947,-.026,lit)]:
                    plank([(s*u,s*v) for u,v in shape],y,.061,c)
                if not lod:
                    pipe([(u,-.081,v) for u,v in shape],.042,china,5,True)
                    for s in (-1,1):
                        pipe([(.52*s,-.09,-.366),(.266*s,-.09,.008),(.437*s,-.09,.436)],.048,blue,5)
                        pipe([(0,-.09,.839),(s*.26,-.09,.019),(0,-.09,-.844)],.042,navy,5)
                    lozenge(0,-.126,0,.241,.267,lake)
                    lozenge(0,-.151,0,.131,.164,china)
                    block(0,-.089,0,1.353,.074,.077,navy)
            if j and not lod:
                cut(0,-2.884,.753,1.831,.241,.109,navy)
                for s in (-1,1):
                    pipe([(s*.814,-2.849,.754),(s*.814,-2.849,2.083),
                          (s*.752,-2.858,2.389),(s*.529,-2.868,2.645)],.067,copper,7)
                    for z in (.884,1.938):
                        band(s*.814,-2.849,z,.099,.094,bronze,8)
                        button(s*.814,-2.973,z,.048,brass)
                for i in range(-2,3): lozenge(i*.328,-2.901,.449,.117,.164,blue if i%2 else silver)

def kiln_eaves():
    group('飞檐 · 四道钴釉鱼鳞瓦')
    # Sloped trapezoids interlock in four courses. The hip curves upward at each corner.
    def panel(j,t,u,dy=0,dz=0):
        r = 3.784-1.619*t+dy
        return (u*r*.414214,-r,3.146+1.128*t+.917*t*t+dz+(.42-.28*t)*u**4)
    octagon([(2.806,2.997),(3.439,3.018),(3.561,3.147)],navy)
    for j in range(8):
        with at(O,j*pi/4):
            def e(t,u,dr=0,dz=0):
                return panel(j,t,u,dr,dz)
            # Four underside sections form a single curved eave line.
            depth = 1 if lod else 2
            for k in range(-depth,depth):
                rows=[]
                for i in range(2*depth+1):
                    u,v,t=k/depth,(k+1)/depth,i/(2*depth)
                    rows.append([e(t,u),e(t,v),e(t,v,-.064,-.153),e(t,u,-.064,-.153)])
                loft(rows,ai if lod else navy,True)
            pipe([e(t,1,.031,.084) for t in (0,.25,.5,.75,1)],.094,lake if lod else ai,6)
            pipe([e(0,u,.017,-.022) for u in (-1,-.5,0,.5,1)],.065,silver,6)
            if lod:
                pipe([e(0,1,.032,.073),e(-.025,1,.126,.298),e(.025,1,.125,.48)],.091,brass,4)
                continue
            pipe([e(t,1,.022,.171) for t in (0,.25,.5,.75,1)],.035,china,5)
            # upward horn on hip
            pipe([e(.186,1,.029,.146),e(0,1,.082,.164),e(-.035,1,.126,.323),
                  e(-.018,1,.151,.47),e(.027,1,.107,.502)],[.106,.124,.101,.074,.039],brass,7)
            for course in range(4):
                n = (9,8,7,6)[course]
                for i in range(n):
                    k = i-(n-1)/2
                    rows=[]
                    for edge in (-.99,0,.99):
                        u = (k+edge/2)*2/n
                        t = course/4
                        lip = .055*(1-abs(edge))
                        rows.append([e(t,u,.074+lip,.01-lip*.65),e(t,u,.081+lip,.092-lip*.42),
                                     e(t+.149,u,.032,.085+lip),e(t+.267,u,.011,.051),
                                     e(t+.267,u,-.063,-.082),e(t+.142,u,-.061,-.042)])
                    start0 = len(S.verts)
                    loft(rows,rng.choice([blue,'1f639e','2563ba',ai,'218ec2','3078bc']),True)
                    for l in range(18):
                        wash(start0+l,[.79,1.51,1.092,.55,.59,.72][l%6]*(1.15 if 6<=l<12 else .83))
                    if course==0:
                        u = 2*k/n
                        with at(e(.025,u,.112,.1),-.726,'X'):
                            lozenge(0,-.01,0,.054,.115,foam if i%2 else china)
            if j in (1,2,5,6):
                lamp(1.464,-3.574,2.956,navy)

def wave_frieze(z,r):
    # Flowing silver foam and painted wave crests on the kiln drum.
    for j in range(8):
        with at(O,j*pi/4):
            def point(t,h,y=0):
                a = (t-.5)*pi/4
                return ((r+y)*sin(a),-(r+y)*cos(a),z+h)
            pipe([point(i/10,.127*sin(i*pi/5)) for i in range(11)],.039,silver,5)
            pipe([point(.56,-.023),point(.614,.14),point(.741,.217),point(.81,.18),
                  point(.842,.094),point(.802,.017),point(.741,.031)],.033,foam,5)
            blade(point(.329,-.174,.02),.866,.229,.066,china)
            blade(point(.162,-.139,.02),-.438,.207,.051,foam)

def fish():
    # A carp sign, hand cut from porcelain and edged with an inlaid gold line.
    outline = [(-1.147,.08),(-.888,.304),(-.442,.43),(-.048,.41),(.356,.291),(.804,.062),
               (1.017,.308),(1.469,.502),(1.29,.147),(1.14,-.029),(1.488,-.438),
               (1.093,-.363),(.807,-.196),(.509,-.238),(.072,-.424),(-.539,-.412),(-.988,-.226)]
    for s,y,c in [(1.119,.083,navy),(1.052,-.027,brass),(1,-.099,china)]:
        plank([(u*s,v*s) for u,v in outline],y,.097,c)
    button(-.733,-.171,.096,.131,blue)
    button(-.718,-.201,.11,.069,navy)
    if lod:
        for i in range(3):
            lozenge(-.062+i*.231,-.159,.007,.101,.091,lake)
    if not lod:
        button(-.751,-.228,.143,.031,china)
        for i in range(3):
            for j in (-1,1):
                with at((-.209+.31*i,-.159,.135*j)):
                    blade(O,1.539,.287-i*.039,.092-.017*i,lake if j==1 else ai)
        pipe([(-.537,-.163,.393),(-.391,-.176,.143),(-.429,-.169,-.177),
              (-.621,-.174,-.336)],.038,blue,5)
        blade((1,-.168,.041),.82,.402,.082,blue)
        blade((.972,-.167,-.1),2.077,.379,.079,lake)
        blade((-.294,-.067,.318),1.178,.776,.191,lake)
        blade((-.234,-.162,-.232),2.413,.503,.154,copper)
        for i in range(2): button(-1.304-.21*i,-.02,.248+i*.214,.093-.029*i,foam)

def kiln_top():
    group('窑鼓 · 水波纹与游鱼幌')
    n=12 if lod else 32
    turn(O,[(2.482,4.37),(2.474,5.673),(2.26,5.871),(2.239,6.644)],china,n)
    band(0,0,5.303,2.492,.599,blue,n)
    for z in (4.991,5.631): band(0,0,z,2.53,.095,silver,n)
    if not lod: wave_frieze(5.278,2.496)
    for i in range(8):
        with at(O,i*pi/4):
            if not i or i==4:
                with at((-.104,-2.851,5.434),-.137,'Y'):
                    fish()
                for s in (-1,1):
                    rod((s*.768,-2.832,5.539),(s*.768,-2.832,6.211),.024,bronze,5)
                continue
            if lod: continue
            for s in (-1,1):
                with at(O,s*.184):
                    arch(.189,5.651,5.839,-2.383,.086,navy,6)
                    arch(.107,5.668,5.837,-2.447,.057,lit,5)
    group('覆斗瓦座与荷瓣')
    turn(O,[(2.329,5.888),(3.082,6.004),(3.146,6.174),(2.07,6.718),(1.91,6.855)],navy,n,False)
    band(0,0,6.116,3.183,.167,blue,n)
    band(0,0,6.023,3.131,.055,brass,n)
    if lod:
        turn(O,[(3.201,6.184),(1.94,6.952)],ai,n)
    else:
        for i in range(32):
            with at(O,i*pi/16):
                rows=[]
                for t in (-.99,0,.99):
                    dr=.092*(1-abs(t))
                    rows.append([(.313*t,-3.147-dr,6.167-dr*.5),(.313*t,-3.174-dr,6.263-dr*.59),
                                 (.252*t,-2.618,6.517+dr),(.195*t,-1.841,6.973),
                                 (.186*t,-1.831,6.808),(.252*t,-2.596,6.36)])
                loft(rows,ai if i%2 else '2478a6',True)
                pipe([(.291,-3.151,6.251),(.251,-2.619,6.563),(.18,-1.849,6.971)],.033,foam,5)
                lozenge(0,-3.238,6.149,.073,.091,silver)
    group('白釉长颈窑 · 画青花')
    # Larger silhouette inspired by a double-eared water jug. Coiled copper handles
    # link the neck to the lower flues; the top opening is clear for smoke.
    turn(O,[(1.942,6.48),(2.01,6.991),(1.983,7.523),(1.841,7.998),
            (1.579,8.318),(1.117,8.652),(.945,9.09),(.951,9.759),(1.125,10.004)],china,n)
    for z,r,h,c in [(6.923,2.044,.185,blue),(7.036,2.031,.044,lake),
                    (7.88,1.907,.082,blue),(8.01,1.862,.047,lake),
                    (8.924,1.092,.164,blue),(9.104,.994,.058,lake),(9.71,1.012,.117,blue)]:
        band(0,0,z,r,h,c,n)
    if lod:
        for i in range(12):
            with at(O,i*pi/6):
                lozenge(0,-2.015,7.407,.266,.344,blue)
    if not lod:
        for i in range(16):
            with at(O,i*pi/8):
                # Inked lotus buds with broad, swept shoulder leaves.
                blade((0,-2.039,7.052),0,.684,.21,blue,.033)
                blade((0,-2.073,7.136),0,.467,.123,foam,.023)
                blade((0,-2.109,7.198),0,.285,.069,china,.017)
                for s in (-1,1):
                    blade((s*.047,-2.042,7.049),s*.692,.438,.091,ai,.044)
                with at((0,-1.871,8.031),-.824,'X'):
                    # Local Z is rotated toward +Y.
                    blade(O,0,.876,.198,blue,-.012)
                    blade((0,-.043,.024),0,.641,.118,china,-.012)
                lozenge(0,-.978,9.413,.153,.203,ai)
                lozenge(0,-1.001,9.417,.077,.115,china)
    group('回流铜管 · 束环与双耳')
    for s in (-1,1):
        with at(O,pi if s<0 else 0):
            pipe([(1.69,0,7.292),(2.216,0,7.392),(2.677,0,7.719),(2.98,0,8.212),
                  (2.99,0,8.773),(2.8,0,9.318),(2.44,0,9.677),(2.003,0,9.776),
                  (1.644,0,9.652),(1.391,0,9.382),(1.08,0,9.286),(.912,0,9.272)],.193,copper,7 if lod else 12)
            if not lod:
                pipe([(1.938,0,7.583),(2.319,0,7.776),(2.5,0,8.042),(2.53,0,8.338),
                      (2.401,0,8.616),(2.182,0,8.689),(2.005,0,8.596),(1.943,0,8.403)],.076,brass,7)
                for z,r in [(8.364,.233),(8.669,.233)]:
                    band(2.987,0,z,r,.139,bronze,10)
                    band(2.987,0,z+.031,r+.009,.039,brass,10)
                with at((2.474,0,9.641),-1.069,'Y'):
                    band(0,0,.014,.223,.149,bronze,12)
                    for z in (-.069,.074): band(0,0,z,.236,.034,brass,12)
                with at((1.659,0,9.658),.964,'Y'):
                    band(0,0,.014,.217,.137,brass,12)
                with at((2.227,0,7.396),1.079,'Y'):
                    band(0,0,.013,.247,.157,brass,10)
                for y in (-.207,.207):
                    lozenge(2.983,y,8.538,.145,.169,brass)
                    lozenge(2.986,y*1.148,8.538,.076,.107,lake)
                pipe([(1.179,0,9.287),(1.363,0,8.974),(1.521,0,8.723),(1.578,0,8.248)],.098,bronze,7)
    group('天青窑冠 · 火孔与窑口')
    turn(O,[(1.064,9.851),(1.426,10.052),(1.485,10.214),(1.207,10.339),(.813,10.395),
            (.793,11.234),(.682,11.493),(.68,12.051)],navy,n)
    for z,r,h,c in [(9.864,1.091,.096,brass),(10.104,1.497,.111,ai),(10.224,1.504,.056,foam),
                    (10.376,1.092,.125,copper),(11.08,.993,.098,brass)]:
        band(0,0,z,r,h,c,n)
    for i in range(10):
        with at(O,i*pi/5):
            arch(.157,10.422,10.798,-.812,.049,lit,5)
            if not lod:
                arch_trim(.176,10.407,10.798,-.859,.035,silver,6)
    turn(O,[(1.094,11.046),(1.47,11.183),(1.511,11.287),(1.107,11.418),
            (.814,11.68),(.701,11.87)],blue,n)
    band(0,0,11.273,1.503,.062,foam,n)
    if not lod:
        for i in range(14):
            with at(O,tau*i/14):
                pipe([(0,-1.5,11.312),(0,-1.119,11.457),(0,-.82,11.692),(0,-.703,11.895)],.038,silver,5)
    turn(O,[(.711,11.837),(.842,11.978),(.852,12.101),(.774,12.16),(.553,12.134),(.527,11.985)],brass,n,False)
    band(0,0,12.081,.556,.023,coal,n)

def kiln(low):
    start('BlueKiln',low)
    kiln_ground()
    kiln_eaves()
    kiln_top()
    finish()

def export():
    bpy.context.preferences.filepaths.save_version=0
    for make in (bakery,kiln):
        for low in (False,True): make(low)
    for ob in S.kit.values(): ob.select_set(True)
    path = HERE/'draft.glb' if draft else GLB
    bpy.ops.export_scene.gltf(filepath=str(path),use_selection=True,export_format='GLB',export_yup=True,
        export_apply=True,export_normals=True,export_all_vertex_colors=True,export_animations=False)
    S.axes.clear()
    report=S.validate_glb(path,'draft.json' if draft else 'audit.json')
    data=path.read_bytes()
    doc=json.loads(data[20:20+struct.unpack_from('<I',data,12)[0]])
    assert not doc.get('textures') and not doc.get('images')
    for mesh in doc['meshes']:
        attrs=mesh['primitives'][0]['attributes']
        assert set(attrs)=={'POSITION','NORMAL','COLOR_0'}
        color=doc['accessors'][attrs['COLOR_0']]
        assert (color['componentType'],color['type'])==(5126,'VEC3')
    for name,obj in S.kit.items():
        me = obj.data
        h = max(v.co.z for v in me.vertices)
        r = max(hypot(v.co.x,v.co.y) for v in me.vertices)
        floor_ring = [v.co.copy() for v in me.vertices if v.co.z<=2.2]
        for edge in me.edges:
            a,b=(me.vertices[i].co for i in edge.vertices)
            if min(a.z,b.z)<2.2<max(a.z,b.z):
                floor_ring.append(a.lerp(b,(2.2-a.z)/(b.z-a.z)))
        p = max((hypot(v.x,v.y),tuple(v)) for v in floor_ring)
        print(name,'radius',r,'ground',p,'height',h,'degenerate',sum(t.area<=1e-10 for t in me.loop_triangles))
        report['models'][name].update(radius=round(r,4),radius_below_2_2=round(p[0],4))
        if not draft:
            assert 2.9<=p[0]<=3.25 and r<=4.5
            assert min(v.co.z for v in me.vertices)==-1
            assert abs(h-(11.52 if name.startswith('Loaf') else 12.16))<.001
            assert all(t.area>1e-10 for t in me.loop_triangles)
            lo,hi = (3000,6000) if name.endswith('Lod') else (25000,45000)
            assert lo<=len(me.loop_triangles)<=hi
    if not draft:
        assert path.stat().st_size<=4000000
        import hashlib
        report['sha256']=hashlib.sha256(path.read_bytes()).hexdigest()
        (HERE/'audit.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    camera = S.lighting()
    scene.cycles.device='CPU'
    scene.cycles.use_denoising=True
    scene.cycles.denoising_use_gpu=False
    scene.cycles.denoiser='OPENIMAGEDENOISE'
    scene.render.threads_mode='FIXED'
    scene.render.threads=2
    scene.render.resolution_x=960 if draft else 1200
    scene.render.resolution_y=736 if draft else 920
    scene.cycles.samples=2 if draft else 8
    camera.data.ortho_scale=18.5
    camera.location=(0,-32,14.05)
    camera.rotation_euler=(V((0,0,5.86))-camera.location).to_track_quat('-Z','Y').to_euler()
    for name,obj in S.kit.items():
        obj.location.x=-4.44 if name.startswith('Loaf') else 4.44
        obj.rotation_euler.z=.367 if name.startswith('Loaf') else -.425
        obj.hide_render = name.endswith('Lod')
        obj.hide_set(obj.hide_render)
        obj.select_set(False)
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.region_3d.view_perspective='CAMERA'
            view.shading.color_type='VERTEX'
    scene.render.filepath='//front.png'
    if not draft: bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'siller.blend'),compress=True)
    if '--preview' in sys.argv:
        for side in ('front','back'):
            if side=='back':
                for obj in S.kit.values(): obj.rotation_euler.z+=pi
            scene.render.filepath=str(HERE/(side+'.png'))
            bpy.ops.render.render(write_still=True)
        if draft:
            for obj in S.kit.values(): obj.rotation_euler.z-=pi
            scene.render.resolution_y=390
            camera.location=(0,-32,5.42)
            camera.rotation_euler=(V((0,0,2.693))-camera.location).to_track_quat('-Z','Y').to_euler()
            scene.render.filepath=str(HERE/'eye.png')
            bpy.ops.render.render(write_still=True)
            for name,obj in S.kit.items(): obj.hide_render=not name.endswith('Lod')
            scene.render.resolution_y=736
            camera.location=(0,-32,14.05)
            camera.rotation_euler=(V((0,0,5.86))-camera.location).to_track_quat('-Z','Y').to_euler()
            scene.render.filepath=str(HERE/'lod.png')
            bpy.ops.render.render(write_still=True)

if __name__=='__main__':
    export()

