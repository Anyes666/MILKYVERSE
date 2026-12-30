import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Input} from '../src/input.ts';

class ElementStub extends EventTarget {
  disabled=false;
  keyboardFocus=false;
  isContentEditable=false;
  clientHeight=500;
  dataset:Record<string,string>={};
  style={transform:''};
  firstElementChild?:ElementStub;
  classes=new Set<string>();
  captures=new Set<number>();
  classList={
    add:(name:string)=>this.classes.add(name),
    remove:(name:string)=>this.classes.delete(name),
    toggle:(name:string,on:boolean)=>on?this.classes.add(name):this.classes.delete(name)
  };
  getBoundingClientRect(){return {left:0,top:0,right:100,bottom:100,width:100,height:100};}
  focus(){}
  matches(which:string){return this.keyboardFocus&&which.includes('focus-visible');}
  hasPointerCapture(id:number){return this.captures.has(id);}
  setPointerCapture(id:number){this.captures.add(id);}
  releasePointerCapture(id:number){this.captures.delete(id);}
}

function setup(t:import('node:test').TestContext) {
  const canvas=new ElementStub(),pad=new ElementStub(),sprint=new ElementStub();
  const attack=new ElementStub(),wave=new ElementStub(),body=new ElementStub();
  attack.dataset.act='attack';wave.dataset.act='wave';
  pad.firstElementChild=new ElementStub();
  const win=new EventTarget(),doc=Object.assign(new EventTarget(),{
    body,querySelectorAll:()=>[attack,wave],getElementById:(id:string)=>id==='movePad'?pad:sprint
  });
  const mockGlobals={window:win,document:doc,HTMLElement:ElementStub,matchMedia:()=>({matches:false}),innerWidth:1280};
  for(const [name,value] of Object.entries(mockGlobals)){
    const original=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{value,configurable:true});
    t.after(()=>original?Object.defineProperty(globalThis,name,original):Reflect.deleteProperty(globalThis,name));
  }
  function key(kind:'down'|'up',code:string,timeStamp=0,extra:Record<string,unknown>={}){
    const event=new Event('key'+kind,{cancelable:true});
    const props={code,timeStamp,repeat:false,...extra};
    for(const [name,value] of Object.entries(props))Object.defineProperty(event,name,{value});
    win.dispatchEvent(event);
    return event;
  }
  function pointer(element:ElementStub,kind:string,properties:Partial<PointerEvent>={}){
    const event={pointerId:1,pointerType:'mouse',button:0,buttons:1,clientX:50,clientY:50,timeStamp:0,...properties};
    const callback=(element as unknown as Record<string,(e:typeof event)=>void>)['onpointer'+kind];
    callback?.(event);
  }
  const input=new Input(canvas as unknown as HTMLCanvasElement);
  return {input,key,pointer,win,canvas,pad,attack,wave,sprint};
}

test('就地对话在触下时展开，抬手不能给刚出现的台词补发点击',t=>{
  const {input,pointer,pad}=setup(t);
  const button=new ElementStub();
  let opens=0;
  input.bindTap(button as unknown as HTMLButtonElement,()=>{opens++;input.paused=true;});
  pointer(button,'down',{pointerType:'touch'});
  const start=new Event('touchstart',{cancelable:true});
  button.dispatchEvent(start);
  assert.equal(start.defaultPrevented,true);
  assert.equal(opens,1);
  assert.ok(pad.dispatchEvent(new Event('touchstart',{cancelable:true})));
  input.paused=false;
  (button as unknown as {onclick:(init:object)=>void}).onclick({detail:0});
  assert.equal(opens,2);
});

test('短方向键和连续动作会跨过慢帧，固定步长各采一次',t=>{
  const {input,key}=setup(t);
  key('down','KeyW');key('up','KeyW');
  key('down','Space');key('up','Space');
  key('down','Space');key('up','Space');
  key('down','KeyG');key('up','KeyG');
  assert.equal(input.sample(false).press.size,0);
  const first=input.sample(),second=input.sample(),third=input.sample();
  assert.deepEqual([first.x,first.z,first.nudge],[0,1,0]);
  assert.deepEqual([...first.press],['jump']);
  assert.deepEqual([...second.press],['jump','bowl']);
  assert.equal(second.z,0);
  assert.equal(third.press.size,0);
});

