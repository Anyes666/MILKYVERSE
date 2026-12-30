import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {castFor} from '../voyage/dialogueCast.ts';
import {badges,button,name} from '../voyage/ink.ts';
import {meetingSites} from '../voyage/meetingSites.ts';
import {fieldPage,fieldPause} from '../voyage/meetingPages.ts';
import {MeetingStage} from '../voyage/meetingStage.ts';
import {rating,stepsIn,withinBeat,type MeetingGame} from '../voyage/meeting.ts';
import {FieldGuest} from './guest.ts';
import {invitation,pairRecord} from './friendsStory.ts';
import {caption,controls,friendHost,FriendVoice} from './friendsHud.ts';
import {writeStory} from './storyJournal.ts';
import type {FieldAction,FieldContext,FieldLens} from './live.ts';

type Phase='invite'|'meeting'|'pause'|'finish'|'receipt'|'error';
export function startPair(ctx:FieldContext,n:number):FieldAction{
  const root=friendHost(ctx),{ui}=ctx,book=()=>ui.sim.save.voyage;
  const offer=invitation(book(),n);
  if(!offer){
    const back=()=>ctx.leave();
    root.innerHTML=`<article class="friend-line"><header><b>两个人的脚印</b></header>
      <p>等第 ${n*4} 站的回信到了，就能一起来赴约。</p>
      <footer>${button('back','下次见','back')}${button('practice','追踪练习点','footsteps','vd-gold')}</footer></article>`;
    controls(ctx,root,key=>{if(key==='practice')ctx.track('meet-0');back();},()=>{},()=>undefined);
    return {status:{phase:'locked',chapter:n},frame:()=>undefined,back,dispose(){root.remove();}};
  }
  const {story,pick,lines,token}=offer,site=meetingSites[Math.max(0,n-1)];
  const actors=[new FieldGuest(ctx),new FieldGuest(ctx)],voice=new FriendVoice(ctx);
  const u=Math.sin(site.yaw),v=Math.cos(site.yaw);
  const title=story.title+' · '+site.name,duo=story.pair.map(name).join(' × ');
  let rev=offer.rev;
  let phase:Phase='invite',index=0,ready=false,auto=false,closed=false,busy=false;
  let echo:FieldGuest|undefined;
  let stage:MeetingStage|undefined,last:MeetingGame|undefined,issue=false;
  const alive=()=>!closed&&!ctx.signal.aborted;
  function clear(){
    stage?.dispose();stage=undefined;echo?.hide();voice.change();root.replaceChildren();
  }
  function speech(next:number,finish=false){
    phase=finish?'finish':'invite';index=next;
    const rows=finish?story.finish:lines,l=rows[index],end=index===rows.length-1;
    voice.change({...l,index,chapter:n||2,choosing:false});
    const extra=button('auto',auto?'暂停自动':'自动')+(!end?button('jump','略过'):'');
    const detail=finish?'归途 · '+duo:index===0?story.scene+(token?'　带上「'+token+'」':''):
      '先跑亮金色脚印，再换到青色一程，和刚才的自己合拍。'+(n?'':'练习不记成绩。');
    const alternate=!finish&&n<=1&&invitation(book(),1)?
      button('alternate',n?'先练习':'正式赴约','footsteps'):'';
    const previous=index?button('previous','上一句','back'):'';
    const action=end?finish?'看脚印':'一起出发':'下一句';
    root.innerHTML=caption(ctx,title,voice.line!,detail,
      alternate+previous+button(end&&!finish?'pair-begin':'advance',action,'next','vd-gold'),extra);
  }
  function dialogueFrame(dt:number):FieldLens{
    const end=phase==='finish'||phase==='receipt';
    const lead=end&&last?last.partner:{x:-1.09,z:0};
    const other=end&&last?last.feet:{x:1.09,z:0};
    const line=voice.line,cast=line&&castFor(line);
    let shown=true,totalY=0;
    for(const [i,p] of [lead,other].entries()){
      const id=story.pair[i],x=site.x+v*p.x+u*p.z,z=site.z+v*p.z-u*p.x;
      const y=ui.view.world.ground(x,z),facing=i?-1:1;
      totalY+=y;
      const speaking=cast?.speaker===id||cast?.partnerVoice===id;
      const seen=actors[i].pose(dt,id,{x,y,z,yaw:-site.yaw+facing*.14},line?undefined:'Idle',{speaking,line,facing});
      shown=seen&&shown;
    }
    const x=(lead.x+other.x)*.5,z=(lead.z+other.z)*.5;
    const answering=cast?.speaker==='echo';
    if(answering||phase==='receipt'&&echo){
      echo??=new FieldGuest(ctx);
      const dx=site.x+v*x+u*(z+1.25),dz=site.z+v*(z+1.25)-u*x;
      shown=echo.pose(dt,'echo',{x:dx,z:dz,y:ui.view.world.ground(dx,dz),yaw:-site.yaw},
        answering?undefined:'Idle',{speaking:answering,line,facing:0})&&shown;
    }else echo?.hide();
    ready=shown;
    const error=actors.some(a=>a.failed)||echo?.failed;
    const prev=root.querySelector('.friend-fault');
    if(error&&!prev)root.insertAdjacentHTML('beforeend','<div class="friend-fault">'+button('load','重新邀请旅伴','loop')+'</div>');
    else if(!error)prev?.remove();
    if(voice.tick(dt,shown)&&auto&&line&&index+1<(end?story.finish:lines).length)speech(index+1,end);
    const ratio=Math.max(.28,root.clientWidth/Math.max(1,root.clientHeight));
    const span=Math.max(3.1,(other.x-lead.x+2.6)/ratio);
    const dist=Math.min(10,span*1.24),fov=2*Math.atan(span/(2*dist));
    const target=new Vector3(site.x+v*x+u*z,totalY*.5+1.03-.112*span,-site.z-v*z+u*x);
    return {eye:target.add(new Vector3(-u*dist,.75+span*.084,v*dist)),target,fov,hideHero:true};
  }
  function showReceipt(){
    if(!last)return;
    phase='receipt';voice.change();
    const result=last.results.map((t,i)=>`<span class="${Math.abs(t)<=withinBeat(n)?'together':''}">${i+1}　${t===0?'同时':(t>0?'晚':'早')+(Math.abs(t)/60).toFixed(2)+' 秒'}</span>`).join('');
    const info=issue?'暂时没能保存。离开会保留原来的成绩。':n?
      '最好合拍 '+book().meetings?.[n]+' / '+last.count:'练习不记成绩。';
    root.innerHTML=`<article class="friend-line"><header><b>${story.title} · 合拍 ${last.earned} / ${last.count}</b>
      ${badges(rating(n,last.earned))}</header><div class="vd-pair-result">${result}</div>
      <p>${info}</p><footer>${button('pair-home','继续散步','back')}
      ${issue?button('pair-save','重试保存','loop','vd-gold'):button('pair-retry','再走一回','loop','vd-gold')}</footer></article>`;
  }
  async function save(game:MeetingGame,retry=false){
    if(!retry){clear();last=game;speech(0,true);}
    const request=pairRecord(book(),game);
    if(request){
      busy=true;root.setAttribute('aria-busy','true');
      const result=await writeStory(ctx,request,rev);
      busy=false;if(!alive())return;
      root.removeAttribute('aria-busy');
      if(result==='conflict'){ctx.leave('另一份记录已经生效，请按最新进度再来赴约。');return;}
      issue=result==='error';
      // A better replay in the same visit follows the just-committed book.
      // A failed write, by contrast, must retry against its original revision.
      if(!issue)rev=book().revision;
    }
    if(retry)showReceipt();
  }
  function begin(){
    clear();phase='meeting';last=undefined;issue=false;
    root.innerHTML=fieldPage(n,ui.input.touch);
    const field=root.querySelector<HTMLElement>('.vd-meeting-field')!;
    const run=stage=new MeetingStage(ui,field,n,pick);
    run.onPose=({slot,x,y,z,yaw,clip},dt)=>{
      actors[slot].pose(dt,story.pair[slot],{x,y,z,yaw:Math.PI-yaw},clip,{moving:clip==='Run',speaking:false,facing:0});
    };
    run.onPause=()=>{
      phase='pause';
      root.insertAdjacentHTML('beforeend','<article class="friend-line friend-pause">'+fieldPause(run.game,ui.input.touch)+'</article>');
    };
    run.onStop=error=>{
      if(!alive()||stage!==run)return;
      if(!error){void save(run.game);return;}
      console.warn('赴约',error);
      clear();phase='error';
      root.innerHTML='<article class="friend-line"><p>暂时没能铺好脚印，原先的回信还在。</p><footer>'+
        button('pair-home','离开','back')+button('pair-retry','重试','loop','vd-gold')+'</footer></article>';
    };
    void run.start();
  }
  function advance(){
    if(phase!=='invite'&&phase!=='finish')return;
    const finish=phase==='finish';
    if(index+1<(finish?story.finish:lines).length)speech(index+1,finish);
    else if(finish)showReceipt();
    else if(ready)begin();
  }
  function back(){
    if(busy)return;
    if(phase==='meeting')stage?.pause();
    else if(phase==='pause'){
      if(document.hidden)return;
      root.querySelector('.friend-pause')?.remove();phase='meeting';stage?.resume();
    }else if(phase==='finish')showReceipt();
    else ctx.leave();
  }
  controls(ctx,root,key=>{
    if(busy||!alive())return;
    switch(key){
      case 'back':case 'pair-pause':case 'pair-resume':back();break;
      case 'pair-home':ctx.leave();break;
      case 'alternate':
        ctx.track('meet-'+(n?0:1));
        ctx.leave((ui.input.touch?'轻点这里的提示':'在这里按 F')+(n?'，一起练习脚步。':'，和阿鼠一起赴约。'));
        break;
      case 'advance':case 'pair-begin':advance();break;
      case 'previous':if(index)speech(index-1,phase==='finish');break;
      case 'auto':{
        auto=!auto;
        const toggle=root.querySelector<HTMLButtonElement>('[data-vdo=auto]')!;
        toggle.querySelector('span')!.textContent=auto?'暂停自动':'自动';
        toggle.setAttribute('aria-pressed',String(auto));
        break;
      }
      case 'jump':speech((phase==='finish'?story.finish:lines).length-1,phase==='finish');break;
      case 'pair-retry':begin();break;
      case 'pair-save':if(last)void save(last,true);break;
      case 'load':for(const a of actors)a.retry();echo?.retry();break;
    }
  },()=>{voice.repeat();echo?.hide();for(const a of actors)a.hide();},code=>
    (phase==='invite'||phase==='finish')&&['KeyF','Space','Enter'].includes(code)?'advance':undefined);
  speech(0);
  return {
    get status(){return {chapter:n,phase,index,ready,pick,count:stepsIn(n),busy,issue,text:voice.line?.text,meeting:stage?.snapshot,results:last?.results};},
    frame(dt){
      if(stage)return stage.frame(dt);
      const view=dialogueFrame(dt);
      const button=root.querySelector<HTMLButtonElement>('[data-vdo=pair-begin]');
      if(button&&button.disabled===ready){button.disabled=!ready;button.title=ready?'一起出发':'正在等旅伴到来';}
      return view;
    },
    back,dispose(){closed=true;clear();echo?.dispose();for(const a of actors)a.dispose();root.remove();}
  };
}
