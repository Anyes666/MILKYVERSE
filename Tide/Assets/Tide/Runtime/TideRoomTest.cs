#if UNITY_EDITOR
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        // Called immediately after UseEverySite. Only the exterior start is
        // seeded. Entrance, stopping distance and the whole exit use Drive.
        void VerifyRooms()
        {
            if(!Checking || loading || page!=Page.Play || field.cast.Riding)
            {
                Debug.LogWarning($"TIDE ROOM setup failed {Area.zone} page={page} loading={loading}");
                routeFaults++;
                return;
            }
            var start=pos;
            float face=yaw,look=cameraYaw,tilt=cameraTilt,zoom=cameraZoom,fuel=runFuel;
            bool slow=walking;
            var saved=book;
            float elapsed=worldTime,rendered=renderClock,now=clock,saveDelay=autosave;
            bool dirty=changed;
            var previousArea=lastArea;
            var beforeClosest=closest;var beforeSecond=alternative;var beforeMarked=markedSite;
            var beforeDistrict=district;var beforeHint=otherChoice;var beforeTable=atTable;
            float search=nextSearch;
            try
            {
                book=JsonUtility.FromJson<TideBook>(JsonUtility.ToJson(saved));
                walking=false;
                switch(Area.zone)
                {
                    case Shore.Pier:
                        RoomVisit("pier-lodge",new Vector3(-17,0,20.8f),new Vector3(-17,.072f,28.8f),
                            ("fire",new Vector3(-17,1.53f,33.12f)),
                            ("shelves",new Vector3(-21.73f,2.13f,34.53f)),
                            ("bay",new Vector3(-24.02f,2.32f,33.19f)),
                            ("tea",new Vector3(-12.93f,.96f,29.13f)));
                        RoomVisit("pier-library",new Vector3(-34,0,4.45f),new Vector3(-34,.072f,-1.3f),
                            ("hearth",new Vector3(-32.5f,1.4f,-4.23f)),
                            ("arch",new Vector3(-36.35f,2.64f,-6.32f)),
                            ("books",new Vector3(-29.55f,2.14f,-3.6f)),
                            ("chair",new Vector3(-31.33f,1.04f,-1.28f)));
                        break;
                    case Shore.Isles:
                        CabinVisit("isles-books",new Vector3(-33,6,40.9f),-69,true);
                        CabinVisit("isles-gauges",new Vector3(36.7f,5,12.1f),90,false);
                        break;
                    case Shore.City:
                        // Lower canal, 083 and 034. The east cupola occupies
                        // the centre, so enter beside it along the south aisle.
                        RoomVisit("city-ivy",new Vector3(-20.65f,0,22),new Vector3(-24.45f,0,22),
                            ("window",new Vector3(-25.72f,2.29f,22)),
                            ("vault",new Vector3(-24.32f,3.67f,24.44f)));
                        RoomVisit("city-cupola",new Vector3(20.65f,0,26.18f),new Vector3(24.5f,0,26.18f),
                            ("window",new Vector3(25.72f,2.21f,25.61f)),
                            ("lamp",new Vector3(24.45f,1.67f,27.015f)));
                        RoomVisit("city-lane",new Vector3(-15,7,-4.52f),new Vector3(-15,7,-12.64f),
                            ("terrace",new Vector3(-15,7.75f,-20.98f)),
                            ("flowers",new Vector3(-12.64f,9.05f,-13.69f)));
                        break;
                    case Shore.Sea:
                        RoomVisit("sea-workshop",new Vector3(36.26f,2.35f,31),new Vector3(40.26f,2.379f,31),
                            ("porthole",new Vector3(42.82f,4.57f,31.92f)),
                            ("basin",new Vector3(42.39f,3.74f,28.56f)),
                            ("shelf",new Vector3(40.57f,5.36f,34.19f)));
                        break;
                }
            }
            finally
            {
                book=saved;
                Calm();Guard();FreshParty();ResetTrail();
                walking=slow;cameraZoom=zoom;ResetPlace(start,face);
                cameraYaw=camYaw=look;cameraTilt=camPitch=tilt;runFuel=fuel;
                worldTime=elapsed;renderClock=rendered;clock=now;
                lastArea=previousArea;changed=dirty;autosave=saveDelay;
                closest=beforeClosest;alternative=beforeSecond;markedSite=beforeMarked;
                district=beforeDistrict;otherChoice=beforeHint;atTable=beforeTable;nextSearch=search;
                RenderPose(0);FollowCamera(Step);
            }
        }

        void CabinVisit(string name,Vector3 center,float yawDegrees,bool books)
        {
            var inward=Ahead(yawDegrees);
            var right=Ahead(yawDegrees+90);
            var outside=center-4.07f*inward;
            var inside=center+.085f*Up;
            var window=center+1.71f*inward+1.84f*Up;
            if(books)
                RoomVisit(name,outside,inside,("porthole",window),
                    ("atlas",center+1.58f*right-.24f*inward+1.09f*Up),
                    ("telescope",center-1.59f*right-.23f*inward+1.43f*Up));
            else
                RoomVisit(name,outside,inside,("porthole",window),
                    ("dials",center+1.58f*right+.17f*inward+1.31f*Up));
        }

        void RoomVisit(string name,Vector3 outside,Vector3 inside,params (string label,Vector3 point)[] views)
        {
            string key="room-"+name+"-";
            bool ok=true;
            void Fault(string reason)
            {
                if(ok) routeFaults++;
                ok=false;
                Debug.LogWarning($"TIDE ROOM {name} {reason} pos={pos} camera={cam.transform.position} page={page}");
            }
            bool Feet(Vector3 expected)
            {
                return page==Page.Play && !loading && !west && !field.cast.Riding && grounded &&
                    !Occupied(pos) && Range(pos,expected)<.47f && Abs(pos.y-expected.y)<.22f &&
                    Ground(pos,.36f,.42f,out float surface) && Abs(surface-pos.y)<.09f;
            }
            void Frame(string stage)
            {
                const int width=1024,height=576;
                var pixels=Picture(key+stage,width,height,true);
                // Sample the playfield, excluding the margins. A clear
                // render target or a completely blank wall is not evidence.
                int lo=765,hi=0;
                for(int y=height/10;y<height-height/10;y+=9)
                    for(int x=width/10;x<width-width/10;x+=9)
                    {
                        var c=pixels[x+y*width];
                        int light=c.r+c.g+c.b;
                        lo=Min(lo,light);hi=Max(hi,light);
                    }
                if(hi-lo<24)Fault($"{stage} blank frame range={lo}..{hi}");
            }
            bool Walk(string stage,Vector3 target)
            {
                bool arrived=WalkTo(target,false);
                heldSprint=false;
                TickQA(14);
                if(arrived && Feet(target)) return true;
                Fault($"{stage} target={target} arrived={arrived} grounded={grounded} occupied={Occupied(pos)}");
                Picture(key+stage+"-failed");
                return false;
            }
            Guard();Calm();ResetTrail();
            cameraZoom=4.2f;
            ResetPlace(outside,Heading(inside-outside));
            TickQA(18);
            Frame("outside");
            if(!Feet(outside)){Fault("invalid start "+outside);return;}
            if(!Walk("enter",inside))return;
            cameraZoom=3.18f;
            foreach(var v in views)
            {
                // Apply a short camera drag. The actual follow camera retains
                // its normal pitch limits, smoothing and wall retraction.
                var delta=v.point-(pos+Up*1.13f);
                float azimuth=Heading(delta)+13;
                float pitch=Clamp(Atan2(-delta.y,Flat(delta).magnitude)*Rad2Deg,-18,28);
                float horizontal=DeltaAngle(cameraYaw,azimuth),vertical=pitch-cameraTilt;
                int n=Max(1,CeilToInt(Max(Abs(horizontal)/.23f,Abs(vertical)/.18f)/(160f*lookSpeed)));
                for(int j=0;j<n;j++)
                {
                    Drag(new Vector2(horizontal/.23f,vertical/.18f)/(lookSpeed*n));
                    TickQA(1);
                }
                TickQA(20);
                Frame(v.label);
                var uv=cam.WorldToViewportPoint(v.point);
                if(!Feet(inside)||uv.z<=cam.nearClipPlane||uv.x<.045f||uv.x>.955f||uv.y<.045f||uv.y>.955f)
                    Fault($"{v.label} target outside frame or player slipped: uv={uv} target={v.point}");
                var eye=cam.transform.position;
                if(Physics.Linecast(eye,v.point,out var hit,Walls|Walkable,QueryTriggerInteraction.Ignore) &&
                   Vector3.Distance(hit.point,v.point)>.16f)
                    Fault($"{v.label} blocked by {hit.collider.name} at {hit.point} target={v.point}");
            }
            cameraZoom=4.2f;cameraTilt=11.5f;
            if(!Walk("exit",outside)) return;
            Frame("exit");
            if(!ok)return;
            Verify(Feet(outside),"room "+name+" return");
            Debug.Log($"TIDE ROOM {name} walked in and out, targets in frame={views.Length} start={outside} inside={inside} return={pos}");
        }
    }
}
#endif
