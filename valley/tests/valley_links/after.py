from visits import Visits, CHROME, sync_playwright, argparse

parser=argparse.ArgumentParser()
parser.add_argument('--port',default=8765,type=int)
parser.add_argument('--evidence',action='store_true')
parser.add_argument('checks',nargs='*')
args=parser.parse_args()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=CHROME,headless=True,args=['--ignore-gpu-blocklist','--use-angle=d3d11','--enable-webgl'])
    run=Visits(browser,args);ok=False
    try:
        for key in args.checks or ['shop','friend','morning','breeze','pair','rain','lamps','finale']:
            assert key in ('shop','friend','morning','breeze','pair','rain','lamps','finale')
            print(key,flush=True)
            getattr(run,key)()
        ok=True
    except Exception:
        if run.ctx and not run.p.is_closed():run.capture('failure')
        print('当前动作',str(run.a())[:750] if run.ctx else None)
        raise
    finally:
        run.finish(ok);browser.close()
