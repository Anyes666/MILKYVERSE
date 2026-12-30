"""Render a local listening test from the actual banks, separately from device captures."""
from pathlib import Path
import json
import hashlib
import sys
import re
import numpy as np
import soundfile as sf
from scipy.signal import resample_poly

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT/"verification/valley/impact15"
RES = ROOT/"Tide/Assets/Resources"
BEFORE = ROOT/"valley/node_modules/.tide/voice14/oldfx/Sound"
FX = RES/"Sound"
MAGIC = RES/"Music/Rework"
PROFILES = (ROOT/"Tide/Assets/Tide/Runtime/TideSoundEffects.cs").read_text(encoding="utf-8-sig")
CARDS = json.loads((RES/"TideRoster.json").read_text(encoding="utf-8-sig"))["cards"]
LINES = json.loads((ROOT/"Tide/Tools/Sound/lines.json").read_text(encoding="utf-8-sig"))
RATE = 48000

def profile(hero):
    p = re.search(r'\["'+hero+r'"\] = new Profile\(Material\.(\w+), ([\d.]+)f, ([\d.]+)f(?:, "(\w+)")?', PROFILES)
    mat,pitch,weight,spell = p.groups()
    return mat.lower(),float(pitch),float(weight),spell or "cast_"+mat.lower()

def clip(path, pitch):
    x,s = sf.read(path, always_2d=True)
    return resample_poly(x, 2000, round(2000*s*pitch/RATE), axis=0)

def play(y, path, when, pitch, gain):
    x = clip(path, pitch)
    i = round(RATE*when)
    y[i:i+len(x)] += x*gain

def sequence(card, folder, mode):
    hero = card["id"]
    mat,pitch,weight,spell = profile(hero)
    y = np.zeros((int(RATE*2.28),2))
    if mode=="skill":
        hit = card["cast"]["hit"]/24
        pace = np.clip(1.18-1.25*(hit-.04),.8,1.16)
        play(y, MAGIC/f"{spell}_prepare.wav",.08,pace,.36*weight)
        play(y, MAGIC/f"{spell}_release.wav",hit+.08,1,.23)
    else:
        for i,(when,hit) in enumerate(((.08,card["light"]["hit"]/24),(.71,card["follow"]["hit"]/24),(1.39,.34))):
            v = pitch*(1.06,1.13,.79)[i]
            speed = np.clip(1.18-1.25*(hit-.04),.78,1.18)
            play(y,folder/f"sw_{mat}.wav",when,np.clip(v*speed,.55,1.6),(.24,.27,.35)[i]*weight)
            if mode=="lead": continue
            rel = (.134,.134,.148)
            play(y,folder/f"rel_{mat}.wav",when+hit,np.clip(v,.75,1.35),rel[i]*weight)
            if mode=="contact":
                play(y,folder/f"hit_{mat}.wav",when+hit,np.clip(v+.024*(i-1),.57,1.55),(.34,.36,.50)[i]*weight)
    return y

def upper(path):
    x,s=sf.read(path,always_2d=True)
    f=np.fft.rfftfreq(len(x),1/s)
    a=(abs(np.fft.rfft(x,axis=0))**2).sum(axis=1)
    return float(10*np.log10(a[f>=4000].sum()/a.sum()))

def check_sources():
    # Recompute in memory. The check must never rebake a shipped master.
    sys.path.insert(0,str(ROOT/"Tide/Tools/Sound"))
    from real_actions import render
    paths=[]
    for path,x in render():
        y,r=sf.read(path)
        assert r==RATE and x.shape==y.shape and np.max(abs(x-y))<1/32768, path
        assert np.isfinite(y).all() and np.max(abs(y))<.70 and np.max(abs(y[[0,-1]]))==0
        paths.append(path)
    assert len(paths)==66
    paths.extend((RES/"Calls").glob("*.wav"))
    assert len(paths)==141
    records=[]
    for p in sorted(paths):
        y,r=sf.read(p)
        guid=re.search(r"guid: (\w+)",p.with_suffix(".wav.meta").read_text()).group(1)
        records.append(dict(file=p.relative_to(RES).as_posix(),hz=r,samples=len(y),
            peak=round(float(np.max(abs(y))),6),sha256=hashlib.sha256(p.read_bytes()).hexdigest(),guid=guid))
    for key in ("guid","sha256"):
        assert len(set(i[key] for i in records))==len(paths)
    return records

def main():
    dest=OUT/"listen"
    dest.mkdir(exist_ok=True,parents=True)
    report={}
    roles=[]
    examples=[]
    for c in CARDS:
        hero=c["id"]
        mat,_,_,_=profile(hero)
        roles.append([hero,c["display"],c["attack"],c["skill"],LINES[hero][1],c["role"]])
        for key in ("jump","glide"):
            assert (OUT.parent/f"voice14/wings/wing-{key}-{hero}.png").exists()
        for key in ("a","b","skill"):
            assert (RES/f"Calls/{hero}_{key}.wav").exists()
        for mode in ("swing","contact","skill"):
            take=sequence(c,FX,mode)
            assert np.isfinite(take).all() and abs(take).max()<.90
            sf.write(dest/f"{hero}-{mode}.wav",take*1.1,RATE)
        if hero in ("verna","aster"):
            before=sequence(c,BEFORE,"lead")
            after=sequence(c,FX,"lead")
            examples.extend([before,after])
            report[hero]={key:round(upper(folder/f"sw_{mat}.wav"),2) for key,folder in (("v121",BEFORE),("v123",FX))}
            sf.write(dest/f"{hero}-ab.wav",np.vstack([before,after])*1.1,RATE)
    sf.write(dest/"swords-and-staves.wav",np.vstack(examples)*1.1,RATE)
    data={"metric":"10 log10(E >= 4 kHz / total energy), dB, raw sw_* before pitch or gain","results":report}
    (OUT/"high-band.json").write_text(json.dumps(data,indent=2)+"\n")
    print(data)
    tpl=Path(__file__).with_suffix(".html")
    if tpl.exists():
        (OUT/"index.html").write_text(tpl.read_text(encoding="utf-8-sig").replace("/*ROLES*/",json.dumps(roles,ensure_ascii=False)),encoding="utf8")

if __name__=="__main__":
    if sys.argv[1:]==["--check"]:
        assert check_sources()==json.loads((OUT/"source-check.json").read_text())
        print("66 action masters reproduced, 75 actor clips verified.")
    elif not sys.argv[1:]:
        main()
    else:
        raise SystemExit("usage: impact15.py [--check]")
