"""Stream crossing, otter bed, fishing platform and the Water-Curtain Post."""
import math
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'campcraft'))
from camp import *

origin = (0,0,0)
sea, copper, foam, straw, fern = '36888d','c17d3f','b0debb','f4c985','649840'

def graded(rows,colors,smooth=True):
    first=len(S.verts)
    loft(rows,colors[0],smooth)
    for i,color in enumerate(colors):
        for j in range(len(rows[i])):
            swatch(first+i*len(rows[i])+j,color)

def tinted_paper(obj,group):
    # Same two texels as the older post office, for external glTF viewers.
    # Village uses Paint and the world-space light field instead.
    mat=S.paint.copy()
    mat.name='水帘邮局 · 金纸灯罩'
    obj.data.materials[0]=mat
    mat.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.67
    uv=obj.data.uv_layers.new(name='炉火')
    indices=set(group)
    for loop in obj.data.loops:
        uv.data[loop.index].uv=(.75 if loop.vertex_index in indices else .25,.5)
    strip=bpy.data.images.new('金纸暗明',width=2,height=1,alpha=False)
    strip.pixels=(0,0,0,1,.66,.285,.051,1)
    strip.pack()
    tex=mat.node_tree.nodes.new('ShaderNodeTexImage')
    tex.image=strip
    tex.interpolation='Closest'
    tex.extension='EXTEND'
    shader=mat.node_tree.nodes.get('Principled BSDF')
    mat.node_tree.links.new(tex.outputs['Color'],shader.inputs['Emission Color'])
    shader.inputs['Emission Strength'].default_value=.78

def sprig(p,q,width,tone,vein=lime):
    a,b=V(p),V(q)
    side=(b-a).cross(V((0,0,1))).normalized()
    mid=[]
    rows=[]
    for t,k in ((0,.11),(.26,.81),(.49,1),(.77,.64),(1,.035)):
        pt=a.lerp(b,t)+V((0,0,width*sin(pi*t)*.68))
        tip=V((0,0,width*k*.32))
        rows.append([pt+side*k*width,pt+tip,pt-side*k*width,pt-tip*.38])
        mid.append(pt+tip)
    loft(rows,tone)
    if vein:
        pipe(mid,[width*i for i in (.03,.074,.065,.048,.009)],vein,4)

def soft_square(w,d,h,n,e):
    def s(x):
        return math.copysign(abs(x)**e,x) if abs(x)>1e-7 else 0
    return [(w*s(cos(tau*i/n)),d*s(sin(tau*i/n)),h) for i in range(n)]

def ford():
    start('FordStone','溪石  水下沉积与浅色断层')
    # Slightly offset natural seams, with a flatter, smooth-polished crown.
    n=32
    def contour(scale,h,lift):
        row=[]
        for i,(x,y,_) in enumerate(soft_square(.79,1.15,h,n,.73)):
            a=tau*i/n
            r=scale*(1-.031*(.54+.46*cos(5*a+.29))*sin(2*a)**2)
            row.append((x*r,y*r,h+lift*(.64*sin(3*a+.3)+.33*cos(7*a))))
        return row
    body=[(.73,-.48,0,'365b67'),(.896,-.41,.02,'5f8792'),(1,-.271,.059,'759aa1'),
          (.978,-.226,.051,'64878f'),(.982,-.212,.052,'b5c0ae'),(.987,-.197,.055,'92aca8'),
          (.972,-.127,.033,'789b9c'),(.912,-.062,.014,'a5bcaf'),(.83,-.017,.008,'c4cdbc'),
          (.783,-.011,0,'94afa3'),(.768,-.012,0,'607e80')]
    graded([contour(r,h,t) for r,h,t,c in body],[c for r,h,t,c in body],False)
    section('双足水玉  嵌金与顺水纹')
    graded([soft_square(.59*r,.863*r,h,n,.852) for r,h in
            ((1.015,-.023),(1,-.005),(.971,-.002),(.953,-.002),(.925,-.006),(.845,-.006))],
           [deep,sea,gold,light,deep,'428587'],False)
    for s in sides:
        with at((-.225*s,.136*s,0),pi/2-.244*s):
            for x,y,r,d in ((0,-.05,.116,.126),(-.113,.10,.044,.058),(-.038,.154,.046,.062),
                            (.051,.151,.046,.066),(.129,.089,.042,.055)):
                with at((x,y,0)):
                    graded([soft_square(r*k,d*k,h,10,1) for k,h in ((1,-.008),(.96,-.002),(.79,0))],
                           [bronze,gold,'ffeda9'])
        with at((0,s*.639,-.004)):
            for shift,tone in ((-.069,foam),(.063,light)):
                arrow=[(-.081,-.117),(-.034,-.101),(.071,0),(-.034,.101),(-.081,.117),(.014,0)]
                loft([[(x+shift,y,h) for x,y in arrow] for h in (-.005,.0039)],tone,False)
            for k in sides:
                pipe([(k*.171,0,0),(k*.213,-.018,0),(k*.253,.003,0),(k*.293,.008,0)],
                     [.001,.0039,.003,.001],foam,4)
    section('石隙苔丘与蕨叶')
    for x,y,a in ((.474,.704,.51),(-.591,-.351,2.81),(.494,-.695,-.54)):
        with at((x,y,-.051),a):
            for i in range(5):
                scale=[.72,.93,1,.84,.6][i]
                bean((.072*cos(1.57*i),.072*(i-2),-.011 if i%2==0 else .006),
                     (.085*scale,.101*scale,.039*scale),[moss,fern,green,fern,lime][i],6)
            for i in range(3):
                sprig((.019,0,.016),(.131-.032*i,.116*(i-1),.011),.036,[green,lime,moss][i],None)
    end()

