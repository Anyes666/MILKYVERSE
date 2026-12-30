"""Copy untouched Play Mode frames to a local, standalone four-camera viewer."""
import argparse
import csv
import html
import json
from pathlib import Path
import shutil

def jaw(file):
    with file.open(encoding='utf-8-sig') as stream:return list(csv.DictReader(stream))

def write(project,out,folder='Motion13Sample'):
    qa=project/'Builds/PlayCheck'
    cards=json.loads((project/'Assets/Resources/TideRoster.json').read_text('utf-8-sig'))['cards']
    metrics=project/'Builds/HeadCache/metrics.json'
    detail=json.loads(metrics.read_text('utf8'))
    out.mkdir(parents=True,exist_ok=True)
    shutil.copy2(metrics,out/'metrics.json')
    data=[]
    for hero in [22,21,23,24]+list(range(12,21)):
        card=cards[hero]
        key=card['id'];name=html.escape(card['display'])
        item=qa/folder/key
        dest=out/key
        dest.mkdir(exist_ok=True)
        for angle in [0,-45,45,180]:
            for take in range(4):
                file=item/f'head_{angle}_{take}.png'
                shutil.copy2(file,dest/file.name)
        light=item/'jaw_travel.csv'
        if light.is_file():
            shutil.copy2(light,dest/light.name)
            for angle in [0,-45,45,180]:
                file=item/f'head_{angle}_travel.png'
                shutil.copy2(file,dest/file.name)
        old=qa/'JawBefore'/key/'jaw.csv'
        if old.is_file():shutil.copy2(old,dest/'jaw_before.csv')
        shutil.copy2(item/'jaw.csv',dest/'jaw.csv')
        rows=jaw(item/'jaw.csv')
        previous=jaw(old) if old.is_file() else []
        def peak(items):
            return max(float(row['worstMm']) for row in items) if items else None
        if previous and [r['vertices'] for r in previous]!=[r['vertices'] for r in rows]:
            raise ValueError('Inconsistent measured mouth zone '+key)
        data.append(dict(id=key,name=name,angle=round(detail[key]['eyeLineDegrees'],2),
                         count=int(rows[0]['vertices']),after=peak(rows),before=peak(previous),
                         travel=peak(jaw(light)) if light.is_file() else None))
    (out/'jaw_summary.json').write_text(json.dumps(data,ensure_ascii=False,indent=2),'utf8')
    page="""<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>回响谷 · 旅伴面部对照</title>
    <style>
    *{box-sizing:border-box}body{margin:0;padding:30px max(3vw,(100vw - 1420px)/2);color:#203e48;background:#f8f5eb;font:16px/1.68 'Microsoft YaHei',sans-serif}
    h1,h2{font-family:'SimSun',serif;line-height:1.25}h1{font-size:clamp(26px,3.7vw,46px);margin:4px 0}h2{font-size:28px;margin:0}
    p{margin:8px 0 14px;max-width:75em}button{cursor:pointer;border:1px solid #b8cbc3;background:#faf9f4;color:#205546;border-radius:7px;padding:6px 14px;font:inherit}
    button:hover,button.active{background:#176052;color:white}a{color:#176052;text-underline-offset:3px}nav{display:flex;flex-wrap:wrap;gap:6px}
    article{border-top:2px solid #94ada4;margin-top:23px;padding-top:19px}.deck{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:15px}
    .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:9px}figure{margin:0}figcaption{font-weight:bold;padding:7px 0 6px}
    img{display:block;width:100%;border-radius:3px}details{margin-top:14px;padding:12px 0;border-top:1px solid #a4bbb2}
    summary{cursor:pointer;color:#176052;font-weight:bold}small{display:block;color:#536867;font-size:14px}
    @media(max-width:800px){.grid{grid-template-columns:repeat(2,1fr)}body{font-size:14px;padding:12px}button{padding:5px 9px}}
    </style><main><h1>回响谷 · 旅伴面部对照</h1>
    <p>选一位旅伴，切换正面、左右斜侧与背面。四列保持同一镜头距离与视角，点击可看原始画面。</p>
    <nav id="names"></nav><article><div class="deck"><h2 id="who"></h2><nav id="angles"></nav></div>
    <div class="grid" id="photos"></div><p id="info"></p><small id="refs"></small>
    <details id="detail"><summary>查看同角度的轻量模型</summary>
    <div class="grid" id="light"></div><p id="lightInfo"></p></details>
    <details><summary>如何阅读对照与测量值</summary>
    <p>原模一列直接读取角色原始 GLB 的头部网格与纹理，用共有的纹理坐标匹配上半脸顶点，整体旋转和平移到绑定坐标系，不单独调整嘴角和下颌。原本歪头的角色保留原姿。眼线角取自设计眼位标记，不随相机变化。</p>
    <p>静止绑定一列没有动作。展台与营地两列使用游戏实际角色和待机姿势。营地含环境光、自然眨眼和场景遮挡。所有画面均在 Unity 编辑器播放模式拍摄。原模、角色材质、法线、压缩纹理与环境光有差异，这里仅比较几何与外观，不代表真机表现。</p>
    <p>下半脸压力测试只转动头骨，左右各偏航 26° 并俯转 7°。取静止坐标落在眼线下方 0.32 至 0.85 个脸部纵半径、中心左右 0.46 个横半径的前表面顶点。把蒙皮后的位置与随头骨刚性运动的目标比较，报告两次测试中的最大偏差。此处使用实际角色缩放，单位为毫米。采样窗可能覆盖口鼻外的发丝，不能据此判断所有面部细节。</p>
    <p><a href="metrics.json">原模和绑定 GLB 的哈希与几何配准记录</a>　<a href="jaw_summary.json">13 人下半脸测试汇总</a></p></details></article></main>
    <script>
    const actors=DATA,labels=['原始模型','静止绑定','旅伴展台','营地待机'],angles=[[0,'正面'],[-45,'−45°'],[45,'+45°'],[180,'背面']];
    let hero=actors.findIndex(a=>a.id===location.hash.slice(1));if(hero<0)hero=2;
    let angle=0;
    function choose(nav,items,callback){items.forEach(([k,name])=>{const b=document.createElement('button');b.textContent=name;b.dataset.key=k;b.onclick=()=>{callback(k);render()};nav.append(b)})}
    const by=id=>document.getElementById(id);
    choose(by('names'),actors.map((a,i)=>[i,a.name]),i=>{hero=i;location.hash=actors[i].id});
    choose(by('angles'),angles,k=>angle=k);
    function render(){
      const a=actors[hero];by('who').textContent=a.name;
      document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',+b.dataset.key===(b.parentNode.id==='names'?hero:angle)));
      by('photos').innerHTML=labels.map((name,i)=>{const f=a.id+'/head_'+angle+'_'+i+'.png';return '<figure><figcaption>'+name+'</figcaption><a href="'+f+'"><img src="'+f+'" alt="'+a.name+name+'"></a></figure>'}).join('');
      by('info').textContent='原有眼位标记倾角 '+a.angle+'°。下半脸取样 '+a.count+' 个顶点，固定转头时最大偏差'+(a.before===null?'为 '+a.after+' 毫米。':'由 '+a.before+' 毫米变为 '+a.after+' 毫米。');
      by('detail').hidden=a.travel===null;
      if(a.travel!==null){
        by('light').innerHTML=[['1','精细绑定'],['travel','轻量绑定']].map(([k,text])=>{const f=a.id+'/head_'+angle+'_'+k+'.png';return '<figure><figcaption>'+text+'</figcaption><a href="'+f+'"><img src="'+f+'" alt="'+a.name+text+'"></a></figure>'}).join('');
        by('lightInfo').innerHTML='两者共用骨架和材质，经同样的转头测试，轻量模型的下半脸最大偏差为 '+a.travel+' 毫米。<a href="'+a.id+'/jaw_travel.csv">查看数据</a>';
      }
      by('refs').innerHTML=(a.before===null?'':'<a href="'+a.id+'/jaw_before.csv">修订前数据</a>　')+'<a href="'+a.id+'/jaw.csv">本次测量数据</a>';
    }
    window.addEventListener('hashchange',()=>{const n=actors.findIndex(a=>a.id===location.hash.slice(1));if(n>=0){hero=n;render()}});render()
    </script></html>"""
    (out/'index.html').write_text(page.replace('DATA',json.dumps(data,ensure_ascii=False)),'utf8')

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('project',type=Path)
    p.add_argument('out',type=Path)
    p.add_argument('--folder',default='Motion13Sample')
    a=p.parse_args()
    write(a.project,a.out,a.folder)

