import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

// Only the preview renderer is replaced. Use the real click listener,
// pending flag and transaction completion path, with no browser storage.
const hook=registerHooks({resolve(id,ctx,next){
  if(id==='./lanternStudio.ts'&&ctx.parentURL?.endsWith('/starMenu.ts'))
    return {url:'data:text/javascript,export class LanternStudio {}',shortCircuit:true};
  return next(id.startsWith('@babylonjs/core/')&&!id.endsWith('.js')?id+'.js':id,ctx);
}});
const {StarMenu}=await import('../src/starMenu.ts').finally(()=>hook.deregister());

class NodeStub{
  hidden=false;
  disabled=false;
  style={};
  dataset:Record<string,string>={};
  listeners=new Map<string,Function>();
  children=new Map<string,NodeStub>();
  attrs=new Map<string,string>();
  own=true;
  setAttribute(k:string,v:string){this.attrs.set(k,v);}
  removeAttribute(k:string){this.attrs.delete(k);}
  append(){}
  closest(tag:string){return tag==='button'?this:null;}
  querySelector(k:string){
    if(!k.startsWith('.sf-'))return null;
    if(!this.children.has(k))this.children.set(k,new NodeStub());
    return this.children.get(k);
  }
  contains(x:NodeStub){return x.own;}
  matches(){return false;}
  addEventListener(k:string,f:Function){this.listeners.set(k,f);}
}

async function session(check:(state:any)=>Promise<void>){
  const before=new Map<string,PropertyDescriptor|undefined>();
  for(const [name,value] of Object.entries({
    Element:NodeStub,document:{createElement:()=>new NodeStub(),getElementById:()=>new NodeStub()}
  })){
    before.set(name,Object.getOwnPropertyDescriptor(globalThis,name));
    Object.defineProperty(globalThis,name,{value,configurable:true});
  }
  try{
    const counts={calls:0,close:0,notice:0,gesture:0,mail:0};
    const sim:any={stars:{},deskBusy:false,rainStage:{active:false},save:{stars:{draws:[]}}};
    const ui:any={sim,audio:{enabled:false},input:{gesture:()=>counts.gesture++},panel:(name:string)=>{
      assert.equal(name,'');counts.close++;menu.root.hidden=true;
    }};
    const menu:any=new StarMenu(ui);
    menu.note=()=>counts.notice++;
    menu.mail.posted=()=>counts.mail++;
    const root:NodeStub=menu.root;root.hidden=false;
    const click=(action='close',disabled=false,own=true)=>{
      const b=new NodeStub();b.dataset.do=action;b.disabled=disabled;b.own=own;
      root.listeners.get('click')!({target:b});
    };
    await check({counts,menu,sim,click,root});
  }finally{
    for(const [name,old] of before){
      if(old)Object.defineProperty(globalThis,name,old);else Reflect.deleteProperty(globalThis,name);
    }
  }
}

for(const result of ['success','failure','rejected']){
  test('邀约保存期间连点关闭只在事务结束后离开一次 · '+result,()=>session(async({counts,menu,sim,click,root})=>{
    const saved=Promise.withResolvers<any>();
    sim.stars.request=()=>{counts.calls++;return saved.promise;};
    const work=menu.change({type:'rainInvite',focus:'eve',rolls:[.4]});
    assert.equal(root.attrs.get('aria-busy'),'true');
    click('single');click();click();
    assert.deepEqual([counts.calls,counts.gesture,counts.close],[1,0,0]);
    if(result==='rejected')saved.reject(Error('interrupted'));
    else saved.resolve(result==='success'?{state:{stars:{draws:['eve']}}}:null);
    assert.equal(await work,undefined);
    assert.equal(counts.close,1);
    assert.equal(counts.mail,result==='success'?1:0);
    assert.equal(counts.calls,1);
    assert.equal(root.attrs.has('aria-busy'),false);
    assert.equal(menu.wantsClose,false);
    click();assert.equal(counts.close,1);
  }));
}
test('弹层后的关闭键、禁用按钮、旧节点和其他点击都不能排队退出',()=>session(async({counts,menu,click})=>{
  const saved=Promise.withResolvers<boolean>();
  const work=menu.work(()=>saved.promise);
  menu.dialog='record';click();menu.dialog=undefined;
  click('close',true);click('close',false,false);click('single');
  assert.equal(menu.wantsClose,false);
  saved.resolve(true);assert.equal(await work,true);
  assert.equal(counts.close,0);
  click();assert.equal(counts.close,1);
}));
test('换队落盘与关闭同时发生也只退出一次',()=>session(async({counts,menu,sim,click})=>{
  const saved=Promise.withResolvers<boolean>();
  sim.party={state:{active:'eve',unlocked:['sunny'],order:['eve','sunny'],members:{sunny:{hp:4}}}};
  sim.joinFamily=()=>{counts.calls++;return saved.promise;};
  sim.sound=()=>{};
  const work=menu.lead();click();menu.back();click();
  assert.equal(counts.close,0);
  saved.resolve(true);await work;
  assert.deepEqual([counts.calls,counts.close],[1,1]);
}));
test('原来的系统返回仍然在提交结束时关闭，追雨中保留现场',()=>session(async({counts,menu,sim})=>{
  for(const active of [true,false]){
    sim.rainStage.active=active;
    const saved=Promise.withResolvers<boolean>();
    const work=menu.work(()=>saved.promise);
    menu.back();menu.back();
    assert.equal(counts.close,0);saved.resolve(true);await work;
    assert.equal(counts.close,active?0:1);assert.equal(menu.wantsClose,false);
  }
}));