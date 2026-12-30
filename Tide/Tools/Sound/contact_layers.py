"""Bake dry current-game prop sounds from local Sound masters. No background bed.
All times are milliseconds, all gains before peak control; all outputs are SFX.
"""
import argparse, hashlib, re, uuid
from pathlib import Path
from functools import lru_cache
import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfiltfilt, resample_poly
from courier_foley import OUT,ROOT,RATE,norm,shape,render

TAKES={
 'gear':('music-14s-624cd81f06b3.wav','bd390ede6934b6ba2e74b622913f753cd693fedb56b199b440bd91cd94bde9c1'),
 'block':('music-12s-2b6671b8be43.wav','bef8805f98a3b2899736df99a0dbd83a217f41712d65f96af18a42692a5cb3a9'),
 'clay':('music-8s-61960702bac6.wav','0251a1cdd9f650e280c4c058ea259a52e2659eaebf8fed00195112902c6f23e5'),
 'air':('music-10s-dfa6a746af4e.wav','09455015165ef43cc4eb5a01ccfc7c549ffc037c465894204099d69b26e68aad')
}
CUTS={
 'linen':('gear',3505,3791,371,2770),
 'oak':('block',984,1260,87,4750),
 'shield':('block',1984,2260,90,5960),
 'stick':('block',3987,4127,182,7290),
 'palm':('block',5987,6140,99,2560),
 'hide':('block',8992,9258,48,390),
 'cup':('clay',271,390,1210,9250),
 'rim':('clay',2467,2550,1600,7300),
 'slab':('clay',4207,4375,330,6600),
 'chip':('clay',6587,6775,430,6930),
 'arc':('air',587,926,95,4200),
 'short':('air',2130,2490,104,5580),
 'pole':('air',3760,4133,79,3690),
 'edge':('air',5427,5647,155,6340),
 'reed':('air',7250,7485,165,5790),
 'tip':('air',8730,8990,160,5790)
}
# The staff's moving mass, high edge and sleeve remain separate from attack
# release, which has a different timeline in the game. Kept non-percussive.
WEAPONS={
 'wood':('short',1.13,'reed',.32),
 'cloth':('arc',1.16,'tip',.15),
 'water':('reed',1.04,'short',.57),
 'metal':('edge',1.10,'reed',.26),
 'stone':('pole',.90,'edge',.23),
 'glass':('tip',1.15,'short',.30),
 'leaf':('short',1.22,'tip',.22),
 'paper':('reed',1.16,'arc',.36),
 'spark':('tip',1.19,'edge',.26),
 'blade':('edge',.99,'tip',.39),
 'mallet':('arc',.94,'pole',.71)
}

