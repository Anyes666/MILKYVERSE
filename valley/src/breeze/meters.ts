import type {WindGame} from './game.ts';
import {story,windowX,tips,type Choice} from './route.ts';
import type {Lens} from './stage.ts';
import type {Windows} from './windows.ts';

function write(view:Element,text:string){if(view.textContent!==text)view.textContent=text;}
function locate(b:HTMLElement,x:number,y:number,d:number){
  b.style.left=x.toFixed(2)+'px';b.style.top=y.toFixed(2)+'px';b.style.width=d.toFixed(2)+'px';b.style.height=d.toFixed(2)+'px';
}

export class Meters{
  private post:HTMLElement;
  private bar:HTMLElement;
  private count:HTMLElement;
  private value:HTMLElement;
  private title:HTMLElement;
  private desc:HTMLElement;
  private force:HTMLElement;
  private power:HTMLElement;
  private targets:HTMLButtonElement[];
  private shoot:HTMLButtonElement;
  private touch:boolean;
  constructor(root:HTMLElement,touch:boolean){
    this.touch=touch;
    const find=(s:string)=>root.querySelector<HTMLElement>(s)!;
    this.targets=Array.from(root.querySelectorAll<HTMLButtonElement>('.bz-aperture'));
    this.bar=find('.bz-go i');this.count=find('.bz-go span');this.value=find('.bz-points b');this.post=find('.bz-wind');
    this.shoot=root.querySelector<HTMLButtonElement>('[data-bz="throw"]')!;
    this.title=find('.bz-aim b');this.desc=find('.bz-aim span');
    this.force=find('.bz-aim i');this.power=find('.bz-aim em');
  }
  draw(g:WindGame,l:Lens,state:ReturnType<Windows['draw']>){
    const r=g.round,n=g.n,pred=state?.prediction,s=story(n),q=Math.min(g.list.length,g.at+Number(g.phase==='away'||g.phase==='done'));
    write(this.count,(g.at+1)+' / '+g.list.length);
    this.bar.style.setProperty('--share',Math.max(.025,q/g.list.length)*100+'%');
    write(this.value,String(g.score));
    const wind=r.wind,dx=wind>0?'→':'←';
    this.post.hidden=!wind;
    if(wind)write(this.post,'风 '+dx.repeat(Math.ceil(Math.abs(wind)/1.27)));
    for(let i=0;i<2;i++){
      const b=this.targets[i],choice=(i+1) as Choice;
      b.hidden=i===1&&!g.last;
      if(b.hidden)continue;
      const here=l.point(windowX(r,choice,g.time),r.y),size=g.radius*l.unit(r.y)*2.18;
      locate(b,here.x,here.y,Math.max(40,size));
      b.disabled=!g.loaded;
      b.dataset.fork=String(g.last);b.dataset.lit=String(pred?.pick===choice);
      b.setAttribute('aria-label',g.last?'借准 · '+s.ends[i].goal:'借准亮窗');
    }
    const has=g.loaded;
    this.shoot.disabled=!has&&!g.falling;
    write(this.shoot.querySelector('span')!,g.queued?'撤回':g.falling?'预抛':'抛出');
    this.shoot.dataset.hit=String(!!pred?.pick);
    this.force.hidden=!has&&!g.queued&&!g.pulling;
    if(!this.force.hidden)this.power.style.width=(g.aim.pull*100).toFixed(1)+'%';
    let title='',desc='';
    if(g.phase==='done'){title='送到了';desc=s.ends[g.choice!-1].goal;}
    else if(g.phase==='away'){title='好球，送到了！';desc='再来一趟';}
    else if(g.queued){title='接住就抛';desc=pred?'再按一次可撤回':'跑到落影旁边';}
    else if(g.falling&&g.pulling){title='预拉中';desc=pred?'松手，接住就抛':'先跑到落影旁边';}
    else if(has){
      const towards=pred?.pick;
      const ready=g.last&&towards?s.ends[towards-1].goal:towards?'对准了':'接住了';
      title=g.heldAim&&!towards?'风窗移开了':ready;
      if(g.pulling)desc=towards?'松手，送出去':'往斜下方再拉一点';
      else if(g.heldAim)desc=(towards?'按抛出':'再点窗调整')+'　·　已借准，最高两星';
      else if(towards)desc=(this.touch?'按抛出':'按 J 抛出')+'　·　也可以下拉再松手';
      else if(pred?.brush)desc='花枝挡住了，换个位置再拉';
      else if(g.last)desc='向左下拉，送去右边。反过来也行。';
      else if(g.missesHere||g.attempts>=1)desc='点亮窗借准，再抛出。最高两星。';
      else desc=this.touch?'往下拖，朝反方向抛':'斜向下拖，或按方向键瞄准';
    }else if(g.phase==='soar'){
      title=state?.landing===undefined?'飞过去了':'接住回来的小物';
      desc=state?.landing===undefined?'':'去落影那里';
    }else if(g.phase==='return'||g.phase==='dropped'){title='还有机会';desc='接住落影，绸带会宽一点';}
    else{
      title=g.last?'最后一抛，送去哪儿？':this.touch?'点落影跑过去':'A / D 跑动，或点落影';
      desc=g.last?s.ends[0].goal+'　或　'+s.ends[1].goal:tips[n-1];
    }
    write(this.title,title);write(this.desc,desc);
  }
}
