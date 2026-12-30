import {characters,isCharacter,isStar,type CharacterId,type StarId} from './characters.ts';
import {lessonCard,type StartBeat} from './catchLesson.ts';
import {normalizeParty,type PartyState} from './party.ts';
import {applyChange,type Outcome} from './save.ts';
import type {Adventure} from './simulation.ts';
import type {RainResult} from './rainStage.ts';
import {threadBalance,type FinishTrial,type StarEvent,type StarRequest} from './starBook.ts';

export type RainReceipt=RainResult&{
  status:'saving'|'saved'|'missed'|'failed';
  passes:number;threads:number;record:boolean;
};
interface Loan {guest?:CharacterId;lesson?:boolean;party:PartyState;switchCd:number;cooldown:number;token:string}

export class StarJourney{
  private g:Adventure;
  private loan?:Loan;
  private unclaimed?:FinishTrial;
  private deposited?:Outcome;
  receipt?:RainReceipt;
  pair?:{id:StarId;cancelled:boolean;status:'saving'|'saved'|'failed';breaks:number};
  onLine:(who:string,text:string)=>void=()=>{};
  onReturn:()=>void=()=>{};
  onSleeves:(id:CharacterId,done:boolean)=>void=()=>{};
  onChange:()=>void=()=>{};
  error='';
  constructor(g:Adventure){this.g=g;}
  private fail(why:string){this.error=why;return null;}
  async request(request:StarRequest):Promise<Outcome|null>{
    const g=this.g;
    if(g.deskBusy||g.inBattle||g.activity||g.busy||g.cart.active||g.rainStage.active||this.unclaimed)
      return this.fail('请先结束手边的事');
    g.deskBusy=true;this.error='';
    const expected=g.save.stars.revision;
    try{
      await g.settle();
      const {revision:partyRevision,members}=g.party.state;
      const event:StarEvent={...request,expected,partyRevision,members};
      const preview=applyChange(g.save,event);
      if(!preview.ok)return this.fail(preview.note);
      // Use the same random values both times. All new models must be
      // usable before the one transaction that spends tickets and recruits.
      const joining=preview.state.party.unlocked.filter(id=>!g.party.state.unlocked.includes(id));
      if(joining.length)await g.ensureActors(joining);
      const result=await g.journal.change(event);
      if(!result.ok)await g.ensureActors(result.state.party.unlocked);
      g.accept(result.state,true);
      if(!result.ok)return this.fail(result.note);
      return result;
    }catch{
      return this.fail('没能收好这封信，请检查本地资源和存档，再试一次。');
    }finally{g.deskBusy=false;}
  }
  get reason(){
    const g=this.g;
    if(this.unclaimed)return '请先收下上次的追雨奖励';
    if(g.night.active||g.inBattle||g.drum.encore)return '先脱离战斗，再去追雨';
    if(g.cart.active)return '下车后再去追雨';
    if(g.activity||g.festival.race||g.wildlife.guiding>=0||g.save.supper.parcel==='carrying')return '先办完手上的事，再去追雨';
    if(g.busy||g.hero.mode!=='ground'||g.world.deep(g.hero.x,g.hero.z))return '在岸上站稳后再出发';
    return '';
  }
  begin(id:StarId,mode?:StartBeat){return this.borrow(id,mode);}
  practiseWith(partner:CharacterId){
    if(!isCharacter(partner))return Promise.resolve(false);
    return this.borrow(isStar(partner)?partner:'sunny',undefined,partner);
  }
  private async borrow(id:StarId,mode?:StartBeat,guest?:CharacterId){
    const g=this.g;
    if(g.deskBusy||!isStar(id)||this.loan||this.reason){this.error=this.reason||'稍等一下';return false;}
    g.deskBusy=true;this.error='';
    try{
      await g.settle();
      const partner=lessonCard(id).partner;
      const lead=guest===g.character?(guest==='frog'?'mouse':'frog'):g.character;
      await g.ensureActors(guest?[lead,guest]:mode?[id,partner]:[id]);
      // A visibility change may have started another checkpoint mid-load.
      await g.settle();
      if(this.reason){this.error=this.reason;return false;}
      const loan:Loan={guest,lesson:!!mode,party:g.party.state,switchCd:g.party.switchCd,cooldown:g.echoCooldown,
        token:Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,12)};
      const trial=normalizeParty(guest?{unlocked:['frog',lead,guest],order:[lead],active:lead}:mode?{unlocked:['frog',id,partner],order:[partner,id],active:partner}:
        {unlocked:['frog',id],order:[id],active:id});
      if(!g.rainStage.start(id,!!guest)){this.error='先回到安全的地面';return false;}
      this.loan=loan;this.receipt=this.pair=undefined;
      g.party.state=trial;g.party.switchCd=0;
      for(const member of trial.order)trial.members[member].energy=characters[member].cost;
      if(guest)g.rainStage.practiseWith(guest);
      else if(mode)g.rainStage.practice(mode);
      g.rainStage.onFinish=result=>this.finish(result);
      return true;
    }catch{
      this.error='还没能接到这位伙伴，请检查本地资源';
      return false;
    }finally{g.deskBusy=false;}
  }
  private finish(result:RainResult){
    const g=this.g,back=this.loan;
    if(!back)return;
    this.loan=undefined;
    g.rainStage.onFinish=()=>{};
    g.party.state=back.party;g.party.switchCd=back.switchCd;g.echoCooldown=back.cooldown;
    if(g.save.party.revision>back.party.revision)g.accept(g.save,true);
    if(back.guest){this.onSleeves(back.guest,!result.cancelled);return;}
    const book=g.save.stars;
    if(back.lesson){
      const known=!!book.together?.includes(result.id);
      this.pair={id:result.id,cancelled:result.cancelled,status:'saved',breaks:result.score};
      if(!result.cancelled&&!known)this.rememberPair();
      this.onReturn();
      return;
    }
    this.receipt={...result,status:result.stars?'saving':'missed',passes:0,threads:0,
      record:!!result.stars&&result.score>book.best[result.id]};
    if(result.stars){
      this.unclaimed={type:'rainClear',id:result.id,score:result.score,token:back.token};
      this.claim();
    }
    this.onReturn();
  }
  rememberPair(){
    const g=this.g,p=this.pair;
    if(!p||p.cancelled||g.pending.has('catchClear'))return;
    p.status='saving';
    const write=g.journal.change({type:'catchClear',id:p.id}).then(out=>{
      g.accept(out.state,true);
      p.status=out.state.stars.together?.includes(p.id)?'saved':'failed';
      return out;
    }).catch(()=>{p.status='failed';return undefined;}).finally(()=>{
      g.pending.delete('catchClear');if(p===this.pair)this.onChange();
    });
    g.pending.set('catchClear',write);
  }
  claim(){
    const g=this.g,event=this.unclaimed,r=this.receipt;
    if(!event||!r||g.pending.has('rainClear'))return;
    r.status='saving';
    const before=g.save.stars;
    const deposited=this.deposited;
    const saving=(deposited?Promise.resolve(deposited):g.journal.change(event)).then(async result=>{
      const next=result.state.stars;
      if(!result.ok&&!next.recent.includes(event.token))throw Error('追雨场次已变更');
      // A second window may have invited someone during a run. Load their
      // model before accepting that party. An interrupted load can be retried
      // with the same receipt without paying out a second reward.
      this.deposited=result;
      const latest=deposited?await g.journal.read():result.state;
      const extra=latest.party.unlocked.filter(id=>!g.party.state.unlocked.includes(id));
      const done=()=>{
        g.accept(latest,true);
        this.unclaimed=undefined;this.deposited=undefined;r.status='saved';
        r.record=r.record&&r.score===latest.stars.best[r.id];
        r.passes=next.clears[r.id]===1?5:r.stars;
        r.threads=2;
        if(next.clears[r.id]===before.clears[r.id]+1&&before.revision===next.revision-1){
          r.passes=next.prizes-before.prizes;r.threads=threadBalance(next)-threadBalance(before);
        }
        return result;
      };
      return extra.length?g.ensureActors(extra).then(done):done();
    }).catch(()=>{r.status='failed';return undefined;}).finally(()=>{
      g.pending.delete('rainClear');this.onChange();
    });
    g.pending.set('rainClear',saving);
  }
}
