using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        // Local meals never write to the 48-station story. The original
        // adventure is only opened explicitly, with its own return ticket.
        enum HearthState { Away, Approach, Sitting, Sharing, Leaving }
        HearthState supper;
        bool HearthOpen=>supper!=HearthState.Away;
        float supperClock, seatBlend, visitClock, settleYaw;
        float HearthWeight=>SmoothStep(0,1,seatBlend);
        int companion=-1, memoryPage=-1, tableBeat;
        string tableLine="",tableTitle="";
        Vector3 stoolAt,across;
        GameObject stool;
        readonly CampFriend[] neighbours=new CampFriend[12];
        readonly Dictionary<string,Transform> seatRig=new Dictionary<string,Transform>();
        static readonly Quaternion TableTurn=Quaternion.Euler(0,-.16f*Rad2Deg,0);
        // Texts from the old household props in valley/src/supper.ts.
        // These are read-only exhibitions, never evidence of unlocking a prop.
        static readonly string[] TableObjects={"一小截红绳","一个瓷耳朵","最小的一双筷子","铜补丁的拓片"};
        static readonly int[] Speakers={1,2,0,3};
        static readonly string[] OldWords={
            "这是桥上的结。涨水那天我剪开邮袋，拿绳子把咱们四个拴在一起。",
            "你看，碗的把手。那晚我紧紧抱住它，以为自己坐在船里。",
            "他说，筷子再短也够给你夹最后一颗丸子。啊……我那时只有这么高。",
            "补了五针。四个小手印，最底下还有一只很大的。"};
        static readonly string[] OldFriends={"奶蛙","阿鼠","奶蛋","阿班","绯灯","泠汐","逐羽","栗芽枝","汀半弦","霜绒扣","砂砾","月眠"};
        static readonly string[] Greetings={
            "这碗给你。先吹一吹，里面那颗丸子可烫了。","有封没写地址的信？放在桌角，我替你看着。",
            "你听，轻轻碰一下，这个碗会唱两声。","我把桌脚垫好了。你来试试，还晃吗？",
            "风大的时候，灯笼要往身后藏一藏。","你走过的那块石头，水下还有一级。","追纸燕得先看旗子，迎风那边反而飞得高。",
            "我留了几颗最甜的栗子，回去一起剥吧。","手腕放松些，弦自己就会响。","小路有点滑，把步子放短一点。","听见空响了吗？这片瓦最薄，轻轻敲。","在这里停一会儿，天上的灯会慢慢多起来。"};

        sealed class CampFriend
        {
            public Vector3 home,spot;
            public float angle,age,wait;
            public GameObject model;
            public TidePose actor;
            public string gesture;
        }

        void HearthLand()
        {
            if(stool)return;
            foreach(var address in Area.valley.data.sites){
                if(address.kind!="bond"||address.number<0||address.number>=12)continue;
                int id=address.number;
                Vector3 v=address.Point;
                // Keep the original post, including a colocated mist window, clear.
                for(int j=0;j<16;j++){
                    if(!Landing(v+Ahead(60+22.5f*j)*1.09f,out var safe))continue;
                    v=safe;break;
                }
                neighbours[id]=new CampFriend{home=v,spot=v,angle=Heading(address.Point-v),age=id*.29f};
            }
            stool=Child("溪边长桌 · 藤编小凳",field.root.transform);
            var art=new TideArt(new TideLayout(Shore.Pier,stool.transform));
            Color nut=TideArt.C("8b4e36"),amber=TideArt.C("e39958"),cloth=TideArt.C("37a69b");
            for(int i=0;i<4;i++){
                Vector3 d=Ahead(i*90+45);
                art.Rod(d*.265f-Up*.016f,d*.204f+Up*.39f,.035f,.039f,nut);
                art.Rod(d*.253f+Up*.079f,d*.247f+Up*.107f,.037f,.037f,amber);
                art.Beam(d*.241f+Up*.151f,Ahead((i+1)*90+45)*.241f+Up*.151f,.035f,.035f,nut);
            }
            art.Rod(Up*.365f,Up*.409f,.29f,.313f,nut,24);
            art.Rod(Up*.409f,Up*.437f,.313f,.306f,amber,24);
            art.Rod(Up*.437f,Up*.472f,.296f,.28f,cloth,24);
            for(int i=0;i<24;i++){
                var axis=Ahead(15*i);
                art.Beam(axis*.307f+Up*.415f,Ahead(15*i+6)*.294f+Up*.451f,.013f,.014f,Milk);
            }
            // Rolled edge and stitched band make the stool readable at a low camera angle.
            art.Finish();stool.SetActive(false);
            MakeTablePieces(art);
        }
        
        void LocateFriend(int id, Vector3 goal)
        {
            var f=neighbours[id];
            if(!f.model){
                var card=roster.cards[id];
                var asset=Resources.Load<GameObject>("Actors/"+card.id);
                f.model=Instantiate(asset,goal,Quaternion.Euler(0,f.angle,0),hub.root.transform);
                f.model.name="街坊 · "+card.display;
                f.model.transform.localScale=Vector3.one*card.scale;
                f.actor=new TidePose(f.model,card.id,true);
            }
            if(!f.model.activeSelf){f.model.SetActive(true);f.actor.Snap();}
            if((f.spot-goal).sqrMagnitude>1.3f*1.3f)f.actor.Snap();
            f.spot=goal;
        }
        int ClosestFriend()
        {
            if(Zone!=0||InBattle||raceOn||!grounded||atTable||HearthOpen)return -1;
            int found=-1;
            float best=1.64f*1.64f;
            for(int i=0;i<neighbours.Length;i++){
                var f=neighbours[i];if(f==null||!f.model||!f.model.activeSelf)continue;
                var d=(f.home-pos).sqrMagnitude;
                if(d<best){found=i;best=d;}
            }
            return found;
        }
        void HearthTags()
        {
            if(raceOn||HearthOpen)return;
            for(int i=0;i<neighbours.Length;i++){
                var n=neighbours[i];
                if(n==null||!n.model||!n.model.activeSelf||Range(pos,n.home)>8.35f)continue;
                Tag(n.home+Up*(roster.cards[i].height+.22f),OldFriends[i],(book.hosts&(1<<i))!=0?Aqua:Milk,17);
            }
        }
        void TickFriends(float dt)
        {
            // Residents use their own rigs. At most one new visitor is streamed per tick.
            bool loaded=false;
            bool sitting=supper==HearthState.Sitting||supper==HearthState.Sharing;
            for(int i=0;i<neighbours.Length;i++){
                int id=sitting&&companion>=0?(companion+i)%12:i;
                var f=neighbours[id];if(f==null)continue;
                bool guest=sitting&&companion==id;
                float sq=(pos-f.home).sqrMagnitude;
                if(!guest&&(sq>810||sitting&&sq>38)){
                    if(f.model&&f.model.activeSelf)f.model.SetActive(false);
                    continue;
                }
                if(!f.model&&(!guest&&sq>440||loaded))continue;
                if(!f.model)loaded=true;
                var oldSpot=f.spot;
                if(guest)guestStep=MoveTowards(guestStep,1,dt*1.44f);
                LocateFriend(id,guest?Vector3.Lerp(guestStart,across,SmoothStep(0,1,guestStep)):f.home);
                var stride=guest&&guestStep<1&&dt>0?Vector3.ClampMagnitude(Flat(f.spot-oldSpot)/dt,2.15f):Vector3.zero;
                f.age+=dt;
                bool close=guest||sq<33;
                var turnTo=guest?TableCenter:close?pos:TableCenter+(f.spot-TableCenter)*.58f;
                float face=Heading(turnTo-f.spot);
                if(guest)f.angle=face;
                var last=f.angle;f.angle=MoveTowardsAngle(last,face,dt*142);
                f.model.transform.SetPositionAndRotation(f.spot,Quaternion.Euler(0,f.angle,0));
                // Drive nearby motion at rule rate. Distant idles update at 15 Hz.
                float span=guest&&supper==HearthState.Sharing?1.94f:1.55f;
                f.wait-=dt;
                if(!close&&f.wait<0&&((int)(worldTime*60)+id)%4!=0)continue;
                string gesture=f.wait>0&&stride.sqrMagnitude<.004f?f.gesture:"";
                f.actor.Tick(close||f.wait>0?dt:dt*4,stride,DeltaAngle(last,f.angle),true,false,
                    gesture,gesture==""?f.age:Max(0,span-f.wait),span);
            }
        }
        void GreetFriend(int id)
        {
            var f=neighbours[id];yaw=Heading(f.spot-pos);f.gesture="Welcome";f.wait=1.55f;
            Emote("Greet",1.5f);sound.Cue("discover");
            Note(OldFriends[id]+"　"+Greetings[id],4);
            if((book.hosts&(1<<id))==0){book.hosts|=1<<id;Remember();}
        }

        bool Chair(out Vector3 chair,out Vector3 other)
        {
            float best=float.PositiveInfinity;
            chair=other=default;
            for(int i=0;i<8;i++){
                int side=i%2==0?-1:1;
                Vector3 a=TableTurn*new Vector3(i%4<2?-.47f:.55f,0,side*(i<4?1.27f:1.48f));
                if(!Landing(TableCenter+a,out var here)||!Landing(TableCenter-a,out var there))continue;
                float dist=Range(pos,here);
                if(dist>=best||Physics.Linecast(pos+Up*.54f,here+Up*.54f,Walls))continue;
                best=dist;chair=here;other=there;
            }
            return best<10;
        }
        void OpenHearth()
        {
            if(Zone!=0||!atTable||HearthOpen||raceOn||!grounded||InBattle||act>=0)return;
            if(!Chair(out stoolAt,out across)){Note("绕到长桌的长边再坐下吧");return;}
            supper=HearthState.Approach;supperClock=seatBlend=0;visitClock=0;memoryPage=-1;
            settleYaw=Heading(TableCenter-stoolAt);tableBeat=0;companion=-1;
            showControls=false;Guard();delayNote=delayBanner=0;
            stool.transform.SetPositionAndRotation(stoolAt,Quaternion.Euler(0,settleYaw,0));
            stool.SetActive(true);
            // The walk to the chair uses the real capsule, slope and stride. No scene switch.
        }
        bool HearthStep(float dt)
        {
            TickFriends(dt);
            if(!HearthOpen)return false;
            supperClock+=dt;visitClock+=dt;handClock+=dt;
            if(supper==HearthState.Approach){
                var delta=Flat(stoolAt-pos);
                if(delta.magnitude>.108f){
                    var step=Slide(pos,Vector3.ClampMagnitude(delta,dt*2.63f));
                    if(!Ground(step,.45f,.52f,out var y)||supperClock>4f){
                        CloseMeal();Note("凳子前有东西挡着，从桌边再试一次");return true;
                    }
                    step.y=y;
                    velocity=Flat(step-pos)/dt;pace=velocity.magnitude;
                    yaw=MoveTowardsAngle(yaw,Heading(delta),dt*540);pos=step;
                    return true;
                }
                velocity=Vector3.zero;pace=0;stool.transform.position=pos;
                lastSafe=lastGround=pos;
                supper=HearthState.Sitting;supperClock=0;seatRig.Clear();
                foreach(var t in body.GetComponentsInChildren<Transform>(true))seatRig[t.name]=t;
                SelectGuest(0);tableTitle="溪边长桌";tableLine="分汤能恢复体力。选「原旅程」继续聚餐和回信，离开后回到这张桌边。";
                sound.Cue("click");
            }
            bool leaving=supper==HearthState.Leaving;
            seatBlend=MoveTowards(seatBlend,leaving?0:1,dt*2.28f);
            yaw=MoveTowardsAngle(yaw,settleYaw,dt*420);
            expressLeft-=dt;
            if(leaving&&seatBlend<=0){CloseMeal();return true;}
            if(supper==HearthState.Sharing&&supperClock>=1.96f){
                HoldPiece();supper=HearthState.Sitting;supperClock=0;
                foreach(int who in book.party){hp[who]=MaxLife(who);power[who]=Max(power[who],40);}
                runFuel=100;
                book.suppers=Min(9999,book.suppers+1);Remember();sound.Cue("heal");
                tableTitle="盛汤 · 第 "+book.suppers+" 次同桌";
                tableLine="旅伴恢复了体力和生命。锅里还有一勺，留给下一个回来的人。";
            }
            return true;
        }
        void SelectGuest(int i)
        {
            if(companion==i)return;
            if(companion>=0&&neighbours[companion]?.model)neighbours[companion].model.SetActive(false);
            companion=i;var f=neighbours[i];guestStart=GuestEntrance();guestStep=0;
            f.wait=1.55f;f.gesture="Greet";
        }
        void HearthChoice(int n)
        {
            if(!HearthOpen)return;
            if(n==4){LeaveHearth();return;}
            if(supper!=HearthState.Sitting||seatBlend<.89f)return;
            if(n==0){
                supper=HearthState.Sharing;supperClock=0;memoryPage=-1;
                Emote("Taste",1.94f);
                var f=neighbours[companion];f.wait=1.94f;f.gesture="Taste";
                tableTitle="分一碗热汤";tableLine="轻轻碰碗，听见瓷沿的回声。";sound.Latch(1889,.86f);
            }else if(n==1){
                if(tableBeat++>0)SelectGuest((companion+1)%4);
                tableTitle=OldFriends[companion];tableLine=Greetings[companion];
                neighbours[companion].gesture="Offer";neighbours[companion].wait=1.55f;
                Emote("Greet",1.3f);
                book.hosts|=1<<companion;Remember();
            }else if(n==2){
                memoryPage=(memoryPage+1)%Speakers.Length;
                SelectGuest(Speakers[memoryPage]);
                tableTitle="旧物预览　"+TableObjects[memoryPage]+"　·　"+OldFriends[companion];
                tableLine=OldWords[memoryPage];Emote("Knock",.85f);
                sound.Cue("discover");
            }else if(n==3){
                CloseMeal();ScanValley();atTable=BesideTable(pos-HomeValley.Offset);
                if(atTable)GoWest();else Note("靠近桌沿再翻开原来的旅程");
                return;
            }
            HoldPiece(n==2?memoryPage:n==0?4:-1);
        }
        void LeaveHearth()
        {
            if(!HearthOpen)return;
            if(supper==HearthState.Approach||supper==HearthState.Leaving||!field?.root||Inside){CloseMeal();return;}
            supper=HearthState.Leaving;supperClock=0;expressLeft=0;
            HoldPiece();
        }
        void CloseMeal()
        {
            if(stool)stool.SetActive(false);
            HoldPiece();
            if(companion>=0&&neighbours[companion]?.model)neighbours[companion].model.SetActive(false);
            supper=HearthState.Away;companion=-1;
            seatBlend=visitClock=expressLeft=0;seatRig.Clear();
            velocity=Vector3.zero;pace=0;linger=.24f;Guard();pose?.Snap();
            nextSearch=0;
        }
        void HearthPose(float dt)
        {
            if(seatBlend<=0||!seatRig.TryGetValue("Hips",out var hips))return;
            float blend=HearthWeight;
            Vector3 forward=pivot.forward,right=pivot.right;
            // Solve in world space on the authored bones. Preserve the user's
            // local twist at each joint and any breathing/upper-body gestures.
            hips.position+=Up*(stoolAt.y+.533f-hips.position.y)*blend;
            void LegSeat(string side,float s)
            {
                var thigh=seatRig["Thigh"+side];var shin=seatRig["Shin"+side];var foot=seatRig["Foot"+side];
                var shoe=foot.rotation;
                var toward=forward+right*(.14f*s)-Up*.09f;
                var thighTarget=Quaternion.FromToRotation(shin.position-thigh.position,toward)*thigh.rotation;
                thigh.rotation=Quaternion.Slerp(thigh.rotation,thighTarget,blend);
                var shinTarget=Quaternion.FromToRotation(foot.position-shin.position,-Up+forward*.23f)*shin.rotation;
                shin.rotation=Quaternion.Slerp(shin.rotation,shinTarget,blend);
                foot.rotation=shoe;
            }
            LegSeat(".L",-1);LegSeat(".R",1);
            MealHands(forward,right);
        }
        void HearthCamera(ref float azimuth,ref float tilt,ref float lift,ref float dist)
        {
            var t=HearthWeight;
            azimuth=LerpAngle(azimuth,settleYaw+74,t);tilt=Lerp(tilt,14,t);
            lift=Lerp(lift,1.54f,t);dist=Lerp(dist,3.84f,t);
        }
        void HearthKeys()
        {
            if(Input.GetKeyDown(KeyCode.F))HearthChoice(0);
            if(Input.GetKeyDown(KeyCode.C))HearthChoice(1);
            if(Input.GetKeyDown(KeyCode.R))HearthChoice(2);
            if(Input.GetKeyDown(KeyCode.L))HearthChoice(3);
            if(Input.GetKeyDown(KeyCode.Space))HearthChoice(4);
        }
        static readonly string[] Dine={"分汤","交谈","翻旧物","原旅程","起身"};
        static readonly string[] DiningKeys={"F","C","R","L","空格"};
        void HearthHud()
        {
            if(supper==HearthState.Approach||supper==HearthState.Leaving){
                if(supper==HearthState.Approach)Button(Mid(W*.5f,H-82,209,56),"取消入座",Key.Hearth,4,"close");
                return;
            }
            float m=W*.5f;
            var p=Mid(m,H-180,Min(866,W-104),102);
            Plate(p,Dark(.82f),21);
            Left(p.x+32,p.y+27,tableTitle,22,Honey);
            Txt(Box(p.x+32,p.y+45,p.width-64,52),tableLine,19,Milk,TextAnchor.UpperLeft,false,true);
            for(int i=0;i<Dine.Length;i++)
                Button(Mid(m+(i-2)*173,H-70,160,58),(thumb?"":DiningKeys[i]+"  ")+Dine[i],Key.Hearth,i,"",i==0,19);
            Left(34,48,"溪边营地　/　长桌",23,Milk,true);
        }
    }
}