def tile():
    start('LeafTile','天青石与双线回纹边')
    levels=[(.859,-.12,'517571'),(.89,-.03,'80afa4'),(.864,0,'bad1b9'),(.826,-.002,'83aa94'),
            (.812,-.003,'d9b267'),(.8,-.003,'e7cd95'),(.79,-.007,'7d9e8a'),(.77,-.009,'e9e0bc'),
            (.66,-.009,'f1e7c9')]
    def rounded(w,z):
        r=.15*w
        return [((w-r)*sx+r*cos((i+j/3)*pi/2),(w-r)*sy+r*sin((i+j/3)*pi/2),z)
                for i,(sx,sy) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))) for j in range(4)]
    graded([rounded(w,z) for w,z,c in levels],[c for w,z,c in levels],False)
    section('叶梢压角  留空信包落位')
    for i in range(4):
        with at(origin,i*pi/2):
            # All four emblems are confined to the perimeter, below the lip.
            for j in range(3):
                with at((.666,.666,-.0056),pi/4+(j-1)*.612):
                    length=[.219,.27,.219][j]
                    loft([[(x*length,-w,.0),(x*length,0,.0026),(x*length,w,0),(x*length,0,-.004)]
                          for x,w in ((0,.003),(-.27,.042),(-.64,.049),(-1,.002))],
                         ['afd0a9','86b3a0','afcaa0'][j],False)
            turn((.68,.68,0),[(.043,-.01),(.042,-.003),(.032,-.001)],'d5ae67',8)
            for s in sides:
                pipe([(s*.254,.722,-.005),(s*.396,.721,-.005),(s*.509,.694,-.005)],
                     [.001,.004,.002],'bdaf72',4)
    end()
    mat=S.paint.copy()
    mat.name='水帘邮局 · 顶点色'
    mat.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.67
    kit['LeafTile'].data.materials[0]=mat

