"""Final Unity combat bank. Dry air in flight, weight on contact, shimmer on casts.
Run locally with the original Sound takes in the protected staging directory.
"""
from functools import lru_cache
import re

import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfiltfilt, resample_poly

import attack
from bake import DEST, stable_guid
from weapon_mix import SRC, LAYERS, mix, sources, trim

RATE = 48000
REWORK = DEST.parent / "Music" / "Rework"
# Milliseconds. Leave a little leading air on each pass. The second half is
# separated at the velocity peak so the damage clock can finish the stroke.
CUTS = {
    "oak": (15, 357, 753, 2250), "rod": (15, 2714, 3095, 2180),
    "blade": (16, 1327, 1538, 2900), "rush": (17, 222, 425, 3500),
    "pole": (17, 3103, 3341, 3040), "sleeve": (18, 408, 599, 1610),
    "rise": (19, 63, 1400, 6020), "prism": (19, 547, 2210, 6540),
    "core": (20, 610, 932, 3170), "bloom": (20, 875, 2125, 5450),
    "spin": (21, 74, 734, 4820), "petals": (21, 574, 2100, 7260)
}
# Foreground, accent, accent gain, velocity, subdued blade resonance (Hz)
SWINGS = {
    "wood": ("oak", "pole", .18, .98, 0), "cloth": ("rush", "rod", .57, 1.16, 0),
    "metal": ("pole", "rod", .41, 1.00, 1245), "stone": ("rod", "oak", .26, .87, 0),
    "leaf": ("rush", "oak", .43, .94, 1584), "glass": ("pole", "rush", .42, 1.06, 1850),
    "paper": ("rush", "pole", .33, 1.21, 0), "spark": ("pole", "oak", .41, 1.12, 1660),
    "water": ("rod", "rush", .66, 1.12, 0)
}
CAST = {
    "hammer": ("core", "bloom", .79), "swift": ("spin", "prism", 1.22),
    "petal": ("rise", "petals", .91), "reel": ("spin", "petals", .77),
    "wood": ("core", "petals", 1.08), "cloth": ("spin", "bloom", 1.23),
    "water": ("spin", "prism", .79), "metal": ("core", "prism", .89),
    "stone": ("core", "bloom", .68), "glass": ("rise", "prism", 1.12),
    "leaf": ("spin", "petals", 1.04), "paper": ("rise", "petals", 1.24),
    "spark": ("rise", "bloom", 1.09)
}

def unit(x):
    return x / max(.0001, np.max(abs(x)))

@lru_cache(None)
def read(key):
    idx, a, b, cutoff = CUTS[key]
    x, rate = sf.read(next((SRC/str(idx)).glob("*.wav")))
    assert rate == RATE and x.shape[1] == 2
    x = x[48*a:48*b]
    x = sosfiltfilt(butter(4, [64, cutoff], btype="band", fs=RATE, output="sos"), x, axis=0)
    return unit(trim(x, b-a))

def stretch(x, rate):
    return resample_poly(x, 100, round(rate * 100), axis=0)

def add(y, x, gain, ms=0):
    i = round(48*ms)
    z = x[max(0, -i):len(y)-i]
    j = max(i, 0)
    y[j:j+len(z)] += gain*z

def finish(x, peak):
    y = x.copy()
    y[:144] *= np.linspace(0, 1, 144)[:, None]**2
    y[-960:] *= np.linspace(1, 0, 960)[:, None]**2
    return unit(y)*peak

