"""World-art regression scenes with the production ValleyView and a deterministic in-memory party.
Render angles are normal follow-camera inputs. This is not a completion test.
"""
import argparse, hashlib, json, os, subprocess, tempfile
from math import radians
from pathlib import Path
from playwright.sync_api import sync_playwright
from lantern_field import OUT, ORIGIN, ROOT

# Rule-space x, z, bearing clockwise from north, downward pitch (rad),
# camera distance, evening fraction, optional explicit height (platforms).
PLACES={
    'home': (3,-44,0,.22,7,0),
    'lantern': (2,-44,14,.15,7,1),
    'villa': (5.8,-32.2,23,.04,7,0),
    'meadow': (12,-44,31,.092,7,0),
    'orchard': (-22,24,-13,.093,6.5,0),
    'brook': (-5.9,-29,-7,.17,7.5,0),
    'river':(-6.2,-14.2,7,.18,8,1),
    'falls':(-31.6,5.9,9,-.13,8,0),
    'mill':(-185,79,-60,.035,8.1,0),
    'crag':(-178.5,87.2,-12,.06,7.6,1),
    'rest':(-175,112,-12,.17,7,0),
    'mushrooms':(-172,136,-2,.19,7,0),
    'forest':(-189,216,-23,.14,6,0),
    'grove':(-183,234,-55,.14,7,0),
    'bridge':(-11.5,233,90,.164,7.2,0),
    'bridge-glow':(5,233,-90,.093,8,1),
    'market':(5.5,98.7,33,.118,6.9,0),
    'post':(32,226,88,.119,6.8,0),
    'winds':(159,207,31,-.22,7,0),
    'wall':(176,225,0,-.04,7,0),
    'island':(184.2,242.6,42,.085,8,0,12.38),
    'summit':(174,230.7,-97,.025,7.2,1,17.89),
    'highlands':(100,320,-10,.07,7,0),
    'arena':(61,155,32,.21,7.5,1),
    'court':(5,408,0,-.17,9,0),
    'bells':(5,409,8,-.125,7,1),
    'dawn':(5,428,-173,.08,9,0),
    'sunset':(-13,421,-115,-.16,7,1),
    'sky':(61,277,-33,-.31,7,0),
    'stars':(-85,316,62,-.30,6,1),
    'south':(1.5,-53,179,.06,8,0),
    'far-east':(220,176,86,.015,8,0),
    'far-west':(-226,188,-90,.063,7.5,1),
    'north':(0,444,6,.05,6.7,0),
    'bank-root':(-20,445.56,0,.065,7,0),
    'bank-east':(25,445.56,0,.065,7,0),
    'bank-birch':(-19.3,444.9,-47,.12,5,0),
    'snow':(5,441,0,.112,7,0),
    'snow-lip':(5,445,0,.13,7,0),
    'snow-lamp':(4.1,438,-36,.03,4,0),
    'snow-dial':(5,437,0,.62,8.5,0),
    'snow-approach':(5,433,0,.136,7,0),
    'snow-sunset':(5,441,0,.224,7,1),
    'snow-high':(5,444,0,.12,6,0,40.25),
    'ridge':(98,439,-3,.035,7,0),
    'slide':(-21,257,15,-.17,7,0),
    'dusk-sky':(165,332,-116,-.31,7,1),
    'kites':(143,218,65,-.19,8,0),
    'strand':(-7.4,-29.5,-10,.37,5,0),
    'poplar':(65.6,242,132,-.14,6.7,0),
    'post-spring':(-37,-43,8,-.32,6,0),
    'mill-spring':(-200,45,0,-.31,6,0),
    'north-spring':(-14.7,233,-5,-.31,6,0),
    'mist':(-5.3,-25.4,-28,-.32,6,0),
    'leaves':(-63,221,21,-.19,7,0),
    'bells-rise':(4.2,402,4,-.31,6,0),
    'overlook':(7,395,-165,-.136,6,1),
    'south-banks':(35,-59,174,-.04,7.5,0)
}

