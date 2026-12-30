"""Master original stereo takes, preserving untouched pairs in the private source folder.
python Tide/Tools/Sound/regions.py <originals folder containing 0..7> [--listen OUTPUT]
"""
from pathlib import Path
import argparse, hashlib, json, re, subprocess
import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfiltfilt
from imageio_ffmpeg import get_ffmpeg_exe

RES = Path(__file__).resolve().parents[2] / 'Assets' / 'Resources' / 'Music' / 'Rework'
FF = get_ffmpeg_exe()
# Choose equivalent downbeats in each reprise. Overlap only the common attack,
# never pull a take's quiet outro into an in-game loop.
TAKES = (
    ('pier', '溪边营地', '长桌边的第一缕光', 60, .18),
    ('isles','纸风群岛','借风的纸燕', 28*240/108, .2),
    ('city','倒花城','花拱下的舞步', 36*180/114, .57),
    ('sea','无钟海','鲸背上的星河', 16*240/72, .54),
    ('forest','奶花苔林','苔桥下的午睡', 57, .25),
    ('river','水车磨坊','水车捎来的信', 45, .16),
    ('ridge','东岭栈道','东岭见晴', 27*240/92, .45),
    ('battle','战斗','潮锋与飞羽', 68.04, .27)
)

def loudness(x):
    log = subprocess.run([FF,'-hide_banner','-f','f32le','-ar','48000','-ac','2',
        '-i','pipe:0','-af','ebur128','-f','null','-'], input=np.asarray(x,dtype='<f4').tobytes(),
        stderr=subprocess.PIPE, check=True).stderr.decode(errors='replace')
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS',log)[-1])

def make(i, src, out):
    name, region, title, seconds, overlap = TAKES[i]
    source, = (src / str(i)).glob('*.wav')
    x, sr = sf.read(source)
    assert sr == 48000 and x.shape == (72*sr,2)
    n, k = round(seconds*sr), round(overlap*sr)
    # Remove only subsonic drift. The real continuation on either side of the
    # wrap keeps the value and first derivative continuous.
    x = sosfiltfilt(butter(2,29,'highpass',fs=sr,output='sos'),x,axis=0)
    a = np.linspace(0,np.pi/2,k)[:,None]
    x[:k] = x[n:n+k]*np.cos(a)**2 + x[:k]*np.sin(a)**2
    y = x[:n]
    lufs = loudness(y)
    gain = min(.81/np.max(np.abs(y)),10**((-18.5-lufs)/20))
    y *= gain
    assert np.max(abs(y[0]-y[-1])) < .06 and np.max(abs(y)) < .82
    assert min(np.std(z) for z in np.array_split(y,int(seconds))) > .001
    dst = RES / ('loop_'+name+'.wav')
    if name == 'battle':
        # Circular, zero-phase crossover. During battle the two stems add back
        # to exactly the master. Ease in the low accents over the first bars.
        pad = np.concatenate((y[-sr:], y, y[:sr]))
        low = sosfiltfilt(butter(2,180,'lowpass',fs=sr,output='sos'),pad,axis=0)[sr:-sr]
        lead = y - .42*low
        assert max(np.max(np.abs(lead)),np.max(np.abs(low))) < .9
        sf.write(dst,lead,sr,subtype='PCM_16')
        sf.write(RES/'loop_pressure.wav',low,sr,subtype='PCM_16')
    else:
        sf.write(dst,y,sr,subtype='PCM_16')
    meta = Path(str(dst)+'.meta')
    if not meta.exists():
        guid = hashlib.sha256(('milkwa/tide/sound/rework/'+dst.name).encode()).hexdigest()[:32]
        template = (RES/'loop_pier.wav.meta').read_text()
        meta.write_text(re.sub('guid: [0-9a-f]+','guid: '+guid,template))
    row = dict(name=name,region=region,title=title,seconds=round(seconds,3),
        lufs=round(lufs+20*np.log10(gain),1),peak=round(float(np.max(abs(y))),4),
        wrap=round(float(np.max(abs(y[0]-y[-1]))),5),sha256=hashlib.sha256(dst.read_bytes()).hexdigest())
    if out:
        out.mkdir(exist_ok=True,parents=True)
        wav = out/(title+'.wav')
        sf.write(wav,y,sr,subtype='PCM_16')
        mp3 = wav.with_suffix('.mp3')
        subprocess.run([FF,'-v','error','-n','-i',str(wav),'-codec:a','libmp3lame','-q:a','2',str(mp3)],check=True)
        decoded = subprocess.check_output([FF,'-v','error','-i',str(mp3),'-f','s16le','-'])
        assert abs(len(decoded)/4-len(y)) < .06*sr
    return row

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('originals',type=Path)
    p.add_argument('--listen',type=Path)
    args=p.parse_args()
    for i in range(len(TAKES)):
        print(json.dumps(make(i,args.originals,args.listen),ensure_ascii=False),flush=True)

