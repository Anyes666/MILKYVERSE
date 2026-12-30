"""Build an in-game loop from an authorized local Sound master, preserving all 32 bars."""
from pathlib import Path
import argparse,hashlib
import soundfile as sf
import numpy as np

def bake(source, destination):
    take, rate = sf.read(source,dtype='float64',always_2d=True)
    if rate!=48000 or take.shape!=(3072000,2):raise ValueError('Expected 64 s stereo master')
    # A 4 ms equal-power endpoint treatment leaves the 120 bpm period untouched.
    n=round(rate*.004)
    edge=np.sin(np.linspace(0,np.pi/2,n))**2
    take[:n]*=edge[:,None]
    take[-n:]*=edge[::-1,None]
    assert abs(take).max()<.92 and np.isfinite(take).all()
    sf.write(destination,take,rate,subtype='PCM_16')
    y,s=sf.read(destination)
    assert s==rate and len(y)==len(take) and np.max(abs(y[0]-y[-1]))==0
    print('master',hashlib.sha256(source.read_bytes()).hexdigest())
    print('loop',hashlib.sha256(destination.read_bytes()).hexdigest(),20*np.log10(np.sqrt(np.mean(y**2))))

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('source',type=Path)
    parser.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[2]/'Assets/Resources/Music/Rework/loop_boss.wav')
    a=parser.parse_args()
    bake(a.source,a.out)
