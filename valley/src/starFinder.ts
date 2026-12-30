import {characters,lanternOrder,type CharacterId} from './characters.ts';
import {chapters} from './lantern.ts';
import {Vector2} from '@babylonjs/core/Maths/math.vector.js';
import {goodnight,milkDrop,plotStars,starTilt} from './constellation.ts';
import type {SkyLook} from './starClock.ts';
import type {ValleyView} from './render.ts';
import type {FrameBox} from './albumCards.ts';

// Observatory above the current location. Keep the unlocked map in the sky
// shader, and place a transparent button over each projected star. Controls
// and personal notes are outside the canvas copied by the shutter.
export class StarFinder{
  active=false;
  private previous:SkyLook='journey';
  private selected=-1;
  get selectedStar(){return lanternOrder[this.selected];}
  private scale=1;
  private layout='';
  private fov=.59;
  private pins:HTMLButtonElement[];
  private panel:HTMLElement;
  private view:ValleyView;
  constructor(panel:HTMLElement,view:ValleyView){
    this.panel=panel;this.view=view;
    this.pins=lanternOrder.map((id,i)=>{
      const pin=document.createElement('button');
      pin.type='button';pin.dataset.photo='star';pin.dataset.item=String(i);
      pin.setAttribute('aria-label',characters[id].name+'的星星');
      pin.title=characters[id].name;pin.hidden=true;
      panel.append(pin);return pin;
    });
  }
  toggle(on:boolean){
    if(on===this.active)return;
    const clock=this.view.skyClock;
    if(on){
      this.previous=clock.preview;
      clock.preview='stars';this.selected=-1;this.scale=1;this.layout='';
    }else clock.preview=this.previous;
    this.view.sky.setFloat('starGuide',on?1:0).setVector2('pickedStar',new Vector2(1,1));
    this.active=on;this.panel.classList.toggle('stargazing',on);
    for(const pin of this.pins){pin.hidden=!on;pin.setAttribute('aria-pressed','false');}
  }
  choose(i:number){
    if(!this.active||!Number.isInteger(i)||i<0||i>=this.pins.length)return;
    this.selected=i;
    this.view.sky.setVector2('pickedStar',new Vector2(milkDrop[i][0],milkDrop[i][1]));
    this.pins.forEach((pin,index)=>pin.setAttribute('aria-pressed',String(index===i)));
  }
  cycle(direction:number){
    this.choose(this.selected<0?(direction===1?0:7):(this.selected+direction+8)%8);
  }
  zoom(step:number){
    this.scale=Math.max(.81,Math.min(1.16,this.scale-step*.08));
  }
  heading(ids:readonly CharacterId[]){
    const count=lanternOrder.filter(id=>ids.includes(id)).length;
    return '奶滴座 · '+count+'/8';
  }
  caption(ids:readonly CharacterId[]){
    const id=lanternOrder[this.selected];
    if(!id)return '点一颗星，看看谁还在路上。';
    const chapter=chapters.find(c=>c.id===id);
    return characters[id].name+'　'+(ids.includes(id)?goodnight[id]:
      chapter?'星灯会「'+chapter.title+'」 · '+chapter.goal:'攒满三枚奶花灯签，去「星灯邀约」点灯。');
  }
  reading(ids:readonly CharacterId[],visible:string){
    const id=this.selectedStar;
    if(!this.active||!id||!ids.includes(id)||this.caption(ids)!==visible)return '';
    return characters[id].name+'｜'+goodnight[id];
  }
  aim(box:FrameBox|undefined){
    if(!box)return;
    const key=[box.canvasWidth,box.canvasHeight,box.width,box.height,this.scale].join('/');
    if(this.layout!==key){
      const {points,fov}=plotStars(box.canvasWidth,box.canvasHeight,box.width,box.height,this.scale);
      this.layout=key;this.fov=fov;
      points.forEach(([x,y],i)=>{
        const css=this.pins[i].style;
        css.left=x+'px';css.top=y+'px';
      });
    }
    const {camera,hero,heroShadow,wing}=this.view;
    const anchor=hero.position;
    camera.position.set(anchor.x,Math.max(62,anchor.y+38),anchor.z);
    camera.fov=this.fov;
    camera.setTarget(camera.position.clone().addInPlaceFromFloats(0,Math.sin(starTilt),-Math.cos(starTilt)));
    hero.setEnabled(false);heroShadow.setEnabled(false);wing.setEnabled(false);
  }
}
