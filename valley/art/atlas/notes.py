from pathlib import Path
import json,re
p=Path(__file__).resolve().parent
proj=p.parents[2]
def read(file):return (p/file).read_text(encoding='utf-8')
def source(path):return (proj/path).read_text(encoding='utf-8')
def load(file):return json.loads(read(file))
r=json.loads(source('game/assets/valley.json'))
catalog=[]
# id / cartouche / subject / header / summary / scale tier / legend
main="""camp|home|溪边营地|营地 · 晚饭|小溪东岸的花门内就是营地。沿着两座红屋往南走，第五只碗摆在饭桌上。|1|东岸
bell|bell|回响钟庭|石钟 · 旧石鼓|北岭顶上的圆形石台。三地的回响石会在这口大钟下合鸣。钟庭以北还有一座望雪台。|1|北岭
grove|stone|苔林双铃|回响石 · 合奏|沿西岸往北，在奶花母树下找谱架。听完示范，再用三只纹碗回应林间风铃。|1|西林
wind|wind|风口孤台|回响石 · 滑翔|孤台在东岭的风环尽头。先到西南方的起跳台攀上高处，顺风环滑翔到这里。|1|东岭
mill|wheel|水车磨坊|水车 · 引水|西谷瀑布下的铜槽断了水。绕到磨坊南侧，转动三只引水碗，让水车重新转动。|1|西谷
office|letter|水帘邮局|洞口 · 寄信|溪西崖脚，两盏红灯标出穿过水帘的入口。进去分拣信包，出了洞再放纸船。|1|西岸
market|bowl|暖汤埠|取餐铃 · 送汤|过花门，沿溪找取餐铃。接到热汤后可以送往桥头，回来还可在西侧水湾钓红灯鳍。|1|河港
bridge-e|bridge|苔林断桥|东桥头 · 修桥|东侧桥头。修好桥就能直达西岸的奶花母树。两岸可寻山藤，也可以走浅滩。|1|北桥
windmill|mill|风琴驿|工坊 · 风琴|东坡红帆正下方垂着琴弦，黄铜风管探出屋檐。入口在路边，往北走能到风口。|1|东坡
stargazer|moon|月相台|工坊 · 观星|四道环围住望月穹顶，门上藏着一对兔耳。这里是去钟庭前的岔路，沿山道往西北走。|1|北岭
kiln|kiln|蓝瓷窑|工坊 · 陶艺|从磨坊沿路往北，小径西侧就能看到蓝顶窑。窑门挂着游鱼幌，山坡上有琴菇跳台。|1|西谷
snow|snow|望雪台|观景 · 全家福|在双狐星灯之间，越过石栏能望见玄月湖与雪线。适合拍一张全家福。|2|北岭
mother|bloom|奶花母树|心愿 · 留影|树在两枚风铃之间偏北。弯枝下的五只金铃和木签，是家人挂心愿照的地方。|2|西林
launch|wind|起跳台|攀爬 · 滑翔|沿抓点往上，面对风环起跳。穿过两道风环后收翼，降到东北方的孤台。|2|东岭
crag|stone|裂岩回响石|回响石 · 守护兽|磨坊北面，水道尽头是透光的裂岩。带上蜜果，也有机会用温和的办法通过。|2|西谷
rift|stone|透光的裂岩|石缝 · 水渠|沿磨坊出水槽向北。引来水流，再用战技震开石缝，石后藏着一块回响石。|3|西谷
table|bowl|第五只碗|聚餐 · 饭桌|四只小碗旁放着一只裂了口的大蓝碗。晚饭前记得给迟到的人留一张凳子。|2|营地
bakery|bread|花火面包房|工坊 · 烘焙|饭桌东面挂着麦穗幌。从炉房门口绕到背面能看见添火的炉门。|2|营地
dock0|sail|村口渡口|行舟 · 出发|从营地走到溪边的小木栈桥。水路沿溪向北，终点在北桥南侧。|2|东岸
dock1|sail|北桥渡口|行舟 · 靠岸|村口水路的北端。离开栈桥，再向北走一段便能看清两岸的桥头。|2|北桥
startRun|flag|飞信接力|接力 · 寄信|从溪西的邮筒起跑，顺绳桩穿过花门，终点在西南山麓。|2|西岸
song|music|六色碗琴|演奏 · 录音|营地北边的碗琴可录八秒，最多二十四音。曲子录好后，可以设成大家的饭铃。|2|营地
inlet|sail|南湾望帆处|心愿 · 远眺|沿营地东岸向南，到河口看风帆。再往南看，那一排屋顶就是明天街。|2|河口
homePost|letter|阿鼠的告示|营地 · 邮筒|踏石旁边的小邮筒。寄完纸船记得回来看看，岸上的人也会回信。|3|营地
score|music|林间谱架|合奏 · 听谱|谱架朝着三只纹碗。先听水声和风声，再回到碗边找回应。|3|西林
lookout|flag|半张收据|高台 · 旧物|高处留着半张收据。先沿山坡找上去的路，再看看是谁留下了它。|2|西坡
bridge-w|bridge|断桥西端|西桥头 · 修桥|往南有一处野炊灶，周围可以捡山藤。修好以后，东西两岸能直接往来。|3|北桥"""
meta={a[0]:a[1:] for a in [s.split('|')for s in main.splitlines()]}
typ={
 'chest':('box','藏品','木匣里留着一份旧日的礼物。看看附近的高低差，可能要从另一面接近。'),
 'fruit':('fruit','采集','一枚野生蜜果。带在身上，遇见守护兽时也许能派上用场。'),
 'vine':('leaf','采集','桥边的山藤。收集三束能修好苔林断桥。'),
 'rest':('bowl','补给','路旁支起了小摊，赶路时可以在这里歇脚。'),
 'spout':('bowl','水渠','站在想让水流去的那一边，沿箭头转动碗口。铜槽的颜色会告诉你水到了哪里。'),
 'voice':('music','合奏','谱架附近的三只碗各有纹样。对照刚听到的节奏敲出回应。'),
 'cache':('ring','留声','石环圈出一段旧声，靠近找找被留在这里的物件。'),
 'replay':('echo','双人足迹','仔细观察上一次经过的影子，试着和它错开一步。'),
 'mushroom':('cap','跳台','弹跳的琴菇。顺着同色菇盖跳往下一处，留意空中的转向。'),
 'stove':('fire','野炊','在灶边停一会儿，用路上找到的食材做点吃的。'),
 'lost':('paw','寻找','走散的小家伙。找到它以后，再带它去同名的小窝。'),
 'nest':('paw','归巢','这是附近小动物的家。找到走失的孩子后再来。'),
 'chime':('bell','风铃','在林间谱架听完曲子后，靠近这只风铃听它回应。'),
}
for q in r['items']:
 k=q['kind'];key=q['id'];name=q['title']
 if key in meta:
  icon,label,head,note,rank,region=meta[key];rank=int(rank)
 else:
  icon,head,note=typ[k];rank=4 if k in ('fruit','vine','spout','voice') else 3
  if k in ('cache','rest','mushroom','stove','fruit','vine'):head+=' · '+str(1+int(re.search(r'\d+',key).group()))
  label=name;region=''
 if k in ('chest','vine','fruit','cache'):group='find'
 elif k in ('stove','rest','workshop','wish','instrument','table','lost','nest','office','errand','camp','post','notice'):group='life'
 else:group='trail'
 pref=['camp','bell','grove','wind','market','mill','bridge-e','office','windmill','stargazer','kiln','table','mother','snow','bakery','dock1','dock0','song','startRun','launch','crag','inlet','lookout','score','homePost','bridge-w','rift']
 catalog.append(dict(i=key,t=label,n=name,x=q['x'],z=q['z'],a=head,d=note,s=icon,g=group,r=rank,l=region,b=pref.index(key) if key in pref else 70))
