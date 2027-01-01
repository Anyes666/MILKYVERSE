using UnityEngine;
using static UnityEngine.Mathf;
namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        bool PracticeNearby=>Zone==0&&school!=null&&!InBattle&&!raceOn&&!field.cast.Riding&&
            Range(pos,TableCenter)<24;
        static readonly string[] RetryWind={"前方","右前","右侧","右后","后方","左后","左侧","左前"};
        bool GuideRetry=>trial!=null&&trial.RetryHint&&Range(trial.room.RetryFlag,pos)>2.4f;
        void ReservePracticeHud()
        {
            if(field.cast.Riding)return;
            if(TrialActive||drill||Inside&&Range(pos,Area.spawn)<9||PracticeNearby)
                busyTags.Add(new Rect(FitPart(PracticeBox,HudId.Task).position-Vector2.one*7,new Vector2(440,GuideRetry?188:Inside&&!TrialActive?111:144)*(.01f*GridItem(HudId.Task).size)));
            if(GuardReady||GuardLock>0)ReservePart(HudId.Brace,BraceBox);
            if(TrialEchoAvailable||Zone==0&&CanBorrow)ReservePart(HudId.Echo,EchoBox);
        }
        void WorkshopTags()
        {
            if(!PracticeNearby||vaulting)return;
            void Label(Vector3 p,string name,float reach,bool active=false,float lift=1.43f)
            {
                float d=Range(pos,p);if(d>reach||d<.97f)return;
                Tag(p+Up*lift,name,active?Aqua:Honey,16,active?"check":"");
            }
            if(drill){
                if((knots&1)==0)Label(KnotA,"近岸扣",16);
                if((knots&2)==0)Label(KnotB,"远岸扣",16);
                if(knots==3)Label(Package,"邮包入箱",16,true,1.65f);
                if(!drillReel)Label(ReelAt,"桩索与护臂",6.1f);
                return;
            }
            if(Range(pos,ValleyCraft.Inner)<2.97f||Range(pos,ValleyCraft.Book)<2.9f){
                Label(ValleyCraft.Book,"窗边书架",4.5f);
                Label(ValleyCraft.Inner,sillLatched?"窗销已扣":"窗销",4.6f,sillLatched,1.56f);
            }else{
                Label(ValleyCraft.Outer,WindowHeld?"窗扇已托起":"迎溪窗",15,WindowHeld,1.66f);
                Label(ValleyCraft.Porch,"正门木撑",6.4f,rackBrace);
            }
            if(Range(pos,FootPad)<4.7f||Range(pos,PostSign)<3.4f){
                Label(FootPad,"歪砖",6,BrickHeld,.87f);Label(PostSign,"门牌",6,brickRead,1.55f);
                Label(StoneTray,"石楔",4.45f,stoneBrace,.87f);
            }
            if(Range(pos,Brake)<4.5f||Range(pos,Coupler)<4.8f){
                Label(Brake,"双纹闸板",6,RailHeld,1.72f);Label(Cotter,"止退销",5.2f,railWedge);
                Label(Coupler,"回程臂",6,railHook,1.06f);Label(DropArm,"收件臂",6,railDone,1.06f);
            }
            Label(Drum,"铜盘桥",10.95f,false,1.07f);
        }
        void PracticeHud()
        {
            if(!hudEditing&&(field.cast.Riding||vaulting))return;
            using(HudPart(HudId.Task,PracticeBox)){
                if(hudEditing)Button(PracticeBox,"任务与练习",Key.Sketch,0,"bird",false,18);
                else PracticeDetails();
            }
            if(hudEditing||TrialEchoAvailable||PracticeNearby&&CanBorrow){
                bool unlock=!hudEditing&&(Inside?TrialEchoHeld:shadow==trace.anchor);
                string text=unlock?"松开借影":"借影";
                using(HudPart(HudId.Echo,EchoBox))
                    Button(EchoBox,(thumb?"":"R  ")+text,Key.Echo,0,"bird",!unlock,18);
            }
            if(hudEditing||GuardReady||GuardLock>.05f){
                using var part=HudPart(HudId.Brace,BraceBox);
                float x=BraceBox.center.x,y=BraceBox.center.y;
                if(hudEditing||GuardReady){
                    string label=hudEditing?"守印":(GuardArmed?"已守":"守印")+" "+GuardLeft.ToString("0.0");
                    Button(Mid(x,y,156,54),(thumb?"":"G  ")+label,Key.Brace,0,"shield",GuardArmed,17);
                    Fill(Mid(x,y+31,138,5),hudEditing?1:GuardLeft/3,Aqua);
                }else Center(x,y,"守印  "+CeilToInt(GuardLock)+" 秒",18,Mist,true);
            }
        }
        void PracticeDetails()
        {
            bool near=PracticeNearby;
            float left=24,top=PracticeTop;
            string title=null,guide=null,stats=null;
            float gauge=-1;
            if(TrialActive){
                title=TrialTitle;guide=TrialGuide;stats=TrialStats;
            }else if(Inside&&!InBattle&&!raceOn&&Range(pos,Area.spawn)<8.3f&&!tracked){
                title=Portal[gate]+"  ·  四条练习路线";
                guide="走近练习牌，点交互入场。随时从左上角离开。";
            }else if(drill){
                title="铜盘桥   ·   活扣  "+((knots&1)+(knots>>1))+" / 2";
                stats=webbing?"蛛网缠身":knots==3?"交件":"护送邮包";
                guide=webbing?"点一下挣脱，等网丝松开再走":
                    knots==3?"到西岸红色信箱，交付邮包":
                    GuardReady&&!GuardArmed?"点守印，再去拆扣。印只会留在原地":
                    WaveLive?drillRound==0?"横扫将至，闪过红杠或去两侧绿板":"跟扫沿双红线打来，当心脚下的网":
                    "趁收势拆扣。桥的两边都有绿板可以绕行";
                if(WaveLive)gauge=Clamp01(waveTime/TellDuration);
            }else if(near){
                var p=WorkshopContact();
                if(pressing.anchor!=Press.None){
                    title=pressing.anchor==Press.Window?"扶住窗梁":pressing.anchor==Press.Brick?"压住砖面":"闸板受力";
                    gauge=Clamp01(pressTime/HoldTime);guide="站稳，等印纹亮起";
                }else if(p==TaskPoint.Window||p==TaskPoint.BraceRack||p==TaskPoint.InsideLatch||shadow==Press.Window&&Range(pos,ValleyCraft.Outer)<6){
                    title="迎溪窗   ·   "+(sillLatched?"已扣窗销":leverBrace?"木撑托住了窗":WindowHeld?"影子接手":rackBrace?"木撑在手":"沿着掌印");
                    guide=sillLatched?"可翻窗，也能从正门出入。收回木撑可再练":
                        p==TaskPoint.InsideLatch&&(rackBrace||WindowHeld)?"扣紧窗销，松手后窗扇就不会落下":
                        WindowHeld?"从窗外翻入，或走正门到窗内扣销":
                        rackBrace?"把木撑架进窗口的铜槽":
                        trace.anchor==Press.Window?"在原印借影，再翻过窗台":"扶起木窗，看看窗框上留下了什么";
                }else if((p==TaskPoint.Foot||p==TaskPoint.Sign||p==TaskPoint.Stone||shadow==Press.Brick)&&Range(pos,FootPad)<4.4f){
                    title="歪砖背面   ·   "+(brickRead?"已读":postLift>.84f?"门牌升起":"门牌落下");
                    guide=brickRead?"印痕留在了门牌背面，可把歪砖摆回去":"走到另一端，看看门牌背后刻了什么";
                }else if((p==TaskPoint.Rail||p==TaskPoint.Cart||p==TaskPoint.Pin||p==TaskPoint.Return||railMark)&&Range(pos,Coupler)<6.1f){
                    title="折返道   ·   "+(railDone?"已收件":railHook?"回程":RailAnswer?"双纹到齐":railMark?"等第二声":"轻敲试音");
                    guide=railDone?"轻触闸板可重排":railHook?"到铜轨另一头接车":RailHeld?"去轨道西头接上回程臂":
                        RailAnswer?"让闸板保持压下，才能扣住回程的车":
                        "先敲响双臂。单纹是回声，等双纹再压闸";
                    if(railHook&&!railDone)gauge=cartPlace;
                }else if(!tracked&&(atTable||workHint>0||Range(pos,Area.spawn)<4.3f)){
                    int n=workHint>0?workTip:0;
                    if(workHint<=0)while(n<4&&(book.practice&(1<<n))!=0)n++;
                    if(n<4){
                        string prompt=n==0&&(book.practice&1)==0?"去红屋  ·  固定窗扇":"去练习  ·  "+PracticeNames[n];
                        Button(Box(left,top,243,55),prompt,Key.Sketch,n,"bird",false,18);
                    }
                }
                if(markedSite==null&&AtOriginal&&!atTable&&!string.IsNullOrEmpty(goName)&&
                    (p!=TaskPoint.None||handPartner>=0))
                    Button(Box(left,top+121,252,51),"行记  ·  "+SiteName(closest),Key.Sketch,9,"",false,16);
            }
            if(!string.IsNullOrEmpty(title)){
                float width=426;
                float ht=string.IsNullOrEmpty(stats)?98:123;
                var info=Box(left,top,width,ht);
                ColorRect(info,Dark(.76f),15);
                ColorRect(Box(left+2,top+14,4,ht-28),drill&&WaveLive?Salmon:Aqua,2);
                Txt(Box(left+18,top+7,width-30,29),title,19,Honey,TextAnchor.MiddleLeft);
                Txt(Box(left+18,top+36,width-30,49),guide??"",17,Milk,TextAnchor.MiddleLeft,false,true);
                if(!string.IsNullOrEmpty(stats))
                    Txt(Box(left+18,top+84,width-30,25),stats,16,drill&&WaveLive?Salmon:Aqua,TextAnchor.MiddleLeft);
                if(gauge>=0)Fill(Box(left+18,top+ht-11,width-36,5),gauge,drill?Salmon:Aqua);
            }
            if(GuideRetry){
                var target=trial.room.RetryFlag;
                float delta=DeltaAngle(camYaw,Heading(target-pos));
                string direction=RetryWind[RoundToInt(delta/45f)&7];
                string distance=CeilToInt(Range(pos,target))+" 米";
                ColorRect(Box(left,top+130,295,46),Dark(.84f),13);
                Glyph(left+26,top+153,31,"compass",Honey,delta-40);
                Left(left+50,top+153,"重试红旗  ·  "+direction+"  "+distance,17,Honey);
            }
            if(drill)Button(Box(25,top+133,156,48),"结束练习",Key.Sketch,10,"close",false,17);
        }
    }
}
