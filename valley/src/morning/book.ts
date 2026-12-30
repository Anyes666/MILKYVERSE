import script from '../../art/starfall/morning-script.json' with {type:'json'};

export const words=script;
export type Phrase=keyof typeof words;
export type Chapter='well'|'key'|'train';
export type Scenery=1|2|3;
export const places=['','倒飞的白鹅','晒被子的小坡','拐弯的炊烟'] as const;
export const title={well:'门只认得旧话',key:'门里给你开',train:'头班车的背面'};
type Disk=Pick<Storage,'getItem'|'setItem'>;
type Saved={well:boolean;key:boolean;train:0|Scenery};
const clean=():Saved=>({well:false,key:false,train:0});

export class MorningBook{
  private state=clean();
  private name='';
  private disk?:Disk;
  temporary=false;
  connect(disk:Disk|undefined,slot:string){
    this.state=clean();this.disk=disk;this.name='echo-valley.morning.v1.'+slot;
    this.temporary=!disk;this.refresh();
  }
  refresh(){
    let s;
    try{s=this.disk?.getItem(this.name);}catch{this.temporary=true;}
    if(s)try{
      const q=JSON.parse(s);
      if(q?.well===true)this.state.well=true;
      if(q?.key===true)this.state.key=true;
      if(!this.temporary&&[1,2,3].includes(q?.train))this.state.train=q.train;
    }catch{/* A keepsake never blocks a scene or the primary adventure. */}
  }
  get saved(){return {...this.state};}
  finish(chapter:Chapter,place:0|Scenery=0){
    if(chapter==='train'&&!(place===1||place===2||place===3))return false;
    this.refresh();
    if(chapter==='train')this.state.train=place;
    else this.state[chapter]=true;
    try{this.disk?.setItem(this.name,JSON.stringify(this.state));}
    catch{this.temporary=true;}
    return true;
  }
}
