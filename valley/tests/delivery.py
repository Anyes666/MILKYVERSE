"""Assemble and verify a clean distribution, and summarize only completed measurements."""
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
import json,hashlib,re
ROOT=Path(__file__).resolve().parents[2];QA=ROOT/'verification'/'valley';BUILD=ROOT/'交付';BUILD.mkdir(exist_ok=True)
def read(name):return json.loads((QA/name).read_text('utf-8'))
def rows(name):return read(name)['samples']
def dur(n):return str(int(n//60))+' 分 '+str(round(n%60))+' 秒'
def span(ns):return f'{min(ns):.1f}–{max(ns):.1f}'
scene=read('editable-scenery.json');normal=read('journey.json');allitems=read('completionist.json');skin=read('hero-skin.json');art=read('art-browser.json');android=read('android-controls.json');pc=rows('pc-lod-frames.json');mobile=rows('mobile-lod-frames.json');ab=rows('desktop-skin-frames.json');android_ab=rows('emulator-skin-frames.json')
assert len(pc)==9 and len(mobile)==3 and len(ab)==6 and not art['consoleErrors'] and art['networkHosts']==['127.0.0.1:8765']
assert normal['progress']['won'] and allitems['progress']['won'] and len(allitems['progress']['opened'])==6 and len(allitems['progress']['fallen'])==18
assert android['reload']['fallen'] and not android.get('failure')
assert 'ledge' in android and not android['errors']
assert [r['importedInfluences'] for r in android_ab]==[4,8]
for file in ('pc-lod-frames.json','mobile-lod-frames.json','emulator-skin-frames.json'):
    assert not read(file)['consoleErrors']
assert mobile[0]['terrainTriangles']<pc[0]['terrainTriangles']
topics={'camp':'溪边营地','forest':'苔林交战','boss':'钟庭首领'}
companions=read('party-assets.json')
party_pc=read('party-browser.json');party_android=read('party-android.json')
assert party_android['input']=='android-system-touch'
party_runs={id:read('journey-'+id+'.json') for id in companions}
for id,a in companions.items():
    assert a['originalBinaryAndMeshesPreserved'] and len(a['newClips'])==10
    for session in (party_pc,party_android):
        assert not session['errors'] and session['roles'][id]['joints']==a['joints'] and session['afterReload']=='egg'
    assert party_runs[id]['progress']['won'] and len(party_runs[id]['progress']['stones'])==3
rules=(QA/'rules-party.log').read_text('utf-8-sig');total=int(re.search(r'pass (\d+)',rules).group(1))
assert re.search(r'fail 0\b',rules)
lines=['# 《奶娃 · 回响谷》交付验收','',
'## 新增可操控伙伴','',
'Blender 重新打开三份随包的动作工程并逐帧求值。网页角色保留原模型的几何、材质、蒙皮、表情目标和已有动画。每个伙伴增加十段可编辑动作。','',
'| 伙伴 | 关节 | 原有 / 新增动作 | 实测专属技能 | 独立通关游戏内用时 |','| --- | ---: | ---: | --- | ---: |']
for id,skill in [('frog','鼓腹潮鸣，出现两次水波'),('mouse','听风疾行，突进并标记蜜果'),('egg','弹壳震落，落地后获得壳光')]:
    a=companions[id];lines.append(f'| {a["name"]} | {a["joints"]} | {len(a["nativeClips"])} / {len(a["newClips"])} | {skill} | {dur(party_runs[id]["seconds"])} |')
lines+=['',f'本轮 {total} 项规则和存档测试通过。桌面 Chrome {party_pc["browser"]} 以快捷键换人、普攻、施法和跳舞；Android 模拟器 Chrome {party_android["browser"]} 在 {party_android["size"][0]} × {party_android["size"][1]} 的横屏视口以触控选择三个伙伴、普攻和施法。两端均在刷新后保留最后出场的奶蛋。三次完整通关使用固定步长和标准操作输入。手机真机、首次玩家的通关时间未测。','']
for tag,label in [('party-pc','桌面高画质'),('party-mobile','Android 模拟器低画质')]:
    file=QA/(tag+'-frames.json')
    if file.exists():
        report=read(file.name);samples=report['samples']
        assert len(samples)==4 and not report['consoleErrors'] and all(s['area']=='forest' for s in samples)
        names={'milkwa':'奶娃',**{k:v['name'] for k,v in companions.items()}}
        lines.append(f'{label}苔林同场景单次短测，预热 5 秒后记录 10 秒的浏览器绘制循环，画布 {samples[0]["render"][0]} × {samples[0]["render"][1]}。'+ '，'.join(f'{names[s["character"]]} {s["fps"]:.1f} 帧/秒' for s in samples)+'。')
lines+=['',
'## 场景美术','',
f'Blender 重新打开了原创建模工程，读到 {scene["templates"]} 个造型原件（含近远景版本），连续山谷中有 {scene["worldObjects"]:,} 个场景对象。树冠贴图已打包。角色工程另存。9 个造型已通过网页图鉴逐项截图检查。图鉴与游戏读取同一模型和着色器，桌面测试还验证了地图追踪、画质设置和面板返回。网页网络记录中只有本地游戏服务。',
'','| 原件 | 网格三角面数 |','| --- | ---: |']
for name,k in [('溪岸栎','Tree0'),('雾杉','Tree2'),('金叶木','Tree3'),('苔生青岩','Rock0'),('远处青岩','RockLite0'),('水磨卵石','Rock2'),('暖砂石','Rock5'),('朱色风花','Flowers2'),('紫铃花','Flowers1'),('溪谷蕨','Shrub0'),('远景树冠','TreeFar0'),('完整山峰','Spire0'),('低画质山峰','SpireLite0')]:lines.append(f'| {name} | {scene["meshes"][k]["triangles"]:,} |')
lines+=['','游戏包的场景模型约 '+str(round((ROOT/'game/assets/valley-kit.glb').stat().st_size/1e6,1))+' MB，使用随包提供的 Draco 解码器。可编辑 Blender 保留原始几何。','',
'## 角色和动作','',
'两版来自同一份修复后的角色和动作。Babylon.js 实际导入 23 个关节、身体 '+str(pc[0]['bodyVertices'])+' 个渲染顶点。身体实际启用的影响数分别为 4 和 8。基于 Blender 求值后的肩、肘局部表面逐帧检查如下。','',
'| 动作 | 四权重出现交叉的帧数 | 八权重出现交叉的帧数 |','| --- | ---: | ---: |']
for k,cn in [('Run','跑步'),('Climb','攀爬'),('JabL','左拳'),('Slam','拍地'),('Wave','挥手')]:lines.append(f'| {cn} | {len(skin["4"][k]["crossing"])} | {len(skin["8"][k]["crossing"])} |')
lines+=['','拍地命中帧的两只手掌高度为 '+ '、'.join(str(x) for x in skin['8']['Slam']['palm_height'])+' 个模型单位，脚底基准为 0。桌面的四、八权重对照在同一个早期溪口场景完成，每组 3 次、每次 15 秒。四权重平均帧率区间为 '+span([r['fps'] for r in ab if r['weights']==4])+'，八权重为 '+span([r['fps'] for r in ab if r['weights']==8])+'。Android 模拟器也实测导入两版，身体着色器分别使用 4 和 8 个影响。单次短测不足以比较二者的移动端开销。发布版选择八权重，依据是动作变形。','',
'## 通关与存档','',
f'- 已知近路从营地开始，经采集、裂岩、修桥、双铃、攀爬、滑翔至孤台，最后打完三阶段石鼓守卫并开箱。固定 60 步/秒，只发送标准游戏输入。路线用时 {dur(normal["seconds"])}，交战占 {normal["combatShare"]:.1%}。',
f'- 全部 6 个木匣、18 个敌方单位（含首领）的路线用时 {dur(allitems["seconds"])}，交战占 {allitems["combatShare"]:.1%}。这是两条已知路线的确定性回放。捷径短于 15 分钟，两条路线的交战占比均低于设计目标 40%–50%。首次真人游玩的时长分布尚待测量。',
'- 其中 8 项测试覆盖原有的六种回响石顺序、出拳命中帧、气浪到达、首领阶段与打断、闪避与回营、攀爬滑翔、跨连接并发发奖、事务中断回滚和果实重新生长。',
'- Android 模拟器在 Chrome 中用实际触屏输入完成摇杆移动、采果、跳跃和滑翔、普攻和冲击波、地图、击败苔甲兽。刷新同一存档后仍记录了该敌人。'+(' 另从岩壁底部实际抓附并爬上了顶面。' if 'ledge' in android else ''),
'','## 奶娃在原场景版本的绘制性能','',
'桌面为 Windows、AMD Ryzen 7 H 255、NVIDIA GeForce RTX 5060 Laptop GPU，独立无头 Chrome '+read('pc-lod-frames.json')['browser']+'，1920 × 1080，高画质。原单角色版本每场景预热后测 20 秒，重复三次。记录浏览器绘制循环的帧间隔。',
'','| 场景 | 三次平均帧率区间 | 三次第 95 百分位帧耗时区间 |','| --- | ---: | ---: |']
for k,n in topics.items():
    sample=[r for r in pc if r['area']==k];lines.append(f'| {n} | {span([r["fps"] for r in sample])} FPS | {span([r["p95Ms"] for r in sample])} ms |')
lines+=['','Android 16 x86_64 模拟器使用 Chrome '+read('mobile-lod-frames.json')['browser']+' 和宿主 NVIDIA OpenGL ES 转译器。每场景预热后单独测 30 秒、一次，低画质。CSS 视口 '+str(mobile[0]['viewport'])+'，实际画布 '+str(mobile[0]['render'])+'。高画质地形有 '+f'{pc[0]["terrainTriangles"]:,}'+' 个三角面。低画质保留步道、溪岸和起伏较大的网格，将地形降至 '+f'{mobile[0]["terrainTriangles"]:,}'+' 个三角面。','',
'| 场景 | 平均帧率 | 第 95 百分位帧耗时 |','| --- | ---: | ---: |']
for r in mobile:lines.append(f'| {topics[r["area"]]} | {r["fps"]:.1f} FPS | {r["p95Ms"]:.1f} ms |')
lines+=['','模拟器本轮有场景低于 30 FPS。当前只连接了 Android 模拟器。手机真机的 GPU、发热降频、触控手感和持续 30 FPS 仍需实机验收。','',
'原始数据随包置于本目录，包括逐动作蒙皮检查、两个通关记录、实测帧序列统计、触控步骤及实际模型和营地截图。']
(QA/'验收记录.md').write_text('\n'.join(lines)+'\n','utf-8')
files=set()
def take(p):
    if not p.is_file():raise FileNotFoundError(p)
    files.add(p)
for p in (ROOT/'game').rglob('*'):
    if p.is_file() and 'parts' not in p.relative_to(ROOT/'game').parts:take(p)
for p in (ROOT/'valley').rglob('*'):
    rel=p.relative_to(ROOT/'valley')
    if p.is_file() and not {'node_modules','__pycache__'}.intersection(rel.parts) and p.suffix in ('.ts','.css','.html','.py','.md','.mjs','.json'):take(p)
for p in [ROOT/'启动回响谷.bat',ROOT/'index.html',ROOT/'model'/'character.blend',ROOT/'model'/'character-rigged.blend',ROOT/'model'/'character-rigged.glb',*(ROOT/'model'/'valley').glob('*.blend')]:take(p)
for folder,names in [('奶蛙',['奶蛙.blend','MilkFrog.glb','奶蛙-挥手.jpg']),('milk_mouse',['MilkMouse.blend','MilkMouse.glb','MilkMouse.png']),('奶蛋',['奶蛋.blend','MilkEgg.glb','奶蛋-角色预览.png'])]:
    for name in names:take(ROOT/'model'/folder/name)
for p in (ROOT/'source').glob('*.py'):take(p)
take(ROOT/'source'/'check_motion.cjs')
for p in (ROOT/'source'/'web').iterdir():
    if p.is_file():take(p)
take(ROOT/'source'/'reference.jpg')
take(ROOT/'verification'/'view-fit.json')
for p in (ROOT/'verification'/'previews').glob('*.webp'):take(p)
for name in ['验收记录.md','rules.log','journey.json','completionist.json','editable-scenery.json','hero-skin.json','desktop-skin-frames.json','emulator-skin-frames.json','pc-lod-frames.json','mobile-lod-frames.json','android-controls.json','art-browser.json','山谷素材实拍.jpg','新版营地.jpg','旧版营地.jpg','安卓触控实拍.jpg']:take(QA/name)
for name in ['party-assets.json','party-browser.json','party-android.json','rules-party.log','journey-frog.json','journey-mouse.json','journey-egg.json','队伍技能实拍.jpg','队伍面板.jpg','安卓队伍实拍.jpg']:take(QA/name)
for tag in ['party-pc','party-mobile']:
    if (QA/(tag+'-frames.json')).is_file():take(QA/(tag+'-frames.json'))
zipfile=BUILD/'奶娃·回响谷-游戏与建模工程.zip'
temporary=zipfile.with_suffix('.zip.tmp')
with ZipFile(temporary,'w',ZIP_DEFLATED,compresslevel=6) as z:
    for p in sorted(files):z.write(p,p.relative_to(ROOT).as_posix())
with ZipFile(temporary) as z:
    assert z.testzip() is None
    for k in ['game/index.html','game/runtime/valley.js','game/runtime/draco/draco_decoder_gltf.wasm','game/assets/valley-kit.glb','model/valley/回响谷-场景与生灵.blend']:assert k in z.namelist()
temporary.replace(zipfile)
print('PACKAGE',zipfile,len(files),zipfile.stat().st_size,hashlib.sha256(zipfile.read_bytes()).hexdigest())