# Optional frames also use the in-game album's free yaw and tilt.
WEATHER={"rain":"rain","shower":"rain","drips":"rain","afterglow":"bow","prism":"bow","prismsea":"bow","prismmist":"bow","firstsnow":"snow","nightfall":"snow","snowbound":"snow","lunarhalo":"bow","rainlights":"rain","whiteFir":"snow"}
SKIES={
    'rain':("home",0,None),
    'shower':("brook",0,0.099),
    'drips':("shoal",0,-0.588),
    'afterglow':("snow-high",0,0.217),
    'prism':("home",0,0.279),
    'prismsea':("west-shore",0,0.29),
    'prismmist':("sky",0,0.31),
    'firstsnow':("home",0,None),
    'nightfall':("snow-high",1,0.137),
    'snowbound':("milk-tree",0,0.3),
    'lunarhalo':("stars",1,0.412),
    'rainlights':("lantern",1,None),
    'whiteFir':("ridge",0,None),
    'sill':('sill',0,.439),
    'awning':('awning',0,.078),
    'otter':('otter',0,-.171),
    'basket':('basket',0,-.234),
    'trough':('trough',0,-.217),
    'hearth':('hearth',0,-.897),
    'rack':('rack',0,-.047),
    'angler':('angler',0,-.18),
    'nest':('nest',0,-.266),
    'post-lamp':('post-lamp',1,-.071),
    'ring':('ring',0,None),
    'ring-night':('ring',1,.037),
    'reflection':('reflection',0,None),
    'guide-cow':('guide-cow',0,-.128),
    'guide-post':('guide-post',0,-.076),
    'guide-wind':('guide-wind',0,-.12),
    'guardian':('guardian',0,-.147),
    'leaf-spirit':('leaf-spirit',0,-.03),
    'acorn':('acorn',0,-.106),
    'milk-tree':('milk-tree',0,.318),
    'milk-dawn':('milk-tree',1,.302),
    'wish-bells':('wish-bells',0,.35),
    'snow-night':('snow-lip',1,.088),
    'snow-falls':('snow-high',0,-.079),
    'snow-stars':('snow-high',1,.102),
    'snow-bands':('snow-lip',1,.356),
    'over-frost':('snow-lip',1,.718),
    'aurora':('snow-high',1,.296),
    'north-light':('north-spring',1,.421),
    'snow-dust':('snow-lamp',1,.215),
    'wish-wall':('wish-wall',0,.08),
    'inlet':('inlet',0,-.11),
    'port-lights':('inlet',1,-.06),
    'nectar':('nectar',0,-.24),
    'flower-road':('flower-road',0,None),
    'low-tower':('low-tower',0,None),
    'updraft':('updraft',0,None),
    'shoal':('shoal',0,-.683),
    'pond':('pond',0,-.361),
    'glimmer':('shoal',1,-.683),
    'saffron':('saffron',0,None),
    'violet':('violet',0,None),
    'azalea':('azalea',0,None),
    'poppy':('poppy',0,None),
    'bakery':('bakery',0,0.215),
    'bakery-night':('bakery',1,0.215),
    'kiln':('kiln',0,0.26),
    'kiln-night':('kiln',1,0.26),
    'windmill':('windmill',0,0.342),
    'windmill-night':('windmill',1,0.342),
    'stargazer':('stargazer',0,0.29),
    'stargazer-night':('stargazer',1,0.29),
    'lit-home':('home',1,None),
    'lanterns':('lantern',1,None),
    'milky':('sky',1,.41),
    'eight':('home',1,.374),
    'moon':('stars',1,.288),
    'bell-moon':('bells-rise',1,.352),
    'night-river':('brook',1,None),
    'star-summit':('summit',1,None),
    'cloudbank':('sky',0,.35),
    'sun':('summit',0,.195),
    'postal':('post-spring',0,.295),
    'northern':('north-spring',0,.532),
    'wheels':('mill-spring',0,.367),
    'glass':('west-shore',0,None),
    'star-shore':('west-shore',1,None),
    'stone-step':('stone-step',0,None),
    'court-swifts':('east-bell',0,.32),
    'spring-shallows':('spring-bed',0,None),
    'sun-ford':('east-ford',0,None)
}
# Additional viewpoints for the mirror, aerial flocks and nearby water.
EXTRA={
    'sill':(11.17,391.63,4,.021,4.42,0),
    'awning':(10.62,277.3,-57,.052,4.3,0),
    'otter':(-102.46,8.22,-34.38,.087,3.32,0),
    'basket':(9.67,-50.63,-27,.111,3.16,0),
    'trough':(3.87,-47.91,-164,.101,3.46,0),
    'hearth':(-1.87,-40.2,5,.252,3.16,0),
    'rack':(15.6,-26.5,217.4,.041,4.1,0),
    'angler':(-3.58,-37.3,-7,.109,3.95,0),
    'nest':(150,216.4,0,.185,3.86,0),
    'post-lamp':(-22.97,12.18,5.7,.061,3.25,0),
    'ring':(175.97,230.76,42,.027,7,0,17.89),
    'reflection':(-15.44825,-54,50,.79,5,0),
    'guide-cow':(5.8,-44.55,0,.11,3.7,0),
    'guide-post':(12.4,-41.57,0,.093,3.7,0),
    'guide-wind':(173,218,0,.082,3.9,0),
    'guardian':(5,414.3,0,.204,6.3,0),
    'leaf-spirit':(-15,249.9,180,.063,3.6,0),
    'acorn':(-184.5,106.5,180,.073,4.56,0),
    'milk-tree':(-187.7,229.4,-4,.082,8.9,0),
    'wish-bells':(-193.6,235.9,19,.041,6.3,0),
    'wish-wall':(-189,245.12,0,.052,4.4,0),
    'inlet':(1.46,-57.12,187,.35,6.4,0),
    'nectar':(27.9,-46.4,90,.028,5.45,0),
    'flower-road':(42,50,91,.172,6.6,0),
    'low-tower':(-125.67,60.24,-117,.342,6.4,0,7.64728),
    'updraft':(186,225,-20,-.191,7.1,0),
    'shoal':(-9.62,-30,-43,.696,3.5,0),
    'pond':(-5.7,-41,-89,.556,3.5,0),
    'saffron':(201,171,0,.127,5.7,0),
    'violet':(-87,213,15,.127,5.7,0),
    'azalea':(78,402,225,.127,5.7,0),
    'poppy':(27,-48,60,.127,5.7,0),
    'bakery':(19.46,-31.2,177,.014,7.9,0),
    'kiln':(-196.58,145.45,117.2,-.064,7.9,0),
    'windmill':(152.47,149.15,-37.73,-.036,7.9,0),
    'stargazer':(61.85,360.30,-159,.04,7.9,0),
    'west-shore':(-14.6,-41,71,.075,6.5,0),
    'stone-step':(-10.84,-32,85,.228,7.5,0),
    'east-bell':(14,405,43,-.18,7,0),
    'spring-bed':(-7.05,3,-65,.24,6,0),
    'east-ford':(-5.96,-41,-101,.095,6.6,1)
}

