/** Count completed imports, not elapsed time. Several scenery libraries start together. */
export type Cargo=(done:number,added:number)=>void;
export function gather<T>(tasks:Promise<T>[],count?:Cargo){
  if(!count)return Promise.all(tasks);
  count(0,tasks.length);
  return Promise.all(tasks.map(job=>job.then(result=>{count(1,0);return result;})));
}

export function stageCounter(write:(ready:number,total:number)=>void):Cargo{
  let total=0,ready=0;
  return (done,added)=>{
    total+=added;ready+=done;
    write(ready,total);
  };
}



/** Small pool for assets in a single live scene. A fast import frees one
 * lane immediately. Disposing a scene or failing one job stops new starts. */
export async function loadLanes(count:number,load:(index:number)=>Promise<unknown>,active:()=>boolean,lanes=2){
  let cursor=0,failed=false;
  async function fill(){
    while(!failed&&cursor<count&&active()){
      const i=cursor++;
      try{await load(i);}catch(e){failed=true;throw e;}
    }
  }
  await Promise.all(Array.from({length:Math.max(1,Math.min(lanes,count))},fill));
}
