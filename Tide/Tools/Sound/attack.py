"""Synthesize non-weapon cues and intermediate layers for real_actions.py.
All times in recipes are milliseconds. No music or ambience is read or written.
"""
import numpy as np
from scipy.signal import butter, sosfiltfilt
from bake import seed_for, write_clip

# Struck modes (Hz), damping time in ms, and centre of the moving air.
PROPS = {
    "wood":  ((306, 701, 1247, 1914, 2573), 32, 340),
    "cloth": ((173, 285, 451, 729, 1011), 19, 250),
    "water": ((246, 451, 673, 971, 1341), 21, 308),
    "metal": ((458, 863, 1535, 1771, 2448, 3033), 83, 412),
    "stone": ((171, 342, 537, 789, 1173, 1664), 36, 210),
    "glass": ((801, 1281, 1919, 2663, 3134), 92, 495),
    "leaf":  ((432, 659, 1028, 1410, 2012), 26, 384),
    "paper": ((321, 534, 839, 1391, 2165), 14, 446),
    "spark": ((711, 947, 1328, 2084, 2732), 29, 569),
}
CUES = "dash dodge hurt shield heal warning boss victory break swap guard".split()
SIGNATURES = {"hammer":"metal", "swift":"paper", "petal":"leaf", "reel":"water"}


class Take:
    def __init__(self, name, ms, stereo=False):
        self.rate = 48000 if stereo else 24000
        self.x = np.zeros((round(ms*self.rate/1000), 2 if stereo else 1))
        self.rng = np.random.default_rng(seed_for(name))

    def mode(self, at, hz, bend, level, decay, rise=1, phase=0, pan=0):
        # Exponentially relaxing tension. Integrate instantaneous frequency.
        i = round(at*self.rate/1000)
        out = self.x[i:i+round((rise+7*decay)*self.rate/1000)]
        if not len(out):
            return
        t = np.arange(len(out))*1000/self.rate
        tau = max(3, decay*.66)
        cycles = hz*(t-bend*tau*np.expm1(-t/tau))/1000
        env = np.sin(np.minimum(t/rise, 1)*np.pi/2)**2 * np.exp(-np.maximum(t-rise,0)/decay)
        y = level*env*np.sin(2*np.pi*cycles+phase)
        out[:,0] += y*(1-pan)
        if out.shape[1] == 2:
            out[:,1] += y*(1+pan)

    def air(self, at, hz, level, span, reverse=False):
        # A moving cluster of soft, low resonances. No noise generator.
        r = self.rng
        for _ in range(72):
            f = hz*r.uniform(.45,2.52)
            self.mode(at+span*r.uniform(0,.10), f*(1.28 if reverse else .79),
                      -.25 if reverse else .86, level*.119,
                      span*r.uniform(.18,.25), span*r.uniform(.24,.48),
                      r.uniform(-np.pi,np.pi), r.uniform(-.28,.28))

    def shell(self, at, mat, level, scale=1, sustain=1, pan=0):
        freqs, decay, _ = PROPS[mat]
        for k,f in enumerate(freqs):
            self.mode(at+.12*k,f*scale, .008 if decay>50 else .082,
                      level/(1+.28*k), decay*sustain/(1+.26*k),
                      .48+.17*k, k*.51, pan)
            if decay>50:  # Split close pairs in the glass and metal tails.
                self.mode(at+1.7,f*scale*1.012,0,level*.37/(1+.18*k),
                          decay*sustain/(1+.3*k),1.6,1.6,-pan)

    def mass(self, at, hz, level):
        self.mode(at,hz,2.32,level,21,1.4)
        self.mode(at+.7,hz*1.85,1.01,level*.56,18,1.8)
        self.mode(at+2,hz*.71,.31,level*.78,40,3)
        self.air(at,hz*2.24,level*.43,55)

    def detail(self, at, mat, amp):
        if mat == "water":
            for t, f in [(0,524),(24,826),(62,451),(113,1302)]:
                self.mode(at+t, f*1.6,-.58,amp*.84,12,3,pan=.18 if t%2 else -.14)
        elif mat == "spark":
            for t, f in [(0,1000),(13,689),(43,1580)]:
                self.mode(at+t, f,1.11,amp*.7,8,.7)
                self.shell(at+t,mat,amp*.31,1,.32)
        else:
            taps = {"wood":[(16,.85)], "leaf":[(0,1.7),(29,1.22),(70,1.5)],
                    "metal":[(18,1.35)], "cloth":[(8,1.7),(32,.8)],
                    "paper":[(0,1.33),(16,.76),(42,1.14)],
                    "stone":[(12,1.87),(42,1.29),(89,2.15)],
                    "glass":[(36,1.23),(85,.81)]}
            for i,(dt,ratio) in enumerate(taps[mat]):
                self.shell(at+dt,mat,amp*.57/(1+.38*i),ratio,.62,(-1)**i*.24)

    def master(self, peak):
        # Leave headroom for resampling and for the next layer of a combo.
        y = self.x
        for dt,a in [(13.3,.104),(25.7,-.075),(41.2,.061),(59.1,.036)]:
            d = round(dt*self.rate/1000)
            if d<len(y):
                y[d:] += self.x[:-d,::-1]*a
        y = np.tanh(1.56*y/np.max(abs(y)))
        y = sosfiltfilt(butter(5,[78,3570],"bandpass",fs=self.rate,output="sos"),y,axis=0)
        t = np.arange(len(y))/self.rate
        y *= (np.sin(.5*np.pi*np.minimum(1,np.minimum(t/.0008,t[::-1]/.026)))**2)[:,None]
        return y*peak/np.max(abs(y))