def nest():
    start('Nest','柳条底托与绞股围栏')
    profile(origin,[(.51,0,bark),(.614,.021,cedar),(.649,.081,honey),
                    (.604,.154,bronze),(.458,.144,wood),(.398,.076,bark)],32)
    # Three continuous strands, twisted in alternating colours. The front is
    # lower to let the otter reach the same centre as the old cushion.
    for j in range(3):
        path=[]
        for i in range(96):
            a=i*tau/96
            phase=a*12+j*tau/3
            r=.578+.044*cos(phase)+.018*sin(3*a+.2)
            path.append((1.032*r*cos(a),r*sin(a),.168+.058*sin(a)+.044*sin(phase)))
        pipe(path,.056,[straw,honey,'ebaf60'][j],6,True)
    for i in range(28):
        with at(origin,i*tau/28):
            pipe([(.55,0,.01),(.646,0,.053),(.656,0,.091),(.617,0,.141)],
                 [.007,.016,.017,.01],straw if i%2==0 else copper,5)
    section('绗缝团垫与包边')
    profile(origin,[(.397,.049,teal),(.499,.079,sea),(.483,.098,jade),
                    (.38,.106,foam),(.21,.109,mint)],32)
    ring((0,0,.1),.407,.012,foam,False,32,5)
    for i in range(12):
        with at(origin,tau*i/12):
            pipe([(.205,0,.108),(.282,.027,.106),(.354,.022,.105),(.4,0,.102)],
                 [.002,.005,.006,.003],jade,4)
    section('入口垂毯与奶滴家纹')
    seam=[(-.354,.103),(-.427,.161),(-.511,.22),(-.586,.231),(-.675,.218),
          (-.709,.191),(-.719,.112),(-.715,.042)]
    for x0,x1,tone in ((-.198,-.169,deep),(-.169,-.142,gold),(-.142,.142,teal),(.142,.169,gold),(.169,.198,deep)):
        def row(k,y,h):
            # A folded strip with the same stitch pitch on either side.
            y0,z0=seam[max(0,k-1)]
            y1,z1=seam[min(len(seam)-1,k+1)]
            n=V((0,z1-z0,y0-y1)).normalized()*.013
            return [V((x,y,h))+n*d for x,d in ((x0,1),(x1,1),(x1,-1),(x0,-1))]
        loft([row(k,*p) for k,p in enumerate(seam)],tone)
    drop(0,-.731,.106,.079)
    for s in sides:
        leaf((.019*s,-.733,.074),(.116*s,-.733,.127),.026,mint)
    for i in range(-5,6):
        pipe([(.033*i,-.717,.052),(.033*i,-.713,.031),(.034*i,-.719,.017+.005*cos(i*1.7))],
             [.007,.009,.012],gold if abs(i)==5 else jade,5)
    section('沿窝香草与白花')
    for i in (0,1,2,4,6,7):
        with at(origin,i*pi/5-.94):
            z=.194+.05*sin(i*pi/5-.94)
            for j in range(3):
                sprig((.593,0,z),(.677+.065*(j==1),.164*(j-1),z+.061*sin(i+j)),
                      .064,[green,fern,lime][j])
            if i in (0,2,4,7):
                pipe([(.576,.009,z-.061),(.61,.017,z+.029),(.634,.013,z+.074)],
                     [.014,.017,.014],fern,6)
                with at((.632,.013,z+.067),pi*.5):
                    with at(origin,-1.16,'X'):
                        blossom(origin,.093,milk if i%2==0 else coral)
    section('归家小旗与铃结')
    rod((.361,.451,.144),(.394,.451,.664),[.025,.017],wood,9)
    bean((.394,.451,.665),(.034,.034,.03192/.97),gold,8)
    for z in (.431,.622):
        ring((.395,.451,z),.022,.009,gold,False,9,5)
    for z,depth,c in ((.448,.016,light),(.463,.144,red),(.606,.016,gold)):
        rows=[]
        for i in range(11):
            t=i/10
            y=.451+.028*sin(6.3*t)
            h=z-.029*t+.009*sin(6*t)
            x=.39+.329*t
            rows.append([(x,y-.009,h),(x,y+.009,h),(x,y+.009,h+depth),(x,y-.009,h+depth)])
        loft(rows,c)
    for s in sides:
        with at((.504,.47+s*.012,.523),pi if s>0 else 0):
            drop(0,-.009,0,.071)
    rod((.39,.449,.447),(.39,.399,.447),.009,bronze,6)
    chime(.39,.399,.447,.273)
    # Match the original asymmetric envelope, centred on the cushion.
    for axis,bounds in enumerate(((-.7049348,.7678513),(-.738905,.6918621))):
        extents=min(v[axis] for v in S.verts),max(v[axis] for v in S.verts)
        for v in S.verts:
            i=int(v[axis]>0)
            v[axis]*=bounds[i]/extents[i]
    end()

