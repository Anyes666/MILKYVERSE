#if UNITY_EDITOR
using UnityEngine;
using static UnityEngine.Mathf;
namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        void VerifyBellRoad()
        {
            var old=System.Array.Find(Area.valley.data.sites,a=>a.kind=="story"&&a.number==44);
            var dest=ridge.mailStop;
            Verify(old!=null&&dest!=null,"ridge original mail addresses");
            foreach(var p in ridge.bells)Verify(p!=Vector3.zero&&Occupied(p),"mail bell footing "+p);
            Guard();ResetTrail();ResetPlace(old.Point,136);TickQA(14);
            Verify(AtOriginal&&!NearMailBell,"44 retains original action");
            var shoulder=HomeValley.Point(89.1f,532.5f);
            Verify(WalkTo(shoulder,false),"44 to wind bell");TickQA(13);
            Verify(NearMailBell&&RidgeVerb==goName,"44 bell use "+goName);
            cameraYaw=147;cameraTilt=13;TickQA(38);Picture("ridge-bell-44");
            tapUse=true;TickQA(1);Verify(BellTrack&&autoRun,"44 guided start");
            float length=0;
            int ticks=0,bellCount=0;bool resumed=false;
            for(;ticks<14000&&tracked;ticks+=3){
                var p=pos;TickQA(3,default,false);length+=Range(pos,p);bellCount=Max(bellCount,TideBook.Bits(soundedBells));
                if(ticks==750){
                    TickQA(2,Vector2.up);Verify(!autoRun&&tracked,"44 break by moving");
                    TickQA(18);Verify(grounded&&pace<.1f,"44 stationary");
                    autoRun=true;resumed=true;
                }
                if(ticks==1800)Picture("ridge-bell-road");
                if(!autoRun&&tracked)break;
            }
            TickQA(12);
            Debug.Log($"TIDE BELL walked={length:F1} ticks={ticks} bells={bellCount} goal={dest.Point} at={pos} note={notice}");
            Verify(bellCount==15,"bells along track "+bellCount);
            Verify(resumed&&!tracked&&grounded&&Range(pos,dest.Point)<2.2f&&AtOriginal,"44 to 45");
            Picture("ridge-bell-45");
        }
        void VerifyRidge()
        {
            var before=book.ridgeFlags;
            var back=pos;var face=yaw;
            int shellTotal=book.Total,visited=book.met.Count;
            Vector3 V(float x,float y,float z)=>new Vector3(x,y,z);
            void BeginRidge(Vector3 p,float heading){
                Calm();Guard();ResetTrail();ResetPlace(p,heading);TickQA(12);
                Verify(grounded&&!Occupied(pos)&&SafeEdge(pos)&&Abs(pos.y-p.y)<.12f,"ridge start "+p);
            }
            int marks=0;
            void To(Vector3 p){
                bool reached=WalkTo(p,false);
                TickQA(10);
                Verify(reached&&grounded&&Range(pos,p)<.5f&&Abs(pos.y-p.y)<.26f&&!Occupied(pos),"ridge walk "+p);
                marks++;
            }
            void Use(int index,bool set=true){
                Verify(RidgeContact()==index&&goName==RidgeVerb,"ridge contact #"+index+" "+goName);
                tapUse=true;TickQA(1);TickQA(51);
                Verify(((book.ridgeFlags&(1<<index))!=0)==set,"ridge memory "+index);
            }
            void Photo(string name,float turn,float pitch=14){
                cameraYaw=turn;cameraTilt=pitch;TickQA(55);
                Verify(boom>.56f&&!Occupied(pos)&&grounded,"ridge photo "+name);
                Picture("ridge-"+name);
                if(name=="fork"){
                    float hold=fade,title=delayBanner;fade=delayBanner=0;
                    inspectBatch=true;Picture("ridge-fork-hud");inspectBatch=false;
                    fade=hold;delayBanner=title;
                }
            }
            void Trace(Vector3 goal){
                ResetTrail();SetPoint(goal,"东岭实测");autoRun=true;
                for(int n=0;autoRun&&tracked&&n<5000;n++)TickQA(3,default,false);
                Verify(!tracked&&grounded&&Range(pos,goal)<2.2f,"ridge guide "+goal+" notice="+notice);
                TickQA(16);
            }
            book.ridgeFlags=0;RidgeLand();localGrid=null;guideReady=false;
            Verify(Occupied(Ridge.Stops[1])&&Occupied(Ridge.Stops[3])&&Occupied(V(-89,-.65f,-33)),"ridge fixtures block");
            Verify(!Ground(V(-83,1,-47),.32f,.52f,out _),"ridge crossed gap closed");
            Verify(Occupied(V(-92.28f,-3,-13.81f))&&!Occupied(V(-92.28f,-.35f,-13.81f))&&
                Occupied(V(-79.68f,-1,-62.65f))&&!Occupied(V(-79.68f,2.65f,-62.65f)),"ridge old contour below decks");
            Verify(Occupied(V(-89.10f,-.35f,-12))&&Occupied(V(-79.7f,2.64f,-63.97f)),"ridge rail over both contours");
            BeginRidge(Ridge.Start,180);Photo("entry",181);
            To(Ridge.Fork);To(V(-94.65f,-.35f,-10.5f));Use(0);Photo("fork",182);
            To(V(-91.5f,-.35f,-13.1f));To(V(-91.5f,-.51f,-20));Photo("arcade",180,10);
            To(V(-91.5f,-.65f,-27.6f));To(V(-91.5f,-.65f,-33.8f));Use(2,false);
            To(V(-91.7f,-.65f,-30.6f));To(V(-94.4f,-.65f,-30.65f));
            To(V(-96.3f,-.65f,-30.45f));To(V(-96.3f,-.65f,-27.44f));
            To(V(-94.4f,-.65f,-27.43f));Use(1);Photo("seal",186,24);
            To(V(-91.5f,-.65f,-27.43f));To(V(-91.5f,-.65f,-34.18f));Use(2);
            Verify(!Occupied(V(-89,-.65f,-33))&&Ground(V(-83,1,-47),.32f,.52f,out _),"ridge two-way shortcut");
            Photo("winch",87,17);
            var turn=V(-91.5f,2.4f,-45.58f);
            var shelter=V(-96,3.15f,-62);
            var confluence=V(-83,2.7f,-62);
            var quay=V(-40,1,-62);
            var oldRoad=V(-40,1,-53.5f);
            To(turn);To(V(-96,2.4f,-45.58f));To(V(-96,2.78f,-53));Photo("shelter",175,10);
            To(shelter);To(V(-94.48f,3.15f,-62.61f));
            runFuel=18;Verify(RidgeContact()==4&&goName==RidgeVerb,"ridge tea approach");
            tapUse=true;TickQA(1);Verify(runFuel==100&&book.ridgeFlags==7,"ridge refill");
            Photo("tea",185,18);To(V(-91,3.15f,-62));To(confluence);Photo("cut",90,10);
            To(V(-66,1,-62));To(V(-55,1,-62));Photo("spillway",123,14);
            To(V(-44.13f,1,-62));To(V(-44.13f,1,-65.22f));
            Verify(RidgeContact()==5&&goName==RidgeVerb,"ridge valve approach");
            tapUse=true;TickQA(32);Verify(ridge.Pouring,"ridge valve open");
            Photo("wheel",247,15);
            tapUse=true;TickQA(38);Verify(!ridge.Pouring&&book.ridgeFlags==7,"ridge valve close");
            To(V(-40,1,-65.16f));Use(3);Photo("lantern",180,15);
            To(V(-37.2f,1,-65.16f));To(V(-37.2f,1,-68.5f));To(V(-42.8f,1,-68.5f));
            To(V(-42.8f,1,-65.16f));To(Ridge.End);To(oldRoad);
            Verify(book.ridgeFlags==15&&book.Total==shellTotal&&book.met.Count==visited,"ridge no reward crossover");
            var clone=JsonUtility.FromJson<TideBook>(JsonUtility.ToJson(book));
            Verify(clone.ridgeFlags==15&&new TideBook().ridgeFlags==0&&clone.Sane(),"ridge slot round trip");
            RidgeLand();
            To(quay);To(V(-66,1,-62));To(confluence);
            To(V(-83,-.65f,-33));To(V(-91.5f,-.65f,-33));To(V(-91.5f,-.65f,-25));To(V(-91.5f,-.35f,-12));
            To(Ridge.Fork);To(Ridge.Start);
            // Jump, glide and land with ordinary gameplay inputs. Also test
            // the unassisted walk-off to the lower safety deck.
            To(Ridge.Fork);To(V(-97,-.35f,-13.54f));To(V(-97,5,-27.42f));Photo("launch",180,18);
            camYaw=cameraYaw=180;tapJump=true;TickQA(16,Vector2.up);
            tapJump=true;TickQA(10,Vector2.up);
            Verify(vertical<0&&pos.z< -28&&!gliding&&!GlidePrimed&&!wings.Visible,"ridge ascent tap discarded");
            tapJump=true;TickQA(8,Vector2.up);
            Verify(GlidePrimed&&!gliding&&!wings.Visible,"ridge first falling tap");
            tapJump=true;TickQA(47,Vector2.up);
            Verify(gliding&&wings.Visible&&wings.Glide==1,"ridge in flight");Picture("ridge-flight");
            for(int j=0;j<180&&!grounded;j++)TickQA(1,Vector2.up);
            Verify(grounded&&!gliding&&!wings.Visible&&pos.z< -36&&Abs(pos.y-2.4f)<.18f,"ridge wind landing");
            To(V(-97,2.4f,-45.53f));To(turn);To(V(-91.5f,-.65f,-35.9f));
            BeginRidge(Ridge.Launch,180);
            for(int j=0;j<93;j++){
                TickQA(1,Vector2.up);
                Verify(!gliding&&!wings.Visible&&!GlidePrimed,"unassisted descent "+j);
            }
            Verify(grounded&&Abs(pos.y+.65f)<.13f&&pos.z< -28,"ridge early landing");
            var railJump=V(-56,1,-62.74f);
            BeginRidge(railJump,180);tapJump=true;TickQA(47,Vector2.up);
            Verify(!grounded&&pos.z< -64.3f,"ridge clears outer rail");
            TickQA(45);
            Verify(grounded&&SafeEdge(pos)&&Range(pos,railJump)<.2f,"ridge seaward recovery");
            // Third main span, 70% along and 1.5 m toward the outer rail.
            // PlayFrame exercises the fixed-step accumulator at lower render rates.
            var start=V(-78.768f,.7f,-4.352f);
            void OuterRail(float heading,int hz,bool jump,bool takeOver,bool fly=false){
                BeginRidge(start,heading);TickQA(12);
                Verify((lastSafe-start).magnitude<.06f,"main ridge checkpoint");
                if(takeOver){SetPoint(Area.valley.coast[4],"东岭栈道");autoRun=true;}
                if(jump)Dispatch(Key.Jump,0);
                float low=pos.y,eyeLow=cam.transform.position.y,far=0,air=0;
                bool beyond=false;
                for(int frame=0;frame<hz*2;frame++){
                    if(fly&&(frame==30||frame==38||frame==52))Dispatch(Key.Jump,0);
                    move=Vector2.up;PlayFrame(1f/hz,false);
                    bool sailing=fly&&frame>=38&&frame<52;
                    Verify(gliding==sailing&&wings.Visible==sailing&&!autoRun,"main ridge manual control");
                    low=Min(low,pos.y);eyeLow=Min(eyeLow,cam.transform.position.y);
                    far=Max(far,Range(start,pos));air=Max(air,offTime);
                    if(!grounded&&Range(start,pos)>1.48f&&!Ground(pos,.08f,13,out _)){
                        if(!beyond&&hz==60&&!fly)Picture("ridge-main-over-rail");
                        beyond=true;
                    }
                    if(beyond&&grounded)break;
                }
                Debug.Log($"TIDE RIDGE outer jump={jump} glide={fly} hz={hz} heading={heading} takeover={takeOver} beyond={beyond} low={low:F3} eye={eyeLow:F3} air={air:F3} far={far:F3} safe={lastSafe:F3} end={pos:F3}");
                Verify(grounded&&low>=-1.65f&&eyeLow> -1.65f&&air<(fly?1.6f:1.3f),"ridge early guard body and camera");
                if(jump)Verify(beyond&&SafeEdge(pos)&&(pos-start).magnitude<.08f&&!Occupied(pos),"ridge main rail returned to safe point");
                else Verify(!beyond&&far<.65f&&air==0,"ridge outer rail blocks walking");
            }
            OuterRail(33.69f,60,false,false);
            OuterRail(33.69f,60,true,false);
            OuterRail(33.69f,20,true,false);
            OuterRail(41,30,true,true);
            OuterRail(33.69f,60,true,false,true);
            // Real map markers on the original plank and on the new quay.
            BeginRidge(Area.valley.coast[1],90);Trace(Ridge.Start);
            BeginRidge(Area.valley.coast[8],270);Trace(Ridge.End);
            BeginRidge(V(-91.5f,-.65f,-28),0);Trace(Ridge.Start);
            VerifyBellRoad();
            BeginRidge(Area.spawn,0);Trace(Ridge.Start);
            BeginRidge(V(0,0,-25),180);Trace(Ridge.End);
            Debug.Log("TIDE RIDGE checked walking points="+marks+" fixtures=6 markers=5 double tap + early drop + main and branch recovery + reverse");
            book.ridgeFlags=before;RidgeLand();localGrid=null;guideReady=false;
            Guard();Calm();ResetTrail();ResetPlace(back,face);TickQA(3);
        }
    }
}
#endif

