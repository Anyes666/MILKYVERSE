using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        // Port coordinates. Use the original ramp endpoints, including the
        // sloping first span, rather than converting from the valley twice.
        internal static bool RidgeOpening(TideArt a,int i,int sign,Vector3 p,Vector3 q,Vector3 side)
        {
            if(HillMarket.SideRail(a,i,sign,p,q,side))return true;
            if(sign!=1||(i!=2&&i!=3&&i!=7))return false;
            // Refit the adjacent rail without the old knoll intruding on the fork.
            if(i==3){Ridge.Rail(a,p+side*2.42f,q+side*2.42f,true);return true;}
            var shift=side*2.42f;
            var center=(p+q)*.5f+shift;
            var edge=(q-p).normalized*2.24f;
            Ridge.Rail(a,p+shift,center-edge,true);
            Ridge.Rail(a,center+edge,q+shift,true);
            return true;
        }

        // The legacy contour wall is a vertical curtain (-37..211 m).
        // Lower only its upper lip where a fenced deck crosses it. Leave the
        // submerged barrier and the rest of the imported contour untouched.
        internal static void RidgeBarrier(Vector3[] points)
        {
            for(int i=0;i<points.Length;i++){
                var p=points[i]+HomeValley.Offset;
                if(p.y<200)continue;
                if(p.x> -95&&p.x< -87.5f&&p.z< -9&&p.z> -20)
                    points[i].y=-.97f-HomeValley.Offset.y;
                if(p.x> -82&&p.x< -78&&p.z< -57&&p.z> -66)
                    points[i].y=1.94f-HomeValley.Offset.y;
            }
        }

        // Exact original placement anchors shared by ValleyProps and its
        // collision stream. Sink exposed crests under the new deck fascia.
        internal static Vector3 RidgeFoot(Vector3 p)
        {
            if(p.x< -88||p.x> -76||p.z> -17||p.z< -63)return p;
            if((p-new Vector3(-86.99426f,-7.06227f,-17.90118f)).sqrMagnitude<.0001f)return p-Up*7.62f;
            if((p-new Vector3(-77.71753f,-3.84084f,-61.97606f)).sqrMagnitude<.0001f)return p-Up*3.22f;
            if((p-new Vector3(-79.19724f,-8.16656f,-49.29674f)).sqrMagnitude<.0001f)return p-Up*2.34f;
            if((p-new Vector3(-79.75253f,-9.33993f,-46.30005f)).sqrMagnitude<.0001f)return p-Up*.81f;
            return p;
        }

        Ridge ridge;
        void RidgeLand()
        {
            if(Zone!=0||!Area.valley)return;
            if(ridge==null||ridge.area!=Area){
                ridge=field.readyRidge;
                // Other entry points (including old editor previews) may
                // construct a field without passing through Arrive.
                if(ridge==null){
                    ridge=new Ridge(Area);
                    foreach(var piece in ridge.Build()){}
                    field.readyRidge=ridge;
                }
            }
            Area.market?.Reset();Area.frost?.Reset();
            soundedBells=0;ridge.Sync(book.ridgeFlags,true);guideReady=false;localGrid=null;
            Physics.SyncTransforms();
        }
        // Test the last supported foot, before a fall can replace it. The
        // checkpoint may still be on an earlier span after sprinting or jumping.
        bool FellOffRidge()
        {
            if(Zone!=0||pos.y>=-1.65f||pos.y>lastGround.y-.9f||!Area.valley)return false;
            var p=lastGround;
            if(p.y>=-.71f&&Ridge.OnBranch(p))return true;
            // Match HomeValley.East's 5.4 m paths and square landings. Keep
            // the first inclined span's lower end (the original pass) usable.
            var coast=Area.valley.coast;
            if(coast==null||p.x<coast[0].x||p.x>3||p.z>3||p.z< -59)return false;
            for(int i=1;i<coast.Length-1;i++){
                var a=coast[i-1];var b=coast[i];var line=Flat(b-a);
                float t=Clamp01(Vector3.Dot(p-a,line)/line.sqrMagnitude);
                var foot=Vector3.Lerp(a,b,t);
                if(pos.y>=Min(a.y,b.y)-1)continue;
                if(Abs(p.y-foot.y)<.12f&&Flat(p-foot).sqrMagnitude<=2.71f*2.71f||
                   Abs(p.y-b.y)<.12f&&Abs(p.x-b.x)<=2.68f&&Abs(p.z-b.z)<=2.68f)return true;
            }
            return false;
        }
        void RidgeTick(float dt)
        {
            if(Zone!=0||ridge==null)return;
            ridge.Sync(book.ridgeFlags,false);
            ridge.View(pos);
            MarketTick(dt);FrostTick(dt);
            RingBells();
            if(pos.x< -102||pos.x> -32||pos.z>3||pos.z< -72)return;
            ridge.Animate(dt,Low);
        }
        int RidgeContact()
        {
            if(field==null||Zone!=0||ridge==null||!grounded||InBattle||field.cast.Riding||AtOriginal)return -1;
            for(int i=0;i<Ridge.Stops.Length;i++){
                var d=Ridge.Stops[i]-pos;
                if(d.sqrMagnitude<2.3f*2.3f&&Abs(d.y)<.65f)return i;
            }
            return -1;
        }
        string RidgeVerb {
            get {
                var market=FrostVerb()??MarketVerb();
                if(market!=null)return market;
                if(NearMailBell&&ridge.mailStop!=null)return "摇铃 · 去碎云街";
                int i=RidgeContact();
                if(i<0)return null;
                if(i==4)return "亭下添水";
                if(i==5)return ridge.Pouring?"收起水闸":"放水 · 转水轮";
                if(i==2&&(book.ridgeFlags&2)==0)return "查看检修轮";
                return (book.ridgeFlags&(1<<i))==0?Ridge.Use[i]:Ridge.Used[i];
            }
        }
        bool RidgeUse()
        {
            if(FrostUse()||MarketUse()||StartBells())return true;
            int i=RidgeContact();
            if(i<0)return false;
            int mask=1<<i;
            yaw=Heading(Ridge.Stops[i]-pos);linger=.35f;
            if(i==4||i==5){
                if(i==4){
                    runFuel=100;waitRelease=false;sound.Cue("heal");
                    Note("装满水壶，气力回满了。穿过夹崖就到观潮台。");
                }else{
                    ridge.Pour();sound.Cue("gadget");
                    Note(ridge.Pouring?"水正顺着木槽落到轮叶上。":"闸板合上了，水轮慢慢停住。");
                }
                Emote("Offer",1.14f);
                field.beacon.Pulse(Ridge.Stops[i]+Up*.81f,Aqua,.67f);
                return true;
            }
            if(i==2&&(book.ridgeFlags&2)==0){
                Note("轮上少了方形的销。往回几步，翻翻石廊下的旧印匣。",3.6f);
                sound.Cue("gadget");return true;
            }
            bool first=(book.ridgeFlags&mask)==0;
            if(first){
                book.ridgeFlags|=mask;Remember();
                ridge.Sync(book.ridgeFlags,false);
                if(i==2){Physics.SyncTransforms();guideReady=false;localGrid=null;}
            }
            if(i==0)runFuel=100;
            if(i==3&&!first)ridge.Spin();
            Emote("Offer",1.12f);sound.Cue(i==0?"wind":"gadget");
            field.beacon.Pulse(Ridge.Stops[i]+Up*.93f,Honey,.74f);
            Note(first?Ridge.Results[i]:Ridge.Notes[i],3.9f);
            return true;
        }
        void RidgeTags()
        {
            if(Zone!=0||ridge==null||InBattle)return;
            MarketTags();FrostTags();
            if((pos-ridge.callBell).sqrMagnitude<20*20)
                Tag(ridge.callBell+Up*2.25f,"南行风铃 · 碎云街",Honey,16,"flag");
            if(pos.x< -110||pos.x> -25)return;
            for(int i=0;i<Ridge.Stops.Length;i++){
                var p=Ridge.Stops[i];
                if((pos-p).sqrMagnitude>13*13||Abs(pos.y-p.y)>3.7f)continue;
                Tag(p+Up*(i==3?2.45f:1.84f),Ridge.Names[i],(book.ridgeFlags&(1<<i))!=0?Milk:Honey,16,"flag");
            }
            if(Range(pos,Ridge.Start)<10)Tag(Ridge.Fork+Up*1.58f,"东岭岔道",Honey,17,"flag");
            if(Range(pos,Ridge.Launch)<8&&pos.y>3)
                Tag(Ridge.Touchdown+Up*1.2f,"台沿起跳，下落时双击跳跃 · 滑向双旗",Honey,16,"flag");
        }

        // Outside the two original spans keep the established coast planner.
        // On a spur, sample the actual layered colliders, including the current
        // drawbridge. The valley atlas still owns the west side of the pass.
        bool RidgeGuide(Vector3 goal,out bool planned)
        {
            planned=false;
            if(ridge==null||Zone!=0||(!Ridge.OnBranch(pos)&&!Ridge.OnBranch(goal)))return false;
            var coast=Area.valley.coast;
            bool fromWest=pos.x<=coast[0].x+.2f,toWest=goal.x<=coast[0].x+.2f;
            if(fromWest&&!GuideLeg(pos,coast[0],true))return true;
            if(!GuideLeg(fromWest?coast[0]:pos,toWest?coast[0]:goal,false))return true;
            if(toWest&&!GuideLeg(coast[0],goal,true))return true;
            planned=true;return true;
        }

        sealed partial class Ridge
        {
            public readonly TideLayout area;
            readonly TideArt art;
            public static readonly Vector3 Start=P(-94.5f,-.35f,0),Fork=P(-94.5f,-.35f,-9),
                Launch=P(-97,5,-27),Touchdown=P(-97,2.4f,-40),End=P(-40,1,-64);
            public static readonly Vector3[] Stops={P(-96.1f,-.35f,-10.5f),P(-94.4f,-.65f,-29),
                P(-90.32f,-.65f,-34.6f),P(-40,1,-66.7f),P(-94.48f,3.15f,-64.05f),P(-45.71f,1,-65.25f)};
            public static readonly string[] Names={"风旗","旧印匣","检修轮","观潮灯","添水处","叠水闸"};
            public static readonly string[] Use={"升起风旗","翻开旧印匣","放下检修桥","校准潮灯"};
            public static readonly string[] Used={"借风歇脚","看匣中印痕","看检修近路","再转一圈"};
            public static readonly string[] Results={
                "旗子顺风了。在坡顶台沿起跳，下落时双击跳跃展翼。走低处也能到对岸。",
                "旧印下压着一枚方销。带到桥头的检修轮试试。",
                "方销咬住了齿轮。走窄桥，能抄近路到观潮台。",
                "灯芯正对山口。回去时，沿着亮起的小灯认路。"};
            public static readonly string[] Notes={
                "气力补足了。朝双旗滑翔，过早收翼会落到下层。",
                "木匣里留下浅浅的方印，检修轮就在旁边。",
                "横板已经放平，两头都能走。","灯片转过一圈，又照向东岭。"};
            public static bool OnBranch(Vector3 p)=>HillMarket.Here(p)||
                p.x>=-102&&p.x<=-33&&p.z<=2&&p.z>=-70&&
                ((p.x< -86&&p.z< -4)||(p.x< -80&&p.z< -29)||p.z< -58||
                 Range(p,Start)<1.2f||(Abs(p.x+40)<3&&p.z< -54.5f));

            GameObject lowered,raised,lowFlag,highFlag,lid,lit;
            Transform spindle,lens;
            float lidAngle,wheelAngle,spin;
            int flags=-1;
            public Ridge(TideLayout w)
            {
                area=w;art=new TideArt(w){LightStudy="Ridge",AtlasAcross=.90f,AtlasOffset=.804f};
                var far=w.root.Find("Vista-053");
                if(far)oldPass=far.GetComponent<MeshRenderer>();
            }
            readonly MeshRenderer oldPass;
            public System.Collections.IEnumerable Build()
            {
                Ways();yield return "Ridge.paths";
                Gardens();yield return "Ridge.gardens";
                Stations();yield return "Ridge.stations";
                Dress();yield return "Ridge.trim";
                Bells();yield return "Ridge.bells";
                RestAndSpillway();yield return "Ridge.pool";
                foreach(var mesh in art.FinishSteps())yield return "Ridge.mesh";
            }
            public void View(Vector3 viewer)
            {
                // The distant roof beyond the south escarpment has no walkable back.
                if(!oldPass)return;
                bool show=viewer.z> -107||viewer.x< -150;
                if(oldPass.enabled!=show)oldPass.enabled=show;
            }
            static Vector3 P(float x,float y,float z)=>new Vector3(x,y,z);
            static Vector3 Y(float h)=>Vector3.up*h;
            GameObject Piece(string name,Vector3 p,System.Action<TideArt> build)
            {
                var go=Child(name,area.root);go.transform.localPosition=p;
                var kit=new TideArt(new TideLayout(Shore.Pier,go.transform),art);
                build(kit);kit.Finish();return go;
            }
            public void Sync(int next,bool snap)
            {
                if(!snap&&next==flags)return;
                flags=next;
                if(snap){flow=drift=0;gateBoard.localPosition=Vector3.zero;stream.SetActive(false);paddles.localRotation=Quaternion.identity;}
                bool wind=(next&1)!=0,unlocked=(next&4)!=0;
                lowFlag.SetActive(!wind);highFlag.SetActive(wind);
                raised.SetActive(!unlocked);lowered.SetActive(unlocked);lit.SetActive((next&8)!=0);
                Animate(snap?10f:0,false);
            }
            public void Spin(){spin=1.9f;}
            public void Animate(float dt,bool low)
            {
                if(flow>0||drift>0){
                    flow=Max(0,flow-dt);
                    drift=MoveTowards(drift,flow>0?1:0,dt*1.8f);
                    if(flow==0)stream.SetActive(false);
                    if(!low)paddles.Rotate(Vector3.right,-115*dt*drift,Space.Self);
                    gateBoard.localPosition=Y(drift*.35f);
                }
                float target=(flags&2)==0?0:-106;
                if(lidAngle!=target){
                    lidAngle=MoveTowards(lidAngle,target,dt*168);
                    lid.transform.localRotation=Quaternion.Euler(lidAngle,0,0);
                }
                target=(flags&4)==0?0:135;
                if(wheelAngle!=target){
                    wheelAngle=MoveTowards(wheelAngle,target,dt*170);
                    spindle.localRotation=Quaternion.Euler(wheelAngle,0,0);
                }
                if(spin>0){
                    spin=Max(0,spin-dt);
                    lens.localRotation=Quaternion.Euler(0,low?0:360*spin/1.9f,0);
                }
            }
        }
    }
}
