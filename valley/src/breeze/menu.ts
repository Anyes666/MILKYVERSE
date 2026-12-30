import type {Interface} from '../ui.ts';
import type {StarId} from '../characters.ts';
import type {FieldAction} from '../field/live.ts';
import {plays} from './route.ts';
import {BreezeBook} from './book.ts';

// Journey bookmark and collection live longer than a single visit to the pier.
export class Breeze{
  readonly book=new BreezeBook();
  private ui:Interface;
  private n=1;
  private active?:FieldAction;
  constructor(ui:Interface){this.ui=ui;}
  get preferred(){return this.n;}
  get status(){return this.active?.status;}
  returnTo(n:number){if(!this.active&&Number.isInteger(n)&&n>0&&n<=plays.length)this.n=n;}
  invite(id:StarId){
    const next=plays.findIndex((p,i)=>p.pair.includes(id)&&(!this.book.best(i+1,1)||!this.book.best(i+1,2)));
    this.returnTo(1+(next<0?plays.findIndex(p=>p.pair.includes(id)):next));
    this.open('');
  }
  open(_previous:string){
    if(this.active)return;
    if(this.ui.openPanel)this.ui.panel('');
    this.ui.field.track('breeze-'+this.n);
  }
  back(){this.active?.back();}
  hide(){this.active?.dispose();}
  attach(n:number,action:FieldAction){
    this.n=n;this.active=action;
    return ()=>{if(this.active===action)this.active=undefined;};
  }
}
