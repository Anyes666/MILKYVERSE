"""Bake the Unity expansion's original, non-melodic Foley to mono PCM.

Run with Python 3.10+, numpy and scipy from any working directory. The existing Music resources
are used directly by Unity and are outside this tool's input and output.
"""
from array import array
from hashlib import blake2s
from math import exp, pi, sin
from pathlib import Path
from random import Random
from sys import byteorder
from uuid import NAMESPACE_URL, uuid5
import wave


RATE = 24000
TAU = 2 * pi
DEST = Path(__file__).resolve().parents[2] / "Assets" / "Resources" / "Sound"


def noise(seconds, seed):
    rng = Random(seed)
    return [rng.uniform(-1, 1) for _ in range(round(RATE * seconds))]


def lowpass(values, hz, loop=False):
    k = 1 - exp(-TAU * hz / RATE)
    settle = min(len(values), round(12 * RATE / (TAU * hz)))
    value = 0
    if loop:
        for sample in values[-settle:]:
            value += (sample - value) * k
    out = []
    for sample in values:
        value += (sample - value) * k
        out.append(value)
    return out


class Foley:
    def __init__(self, seconds, seed):
        self.samples = [0.0] * round(RATE * seconds)
        self.rng = Random(seed)

    def grain(self, at, seconds, low, high, level, attack=.009, power=1.7):
        strip = noise(seconds, self.rng.getrandbits(32))
        air = lowpass(strip, high)
        floor = lowpass(air, low)
        offset = round(at * RATE)
        for index, (upper, lower) in enumerate(zip(air, floor)):
            t = index / RATE
            if offset + index >= len(self.samples):
                break
            rise = min(1, t / attack)
            fall = (1 - t / seconds) ** power
            self.samples[offset + index] += (upper - lower) * rise * fall * level

    def knock(self, at, seconds, start, end, level, decay=6):
        offset = round(at * RATE)
        for index in range(round(seconds * RATE)):
            if offset + index >= len(self.samples):
                break
            t = index / RATE
            phase = TAU * (start * t + (end - start) * t * t / (2 * seconds))
            edge = min(1, t / .004) * min(1, (seconds - t) / .012)
            self.samples[offset + index] += sin(phase) * exp(-decay * t / seconds) * edge * level


# Grain band, contact resonance, and the number of small loose grains.
SURFACES = {
    "wood": (230, 1450, 152, 5),
    "grass": (730, 4000, 105, 9),
    "tile": (650, 5100, 270, 3),
    "shingle": (930, 5900, 122, 14),
}


def foot(surface, variant):
    low, high, ring, grains = SURFACES[surface]
    f = Foley(.22, 37 + variant * 181)
    f.knock(0, .125, ring, ring * .64, .23 if surface != "grass" else .12)
    f.grain(.005, .10, low * .48, high, 1.0)
    for _ in range(grains):
        at = f.rng.uniform(.010, .105)
        f.grain(at, f.rng.uniform(.018, .059), low, high, f.rng.uniform(.09, .39), .003)
    f.grain(.065, .12, low, high * .82, .43)
    return f.samples


# Each event has its own transient pattern. Knocks are percussive resonances,
# with falling or flexing frequency and short tails.
EVENTS = {
    "click": (.075, ((0, .065, 1300, 5200, .89, .002),), ((0, .037, 970, 600, .25),)),
    "portal": (.83, ((0, .76, 140, 2200, .91, .21, 1.1), (.14, .63, 490, 5700, .65, .15)),
               ((.12, .52, 231, 70, .39, 3.5),)),
    "leave": (.54, ((0, .45, 810, 5200, .72, .03), (.10, .38, 180, 1600, 1.0, .078)),
              ((.16, .31, 193, 86, .41, 5),)),
    "loot": (.27, ((0, .12, 480, 3500, .66), (.051, .16, 1080, 5900, .65, .003)),
             ((.02, .105, 790, 720, .32), (.078, .16, 1143, 1079, .41))),
    "jump": (.18, ((0, .10, 240, 2750, .87), (.044, .12, 420, 3580, .46, .035)),
             ((0, .10, 183, 92, .32),)),
    "land": (.29, ((0, .17, 180, 1950, .98, .003), (.056, .20, 720, 3790, .51)),
             ((0, .18, 113, 68, .63),)),
    "glide": (.53, ((0, .49, 390, 4200, .75, .12, 1.4), (.021, .21, 780, 6900, .76, .036)), ()),
    "boat": (.67, ((0, .55, 125, 4100, .70, .09), (.24, .40, 420, 5500, .81, .045)),
             ((.082, .31, 235, 107, .42), (.23, .31, 200, 90, .21))),
    "wind": (.63, ((0, .58, 180, 3000, .85, .12, 1.1), (.16, .42, 560, 4600, .47, .08)), ()),
    "gadget": (.35, ((0, .12, 410, 4500, .80, .003), (.105, .21, 550, 5900, .77, .004)),
               ((0, .13, 375, 280, .45), (.108, .19, 733, 568, .49))),
    "discover": (.46, ((0, .36, 740, 5460, .97, .075), (.165, .26, 1270, 6170, .45, .045)),
                  ((.11, .17, 814, 490, .30),)),
}