def creel():
    # The cylindrical inner liner darkens the gaps between the flat reeds.
    profile(origin,[(.176,0,bark),(.223,.032,cedar),(.25,.167,wood),(.226,.266,cedar),
                    (.192,.266,bark),(.201,.164,bark),(.141,.052,bark)],24)
    for i in range(16):
        with at(origin,i*tau/16):
            pipe([(.206,0,.019),(.247,0,.112),(.25,0,.172),(.225,0,.26)],.012,straw,5)
    for j in range(6):
        z=.049+j*.033
        rows=[]
        for i in range(32):
            a=tau*i/32
            r=.249-.023*((z-.147)/.113)**2+.014*(-1)**j*cos(8*a)
            rows.append([((r+off)*cos(a),(r+off)*sin(a),z+h)
                        for off,h in ((-.006,-.014),(.006,-.014),(.006,.014),(-.006,.014))])
        loft(rows,[honey,'eab569',copper][j%3],True,True)
    for r,z,c,w in ((.216,.025,teal,.019),(.243,.235,teal,.019),(.219,.265,straw,.021)):
        ring((0,0,z),r,w,c,False,24,6)
    path=[(.215*cos(a),.031+.116*sin(a),.25+.278*sin(a)) for a in (pi*i/16 for i in range(17))]
    pipe(path,.016,wood,6)
    pipe(path[5:12],.023,teal,8)
    for s in sides:
        bean((.225*s,.029,.261),(.023,.021,.022),gold,6)
    knot(0,-.253,.208,.237)

def fish():
    # Round koi lantern. Head faces left, the double tail trails upwards.
    rows=[(-.217,.022,.0),(-.194,.081,.0),(-.148,.122,.003),(-.064,.141,.0),
          (.024,.135,.001),(.116,.084,-.009),(.164,.041,-.002),(.176,.027,.002)]
    graded([[(x,r*.764*cos(a),dz+r*sin(a)) for a in (tau*j/16 for j in range(16))]
            for x,r,dz in rows],['ff7055','ffbd59','fff1ac','ffe888','ffb348','fb7536',red,berry])
    for s in sides:
        bean((-.135,.086*s,.033),(.034,.021,.036),milk,9)
        bean((-.146,.103*s,.036),(.021,.012,.022),ink,7)
        bean((-.153,.114*s,.044),(.007,.005,.007),milk,5)
        bean((-.118,.093*s,-.019),(.029,.012,.013),coral,7)
        with at((.158,0,0),-.5*s,'Y'):
            plank([(x,h*s) for x,h in ((0,-.024),(.058,-.037),(.138,.011),(.151,.048),
                   (.074,.038),(.029,.024))],0,.036,coral)
        pipe([(.175,-.022,0),(.221,-.022,.036*s),(.265,-.022,.087*s)],
             [.01,.007,.002],light,5)
        pipe([(-.187,.053*s,-.033),(-.22,.077*s,-.056),(-.238,.09*s,-.042)],
             [.008,.006,.003],gold,5)
        for j in range(2):
            for k in range(2-j):
                x=.007+.066*j
                z=(k-.5+j*.5)*.064
                y=(.102-.021*j)*s
                pipe([(x-.029,y,z-.033),(x,y,z-.021),(x+.006,y,z),(x,y,z+.021),(x-.029,y,z+.033)],
                     .006,light,5)
        sprig((-.048,.095*s,-.039),(.054,.154*s,-.091),.048,coral,gold)
    plank([(-.103,.127),(-.036,.176),(.042,.183),(.081,.151),(.102,.088),(.034,.109)],0,.036,red)
    for x in (-.021,.073):
        path=[]
        for i in range(20):
            a=i*tau/20
            r=.14 if x<0 else .112
            path.append((x,r*.778*cos(a),r*sin(a)-.004))
        pipe(path,.006,copper,5,True)