for j,q in enumerate(r['falls']):
 catalog.append(dict(i='fall'+str(j),t=['磨坊瀑口','邮局水帘','北桥上瀑'][j],a='地貌 · 落水',x=q['x'],z=q['z'],s='fall',r=3,g='trail',b=58,d='水从岩壁落进下方的潭里，水面的白线描出落点。沿岸可辨出水渠和河道。'))
for j,s in enumerate(re.findall(r"\{id: '(fish\w+)', title: '([^']+)', x: ([-.\d]+), z: ([-.\d]+), species: (\d)\}",source('valley/src/fishing.ts'))):
 i,t,x,z,sp=s;fish=['银肚泡尾','红灯鳍','长叶青'][int(sp)]
 catalog.append(dict(i=i,t=t,a='垂钓 · '+fish,x=float(x),z=float(z),s='fish',r=2,g='life',b=31,d='这里能钓到'+fish+'。站在岸边抛竿，等浮标沉下，再顺着鱼挣扎的节奏收线。'))
# The coordinates come from world.places at runtime. Only landscape features
# without an interaction use the measured waterfall vertices as coordinates.
assert len(catalog)==100
notes={q['i']:{k:v for k,v in q.items()if k not in ('i','n') and(k not in ('x','z')or q['s']=='fall')}for q in catalog}
(proj/'valley/src/field/geography.json').write_text(json.dumps(notes,ensure_ascii=False,indent=1)+'\n',encoding='utf-8')
