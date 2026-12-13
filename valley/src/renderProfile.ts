import {returnToGame} from './journeySlot.ts';
import {Color4} from '@babylonjs/core/Maths/math.color';
import type {AbstractMesh} from '@babylonjs/core/Meshes/abstractMesh';
import type {ValleyView} from './render.ts';
import {Adventure,neutral} from './simulation.ts';
import {by} from './input.ts';
import {displayRates} from './frameRate.ts';
import {X,Z} from './space.ts';
import type {Interface} from './ui.ts';

type Sample={name:string;fps:number;p95:number;cpu:number;gpu:number|null};
const percentile=(v:number[],q:number)=>v.slice().sort((a,b)=>a-b)[Math.min(v.length-1,Math.floor(v.length*q))];
const rounded=(x:number)=>Math.round(x*100)/100;
type EglPhase={target:number;interval:number;submitted:number;submitFps:number;uniquePresent:number;presentFps:number|null;presentP95Ms:number|null;swapMs:number;width:number;height:number;voteResult:number;intervalAccepted:boolean;swapErrors:number};
type EglReport={renderer?:string;phases?:EglPhase[];error?:string};
export async function eglProfile(rate:number){
 const bridge=window.EchoDisplay;
 by('loadmsg').textContent='正在测量安卓原生窗口，约 25 秒';
 const result=await new Promise<EglReport>(resolve=>{
   if(!bridge?.probeEgl){resolve({error:'此设备未提供原生显示测试'});return;}
   const finish=(ev?:Event)=>{
     clearTimeout(timeout);window.removeEventListener('echoEglResult',finish);bridge.stopProbe?.();
     resolve((ev as CustomEvent|undefined)?.detail??{error:'测量已中断'});
   };
   const timeout=window.setTimeout(finish,48000);
   window.addEventListener('echoEglResult',finish);bridge.setTarget(rate);bridge.probeEgl();
 });
 by('loading').hidden=true;by('panel').hidden=false;by('panelTitle').textContent='原生显示测试';
 const page=by('panelBody'),line=(s:string)=>{const p=document.createElement('p');p.textContent=s;page.append(p);};
 if(result.renderer)line('图形驱动 '+result.renderer);
 if(result.error)line(result.error);
 for(const p of result.phases??[]){
   const measured=p.presentFps==null?'驱动未提供屏显帧率':('屏显 '+p.presentFps+' 帧/秒 · '+p.uniquePresent+' 个独立时间戳');
   line(p.target+' Hz / 间隔 '+p.interval+' · 提交 '+p.submitFps+' 帧/秒 · '+measured);
 }
 const details=document.createElement('details'),title=document.createElement('summary'),data=document.createElement('p');
 title.textContent='测量数据';data.textContent=JSON.stringify(result);details.append(title,data);page.append(details);
 const leave=()=>location.replace(returnToGame(location.pathname,new URLSearchParams(location.search))),b=document.createElement('button');b.textContent='返回冒险';b.className='primary';b.onclick=leave;page.append(b);by('closePanel').onclick=leave;
}
async function nativeSurface():Promise<number|null>{
 const bridge=window.EchoDisplay;if(!bridge?.probeSurface)return null;
 return new Promise(resolve=>{
   const finish=(ev?:Event)=>{
     clearTimeout(timeout);window.removeEventListener('echoSurfaceResult',finish);bridge.stopProbe?.();
     const data=(ev as CustomEvent|undefined)?.detail;
     resolve(data?.ms>0?rounded(data.frames*1000/data.ms):null);
   };
   const timeout=setTimeout(finish,11000);window.addEventListener('echoSurfaceResult',finish);bridge.probeSurface!();
 });
}
export async function profile(view:ValleyView,sim:Adventure,ui:Interface){
 by('loading').hidden=true;by('hud').hidden=false;
 const badge=document.createElement('output');badge.style.cssText='position:absolute;left:50%;top:7%;transform:translateX(-50%);z-index:9;background:#24463e;color:white;padding:.4em 1em;border-radius:.4em;pointer-events:none';
 document.body.append(badge);badge.textContent='正在测量原生画面刷新';
 const native=await nativeSurface();
 const scene=view.scene,original=scene.getActiveMeshCandidates;
 const gl=by<HTMLCanvasElement>('world').getContext('webgl2');
 const timer=gl?.getExtension('EXT_disjoint_timer_query_webgl2');
 const dark=new Color4(.15,.25,.2,1),rows:Sample[]=[];
 const terrain=(m:AbstractMesh)=>m.material===view.ground.mat||m.material===view.ground.water||m.material===view.sky;
 const trees=(m:AbstractMesh)=>m.material===view.nature[1]||m.material===view.far;
 const onlyHero=(m:AbstractMesh)=>!!view.activeAsset?.meshes.includes(m);
 const filters:[string,((m:AbstractMesh)=>boolean)|null][]=[
   ['空场绘制',null],['地形溪流',terrain],['地形与植被',m=>terrain(m)||trees(m)||m.material===view.nature[2]],
   ['地形与角色',m=>terrain(m)||onlyHero(m)],['完整苔林战斗',()=>true]
 ];
 try{
   for(const [name,filter] of filters){
     badge.textContent='绘制诊断 · '+name;
     if(filter&&name!=='完整苔林战斗'){
       const data=scene.meshes.filter(filter);
       scene.getActiveMeshCandidates=()=>({data,length:data.length});
     }else scene.getActiveMeshCandidates=original;
     sim.teleport({x:X(-35),z:Z(22)});view.yaw=-.38;
     const intervals:number[]=[],cpu:number[]=[],gpu:number[]=[],queries:WebGLQuery[]=[];
     let first=0,last=0,draws=0,debt=0,target=0;
     await new Promise<void>(resolve=>{
       const frame=(stamp:number)=>{
         if(!first){first=last=stamp;}
         const elapsed=stamp-last;last=stamp;
         const active=stamp-first>=1800;
         if(active&&target&&elapsed>0)intervals.push(elapsed);
         if(active&&!target)target=stamp;
         if(target&&stamp-target>=4500){resolve();return;}
         const start=performance.now(),dt=Math.min(elapsed/1000,.15);
         while(gl&&timer&&queries.length&&gl.getQueryParameter(queries[0],gl.QUERY_RESULT_AVAILABLE)){
           const q=queries.shift()!;if(!gl.getParameter(timer.GPU_DISJOINT_EXT))gpu.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);gl.deleteQuery(q);
         }
         const query=gl&&timer&&active&&draws%9===0&&queries.length<3?gl.createQuery():null;
         if(query)gl!.beginQuery(timer.TIME_ELAPSED_EXT,query);
         view.engine.beginFrame();
         if(!filter){dark.r=.16+.02*Math.sin(stamp*.005);view.engine.clear(dark,true,true,true);}
         else{
           debt=Math.min(.2,debt+dt);
           while(debt>=1/60){const ctl=neutral();if(sim.ability<=0)ctl.press.add('wave');else if(draws%3===0)ctl.press.add('attack');sim.hero.hp=100;sim.step(1/60,ctl);debt-=1/60;}
           view.yaw=-.38+.18*Math.sin((stamp-first)*.0005);view.frame(sim,dt);ui.update(dt);
         }
         view.engine.endFrame();
         if(query){gl!.endQuery(timer.TIME_ELAPSED_EXT);queries.push(query);}
         if(active)cpu.push(performance.now()-start);
         draws++;requestAnimationFrame(frame);
       };
       requestAnimationFrame(frame);
     });
     for(const q of queries)gl?.deleteQuery(q);
     rows.push({name,fps:rounded(1000*intervals.length/intervals.reduce((a,b)=>a+b,0)),p95:rounded(percentile(intervals,.95)),cpu:rounded(percentile(cpu,.5)),gpu:gpu.length?rounded(percentile(gpu,.5)):null});
   }
 }finally{scene.getActiveMeshCandidates=original;badge.remove();}
 ui.panel('settings');by('panelTitle').textContent='绘制诊断';
 const body=by('panelBody');body.replaceChildren();
 const page=document.createElement('main');body.append(page);
 const line=(s:string)=>{const p=document.createElement('p');p.textContent=s;page.append(p);};
 line('原生表面 · '+(native===null?'当前环境未提供结果':native+' 帧/秒'));
 for(const r of rows)line(r.name+' · '+r.fps+' 帧/秒 · P95 '+r.p95+' ms · CPU '+r.cpu+' ms · GPU '+(r.gpu===null?'未提供':r.gpu+' ms'));
 const d=displayRates();line('显示模式 '+d.modes.join('/')+' Hz · 当前 '+(d.current??'未知')+' Hz');
 const leave=()=>location.replace(returnToGame(location.pathname,new URLSearchParams(location.search))),b=document.createElement('button');b.textContent='返回冒险';b.className='primary';b.onclick=leave;page.append(b);by('closePanel').onclick=leave;
}
