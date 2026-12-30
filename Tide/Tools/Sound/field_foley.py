"""Public game effects from unmodified local Sound foley masters, 48 kHz.
Run with --masters PATH, where each WAV and its private signed sidecar are kept.
No generation, no network, no project setting changes. --check never writes files.
"""
import argparse, hashlib, re, uuid
from functools import lru_cache
from pathlib import Path
import numpy as np
import soundfile as sf
from scipy.signal import butter,sosfiltfilt,resample_poly,stft,istft
from scipy.ndimage import gaussian_filter
from contact_layers import TAKES, CUTS
from courier_foley import OUT, ROOT, RATE, norm, shape

SOURCE={
 **TAKES,
 'place':('music-24s-0578c4f89dd9.wav','d8f2b17f1da2bb35c75b72f762ea4cb222999cbbd38a2cdd4788342ab870d8c0'),
 'orchard':('music-9s-9159ebae9663.wav','04ecd9c3c4f1b7d4e4d4a8b6debeb048d3e77b06145a28cc755ef917f8ad7018'),
 'foot':('music-16s-59d454180e08.wav','1cf601b91c5f6222b47c7928f384ea348562fb28eef54c25ffa253d1be11e9d8'),
}
# in/out in milliseconds. Isolate and band-limit the individual mechanisms.
PART={
 **CUTS,
 # The opening six seconds of "place" contain an unrelated utterance.
 # Exclude the entire take before 6200 ms, including all of its tail.
 'spring':('place',6220,9250,228,4630),'stream':('place',9310,11720,285,5190),
 'bamboo':('place',13330,14212,156,2890),'bamboo2':('place',16250,17570,182,3600),
 'peg':('place',13380,13660,176,3410),'bill':('place',16340,16659,194,2700),
 'gull':('place',18820,19470,950,3590),
 'chirp':('orchard',855,1508,1640,7280),'distant':('orchard',1794,2540,1580,6230),
 'call':('orchard',2660,4240,1420,7020),'trill':('orchard',4497,5995,1750,7960),
 'reply':('orchard',6080,7365,1780,7820),
 'pin':('gear',417,575,400,6290),'lock':('gear',650,860,300,5100),
 'clack':('gear',1820,2050,125,4500),'catch':('gear',2240,2580,240,6900),
 'cape':('gear',3510,4055,89,3390),'wing':('gear',4240,4900,82,4220),
 'draw':('gear',6730,7140,155,4420),'ring':('gear',7180,7970,321,6930),
 'purl':('gear',10140,10480,116,4060),'drip':('gear',10500,10870,116,5470),
 'lap':('gear',11030,11360,134,4760),'drop':('gear',11400,11660,114,4980),
 'plip':('gear',11880,12078,173,5900),
}
# Four floor groups, same footwear, always from different actual steps.
FOOT={'wood':(70,930,2040,3030),'grass':(4290,5220,6180,7110),
      'tile':(8150,9130,10140,11100),'shingle':(12190,13220,14230,15160)}
for surface,beats in FOOT.items():
 for i,center in enumerate(beats):
  PART[surface+str(i)]=('foot',max(0,center-58),center+269,73,5160)
