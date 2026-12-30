"""Inspect nine in-game actors in WebGL 1 and WebGL 2 in isolated Chrome.
Usage: python -B tests/star_faces.py. No network, player saves or game pages.
"""
from pathlib import Path
from hashlib import sha256
import base64, json, subprocess
from playwright.sync_api import sync_playwright
import numpy as np
from PIL import Image

ROOT=Path(__file__).resolve().parent.parent
ASSETS=ROOT.parent/'game/assets'
PANEL=ROOT/'node_modules/.starfall/faces'
DIST=ROOT.parent/'verification/valley/starfall/眼神与表情'
SHADERS=['starSilk.ts','starSilkFace.ts','light.ts','visemes.ts']
# Rest-space eye line, close-up height, horizontal centre, face height, centre.
CAM={
 'eve':(1.004,.062,-.008,.186,.994),'verna':(1.005,.056,-.004,.173,.995),
 'sunny':(.865,.138,0,.298,.85),'peach':(.778,.166,0,.398,.773),
 'aster':(.726,.166,0,.39,.72),'shiori':(1.05,.066,-.001,.19,1.04),
 'mio':(1.049,.050,.013,.16,1.04),'milu':(.918,.103,.011,.258,.905),
 'serenna':(1.005,.042,-.004,.145,.998)
}

def digest(p):
    return sha256(p.read_bytes()).hexdigest()

def jobs():
    def grid(actors,mods,w,h,mode='face',cols=None):
        batch=[]
        for k in actors:
            eye,tight,x,bust,y=CAM[k]
            origin=dict(width=w,height=h,mode='silk',id=k,base='/game/assets/',ortho=True,tilt=0.,
                        span=tight if mode=='eye' else bust,level=eye if mode=='eye' else y,x=x)
            for mod in mods:
                batch.append({**origin,**mod})
        return dict(shots=batch,cols=cols or len(mods))
    ids=list(CAM)
    for index,group in enumerate([ids[:5],ids[5:]],1):
        yield 'eyes'+str(index),grid(group,[dict(lid=v) for v in (0,.6,1)],512,183,'eye')
        yield 'speech'+str(index),grid(group,[dict(lid=b,talk=t,smile=s) for b,t,s in
             [(0,0,0),(0,.46,.21),(0,1,0),(.58,.52,.5),(1,0,0)]],324,244)
        # The same jaw at two widths catches regressions in the rounded channel.
        # The open neutral smile in Sunny's source model straddles talk==0.
        lips=grid(group,[dict(lid=0,talk=t,curve=c) for t,c in
                [(0,0),(.88,-.08),(.52,-.85),(.52,.95),(.69,.88)]],264,228)
        for i,shot in enumerate(lips['shots']):
            shot['articulate']=True
            if i%5==4:shot['yaw']=-.48
        yield 'lips'+str(index),lips
        yield 'gaze'+str(index),grid(group,[dict(lid=0,lookX=x,lookY=y) for x,y in
            [(-.29,-.09),(0,0),(.29,.09)]],512,183,'eye')
        yield 'turn'+str(index),grid(group,[dict(yaw=a,lid=b,talk=t) for a,b,t in
            [(-.8,0,.73),(.69,0,.47),(-.7,1,0),(.77,1,0)]],320,235)
        yield 'weather'+str(index),grid(group,[dict(yaw=a,turn=a,dusk=d,stars=s,bow=b,snow=i) for a,d,s,b,i in
            [(-1.,0,0,0,0),(1.84,0,0,0,0),(0,1,0,0,0),(0,1,1,0,0),(-.3,0,0,1,0),(-.8,0,0,0,1)]],239,202)
    yield 'mark',grid(['mio'],[dict(lid=b,level=1.044,span=.057,x=.013,yaw=a,turn=a)
                               for b,a in [(0,0),(1,0),(0,1.84)]],550,244)
    yield 'focus',grid(['serenna'],[dict(lid=0,level=1.004,span=.038,x=0,yaw=a,turn=a,dusk=d,stars=d)
                                for a,d in [(0,0),(1.84,0),(0,1)]],550,244)
    yield 'winter',grid(['serenna'],[dict(span=.066,level=.993,x=-.003,turn=a,talk=t,lid=l)
                              for a,t,l in [(0,0,0),(0,.5,1),(.44,0,0),(-.51,.86,.35)]],520,355,cols=2)
    yield 'rouge',grid(['serenna'],[dict(span=.031,level=.978,x=-.001,talk=t,curve=c)
                          for t,c in [(0,0),(.6,0),(1,.18),(.62,.91),(.56,-.69),(.2,.26)]],395,218,cols=3)
    yield 'nine',grid(ids,[dict(level=.57,span=1.24,tilt=.04,ortho=False,x=0)],345,528,cols=3)
    for index,group in enumerate([ids[:5],ids[5:]],1):
        yield 'actions'+str(index),grid(group,[dict(clip=c,t=p,lid=-1,smile=-1,talk=t,dusk=d,stars=d,level=.77,span=.828)
                for c,p,t,d in [('Greet',.32,.6,0),('Taste',.5,0,0),('Hurt',.32,0,1),('Run',.3,.6,1)]],288,343)

