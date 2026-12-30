import test from 'node:test';
import assert from 'node:assert/strict';
import {BookmarkShelf} from '../src/bookmark.ts';

function shelf(){
  const store=new Map<string,string>();
  const writes:string[]=[];
  const port={getItem:(id:string)=>store.get(id)??null,
    setItem:(id:string,item:string)=>{store.set(id,item);writes.push(id);}};
  return {store,writes,open:(slot='test')=>new BookmarkShelf(port,slot)};
}

test('书签隔离存档，回夜渡再进风场仍是上次的小物',()=>{
  const {store,writes,open}=shelf(),a=open(),b=open();
  a.visit('breeze',8);b.visit('valley');b.visit('valley');
  assert.equal(writes.length,2);
  assert.equal(b.show,8);
  a.visit('rain');a.visit('voyage');
  assert.equal(open().show,8);
  assert.equal(open('other').show,1);
  assert.deepEqual(JSON.parse(store.get(writes[0])!),{place:'voyage',show:8});
  for(const id of [0,10,-1,1.5,NaN,Infinity])a.visit('breeze',id);
  a.visit('breeze');
  assert.equal(writes.length,4);
  assert.equal(store.size,1);
});

test('书签不可用时，选择只需在当前会话生效',()=>{
  const fail=()=>{throw Error('unavailable');};
  for(const port of [undefined,{getItem:fail,setItem:fail},{getItem:()=>null,setItem:fail}]){
    const a=new BookmarkShelf(port,'solo');
    a.visit('breeze',7);a.visit('voyage');
    assert.equal(a.show,7);
  }
});

test('破损或跨范围书签可被下一次主动选择修复',()=>{
  const {store,writes,open}=shelf();
  open().visit('breeze',3);
  const key=writes[0];
  for(const value of ['{','[1,2]','{}','null','{"place":"url","show":9}','{"place":"valley","show":"8"}','{"place":"breeze","show":10}']){
    store.set(key,value);
    assert.equal(open().show,1);
    open().visit('breeze',9);
    assert.equal(open().show,9);
  }
});