# Layers are real cut, speed, power center (ms), gain and optional pan.
# The brief flight noises have no impact. Alerts have a scrape, a catch and
# the shorter brass resonance. An enemy's swing is telegraphed rather than
# represented by a pair of fixed-pitch electronic beeps.
GESTURES={
 'click':(145,.48,[('lock',1.15,19,1),('clack',1.48,25,.48)]),
 'loot':(288,.59,[('pin',1.33,30,.64),('peg',1.36,63,.52),('cup',1.31,82,.34)]),
 'gadget':(385,.59,[('catch',.87,49,.74),('clack',.92,123,.93),('stick',1,201,.24)]),
 'jump':(271,.56,[('grass3',1.15,19,.53),('short',1.32,91,.59),('lock',1.09,94,.093)]),
 'land':(373,.683,[('wood2',.89,28,.87),('hide',1.03,41,.54),('shingle1',1.1,88,.35),('lock',.86,131,.127)]),
 'dash':(325,.58,[('arc',1.15,113,.73,-.2),('short',1.4,131,.38,.24),('tip',1.23,174,.13,.2)]),
 'dodge':(394,.64,[('edge',1.14,95,.71,.21),('arc',.91,143,.54,-.23),('tip',.89,170,.16)]),
 'glide':(696,.535,[('cape',1.31,101,.22,-.23),('arc',.81,128,.78,-.24),('wing',1.25,282,.23,.26),('pole',.83,254,.71,.22),('tip',.97,391,.23),('lock',.87,79,.16)]),
 'hurt':(289,.63,[('palm',.81,22,.64),('hide',1.08,32,.98),('grass0',1.31,40,.41),('arc',1.36,74,.21)]),
 'shield':(532,.61,[('shield',.87,30,.81),('ring',.71,47,.46),('cup',.99,77,.22)]),
 'guard':(391,.67,[('slab',1.19,18,.72),('shield',1.04,25,.76),('chip',1.15,38,.35),('rim',.69,85,.34)]),
 'warning':(455,.477,[('draw',1.05,81,.87),('catch',1.14,32,.32),('ring',.87,122,.43),('bill',.88,18,.91)]),
 'boss':(827,.575,[('wing',.74,140,.47),('hide',.81,61,.94),('draw',.71,286,.72),('ring',.67,357,.45)]),
 'break':(388,.57,[('shield',1.27,27,.87),('slab',1.04,32,.63),('chip',1.16,77,.55),('rim',.82,150,.3)]),
 'wind':(574,.51,[('short',.94,145,.73,-.23),('pole',.75,275,.53,.28),('reed',.77,198,.45)]),
 'boat':(669,.61,[('oak',.97,30,.62),('purl',.84,128,.65),('drop',.81,297,.3),('lap',1.06,346,.4)]),
 'heal':(632,.52,[('purl',.79,93,.32),('drip',.87,123,.32),('rim',.94,155,.28),('plip',1.14,115,.41),('plip',1.54,206,.24)]),
 'portal':(877,.588,[('catch',.83,51,.48),('wing',.86,177,.67,-.27),('ring',.83,241,.55),('short',.73,334,.48,.23)]),
 'leave':(742,.584,[('arc',.82,162,.82,.2),('cape',1.16,252,.58,-.2),('catch',.95,305,.52),('lock',.92,410,.19)]),
 'discover':(493,.515,[('pin',1.11,18,.52),('bill',1.34,47,.69),('rim',1.23,65,.51),('peg',1.62,141,.41)]),
 'victory':(817,.55,[('draw',.89,95,.67),('shield',.81,50,.52),('ring',1.11,184,.75),('rim',.78,299,.2)]),
}
def field_bank(masters):
 @lru_cache(None)
 def raw(k):
  name,digest=SOURCE[k];p=masters/name
  assert p.with_suffix('.dat').is_file() and hashlib.sha256(p.read_bytes()).hexdigest()==digest,name
  x,s=sf.read(p,always_2d=True)
  assert x.shape[1]==2 and s==RATE
  return x
 @lru_cache(None)
 def snip(label,speed):
  k,a,b,lo,hi=PART[label]
  y=raw(k)[48*a:48*b].copy()
  filt=butter(3,[lo,hi],btype='bandpass',fs=RATE,output='sos')
  y=sosfiltfilt(filt,y,axis=0)
  if label in ('chirp','call','distant','gull'):
   # Attenuate the quiet broadband layer without muting the bird itself.
   for channel in (0,1):
    _,_,spec=stft(y[:,channel],fs=RATE,nperseg=768,noverlap=576)
    power=np.abs(spec)**2
    floor=np.quantile(power,.29,axis=1,keepdims=True)
    mask=gaussian_filter(np.maximum(0,1-11*floor/(power+1.e-14)),(.85,1.2))
    _,clean=istft(spec*mask,fs=RATE,nperseg=768,noverlap=576)
    y[:,channel]=clean[:len(y)]
  y=norm(shape(y,2,18))
  if speed!=1:y=norm(resample_poly(y,100,round(speed*100),axis=0))
  peak=np.argmax(np.convolve(np.mean(y*y,axis=1),np.ones(480),mode='same'))
  return y,peak
 def effect(ms,peak,layers):
  out=np.zeros((48*ms,2))
  for label,speed,at,gain,*lr in layers:
   part,p=snip(label,speed)
   offset=round(at*48)-p
   i=max(0,offset);j=max(0,-offset)
   n=min(len(part)-j,len(out)-i)
   bal=lr[0] if lr else 0.
   if n>0:out[i:i+n]+=part[j:j+n]*gain*np.array([1-bal,1+bal])
  # High crest factor is preserved for clothes. Keep one crisp first edge.
  y=norm(shape(np.tanh(1.32*norm(out)),2,min(45,ms//5)))*peak
  return y
 for key,args in GESTURES.items():yield 'foley_'+key,effect(*args)
 for surface in (*FOOT,'brook'):
  for i in range(3):
   if surface=='brook':
    layers=[('grass'+str(i+1),.98,24,.57),(('purl','lap','drop')[i],1,54,.93),
            (('drip','drop','purl')[i],1.04,138,.33)]
   else:
    layers=[(surface+str(i),1,27,.89)]
    if surface=='wood':layers.append(('oak',1.22-.07*i,34,.21))
    if surface=='tile':layers.append(('stick',1.19+.07*i,27,.176))
    if surface=='shingle':layers.append(('grass'+str(i),1.04,29,.43))
   yield f'boot_{surface}_{i}',effect(330,.62 if surface=='brook' else .56,layers)

 # Each loop is sparse, with silence at the join. No noise generator or
 # oscillator. Stream and chimes are brief layers with different bearings.
 beds={
  'pier':(27100,[('distant',1.,1850,.63,-.41),('spring',.88,5890,.38,.31),
       ('chirp',.96,12022,.86,.38),('bamboo',.88,17661,.47,-.4),('call',1.06,22259,.62,-.23)]),
  'isles':(28300,[('bamboo2',.97,1480,.57,-.28),('reply',.91,6850,.45,.36),
       ('wing',1.32,12347,.12,.46),('chirp',1.14,15512,.72,-.42),
       ('bamboo',1.21,21358,.6,.4),('gull',1.18,25035,.36,.25)]),
  'city':(25700,[('bamboo',.75,1550,.48,.31),('cup',.82,6648,.34,-.42),
       ('rim',.98,7018,.28,-.32),('trill',.78,11622,.5,-.21),
       ('bamboo2',1.13,16620,.71,.51),('call',.96,21508,.7,-.57)]),
  'sea':(30400,[('stream',.77,1226,.59,.39),('gull',.85,5558,.61,-.47),
       ('purl',.75,9370,.28,.28),('bamboo',.68,14648,.42,-.39),
       ('spring',.79,18202,.42,.44),('gull',.97,23206,.4,.14),('lap',.72,27358,.23,.18)])
 }
 for name,(ms,parts) in beds.items():
  out=np.zeros((ms*48,2))
  for key,speed,at,gain,lr in parts:
   y,_=snip(key,speed)
   edge=min(len(y)//4,48*130)
   y=y.copy()
   y[:edge]*=np.linspace(0,1,edge)[:,None]**2
   y[-edge:]*=np.linspace(1,0,edge)[:,None]**2
   out[at*48:at*48+len(y)]+=y*gain*np.array([1-lr,1+lr])
  yield 'amb_'+name,norm(out)*.445

def main():
 p=argparse.ArgumentParser()
 p.add_argument('--masters',type=Path,default=ROOT/'valley/node_modules/.tide/arrival13/originals')
 p.add_argument('--check',action='store_true');p.add_argument('--listen',type=Path)
 p.add_argument('--audition',action='store_true')
 args=p.parse_args()
 files={};reel=[];cursor=0
 for name,x in field_bank(args.masters):
  assert np.isfinite(x).all() and abs(x).max()<.76 and abs(x[[0,-1]]).max()<1.e-7,name
  path=OUT/(name+'.wav');meta=path.with_suffix('.wav.meta')
  ambience=name.startswith('amb_');rate=24000 if ambience else RATE
  data=resample_poly(x,1,2,axis=0) if ambience else x
  if args.check:
   a,s=sf.read(path,always_2d=True)
   assert s==rate and a.shape==data.shape and np.max(abs(data-a))<=1/32768+1e-9 and meta.exists(),name
   if ambience:assert 'loadType: 1' in meta.read_text('utf8')
  elif not args.audition:
   sf.write(path,data,rate,subtype='PCM_16')
   if not meta.exists():
    guid=uuid.uuid5(uuid.NAMESPACE_URL,'milkwa/valley/arrival/'+path.relative_to(ROOT).as_posix()).hex
    template=(OUT.parent/'sw_paper.wav.meta').read_text(encoding='utf8')
    if ambience:template=template.replace('loadType: 0','loadType: 1')
    meta.write_text(re.sub(r'guid: [a-f0-9]+','guid: '+guid,template),encoding='utf8',newline='\n')
  if name.startswith('amb_') and args.listen:
   # Trim long gaps only in the audition reel.
   frames=x.reshape(-1,48*100,2)
   active=(abs(frames).max(axis=(1,2))>.0001)
   x=frames[np.convolve(active.astype(int),[1,1,1],mode='same')>0].reshape(-1,2)
  pad=np.zeros((48*(166 if name.startswith("boot") else 260),2))
  reel.extend([x,pad]);files[name]=round(cursor/RATE,3);cursor+=len(x)+len(pad)
 if args.listen:
  sf.write(args.listen,np.concatenate(reel),RATE,subtype='PCM_16')
 print(len(files),'field effects',files)
if __name__=='__main__':main()
