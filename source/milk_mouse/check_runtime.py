"""Open the exported binary with the project's local game-engine dependencies."""
from pathlib import Path
import base64
import io
import json
import subprocess
import threading
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from PIL import Image,ImageFont,ImageDraw
from playwright.sync_api import sync_playwright

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1];OUT=ROOT/'model'/'milk_mouse';QA=ROOT/'verification'/'milk_mouse'
WORK=QA/'work'
def main():
    bundler=ROOT/'valley'/'node_modules'/'esbuild'
    dest=WORK/'engine-check.js'
    script="require(process.argv[1]).buildSync({entryPoints:[process.argv[2]],outfile:process.argv[3],nodePaths:[process.argv[4]],bundle:true,minify:true,logLevel:'warning'});"
    subprocess.run(['node','-e',script,str(bundler),str(HERE/'engine-check.js'),str(dest),str(bundler.parent)],check=True)
    markup=b'<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><style>*{margin:0}canvas{display:block;width:458px;height:458px}</style><canvas width="458" height="458"></canvas><script src="/engine-check.js"></script>'
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            assets={'/':('text/html',markup),'/engine-check.js':('application/javascript',dest),
                    '/MilkMouse.glb':('model/gltf-binary',OUT/'MilkMouse.glb')}
            if self.path not in assets:self.send_error(404);return
            typ,src=assets[self.path]
            body=src if isinstance(src,bytes) else src.read_bytes()
            self.send_response(200);self.send_header('Content-Type',typ);self.send_header('Content-Length',str(len(body)))
            self.end_headers();self.wfile.write(body)
        def log_message(self,*args):pass
    report={};errors=[];frames=[]
    font=ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',16)
    with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server:
        thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
        try:
            with sync_playwright() as pw:
                b=pw.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',
                                     headless=True,args=['--enable-gpu','--use-angle=d3d11','--disable-background-timer-throttling'])
                p=b.new_page(viewport={'width':458,'height':458},device_scale_factor=1)
                p.on('pageerror',lambda e:errors.append(str(e)))
                p.on('console',lambda m:errors.append(m.text[:350]) if m.type=='error' else None)
                p.goto('http://127.0.0.1:%d/'%server.server_port)
                p.wait_for_function('()=>window.actorReport || window.actorError',timeout=90000)
                if p.evaluate('window.actorError || null'):raise RuntimeError(p.evaluate('window.actorError'))
                report=p.evaluate('window.actorReport')
                report['console_errors']=errors
                (WORK/'engine-sample.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),'utf8')
                clips=report['clips']
                assert set(clips)=={'Idle','Walk','Greet'} and report['skinnedMeshes']==2
                assert report['texturesReady'] and all(v['matrixMotion']>.008 for v in clips.values()),report
                m=clips['Idle']['sampleMorph']
                for side in ['.L','.R']:
                    w=m['Blink'+side]
                    assert w>.89 and abs(m['LidArc'+side]-4*w*(1-w))<.025,report
                assert not errors,errors
                for name,count,repeat,label in [('Idle',48,1,'待机'),('Walk',12,2,'行走'),('Greet',32,1,'招手')]:
                    for _ in range(repeat):
                        for i in range(count):
                            raw=p.evaluate('([name,t])=>window.actorFrame(name,t)',[name,i/count])
                            pic=Image.open(io.BytesIO(base64.b64decode(raw))).convert('RGB')
                            draw=ImageDraw.Draw(pic)
                            draw.rounded_rectangle((14,14,69,42),radius=12,fill=(242,241,229))
                            draw.text((26,16),label,font=font,fill=(63,73,58))
                            frames.append(pic)
                b.close()
        finally:server.shutdown();thread.join(3)
    (QA/'engine_validation.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),'utf8')
    palette=Image.new('RGB',(229*4,229*3))
    for j,i in enumerate(range(0,len(frames),max(1,len(frames)//12))):
        if j<12:palette.paste(frames[i].resize((229,229)),(j%4*229,j//4*229))
    palette=palette.quantize(colors=252,method=Image.Quantize.MEDIANCUT)
    sequence=[im.quantize(palette=palette,dither=Image.Dither.NONE) for im in frames]
    durations=[int(round((i+1)*100/12)-round(i*100/12))*10 for i in range(len(frames))]
    sequence[0].save(OUT/'MilkMouse-motion.gif',save_all=True,append_images=sequence[1:],duration=durations,loop=0,disposal=1,optimize=False)
    print(json.dumps(report,ensure_ascii=True))
if __name__=='__main__':main()
