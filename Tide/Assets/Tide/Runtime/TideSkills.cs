using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        sealed class Wave
        {
            public int who,code,count,beat,heals,side;
            // Four bits per target. Each authored shore has fewer than 16 foes.
            ulong tally;
            public int CountAt(int index)=>(int)(tally>>(4*index)&15UL);
            public void Register(int index)=>tally+=1UL<<(4*index);
            public float radius,amount,rest,interval;
            public Vector3 center,axis;
            public Foe target;
            public bool carries,seeks;
            public long serial;
            public bool CanHit(Foe a)=>serial>a.rejectThrough;
        }
        long waveSerial;
        readonly List<Wave> waves=new List<Wave>(10);
        bool shellRolling;
        Vector3 rollFrom;
        readonly HashSet<Foe> rollHits=new HashSet<Foe>();

        // Drive has already resolved the last fixed step against walls and terrain.
        // Test only the segment actually travelled, once per opponent, before they move again.
        void SweepRoll()
        {
            var span=Flat(pos-rollFrom);
            foreach(var a in field.foes){
                if(!a.active||rollHits.Contains(a))continue;
                float t=Clamp01(Vector3.Dot(Flat(a.Feet-rollFrom),span)/Max(.000001f,span.sqrMagnitude));
                var contact=Vector3.Lerp(rollFrom,pos,t);
                if(!Reachable(a,contact,1.04f))continue;
                rollHits.Add(a);
                Hurt(a,2,5,118,36,1.6f,origin:contact+Up*.62f);
                field.beacon.Pulse(contact+Up*.11f,roster.cards[2].Tint,1.34f);
            }
            rollFrom=pos;
            if(carry.sqrMagnitude<.001f){shellRolling=false;rollHits.Clear();}
        }
        void HitBasic()
        {
            var spec=Hero.Move(act);
            bool last=act>=2;
            float reach=spec.reach+(act==3?1.12f:0);
            bool area=last&&(current==10||current==0);
            float angle=Cos((act==3?Max(2.3f,spec.arc):spec.arc)*.5f);
            Foe first=null;
            foreach(var a in field.foes){
                if(!Reachable(a,pos,reach))continue;
                var dir=Flat(a.Feet-pos);
                float arc=Vector3.Dot(dir.normalized,Ahead(yaw));
                if(!area&&dir.magnitude>a.radius&&arc<angle)continue;
                if(reach>=5&&first!=null&&current!=6&&current!=9&&act!=3)continue;
                if(reach>=5&&focusFoe!=null&&a!=focusFoe&&current!=6&&current!=9&&act!=3)continue;
                if(last){
                    if(current==5)Wet(a);
                    if(current==11)a.tag=5;
                }
                float damage=spec.damage*(act==3?1.66f:1);
                Hurt(a,current,act,damage,act==3?35:last?22:11,spec.push*(act==3?1.4f:.66f));
                if(first==null)first=a;
            }
            if(first==null)return;
            Replenish(current,last?15:9);
            foreach(int id in book.party)if(id!=current)Replenish(id,3.1f);
            if(!last)return;
            if(current==4)Splash(first.Feet,2.55f,4,act,14,8);
            if(current==8||current==11||current==7)
                Chain(current,act,first,12,current==8&&first.wet>0?2:1);
        }
        void Wet(Foe a)
        {
            a.wet=6.5f;
            if(a.tag>0)Heal(current,6.5f);
        }
        void Chain(int owner,int code,Foe from,float amount,int count)
        {
            int visited=0;Vector3 point=from.Heart;
            for(int n=0;n<count;n++){
                float distance=8.7f;int index=-1;
                for(int j=0;j<field.foes.Count;j++){
                    var g=field.foes[j];
                    if(g==from||((visited>>j)&1)!=0||!Reachable(g,point,distance))continue;
                    float d=Vector3.Distance(point,g.Heart);
                    if(d<distance){index=j;distance=d;}
                }
                if(index<0)break;
                visited|=1<<index;
                var a=field.foes[index];
                Hurt(a,owner,code,amount,8,.18f,"折返",point);
                point=a.Heart;
            }
        }
        void Splash(Vector3 center,float radius,int owner,int code,float amount,float stagger,float push=0,Wave wave=null)
        {
            foreach(var a in field.foes)if((wave==null||wave.CanHit(a))&&Reachable(a,center,radius)){
                if(owner==0||owner==5)Wet(a);
                if(owner==3||owner==11)a.tag=5;
                Hurt(a,owner,code,amount,stagger,push,wave:wave);
                if(!a.active)continue;
                if(owner==9)
                    BreakGuard(a,a.boss?.46f:a.wet>0?3f:1.64f,true);
                if(owner==0&&code==5)BreakGuard(a,a.boss?.55f:1.8f);
            }
        }
        void InvokeArt(int who,int code,Foe aim)
        {
            if(aim!=null&&!Reachable(aim,pos,12))aim=null;
            var card=roster.cards[who];var direction=Ahead(yaw);
            Vector3 center=aim?.Feet??(pos+direction*4);
            if(code==5){
                if(who==2){
                    shellRolling=true;rollHits.Clear();rollFrom=pos;
                    carry=direction*21.5f;SweepRoll();return;
                }
                // Counts and timing are deliberately independent from foreground animation.
                int hits=who switch{
                    1=>5,4=>3,5=>4,6=>6,7=>5,8=>5,9=>3,10=>3,11=>5,_=>1
                };
                bool follows=who==0||who==5||who==10||who==11;
                bool seeks=who==1||who==6||who==8||who==11;
                if(who==1)carry=direction*12;
                if(who==7||follows)center=pos;
                var echo=new Wave{serial=++waveSerial,who=who,code=5,count=hits,center=center,axis=direction,target=aim,
                    carries=follows,seeks=seeks,
                    radius=seeks?3.1f:who==0?6.4f:5.15f,
                    amount=(who==7?69f:118f)/hits,
                    interval=who==4?.46f:who==7?1.1f:who==11?.85f:who==5?.72f:.49f};
                Pulse(echo);
                if(who==3&&aim!=null)Chain(who,5,aim,47,4);
                if(echo.count>0)waves.Add(echo);
                return;
            }
            // One charge per cast. Target acquisition alone says nothing about the actual hit area.
            int before=contactsLanded;
            switch(who){
                case 0:
                    Splash(center,1.88f,0,4,38,23,.79f);break;
                case 1:
                    carry=direction*15;
                    RushLine(pos,direction,who,9.2f,1.33f,39);
                    if(aim?.wet>0)Splash(center,3.37f,who,4,18,8);break;
                case 2:break;
                case 3:case 11:
                    if(aim!=null){
                        aim.tag=7.5f;Hurt(aim,who,4,aim.wet>0?48:33,18,.38f,"弱点");
                        if(aim.wet>0)Chain(who,4,aim,20,2);
                    }break;
                case 4:Splash(center,3.91f,who,4,46,24,.51f);break;
                case 5:
                    foreach(var a in field.foes)if(Reachable(a,pos,8.1f)&&Vector3.Dot(direction,Flat(a.Feet-pos).normalized)>.13f){
                        Wet(a);Hurt(a,who,4,36,21,-Min(2.8f,Max(0,Range(a.Feet,pos)-1.3f)),"回头浪");
                    }break;
                case 6:
                    foreach(var a in field.foes)if(Reachable(a,center,4.3f)){
                        Hurt(a,who,4,a.wet>0?53:34,24,0);
                        if(!a.boss&&!a.post)a.drift=Flat(center-a.Feet).normalized*Min(11,Range(center,a.Feet)*4);
                    }break;
                case 7:
                    if(aim!=null){Hurt(aim,who,4,29,21,.42f);Heal(Weakest(),36);}break;
                case 8:
                    if(aim!=null){
                        Hurt(aim,who,4,who==8&&aim.wet>0?52:36,23,.37f);
                        Chain(who,4,aim,23,2);
                    }
                    break;
                case 9:Splash(center,3.5f,who,4,39,26);break;
                case 10:Splash(pos,4.2f,who,4,34,39,1.68f);break;
            }
            if(contactsLanded!=before)Replenish(who,17);
            if(who==2||who==10)
                field.beacon.Pulse(pos+Up*.24f,card.Tint,1.85f);
        }
        void RushLine(Vector3 center,Vector3 axis,int owner,float length,float width,float damage,Wave wave=null)
        {
            foreach(var a in field.foes){
                if(wave!=null&&!wave.CanHit(a))continue;
                var v=Flat(a.Feet-center);
                float ahead=Vector3.Dot(v,axis);
                if(ahead<-.4f||ahead>length||!Reachable(a,center,length))continue;
                if((v-ahead*axis).magnitude<width+a.radius)Hurt(a,owner,wave?.code??4,damage,23,.94f,wave:wave);
            }
        }
        void Pulse(Wave w)
        {
            w.rest+=w.interval;
            if(w.carries)w.center=pos;
            if(w.seeks){
                var a=w.target;
                a=Nearest(pos,12,null,w.who==8,w);
                if(a!=null){w.target=a;w.center=a.Feet;}
                else {w.count=0;return;}
            }
            w.count--;
            if(w.who==7&&Range(pos,w.center)<=w.radius)Heal(current,16);
            Splash(w.center,w.radius,w.who,w.code,w.amount,w.who==10?42:15,wave:w);
            fx.FieldBeat(roster.cards[w.who].id,w.center,w.radius,w.beat++);
        }
        void StepWaves(float dt)
        {
            for(int i=waves.Count-1;i>=0;i--){
                var wave=waves[i];wave.rest-=dt;
                if(wave.rest<=.0001f){
                    if(wave.who>=12)PulseRelay(wave);else Pulse(wave);
                }
                if(wave.count<=0)waves.RemoveAt(i);
            }
        }
    }
}
