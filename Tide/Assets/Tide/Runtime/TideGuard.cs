using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        // Integer deadlines use the 60 Hz simulation, never render clocks. A seal
        // belongs to one hit location, not the active actor or a puzzle switch.
        const float SealRadius=1.1f, FloorTolerance=.65f;
        long combatStep,sealBorn,sealExpires,sealUnlock;
        readonly long[] dodgeReward=new long[25];
        bool reserved,guardTap;
        Vector3 guardPoint,evadeStart;
        bool GuardReady=>sealExpires>combatStep;
        bool GuardArmed=>GuardReady&&reserved;
        float GuardLeft=>Max(0,sealExpires-combatStep)*Step;
        float GuardLock=>Max(0,sealUnlock-combatStep)*Step;
        Vector3 GuardPoint=>guardPoint;

        void ResetGuard()
        {
            guardTap=reserved=false;
            sealBorn=sealExpires=sealUnlock=0;
            guardPoint=default;
            System.Array.Clear(dodgeReward,0,dodgeReward.Length);
        }
        void OnDodgeStart()
        {
            evadeStart=pos;
            if(tetherActive)ReleaseTether();
            if(current==20&&frostEdge.Live&&canPivotFrost){
                frostEdge.axis=rolling;canPivotFrost=false;
            }
        }
        void AskGuard()
        {
            if(page==Page.Play&&!loading&&!field.cast.Riding)guardTap=true;
        }
        bool AdvanceGuard(bool playable)
        {
            combatStep++;
            bool tap=guardTap;guardTap=false;
            if(combatStep==sealExpires){
                FloatText(reserved?"未经过":"已到期",guardPoint+Up*.78f,Color.white);
                reserved=false;
            }
            if(!tap||!playable)return false;
            if(tapDash||tapUse){if(GuardReady&&!reserved)Note("盾印仍在，松开后再点",.8f);return false;}
            if(!GuardReady){Note(GuardLock>0?"守印还需 "+CeilToInt(GuardLock)+" 秒":"闪过预警或正面格挡可留印",1.1f);return false;}
            if(combatStep<=sealBorn)return false;
            if(!reserved){
                reserved=true;
                FloatText("已守",guardPoint+Up*.85f,new Color(.64f,1,1),2);
                sound.Cue("shield");
            }
            return true;
        }
        void Defended(Vector3 at)
        {
            if(dodgeReward[current]<=combatStep){
                Replenish(current,8);dodgeReward[current]=combatStep+120;
            }
            if(GuardReady||combatStep<sealUnlock)return;
            guardPoint=at;
            if(Ground(at,.32f,.66f,out float h))guardPoint.y=h;
            sealBorn=combatStep;sealExpires=combatStep+180;reserved=false;
            FloatText("留印",guardPoint+Up*.68f,new Color(.61f,1,.97f),2);
        }
        void PerfectStep(Vector3 at)
        {
            if(perfect<=0)return;
            perfect=0;
            Defended(at);
            FloatText("听潮  ·  闪身",pos+Up*1.56f,new Color(1,.88f,.48f),2);
            sound.Cue("dodge");field.beacon.Pulse(at+Up*.24f,Hero.Tint,1.16f);
        }

        static bool Lane(Vector3 origin,Vector3 axis,float length,float width,Vector3 p)
        {
            var delta=Flat(p-origin);
            float along=Vector3.Dot(delta,axis);
            return Abs(p.y-origin.y)<=1.8f&&along>=0&&along<length&&Abs(Vector3.Cross(axis,delta).y)<width*.5f;
        }
        // Intersect a finite rectangle with a disc. Test the protected ray
        // separately so a flank or an upstream target is still hit.
        static bool CrossesSeal(Vector3 center,Vector3 dir,float length,float width,Vector3 at)
        {
            var offset=Flat(at-center);
            float u=Vector3.Dot(offset,dir);
            float edge=Max(0,Abs(Vector3.Cross(offset,dir).y)-width*.5f);
            float gap=u-Clamp(u,0,length);
            return Abs(at.y-center.y)<=FloorTolerance&&edge*edge+gap*gap<=SealRadius*SealRadius;
        }
        static bool BehindSeal(Vector3 origin,Vector3 dir,Vector3 at,Vector3 target)
        {
            var delta=Flat(target-at);
            return Abs(target.y-at.y)<=FloorTolerance&&
                (delta.sqrMagnitude<=SealRadius*SealRadius||
                 Vector3.Dot(delta,dir)>=0&&Abs(Vector3.Cross(delta,dir).y)<=SealRadius)
                &&Vector3.Dot(target-origin,dir)>=0;
        }
        bool SpendSeal(Vector3 center,Vector3 dir,Vector3 target)
        {
            if(Physics.Linecast(center+Up*.52f,guardPoint+Up*.52f,Walls,QueryTriggerInteraction.Ignore))return false;
            bool protectedTarget=BehindSeal(center,dir,guardPoint,target);
            sealExpires=0;sealUnlock=combatStep+480;reserved=false;
            sound.Guard("tide_petal");
            fx.Impact("tide_petal",4,center+Up*.7f,guardPoint+Up*.72f,-dir,true,false);
            field.beacon.Pulse(guardPoint+Up*.09f,new Color(.35f,.94f,1),SealRadius);
            FloatText(protectedTarget?"截住":"截住 · 侧面仍有危险",guardPoint+Up*1.4f,new Color(.65f,1,1),2);
            return protectedTarget;
        }
        bool GuardSweep(Vector3 center,Vector3 axis,float reach,float fullWidth,Vector3 target,bool blockable=true)
        {
            var dir=Flat(axis).normalized;
            if(!blockable||!GuardArmed||dir.sqrMagnitude<.5f||reach<=0||fullWidth<=0||
               !CrossesSeal(center,dir,reach,fullWidth,guardPoint))return false;
            return SpendSeal(center,dir,target);
        }
        bool GuardFoe(Foe a)
        {
            if(!GuardArmed)return false;
            if(a.shape==2)return GuardSweep(a.center,a.dir,a.reach,a.width,pos);
            if(a.shape!=1||Abs(a.center.y-guardPoint.y)>FloorTolerance)return false;
            var v=Flat(guardPoint-a.center);
            float turn=Clamp(DeltaAngle(Heading(a.dir),Heading(v)),-a.width*Rad2Deg*.5f,a.width*Rad2Deg*.5f);
            var ray=Ahead(Heading(a.dir)+turn);
            if(!CrossesSeal(a.center,ray,a.reach,0,guardPoint))return false;
            return SpendSeal(a.center,Flat(pos-a.center).normalized,pos);
        }
        bool TrainingSweep(Vector3 center,Vector3 axis,float reach,float fullWidth,float damage,bool blockable=true)
        {
            if(page!=Page.Play||field.cast.Riding)return false;
            var dir=Flat(axis).normalized;
            if(dir.sqrMagnitude<.5f)return false;
            if(GuardSweep(center,dir,reach,fullWidth,pos,blockable))return true;
            bool hit=Lane(center,dir,reach,fullWidth,pos);
            bool origin=perfect>0&&Lane(center,dir,reach,fullWidth,evadeStart);
            if(!hit&&!origin)return false;
            var contact=origin?evadeStart:pos;
            if(Physics.Linecast(center+Up*.62f,contact+Up*.62f,Walls,QueryTriggerInteraction.Ignore))return false;
            return Receive(null,center,dir,damage,blockable,contact);
        }
    }
}