test('保留信包机关各方向键位，对角移动归一化，长按仅触发一次',t=>{
  const {input,key}=setup(t);
  key('down','KeyW');key('down','ArrowRight');
  key('down','Space');key('down','Space',50,{repeat:true});
  const first=input.sample(),second=input.sample();
  assert.ok(Math.abs(Math.hypot(first.x,first.z)-1)<1e-12);
  assert.deepEqual([first.nudge,second.nudge],[0,1]);
  assert.ok(first.press.has('jump'));
  assert.ok(!second.press.has('jump'));
  key('up','KeyW');key('up','ArrowRight');
  assert.equal(input.sample().x,0);
});

test('战斗 J、通用 K、画布和触屏普攻在松开时结算，页面失焦不补发',t=>{
  const {input,key,pointer,win,canvas,attack}=setup(t);
  input.fighting=()=>true;
  function swings(down:(at:number)=>void,up:(at:number)=>void){
    for(const [duration,action] of [[120,'attack'],[460,'charged']] as const){
      down(100);
      const step=input.sample();
      assert.ok(step.held?.has('attack'));
      assert.equal(step.press.size,0);
      up(100+duration);
      const released=input.sample();
      assert.deepEqual([...released.press],[action]);
      assert.equal(released.held,undefined);
      assert.equal(input.sample().press.size,0);
    }
  }
  swings(at=>key('down','KeyJ',at),at=>key('up','KeyJ',at));
  input.fighting=()=>false;
  swings(at=>key('down','KeyK',at),at=>key('up','KeyK',at));
  swings(at=>pointer(canvas,'down',{timeStamp:at}),at=>pointer(canvas,'up',{timeStamp:at}));
  swings(at=>pointer(attack,'down',{pointerType:'touch',timeStamp:at}),
    at=>pointer(attack,'up',{pointerType:'touch',timeStamp:at}));
  key('down','KeyK',800);key('down','KeyW',850);
  pointer(canvas,'down',{pointerId:3,timeStamp:900});
  win.dispatchEvent(new Event('blur'));
  key('up','KeyK',1500);pointer(canvas,'up',{pointerId:3,timeStamp:1500});
  const empty=input.sample();
  assert.equal(empty.held,undefined);
  assert.equal(empty.press.size,0);
  assert.equal(empty.z,0);
  assert.ok(!canvas.captures.has(3));
});

test('闲逛 J 打开行记，松开 J 不会结束正在蓄力的 K',t=>{
  const {input,key}=setup(t);
  const menus:string[]=[];
  input.menu=page=>menus.push(page);
  key('down','KeyK',100);
  key('down','KeyJ',170);
  key('down','KeyJ',310,{repeat:true});
  key('up','KeyJ',320);
  const held=input.sample();
  assert.deepEqual(menus,['journal']);
  assert.ok(held.held?.has('attack'));
  assert.equal(held.press.size,0);
  key('up','KeyK',540);
  assert.deepEqual([...input.sample().press],['charged']);
  assert.equal(input.sample().held,undefined);
});

test('战斗中同时按 J 和 K，各按键按自己的持续时间结算',t=>{
  const {input,key}=setup(t);
  input.fighting=()=>true;
  for(const [long,short] of [['KeyJ','KeyK'],['KeyK','KeyJ']]){
    key('down',long,100);
    key('down',short,480);
    key('up',short,510);
    const held=input.sample();
    assert.deepEqual([...held.press],['attack']);
    assert.ok(held.held?.has('attack'));
    key('up',long,550);
    assert.deepEqual([...input.sample().press],['charged']);
    assert.equal(input.sample().held,undefined);
  }
});

