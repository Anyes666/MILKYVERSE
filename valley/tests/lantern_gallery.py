"""Compare actual party-menu captures and the distinct, unmodified story illustrations."""
from pathlib import Path
import argparse,base64
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[2]
out=root/'verification/valley/lantern'
parser=argparse.ArgumentParser()
parser.add_argument('--original',type=Path)
args=parser.parse_args()
founders=['frog','mouse','egg','aban']
story=['ember','brook','gale','moss']
draw=['volt','frost','dune','luna']
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',args=['--disable-gpu'])
    page=browser.new_page(viewport={'width':1480,'height':1260},device_scale_factor=1)
    def capture(file,title,groups):
        def cards(path,names):
            result=''
            for name in names:
                data=base64.b64encode((path/(name+'.png')).read_bytes()).decode()
                result+='<img src="data:image/png;base64,'+data+'">'
            return result
        rows=''.join('<section><label>'+caption+'</label>'+cards(path,names)+'</section>' for caption,path,names in groups)
        page.set_content("""<!DOCTYPE html><html lang="zh"><meta charset="utf-8"><style>
        *{box-sizing:border-box}body{margin:0;background:#142640;color:#fcf2d6;font-family:"Microsoft YaHei UI",sans-serif}
        main{padding:34px 48px 45px;width:1480px;background:radial-gradient(ellipse at 65% 0,#234a57,transparent 75%),linear-gradient(45deg,#0f1a30,#162d49)}
        header,section{display:flex;align-items:center;gap:23px}header{color:#f6d89a;padding-bottom:21px;border-bottom:1px solid #d6b47778}
        h1{margin:0;font:700 43px "STKaiti","KaiTi",serif;letter-spacing:3px}b{font-weight:500;letter-spacing:2px;font-size:23px;margin-left:auto;color:#efdfbc}
        section{margin-top:30px}label{padding:28px 0;width:60px;text-align:center;letter-spacing:9px;font-size:23px;color:#e7ce9b;writing-mode:vertical-rl;display:grid;place-items:center;border:1px solid #deb46b69;border-radius:28px}
        img{width:308px;height:auto;box-shadow:0 8px 18px #0b112444;border-radius:10px}
        </style><main><header><h1>"""+title+"""</h1><b>奶家物语 · 回响谷　/　编队界面实拍</b></header>"""+rows+'</main></html>')
        page.locator('main').screenshot(path=out/(file+'.jpg'),quality=95)
    if args.original:
        capture('founders','四位老伙伴的模型变化',[('精修前',args.original,founders),('精修后',out/'studio',founders)])
    if not args.original or all((out/'studio'/(key+'.png')).is_file() for key in story+draw):
        capture('travellers','星灯会 · 八位新家人',[('灯下故事',out/'studio',story),('星灯邀约',out/'studio',draw)])
        names=['绯灯','泠汐','逐羽','栗芽','鸣弦','雪绒','砂砾','月眠']
        def asset(path,mime):
            return 'data:image/'+mime+';base64,'+base64.b64encode(path.read_bytes()).decode()
        def pair(actor,name):
            painting=asset(root/'game/assets'/('lantern-'+actor+'.webp'),'webp')
            capture=asset(out/'studio'/(actor+'.png'),'png')
            return (f'<article><h2>{name}</h2><figure><img src="{painting}"><figcaption>故事插画</figcaption></figure>'
                    f'<figure><img src="{capture}"><figcaption>游戏模型</figcaption></figure></article>')
        samples=''.join(pair(key,n) for key,n in zip(story+draw,names))
        page.set_viewport_size({'width':1536,'height':1360})
        page.set_content("""<!doctype html><html lang="zh"><meta charset="utf-8"><style>
            *{box-sizing:border-box;margin:0}body{background:#14283e;color:#fff5df;font-family:'Microsoft YaHei UI',sans-serif}
            main{width:1536px;padding:38px 52px 46px;background:radial-gradient(ellipse at 78% 0,#23525f,transparent 62%),linear-gradient(55deg,#101f36,#1b2d45)}
            header{display:flex;align-items:center;justify-content:space-between;padding-bottom:22px;border-bottom:1px solid #c49b605e}
            h1{color:#ffd893;font:700 42px 'STKaiti','KaiTi',serif;letter-spacing:4px}
            header span{color:#f2e0bd;font-size:22px;letter-spacing:2px}
            section{display:grid;grid-template-columns:1fr 1fr;gap:23px 42px;margin-top:31px}
            article{display:flex;align-items:center;gap:17px;border:1px solid #e1c28b3b;border-radius:15px;background:#fff1cc06;padding:14px 18px}
            h2{writing-mode:vertical-rl;letter-spacing:10px;font:600 30px 'STKaiti','KaiTi',serif;color:#ffe4af;margin:0 6px}
            figure{width:279px;display:grid;justify-items:center;gap:11px}
            img{width:279px;height:419px;object-fit:contain;border-radius:10px}
            figcaption{color:#eadfc5;font-size:18px;letter-spacing:4px;margin-bottom:1px}
            </style><main><header><h1>灯下的八位家人</h1><span>奶家物语 · 回响谷　/　星灯会</span></header>
            <section>"""+samples+'</section></main></html>')
        page.locator('main').screenshot(path=out/'story-and-models.jpg',quality=94)
    browser.close()