def pass_by(name):
    main, accent, gain, speed, hz = SWINGS[name]
    y = np.zeros((48*410, 2))
    def align(x, weight, scale, at):
        z = stretch(x, scale)
        peak = np.argmax(np.max(abs(z), axis=1))/48
        add(y, z, weight, at-peak)
    align(read(main), 1, speed, 119)
    align(read(accent), gain, speed*.91, 112)
    if hz:
        # Very little edge. A restrained, damped partial sits just behind the
        # pass, with no metal-on-metal impact or synthetic noise in the air.
        align(read("blade"), .077, .72*speed, 122)
        t = np.arange(len(y))/RATE
        tone = np.sin(2*np.pi*hz*t)*np.exp(-t*22)*(1-np.exp(-t*165))
        add(y, tone[:, None], .067, 108)
    # Centre stays strong on a mono phone speaker.
    y = y*.74 + y[:, ::-1]*.26
    y *= np.c_[np.linspace(1.10,.78,len(y)), np.linspace(.90,1.22,len(y))]
    split = 48*134
    lead = y[:split+48*46].copy()
    lead[split:] *= np.cos(np.linspace(0, np.pi/2, len(lead)-split))[:, None]**2
    tail = y[split:split+48*183].copy()
    # Heavy moves can release much later than a light cut. Ease into the
    # trailing air rather than presenting its first sample as another hit.
    tail[:32*48] *= np.sin(np.linspace(0, np.pi/2, 32*48))[:, None]**2
    return finish(lead, .57), finish(tail, .29)

def magic(samples, name, phase, base):
    start, end, rate = CAST[name]
    body = mix(samples, name, phase, base, True)
    span = (409, 1120, 699)[phase]
    y = np.zeros((span*48,2))
    add(y, unit(body), (.63,.82,.98)[phase])
    color = stretch(read(start if phase == 0 else end), rate*(1.18 if phase==2 else 1))
    add(y, unit(trim(color, span-12)), (.71,.57,.24)[phase], (0,10,39)[phase])
    if phase == 1:
        # A single focal transient, then two small offset reflections, leaving
        # space for the consonants of the spoken skill line.
        add(y, stretch(read("core"), 1.48*rate), .31, -106)
        for ms, amount in ((55,.14),(92,.085)):
            add(y, y.copy()[:,::-1], amount, ms)
    return finish(trim(np.tanh(1.16*y), span), (.53,.56,.67)[phase])

def render():
    samples = dict(sources())
    bases = {k:v for k,v,_ in attack.actions()}
    for name in attack.PROPS:
        sw, rel = pass_by(name)
        yield DEST/f"sw_{name}.wav", sw
        yield DEST/f"rel_{name}.wav", rel
        # A dry, close transient only when combat confirms contact.
        y = np.zeros((48*351,2))
        heavy = name in ("metal", "stone", "wood")
        add(y, samples["deep" if heavy else "thud"], .80)
        add(y, read("sleeve"), .56, -20)
        detail = {"metal":"steel","stone":"crack","wood":"crack","glass":"guard",
                  "spark":"guard","paper":"crack","cloth":"thud","leaf":"steel","water":"beads"}[name]
        add(y, stretch(samples[detail], LAYERS[name][-1]), .48 if heavy else .31, 11)
        yield DEST/f"hit_{name}.wav", finish(trim(y,351),.69)
    for name in CAST:
        for i, phase in enumerate(("prepare","release","contact")):
            custom = name in attack.SIGNATURES
            base = (attack.signature(name,phase).master(.6) if custom else
                    bases[("sw","rel","hit")[i]+"_"+name])
            stem = name if custom else "cast_"+name
            yield REWORK/f"{stem}_{phase}.wav", magic(samples,name,i,base)

def bake():
    # Validate all input takes before committing the first edit.
    bank = list(render())
    assert len(bank)==66 and len({file for file,x in bank})==66
    template = (REWORK/"hammer_prepare.wav.meta").read_text()
    for file,x in bank:
        assert np.isfinite(x).all() and max(abs(x[0]))==max(abs(x[-1]))==0
        sf.write(file,x,RATE,subtype="PCM_16")
        meta = file.with_suffix(".wav.meta")
        if not meta.exists():
            meta.write_text(re.sub(r"guid: \w+", "guid: "+stable_guid("cast/"+file.name),template))
    print("9 dry banks + 13 skill banks,",len(bank),"clips")

if __name__ == "__main__":
    bake()