test('慢速拖动累计首段与抬起位移；中键、取消、触屏空地轻点不出招',t=>{
  const {input,pointer,canvas}=setup(t);
  const motion:number[][]=[];
  input.look=(x,y)=>motion.push([x,y]);
  pointer(canvas,'down');
  pointer(canvas,'move',{clientX:51});
  pointer(canvas,'move',{clientX:52});
  pointer(canvas,'up',{clientX:55,clientY:51});
  assert.deepEqual(motion,[[5,1]]);
  assert.equal(input.sample().press.size,0);
  pointer(canvas,'down',{button:1});
  pointer(canvas,'up',{button:1});
  pointer(canvas,'down',{pointerType:'touch'});
  pointer(canvas,'up',{pointerType:'touch',clientY:53});
  pointer(canvas,'down',{button:2,buttons:2});
  pointer(canvas,'cancel');
  pointer(canvas,'up',{button:2});
  assert.equal(input.sample().press.size,0);
  assert.deepEqual(motion,[[5,1]]);
  pointer(canvas,'down',{button:2,buttons:2});
  pointer(canvas,'up',{button:2});
  assert.deepEqual([...input.sample().press],['dodge']);
});

test('摇杆死区、满幅和释放有效，攻击滑出后取消且不会打断摇杆',t=>{
  const {input,pointer,pad,attack}=setup(t);
  pointer(pad,'down',{pointerType:'touch',clientX:52});
  assert.deepEqual([input.sample().x,input.sample().z],[0,0]);
  pointer(pad,'move',{pointerType:'touch',clientX:50,clientY:8});
  assert.equal(input.sample().z,1);
  pointer(attack,'down',{pointerType:'touch',pointerId:2,timeStamp:100});
  pointer(attack,'move',{pointerType:'touch',pointerId:2,clientX:115,timeStamp:300});
  pointer(attack,'up',{pointerType:'touch',pointerId:2,timeStamp:550});
  assert.equal(input.sample().held,undefined);
  assert.equal(input.sample().press.size,0);
  assert.equal(input.sample().z,1);
  pointer(pad,'cancel',{pointerType:'touch'});
  assert.equal(input.sample().z,0);
  assert.equal(pad.firstElementChild!.style.transform,'');
});

test('辅助技术或键盘仍可激活按钮，原生指针合成点击不重复施放',t=>{
  const {input,key,pointer,wave}=setup(t);
  wave.keyboardFocus=true;
  assert.ok(!key('down','Space',0,{target:wave}).defaultPrevented);
  const click=(options:{detail:number;pointerType?:string})=>(wave as unknown as {onclick:(e:unknown)=>void}).onclick(options);
  click({detail:0});
  assert.deepEqual([...input.sample().press],['wave']);
  pointer(wave,'down',{pointerType:'touch'});
  click({detail:1,pointerType:'touch'});
  assert.deepEqual([...input.sample().press],['wave']);
  assert.equal(input.sample().press.size,0);
});

test('滚轮与触控板照位移连续缩放，保留浏览器组合键缩放',t=>{
  const {input,canvas}=setup(t);
  const values:number[]=[];
  input.zoom=value=>values.push(value);
  const scroll=(deltaMode:number,deltaY:number,ctrlKey=false)=>{
    const e=Object.assign(new Event('wheel',{cancelable:true}),{deltaMode,deltaY,ctrlKey});
    canvas.dispatchEvent(e);
    return e.defaultPrevented;
  };
  assert.equal(scroll(0,1),true);
  scroll(0,100);scroll(1,-3);scroll(2,1);
  assert.equal(scroll(0,100,true),false);
  assert.deepEqual(values,[.0065,.65,-.624,2.6]);
});

test('合奏和炉火在按下时采样，松开 J 不追加攻击或蓄力',t=>{
  const {input,key}=setup(t);
  input.immediateAttack=()=>true;
  for(const delay of [100,250,460]){
    key('down','KeyJ',0);
    assert.ok(input.sample().press.has('attack'));
    assert.ok(input.sample().held?.has('attack'));
    input.immediateAttack=()=>false;
    key('up','KeyJ',delay);
    assert.equal(input.sample().press.size,0);
    assert.equal(input.sample().held,undefined);
    input.immediateAttack=()=>true;
  }
});

