export type Place='valley'|'voyage'|'rain'|'breeze';
type StoragePort=Pick<Storage,'getItem'|'setItem'>;
type Bookmark={place:Place;show:number};
const valid=(show:number)=>Number.isInteger(show)&&show>=1&&show<=9;
const read=(value:string|null|undefined):Bookmark|undefined=>{
  if(value)try{
    const book=JSON.parse(value);
    if(['valley','voyage','rain','breeze'].includes(book?.place)&&valid(book?.show))
      return {place:book.place,show:book.show};
  }catch{/* A damaged shortcut cannot invalidate a journey. */}
};

// A remembered destination is just a bookmark. Only the game journal,
// invitation history and individual albums can award progress or prizes.
export class BookmarkShelf{
  private key:string;
  private port?:StoragePort;
  show=1;
  constructor(port:StoragePort|undefined,slot:string){
    this.port=port;this.key='echo-valley.place.v1.'+slot;
    try{this.show=read(port?.getItem(this.key))?.show??1;}catch{/* optional */}
  }
  visit(place:Place,show?:number){
    if(place==='breeze'&&!valid(show!))return;
    let before:Bookmark|undefined;
    try{before=read(this.port?.getItem(this.key));}catch{/* in-memory bookmark */}
    this.show=place==='breeze'?show!:before?.show??this.show;
    try{
      if(place!==before?.place||this.show!==before.show)
        this.port?.setItem(this.key,JSON.stringify({place,show:this.show}));
    }catch{/* The explicit title links still work without local storage. */}
  }
}
