import type {Interface} from './ui.ts';
import {by} from './input.ts';

// The two ticket desks and the night route have their own renderers. Keep
// the valley simulation stopped until a player actually enters its scene.
// "Two sets of footprints" borrows the real terrain without closing a desk.
export class Departure{
  private enter!:()=>void;
  readonly requested=new Promise<void>(resolve=>{this.enter=resolve;});
  private settle!:(entered:boolean)=>void;
  private terrain=new Promise<boolean>(resolve=>{this.settle=resolve;});
  private probe=0;
  private ui:Interface;
  private blocked=false;
  constructor(ui:Interface,event:string,status?:HTMLElement,auto=false){
    this.ui=ui;
    ui.prepareField=()=>{
      this.enter();
      return this.terrain;
    };
    ui.panelChanged=panel=>{
      if(panel==='voyage'||panel==='star'||panel==='lantern'||panel==='breeze')return;
      this.cover();
      this.enter();
    };
    if(event==='voyage'||event==='breeze')ui.panel(event);else ui.openStar();
    if(!ui.openPanel){this.cover();this.enter();return;}
    by('loading').hidden=true;
    if(status){
      const {sim,view}=ui;
      const report=()=>{
        if(document.hidden||this.blocked)return;
        status.textContent=JSON.stringify({worldReady:false,frameAt:performance.now(),
          graphics:{mode:auto?'auto':'fixed',quality:view.quality,pixels:[view.engine.getRenderWidth(),view.engine.getRenderHeight()]},
          walkingPair:view.walk.state,starBook:sim.save.stars,starUI:ui.stars.status,voyage:ui.voyage.status,breeze:ui.breeze.status,
          rain:{active:sim.rainStage.active,pair:sim.stars.pair},revision:sim.save.revision,
          character:sim.character,party:sim.party.state,x:sim.hero.x,y:sim.hero.y,z:sim.hero.z,
          yaw:sim.hero.yaw,time:sim.now,area:sim.area,battle:sim.inBattle,mode:sim.hero.mode,
          visibleActors:[],model:null,hp:sim.hero.hp,fruit:sim.save.fruit,opened:sim.save.opened,fallen:sim.save.fallen,
          stones:sim.save.stones,supper:sim.save.supper,won:sim.save.won,lantern:sim.save.lantern});
      };
      report();
      this.probe=window.setInterval(report,80);
    }
  }
  private cover(){
    if(this.blocked)return;
    this.blocked=true;
    by('loading').hidden=false;
    by('panel').inert=true;
    this.ui.input.paused=true;
    this.ui.input.reset();
  }
  finish(ok:boolean){
    clearInterval(this.probe);
    this.settle(ok);
    const ui=this.ui;
    ui.panelChanged=()=>{};
    ui.prepareField=async()=>ok;
    if(!ok)return;
    by('panel').inert=false;
    ui.input.reset();
    ui.input.paused=!!ui.openPanel;
  }
}