def motion(take, mat, phase):
    f = PROPS[mat][2]
    if phase == "sw":
        take.air(0,f,.81,161)
        take.air(33,f*.76,.68,145)
        take.shell(32,mat,.064,1,.52)
        take.detail(48,mat,.19)
    elif phase == "rel":
        take.air(0,f*1.46,.89,121)
        take.shell(4,mat,.109,1.13,.46)
        take.detail(14,mat,.29)
    else:
        take.mass(0,109+.133*f,.93)
        take.shell(1,mat,.52)
        take.detail(17,mat,.52)
        take.air(3,f*2.25,.47,61)


def cue(name):
    a = Take(name,{"warning":500,"boss":820,"victory":675}.get(name,365))
    if name in ("dash","dodge","swap"):
        f = {"dash":275,"dodge":465,"swap":365}[name]
        a.air(0,f,1,147)
        a.air(65,f*.71,.66,139,True)
        if name=="swap":
            a.shell(91,"wood",.39,1.63)
    elif name in ("shield","guard"):
        a.mass(0,163,.72)
        a.shell(0,"metal",.48,1.21)
        a.shell(53 if name=="shield" else 8,"glass",.27,.87)
    elif name=="warning":
        for t in (0,133):
            a.shell(t,"metal",.41,1.38,.49)
            a.shell(t,"wood",.53,1.65,.82)
        a.mass(291,156,.92)
    elif name in ("boss","hurt"):
        a.mass(0,114,.97)
        a.shell(5,"stone",.54,.9)
        a.air(12,233,.57,189)
        if name=="boss":
            a.mass(173,124,1.12)
            a.shell(170,"metal",.37,.72,1.7)
            a.air(168,144,.69,430)
    elif name=="break":
        a.mass(0,156,1)
        a.shell(0,"glass",.49,.85)
        a.detail(16,"stone",.58)
        a.detail(21,"glass",.58)
    elif name in ("heal","victory"):
        a.air(0,291,.49,271,True)
        a.shell(60,"glass",.23,.81,1.3)
        a.detail(86,"water",.36)
        if name=="victory":
            a.shell(162,"metal",.28,1.24,1.44)
            a.detail(205,"glass",.32)
    else:
        raise ValueError(name)
    return a


def signature(actor, phase):
    mat = SIGNATURES[actor]
    hit = phase=="contact"
    release = phase=="release"
    a = Take(actor+phase, 545 if hit else 242, True)
    motion(a, mat, "hit" if hit else "rel" if release else "sw")
    if actor=="hammer":
        if hit:
            a.mass(7,102,1.4)
            a.shell(8,"metal",.51,.71,1.48)
            a.shell(112,"metal",.29,1.43,1.37,-.3)
            a.shell(213,"metal",.16,1.49,.82,.28)
        else:
            a.air(0,203,1.12,137,not release)
            a.shell(10,"wood",.35,.85)
    elif actor=="swift":
        a.air(70 if hit else 36,522,.69,97)
        a.detail(67 if hit else 34,"paper",.62)
        if hit:
            a.shell(86,"wood",.45,1.29,.76,.28)
    elif actor=="petal":
        for i,t in enumerate([5,48,111] if hit else [10,60]):
            a.shell(t,"glass",.28/(1+i*.38),.87+i*.21,1.43,(-1)**i*.31)
        a.air(27,316,.52,217,not hit)
    elif actor=="reel":
        for i,t in enumerate([0,23,42,57,69]):
            a.shell(t,"wood",.21/(1+.18*i),1.78,.34,.23)
        if hit:
            a.air(13,364,.74,221)
            a.detail(106,"water",.58)
            a.detail(198,"water",.29)
    return a


def actions():
    for mat in PROPS:
        for phase,ms,peak in [("sw",240,.55),("rel",200,.52),("hit",400,.67)]:
            key = phase+"_"+mat
            a = Take(key,ms)
            motion(a,mat,phase)
            yield key,a.master(peak)[:,0],peak
    for name in CUES:
        peak = .67 if name in ("warning","boss") else .60
        yield "hit_guard" if name=="guard" else "cue_"+name,cue(name).master(peak)[:,0],peak


def bake_actions():
    # Weapon and spell masters belong to real_actions, including their sample rate.
    for key,values,peak in actions():
        if key.startswith("cue_") or key=="hit_guard":
            write_clip(key,values,peak)


if __name__ == "__main__":
    bake_actions()
