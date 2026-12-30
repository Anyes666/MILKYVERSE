"""Layer the original Sound Foley recordings over material-specific transients.
Use real_actions.py to write the final game banks. The paired takes stay in the local work folder.
"""
from pathlib import Path
import numpy as np
import soundfile as sf
from scipy.signal import butter,sosfiltfilt,resample_poly

SRC=Path(__file__).resolve().parents[3]/'valley/node_modules/.tide/voice14/originals'
TAKES={'edge':(10,.226,.79),'arc':(10,4.365,4.894),'guard':(11,.16,.69),
       'steel':(11,5.953,6.63),'crystal':(12,.154,.849),'chime':(12,.78,1.97),
       'beads':(13,.159,.795),'wave':(13,3.883,4.81),'thud':(14,.949,1.45),
       'deep':(14,3.128,3.78),'crack':(14,5.307,5.92)}
LAYERS={
 'metal':('arc','edge','steel',1.0),'paper':('edge','arc','crack',1.21),
 'water':('arc','beads','wave',1.19),'wood':('arc','edge','crack',.97),
 'glass':('edge','crystal','guard',.94),'cloth':('arc','edge','thud',1.25),
 'spark':('edge','chime','guard',1.23),'stone':('arc','deep','deep',.83),
 'leaf':('arc','crystal','thud',1.13),
 'hammer':('arc','edge','guard',.76),'swift':('edge','arc','crack',1.16),
 'reel':('arc','beads','wave',.95),'petal':('crystal','chime','steel',.90)}
def trim(x,ms,rate=48000):
    y=x[:round(ms*rate/1000)].copy()
    n=min(len(y)//3,int(.051*rate))
    y[-n:]*=np.cos(np.linspace(0,np.pi/2,n))[:,None]**2
    y[:24]*=np.linspace(0,1,24)[:,None]
    return y
def sources():
    for name,(key,a,b) in TAKES.items():
        wav=next((SRC/str(key)).glob('*.wav'))
        x,s=sf.read(wav)
        assert x.shape==(360000,2) and s==48000
        x=x[int(a*s):int(b*s)]
        # Tame the sibilant bite of the upper partials without flattening the blade.
        cutoff=5900 if name in ('guard','steel','chime','edge') else 7600
        x=sosfiltfilt(butter(3,[75,cutoff],'bandpass',fs=s,output='sos'),x,axis=0)
        yield name,trim(x,1300)/np.max(np.abs(x))

def mix(samples,name,phase,base,special):
    sw,rel,hit,speed=LAYERS[name]
    take=[sw,rel,hit][phase]
    span=[254,315,476][phase]+(142 if special else 0)
    y=np.zeros((48*span,2))
    def layer(x,gain,speed,at=0,pan=0):
        start=round(at*48)
        # Keep an exact sample clock and different velocities for each material.
        z=trim(resample_poly(x,100,round(speed*100),axis=0),span-at)
        z=z/max(.0001,np.max(np.abs(z)))
        y[start:start+len(z)]+=z*gain*[1-pan,1+pan]
    if base.ndim==1:base=np.repeat(resample_poly(base,2,1)[:,None],2,axis=1)
    layer(base,[.23,.24,.37][phase],1)
    layer(samples[take],[.82,.69,.76][phase],speed,0,.04)
    if phase==2:
        if hit not in ('deep','thud','crack'):layer(samples['deep' if name in ('hammer','metal') else 'thud'],.67,.94*speed)
        if name in ('spark','petal','glass','swift','leaf'):layer(samples['crystal'],.3,1.24*speed,41,-.21)
        if name=='hammer':layer(samples['steel'],.28,.69,59,-.24)
        if name in ('water','reel'):layer(samples['beads'],.53,1.35,88,-.3)
    elif phase==1:
        if name in ('metal','hammer','glass'):layer(samples['steel'],.106,1.19*speed,24,-.19)
        if name in ('water','reel'):layer(samples['arc'],.51,1.19,0,.19)
        if name in ('petal','leaf','spark','paper','swift'):layer(samples['arc'],.45,1.33,3,-.21)
    elif name in ('glass','leaf','reel','petal','swift'):
        layer(samples['crystal' if name!='reel' else 'beads'],.23,1.16,24,-.23)
    # Short early reflections, dry centre and uncorrelated stereo tail.
    for offset,gain in [(19,.105),(32,.074),(58,.046)]:
        j=48*offset
        y[j:]+=gain*y[:-j,::-1]
    y=trim(y,span)
    y=np.tanh(y*1.32)
    y*=([.53,.51,.69][phase])/np.max(abs(y))
    return y

if __name__ == "__main__":
    raise SystemExit("Use real_actions.py to rebuild the final weapon and skill banks together.")
