"""Compile our existing valley assets for the Unity player. All originals are read only."""
from pathlib import Path
from PIL import Image
import json, re, shutil, io, argparse, csv, struct

PROJECT = Path(__file__).resolve().parents[1]
ROOT = PROJECT.parent
GAME = ROOT / 'game/assets'
OUT = PROJECT/'Assets/Resources'
WORK = ROOT/'valley/node_modules/.tide/generated'


def write(dest, data):
    dest.parent.mkdir(parents=True, exist_ok=True)
    if not dest.exists() or dest.read_bytes() != data:
        dest.write_bytes(data)


def build_data():
    data = {}
    for config in ('party-moves.json', 'tide/party-moves.json'):
        data.update(json.loads((ROOT/'valley/art'/config).read_text('utf-8')))
    names = {}
    for line in (ROOT/'docs/体验优先/全员动作表.md').read_text(encoding='utf-8').splitlines():
        matched = re.match(r'^\| ([a-z_]+) (.+?) \|', line)
        if matched:
            names[matched[1]] = matched[2].split(' → ')[-1]
    cards = []
    portraits=json.loads((ROOT/'valley/art/tide/faces.json').read_text('utf-8'))
    old=(ROOT/'valley/src/starSilkFace.ts').read_text('utf8').split('export const portraits:',1)[1].split('\n};',1)[0]
    for key,record in re.findall(r'(\w+):\s*\{([^{}]+)\}',old):
        portraits[key]={name:[float(v) for v in values.split(',')] for name,values in re.findall(r'(\w+):\s*\[([^\]]+)\]',record)}
    for i,(key,c) in enumerate(data.items()):
        c['id'] = key
        c['display'] = names[key]
        c['colorRgb'] = int(c['color'][1:],16)
        c['early'] = i < 12
        with (GAME/f'party-{key}.glb').open('rb') as file:
            raw=file.read(20); model=json.loads(file.read(struct.unpack_from('<I',raw,12)[0]))
        top=max(model['accessors'][part['attributes']['POSITION']]['max'][1] for mesh in model['meshes'] for part in mesh['primitives'])
        c['height']=max(1.22,top*c['scale'])
        if key in portraits:
            data=portraits[key]
            c['faceX']=sum(data[eye][0] for eye in ['left','right'])*.0005*c['scale']
            c['faceY']=sum(data[eye][1] for eye in ['left','right'])*.0005*c['scale']
        else:
            c['faceX']=0
            c['faceY']=c['height']*.67
        cards.append(c)
        for prefix,folder in [('portrait','Heads'),('walk','Banners')]:
            name=GAME/f'{prefix}-{key}.webp'
            with Image.open(name) as pic:
                dest=io.BytesIO()
                pic.save(dest, format='PNG')
                write(OUT/folder/(key+'.png'),dest.getvalue())
    assert len(cards)==25
    with (PROJECT/'景物表.tsv').open(encoding='utf-8-sig') as f:
        points=[]
        for r in csv.DictReader(f,delimiter='\t'):
            if r['素材类型']=='场景':
                points.append(dict(id=int(r['编号']),title=r['名称'],zone=['回响谷','纸风群岛','倒花城','无钟海'].index(r['区域'])))
    assert len(points)==97
    write(OUT/'TideRoster.json',json.dumps(dict(cards=cards,views=points),ensure_ascii=False,indent=1).encode('utf8'))
    for old,new in [('一碗潮声','tide'),('星锤回弹','hammer'),('纸燕剪风','swift'),('花幕绽盾','petal'),('金鱼收线','reel'),('鲸背起潮','whale')]:
        write(OUT/'Music'/(new+'.wav'),(ROOT/'docs/归潮篇/试听'/(old+'.wav')).read_bytes())


def build_font():
    from fontTools.ttLib import TTFont
    from fontTools.varLib.instancer import instantiateVariableFont
    from fontTools import subset
    src = Path('C:/Windows/Fonts/NotoSansSC-VF.ttf')
    cached=WORK/'static.ttf'
    if not cached.exists():
        font=TTFont(src)
        assert 'SIL Open Font License' in font['name'].getDebugName(13)
        WORK.mkdir(exist_ok=True,parents=True)
        instantiateVariableFont(font,{'wght':570},inplace=True)
        font.save(cached)
    font=TTFont(cached)
    alphabet=''.join(p.read_text(encoding='utf-8-sig') for p in list((PROJECT/'Assets/Tide/Runtime').glob('*.cs'))+[PROJECT/'景物表.tsv',OUT/'TideRoster.json',OUT/'OldValley/Journey.json'])
    alphabet += ''.join(p.read_text(encoding='utf-8-sig') for p in OUT.rglob('Journal*.json'))
    alphabet += '一二三四五六七八九十百千万壹贰叁「」『』。，、！……？（）【】～－＋，诶~⇧↑↓←→·－−×÷°％·▶◆◇★☆✓▸！0123456789 '
    subsetter=subset.Subsetter()
    subsetter.populate(unicodes=sorted(set(map(ord,alphabet)).union(range(32,127))))
    subsetter.subset(font)
    for i,text in [(1,'Harbor Note'),(2,'Regular'),(3,'MilkWa Harbor Note 1'),(4,'Harbor Note'),(6,'HarborNote')]:
        font['name'].setName(text,i,3,1,0x409)
    out=io.BytesIO()
    font.recalcTimestamp=False
    font.save(out)
    write(OUT/'HarborNote.ttf',out.getvalue())
    print('HarborNote',len(font.getBestCmap()),'glyphs')
    

if __name__=='__main__':
    build_data()
    build_font()
