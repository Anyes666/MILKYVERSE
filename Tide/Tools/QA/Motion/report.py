"""Package motion evidence from independent Unity Editor Play Mode takes."""
import argparse
import csv
import hashlib
import html
import json
import math
from pathlib import Path
import shutil
import subprocess
from album import write as write_album

def rows(file):
    with file.open(encoding='utf-8-sig',newline='') as stream:
        return list(csv.DictReader(stream))

def sha(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()

def encode(folder,target):
    ffmpeg=shutil.which('ffmpeg')
    if not ffmpeg:
        from imageio_ffmpeg import get_ffmpeg_exe
        ffmpeg=get_ffmpeg_exe()
    inputs=[]; newest=0
    for prefix,count in [('blink',60),('move',720),('lead',60),('field',300)]:
        frames=sorted(folder.glob(prefix+'_*.jpg'))
        if frames != [folder/f'{prefix}_{i:04}.jpg' for i in range(count)]:
            raise ValueError(f'Incomplete recording {folder} {prefix}: {len(frames)}/{count}')
        newest=max(newest,max(file.stat().st_mtime_ns for file in frames))
        inputs+=['-framerate','30','-threads','2','-i',str(folder/(prefix+'_%04d.jpg'))]
    if not target.is_file() or target.stat().st_mtime_ns<newest:
        temp=target.with_suffix('.tmp.mp4')
        cmd=[ffmpeg,'-loglevel','error','-y',*inputs,'-filter_complex_threads','2','-filter_complex',
             '[0:v][1:v][2:v][3:v]concat=n=4:v=1:a=0,scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709',
             '-c:v','libx264','-threads','3','-preset','veryfast','-crf','15','-pix_fmt','yuv420p','-an',
             '-color_trc','bt709','-colorspace','bt709','-color_primaries','bt709','-movflags','+faststart',str(temp)]
        subprocess.run(cmd,check=True)
        temp.replace(target)
    check=subprocess.run([ffmpeg,'-v','error','-threads','2','-xerror','-i',str(target),
                         '-progress','pipe:1','-f','null','-'],capture_output=True,check=True,text=True)
    frames=int([line for line in check.stdout.splitlines() if line.startswith('frame=')][-1].split('=')[1])
    if frames!=1140:raise ValueError((target,frames))
    return sha(target)

def stopping_chart(records):
    if len(records)!=151:raise ValueError('Missing stop samples')
    left,right=52,754
    columns=('hairDeg','fabricDeg')
    height=max(5,math.ceil(max(float(r[col]) for r in records for col in columns)/5)*5)
    def path(col,scale,color):
        points=' '.join(f"{left+(right-left)*(float(r['fromStop'])+.5)/2.5:.1f},{194-158*float(r[col])/scale:.1f}" for r in records)
        return f'<polyline points="{points}" stroke="{color}" fill="none" stroke-width="2.3"/>'
    ticks=[]
    for i,label in enumerate(['−0.5','松键','0.5','1.0','1.5','2.0 秒']):
        x=left+(right-left)*i/5
        ticks.append(f'<path d="M{x} 36v158" stroke="{"#39727a" if i==1 else "#ccd7cd"}"/><text x="{x}" y="222" text-anchor="middle">{label}</text>')
    return f"""<svg viewBox="0 0 794 240" style="display:block;width:100%;max-width:820px;font-size:16px;fill:#22404a" role="img" aria-label="急停前后发梢和织物相对静止绑定姿态的转角">
      <text x="42" y="45" text-anchor="end">{height}°</text><text x="42" y="198" text-anchor="end">0°</text>
      <path d="M52 36H754M52 115H754M52 194H754" fill="none" stroke="#ccd7cd"/>
      {''.join(ticks)}{path('hairDeg',height,'#216889')}{path('fabricDeg',height,'#bb562b')}</svg>
      <p><b style="color:#216889">蓝线 · 发梢 {records[0]['hair']}</b>　<b style="color:#a44722">橙线 · 织物 {records[0]['fabric']}</b></p>
      <p>从松键前半秒录到两秒后，每秒 60 次。两条线是末端骨骼相对静止绑定姿势的本地转角，包含原动作和附加摆动。角色服装不同，织物分别取裙摆、披风或缎带。</p>"""

def main():
    p=argparse.ArgumentParser()
    p.add_argument('project',type=Path)
    p.add_argument('out',type=Path)
    p.add_argument('--surfaces-before',type=Path)
    p.add_argument('--first',type=int,default=12)
    p.add_argument('--last',type=int,default=24)
    p.add_argument('--rebuild',action='store_true',help='Require a new target folder')
    args=p.parse_args()
    out=args.out
    src=args.project
    qa=src/'Builds/PlayCheck'
    cards=json.loads((src/'Assets/Resources/TideRoster.json').read_text('utf-8-sig'))['cards']
    metrics=src/'Builds/HeadCache/metrics.json'
    head=json.loads(metrics.read_text('utf8'))
    out.mkdir(parents=True,exist_ok=not args.rebuild)
    shutil.copy2(metrics,out/'metrics.json')
    if args.first==12 and args.last==24:
        write_album(src,out,'Motion13')
        (out/'index.html').replace(out/'faces.html')
        jaw=json.loads((out/'jaw_summary.json').read_text('utf8'))
        if len(jaw)!=13 or any(d['travel'] is None or d['before'] is None or
                               max(d['after'],d['travel'])>.01 for d in jaw):
            raise ValueError('Missing or out-of-tolerance jaw measurements')
        surface=qa/'Motion13'/'surfaces.csv'
        def compare_surface(path,tracks):
            values=rows(path)
            expected={(c['id'],t,h) for c in cards[12:25] for t in range(tracks) for h in (30,60,120)}
            actual={(r['id'],int(r['track']),int(r['hz'])) for r in values}
            if len(values)!=len(expected) or expected!=actual:raise ValueError('Missing grade/step measurements')
            return values
        compare_surface(surface,5)
        shutil.copy2(surface,out/'surfaces.csv')
        if args.surfaces_before:
            compare_surface(args.surfaces_before,3)
            shutil.copy2(args.surfaces_before,out/'surfaces_before.csv')
    links=[];sections=[];index=[]
    order=[22,21,23,24,*range(12,21)]
    for hero in (i for i in order if args.first<=i<=args.last):
        card=cards[hero]
        key=card['id'];name=html.escape(card['display'])
        before=qa/'Baseline13'/key
        after=qa/'Motion13'/key
        dest=out/key
        dest.mkdir(exist_ok=True)
        movie=dest/'motion.mp4'
        digest=encode(after,movie)
        for file in ['contact.csv','track.csv','field.csv','grip.csv','release.csv','stage.csv','settle.csv','hands.csv']:
            shutil.copy2(after/file,dest/file)
        feet=rows(after/'contact.csv');grips=rows(after/'grip.csv')
        releases=rows(after/'release.csv')
        stage=rows(after/'stage.csv')
        settling=stopping_chart(rows(after/'settle.csv'))
        if {int(r['act']) for r in rows(after/'hands.csv') if int(r['act'])>=0}!=set(range(6)):
            raise ValueError('Incomplete hands '+key)
        if len(stage)!=18 or {int(r['hz']) for r in stage}!={30,60,120} or max(abs(float(r['delayFrames'])) for r in stage)>1.001:
            raise ValueError('Incomplete preview timing '+key)
        track=rows(after/'track.csv');field=rows(after/'field.csv')
        if len(track)!=1440 or [int(r['frame']) for r in field]!=list(range(-60,300)) or sorted(int(r['code']) for r in releases)!=list(range(6)):
            raise ValueError(f'Trace incomplete for {key}')
        if set(r['grounded'] for r in field)!={'True','False'} or not any(float(r['sail'])==1 for r in field):
            raise ValueError(f'Glide missing for {key}')
        if field[-1]['hero']==str(hero) or not any(r['hero']!=str(hero) and r['act']=='0' and r['fired']=='True' for r in field):
            raise ValueError('No swap and follow-up '+key)
        if {r['side'] for r in feet}!={'L','R'} or any(int(r['supportSamples'])<10 for r in feet):
            raise ValueError('Incomplete support windows '+key)
        maxDrift=max(float(r['maxHorizontalDriftMm']) for r in feet)
        depth=min(float(r['lowestRelativeMm']) for r in feet)
        releaseError=max(abs(float(r['errorSteps'])) for r in releases)
        if releaseError>1.001 or min(float(r['errorSteps']) for r in releases)<-.001:
            raise ValueError('Runtime release timing '+key)
        marks={r['code']:float(r['mark']) for r in releases}
        if any(abs(float(r['expected'])-marks[r['code']])>1e-4 for r in stage):
            raise ValueError('Timing mismatch between preview and runtime '+key)
        gripError=max([float(r['maxGripDriftMm']) for r in grips if r['socket']],default=None)
        socket=grips[0]['socket']
        if maxDrift>20 or depth< -10 or (gripError or 0)>1:
            raise ValueError('Out of range foot or grip '+key)
        grip=f'。{socket} 握点最大偏差 {gripError:.3f} 毫米' if socket else ''
        clear=[float(r['minFerruleHeightMm']) for r in grips if r['minFerruleHeightMm']]
        if clear:grip+=f'。伞尖探针相对角色落脚面最低 {min(clear):.1f} 毫米'
        index.append(dict(id=key,name=name,frames=1140,mp4Sha256=digest,driftMm=maxDrift,
                          penetrationMm=max(-depth,0),gripMm=gripError,socket=socket,maxReleaseErrorSteps=releaseError))
        links.append(f'<a href="#{key}">{name}</a>')
        releaseTable=[]
        for row in releases:
            code=row['code']
            title=['普攻一','普攻二','普攻三','重击','战技','爆发'][int(code)]
            delay=max(abs(float(sample['delayFrames'])) for sample in stage if sample['code']==code)
            mark=float(row['mark'])*1000
            actual=float(row['time'])*1000
            point=28+int(row['tick'])/60
            releaseTable.append(f'<tr><td><button onclick="jump(this,{point-.2:.3f})">{title}</button></td><td>{mark:.1f}</td><td>{actual:.1f}</td><td>{delay:.2f}</td></tr>')
        def image(file,old=False):
            local=('old_' if old else '')+file
            shutil.copy2((before if old else after)/file,dest/local)
            return f'<a href="{key}/{local}"><img loading="lazy" src="{key}/{local}" alt="{name} {local}"></a>'
        grid=''.join(f'<div class="heads"><b>{angle}°</b>'+''.join(image(f'head_{angle}_{k}.png') for k in range(4))+'</div>'
            for angle in [0,-45,45,180])
        comparison=''.join(f'<div class="pair"><b>{label}</b>'+image(file,True)+image(file)+'</div>'
            for label,file in [('转头','blink_0018.jpg'),('疾跑','move_0360.jpg'),('急停','move_0515.jpg'),
                               ('起跳','field_0070.jpg'),('滑翔','field_0090.jpg'),('出手','field_0140.jpg')])
        blink=''.join(image(f'blink_{i:04}.jpg') for i in [8,12,13,15,19,25])
        sections.append(f"""<section id="{key}">
        <h2>{name} <small>{key}</small></h2>
        <p>普攻「{html.escape(card['attack'])}」　战技「{html.escape(card['skill'])}」　爆发「{html.escape(card['burst'])}」</p>
        <video src="{key}/motion.mp4" preload="none" controls playsinline poster="{key}/field_0090.jpg"></video>
        <p><button onclick="speed(this,1)">原速</button><button onclick="speed(this,.25)">四分之一速</button>
        <button onclick="jump(this,0)">转头与眨眼</button><button onclick="jump(this,5)">起步</button>
        <button onclick="jump(this,12)">冲刺</button><button onclick="jump(this,18.5)">制动</button>
        <button onclick="jump(this,22.8)">受力</button><button onclick="jump(this,26)">实景</button><button onclick="jump(this,30.1)">跳跃</button>
        <button onclick="jump(this,32)">连击</button><button onclick="jump(this,34.1)">重击</button>
        <button onclick="jump(this,35.1)">战技</button><button onclick="jump(this,36.1)">爆发</button><button onclick="jump(this,37.3)">接击</button></p>
        <p>平地匀速支撑期的单脚最大水平漂移 {maxDrift:.3f} 毫米，探针最大沉地 {max(-depth,0):.3f} 毫米。
        三段普攻、重击、战技与爆发的首次释放和规则标记最大相差 {releaseError:.2f} 步{grip}。</p>
        <p class="data">{'　'.join(f'<a href="{key}/{file}.csv">{title}</a>' for file,title in [('track','动作台轨迹'),('field','实景轨迹'),('stage','展台时序'),('contact','支撑脚'),('release','释放时刻'),('grip','握点'),('hands','双手位置'),('settle','急停采样')])}</p>
        <details><summary>普攻、重击、战技与爆发时序</summary>
        <p>点击招式可从首次释放前 0.2 秒回看。实景一列取游戏动作时钟，展台一列取 30、60、120 Hz 三次演示相对标记的最大采样偏差，以各自采样步长计。</p>
        <table><thead><tr><th>招式</th><th>标记 / 毫秒</th><th>实景 / 毫秒</th><th>展台偏差 / 步</th></tr></thead>
        <tbody>{''.join(releaseTable)}</tbody></table></details>
        <details><summary>急停时发梢与织物的回摆</summary>{settling}</details>
        <details><summary>原模、绑定、展台与营地同镜对照</summary>
        <p>按列看原模、绑定、展台、营地。角色原有眼线标记倾角 {head[key]['eyeLineDegrees']:.2f}°。</p>{grid}
        <h3>自然眨眼</h3><div class="blink">{blink}</div></details>
        <details><summary>动作对比，左为冻结基线，右为修订版</summary>{comparison}</details>
        <p><a href="#top">回到人物目录</a></p></section>""")
        print(key,digest,flush=True)
    (out/'summary.json').write_text(json.dumps(index,ensure_ascii=False,indent=2),'utf8')
    page="""<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>回响谷 · 旅伴动作实录</title><style>
    body{margin:0 auto;max-width:1040px;padding:4vw;background:#f7f4ed;color:#183b43;font:16px/1.72 'Microsoft YaHei',sans-serif}
    h1,h2{font-family:'SimSun',serif}h1{font-size:clamp(28px,4vw,46px)}h2{margin:0 0 16px;font-size:28px}small{font:14px monospace;color:#517479}
    table{width:min(100%,700px);font-size:15px;border-collapse:collapse}td,th{padding:.3em;border-bottom:1px solid #bbc9bd;font-variant-numeric:tabular-nums;text-align:right}td:first-child,th:first-child{text-align:left}
    nav,a,summary{color:#14695b}nav{display:flex;flex-wrap:wrap;gap:8px 20px}summary{cursor:pointer;font-weight:bold;padding:9px 0}
    section{border-top:2px solid #94ada4;margin-top:32px;padding-top:26px}video{display:block;width:min(100%,768px);background:#122c35}
    img{display:block;width:100%}button{font:inherit;background:#e8eee7;border:1px solid #a1baac;color:#1c5749;border-radius:6px;padding:2px 9px;margin:2px;cursor:pointer}
    button:hover{background:#d5e6d7}.heads,.pair,.blink{display:grid;align-items:center;gap:4px;margin:4px 0}
    .heads{grid-template-columns:46px repeat(4,1fr)}.pair{grid-template-columns:46px repeat(2,1fr)}.blink{grid-template-columns:repeat(3,1fr)}
    p{max-width:58em}.data{font-size:14px}a{text-underline-offset:4px}
    </style><main id="top"><h1>回响谷 · 旅伴动作实录</h1>
    <p>每人 38 秒。前 2 秒在旅伴页转头与眨眼，随后 24 秒在独立动作台连续走、跑、转向、冲刺、急停和回望，最后播放受力动作。
    最后 12 秒在 Unity 东岭实景演示待机、折返、走跑、冲刺、急停、台沿起跳、下落时双击展翼、滑翔、主动收翼、低台落地、连击、重击、战技、爆发，再换人接击。</p>
    <p>Unity 编辑器播放模式，无声。按 60 Hz 驱动，每两步拍摄一帧。三段各自连续，原速播放为每秒 30 帧。为覆盖全部招式，演练在爆发前补满测试潮能。录制不代表设备帧率或真机表现。</p><nav>"""+''.join(links)+"""</nav>
    <details><summary>观测方法与限制</summary>
    <p>四个方向使用同一个透视镜头。原模按共同纹理坐标做上半脸刚体配准，保留眼线与嘴角原本的倾斜。绑定静止姿未播放动画，第三列是展台，第四列是营地实景。原模沿用原纹理，游戏使用现有角色着色器和压缩纹理，光泽与边缘有差异。
    <a href="metrics.json">原模与绑定的几何记录</a>按原始模型单位的千分之一计，覆盖头发与颈部，数据来自导入前，不能用来度量屏幕上的脸歪。</p>
    <p>动作台用脚本驱动真实角色控制骨架与位移，随身机位绕到侧面和背面，第 23 秒用脚本触发受击动作，实景调用游戏的移动及战斗逻辑，轨迹中 −60 至 −1 帧记录待机和折返。冻结基线在营地，修订版在东岭。跳跃和滑翔的触发方式、路线和地形均有变化。实景机位为避开前景和照顾体型调整过距离，初始姿态、场景、站位和释放时机也可能有差异。平地测量取预设匀速区间内的支撑相，剔除换挡、转向和腾空。漂移测脚踝相对本次支撑首帧的水平位移，沉地用鞋底采样点。双手位置相对人物根节点，单位为米。握点只测有刚性手持骨的五人，比较道具原点与手骨下的初始安装点，无法评估指尖接触、穿衣或道具挥击命中。招式编号 0 到 2 是普攻三段，3 是重击，4 和 5 为战技及爆发。释放误差按规则的首个触发步统计，不代表视觉、声音与敌人实际受伤之间的时差。</p>
    <p><a href="summary.json">实录校验值与审核指标</a></p></details>"""+''.join(sections)+"""</main>
    <script>function player(b){return b.closest('section').querySelector('video')}
    function speed(b,n){const v=player(b);v.playbackRate=n;v.play()}
    function jump(b,t){const v=player(b);v.currentTime=t;v.play()}
    document.addEventListener('play',e=>document.querySelectorAll('video').forEach(v=>{if(v!==e.target)v.pause()}),true)</script></html>"""
    if (out/'faces.html').is_file():
        page=page.replace('<nav>', '<p><a href="faces.html">四角度面部对照</a>　<a href="surfaces.csv">平地、斜坡和台阶测试数据</a></p><nav>',1)
        page=page.replace('平地测量取预设匀速区间内的支撑相','另用独立碰撞体测试，轨道 0 是平地，1 为 11° 斜坡，2 为每级高 7.2 厘米、进深 68 厘米的台阶，3 和 4 沿相同坡道和台阶下行。30、60、120 Hz 均指输入采样频率。平地测量取预设匀速区间内的支撑相')
        if args.surfaces_before:
            page=page.replace('测试数据</a>','测试数据</a>　<a href="surfaces_before.csv">改动前的平地与上行测试</a>',1)
    (out/'index.html').write_text(page,'utf8')

if __name__=='__main__':main()

