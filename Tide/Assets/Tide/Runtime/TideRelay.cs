using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        // Each slot has one owner and a world-space lifetime. Skills replace
        // their own slots only. Persistent marks never read the next Hero.
        struct RelayField
        {
            public Vector3 at,axis;
            public float radius,life;
            public long serial;
            public bool Live=>life>.0001f;
            public void Stop()=>life=0;
            public void Tick(float dt){if(life>0)life=Max(0,life-dt);}
            public bool Contains(Vector3 p)=>Live&&Abs(p.y-at.y)<FloorTolerance&&Range(at,p)<=radius;
        }
        RelayField pool,slowClock,decoy,threadStart,thread,sentry,sealPaper,rail,lamp,frostEdge,wingGuard,corner,curtain,bobber;
        bool pressGrip,tetherActive,canPivotFrost,sentryHit,lampSpent,railUsed,railGift,threadSkill;
        float lampLife,railBoost;
        bool placeSeal;
        Vector3 tetherEnd,castPoint,castAxis;
        long anchorSerial,markSerial;
        Foe sentryFoe;
        float sentryFollow;
        RelayField Place(Vector3 at,float lifetime,float radius,Vector3 axis=default)
        {
            return new RelayField{at=at,axis=axis,life=lifetime,radius=radius,serial=++waveSerial};
        }
        void ClearRelay()
        {
            pool=slowClock=decoy=threadStart=thread=sentry=sealPaper=rail=lamp=frostEdge=wingGuard=corner=curtain=bobber=default;
            pressGrip=tetherActive=canPivotFrost=sentryHit=lampSpent=railUsed=railGift=threadSkill=false;
            lampLife=sentryFollow=railBoost=0;sentryFoe=null;placeSeal=false;
        }
        // Sample the entire path so neither an endpoint raycast nor a large
        // frame can carry the player across thin scenery or an open span.
        static Vector3 DrySegment(Vector3 from,Vector3 to)
        {
            var delta=Flat(to-from);
            int samples=Clamp(CeilToInt(delta.magnitude/.18f),1,90);
            var at=from;
            for(int i=1;i<=samples;i++){
                var next=from+delta*(i/(float)samples);next.y=at.y;
                if(!Ground(next,Leg,.38f,out float h))break;
                next.y=h;
                if(Occupied(next))break;
                at=next;
            }
            return at;
        }
        static float SegmentDistance(Vector3 from,Vector3 to,Vector3 p)
        {
            var delta=Flat(to-from);
            var frac=Clamp01(Vector3.Dot(Flat(p-from),delta)/Max(.00001f,delta.sqrMagnitude));
            var closest=Vector3.Lerp(from,to,frac);
            return Abs(closest.y-p.y)<=FloorTolerance?Range(closest,p):float.MaxValue;
        }
        static float SideOf(Vector3 a,Vector3 b,Vector3 p)=>Vector3.Cross(Flat(b-a),Flat(p-a)).y;
        static bool CrossThread(Vector3 from,Vector3 to,Vector3 left,Vector3 right)
        {
            float a=SideOf(left,right,from),b=SideOf(left,right,to);
            if(a*b>0||Abs(a-b)<.0001f)return false;
            Vector3 hit=Vector3.Lerp(from,to,a/(a-b));
            return SegmentDistance(left,right,hit)<.01f;
        }
        void ReleaseTether()
        {
            tetherActive=false;carry=Vector3.zero;
            fx.Unhook();
            FloatText("松线",pos+Up*1.25f,roster.cards[24].Tint);
        }
        // Preview and release both start at the first pin. Clipping the
        // segment here also stops the prediction at a wall or a drop.
        Vector3 ThreadEnd()
        {
            Vector3 aim=wish.sqrMagnitude>.01f?wish.normalized:Ahead(yaw);
            return DrySegment(threadStart.at,threadStart.at+aim*4);
        }
        void TieThread()
        {
            var p=threadStart.at;
            var q=ThreadEnd();
            threadStart.Stop();
            if(Range(p,q)<.35f){Note("绒线碰壁了",1);return;}
            thread=Place(p,5,0,q-p);threadSkill=true;
            sound.Cue("shield");
        }
        void StepRelay(float dt)
        {
            pool.Tick(dt);slowClock.Tick(dt);decoy.Tick(dt);thread.Tick(dt);sentry.Tick(dt);
            sealPaper.Tick(dt);rail.Tick(dt);lamp.Tick(dt);frostEdge.Tick(dt);wingGuard.Tick(dt);
            corner.Tick(dt);curtain.Tick(dt);bobber.Tick(dt);sentryFollow-=dt;
            if(threadStart.Live){threadStart.Tick(dt);if(!threadStart.Live)TieThread();}
            if(tetherActive){
                if(!grounded||Range(tetherEnd,pos)<.19f||carry.sqrMagnitude<.04f||
                   Vector3.Dot(tetherEnd-pos,carry)<=0||Occupied(pos+carry*dt)){
                    tetherActive=false;carry=Vector3.zero;fx.Unhook();
                }
            }
            // Unlike the race wind this boost also runs inside a course.
            railBoost=Max(0,railBoost-dt);
            if(rail.Live&&current!=18&&!railGift&&SegmentDistance(rail.at,rail.at+rail.axis,pos)<.55f){
                railGift=true;railBoost=.8f;
                FloatText("顺轨",pos+Up*1.24f,roster.cards[18].Tint);
            }
            if(sentry.Live&&!sentryHit){
                foreach(var a in field.foes){
                    if(sentry.serial<=a.rejectThrough||!sentry.Contains(a.Feet)||!Reachable(a,sentry.at,1.5f))continue;
                    sentryHit=true;sentryFoe=a;sentryFollow=1.2f;
                    Hurt(a,16,4,26,20,0,"截击",sentry.at+Up*.95f,direct:false);
                    Replenish(16,16);
                    break;
                }
            }
        }
        bool Intercept(Foe a,Vector3 source,Vector3 dir)
        {
            bool bolt=a!=null&&a.projectile;
            if(bolt&&sealPaper.Live&&SegmentDistance(source,pos,sealPaper.at)<=.7f){
                sealPaper.Stop();
                a.letter=4;a.letterOrder=++markSerial;
                Hurt(a,17,4,24,10,0,"封线",sealPaper.at+Up*.78f,direct:false);
                Replenish(17,16);sound.Guard("shiori");
                return true;
            }
            if(thread.Live&&CrossThread(source,pos,thread.at,thread.at+thread.axis)){
                thread.Stop();sound.Guard("peach");
                if(threadSkill)Replenish(15,16);
                fx.Impact("peach",4,source+Up*.76f,thread.at+thread.axis*.5f+Up*.66f,-dir,true,false);
                if(!bolt&&a!=null)Hurt(a,15,4,20,16,0,"回弹",thread.at+Up*.7f,direct:false);
                return true;
            }
            if(frostEdge.Live&&a!=null&&a.id==1929&&a.shape==2&&
               Vector3.Dot(frostEdge.axis,-dir)>.5f&&SegmentDistance(source,pos,frostEdge.at)<frostEdge.radius){
                frostEdge.Stop();sound.Guard("serenna");
                if(!frostCharged)Replenish(20,16);
                FloatText("封浪",pos+Up*1.45f,roster.cards[20].Tint,2);return true;
            }
            if(curtain.Live&&Vector3.Dot(curtain.axis,-dir)>=.5f){
                curtain.Stop();
                sound.Guard("tide_petal");
                fx.Impact("tide_petal",4,source+Up*.96f,pos+Up*.98f-dir*.55f,-dir,true,false);
                Replenish(23,16);
                if(current==23)Defended(pos);
                if(a!=null)Hurt(a,23,4,18,18,0,"返瓣",pos+Up,direct:false);
                return true;
            }
            return false;
        }
        bool frostCharged;
        static float RelayMark(int who,int code)
        {
            if(code==5)return .30f;
            if(code==4)return who switch {23=>.10f,18=>.26f,21=>.38f,12=>.40f,_=>.28f};
            if(code==3)return .34f;
            if(who==21)return code==0?.20f:code==1?.24f:.36f;
            if(who==14||who==22)return code==0?.13f:code==1?.17f:.23f;
            return code==0?.16f:code==1?.21f:.29f;
        }
        readonly struct BasicStrike
        {
            public readonly float hit,poise,reach;
            public BasicStrike(float hit,float poise,float reach){this.hit=hit;this.poise=poise;this.reach=reach;}
        }
        // Stable roster indices 12..24, three contacts in order.
        static readonly BasicStrike[,] attacks={
            {new(10,6,2.2f),new(12,7,2.5f),new(17,10,2.8f)},
            {new(10,4,7),new(13,6,7.5f),new(18,8,8)},
            {new(15,6,2.6f),new(18,8,3),new(26,14,3.2f)},
            {new(11,5,5),new(13,6,5.5f),new(19,10,6)},
            {new(13,6,3),new(15,8,7),new(22,14,5)},
            {new(12,5,8),new(15,6,8.5f),new(21,11,9)},
            {new(12,6,3.4f),new(14,8,3.7f),new(21,12,4.2f)},
            {new(9,4,5),new(11,5,5.5f),new(16,8,6)},
            {new(13,6,4),new(16,8,4.5f),new(23,13,5)},
            {new(17,8,2.8f),new(20,12,3),new(28,20,3.45f)},
            {new(11,5,11),new(13,6,11.5f),new(18,9,12)},
            {new(13,5,8.5f),new(15,6,9),new(20,9,10)},
            {new(12,5,9),new(15,8,9.5f),new(23,12,10.5f)}
        };
        static float RelayReach(int who,int code)
        {
            if(code<=3)return attacks[who-12,Min(2,code)].reach;
            if(code==5)return who switch {12=>3.5f,13=>6,14=>4,15=>4,16=>9,17=>10,18=>10,19=>5,20=>5,21=>8,22=>12,23=>9,_=>10};
            return who switch {12=>3,13=>7,14=>3.2f,15=>4,16=>7,17=>9,18=>4,19=>3,20=>4.5f,21=>3.45f,22=>12,23=>2,_=>10};
        }
        static float RelayArc(int who,int code)
        {
            if(code>=4)return who switch {12=>PI*2,19=>PI*2,20=>PI*.66f,23=>PI*.66f,21=>1.42f,_=>1.08f};
            if(code==3)return who==23?2.56f:2.2f;
            if(code==2&&(who==20||who==15||who==13))return PI;
            if(code==1&&who==21)return 2.55f;
            return who switch {21=>1.34f,22=>.64f,24=>.71f,23=>1.36f,14=>1.9f,_=>1.62f};
        }
        void PrepareRelay()
        {
            castAxis=Ahead(yaw);
            placeSeal=current==17&&act==4&&move.sqrMagnitude>.02f;
            castPoint=placeSeal?DrySegment(pos,pos+castAxis*2.15f):
                focusFoe?.Feet??pos+castAxis*Min(5,RelayReach(current,act));
            pressGrip=current==21&&act==3&&move.sqrMagnitude<.02f;
            if(act==5){
                anchorSerial=current==16?sentry.serial:current==19?lamp.serial:0;
            }
            if(current==12&&act==4){
                if(grounded){
                    var end=DrySegment(pos,pos+castAxis*Min(3,Range(castPoint,pos)));
                    carry=castAxis*Max(0,Sqrt(76*Range(end,pos))-.32f);
                    if(Range(end,pos)>.4f){grounded=false;vertical=3.22f;gliding=false;}
                }else{gliding=false;vertical=-10;}
            }
            if(current==18&&act==3&&rail.Live&&!railUsed&&SegmentDistance(rail.at,rail.at+rail.axis,pos)<=.55f){
                railUsed=true;
                var end=DrySegment(pos,rail.at+rail.axis);
                carry=Flat(end-pos).normalized*Max(0,Sqrt(76*Range(end,pos))-.32f);
            }
        }
        void RelayContact()
        {
            if(act==5&&(current==16&&(!sentry.Live||anchorSerial!=sentry.serial)||
                        current==19&&(!lamp.Live||anchorSerial!=lamp.serial))){
                Note("落点已失效",1.2f);return;
            }
            float reach=RelayReach(current,act),arc=RelayArc(current,act);
            if(act<=3)RelayBasic(reach,arc);
            else if(act==4)RelaySkill(reach,arc);
            else RelayBurst();
            if(!placeSeal&&!(act==5&&current==20)&&(act!=4||current!=15&&current!=19&&current!=23&&current!=16))
                TrialStrike(act,reach,arc);
        }
    }
}