TRAVELLERS=('frog','mouse','aban','egg','ember','brook','gale','moss','volt','frost','dune','luna')
WINGS=['wing-'+n for n in TRAVELLERS]+['side-'+n for n in TRAVELLERS]
def shoot(path,bundle,chosen,quality,width):
    path.mkdir(parents=True,exist_ok=True)
    errors=[]
    shots={}
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',args=['--enable-gpu','--use-angle=d3d11'])
        p=b.new_page(viewport=dict(width=width,height=round(width*9/16)))
        p.on('pageerror',lambda ex:errors.append(str(ex)))
        def report(m):
            if m.type=='error':
                errors.append(m.text[:600])
                if len(errors)<18:print(m.text[-600:],flush=True)
        p.on('console',report)
        p.on('response',lambda r:errors.append([r.status,r.url]) if r.status>=400 else None)
        p.route('**/runtime/valley.js*',lambda route:route.fulfill(path=bundle,content_type='application/javascript'))
        p.goto(ORIGIN+'adventure.html?trial=play&slot=vista-42192ac7fb')
        p.wait_for_function("()=>!!window.drawVista||!!document.body.dataset.error",timeout=60000)
        assert p.locator('body').get_attribute('data-error') is None,errors
        if 'contact' in chosen:
            heights=p.evaluate('()=>window.structureContact()')
            (path/'feet.json').write_text(json.dumps(heights,ensure_ascii=False),encoding='utf-8')
        for k in chosen:
            if k=='contact':continue
            where,night,tilt=SKIES.get(k,('summit' if k in WINGS else k,0,None))
            x,z,a,pitch,zoom,dusk,*level=(PLACES if where in PLACES else EXTRA)[where]
            args=[x,z,radians(a),pitch,zoom,max(dusk,night),level[0] if level else None,quality,28,night,tilt]
            if k in WEATHER:
                args.extend([None,0,False,WEATHER[k]])
            if k in WINGS:
                which=k.split('-')[1]
                offset=0 if k.startswith('wing') else 1.87
                args=[181,238,radians(-91.4),.21,6.6,0,20.36,quality,28,0,None,which,offset,False]
            elif k=='guardian':
                args.extend([None,0,True])
            sample=p.evaluate("q=>Promise.race([window.drawVista(q),new Promise((_,fail)=>setTimeout(()=>fail(Error('画面未就绪')),15000))])",args)
            sample['input']=args
            shots[k]=sample
            p.screenshot(path=path/(k+'.jpg'),quality=93)
            print(k,sample['triangles'],[round(x,2) for x in sample['eye']],flush=True)
            if errors:raise AssertionError(errors[:4])
        result=dict(method='ValleyView camera QA, static actor, party in RAM, no player slot',chrome=b.version,
                testBundleSha256=hashlib.sha256(bundle.read_bytes()).hexdigest(),quality=quality,shots=shots,errors=errors)
        (path/'vistas.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
        b.close()
    assert not errors,errors

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--out',type=Path,default=OUT/'world'/'after')
    p.add_argument('--bundle',type=Path)
    p.add_argument('--width',default=1600,type=int)
    p.add_argument('--quality',default='high',choices=['high','medium','low'])
    p.add_argument('--sky',action='store_true',help='Include separate photo-mode and starry night samples')
    p.add_argument('--wings',action='store_true',help='All playable actors, static Glide from the back and the side')
    p.add_argument('places',nargs='*')
    opt=p.parse_args()
    with tempfile.TemporaryDirectory(dir=ROOT/'valley/node_modules',prefix='test-landscape-') as tmp:
        file=opt.bundle.resolve() if opt.bundle else Path(tmp)/'vistas.js'
        if not opt.bundle:
            subprocess.run(['node','tests/vistas.mjs',str(file)],cwd=ROOT/'valley',check=True)
        shoot(opt.out,file,opt.places or (WINGS if opt.wings else list(PLACES)+(list(SKIES) if opt.sky else [])),opt.quality,opt.width)