def angler():
    start('Angler','杉木小栈  板面年轮与铜钉')
    for s in sides:
        for t in sides:
            profile((.418*s,.29*t,0),[(.077,0,bark),(.079,.095,wood),(.076,.217,cedar),(.066,.229,honey)],10)
            ring((.418*s,.29*t,.215),.055,.006,copper,False,10,4)
    for j in range(5):
        y=.184*(j-2)
        box((0,y,.15),(1.094+.029*sin(2*j),.182,.086),[honey,'b6693b','cd8241'][j%3],.011)
        for s in sides:
            turn((s*.436,y,.188),[(.018,0),(.019,.008),(.013,.013)],gold,7)
        for i in range(3):
            pts=[(-.499+.126*k,y+(i-1)*.047+.012*sin(k*1.9+j+i),.193) for k in range(9)]
            pipe(pts,[.001,.003,.005,.004,.002,.004,.005,.003,.001],
                 ['ebae67','9a5638','b56936'][i],4)
    section('竹节挑杆  绞绳和水滴钩')
    profile((-.39,.251,0),[(.073,.147,wood),(.077,.316,cedar),(.067,.382,honey),(.048,.886,wood),
            (.056,.91,honey),(.05,.936,cedar),(.052,1.329,honey),(.05,1.474,wood),(.045,1.489008,gold)],12)
    for z in (.325,.361,.398,.9,1.267,1.306,1.345,1.384):
        ring((-.39,.251,z),.078 if z<.5 else .056,.017 if z!=.9 else .01,straw,False,12,5)
    pipe([(-.505,.251,1.33),(-.312,.251,1.343),(-.02,.251,1.358),(.315,.251,1.404),(.473,.251,1.456)],
         [.047,.052,.046,.032,.024],cedar,10)
    rod((-.38,.25,.972),(-.064,.25,1.36),.032,wood,9)
    for x in (-.17,.203,.251,.401):
        z=1.343+.062*(x+.312)+max(x,0)**2*.38
        rod((x-.013,.251,z),(x+.013,.251,z+.004),.049 if x<.3 else .037,gold,10)
    section('橘锦鲤风灯与如意结')
    rod((.213,.251,1.41),(.213,.251,1.136),.01,berry,6)
    bean((.213,.251,1.247),(.027,.027,.034),gold,8)
    with at((.213,.251,1.046),-.091,'Y'):
        fish()
    chime(.207,.251,.94,.29)
    section('竹鱼篓  篾片与提梁')
    with at((.187,-.061,.193)):
        creel()
    section('青鱼木漂与红白浮子')
    with at((.199,-.11,.489),.817,'Y'):
        profile(origin,[(.027,-.126,deep),(.077,-.071,lapis),(.093,.014,sky),(.074,.089,mint),(.027,.13,milk)],12)
        for s in sides:
            bean((.015,s*.076,.055),(.018,.012,.019),ink,6)
            sprig((.013,s*.084,-.012),(-.077,s*.103,-.079),.034,teal,mint)
    pipe([(-.391,.202,.777),(-.351,-.04,.723),(-.29,-.175,.573),(-.29,-.175,.481)],
         .008,straw,5)
    profile((-.29,-.175,.397),[(.016,-.102,teal),(.051,-.064,milk),(.061,0,milk),(.063,.009,red),
                              (.049,.074,red),(.017,.091,light)],12)
    end()

