#if UNITY_EDITOR
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        void VerifyGuard()
        {
            if(Zone!=0)return;
            Verify(Checking&&page==Page.Play&&!loading&&!field.cast.Riding,"guard fixture");
            var saved=book;var health=(float[])hp.Clone();var energy=(float[])power.Clone();
            var e=(float[])coolE.Clone();var q=(float[])coolQ.Clone();
            var place=pos;float face=yaw,look=cameraYaw,tilt=cameraTilt,fuel=runFuel;
            float elapsed=worldTime,rendered=renderClock,now=clock,saveDelay=autosave;
            var dirty=changed;string oldBanner=banner,oldNotice=notice;
            float noteLeft=delayNote,bannerLeft=delayBanner;
            try{
                book=new TideBook();Guard();ResetTrail();
                var post=field.foes.Find(f=>f.post);
                CombatSetup(post,22,3);
                var at=pos;var dir=Ahead(yaw);var origin=at-dir*1.75f;
                tapDash=true;TickQA(1,Vector2.right);
                Verify(!TrainingSweep(origin,dir,5,2,30)&&GuardReady&&!GuardArmed,"dodge leaves empty seal");
                Verify(Range(at,GuardPoint)<.01f&&Abs(power[current]-48)<.001f,"original hit point and charge");
                Verify(!GuardSweep(origin,dir,5,2,at),"no same-step interception");
                RenderFight(0);fx.Tick(0,cam,false);Picture("guard-empty");
                AskGuard();TickQA(1);
                Picture("guard-armed");
                Verify(GuardArmed&&Abs(GuardLeft-179*Step)<.0001f,"arm on next step");
                AskGuard();TickQA(1);AskSeat(1);TickQA(1);
                Verify(GuardArmed&&book.active==1&&Abs(GuardLeft-177*Step)<.0001f,"arm survives switch without renewal");
                Verify(!GuardSweep(origin+Up*2,dir,5,2,at)&&GuardArmed,"wrong floor rejected");
                Verify(!GuardSweep(origin,dir,5,2,at,false)&&GuardArmed,"unstoppable rejected");
                Verify(!GuardSweep(origin+Vector3.forward*3,dir,5,2,at)&&GuardArmed,"other lane rejected");
                Verify(!BehindSeal(origin,dir,at,at-dir*1.4f)&&!BehindSeal(origin,dir,at,at+Vector3.forward*1.4f),"flank and upstream");
                float prior=power[current];
                Verify(GuardSweep(origin,dir,5,2,at+dir)&&!GuardSweep(origin,dir,5,2,at),"one interception only");
                Verify(GuardLock==8&&power[current]==prior,"no interception energy");
                for(int i=0;i<479;i++)AdvanceGuard(true);
                Defended(at);Verify(!GuardReady,"lock through 479");
                AdvanceGuard(true);Defended(at);Verify(GuardReady,"unlock on 480");
                for(int i=0;i<179;i++)AdvanceGuard(true);
                Verify(GuardReady,"seal through 179");
                AskGuard();AdvanceGuard(true);
                Verify(!GuardReady&&!GuardArmed&&GuardLock==0,"expire before input at 180");
                Defended(at);ResetGuard();Verify(!GuardReady&&GuardLock==0,"exit resets seal");
                Defended(at);
                tapUse=true;AskGuard();TickQA(1);
                Verify(GuardReady&&!GuardArmed,"interaction consumes input priority, not seal");
                float remaining=GuardLeft;
                Panel(Page.Photo);TickQA(4);Panel(Page.Play);
                Verify(Abs(GuardLeft-remaining)<.0001f,"photo pauses seal deadline");
                for(int i=0;i<177;i++)AdvanceGuard(true);
                AskGuard();AdvanceGuard(true);
                Verify(GuardArmed&&Abs(GuardLeft-Step)<.0001f,"last valid seal input");
                Verify(GuardSweep(origin,dir,5,2,at),"last frame synchronous interception");
                VerifyRelayCases(post);
                Debug.Log("TIDE QA guard / ground, flank, timing, transfer, immunity, expiration");
            }finally{
                Calm();book=saved;page=Page.Play;health.CopyTo(hp,0);energy.CopyTo(power,0);
                e.CopyTo(coolE,0);q.CopyTo(coolQ,0);
                Equip(saved.active,true);ResetPlace(place,face);ResetTrail();Guard();
                cameraYaw=camYaw=look;cameraTilt=camPitch=tilt;runFuel=fuel;
                worldTime=elapsed;renderClock=rendered;clock=now;
                changed=dirty;autosave=saveDelay;notice=oldNotice;banner=oldBanner;
                delayNote=noteLeft;delayBanner=bannerLeft;Trim();
            }
        }
        void VerifySkillPlacement(Foe post)
        {
            CombatSetup(post,17,3);
            float damage=post.hp;locked=post;
            AskMove(4);TickQA(1,Vector2.up);
            Verify(placeSeal&&focusFoe==null&&Range(castPoint,pos)>1.7f,"direction places a paper seal despite lock");
            TickQA(30,default,false);
            Verify(sealPaper.Live&&post.hp==damage&&post.letter<=0&&
                   SegmentDistance(post.Feet,pos,sealPaper.at)<.7f,"seal intersects incoming path instead of marking target");
            Verify(!Intercept(post,post.Feet,-Ahead(yaw))&&sealPaper.Live,"seal leaves non-projectile alone");
            // The training stand supplies the impact receiver. Only for the
            // following two calls give its shot the same tag as a line archer.
            int oldId=post.site.id,shape=post.shape;
            try{
                post.site.id=1911;post.shape=2;
                Verify(Intercept(post,post.Feet,-Ahead(yaw))&&!sealPaper.Live&&post.letter>0,"seal catches first projectile");
                Verify(!Intercept(post,post.Feet,-Ahead(yaw)),"seal cannot catch twice");
            }finally{post.site.id=oldId;post.shape=shape;}
            CombatSetup(post,17,3);damage=post.hp;
            AskMove(4);TickQA(32,default,false);
            Verify(!placeSeal&&!sealPaper.Live&&post.hp<damage&&post.letter>0,"still cast directly marks a target");

            CombatSetup(post,15,3);
            Vector3 at=pos,front=Ahead(yaw),side=Vector3.Cross(Up,front);
            threadStart=Place(at,1.6f,.28f);
            wish=front;
            Vector3 free=ThreadEnd();pos=at+side*1.55f;
            Verify(Range(free,ThreadEnd())<.001f&&Range(at,free)>.5f&&Range(at,free)<=4.01f,
                "thread preview stays at first point after sidestep");
            wish=side;Vector3 end=ThreadEnd();
            TieThread();
            Verify(thread.Live&&Range(thread.at+thread.axis,end)<.001f&&Range(thread.at,at)<.001f,
                   "release follows preview movement direction");
            var blocker=new GameObject("QA thread obstacle"){layer=9};
            try{
                blocker.transform.position=at+front*1.05f+Up;
                blocker.AddComponent<BoxCollider>().size=new Vector3(.12f,3,.88f);
                Physics.SyncTransforms();
                pos=at;wish=front;threadStart=Place(at,1.6f,.28f);
                Vector3 clipped=ThreadEnd();TieThread();
                Verify(thread.Live&&Range(clipped,at)<.99f&&Range(clipped,thread.at+thread.axis)<.001f,
                       "thread preview and impact stop before a wall");
            }finally{blocker.SetActive(false);Destroy(blocker);Physics.SyncTransforms();}

            CombatSetup(post,18,3);
            AskMove(4);TickQA(48,default,false);
            Verify(rail.Live&&!railGift&&railBoost==0,"rail waits for another seat");
            AskSeat(1);TickQA(2);
            Verify(current!=18&&railGift&&Abs(railBoost-.8f)<.0001f&&Abs(TravelFactor-1.15f)<.0001f,
                   "first relay earns 0.8 s of 15 percent");
            float old=rush;rush=1;
            Verify(Abs(TravelFactor-1.17f)<.0001f,"race wind and rail do not stack");rush=old;
            TickQA(47,default,false);
            Verify(railBoost>.01f,"rail still boosts last step");
            TickQA(1);
            Verify(TravelFactor==1&&rail.Live,"rail expires in 48 steps without refreshing");
            TickQA(60,default,false);
            Verify(TravelFactor==1&&railGift,"same track cannot give a second boost");
            railBoost=.8f;ClearEffects();
            Verify(railBoost==0&&!rail.Live,"rail does not follow practice reset");
        }
        void VerifyRelayCases(Foe post)
        {
            CombatSetup(post,23);
            AskMove(4);TickQA(7);
            Verify(curtain.Live&&power[23]==40,"forming a curtain earns no charge");
            Picture("guard-curtain");
            TickQA(23,default,false);
            var front=Ahead(yaw);
            Verify(TrainingSweep(pos+front*1.6f,-front,3,1.8f,30)&&GuardReady&&power[23]==64&&hp[23]==Hero.hp,
                   "directional curtain counters once, rewards defense and skill");
            Verify(!TrainingSweep(pos+front*1.6f,-front,3,1.8f,30)&&hp[23]<Hero.hp,"no second curtain");
            CombatSetup(post,23);
            AskMove(4);TickQA(31,default,false);front=Ahead(yaw);
            Verify(!TrainingSweep(pos-front,front,3,1.8f,30)&&!GuardReady&&hp[23]<Hero.hp,"curtain rejects rear attack");
            CombatSetup(post,21);
            TickQA(31,default,false);AskMove(3);TickQA(8,default,false);front=Ahead(yaw);
            TrainingSweep(pos+front*1.6f,-front,3,1.8f,30);
            Verify(GuardReady&&act==3&&stunned<=0&&Abs(MaxLife(21)-hp[21]-1200f/113)<.001f,"hammer 60 percent brace");
            TickQA(15,default,false);
            Verify(fired&&post.hp<post.maxHp,"brace completes swing");
            CombatSetup(post,24,6);
            AskMove(4);TickQA(18);
            Verify(tetherActive&&SkillFollowup&&carry.magnitude>0,"rod anchored");
            AskMove(4);TickQA(1);
            Verify(!tetherActive&&carry.sqrMagnitude<.0001f&&coolE[24]>0,"second cast releases without recharging");
            CombatSetup(post,15);
            AskMove(4);TickQA(18);
            Verify(SkillFollowup,"tie prompt");
            AskMove(4);TickQA(1);
            Verify(!SkillFollowup&&thread.Live&&thread.axis.magnitude<=4.05f,"second cast ties once");
            var middle=thread.at+thread.axis*.5f;
            var normal=Vector3.Cross(Up,thread.axis).normalized;
            Verify(CrossThread(middle-normal,middle+normal,thread.at,thread.at+thread.axis)
                &&!CrossThread(thread.at+normal,thread.at+normal+thread.axis,thread.at,thread.at+thread.axis),"parallel route misses thread");
            CombatSetup(post,19);
            hp[19]-=20;AskMove(4);TickQA(31,default,false);front=Ahead(yaw);
            TrainingSweep(pos+front*1.6f,-front,3,1.8f,10);
            Verify(lampLife>0&&lampLife<24&&hp[19]==MaxLife(19)-12&&power[19]==56&&!GuardReady,"lamp first protection");
            TickQA(26,default,false);
            TrainingSweep(pos+front*1.6f,-front,3,1.8f,10);
            Verify(hp[19]==MaxLife(19)-12&&power[19]==56,"lamp does not repeat healing");
            CombatSetup(post,19);
            power[19]=100;hp[19]-=20;
            lamp=Place(pos,.17f,3);AskMove(5);TickQA(20,default,false);
            Verify(post.hp==post.maxHp&&hp[19]==MaxLife(19)-20&&power[19]==50&&coolQ[19]>0,
                   "lost anchor after commit costs charge, no heal or hit");
            CombatSetup(post,21);
            AskMove(4);TickQA(5);tapDash=true;TickQA(31,Vector2.right,false);
            Verify(post.hp==post.maxHp&&post.nail<=0&&coolE[21]>0&&power[21]==40,"dash cancels before contact");
            CombatSetup(post,22);
            power[22]=0;AskMove(5);TickQA(1);
            Verify(act<0&&coolQ[22]==0&&power[22]==0,"insufficient energy");
            Replenish(22,151);Verify(power[22]==100,"energy cap");
            AskSeat(1);TickQA(1);Verify(book.active==1,"legal seat");
            AskSeat(2);TickQA(38,default,false);
            Verify(book.active==1,"expired input cannot switch late");
            AskSeat(2);TickQA(1);Verify(book.active==2,"switch after team interval");
            hp[current]=.01f;immune=0;
            TrainingSweep(pos-front,front,3,2,32);
            Verify(book.active==3&&immune>=1.29f&&hp[book.party[2]]==0,"automatic relay on defeat");
            AskSeat(2);TickQA(1);
            Verify(book.active==3,"downed seat cannot be selected");
            VerifySkillPlacement(post);
            Debug.Log("TIDE QA relay / curtain direction, hammer, lamp, anchor, cancel, energy and handoff");
        }
    }
}
#endif