def capture(client,version,folder,batches):
    errors=[]
    browser=client.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--enable-unsafe-swiftshader'])
    try:
        page=browser.new_page()
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda e:errors.append(e.text[:240]) if 'ERROR:' in e.text else None)
        def route(r):
            url=r.request.url
            if url.startswith('http://faces.local/?'):
                r.fulfill(body='<html><body><script type="module" src="/test.js"></script></body></html>',content_type='text/html')
            elif url=='http://faces.local/test.js':
                r.fulfill(path=PANEL/'studio.js',content_type='text/javascript')
            elif url in {'http://faces.local/game/assets/party-'+k+'.glb' for k in CAM}:
                r.fulfill(path=ASSETS/url.rsplit('/',1)[-1],content_type='model/gltf-binary')
            else:
                r.abort()
        page.route('**/*',route)
        page.goto('http://faces.local/?gl'+str(version))
        page.wait_for_function('!!window.loaded',timeout=30000)
        assert page.evaluate('window.version')==version
        for key,value in batches.items():
            b64=page.evaluate('v=>window.grid(v)',value)
            (folder/(key+'.png')).write_bytes(base64.b64decode(b64.split(',')[1]))
            assert not errors,errors
            print('WebGL',version,key,flush=True)
        return page.evaluate('navigator.userAgent')
    finally:
        browser.close()

