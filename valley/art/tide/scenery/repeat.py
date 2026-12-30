"""Rebuild representative vistas in scratch and exercise malformed-input handling."""
import contextlib
from io import StringIO
import json
import shutil
import struct
from unittest.mock import patch
import capture
import geometry
import landforms
import rooms
from capture import CACHE, OUT, PROOF
from audit import sha256

def damaged(blob):
    # Wrong signature, incomplete header, missing last corner, invalid first index.
    yield b'NONE'+blob[4:]
    yield blob[:6]
    yield blob[:-2]
    n=struct.unpack_from('<H',blob,4)[0]
    offset=10+n*14
    yield blob[:offset]+struct.pack('<H',n)+blob[offset+2:]

def main():
    folder=CACHE/'repeat'
    folder.mkdir(exist_ok=True)
    shutil.copyfile(CACHE/'expose.dll',folder/'expose.dll')
    verify=[]
    examples=[5,30,53,84,95,97]
    rebuilt=[36,65,94,96]
    with contextlib.redirect_stdout(StringIO()):
        with patch.object(capture,'CACHE',folder), patch.object(landforms,'CACHE',folder), patch.object(landforms,'OUT',folder):
            for i in examples:
                capture.expose(i)
                landforms.bake(i)
        with patch.object(rooms,'OUT',folder):
            for i in rebuilt:rooms.build(i)
    for i in examples+rebuilt:
        name=f'v{i:03}.bytes'
        assert sha256(folder/name)==sha256(OUT/name)
        if i in examples:
            texture=next(x for x in folder.glob(f'v{i:03}_light.*') if x.suffix in ('.jpg','.png'))
            assert sha256(texture)==sha256(OUT/texture.name)
        blob=(folder/name).read_bytes()
        for candidate in damaged(blob):
            try:geometry.unpack(candidate)
            except (AssertionError,struct.error):pass
            else:raise ValueError('Malformed mesh accepted')
        verify.append(i)
    result=dict(from_splat=examples,from_procedural=rebuilt,matched_meshes=len(verify),
                matched_light_maps=len(examples),rejected_corrupt_meshes=4*len(verify))
    (PROOF/'repeat.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8')
    print(result)

if __name__=='__main__':main()
