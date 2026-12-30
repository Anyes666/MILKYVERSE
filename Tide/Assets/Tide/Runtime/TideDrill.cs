using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        const float Deck=1.06f;
        static Vector3 OnBridge(float x,float z=0)=>HomeValley.Offset+new Vector3(x,Deck,-47+z);
        static Vector3 Drum=>OnBridge(-3.1f);
        static Vector3 KnotA=>OnBridge(-6.24f,1.12f);
        static Vector3 KnotB=>OnBridge(-10.34f,-1.12f);
        static Vector3 WebAt=>OnBridge(-8.36f);
        static Vector3 Package=>OnBridge(-14.23f);
        static Vector3 ReelAt=>OnBridge(-4.35f,-2.04f);
        bool drill,webbing,drillReel,drillWise,drillOuter,drillGuard,drillBait,drillShield;
        int knots,drillRound,drillSwitch,drillSeat;
        float waveTime,waveLane,breakFree,drillRest,webWait;
        Vector3 netAnchor;
        bool TrainingBattle=>drill;
        float TellDuration=>drillRound==0?1.22f:1.05f;
        bool WaveLive=>drill&&knots!=3&&drillRest<=0;
        float SweepZ=>Drum.z+waveLane;
        Vector3 SweepFrom=>OnBridge(-12.78f,waveLane);
        const float SweepReach=10.86f,SweepWidth=2.18f;
        void ResetDrill(bool feedback)
        {
            if(drill||feedback)ResetGuard();
            if(webbing)controlLock=0;
            webbing=drill=drillReel=drillWise=drillOuter=drillGuard=drillBait=drillShield=false;
            knots=drillRound=drillSwitch=0;waveTime=waveLane=breakFree=drillRest=webWait=0;
            if(feedback){Note("铜盘复位，走到桥头可再试");school?.DrillView(this);}
        }
        void BeginDrill()
        {
            ResetDrill(false);ResetGuard();drill=true;drillSeat=current;autoRun=false;
            for(int i=0;i<4;i++){int id=book.party[i];hp[id]=Max(hp[id],MaxLife(id)*.5f);}
            yaw=cameraYaw=-90;cameraTilt=18;cameraIdle=0;runFuel=100;waveLane=0;
            waveTime=-.40f;drillRest=0;
            Announce("铜盘桥  ·  护送邮包",1.5f);Note("两道红杠之间会被横扫。避开它，拆开两枚金扣",3.2f);
            sound.Cue("gadget");school?.DrillView(this);
        }
        void TickDrill(float dt)
        {
            if(!drill)return;
            if(Range(pos,WebAt)>11||InBattle||raceOn){ResetDrill(true);return;}
            if(pos.y<Drum.y-1.01f){
                // Preserve both released knots after a fall. The parcel has its
                // own cradle. Dying, quitting and restarting are independent.
                var shelf=knots==3?Package+Vector3.right*1.2f:Drum;
                if(Landing(shelf,out var back)){
                    ResetPlace(back,-90);
                    webbing=false;webWait=1;drillRest=1.7f;waveTime=0;ResetGuard();
                    Note("邮包回到了架上，已经拆开的扣还在");
                }
                return;
            }
            if(current!=drillSeat){
                drillSwitch++;drillSeat=current;
                Debug.Log($"TIDE bronze swap actor={current} seal={GuardReady} attacking={WaveLive} knots={knots} gap={Abs(pos.z-SweepZ):F2}");
            }
            if(Abs(pos.z-Drum.z)>1.87f&&pos.x<KnotA.x+.55f&&pos.x>Package.x&&grounded)drillOuter=true;
            webWait=Max(0,webWait-dt);
            if(grounded&&NextTo(pos,WebAt,.71f)&&webWait<=0&&knots!=3&&!webbing&&evade<=0){
                netAnchor=pos;webbing=true;breakFree=0;velocity=Vector3.zero;
                Note("踩到蛛网了，按一次挣脱",1.6f);sound.Latch(1865,.84f);
            }
            if(webbing){
                pos=netAnchor;controlLock=.12f;velocity=Vector3.zero;grounded=true;vertical=0;gliding=false;evade=0;
                if(breakFree>0){
                    breakFree-=dt;
                    if(breakFree<=0){webbing=false;controlLock=0;webWait=3.1f;field.beacon.Pulse(pos+Up*.12f,Milk,.96f);}
                }
            }
            if(knots==3)return;
            if(drillRest>0){
                drillRest-=dt;
                if(drillRest>0)return;
                waveLane=drillRound==0?0:Clamp(pos.z-Drum.z,-1.48f,1.48f);waveTime=0;
                sound.Latch(1878,drillRound==0?.84f:1.18f);
            }
            waveTime+=dt;
            if(waveTime<TellDuration)return;
            bool hadGuard=GuardArmed;
            bool protectedHit=TrainingSweep(SweepFrom,Vector3.right,SweepReach,SweepWidth,11);
            if(hadGuard&&!GuardReady&&GuardLock>0&&protectedHit)drillGuard=true;
            if(protectedHit)drillShield=true;
            if(Abs(waveLane)>1.21f&&!Lane(SweepFrom,Vector3.right,SweepReach,SweepWidth,pos))drillBait=true;
            Debug.Log($"TIDE bronze strike sweep={drillRound} block={protectedHit} armed={hadGuard} spent={hadGuard&&!GuardReady} x={pos.x-Drum.x:F2} z={pos.z-SweepZ:F2}");
            if(page!=Page.Play){ResetDrill(false);return;}
            sound.Latch(1878,.87f);
            drillRest=drillRound==0?.62f:2.91f;
            drillRound=1-drillRound;waveTime=0;
        }
        TaskPoint DrillContact()
        {
            if(webbing)return TaskPoint.Web;
            if(NextTo(pos,Drum,1.32f))return TaskPoint.Bronze;
            if(!drill)return TaskPoint.None;
            if(NextTo(pos,KnotA,1.36f)&&(knots&1)==0)return TaskPoint.EastKnot;
            if(NextTo(pos,KnotB,1.36f)&&(knots&2)==0)return TaskPoint.WestKnot;
            if(NextTo(pos,Package,1.41f))return TaskPoint.Parcel;
            if(NextTo(pos,ReelAt,1.29f))return TaskPoint.Reel;
            return TaskPoint.None;
        }
        string DrillVerb(TaskPoint p)
        {
            switch(p){
                case TaskPoint.Web:return breakFree>0?"松网中":"挣脱蛛网";
                case TaskPoint.EastKnot:return "拆开近岸扣";
                case TaskPoint.WestKnot:return "拆开远岸扣";
                case TaskPoint.Parcel:return knots==3?"邮包入箱":"查看信箱";
                case TaskPoint.Reel:return current==22?"纸燕探斜路":current==24?"牵引外桩":current==21?"星钉卡盘":current==23?"架起缓冲臂":"摇动护臂";
                default:return drill?"收起练习盘":"铜盘桥  ·  试手";
            }
        }
        bool UseDrill(TaskPoint p)
        {
            if(p==TaskPoint.Bronze){
                if(drill)ResetDrill(true);else BeginDrill();
            }else if(p==TaskPoint.Web){
                if(breakFree<=0){breakFree=.6f;sound.Latch(1865);Emote("Offer",.6f);}
            }else if(p==TaskPoint.EastKnot||p==TaskPoint.WestKnot){
                knots|=p==TaskPoint.EastKnot?1:2;Emote("Knock",.53f);
                sound.Latch(1878,knots==3?1.32f:1.13f);
                if(knots==3){webbing=false;controlLock=0;Note("两扣已解，去对岸红信箱交件");}
                else Note("另一枚扣在桥的另一侧");
            }else if(p==TaskPoint.Reel){
                if(drillReel){Note("这趟已用过护臂，仍可从两侧绕行");return true;}
                drillReel=true;Emote("Offer",.63f);
                if(current==22){
                    drillWise=true;Note("纸燕照亮了斜路。跟着连起的灯芯走");
                }else if(current==24){
                    // Real horizontal impulse, still subject to the motor and walls.
                    var direction=Flat(OnBridge(-9.2f,-2.14f)-pos).normalized;
                    rolling=direction;evade=.34f;immune=.31f;webWait=1;Note("绛梨沿桩索越过了蛛网");
                }else {
                    drillRest=current==21?4.1f:current==23?3.72f:2.46f;waveTime=0;
                    Note("护臂架住铜盘，抓住空当");
                }
                sound.Latch(1911,.89f);
            }else if(p==TaskPoint.Parcel){
                if(knots!=3){Note("箱口还缠着活扣，左右各有一枚");return true;}
                string route=drillGuard?"守印截扫":drillWise?"纸燕斜路":drillReel?"护臂与外桩":
                    drillBait?"引扫转向":drillOuter?"侧沿绕行":drillShield?"正面挡扫":"等扫回收";
                FinishedPractice(2,route+"  ·  两扣已解，邮包入箱");
                Debug.Log($"TIDE bronze delivered swaps={drillSwitch} method={route} side={drillOuter} bait={drillBait} guard={drillGuard}");
                ResetDrill(false);
            }
            return true;
        }
    }
}