def check(out,batches):
    per={}
    for key,grid in batches.items():
        def read(v):
            return np.asarray(Image.open(out/str(v)/(key+'.png')))[:,:,:3].astype(np.int16)
        a,b=read(1),read(2)
        d=np.abs(a-b)
        per[key]={'samples':len(grid['shots']),'mae_255':round(float(d.mean()),4),'p99':int(np.percentile(d,99)),
                  'max':int(d.max()),'sha256':[digest(out/str(n)/(key+'.png')) for n in (1,2)]}
        # This 5.7 cm crop has a dense lock over Mio's eye. The previous
        # paired reference measured 1.406 / 15 here before the lid changes.
        mae_cap,p99_cap=(1.42,15) if key=='mark' else (1.5,13)
        if key.startswith('gaze'):
            # The eyelid sweep mixes an open, a mid-blink and a closed eye.
            # A full-open gaze needs a matched baseline rather than the lower
            # average across the painted lids. The pre-gaze group's open shot
            # measured 1.44 / 15 (3d5e6a61234c, eyes2.png, first column).
            w=grid['shots'][0]['width']
            controls=[np.asarray(Image.open(out/str(n)/('eyes'+key[-1]+'.png')))[:,:w,:3].astype(np.int16)
                      for n in (1,2)]
            assert all(np.array_equal(x[:,w:2*w],c) for x,c in zip((a,b),controls)),key
            baseline=np.abs(controls[0]-controls[1])
            assert baseline.mean()<1.5 and np.percentile(baseline,99)<=15,(key,'neutral',per[key])
            for i in (0,2):
                col=d[:,i*w:(i+1)*w]
                delta=col.mean()-baseline.mean()
                tail=int(np.percentile(col,99)-np.percentile(baseline,99))
                per[key]['delta'+str(i)]={'mae_255':round(float(delta),4),'p99':tail}
                assert delta<.04 and tail<=1,(key,i,per[key])
        else:
            assert d.mean()<mae_cap and np.percentile(d,99)<=p99_cap,(key,per[key])
        for data in [a,b]:
            if key=='mark':
                # Beauty mark below the eye must survive the blink.
                # Her head turns around the model origin. The optic centre
                # sits 13 mm to its side, shifting the mark in the last view.
                for x in (401,951,1571):
                    region=data[146:153,x-5:x+6,1]
                    assert region.min()<95 and np.count_nonzero(region<108)>6,key
            if key=='winter':
                # Both marks persist on the cheek with open and closed eyes.
                for start in (0,520):
                    for x,y in ((406,169),(409,186)):
                        patch=data[y-4:y+5,start+x-5:start+x+6,1]
                        assert int(patch.max()-patch.min())>29,(key,start,x,y,int(patch.min()))
            if key=='rouge':
                for top in (0,218):
                    for x in (0,395,790):
                        # Dark cracks outside the mouth opening were visible
                        # at rest and when the jaw opened. Inspect the corner,
                        # excluding the moving interior and upper lip seam.
                        edge=data[top+117:top+143,x+253:x+281,0]
                        assert edge.min()>62,(key,top,x,edge.min())
            if key=='focus':
                for i in (0,550,1100):
                    for x,y in [(126,125),(379,109)]:
                        patch=data[y-7:y+7,i+x-15:i+x+15,1]
                        assert patch.max()-patch.min()>74,key
            if key.startswith('gaze'):
                w,h=(grid['shots'][0][name] for name in ('width','height'))
                for start in range(0,len(data),h):
                    pair=data[start:start+h]
                    diff=np.max(abs(pair[:,:w]-pair[:,2*w:]),axis=2)
                    assert np.count_nonzero(diff>10)>23,(key,start,np.count_nonzero(diff>10))
            if key.startswith('lips'):
                w,h=(grid['shots'][0][name] for name in ('width','height'))
                for start in range(0,len(data),h):
                    cell=data[start:start+h]
                    diff=np.max(abs(cell[:,2*w:3*w]-cell[:,3*w:4*w]),axis=2)
                    assert np.count_nonzero(diff>12)>11,(key,start,np.count_nonzero(diff>12))
            if key.startswith(('eyes','speech')):
                w=grid['shots'][0]['width']
                h=grid['shots'][0]['height']
                for top in range(0,len(data),h):
                    change=np.max(abs(data[top:top+h,0:w]-data[top:top+h,2*w:3*w]),axis=2)
                    assert np.count_nonzero(change>12)>65,(key,top)
    return per

def main():
    PANEL.mkdir(parents=True,exist_ok=True)
    files={name:digest(ROOT/'src'/name) for name in SHADERS}
    files.update({k:digest(ASSETS/f'party-{k}.glb') for k in CAM})
    files.update({name:digest(ROOT/'tests'/name) for name in ['star_faces.py','star_faces.ts']})
    code=sha256(json.dumps(files,sort_keys=True).encode()).hexdigest()[:12]
    out=DIST/code
    subprocess.run(['node','-e',"""require('esbuild').buildSync({entryPoints:['tests/star_faces.ts'],
      format:'esm',target:'es2022',bundle:true,outfile:'node_modules/.starfall/faces/studio.js'})"""],cwd=ROOT,check=True)
    browsers={}
    batches=dict(jobs())
    with sync_playwright() as client:
        for version in (1,2):
            path=out/str(version)
            path.mkdir(parents=True,exist_ok=True)
            browsers[version]=capture(client,version,path,batches)
    report={'inputs':files,'versions':browsers,'comparison':check(out,batches),'posesPerRenderer':sum(len(v['shots']) for v in batches.values())}
    (out/'faces.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    print(out,report['posesPerRenderer'],'shots each')

if __name__=='__main__':
    main()
