using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        // These are rehearsals on the original terrain. Their four checkmarks
        // have no address, chapter, inventory or story-writing capability.
        enum TaskPoint { None,Window,InsideLatch,BraceRack,Foot,Sign,Stone,Rail,Pin,Cart,Return,
                         Bronze,WestKnot,EastKnot,Parcel,Web,Reel }
        enum Press { None,Window,Brick,Rail }
        struct Imprint
        {
            public Press anchor;
            public int actor;
            public Vector3 feet;
            public float angle;
        }
        const float HoldTime=.46f;
        static readonly string[] PracticeNames={"红屋扶窗","歪砖背面","铜盘桥","折返道"};
        Vector3 FootPad,PostSign,StoneTray,Brake,Cotter,Coupler,DropArm;
        void SamplePracticeGround(){
            FootPad=HomeValley.Point(5,-48.5f); PostSign=HomeValley.Point(5,-51.5f); StoneTray=HomeValley.Point(2.56f,-50);
            Brake=HomeValley.Point(7.35f,-46.12f); Cotter=HomeValley.Point(10.61f,-46.14f);
            Coupler=HomeValley.Point(7.35f,-50.51f); DropArm=HomeValley.Point(10.92f,-50.51f);
        }
        WorkshopScene school;
        Imprint pressing,trace;
        GameObject shadeBody;
        Press shadow;
        int handPartner,workTip=-1;
        float workHint,pressTime,sashLift,latchBlend,postLift,railWait,cartPlace;
        bool rackBrace,leverBrace,sillLatched,stoneBrace,brickRead,railMark,railWedge,railHook,railDone;
        bool WindowHeld=>leverBrace||shadow==Press.Window;
        bool BrickHeld=>stoneBrace||shadow==Press.Brick;
        bool RailHeld=>railWedge||shadow==Press.Rail;
        bool RailAnswer=>railMark&&railWait>=1.45f;
        static bool NextTo(Vector3 p,Vector3 dest,float reach,float height=.7f)
            =>Abs(p.y-dest.y)<height&&Flat(p-dest).sqrMagnitude<reach*reach;
        Vector3 PressAt(Press action)=>action==Press.Window?ValleyCraft.Outer:action==Press.Brick?FootPad:Brake;
        static float PressFace(Press action)=>action==Press.Window?Heading(-ValleyCraft.Out):180;
        Vector3 PracticePosition(int n)=>n==0?ValleyCraft.Outer:n==1?FootPad:n==2?Drum:Brake;
        void AddWorkshopPins()
        {
            for(int n=0;n<3;n++)pins.Add((PracticeNames[n],PracticePosition(n),34000+n));
        }
        void WorkshopLand()
        {
            if(school==null||!school.root){SamplePracticeGround();school=new WorkshopScene(this);}
            school.root.SetActive(true);ResetWorkshop();
            Physics.SyncTransforms();
        }
        void ResetWorkshop()
        {
            if(school==null||!school.root)return;
            ClearShadow();pressing=trace=default;pressTime=sashLift=latchBlend=postLift=railWait=cartPlace=workHint=0;
            rackBrace=leverBrace=sillLatched=stoneBrace=brickRead=railMark=railWedge=railHook=railDone=vaulting=false;
            workTip=-1;handPartner=-1;vaultBones.Clear();ResetDrill(false);school.Sync(this);
        }
        void WorkshopChoice(int n)
        {
            if(page!=Page.Play||field==null||Zone!=0||HearthOpen||raceOn||field.cast.Riding||vaulting)return;
            if(n==8){int id=ClosestFriend();if(id>=0)GreetFriend(id);return;}
            if(n==9){if(AtOriginal)ReadHere();return;}
            if(n==10){ResetDrill(true);return;}
            if(n<0||n>=PracticeNames.Length)return;
            SetPoint(PracticePosition(n),PracticeNames[n]);
            cameraYaw=Heading(mark-pos);cameraIdle=0;showControls=false;
        }
        void FinishedPractice(int n,string method)
        {
            bool first=(book.practice&(1<<n))==0;
            if(first){book.practice|=1<<n;Remember();}
            sound.Cue("victory");field.beacon.Pulse(pos+Up*.95f,Hero.Tint,1.12f);
            Announce(PracticeNames[n]+"  ·  "+(first?"完成":"再次完成"),2.1f);
            Note(method,3.2f);workTip=(n+1)%4;workHint=9;
            Debug.Log($"TIDE rehearsal {n} repeat={!first} actor={current} route={method}");
        }
        void ClearShadow()
        {
            if(shadeBody){shadeBody.SetActive(false);Destroy(shadeBody);}
            shadeBody=null;shadow=Press.None;
        }
        void Erase(Press which)
        {
            if(shadow==which)ClearShadow();
            if(trace.anchor==which)trace=default;
            if(pressing.anchor==which)pressing=default;
        }
        bool ByPrint(Press p)=>p!=Press.None&&grounded&&NextTo(pos,PressAt(p),p==Press.Window?1.17f:.99f);
        bool CanBorrow=>ByPrint(trace.anchor)&&!vaulting&&pressing.anchor==Press.None&&!InBattle&&!raceOn;
        void Borrow()
        {
            if(!CanBorrow||stunned>0||act>=0||evade>0)return;
            if(shadow==trace.anchor){
                ClearShadow();sound.Latch(1874,.88f);Note("影子松手了，可在原印上再借");return;
            }
            if(trace.anchor==Press.Rail&&!RailAnswer)return;
            if(shadow!=Press.None){
                Note("已有一处在受力，先回去松开它");return;
            }
            var card=roster.cards[trace.actor];
            // Sample the original rig once. No duplicate motor, hitbox,
            // animation controller or rewards are attached to this actor.
            var model=Resources.Load<GameObject>("Actors/"+card.id);
            shadeBody=Instantiate(model,trace.feet,Quaternion.Euler(0,trace.angle,0),school.root.transform);
            shadeBody.name="借影 · "+card.display;shadeBody.transform.localScale=Vector3.one*card.scale;
            var sample=new TidePose(shadeBody,card.id,true);
            for(int j=1;j<=28;j++)sample.Tick(Step,Vector3.zero,0,true,false,
                trace.anchor==Press.Brick?"":"Offer",j*Step,1.2f);
            TintImprint(shadeBody);
            shadow=trace.anchor;sound.Cue("discover");
            field.beacon.Pulse(trace.feet+Up*.13f,Aqua,1.03f);
            Note(shadow==Press.Window?"窗梁稳了，翻窗或走正门":shadow==Press.Brick?"门牌抬起来了":"闸板压住了，去接另一端",2);
        }
        void TintImprint(GameObject replica)
        {
            if(!replica||school==null||!school.echoMaterial)return;
            foreach(var r in replica.GetComponentsInChildren<Renderer>(true)){
                var mats=r.sharedMaterials;
                for(int i=0;i<mats.Length;i++)mats[i]=school.echoMaterial;
                r.sharedMaterials=mats;
                r.shadowCastingMode=UnityEngine.Rendering.ShadowCastingMode.Off;r.receiveShadows=false;
            }
        }
        void StartPress(Press which)
        {
            if(pressing.anchor!=Press.None||!ByPrint(which)||evade>0||stunned>0||!grounded)return;
            if(shadow!=Press.None&&shadow!=which){
                // A confirmed handover is a safe release. An unfinished
                // handover needs the player's explicit return to its anchor.
                if(shadow==Press.Window&&leverBrace||shadow==Press.Brick&&brickRead||shadow==Press.Rail&&railDone){
                    if(shadow==Press.Brick)stoneBrace=true;
                    Erase(shadow);
                }
                else {Note("先在上一处交接，或回到原印松手");return;}
            }
            pressing=new Imprint{anchor=which,actor=current,feet=pos,angle=PressFace(which)};
            pressTime=0;autoRun=false;velocity=Vector3.zero;pace=0;
            if(which!=Press.Brick)Emote("Offer",1.2f);
            sound.Latch(which==Press.Window?1874:1878,1.13f);
        }
        void FinishPress(float dt)
        {
            Press p=pressing.anchor;
            if(p==Press.None)return;
            if(!ByPrint(p)||current!=pressing.actor||Range(pos,pressing.feet)>.24f||act>=0||evade>0||stunned>0){
                pressing=default;pressTime=0;expressLeft=0;Note("受力中断，回原处再试",1.6f);return;
            }
            yaw=MoveTowardsAngle(yaw,pressing.angle,dt*625);
            pressTime+=dt;
            if(pressTime<HoldTime)return;
            trace=pressing;trace.feet=pos;pressing=default;
            sound.Latch(p==Press.Window?1874:1878,1.36f);
            field.beacon.Pulse(pos+Up*.08f,Honey,.78f);
            if(p==Press.Window)Note("掌印亮了，点借影让它接手。也可以去正门拿撑杆",4.4f);
        }
        void WorkshopTick(float dt)
        {
            if(school==null)return;
            workHint=Max(0,workHint-dt);
            if((pos-TableCenter).sqrMagnitude>32*32){
                if(pressing.anchor!=Press.None)pressing=default;
                if(drill)ResetDrill(false);
                if((shadow!=Press.None||trace.anchor!=Press.None)&&Range(pos,TableCenter)>49)ResetWorkshop();
                return;
            }
            if(railMark)railWait=Min(2,railWait+dt);
            if(railHook&&!RailHeld&&!railDone){railHook=false;Note("闸板松开了，车退回接头");}
            if(railHook||railDone)cartPlace=MoveTowards(cartPlace,1,dt*.53f);
            else cartPlace=MoveTowards(cartPlace,0,dt);
            FinishPress(dt);
            if(tapEcho&&!tapUse)Borrow();
            float collapse=sashLift;
            sashLift=MoveTowards(sashLift,WindowHeld||pressing.anchor==Press.Window||ByPrint(Press.Window)&&trace.anchor==Press.Window?1:0,dt*2.7f);
            if(collapse>.01f&&sashLift<=.01f)sound.Latch(1874,.83f);
            bool standing=ByPrint(Press.Brick)&&(pressing.anchor==Press.Brick||trace.anchor==Press.Brick);
            postLift=MoveTowards(postLift,BrickHeld||standing?1:0,dt*3.3f);
            latchBlend=MoveTowards(latchBlend,sillLatched?1:0,dt*3.1f);
            TickDrill(dt);school.Sync(this);
        }
        TaskPoint WorkshopContact()
        {
            if(InBattle||raceOn||!grounded||field.cast.Riding||vaulting||HearthOpen||Abs(pos.y-TableCenter.y)>2.8f)return TaskPoint.None;
            if(markedSite!=null&&AtOriginal)return TaskPoint.None;
            if(NextTo(pos,ValleyCraft.Outer,1.17f))return TaskPoint.Window;
            if(NextTo(pos,ValleyCraft.Inner,1.02f))return TaskPoint.InsideLatch;
            if(NextTo(pos,ValleyCraft.Book,1.11f)||NextTo(pos,ValleyCraft.Porch,1.16f))return TaskPoint.BraceRack;
            if(NextTo(pos,FootPad,.99f))return TaskPoint.Foot;
            if(NextTo(pos,PostSign,1.24f))return TaskPoint.Sign;
            if(NextTo(pos,StoneTray,1.19f))return TaskPoint.Stone;
            if(NextTo(pos,Brake,.99f))return TaskPoint.Rail;
            if(NextTo(pos,Cotter,1.17f))return TaskPoint.Pin;
            if(NextTo(pos,Coupler,1.2f))return TaskPoint.Cart;
            if(NextTo(pos,DropArm,1.22f))return TaskPoint.Return;
            return DrillContact();
        }
        string FieldAction()
        {
            var p=WorkshopContact();handPartner=-1;
            if(p!=TaskPoint.None){
                if(pressing.anchor!=Press.None)return "稳住";
                switch(p){
                    case TaskPoint.Window:return WindowHeld?"翻进红屋":rackBrace?"架起撑杆":trace.anchor==Press.Window?"借影扶窗":"扶起木窗";
                    case TaskPoint.InsideLatch:return sillLatched?"翻到窗外":WindowHeld||rackBrace?"扣紧窗销":"查看窗销";
                    case TaskPoint.BraceRack:return leverBrace?"收回窗撑":rackBrace?"放回撑杆":"取木撑杆";
                    case TaskPoint.Foot:return brickRead?"重摆歪砖":shadow==Press.Brick?"松开脚印":stoneBrace?"收回石楔":trace.anchor==Press.Brick?"借影":"踩住歪砖";
                    case TaskPoint.Sign:return brickRead?"重摆歪砖":BrickHeld?"读门牌背面":"查看门牌";
                    case TaskPoint.Stone:return stoneBrace?"撤下石楔":"推入石楔";
                    case TaskPoint.Rail:return railDone?"重排折返道":!railMark?"敲响双臂":!RailAnswer?"试压闸板":railWedge?"松止退销":shadow==Press.Rail?"松开闸板":trace.anchor==Press.Rail?"借影压闸":"压住闸板";
                    case TaskPoint.Pin:return railWedge?"松止退销":"拉止退销";
                    case TaskPoint.Cart:return railHook?"检查联轴":"接上回程臂";
                    case TaskPoint.Return:return railDone?"重排折返道":"收下修车件";
                    default:return DrillVerb(p);
                }
            }
            if(RidgeVerb!=null)return RidgeVerb;
            int resident=ClosestFriend();
            if(resident>=0&&!atTable&&markedSite==null&&nearby==null&&nearFoe==null){
                handPartner=resident;return "招呼  ·  "+OldFriends[resident];
            }
            return null;
        }
        bool UseFieldAction()
        {
            if(pressing.anchor!=Press.None||tapDash||evade>0||stunned>0)return true;
            var p=WorkshopContact();
            if(p==TaskPoint.None){
                if(RidgeUse())return true;
                if(handPartner<0)return false;
                GreetFriend(handPartner);return true;
            }
            if((int)p>=(int)TaskPoint.Bronze)return UseDrill(p);
            if(p==TaskPoint.Window){
                if(WindowHeld)BeginVault(true);
                else if(rackBrace){leverBrace=true;sillLatched=rackBrace=false;sound.Latch(1874);Note("木撑托住了窗。翻进去，或走正门到窗内扣销");}
                else if(trace.anchor==Press.Window)Borrow();else StartPress(Press.Window);
                return true;
            }
            if(p==TaskPoint.InsideLatch){
                if(sillLatched)BeginVault(false);
                else if(WindowHeld||rackBrace){
                    sillLatched=leverBrace=true;rackBrace=false;Erase(Press.Window);sound.Latch(1874);
                    FinishedPractice(0,"窗销扣好了。松开手，风也吹不落窗扇了");
                }else Note("拉不动。门边或书架旁有木撑杆");
                return true;
            }
            if(p==TaskPoint.BraceRack){
                if(leverBrace){sillLatched=leverBrace=rackBrace=false;Erase(Press.Window);Note("窗扇重新落下了");}
                else {rackBrace=!rackBrace;Note(rackBrace?"到窗内或窗外的铜色卡槽架起它":"撑杆放回架上了");}
                sound.Latch(1874);Emote("Offer",.86f);return true;
            }
            if(p==TaskPoint.Foot&&brickRead||p==TaskPoint.Sign&&brickRead){
                stoneBrace=brickRead=false;Erase(Press.Brick);Note("歪砖归位");return true;
            }
            if(p==TaskPoint.Stone||p==TaskPoint.Foot&&stoneBrace){
                stoneBrace=!stoneBrace;if(stoneBrace)Erase(Press.Brick);
                sound.Latch(1878,.83f);Emote("Offer",1);return true;
            }
            if(p==TaskPoint.Foot){
                if(trace.anchor==Press.Brick)Borrow();else StartPress(Press.Brick);return true;
            }
            if(p==TaskPoint.Sign){
                if(!BrickHeld||postLift<.89f){Note("牌子又落入槽里了。砖面上有一双脚印");return true;}
                brickRead=true;FinishedPractice(1,stoneBrace?"石楔卡住了砖，背面刻着一对小爪印":"两双脚印，一对小爪印");
                return true;
            }
            if((p==TaskPoint.Rail||p==TaskPoint.Return)&&railDone){
                Erase(Press.Rail);railDone=railMark=railHook=railWedge=false;railWait=0;Note("回程臂已放回起始端");return true;
            }
            if(!railMark){
                if(p!=TaskPoint.Rail){Note("先敲响黄铜双臂");return true;}
                railMark=true;railWait=0;Note("第一下是回声。等空拍，再认双纹灯",2.18f);sound.Latch(1878,.84f);return true;
            }
            if(!RailAnswer){
                sound.Latch(1874);Note("只有一盏亮，空杆滑回了");return true;
            }
            if(p==TaskPoint.Pin||p==TaskPoint.Rail&&railWedge){
                railWedge=!railWedge;if(railWedge)Erase(Press.Rail);sound.Latch(1878);return true;
            }
            if(p==TaskPoint.Rail){
                if(trace.anchor==Press.Rail)Borrow();else StartPress(Press.Rail);return true;
            }
            if(p==TaskPoint.Cart){
                if(!RailHeld)Note("轨道没接上，闸板还在弹起");
                else {railHook=true;sound.Latch(1911);Note("沿着铜轨，到东侧接车");}return true;
            }
            if(!RailHeld||!railHook||cartPlace<.99f)Note("等车完全停靠再收件");
            else if(!railDone){
                railDone=true;FinishedPractice(3,railWedge?"止退销稳住了双臂":"借影压住了闸板");
                Erase(Press.Rail);railWedge=false;
            }
            return true;
        }
    }
}