test('摇杆与普攻同时按住，后续手指仍可换人和开关疾跑，主指 click 不重复执行',t=>{
  const {input,pointer,pad,attack,sprint,win}=setup(t);
  const button=new ElementStub(),slots:number[]=[];
  input.choose=slot=>slots.push(slot);
  input.bindTap(button as unknown as HTMLButtonElement,()=>input.choose(2));
  function tap(b:ElementStub,detail:number,pointerType=''){
    (b as unknown as {onclick:(init:object)=>void}).onclick({detail,pointerType});
  }
  pointer(pad,'down',{pointerId:10,pointerType:'touch',clientY:50});
  pointer(pad,'move',{pointerId:10,pointerType:'touch',clientY:9});
  pointer(attack,'down',{pointerId:12,pointerType:'touch',isPrimary:false});
  for(const b of [button,sprint]){
    pointer(b,'down',{pointerId:13,isPrimary:false,pointerType:'touch'});
    pointer(b,'up',{pointerId:13,isPrimary:false,pointerType:'touch'});
    tap(b,1,'touch');
  }
  const step=input.sample();
  assert.ok(step.z>.85&&step.sprint&&step.held?.has('attack'));
  assert.deepEqual(slots,[2]);assert.ok(pad.hasPointerCapture(10)&&attack.hasPointerCapture(12));
  tap(button,0);assert.deepEqual(slots,[2,2]);
  tap(sprint,0);assert.equal(input.sample().sprint,false);
  pointer(button,'down',{button:2});
  input.paused=true;tap(button,0);
  input.paused=false;button.disabled=true;pointer(button,'down',{pointerType:'touch'});
  assert.deepEqual(slots,[2,2]);
  win.dispatchEvent(new Event('blur'));const empty=input.sample();
  assert.ok(!empty.z&&!empty.sprint&&!empty.held);
});

test('右手捏合调整视距，先松任一手指都可沿另一指接着转向，左摇杆与切人手势独立',t=>{
  const {input,canvas,pad,pointer}=setup(t);
  const angles:number[][]=[],zooms:number[]=[];
  input.look=(x,y)=>angles.push([x,y]);input.zoom=n=>zooms.push(n);
  const touch=(id:number,x:number,y=50)=>({pointerId:id,pointerType:'touch',clientX:x,clientY:y});
  pointer(pad,'down',touch(10,50,8));
  pointer(canvas,'down',touch(11,170));pointer(canvas,'down',touch(12,270));
  pointer(canvas,'move',touch(12,300));pointer(canvas,'move',touch(11,140));
  assert.ok(zooms.length===2&&zooms.every(n=>n<0));assert.equal(angles.length,0);
  assert.ok(input.sample().z>.95);
  pointer(canvas,'up',touch(11,140));
  assert.deepEqual([...canvas.captures],[12]);
  input.turnSpeed=1.4;pointer(canvas,'move',touch(12,320,60));assert.deepEqual(angles,[[28,14]]);
  pointer(canvas,'down',touch(13,420,60));pointer(canvas,'move',touch(13,390,60));
  pointer(canvas,'cancel',touch(13,390,60));pointer(canvas,'move',touch(12,330,60));
  assert.ok(zooms.at(-1)!>0);assert.deepEqual(angles.at(-1),[14,0]);
  pointer(canvas,'up',touch(12,330,60));
  assert.equal(canvas.captures.size,0);assert.ok(input.sample().z>.95);assert.equal(input.sample().press.size,0);
  input.reset();assert.equal(input.sample().z,0);
});
test('打开菜单会释放捏合的两指，单指点按不会触发普攻',t=>{
  const {input,canvas,pointer}=setup(t);let delta=0;input.zoom=n=>delta+=n;
  pointer(canvas,'down',{pointerId:7,pointerType:'touch',clientX:111});
  pointer(canvas,'down',{pointerId:8,pointerType:'touch',clientX:221});
  assert.equal(canvas.captures.size,2);input.reset();
  assert.equal(canvas.captures.size,0);
  pointer(canvas,'move',{pointerId:8,pointerType:'touch',clientX:311});
  pointer(canvas,'up',{pointerId:7,pointerType:'touch',clientX:111});
  assert.equal(delta,0);
  pointer(canvas,'down',{pointerType:'touch'});pointer(canvas,'up',{pointerType:'touch'});
  assert.equal(input.sample().press.size,0);
});
