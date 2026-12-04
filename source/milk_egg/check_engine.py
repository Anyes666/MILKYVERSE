"""Run the shipped GLB in a private local Chromium WebGL test, then check actual deformations."""
import functools
import hashlib
import http.server
import json
import os
import shutil
import subprocess
import tempfile
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

SRC=Path(__file__).resolve().parent;ROOT=SRC.parents[1]
QA=ROOT/"verification"/"milk_egg";GLB=ROOT/"model"/"奶蛋"/"MilkEgg.glb"
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass

with tempfile.TemporaryDirectory(prefix="milke-") as folder:
    tmp=Path(folder);shutil.copy2(GLB,tmp/"egg.glb")
    (tmp/"index.html").write_text('<meta charset=utf-8><style>*{margin:0}canvas{width:100vw;height:100vh;display:block}</style><canvas></canvas><script src="/test.js"></script>',"utf-8")
    opts=dict(entryPoints=[str(SRC/"check_engine.js")],bundle=True,platform="browser",format="iife",
              nodePaths=[str(ROOT/"valley"/"node_modules")],outfile=str(tmp/"test.js"),logLevel="warning")
    subprocess.run(["node","-e","require('esbuild').buildSync(JSON.parse(process.argv[1]))",json.dumps(opts)],
                   cwd=ROOT/"valley",check=True)
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=tmp))
    thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=os.environ.get("ECHO_CHROME",r"C:\Program Files\Google\Chrome\Application\chrome.exe"),
                                      headless=True,args=["--enable-gpu","--use-angle=d3d11","--disable-background-timer-throttling"])
            try:
                page=browser.new_page(viewport={"width":640,"height":610},device_scale_factor=1)
                errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
                page.goto(f"http://127.0.0.1:{server.server_port}/");page.wait_for_function("typeof testEgg==='function'")
                report=page.evaluate("testEgg()");report["browser"]=browser.version;report["page_errors"]=errors
                page.evaluate("eggPose('Idle',0)");page.screenshot(path=QA/"engine_idle.png")
                page.evaluate("eggPose('Hop',15/36)");page.screenshot(path=QA/"engine_hop.png")
            finally:browser.close()
    finally:server.shutdown();thread.join();server.server_close()
report["glb_sha256"]=hashlib.sha256(GLB.read_bytes()).hexdigest()
(QA/"engine_check.json").write_text(json.dumps(report,ensure_ascii=False,indent=2),"utf-8")
assert not report["page_errors"] and report["skeletonCount"]==1
assert len(report["bones"])==6 and all(m["hasSkin"] for m in report["meshes"])
assert set(report["clips"])=={"Idle","Hop","Waddle","Curious"}
for name,row in report["clips"].items():
    assert row["endpointDelta"]<.0002 and row["maxVertexDelta"]>.008,(name,row)
    assert row["minFoot"]>-.0003 and (row["maxFoot"]<.0003 if name!="Hop" else .20<row["maxFoot"]<.22),(name,row)
    if name in ("Idle","Curious"):assert min(row["maxBlend"]["Blink.L"],row["maxBlend"]["Blink.R"])>.94
    if name=="Curious":assert row["maxBlend"]["MouthO"]>.8
report["passed"]=True
(QA/"engine_check.json").write_text(json.dumps(report,ensure_ascii=False,indent=2),"utf-8")
print("ENGINE_CHECK",report["version"],[m["triangles"] for m in report["meshes"]],{n:round(r["maxFoot"],5) for n,r in report["clips"].items()})
