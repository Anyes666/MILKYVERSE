"""Render the artist's GLB and the rig in their corresponding portrait coordinate frames."""
from pathlib import Path
from hashlib import sha256
import argparse
import json,math
from http.server import BaseHTTPRequestHandler
from sources import prepare, WORK, OUT
import studio

KEY="tide_petal"
evidence=OUT.parent/"portrait"
cache=WORK.parent/".tide/chin"
source=prepare.source(KEY)
old=cache/"old.glb"

def get(self):
    layers={"/raw/party-tide_petal.glb":source,"/previous/party-tide_petal.glb":old}
    if self.path not in layers:
        return original(self)
    path=layers[self.path]
    self.send_response(200)
    self.send_header("Content-Type","model/gltf-binary")
    self.send_header("Content-Length",str(path.stat().st_size))
    self.end_headers()
    with path.open('rb') as stream:
        while chunk:=stream.read(262144):
            self.wfile.write(chunk)

original=studio.Server.do_GET
studio.Server.do_GET=get

def proof(route):
    evidence.mkdir(parents=True,exist_ok=True)
    # At the height of the eye line, the previous rig applies a -13 degree rotation about (20,0,21).
    # Compensate this change by moving the camera with the head, without changing the mesh.
    neutral=dict(x=.00285,level=.9916,tilt=.03,span=.154,ortho=True)
    raw=dict(neutral,x=.023)
    layers=[('raw',raw,13)]
    if old.exists():layers.append(('previous',neutral,0))
    if route!='before':layers.append((route,dict(neutral,x=0),0))
    with studio.studio() as page:
        for angles,label in [([0],'front'),([-30,0,30],'angles')]:
            shots=[]
            for routeName,opts,axis in layers:
                for y in angles:
                    shots.append(dict(base='/'+routeName+'/',id=KEY,clip=None,yaw=axis+y,
                                      width=502,height=502,plain=True,**opts))
            cols=len(layers) if label=='front' else len(angles)
            studio.write(evidence/(route+'-'+label+'.png'),page.evaluate('options=>window.grid(options)',dict(cols=cols,shots=shots)))
    print(source.name,'sha256',sha256(source.read_bytes()).hexdigest())

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('route',choices=['before','draft','game'])
    proof(parser.parse_args().route)
