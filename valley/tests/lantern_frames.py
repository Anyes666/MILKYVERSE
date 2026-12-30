"""Run the desktop scene test, sampling total NVIDIA memory outside the WebGL process."""
from pathlib import Path
import argparse,csv,io,json,os,subprocess,sys,tempfile
from browser_frames import OUT, CHARACTERS, run

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--actor',choices=CHARACTERS,default='ember')
    p.add_argument('--repeats',type=int,default=2)
    p.add_argument('--seconds',type=int,default=20)
    p.add_argument('--quality',choices=['high','medium','low'],default='high')
    a=p.parse_args()
    tag='lantern-'+a.actor+'-'+a.quality
    base=OUT/'lantern/performance'/tag
    before=set(base.glob('*/frames.json'))
    spec='timestamp,name,memory.total,memory.used,memory.free,utilization.gpu'
    cmd=['nvidia-smi','--id=0','--format=csv,noheader,nounits','--query-gpu='+spec]
    flags=getattr(subprocess,'CREATE_NO_WINDOW',0)
    initial=subprocess.check_output(cmd,creationflags=flags).decode('utf8')
    with tempfile.TemporaryFile(mode='w+b') as samples:
        gpu=subprocess.Popen(cmd+['--loop-ms=1000'],stdout=samples,creationflags=flags)
        try:
            result=run(['--tag',tag,'--character',a.actor,'--quality',a.quality,'--fps','60',
                        '--seconds',str(a.seconds),'--repeats',str(a.repeats)])
        finally:
            if gpu.poll() is None:
                gpu.terminate()
            gpu.wait(timeout=8)
        samples.seek(0)
        data=initial+samples.read().decode('utf8')
    [path]=set(base.glob('*/frames.json'))-before
    rows=[]
    for row in csv.reader(io.StringIO(data),skipinitialspace=True):
        if len(row)==6:
            t,device,*numbers=row
            rows.append([t,device,*map(int,numbers)])
    if len(rows)<a.seconds:
        raise RuntimeError(f'only {len(rows)} NVIDIA samples')
    summary=dict(scope='entire GPU 0 including other processes, one sample/s, not per-process',
                 name=rows[0][1],totalMiB=rows[0][2],beforeUsedMiB=rows[0][3],
                 sampledPeakUsedMiB=max(r[3] for r in rows),sampledMinimumFreeMiB=min(r[4] for r in rows),
                 count=len(rows))
    print(summary,flush=True)
    summary['columns']=spec.split(',')
    summary['rows']=rows
    (path.parent/'gpu.json').write_text(json.dumps(summary,indent=2)+'\n',encoding='utf8')
    return result

if __name__=='__main__':
    sys.exit(main())