def event(recipe, seed):
    length, grains, rings = recipe
    f = Foley(length, seed)
    for grain in grains:
        f.grain(*grain)
    for ring in rings:
        f.knock(*ring)
    return f.samples


# Isolated, non-musical location cues. Leave real digital silence between
# gestures and at the seam. No filtered random signal in the ambience bus.
# (time, length, start Hz, end Hz, amplitude, decay, overtone)
BEDS = {
    "pier": (23, [(3.21,.23,490,780,.53,5,.12),(3.56,.17,660,940,.32,6,.14),
                  (10.2,.36,1760,2170,.32,2,.07),(10.62,.19,2180,1810,.28,3,.05),
                  (17.85,.19,560,860,.4,5,.15)]),
    "isles": (21, [(2.7,.34,1370,1690,.38,2,.07),(3.04,.23,1710,1560,.34,3,.11),
                   (9.32,.47,1610,1280,.22,2,.1),(16,.29,1520,1880,.27,2,.06),
                   (16.36,.21,1820,1530,.29,2,.08)]),
    "city": (24, [(4,.86,1223,1221,.21,6,.23),(4.03,.61,2147,2144,.08,5,.08),
                  (9.16,.26,614,959,.29,6,.17),(9.65,.16,630,988,.14,6,.19),
                  (18.23,1.29,906,905,.2,7,.14),(18.28,.92,1554,1553,.06,6,.14)]),
    "sea": (26, [(3.07,.23,329,510,.42,6,.09),(3.38,.19,465,720,.23,5,.07),
                 (11.2,2.15,213,159,.16,1.4,.3),(11.8,1.25,324,282,.07,2,.23),
                 (20.1,.38,411,770,.3,6,.1)]),
}


def ambience(recipe):
    duration, gestures = recipe
    output = [0.0] * round(duration * RATE)
    for at, length, low, high, weight, decay, overtone in gestures:
        n = round(length * RATE)
        offset = round(at * RATE)
        for j in range(n):
            t = j / RATE
            u = j / n
            phase = TAU * t * (low + (high - low) * u / 2)
            edge = min(1., t / min(.13, length * .12), (length - t) / (length * .26))
            env = weight * exp(-decay * u) * sin(.5 * pi * edge)**2
            output[offset+j] += env * (sin(phase) + overtone * sin(phase * 2.031))
    return output


def stable_guid(filename):
    return uuid5(NAMESPACE_URL, "milkwa/tide/unity/sound/" + filename).hex


def write_clip(name, values, peak):
    out = DEST / (name + ".wav")
    scale = peak * 32767 / max(map(abs, values))
    samples = array("h", (round(value * scale) for value in values))
    if byteorder != "little":
        samples.byteswap()
    with wave.open(str(out), "wb") as wav:
        wav.setparams((1, 2, RATE, 0, "NONE", "not compressed"))
        wav.writeframes(samples.tobytes())
    Path(str(out) + ".meta").write_text(
        f"""fileFormatVersion: 2
guid: {stable_guid(out.name)}
AudioImporter:
  externalObjects: {{}}
  serializedVersion: 8
  defaultSettings:
    serializedVersion: 2
    loadType: 0
    sampleRateSetting: 0
    sampleRateOverride: 44100
    compressionFormat: 1
    quality: 0.72
    conversionMode: 0
    preloadAudioData: 1
  platformSettingOverrides: {{}}
  forceToMono: 0
  normalize: 0
  loadInBackground: 0
  ambisonic: 0
  3D: 0
  userData:
  assetBundleName:
  assetBundleVariant:
""",
        encoding="utf-8",
    )


def seed_for(name):
    return int.from_bytes(blake2s(name.encode("ascii"), digest_size=4).digest(), "little")


def main():
    DEST.mkdir(parents=True, exist_ok=True)
    DEST.with_suffix(".meta").write_text(
        f"""fileFormatVersion: 2
guid: {stable_guid('Sound')}
folderAsset: yes
DefaultImporter:
  externalObjects: {{}}
  userData:
  assetBundleName:
  assetBundleVariant:
""",
        encoding="utf-8",
    )
    for surface in SURFACES:
        for variant in range(3):
            write_clip(f"step_{surface}_{variant}", foot(surface, variant), .54)
    from attack import bake_actions
    bake_actions()
    for name, recipe in EVENTS.items():
        key = "cue_" + name
        write_clip(key, event(recipe, seed_for(key)), .59)
    for name, recipe in BEDS.items():
        write_clip("amb_" + name, ambience(recipe), .24)


if __name__ == "__main__":
    main()