def sounds(src, masters):
 base=dict(render(src))
 @lru_cache(None)
 def take(k):
  name,digest=TAKES[k];path=masters/name
  assert hashlib.sha256(path.read_bytes()).hexdigest()==digest,(name,digest)
  y,s=sf.read(path,always_2d=True)
  assert s==RATE and y.shape[1]==2
  return y
 @lru_cache(None)
 def sound(name):
  if name.startswith('hit_'):
   x,s=sf.read(OUT.parent/(name+'.wav'),always_2d=True)
   assert s==RATE
   return norm(x)
  if name in base:return norm(base[name])
  k,a,b,lo,hi=CUTS[name]
  x=take(k)[a*48:b*48].copy()
  filt=butter(3,[lo,hi],btype="bandpass",fs=RATE,output="sos")
  return norm(shape(sosfiltfilt(filt,x,axis=0),1,10))
 def layer(name,speed,ms,gain,pan=0,align=False):
  s=norm(resample_poly(sound(name),100,round(100*speed),axis=0))
  center=np.argmax(np.convolve(np.mean(s*s,axis=1),np.ones(400),mode="same")) if align else 0
  start=round(ms*48)-center; i=max(0,start); j=max(0,-start)
  n=min(len(s)-j,len(y)-i)
  if n>0:y[i:i+n]+=s[j:j+n]*np.array([1-pan,1+pan])*gain
 for name,(b,r,edge,v) in WEAPONS.items():
  y=np.zeros((48*245,2))
  layer(b,r,108,.95,-.02,True)
  layer(edge,r*.93,123,v,.10,True)
  layer(name,1.,105,.24 if name!='blade' else .37,-.075,True)
  y*=np.c_[np.linspace(1.1,.90,len(y)),np.linspace(.9,1.1,len(y))]
  yield name,norm(shape(np.tanh(y*1.05),8,49))*.645

 yield 'satchel',base['satchel']
 # Percussive contact is generated separately. The target's material,
 # not the attack animation or player movement, selects one contact.
 stacks={
  'wood': [('oak',1.35,0,.83), ('stick',1.06,6,.79), ('hit_wood',1.21,1,.46),('stick',.81,54,.24)],
  'stone':[('slab',.86,0,1.),('shield',1.12,1,.51), ('hit_stone',.92,0,.51),
           ('chip',1.12,19,.55),('slab',.70,57,.22),('chip',1.59,105,.18)],
  'cloth':[('palm',.79,2,.47),('hide',1.65,0,.78),('hit_cloth',.84,0,.64),('linen',1.61,51,.29,-.05,True),('linen',1.27,84,.086,.06,True)],
  'glass':[('cup',.86,2,.95),('rim',.93,41,.46),('oak',1.56,0,.42),
           ('stick',1.18,4,.56),('slab',1.19,6,.31),('cup',.98,83,.24)],
  'metal':[('hit_metal',.96,0,.91),('slab',1.28,0,.40),('shield',1.31,3,.47),('rim',.61,9,.29)]
 }
 for kind,layers in stacks.items():
  y=np.zeros((48*355,2))
  for l in layers:layer(*l)
  # Mix a single short opposing early reflection, then limit each take
  # without adding any continuous noise between strikes.
  d=14*48;y[d:]+=y[:-d,::-1].copy()*.075
  peak={'glass':.675,'metal':.535,'wood':.631,'cloth':.574,'stone':.741}[kind]
  yield 'impact_'+kind,norm(shape(np.tanh(1.84*norm(y)),1,35))*peak

def main():
 parser=argparse.ArgumentParser()
 parser.add_argument('--source',type=Path,default=ROOT/'valley/node_modules/.tide/voice14/originals')
 parser.add_argument('--masters',type=Path,required=True)
 parser.add_argument('--preview',type=Path)
 parser.add_argument('--check',action='store_true')
 parser.add_argument('--audition',action='store_true')
 args=parser.parse_args();listen=[]
 for name,x in sounds(args.source,args.masters):
  p=OUT/(name+'.wav');meta=p.with_suffix('.wav.meta')
  level=np.mean(x**2,axis=1)
  q=10*np.log10(np.max(np.convolve(level,np.ones(2400)/2400,mode='same')))
  assert np.isfinite(x).all() and np.max(abs(x))<=.79 and np.max(abs(x[[0,-1]]))<1.e-6
  print(name, 'peak',round(float(np.max(abs(x))),3),'50ms',round(float(q),2))
  if args.check:
   y,s=sf.read(p,always_2d=True)
   assert s==RATE and y.shape==x.shape and np.max(abs(x-y))<=1/32768+1e-9 and meta.exists()
  elif not args.audition:
   sf.write(p,x,RATE,subtype='PCM_16')
   if not meta.exists():
    guid=uuid.uuid5(uuid.NAMESPACE_URL,'milkwa/valley/arrival/'+p.relative_to(ROOT).as_posix()).hex
    template=(OUT.parent/'sw_paper.wav.meta').read_text(encoding='utf8')
    meta.write_text(re.sub(r'guid: [a-f0-9]+','guid: '+guid,template),encoding='utf8',newline='\n')
  listen.extend([x,np.zeros((48*365,2))])
 if args.preview:
  sf.write(args.preview,np.concatenate(listen),RATE,subtype='PCM_16')

if __name__=='__main__':main()
