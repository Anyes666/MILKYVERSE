export type AlbumPhoto={id:string,card:string|null,stamp:number,place:string,image:Blob};
export const freePhotoLimit=16;

export function albumDatabase(key:string){return `${key}.album`}

export class AlbumStore {
  private constructor(private db:IDBDatabase){db.onversionchange=()=>db.close();}

  static open(key:string){
    return new Promise<AlbumStore>((resolve,reject)=>{
      const request=indexedDB.open(albumDatabase(key),1);
      request.onupgradeneeded=()=>request.result.createObjectStore('photos',{keyPath:'id'});
      request.onerror=request.onblocked=()=>reject(Error('相册暂不可用'));
      request.onsuccess=()=>resolve(new AlbumStore(request.result));
    });
  }

  list(){
    return new Promise<AlbumPhoto[]>((resolve,reject)=>{
      const request=this.db.transaction('photos').objectStore('photos').getAll();
      request.onsuccess=()=>resolve(request.result as AlbumPhoto[]);
      request.onerror=()=>reject(request.error);
    });
  }

  put(photo:AlbumPhoto){
    return new Promise<void>((resolve,reject)=>{
      const tx=this.db.transaction('photos','readwrite'),store=tx.objectStore('photos');
      tx.oncomplete=()=>resolve();
      tx.onabort=()=>reject(tx.error);
      store.put(photo);
      if(!photo.card){
        const request=store.getAll();
        request.onsuccess=()=>{
          const sorted=(request.result as AlbumPhoto[]).filter(p=>!p.card)
            .sort((a,b)=>b.stamp-a.stamp||b.id.localeCompare(a.id));
          for(const old of sorted.slice(freePhotoLimit))store.delete(old.id);
        };
      }
    });
  }
}
