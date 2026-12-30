"""Observe the packaged game's Web Audio graph, without changing gain, timing or permissions."""
import argparse
import json
from pathlib import Path
from desktop import Run,site,sync_playwright

TRACK="""(() => {
  const records=window.qaAudio={events:[],decodes:0,rejected:0};
  const native=AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start=function(...args) {
    records.events.push({at:performance.now()/1000,duration:this.buffer?.duration||0,loop:this.loop,state:this.context.state});
    return native.apply(this,args);
  };
  const decode=BaseAudioContext.prototype.decodeAudioData;
  BaseAudioContext.prototype.decodeAudioData=function(...args) {
    const promise=decode.apply(this,args);
    promise?.then?.(()=>records.decodes++,()=>records.rejected++);
    return promise;
  };
  const connect=AudioNode.prototype.connect,disconnect=AudioNode.prototype.disconnect,monitors=new Map();
  AudioNode.prototype.disconnect=function(...args){
    const result=disconnect.apply(this,args);
    if(!args.length || args[0] instanceof AudioDestinationNode || typeof args[0]==='number')monitors.delete(this);
    return result;
  };
  AudioNode.prototype.connect=function(to,...args){
    const result=connect.call(this,to,...args);
    if(to instanceof AudioDestinationNode&&!monitors.has(this)){
      const scope=this.context.createAnalyser();
      scope.fftSize=1024;
      connect.call(this,scope);
      monitors.set(this,[scope,new Float32Array(1024)]);
    }
    return result;
  };
  window.qaRead=()=> {
    let peak=0;
    for(const [a,b] of monitors.values()){
      a.getFloatTimeDomainData(b);
      for(const y of b)peak=Math.max(peak,Math.abs(y));
    }
    return {peak,channels:monitors.size,starts:records.events.length,
            nodes:[...monitors.keys()].map(a=>[a.constructor.name,a.context.currentTime,a.gain?.value])};
  }
})();"""

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out',type=Path,required=True)
    parser.add_argument('--game',type=Path,required=True)
    a=parser.parse_args()
    a.out.mkdir(parents=True,exist_ok=True)
    with site(a.game.resolve()) as url,sync_playwright() as pw:
        chrome=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--disable-renderer-backgrounding'])
        try:
            tab=chrome.new_page(viewport=dict(width=1440,height=810),locale='zh-CN')
            tab.add_init_script(TRACK)
            run=Run(tab,a.out)
            samples=[]
            def observe(tag):
                group=[]
                for i in range(8):
                    tab.wait_for_timeout(110)
                    group.append(tab.evaluate("qaRead()"))
                data=dict(stage=tag,peak=max(x['peak'] for x in group),starts=group[-1]['starts'],channels=group[-1]['channels'],nodes=group[-1]['nodes'])
                samples.append(data)
                print(data,flush=True)
            tab.goto(url+'tide/?journey=2',wait_until='domcontentloaded')
            run.waitfor('TIDE shore Pier',120)
            observe('title')
            for key in ['Enter','3','j','e','q']:
                run.key(key)
                observe(key)
            tab.wait_for_timeout(1300)
            data=tab.evaluate('window.qaAudio')
            data['samples']=samples
            data['engineLengthMessages']=sum('Trying to get length' in s for _,_,s in run.events)
            data['engineLengthAfterEntry']=sum('Trying to get length' in s and t>next((i for i,k,v in run.events if 'TIDE shore Pier' in v),1e6) for t,kind,s in run.events)
            data['errors']=run.issues
            (a.out/'web-audio.json').write_text(json.dumps(data,indent=2),encoding='utf8')
            print({k:v for k,v in data.items() if k not in ('events','samples')},flush=True)
            assert not run.issues and not data['rejected']
            assert all(z['peak']>.0001 for z in samples[1:])
            assert all(samples[n]['starts']>samples[n-1]['starts'] for n in [1,3,4,5])
        finally:chrome.close()

if __name__=='__main__':main()
