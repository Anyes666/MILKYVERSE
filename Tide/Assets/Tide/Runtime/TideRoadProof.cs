#if UNITY_EDITOR
using System;
using System.Collections;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    // Separate batch journey. Start TideCheck.Run with TIDE_ROAD_PROOF=1.
    // Dispatch uses the same map, guide, interaction and gate actions as the HUD.
    // Each logic step runs PlayFrame and the real collision controller; no NavMesh
    // path, position writes, jump, respawn, inventory grant or legacy writer.
    public sealed partial class TideGame
    {
        sealed class RoadLeg
        {
            internal string key,title,mode,other="",issues="",prompt="",response="",picked="",guideNote="",obstacle="";
            internal int frames,air,crossed,wall,visible,checkedViews,switched,pinKey,shallow;
            internal float metres,maxY,maxXZ,maxOff,minBoom=999,drift,crossPace,peak,eyeJump;
            internal bool envelope,saved,land,aim,back;
            internal Vector3 start,goal,stop,eye,reverse,cross,firstWall,firstAir,atHalt,aimAtHalt,firstHidden;
            internal void Require(bool yes,string why){
                if(!yes)issues+=(issues.Length==0?"":"|")+why;
            }
        }

        RoadLeg road;
        StreamWriter roadLog,roadTrail,roadPlots;
        int roadCount,roadFails,roadTicks;
        float roadLength;
        string roadDir;
        static string RoadCell(object value)
        {
            var s=value switch {
                float f=>f.ToString("0.0000",CultureInfo.InvariantCulture),
                bool b=>b?"1":"0",
                Vector3 v=>FormattableString.Invariant($"{v.x:F4} {v.y:F4} {v.z:F4}"),
                _=>value?.ToString()??""
            };
            return "\""+s.Replace("\"","\"\"")+"\"";
        }
        static void RoadRow(StreamWriter output,params object[] cells)
            =>output.WriteLine(string.Join(",",cells.Select(RoadCell)));
        void RoadStart(string key,string title,Vector3 dest,string mode)
        {
            road=new RoadLeg{key=key,title=title,start=pos,goal=dest,mode=mode};
            road.Require(Zone==0&&!Inside&&!loading&&!west&&page==Page.Play&&grounded&&!Occupied(pos),"origin");
            road.Require(velocity.sqrMagnitude<.001f,"moving-start");
        }
        bool RoadView()
        {
            var chest=pos+Up*1.13f;
            var uv=cam.WorldToViewportPoint(chest);
            return cam.enabled&&cam.cullingMask!=0&&pivot.gameObject.activeInHierarchy&&
                uv.z>cam.nearClipPlane&&uv.x>.05f&&uv.x<.95f&&uv.y>.05f&&uv.y<.95f&&
                !Physics.Linecast(cam.transform.position,chest,Walls|Walkable,QueryTriggerInteraction.Ignore);
        }
        void RoadTick(Vector2 input=default,bool sprint=false)
        {
            var before=pos;
            var oldEye=cam.transform.position;
            heldSprint=sprint;move=input;cameraIdle+=Step;
            PlayFrame(Step,false);
            road.frames++;roadTicks++;
            if(loading||Inside||west||page!=Page.Play){
                road.Require(false,"scene-change");
                return;
            }
            float d=Range(pos,before),dy=Abs(pos.y-before.y);
            road.metres+=d;road.maxY=Max(road.maxY,dy);road.maxXZ=Max(road.maxXZ,d);
            road.peak=Max(road.peak,pace);
            if(inShallows)road.shallow++;
            if(!grounded){
                if(road.air++==0)road.firstAir=pos;
                road.maxOff=Max(road.maxOff,offTime);
            }
            bool inWall=Occupied(pos);
            if(inWall&&road.wall++==0)road.firstWall=pos;
            var local=pos-HomeValley.Offset;
            float border=HomeValley.Offset.z-66;
            bool seam=(before.z<border)!=(pos.z<border);
            if(seam){road.crossed++;road.cross=pos;road.crossPace=pace;}
            var cameraPos=cam.transform.position;
            road.eyeJump=Max(road.eyeJump,Vector3.Distance(cameraPos,oldEye));
            road.minBoom=Min(road.minBoom,boom);
            bool visible=RoadView();
            if(!visible&&road.visible==road.checkedViews){
                var chest=pos+Up*1.13f;
                bool hides=Physics.Linecast(cam.transform.position,chest,out var block,Walls|Walkable,QueryTriggerInteraction.Ignore);
                Debug.Log($"TIDE HIDDEN {road.key} t={road.frames} uv={cam.WorldToViewportPoint(chest)} eye={cam.transform.position} focus={focus} wall={(hides?block.collider.name:"none")} hit={block.point} body={chest} boom={boom}");
                RoadPhoto("hidden-"+roadCount);
            }
            if(visible)road.visible++;
            else if(road.visible==road.checkedViews)road.firstHidden=pos;
            if(road.key=="story-40"&&Abs((pos-HomeValley.Offset).x+128.6f)<.045f)RoadPhoto("pass-40");
            road.checkedViews++;
            bool sample=!visible||road.frames==1||road.frames%12==0||seam||inWall||!grounded||dy>.2f||
                Abs(local.z+66)<.8f&&Abs(local.x)<45;
            if(sample){
                RoadRow(roadTrail,roadCount+1,road.key,road.frames,roadTicks,local,pos,grounded,inWall,pace,dy,
                    autoRun,tracked,guideIndex,guideLine.Count,cameraPos,boom,visible,district,inShallows,seam);
            }
        }
        void RoadRest(int n)
        {
            for(int i=0;i<n&&page==Page.Play&&!Inside&&!loading&&!west;i++)RoadTick();
        }
        void RoadStop()
        {
            if(autoRun)Dispatch(Key.GuideRun,0);
            RoadRest(24);
            var baseLine=pos;
            for(int i=0;i<36;i++){
                RoadTick();
                road.drift=Max(road.drift,Vector3.Distance(baseLine,pos));
            }
            road.stop=pos;
            road.land=grounded&&SafeEdge(pos)&&!Occupied(pos)&&Landing(pos,out var back)&&
                (back-pos).sqrMagnitude<.0004f&&(lastSafe-pos).sqrMagnitude<.0004f;
            road.Require(road.land,"landing");
            road.Require(road.drift<.005f&&pace<.005f&&velocity.sqrMagnitude<.001f,"drift");
            road.eye=cam.transform.position;
            road.aim=RoadView();
            road.Require(road.aim,"arrival-camera");
            float angle=camYaw;
            for(int i=0;i<12;i++){
                Drag(new Vector2(15f/(.23f*lookSpeed),0));
                RoadTick();
            }
            RoadRest(20);
            road.reverse=cam.transform.position;
            road.back=Abs(DeltaAngle(angle,camYaw))>177&&RoadView();
            road.Require(road.back,"reverse-camera");
            road.Require((pos-baseLine).sqrMagnitude<.000025f,"turn-drift");
        }
        void RoadEnd()
        {
            roadCount++;roadLength+=road.metres;
            road.Require(road.air==0,"air");
            road.Require(road.wall==0,"capsule-overlap");
            road.Require(road.maxXZ<.16f&&road.maxY<=.421f,"step-discontinuity");
            road.Require(road.minBoom>=.57f&&road.visible==road.checkedViews,"camera");
            road.Require(Zone==0&&!Inside&&!loading&&!west&&page==Page.Play,"unexpected-navigation");
            bool success=road.issues.Length==0;
            if(!success)roadFails++;
            else passed++;
            RoadRow(roadLog,roadCount,road.mode,road.key,road.title,road.pinKey,success,road.issues,road.start,
                road.goal,road.stop,road.stop-HomeValley.Offset,Vector3.Distance(road.goal,road.stop),
                road.frames,road.metres,road.peak,road.maxXZ,road.maxY,road.air,road.maxOff,road.firstAir,road.wall,road.firstWall,
                road.land,road.drift,road.aim,road.back,road.eye,road.reverse,road.minBoom,road.eyeJump,road.visible,
                road.checkedViews,road.other,road.switched,road.picked,road.prompt,road.response,road.envelope,road.saved,
                road.crossed,road.crossed>0?(object)(road.cross-HomeValley.Offset):null,road.crossPace,road.shallow,notice,road.guideNote,road.atHalt,road.aimAtHalt,road.obstacle,road.firstHidden);
            roadLog.Flush();roadTrail.Flush();
            if(!success||roadCount%5==0)Debug.Log($"TIDE ROAD #{roadCount} {road.key} {road.issues} at={pos-HomeValley.Offset} " +
                $"gap={Vector3.Distance(road.goal,road.stop):F3} metres={road.metres:F1} ticks={roadTicks} notice={notice}");
        }

        void RoadPin(Vector3 goal,string title,bool follow)
        {
            Dispatch(Key.Map,0);
            int index=pins.FindIndex(item=>item.title==title&&(item.pos-goal).sqrMagnitude<.0004f);
            Verify(page==Page.Map&&index>=0,"road map missing "+title);
            pinPage=index/6;
            int key=pins[index].id;
            Verify(key!=0&&pins.Count(x=>x.id==key)==1,"road map key "+title);
            Dispatch(Key.Track,index);
            road.Require(page==Page.Play&&tracked&&pin==title&&(mark-goal).sqrMagnitude<.0004f,"map-track");
            if(!follow)return;
            road.pinKey=key;
            Dispatch(Key.GuideRun,0);
        }
        void RoadHalt()
        {
            road.guideNote=notice;
            road.atHalt=pos;
            road.aimAtHalt=guideIndex<guideLine.Count?guideLine[guideIndex]:mark;
            if(tracked&&Physics.CapsuleCast(pos+Up*.34f,pos+Up*1.27f,Radius*.98f,Flat(road.aimAtHalt-pos).normalized,
                out var hit,2,Walls,QueryTriggerInteraction.Ignore))
                road.obstacle=hit.collider.name+" @ "+(hit.point-HomeValley.Offset).ToString("F3")+" n="+hit.normal.ToString("F2");
        }
        IEnumerable RoadFollow(bool gateApproach=false,bool photo=false)
        {
            road.Require(guideValid,"no-guide");
            int budget=CeilToInt(60*(15+(Range(pos,road.goal)+guideLine.Count)*.6f));
            int n=0;
            for(;n<budget&&autoRun&&tracked&&page==Page.Play&&!Inside&&!west&&!loading;n++){
                RoadTick();
                // Keep scenery streamers current along a long journey. Logic runs at
                // 60 Hz and this is deliberately not an FPS measurement.
                if(n%240==239)yield return null;
                if(photo&&Range(pos,road.goal)<5f&&pace>1f){
                    photo=false;yield return null;
                    RoadPhoto(road.mode+"-"+road.key+"-approach");
                }
            }
            RoadHalt();
            road.Require(n<budget,"timeout");
            road.Require(!autoRun&&(gateApproach||!tracked),"guide-halted");
            RoadStop();
            road.Require(Vector3.Distance(pos,road.goal)<2.14f,"destination");
        }
        void RoadGuide(bool gateApproach=false)
        {
            foreach(var unused in RoadFollow(gateApproach)){}
        }
        void RoadFace(float yaw,float pitch)
        {
            var gesture=new Vector2(DeltaAngle(cameraYaw,yaw)/.23f,(pitch-cameraTilt)/.18f)/(12*lookSpeed);
            for(int i=0;i<12;i++){Drag(gesture);RoadTick();}
            RoadRest(25);
        }
        // Let HomeValley.LateUpdate stream the nearby ward before checking
        // the live renderer. Bounds in the frustum do not prove pixel visibility.
        IEnumerable RoadLandmark(HomeValley.Address a)
        {
            var valley=Area.valley;
            var plot=Array.Find(valley.data.plots,p=>p.index==a.number);
            if(plot==null){road.Require(false,"missing-plot");yield break;}
            float yaw=cameraYaw,pitch=cameraTilt;
            var delta=plot.Point-pos;
            RoadFace(Heading(delta),Clamp(-Atan2(delta.y,Flat(delta).magnitude)*Rad2Deg,0,14));
            yield return null;
            var tr=valley.transform.Find(plot.name);
            var filter=tr?tr.GetComponent<MeshFilter>():null;
            var mesh=filter?filter.sharedMesh:null;
            var draw=tr?tr.GetComponent<MeshRenderer>():null;
            bool active=draw&&draw.enabled&&draw.gameObject.activeInHierarchy&&draw.sharedMaterial&&
                (cam.cullingMask&(1<<tr.gameObject.layer))!=0;
            bool placed=tr&&plot.name==a.name&&(tr.position-plot.Point).sqrMagnitude<.000001f&&
                Quaternion.Angle(tr.rotation,Quaternion.Euler(0,plot.angle*Rad2Deg,0))<.1f&&
                (tr.lossyScale-Vector3.one*plot.scale).sqrMagnitude<.000001f;
            bool near=mesh&&mesh.name==plot.name+" 1"&&mesh.vertexCount>0&&mesh.GetIndexCount(0)>0;
            bool framed=active&&GeometryUtility.TestPlanesAABB(GeometryUtility.CalculateFrustumPlanes(cam),draw.bounds);
            road.Require(active&&placed&&near&&framed,"landmark");
            RoadRow(roadPlots,a.id,plot.name,plot.Point,tr?tr.position:Vector3.zero,cam.transform.position,
                mesh?mesh.name:"",mesh?mesh.vertexCount:0,mesh?mesh.GetIndexCount(0):0,active,placed,near,framed);
            roadPlots.Flush();
            if(!RoadWardPixels(a,draw)&&(a.number==1||a.number==37||a.number==48))RoadPhoto("ward-"+a.number);
            RoadFace(yaw,pitch);
            road.Require((pos-road.stop).sqrMagnitude<.000025f,"landmark-drift");
        }
        IEnumerable RoadSite(HomeValley.Address a,string mode)
        {
            string name=SiteName(a);
            RoadStart(a.id,name,a.Point,mode);
            RoadPin(a.Point,name,true);
            bool photo=mode.StartsWith("seam")||mode=="story"&&(a.number==1||a.number==12||a.number==32||a.number==44||a.number==48);
            foreach(var step in RoadFollow(false,photo))yield return step;
            road.Require(road.metres>1f,"no-approach");
            if(a.kind=="story")road.Require(road.pinKey==10001+a.number,"station-key");
            var twin=Array.Find(Area.valley.data.sites,s=>s!=a&&s.x==a.x&&s.z==a.z);
            bool Chosen(HomeValley.Address site)=>!atTable&&AtOriginal&&closest==site&&markedSite==site&&
                goName=="原旅程 · "+SiteName(site);
            road.Require(Chosen(a),"wrong-action");
            if(twin!=null){
                road.other=twin.id;
                var here=pos;
                foreach(var item in new[]{twin,a}){
                    RoadPin(item.Point,SiteName(item),false);
                    RoadRest(12);
                    if(Chosen(item)&&alternative==(item==a?twin:a)&&(pos-here).sqrMagnitude<.000025f)road.switched++;
                }
                road.Require(road.switched==2,"co-located");
            }
            road.picked=closest?.id;
            road.prompt=goName;
            var p=pos-HomeValley.Offset;
            var envelope=new OldSite{slot=journey,site=a.id,x=p.x,y=p.y,z=p.z};
            road.envelope=NearOldSite(envelope,journey)&&!NearOldSite(envelope,1);
            road.Require(road.envelope,"legacy-envelope");
            if(Chosen(a)){
                Dispatch(Key.Use,0);RoadTick();road.response=notice;
                // The Editor build reaches GoWest, validates and saves locally, then
                // reports that the original application only runs in a player.
                road.Require(!west&&notice=="原旅程对话可在安卓和电脑同步版继续"&&closest==a,"F");
                road.saved=TideBook.Open(qaShelf,journey,out var copy)&&copy.inValley&&
                    (copy.safeSpot-pos).sqrMagnitude<.0004f;
                road.Require(road.saved,"checkpoint");
            }
            if(mode=="story")foreach(var step in RoadLandmark(a))yield return step;
            if(mode.StartsWith("seam")){
                road.Require(road.crossed==1&&road.crossPace>5.8f,"seam-sprint");
                road.Require(mode=="seam-S"?road.start.z>pos.z:road.start.z<pos.z,"direction");
            }
            RoadEnd();
        }

        void RoadTable()
        {
            var point=TableApproach();
            RoadStart("camp",Camp,point,"table");
            RoadPin(point,Camp,true);RoadGuide();
            road.prompt=goName;
            road.Require(atTable&&AtOriginal&&goName=="长桌  ·  坐下","camp-action");
            if(!atTable||!AtOriginal){RoadEnd();return;}
            Dispatch(Key.Use,0);RoadTick();
            RoadRest(270);
            road.Require(supper==HearthState.Sitting&&seatBlend>.89f,"chair");
            RoadPhoto("sit-"+roadCount);
            var rule=pos-HomeValley.Offset;
            var e=new OldSite{slot=journey,site="camp",x=CampRule.x,y=CampRule.y,z=CampRule.z,
                fromTable=true,returnPoint=rule};
            road.envelope=BesideTable(rule)&&NearOldSite(e,journey)&&!NearOldSite(e,1);
            road.Require(road.envelope&&Landing(pos,out _),"table-return");
            Dispatch(Key.Hearth,3);RoadRest(2);road.response=notice;
            road.Require(!west&&!HearthOpen&&notice=="原旅程对话可在安卓和电脑同步版继续","camp-legacy");
            road.saved=TideBook.Open(qaShelf,journey,out var copy)&&copy.inValley&&
                (copy.safeSpot-pos).sqrMagnitude<.0004f;
            road.Require(road.saved,"camp-checkpoint");
            RoadEnd();
        }

        Vector2 RoadAxis(Vector3 target)
        {
            float facing=Abs(DeltaAngle(camYaw,cameraYaw))>72?cameraYaw:camYaw;
            var axis=Flat(target-pos).normalized;
            return new Vector2(Vector3.Dot(Ahead(facing+90),axis),Vector3.Dot(Ahead(facing),axis));
        }
        // For unmarked cross-sections the endpoint comes from the authored deck or
        // terrain. A guide is allowed to choose the approach. Only the stick drives
        // the deck crossing, rail contact, turn and withdrawal.
        void RoadMove(Vector3 dest,bool sprint)
        {
            int limit=Min(1200,120+CeilToInt(Range(pos,dest)*26));
            for(int i=0;i<limit&&!Inside&&!loading&&Range(pos,dest)>.23f;i++)
                RoadTick(RoadAxis(dest),sprint&&Range(pos,dest)>1.7f);
            RoadRest(18);
            road.Require(Range(pos,dest)<.32f&&Abs(pos.y-dest.y)<.55f,"manual-target");
        }
        void RoadApproach(string id,Vector3 point)
        {
            RoadStart(id,id,point,"approach");
            SetPoint(point,id);guideReady=false;GuideStep(mark);Dispatch(Key.GuideRun,0);
            RoadGuide();
            RoadMove(point,false);
            RoadStop();RoadEnd();
        }
        void RoadRail()
        {
            // Probe the foot of the rail from the stream bed, not only on the
            // bridge deck. The bank raises the capsule as it slides sideways.
            var bank=HomeValley.Point(-12.6f,233);
            RoadApproach("rail-bank",bank);
            var shoulder=HomeValley.Point(-11,229);
            RoadStart("bridge-below","溪桥南栏",shoulder,"stick");
            RoadMove(shoulder,false);
            var bed=HomeValley.Point(-8,230);
            RoadMove(bed,false);
            RoadMove(HomeValley.Point(-8,232.04f),false);
            Debug.Log($"TIDE RAIL before={pos-HomeValley.Offset}");
            for(int j=0;j<24;j++)RoadTick(RoadAxis(HomeValley.Point(-10,231)),true);
            RoadRest(18);
            Debug.Log($"TIDE RAIL after={pos-HomeValley.Offset} wall={Occupied(pos)}");
            RoadMove(bed,false);RoadMove(shoulder,false);
            RoadStop();RoadEnd();
        }
        void RoadBridge()
        {
            var p=HomeValley.Offset+new Vector3(-2.6f,3.71f,233);
            Vector3 westBank=HomeValley.Point(-12.6f,233),eastBank=HomeValley.Point(7.4f,233);
            RoadApproach("bridge-approach",westBank);
            foreach(int sign in new[]{1,-1}){
                Vector3 end=sign>0?eastBank:westBank;
                RoadStart(sign>0?"bridge-E":"bridge-W","溪桥",end,"stick");
                RoadMove(p,true);
                road.Require(Abs(pos.y-p.y)<.09f,"bridge-height");
                var toward=p+Vector3.forward*(sign*2);
                for(int k=0;k<58;k++)RoadTick(RoadAxis(toward));
                RoadRest(15);
                float offset=(pos.z-p.z)*sign;
                road.Require(offset>.85f&&offset<1.08f&&!Occupied(pos)&&Occupied(pos+Vector3.forward*(sign*.12f)),"rail");
                RoadMove(p,false);RoadMove(end,true);
                RoadStop();RoadEnd();
            }
            var far=HomeValley.Point(-18,-47);
            var near=HomeValley.Point(.6f,-47);
            RoadApproach("practice-approach",far);
            foreach(var end in new[]{near,far}){
                RoadStart(end==near?"drum-E":"drum-W","铜盘桥",end,"stick");
                RoadMove(OnBridge(-8.75f),true);
                road.Require(Abs(pos.y-OnBridge(-8.75f).y)<.03f,"deck-height");
                RoadMove(end,true);
                RoadStop();RoadEnd();
            }
        }
        IEnumerator RoadGates()
        {
            for(int j=0;j<3;j++){
                var door=TideLayout.Gates[j];
                var target=door-Vector3.forward*1.45f;
                var name=Portal[j]+"  ·  "+Region[j+1];
                RoadStart("gate-"+j,name,target,"physical-gate");
                RoadPin(target,name,true);
                foreach(var step in RoadFollow(true))yield return step;
                road.Require(!Inside&&pos.z<door.z&&Abs(pos.x-door.x)<1.5f&&Range(pos,door)>1.7f,"outside");
                road.prompt=notice;
                if(Range(pos,door)<4){
                    Vector3 before=pos;
                    for(int i=0;i<100&&!Inside&&!loading;i++){
                        before=pos;move=RoadAxis(door+Vector3.forward);cameraIdle+=Step;
                        PlayFrame(Step,false);
                    }
                    road.Require(before.z<door.z&&pos.z>=door.z&&grounded&&Inside&&gate==j&&loading,"crossing");
                    while(loading)yield return null;
                    road.Require(Inside&&Zone==j+1&&page==Page.Play,"arrive");
                    if(Inside){
                        road.response=Region[Zone];
                        road.saved=TideBook.Open(qaShelf,journey,out var active)&&active.inValley&&
                            (active.safeSpot-(door-Vector3.forward*4.2f)).sqrMagnitude<.0004f;
                        road.Require(road.saved,"outside-checkpoint");
                        Dispatch(Key.Exit,0);
                        var here=pos;
                        RoadRest(30);
                        road.Require(!Inside&&Zone==0&&grounded&&SafeEdge(pos)&&!autoRun&&!heldSprint&&
                            Range(pos,door-Vector3.forward*4.2f)<.02f&&Range(pos,here)<.005f,"same-exit");
                    }
                }else road.Require(false,"gate-not-tested");
                RoadEnd();
                yield return null;
            }
            RoadTable();
        }
        void RoadPhoto(string title)
        {
            // Let Unity run LateUpdate before calling this so the old village
            // streamers have had the same opportunity to swap meshes as on screen.
            inspectBatch=true;
            try{Picture(Path.Combine(roadDir,title),896,504);}
            finally{inspectBatch=false;}
        }
        IEnumerator RoadProof()
        {
            Verify(Checking&&page==Page.Title&&!loading&&field==hub,"road isolation");
            string run=Environment.GetEnvironmentVariable("TIDE_ROAD_NAME");
            if(string.IsNullOrEmpty(run))run=DateTime.UtcNow.ToString("yyyyMMdd-HHmmss-fff");
            Verify(run.Length<80&&run.All(c=>char.IsLetterOrDigit(c)||c=='-'||c=='_'),"road run name");
            roadDir=Path.Combine(Proof,"roads",run);
            Verify(!Directory.Exists(roadDir),"unique evidence path");
            Directory.CreateDirectory(roadDir);
            var part=Environment.GetEnvironmentVariable("TIDE_ROAD_PART")??"all";
            Verify(new[]{"all","sites","story","sides","links","edge","rail"}.Contains(part),"road section");
            Debug.Log($"TIDE ROAD start={part} workers={UnityEditor.AssetDatabase.DesiredWorkerCount} graphics={SystemInfo.graphicsDeviceType}");
            using var log=new StreamWriter(Path.Combine(roadDir,"legs.csv"),false,new System.Text.UTF8Encoding(true));
            using var trace=new StreamWriter(Path.Combine(roadDir,"trace.csv"),false,new System.Text.UTF8Encoding(true));
            using var wards=new StreamWriter(Path.Combine(roadDir,"landmarks.csv"),false,new System.Text.UTF8Encoding(true));
            roadPlots=wards;
            wards.WriteLine("id,plot,expected,actual,eye,mesh,vertices,indices,active,placed,near,in_frustum");
            roadLog=log;roadTrail=trace;
            log.WriteLine("n,mode,id,title,key,ok,issues,from_world,target_world,arrival_world,arrival_rule,error_m,ticks,travel_m,peak_mps,max_dxz,max_dy,air_ticks,max_air_s,first_air_world,occupied_ticks,first_overlap_world,safe,drift_m,arrival_visible,reverse_visible,eye_world,reverse_world,min_boom,max_eye_step,visible_samples,camera_samples,twin,swaps,selected,prompt,response,envelope,saved,seam_count,seam_rule,seam_mps,wet_ticks,notice,guide_notice,halt_world,aim_world,obstacle,first_hidden_world");
            trace.WriteLine("n,id,tick,total,rule,world,grounded,overlap,mps,dy,follow,tracked,point,points,eye,boom,visible,district,wet,seam");
            var shelf=new TideCompanyMemory();
            qaShelf=shelf;
            Dispatch(Key.Slot,3);Dispatch(Key.Start,0);
            for(int i=0;i<45;i++)PlayFrame(Step,false);
            Verify(page==Page.Play&&journey==3&&saveAllowed&&grounded&&SafeEdge(pos)&&
                (pos-Area.spawn).sqrMagnitude<.01f&&atTable&&AtOriginal,"road origin");
            var catalogue=Area.valley.data.sites;
            Verify(Area.valley.data.plots.Select(p=>p.index).OrderBy(n=>n).SequenceEqual(Enumerable.Range(1,48)),"48 ward models");
            var story=catalogue.Where(a=>a.kind=="story").OrderBy(a=>a.number).ToArray();
            var groups=catalogue.GroupBy(a=>(a.x,a.z)).ToArray();
            Verify(catalogue.Length==141&&catalogue.Select(a=>a.id).Distinct().Count()==141&&groups.Length==119&&
                groups.Count(g=>g.Count()==2)==22&&story.Select(a=>a.number).SequenceEqual(Enumerable.Range(1,48)),
                "141 old keys, 119 locations, 22 pairs, 48 stations");
            Verify(catalogue.All(a=>(a.Point-HomeValley.Offset-new Vector3(a.x,a.y,a.z)).sqrMagnitude<.00000001f),"one transform");
            yield return null;
            RoadPhoto("camp");
            if(part=="all"||part=="sites"||part=="story"){
                foreach(var site in story){
                    foreach(var partStep in RoadSite(site,"story"))yield return partStep;
                    yield return null;
                    if(site.number==1||site.number%6==0||site.number==47||site.number==44)
                        RoadPhoto("story-"+site.number);
                }
                for(int n=0;n<2;n++){
                    // Wait for stamina to recover naturally before both sprint runs.
                    for(int k=0;k<380;k++)PlayFrame(Step,false);
                    foreach(var partStep in RoadSite(story[46+n],n==0?"seam-S":"seam-N"))yield return partStep;
                    yield return null;
                }
            }
            if(part=="all"||part=="sites"||part=="sides"){
                foreach(int index in new[]{0,1}){
                    var sites=groups.Where(g=>g.Count()>index).Select(g=>g.ElementAt(index)).Where(a=>a.kind!="story").ToList();
                    while(sites.Count>0){
                        var next=sites.OrderBy(s=>(s.Point-pos).sqrMagnitude).First();
                        sites.Remove(next);foreach(var partStep in RoadSite(next,"other"))yield return partStep;
                        yield return null;
                    }
                }
                RoadTable();
                yield return null;
            }
            
            if(part=="all"||part=="links"){
                RoadBridge();
                yield return null;
                RoadPhoto("drum");
                var gates=RoadGates();
                while(gates.MoveNext())yield return gates.Current;
                yield return null;
            }
            if(part=="all"||part=="edge"){
                RoadEdge();
                yield return null;
            }
            if(part=="all"||part=="rail"){RoadRail();yield return null;}
            Verify(shelf.pages.Keys.All(k=>k.StartsWith(TideBook.Key(3),StringComparison.Ordinal))&&
                !shelf.pages.ContainsKey(TideBook.Key(1))&&!shelf.pages.ContainsKey(TideBook.Key(2)),"scratch slot");
            Debug.Log($"TIDE ROAD summary section={part} legs={roadCount} failed={roadFails} metres={roadLength:F2} ticks={roadTicks} shelf={shelf.writes}");
            Verify(roadCount>0&&roadFails==0,"road failures "+roadFails);
        }

        void RoadEdge()
        {
            // Same bounds and interpolation seam as ValleyGround.HeightField.At.
            // Approach each transect on foot, cross it in both directions. A
            // diagonal traverses both joins at the original grid corner.
            var sections=new (string id,int x,int z,int dx,int dz)[]{
                ("S",32,-66,0,-1),("SW",-238,-66,-1,-1),
                ("W",-238,195,-1,0),("NW",-238,456,-1,1),
                ("N",46,456,0,1),("NE",232,456,1,1),
                ("E",232,195,1,0),("SE",232,-66,1,-1)};
            foreach(var c in sections){
                var near=HomeValley.Point(c.x-c.dx*4,c.z-c.dz*4);
                var far=HomeValley.Point(c.x+c.dx*4,c.z+c.dz*4);
                RoadApproach("grid-"+c.id,near);
                foreach(var goal in new[]{far,near}){
                    RoadStart(c.id+(goal==far?"-out":"-in"),"地形接缝",goal,"stick");
                    RoadMove(goal,true);
                    RoadStop();
                    var here=pos-HomeValley.Offset;
                    float sign=goal==far?1:-1;
                    road.Require((c.dx==0||sign*c.dx*(here.x-c.x)>3f)&&
                        (c.dz==0||sign*c.dz*(here.z-c.z)>3f),"edge");
                    RoadEnd();
                }
            }
        }
    }
}
#endif