def moss_lamp():
    start('MossLamp','湿苔石座  包铜与春草')
    profile(origin,[(.173,0,shade),(.202,.019,deep),(.211,.058,sea),(.204,.093,patina),
                    (.179,.123,deep),(.139,.149,teal),(.107,.158,gold)],20)
    ring((0,0,.106),.196,.008,gold,False,20,5)
    for i in range(12):
        with at(origin,i*tau/12):
            bean((.145,0,.128),(.06,.063,.038),[moss,green,fern][i%3],6)
            sprig((.114,0,.125),(.205,.032,.178+.051*cos(2*i)),.041,[jade,lime,fern][i%3])
            if i in (1,4,10):
                with at((.157,0,.176),pi*.5):
                    with at(origin,-.44,'X'):
                        blossom(origin,.048,milk)
    section('竹柱与攀缘藤蔓')
    profile(origin,[(.083,.139,bark),(.094,.209,wood),(.073,.247,honey),(.066,.529,'b8753a'),
                    (.073,.567,straw),(.065,.613,wood),(.056,.901,honey),(.064,.939,wood),
                    (.058,.969,'bc7a3f'),(.069,1.154,wood),(.091,1.204,cedar)],14)
    for z,r in ((.207,.094),(.557,.078),(.931,.071),(1.158,.083)):
        profile((0,0,z),[(r,-.031,bronze),(r+.01,-.021,light),(r+.007,.021,gold),(r,.03,bronze)],14)
        ring((0,0,z),r+.006,.009,teal,False,14,5)
    for i in range(8):
        with at(origin,i*tau/8):
            pipe([(.074,0,.246),(.07,.009,.386),(.068,.006,.534)],
                 [.003,.006,.002],'d99854',4)
            pipe([(.065,0,.612),(.063,-.009,.764),(.057,.006,.894)],
                 [.002,.005,.003],honey,4)
    vine=[(.089*cos(i*.334),.089*sin(i*.334),.133+i*.022) for i in range(36)]
    pipe(vine,.008,moss,5)
    for i in range(2,36,3):
        x,y,z=vine[i]
        sprig((x,y,z),(1.8*x-(-1)**i*y,1.8*y+(-1)**i*x,z+.067*sin(i)),.047,
              [green,fern,jade][i//3%3])
    section('承灯莲托与流苏')
    profile(origin,[(.074,1.056,deep),(.088,1.087,gold),(.105,1.117,jade),(.142,1.169,teal),
                    (.193,1.199,deep),(.177,1.22,gold)],16)
    for i in range(8):
        with at(origin,i*pi/4):
            sprig((.067,0,1.074),(.168,0,1.205),.048,jade,foam)
    for s in sides:
        chime(.15*s,0,1.188,.29)
    box((0,0,1.224),(.382,.369,.069),deep,.023)
    box((0,0,1.255),(.406,.392,.026),gold,.011)
    box((0,0,1.281),(.378,.367,.052),teal,.018)
    section('四面暖纸')
    a=len(S.verts)
    graded([soft_square(w,w,h,20,.356) for w,h in ((.141,1.293),(.152,1.346),
            (.162,1.468),(.152,1.58),(.142,1.644))],['ff982d','ffce55','fff6a2','ffcc51','f98a35'])
    lit=range(a,len(S.verts))
    section('双面信封  翼纹窗棂')
    for i in range(4):
        with at(origin,i*pi/2):
            pipe([(.138,-.138,1.291),(.151,-.151,1.38),(.156,-.156,1.467),
                  (.151,-.151,1.568),(.138,-.138,1.652)],[.027,.021,.022,.021,.027],cedar,8)
            pipe([(.153,-.153,1.304),(.174,-.174,1.47),(.154,-.154,1.635)],.009,gold,6)
            for s in sides:
                for x in sides:
                    h=1.47+.17*s
                    pipe([(.142*x,-.148,h-.078*s),(.095*x,-.16,h-.049*s),(.052*x,-.151,h)],
                         .009,copper,5)
            if i%2==0:
                box((0,-.164,1.47),(.216,.021,.139),berry,.009)
                box((0,-.176,1.47),(.206,.012,.125),red,.005)
                pipe([(-.096,-.184,1.522),(0,-.185,1.449),(.096,-.184,1.522)],.009,milk,6)
                for sign in sides:
                    rod((sign*.09,-.186,1.419),(sign*.031,-.186,1.469),.007,light,5)
                rod((0,-.187,1.449),(0,-.198,1.449),.021,gold,9)
            else:
                with at((0,-.166,1.47),pi*.25,'Y'):
                    box(origin,(.157,.023,.157),deep,.009)
                drop(0,-.181,1.467,.076,light)
    section('青瓦攒尖与四角翘檐')
    box((0,0,1.654),(.392,.389,.052),teal,.018)
    def roof(w,h,raise_by):
        return [(x,y,h+raise_by*(x*y/w**2)**4) for x,y,z in soft_square(w,w,h,32,.218)]
    graded([roof(w,h,d) for w,h,d in ((.191,1.66,.021),(.225,1.679,.054),(.225,1.693,.054),
            (.207,1.706,.047),(.164,1.729,.023),(.103,1.786,.008),(.041,1.831,.0))],
           [deep,bronze,gold,teal,deep,sea,jade])
    for i in range(4):
        with at(origin,i*pi/2):
            pipe([(.028,.028,1.824),(.1,.1,1.79),(.155,.155,1.747),(.201,.201,1.737),(.219,.219,1.759)],
                 [.011,.015,.016,.012,.006],gold,6)
            sprig((.04,0,1.813),(.217,0,1.698),.059,jade,foam)
            for s in sides:
                sprig((.04,.023*s,1.816),(.193,.116*s,1.718),.041,teal,jade)
    profile(origin,[(.039,1.808,bronze),(.054,1.828,gold),(.033,1.845,teal),(.041,1.872,gold),
                    (.032,1.889,light),(.009,1.90,gold)],12)
    end('四面暖纸')
    tinted_paper(kit['MossLamp'],lit)
