"""Rebalance the local Sound takes without changing their original 1.2.3 exports.
Base pass editor. Use contact_layers.py to export the final runtime sounds.
"""
from pathlib import Path
from functools import lru_cache
from scipy.signal import resample_poly,butter,sosfiltfilt
import numpy as np
import soundfile as sf

ROOT=Path(__file__).resolve().parents[3]
OUT=ROOT/"Tide/Assets/Resources/Sound/Passes"
RATE=48000
CUTS={
 'wood':(15,346,766,64,2800),'long':(15,2715,3106,74,3420),
 'edge':(16,1327,1541,485,6200),'bow':(16,2255,2739,454,5900),
 'light':(17,213,446,107,4450),'pole':(17,3098,3352,83,4020),
 'bend':(10,4365,4873,357,5550),'sleeve':(18,406,623,110,2930),
 'tink':(12,137,368,780,6200)
}
# No metallic impact in flight. Faster, brighter strokes only get a trace
# of the tip passing the listener and a separate, slightly earlier sleeve.
PASS={
 'wood': ('wood',1.09,'light',.22,'edge',.049),
 'cloth':('light',1.12,'long',.43,'edge',.043),
 'water':('pole',1.15,'wood',.55,'edge',.078),
 'metal':('long',1.14,'pole',.56,'bend',.087),
 'stone':('wood',.91,'long',.58,'edge',.029),
 'glass':('pole',1.22,'light',.42,'edge',.129),
 'leaf': ('long',1.31,'light',.48,'bend',.077),
 'paper':('light',1.19,'pole',.65,'edge',.129),
 'spark':('pole',1.16,'long',.56,'bend',.108),
 'blade':('pole',1.06,'light',.38,'bend',.161),
 'mallet':('wood',1.05,'long',.55,'pole',.114)
}

def norm(x):
 mag=np.max(np.abs(x))
 assert mag>.000001
 return x/mag

def shape(x,att=4,dec=15):
 x=x.copy()
 x[:att*48]*=(np.sin(np.linspace(0,np.pi/2,att*48))**2)[:,None]
 x[-dec*48:]*=(np.cos(np.linspace(0,np.pi/2,dec*48))**2)[:,None]
 return x

def render(src):
 @lru_cache(None)
 def read(name):
  idx,a,b,lo,hi=CUTS[name]
  p,=(src/str(idx)).glob("*.wav")
  x,s=sf.read(p,always_2d=True)
  assert s==RATE and x.shape[1]==2
  y=x[a*48:b*48]
  band=butter(3,[lo,hi],btype="bandpass",fs=s,output='sos')
  return norm(shape(sosfiltfilt(band,y,axis=0)))
 def stack(y,name,rate,when,vol,pan=0):
  x=norm(resample_poly(read(name),100,round(100*rate),axis=0))
  level=np.mean(x*x,axis=1)
  crest=np.argmax(np.convolve(level,np.ones(420),mode='same'))
  offset=round(when*48-crest)
  ix=max(0,-offset);iy=max(0,offset)
  stop=min(len(y)-iy,len(x)-ix)
  if stop>0:y[iy:iy+stop]+=x[ix:ix+stop]*np.array([1-pan,1+pan])*vol
 for name,(a,rate,b,w,c,edge) in PASS.items():
  y=np.zeros((48*205,2))
  stack(y,a,rate,116,.88,-.028)
  stack(y,b,rate*.89,126,w,.069)
  stack(y,c,rate*.88,133,edge,-.14)
  stack(y,'sleeve',rate*1.06,67,.078,.12)
  d=15*48;y[d:]+=y.copy()[:-d,::-1]*.049
  y=.72*y+.28*y[:,::-1]
  y*=np.c_[np.linspace(1.12,.86,len(y)),np.linspace(.88,1.14,len(y))]
  yield name,norm(shape(np.tanh(1.38*y),7,36))*.627
 # A strap sweeping past and a short bag charm replace the old electronic blip.
 y=np.zeros((48*330,2))
 stack(y,'light',1.42,76,.88,-.17);stack(y,'sleeve',1.09,108,.31,.18)
 stack(y,'tink',.99,132,.26,.17)
 yield 'satchel',norm(shape(np.tanh(y),4,66))*.535
