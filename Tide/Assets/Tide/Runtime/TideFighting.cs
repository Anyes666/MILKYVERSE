using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        readonly float[] hp=new float[25],power=new float[25],coolE=new float[25],coolQ=new float[25];
        int act=-1,queued=-1,turn,queuedSeat=-1;
        float age,markTime,actDuration,queueTimer,comboGap,swapWait,heldTime,slowHit;
        string actClip="";
        bool fired,heldAttack,charging;
        Foe focusFoe;
        float ward,wardTime;
        string wardId;
        float ActiveWard=>Max(ward,lamp.Contains(pos)?lampLife:0);
        bool SkillFollowup=>current==15&&threadStart.Live||current==24&&tetherActive;
        int contactsLanded;
        readonly TextPing[] pings=new TextPing[18];
        struct TextPing {public string value;public Vector3 place;public Color tint;public float left;public int kind; }
        int ping;
        void FloatText(string value,Vector3 p,Color color,int kind=0)
        {
            if(ping>=pings.Length)ping=0;
            float side=(ping%5-2)*.127f;
            pings[ping++]=new TextPing{value=value,place=p+cam.transform.right*side+Up*(.14f+Abs(side)),left=.87f,tint=color,kind=kind};
        }
        void FreshParty()
        {
            for(int i=0;i<25;i++){hp[i]=MaxLife(i);power[i]=40;coolE[i]=coolQ[i]=0;}
        }
        void Replenish(int who,float count)=>power[who]=Min(100,power[who]+count);
        int Weakest(){
            int candidate=current;
            foreach(int id in book.party)if(hp[id]/MaxLife(id)<hp[candidate]/MaxLife(candidate))candidate=id;
            return candidate;
        }
        void Heal(int who,float amount)
        {
            float gain=Min(MaxLife(who)-hp[who],amount);
            if(gain<=0||hp[who]<=0)return;
            hp[who]+=gain;
            if(gain>1){
                FloatText("+"+CeilToInt(gain),pos+Up*1.44f,new Color(.44f,1,.76f),1);sound.Cue("heal");
            }
        }
        void Shield(int who,float life,float seconds)
        {
            ward=Min(99,Max(life,ward+life*.29f));wardTime=Max(wardTime,seconds);
            wardId=roster.cards[who].id;
            fx.Ward(wardId,body.transform,wardTime);sound.Cue("shield");
        }
        void ClearFightInput()
        {
            queued=queuedSeat=-1;guardTap=false;heldTime=queueTimer=seatTimer=0;heldAttack=charging=false;
        }
        void CancelAction()
        {
            sound.CancelSwing();
            if(shellRolling){shellRolling=false;carry=Vector3.zero;rollHits.Clear();}
            if(act==4&&!fired&&current==12)carry=Vector3.zero;
            act=-1;actClip="";age=markTime=actDuration=0;fired=false;
            focusFoe=null;fx.EndStrike();slowHit=0;
        }
        void ClearEffects()
        {
            CancelAction();ClearFightInput();
            ward=wardTime=0;wardId=null;
            stunned=damageVignette=swapWait=comboGap=0;turn=0;
            fightTime=sinceContact=0;immune=.49f;
            fx.Clear();waves.Clear();ResetGuard();ClearRelay();locked=danger=nearFoe=null;
            System.Array.Clear(pings,0,pings.Length);
        }
        bool Receive(Foe a,Vector3 source,Vector3 dir,float raw,bool blockable,Vector3 contact)
        {
            if(field.cast.Riding||page!=Page.Play)return false;
            if(perfect>0&&blockable){PerfectStep(contact);return false;}
            if(immune>0)return false;
            float harm=raw*(100/(100+Hero.defense));
            bool brace=false;
            if(blockable){
                if(Intercept(a,source,dir))return true;
                if(current==21&&act==3&&!fired&&pressGrip&&age<=.30f&&Vector3.Dot(Ahead(yaw),-dir)>=.5f){
                    pressGrip=false;brace=true;
                }else if(wingGuard.Live){wingGuard.Stop();brace=true;}
                if(brace){
                    harm*=.4f;if(current==21||current==20)Defended(pos);
                    sound.Guard(Hero.id);
                    FloatText("架住",pos+Up*1.47f,new Color(.7f,.98f,1),2);
                }
            }
            bool useLamp=lamp.Live&&lampLife>0&&lamp.Contains(pos)&&lampLife>=ward;
            bool guard=ward>0||useLamp;
            string guardId=useLamp?"milu":wardId;
            bool healLamp=false;
            if(guard){
                sound.Guard(guardId,Vector3.Dot(cam.transform.right,-dir));
                float soak=Min(harm,useLamp?lampLife:ward);harm-=soak;
                if(useLamp){
                    lampLife-=soak;healLamp=!lampSpent&&soak>0;lampSpent=true;
                    if(healLamp)Replenish(19,16);
                }else{
                    ward-=soak;
                    if(ward<.01f){ward=0;fx.Ward(wardId,body.transform,0);sound.Cue("break");}
                }
                FloatText("吸收 "+RoundToInt(soak),pos+Up*1.47f,new Color(.7f,.98f,1));
            }
            fx.Impact(guard?guardId:Hero.id,4,source+Up*.86f,pos+Up*.87f,-dir,guard||brace,fromStrike:false);
            immune=.4f;sinceContact=0;
            hp[current]=Max(0,hp[current]-harm);
            if(healLamp)Heal(current,8);
            if(harm<=0)return true;
            damageVignette=.33f;
            sound.Cue("hurt");shake=.087f;
            if(!brace&&harm>5&&!(act==5&&age<=.30f)){
                impulse=dir*(a!=null&&a.boss?6:3.2f);
                CancelAction();stunned=.25f;
                if(tetherActive)ReleaseTether();
            }
            FloatText("−"+RoundToInt(harm),pos+Up*1.61f,new Color(1,.52f,.44f),1);
            if(hp[current]<=0){
                CancelAction();ClearFightInput();
                for(int j=1;j<=3;j++){
                    int seat=(book.active+j)%4;
                    if(hp[book.party[seat]]>0){
                        Equip(seat);immune=1.3f;stunned=0;turn=0;
                        Note(Hero.display+"  ·  接力上场");return false;
                    }
                }
                page=Page.Down;Guard();
            }
            return false;
        }
        float ScaledDamage(Foe a,int owner,float amount)
        {
            float growth=1+.006f*Clamp(book.Level(owner),0,20);
            return amount*roster.cards[owner].attackPower*growth/(100+a.defense)*
                   (a.tag>0||a.mind==Mind.Break?1.30f:1);
        }
        void Hurt(Foe a,int owner,int code,float amount,float stagger,float push,string effect="",Vector3? origin=null,Wave wave=null,bool direct=true)
        {
            if(!a.active)return;
            contactsLanded++;
            Wake(a);
            var card=roster.cards[owner];
            bool exposed=a.tag>0||a.mind==Mind.Break;
            float damage=ScaledDamage(a,owner,amount);
            bool triggerNail=direct&&a.nail>0;
            bool triggerLetter=direct&&a.letter>0&&(owner!=17||code==2||code==3);
            if(triggerNail&&(!triggerLetter||a.nail<a.letter-.0001f||Abs(a.nail-a.letter)<.0001f&&a.nailOrder<a.letterOrder)){
                a.nail=0;damage+=ScaledDamage(a,21,24);stagger+=26;effect="星震";
                field.beacon.Pulse(a.Feet+Up*.15f,roster.cards[21].Tint,3);
                int n=0;
                foreach(var f in field.foes)if(f!=a&&Reachable(f,a.Feet,3)){
                    Hurt(f,21,4,12,8,0,origin:a.Heart,direct:false);
                    if(++n==2)break;
                }
            }else if(triggerLetter){
                a.letter=0;damage+=ScaledDamage(a,17,28);stagger+=12;effect="拆信";
                fx.Impact("shiori",4,pos+Up,a.Heart,Up,fromStrike:false);
            }
            a.hp-=damage;a.shine=.13f;
            Vector3 source=origin??(pos+Up*.96f),normal=Flat(source-a.Feet).normalized;
            Vector3 point=a.Heart+normal*(a.radius*.6f);
            fx.Impact(card.id,code,source,point,normal,false,fromStrike:owner==current&&code==act&&fired);
            sound.Impact(card.id,code,false,Vector3.Dot(cam.transform.right,(point-pos).normalized),surface:a.id);
            if(code>=2){shake=Max(shake,code==5?.057f:.034f);if((code==2||code==3)&&act==code&&current==owner)slowHit=.041f;}
            FloatText(RoundToInt(damage).ToString(),point+Up*.42f,exposed?new Color(1,.83f,.33f):Color.white,code>=2?1:0);
            if(effect.Length>0)FloatText(effect,point+Up*.83f,Color.Lerp(card.Tint,Color.white,.36f),2);
            if(card.id=="luna"&&code==5)Replenish(current,6);
            if(a.hp<=0){Fall(a);return;}
            if(a.mind!=Mind.Break){
                if(stagger>0)a.sinceStagger=0;
                a.poise=Max(a.breakLock>0?1:0,a.poise-stagger);
                if(a.poise<=0){
                    BreakGuard(a,a.boss?2.4f:a.elite?1.8f:1.6f);
                    FloatText("破势",a.Heart+Up*1.14f,new Color(1,.81f,.49f),2);
                    sound.Cue("break");
                    foreach(int member in book.party)if(hp[member]>0)Replenish(member,member==owner?10:4);
                }else if(a.post){a.Play("respond",.65f);a.age=0;}
            }
            if(Abs(push)>.01f&&!a.boss&&!a.post&&a.mind!=Mind.Tell&&a.mind!=Mind.Strike)
                a.drift=-normal*Sign(push)*Sqrt(Abs(push)*48);
        }
        void AskMove(int code)
        {
            if(page!=Page.Play||loading||field.cast.Riding)return;
            if(queued>=0&&queueTimer>=.2f&&queued>code)return;
            queued=code;queueTimer=.20f;
        }
        float seatTimer;
        long contactStep;
        void AskSeat(int n)
        {
            if(n<0||n>=4||field.cast.Riding||loading||page!=Page.Play)return;
            queuedSeat=n;seatTimer=.2f;
        }
        bool CanCut=>act<0||!shellRolling&&fired&&combatStep-contactStep>=(act<=2?6:act==3?10:act==4?9:11);
        partial void TrialStrike(int move,float reach,float arc);
        void BeginMove(int request)
        {
            if(!grounded&&!(current==12&&request==4&&Ground(pos,.15f,3,out _))||evade>0||stunned>0||controlLock>0)return;
            if(!CanCut&&!(request==4&&SkillFollowup))return;
            queued=-1;
            if(request==5&&(current==16&&!sentry.Live||current==19&&!lamp.Live)){
                Note(current==16?"先用战技部署哨位":"先用战技放下矮灯",1.2f);return;
            }
            if(request==4&&SkillFollowup){
                if(current==24)ReleaseTether();else TieThread();
                return;
            }
            if(request==4&&coolE[current]>.001f){Note("战技还需 "+CeilToInt(coolE[current])+" 秒",1.15f);return;}
            if(request==5&&(coolQ[current]>.001f||power[current]<Hero.cost)){
                Note(coolQ[current]>.001f?"爆发还需 "+CeilToInt(coolQ[current])+" 秒":"还需 "+CeilToInt(Hero.cost-power[current])+" 点潮能",1.25f);return;
            }
            if(request==3&&runFuel<15){Note("还需 "+CeilToInt(15-runFuel)+" 点体力",1);return;}
            if(request==0){request=comboGap>0?turn:0;turn=(request+1)%3;comboGap=.85f;}
            else turn=0;
            if(act>=0)sound.CancelSwing();
            act=request;age=0;fired=false;expressLeft=0;
            var moveSpec=Hero.Move(act);
            actClip=act==3?"Charged":moveSpec.clip;
            actDuration=act==3?.65f:moveSpec.frames/24;
            markTime=act==3?.34f:moveSpec.hit/24;
            if(current>=12){
                markTime=RelayMark(current,act);
                actDuration=Max(actDuration,markTime+.26f);
            }
            pose.SetMark(markTime);
            if(act==3){runFuel-=15;fullSpeed=.45f;}
            if(act==4)coolE[current]=Hero.cooldown;
            if(act==5){power[current]-=Hero.cost;coolQ[current]=Hero.burstCooldown;}
            float reach=act>=4?11.8f:moveSpec.reach+(act==3?1.23f:.67f);
            if(current>=12)reach=RelayReach(current,act);
            focusFoe=locked!=null&&Reachable(locked,pos,reach)?locked:Nearest(pos,reach);
            // A defensive cast can face an incoming lane independently of the lock target.
            if((act==4&&(current==23||current==17)||act==3&&current==21)&&move.sqrMagnitude>.02f){
                float face=ControlHeading;
                yaw=Heading(Ahead(face)*move.y+Ahead(face+90)*move.x);focusFoe=null;
            }else if(focusFoe!=null)yaw=Heading(focusFoe.Feet-pos);
            else if(wish.sqrMagnitude>.02f)yaw=Heading(wish);
            if(act<=3&&reach<4.7f&&focusFoe!=null&&Range(pos,focusFoe.Feet)>1.65f)
                carry=Ahead(yaw)*(act==2?5.2f:3.96f);
            if(current>=12)PrepareRelay();
            Vector3 aim=placeSeal?castPoint+Up*.08f:focusFoe!=null?focusFoe.Heart:pos+Ahead(yaw)*Min(reach,7.5f)+Up*.89f;
            pivot.rotation=Quaternion.Euler(0,yaw,0);
            fx.Begin(Hero.id,act,body.transform,actDuration,markTime,aim);
            sound.Swing(Hero.id,act,actDuration,markTime);
            if(current>=12)return;
            // Protection starts on input. Offensive contact still follows the weapon.
            if(act==4){
                if(current==2)Shield(2,54,7);
                if(current==10)Shield(10,28,5);
                // Pure defensive skills earn their combat charge on formation, even if swapped out later.
                if(current==2&&(InBattle||Threats()>0))Replenish(current,17);
            }
        }

        void TickFight(float dt,bool playable)
        {
            bool guardedInput=AdvanceGuard(playable);
            immune-=dt;stunned-=dt;fightTime-=dt;damageVignette-=dt;swapWait-=dt;comboGap-=dt;
            sinceContact+=dt;wardTime-=dt;
            if(wardTime<=0)ward=0;
            for(int i=0;i<pings.Length;i++)pings[i].left-=dt;
            for(int i=0;i<25;i++){
                coolE[i]=Max(0,coolE[i]-dt);coolQ[i]=Max(0,coolQ[i]-dt);
                if(!InBattle&&sinceContact>5){
                    hp[i]=Min(MaxLife(i),hp[i]+dt*7);
                    if(power[i]<40)power[i]=Min(40,power[i]+dt*6.3f);
                }
            }
            if(shellRolling&&playable)SweepRoll();
            if(playable)StepRelay(dt);
            if(playable)StepWaves(dt);
            AdvanceAction(dt,playable,guardedInput);
            StepEnemies(dt,playable);
        }
        void AdvanceAction(float dt,bool playable,bool guardedInput)
        {
            if(!playable||page!=Page.Play)return;
            if(heldAttack){heldTime+=dt;if(heldTime>=.38f)charging=true;}
            bool blocked=tapDash||guardedInput||tapUse;
            if(blocked){queued=queuedSeat=-1;}
            if(queuedSeat>=0&&swapWait<=.0001f&&CanCut&&stunned<=0&&!blocked){
                if(queuedSeat>=4){queuedSeat=-1;return;}
                int n=queuedSeat;queuedSeat=-1;
                if(n!=book.active&&hp[book.party[n]]>0){
                    CancelAction();ClearFightInput();Equip(n);swapWait=.60f;turn=0;
                    if(locked!=null&&!Reachable(locked,pos,20))locked=null;
                }
            }
            if(queuedSeat>=0&&(seatTimer-=dt)<=.00001f)queuedSeat=-1;
            if(act>=0){
                slowHit-=dt;age+=dt*(slowHit>0?.25f:1);
                Vector3? aim=null;
                if(!fired&&current==24&&focusFoe!=null&&focusFoe.active)
                    aim=focusFoe.Heart+Flat(pos-focusFoe.Feet).normalized*(focusFoe.radius*.6f);
                fx.ActionClock(age,aim);
                if(!fired&&age+.0001f>=markTime){
                    if(current==12&&act==4&&!grounded){age=markTime;return;}
                    fired=true;contactStep=combatStep;
                    if(window!=null){
                        window.released++;
                        if(act==4)window.skillUses++;
                        if(act==5)window.burstUses++;
                    }
                    sound.Release(Hero.id,act,preview:false);
                    if(current>=12){
                        RelayContact();
                    }else if(act<=3)HitBasic();
                    else InvokeArt(current,act,focusFoe);
                }
                if(age+.00001f>=actDuration)CancelAction();
            }
            if(queued>=0){
                if(!blocked)BeginMove(queued);
                if((queueTimer-=dt)<=.00001f)queued=-1;
            }
        }
        int Threats(){int n=0;foreach(var a in field.foes)if(Reachable(a,pos,8))n++;return n;}
    }
}
