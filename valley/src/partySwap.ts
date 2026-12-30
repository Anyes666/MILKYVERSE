import type {Adventure} from './simulation.ts';
import type {CharacterId} from './characters.ts';

const windowSeconds=.2;
type Pending={from:CharacterId;to:CharacterId;order:string;night:boolean;until:number;deadline:number};

// A short input buffer, never a second cooldown or an override of PartyManager.
// Preserve the movement stick and attack ownership when the leader changes.
export class PartySwap {
  private intent?:Pending;
  get next(){return this.intent?.to;}
  clear(){this.intent=undefined;}
  private canTarget(s:Adventure,to:CharacterId){
    const p=s.party.state;
    return !s.activity&&!s.deskBusy&&!s.cart.active&&p.active!==to&&p.members[p.active].hp>0&&
      p.order.includes(to)&&p.unlocked.includes(to)&&p.members[to].hp>0;
  }
  private nearImpact(s:Adventure){
    if(s.busy!=='Slam'&&s.busy!=='Burst')return false;
    const wait=s.timing(s.busy)[1]-s.actionAge;
    return wait>1e-6&&wait<=windowSeconds+1e-6;
  }
  request(s:Adventure,to:CharacterId,castBeforeTap:boolean,ms:number){
    this.clear();
    if(!this.canTarget(s,to)||s.party.switchCd>windowSeconds+1e-6)return false;
    if(!castBeforeTap&&!this.nearImpact(s)&&s.party.switchCd<=1e-6)return s.switchCharacter(to);
    this.intent={from:s.character,to,order:s.party.state.order.join('/'),night:s.night.active,
      until:s.now+windowSeconds+1/60,deadline:ms+300};
    return false;
  }
  // Called after each fixed step. A skill pressed just before a swap in
  // the same frame belongs to the original leader, even at 30 fps.
  finishStep(s:Adventure,ms:number){
    const p=this.intent;
    if(!p)return false;
    if(ms>p.deadline||s.now>p.until+1e-6||p.night!==s.night.active||s.character!==p.from||
       !this.canTarget(s,p.to)||p.order!==s.party.state.order.join('/')){
      this.clear();return false;
    }
    if(s.party.switchCd>1e-6||(this.nearImpact(s)&&s.now<p.until-1/60-1e-6))return false;
    this.clear();
    return s.switchCharacter(p.to);
  }
}
