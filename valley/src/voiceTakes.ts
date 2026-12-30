/**
 * A dialogue turn requests one take or a pair of overlapping takes. Only
 * decoded takes belong to the LRU. Retiring a line also retires its network
 * requests, even if the decoder itself cannot be interrupted.
 */
export class VoiceTakes<T>{
  readonly cache=new Map<string,Promise<T>>();
  private pending=new Map<string,{request:Promise<T>;cancel:AbortController}>();
  private timeout:number;
  constructor(timeout=12000){this.timeout=timeout;}
  cancel(){
    const tasks=[...this.pending.values()];
    this.pending.clear();
    for(const task of tasks)task.cancel.abort();
  }
  read(key:string,load:(signal:AbortSignal)=>Promise<T>){
    const cached=this.cache.get(key);
    if(cached){
      this.cache.delete(key);this.cache.set(key,cached);
      return cached;
    }
    const busy=this.pending.get(key);
    if(busy)return busy.request;
    const cancel=new AbortController();
    const signal=cancel.signal;
    // Let taps handled in one JS turn supersede each other before doing I/O.
    const request:Promise<T>=Promise.resolve().then(async()=>{
      if(signal.aborted)throw new DOMException('Skipped dialogue','AbortError');
      let expired:ReturnType<typeof setTimeout>|undefined;
      let stop:()=>void=()=>{};
      const interrupt=new Promise<never>((_,reject)=>{
        stop=()=>reject(new DOMException('Interrupted dialogue','AbortError'));
        signal.addEventListener('abort',stop,{once:true});
        expired=setTimeout(()=>cancel.abort(),this.timeout);
      });
      try{
        const result=await Promise.race([load(signal),interrupt]);
        if(signal.aborted)throw new DOMException('Obsolete dialogue','AbortError');
        if(this.cache.size>=6)this.cache.delete(this.cache.keys().next().value!);
        this.cache.set(key,request);
        return result;
      }finally{
        clearTimeout(expired);
        signal.removeEventListener('abort',stop);
        if(this.pending.get(key)?.cancel===cancel)this.pending.delete(key);
      }
    });
    this.pending.set(key,{request,cancel});
    return request;
  }
}
