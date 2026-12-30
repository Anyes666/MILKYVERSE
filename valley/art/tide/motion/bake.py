"""Rebuild the 21 original travel sets. Always stage before delivering."""
import argparse
from hashlib import sha256

from gltf_tracks import (SOURCE, STAGE, ROOT, ORIGINALS, LOOPS, ACCENTS, Rig, Tracks,
                         read_glb, write_glb, compact)
from performance import make


def build(actor, strikes=True):
    name = 'party-'+actor+'.glb'
    gltf, blob = read_glb(SOURCE/name)
    rig = Rig(actor,gltf,blob)
    writer = Tracks(gltf,blob)
    for clip in LOOPS+ACCENTS:
        writer.replace(clip,*make(rig,clip))
    if strikes:
        from attack import bake_strikes
        bake_strikes(actor,gltf,blob)
    blob = compact(gltf,blob)
    out = STAGE/('combined' if strikes else 'movement')/name
    write_glb(out,gltf,blob)
    print(actor,len(gltf['animations']),len(blob),flush=True)


def deliver(actors):
    # Only a known baseline or the exact previous local delivery is eligible
    # for replacement. Check the whole selection before touching any member.
    done = []
    for actor in actors:
        name = 'party-'+actor+'.glb'
        dest = ROOT/'game/assets'/name
        staged = STAGE/'combined'/name
        gltf,_ = read_glb(staged)
        names = [a['name'] for a in gltf['animations']]
        assert len(names)==len(set(names))
        assert set(LOOPS+ACCENTS+('Charged',))<=set(names)
        previous = STAGE/'delivered'/(name+'.sha256')
        digest = sha256(dest.read_bytes()).hexdigest()
        allowed = {sha256((SOURCE/name).read_bytes()).hexdigest()}
        if previous.exists():
            allowed.add(previous.read_text())
        if digest not in allowed:
            raise RuntimeError(f'Concurrent model edit: {name}')
        done.append((dest,staged,previous))
    for dest,staged,previous in done:
        data = staged.read_bytes()
        temp = STAGE/(dest.name+'.tmp')
        temp.write_bytes(data)
        temp.replace(dest)
        previous.parent.mkdir(exist_ok=True)
        previous.write_text(sha256(data).hexdigest())
        assert dest.read_bytes()==data


if __name__=='__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('actors',nargs='*')
    group = parser.add_mutually_exclusive_group()
    group.add_argument('--movement-only',action='store_true')
    group.add_argument('--deliver',action='store_true')
    args = parser.parse_args()
    actors = args.actors or ORIGINALS
    assert set(actors)<=set(ORIGINALS)
    if args.deliver:
        deliver(actors)
    else:
        for actor in actors:
            build(actor,not args.movement_only)

