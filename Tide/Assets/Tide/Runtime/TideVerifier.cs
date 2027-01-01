#if UNITY_EDITOR
using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using UnityEditor;
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    // A batch-only in-memory journey in real Play Mode. The editor must be started
    // with -executeMethod Milk.Tide.TideCheck.Run. No QA actions ship in a build.
    public sealed partial class TideGame
    {
        const string Flag="Milk.Tide.PlayTest";
        // Keep the batch journey isolated through OnApplicationQuit, even after
        // removing the launch marker just before EditorApplication.Exit.
        static bool closingSurvey;
        static bool Checking=>Application.isBatchMode&&(closingSurvey||SessionState.GetBool(Flag,false));
        static string Proof=>Path.GetFullPath("Builds/PlayCheck");
        static string ExpansionLabel()
        {
            var name=Environment.GetEnvironmentVariable("TIDE_MARKET_TAG");
            if(string.IsNullOrEmpty(name))name="Route-"+DateTime.UtcNow.ToString("yyyyMMdd-HHmmss-fff");
            if(!System.Text.RegularExpressions.Regex.IsMatch(name,@"\A[A-Za-z0-9_-]{1,50}\z"))
                throw new ArgumentException("Invalid TIDE_MARKET_TAG");
            string folder=Path.Combine(Proof,"MarketProof",name);
            if(Directory.Exists(folder)||File.Exists(folder))throw new IOException("Use a new TIDE_MARKET_TAG");
            return name;
        }
        int passed;
        IEnumerator Survey()
        {
            Directory.CreateDirectory(Proof);
            var check=Environment.GetEnvironmentVariable("TIDE_LONG_PLAY")=="1"?LongReplay():SessionState.GetBool(Flag+".reel",false)?MotionReel():RunSurvey();
            while(true){
                bool ok=false;
                try{ok=check.MoveNext();}
                catch(Exception ex){Debug.LogException(ex);FinishSurvey(3);yield break;}
                if(!ok)break;
                yield return check.Current;
            }
            FinishSurvey(0);
        }
        void FinishSurvey(int code)
        {
            Debug.Log($"TIDE QA end={code} pass={passed}");
            closingSurvey=true;
            saveAllowed=changed=false;
            SessionState.SetBool(Flag,false);
            SessionState.SetBool(Flag+".reel",false);
            EditorApplication.Exit(code);
        }
        void Verify(bool success,string what)
        {
            if(!success)throw new InvalidOperationException($"TIDE QA {what} zone={field?.zone} at={pos} page={page}");
            passed++;
        }
        Color32[] Picture(string name,int w=1280,int h=720,bool pixels=false)
        {
            var rt=RenderTexture.GetTemporary(w,h,24,RenderTextureFormat.ARGB32,RenderTextureReadWrite.Default,2);
            var prev=RenderTexture.active;
            var tex=new Texture2D(w,h,TextureFormat.RGB24,false);
            try{
                cam.targetTexture=rt;cam.aspect=(float)w/h;
                if(inspectBatch)UpdateMetrics();
                if(studio)StudioTick(0);
                cam.Render();
                RenderTexture.active=rt;
                tex.ReadPixels(new Rect(0,0,w,h),0,0);tex.Apply();
                if(name!=null)File.WriteAllBytes(Path.Combine(Proof,name+".png"),tex.EncodeToPNG());
                return pixels?tex.GetPixels32():null;
            }finally{
                RenderTexture.active=prev;cam.targetTexture=null;cam.ResetAspect();
                RenderTexture.ReleaseTemporary(rt);Destroy(tex);
            }
        }
        // This walk covers the close tree LOD, which often doesn't appear
        // in the stopped, station-facing views. Six images per pose, same time.
        IEnumerator BrushRun(string run)
        {
            Verify(System.Text.RegularExpressions.Regex.IsMatch(run,@"^[a-zA-Z0-9_]+$"),"brush name");
            var path=Path.Combine("Brush",run);
            Directory.CreateDirectory(Path.Combine(Proof,path));
            using var log=new StreamWriter(Path.Combine(Proof,path,"run.csv"));
            log.WriteLine("step,x,z,distance,total,live,old");
            qaShelf=new TideCompanyMemory();
            Dispatch(Key.Slot,3);Dispatch(Key.Start,0);
            for(int j=0;j<45;j++)PlayFrame(Step,false);
            var goal=TideLayout.Gates[1]-Vector3.forward*1.45f;
            SetPoint(goal,Portal[1]);guideReady=false;GuideStep(mark);Dispatch(Key.GuideRun,0);
            int count=0,hidden=0,prior=0,snaps=0;
            for(int n=1;n<=13200&&tracked&&autoRun&&!loading;n++){
                TickQA(1);
                if(n%(n<=2850?12:54)!=0)continue;
                yield return null;
                var cast=System.Array.FindAll(pivot.GetComponentsInChildren<Renderer>(),
                    r=>r.enabled&&!r.forceRenderingOff&&r.shadowCastingMode!=UnityEngine.Rendering.ShadowCastingMode.ShadowsOnly);
                var saved=System.Array.ConvertAll(cast,r=>r.shadowCastingMode);
                string prefix=Path.Combine(path,n.ToString("D5"));
                try{
                    PrepareLensQA(1280,720);
                    foreach(var r in cast)r.shadowCastingMode=UnityEngine.Rendering.ShadowCastingMode.Off;
                    Color32[] Frame(int mode,bool off){
                        ValleyProps.sightComparison=mode;
                        foreach(var r in cast)r.forceRenderingOff=off;
                        return Picture(null,480,270,true);
                    }
                    var a=Frame(0,false);var b=Frame(0,true);
                    var c=Frame(3,false);var d=Frame(3,true);
                    var e=Frame(2,false);var f=Frame(2,true);
                    int refN=0,live=0,old=0;
                    for(int k=0;k<e.Length;k++)if(PixelDelta(e[k],f[k])>30){
                        refN++;
                        if(PixelDelta(a[k],b[k])>15)live++;
                        if(PixelDelta(c[k],d[k])>15)old++;
                    }
                    count++;
                    log.WriteLine(System.FormattableString.Invariant($"{n},{pos.x:F3},{pos.z:F3},{Range(pos,goal):F2},{refN},{live},{old}"));
                    if(refN<220||live<.95f*refN)hidden++;
                    if(old<.95f*refN)prior++;
                    if((old<.95f*refN||live<.95f*refN)&&snaps++<48){
                        foreach(var r in cast)r.forceRenderingOff=false;
                        ValleyProps.sightComparison=3;Picture(prefix+"-old");
                        ValleyProps.sightComparison=0;Picture(prefix+"-live");
                    }
                }finally{
                    ValleyProps.sightComparison=0;
                    for(int j=0;j<cast.Length;j++){
                        cast[j].forceRenderingOff=false;cast[j].shadowCastingMode=saved[j];
                    }
                }
            }
            Debug.Log($"TIDE BRUSH n={count} hidden={hidden} prior={prior} gate={Range(pos,goal):F2} location={pos:F2}");
            Verify(hidden==0,"foreground canopy obscured the guide walk");
            Verify(count>250&&grounded&&!Inside&&!loading&&Range(pos,goal)<2.2f,"tree path and flower gate");
        }

        void TickQA(int n,Vector2 input=default,bool poseAll=true)
        {
            for(int i=0;i<n&&!loading;i++){
                clock+=Step;cameraIdle+=Step;
                if(studio){StudioTick(Step);continue;}
                move=input;
                if(page==Page.Play){StepWorld(Step);ClearTaps();}
                if(loading)return;
                if(studio)continue;
                if(poseAll||i==n-1){
                    RenderPose(Step);FollowCamera(Step);sky.Tick(Step,false);
                    RenderFight(Step);field.beacon.Tick(Step,cam,pos,false);
                    fx.Tick(Step,cam,false);
                }
            }
        }
        void NearGate(int n)
        {
            ResetPlace(TideLayout.Gates[n]-Vector3.forward*3,0);
            TickQA(74,Vector2.up);
            Verify(Inside&&gate==n&&loading,"enter "+n);
        }
        void CheckHome(int i)
        {
            var p=TideLayout.Gates[i]-Vector3.forward*4.2f;
            Verify(field==hub&&!Inside&&!loading&&page==Page.Play&&Range(pos,p)<.1f,"return "+i);
            Verify(!Occupied(pos)&&SafeEdge(pos),"landing "+i);
            TickQA(2);
            Verify(Range(pos,p)<.1f&&head==Vector2.zero&&!autoRun&&!heldSprint,"stationary after return "+i);
        }
        void CheckMap()
        {
            Panel(Page.Map);
            Verify(page==Page.Map&&pins.Count>6&&field.chart.paper&&cam.cullingMask==0,"chart ready");
            Verify(charts[Zone]==field.chart,"cached chart owner");
            var retained=field.chart.paper;
            delayNote=delayBanner=0;
            inspectBatch=true;
            try{Picture(Area.zone+"-map",1440,810);}
            finally{inspectBatch=false;}
            Verify(retained&&retained.width>=512&&playBatch!=null,"chart image retained");
            // Actual touch width, including padding. On a marker the player
            // should still be able to select any of the other five labels.
            var bounds=Box(0,0,559,559);
            for(int index=0;index<pins.Count;index++){
                pinPage=index/6;
                Vector2 here=field.chart.Place(pins[index].pos,bounds);
                int count=PinPositions(bounds,here);
                bool valid=count>0;
                for(int n=0;n<count;n++){
                    var point=pinDots[n];
                    valid&=Wide(bounds,-21).Contains(point)&&Vector2.Distance(point,here)>=44;
                    for(int k=0;k<n;k++)valid&=!Mid(point.x,point.y,42,42).Overlaps(Mid(pinDots[k].x,pinDots[k].y,42,42));
                }
                Verify(valid,"chart overlaps "+index);
            }
            Debug.Log("TIDE QA chart "+Area.zone+" pins="+pins.Count);
            pinPage=0;Panel(Page.Play);TickQA(2);
            Verify(cam.cullingMask!=0,"chart restores the world");
        }
        void VerifyAudio()
        {
            // Exercise the same sources and mixer as the live player, without
            // writing settings or jumping the player between maps.
            var owner=new GameObject("Region score test");
            var mix=owner.AddComponent<TideSound>();
            try{
                mix.Volumes(.6f,.8f,.4f);
                mix.StartMusic();
                mix.CheckSkillLines(Verify);
                void WaitMix(string place, int ticks, bool fight=false)
                {
                    for(int j=0;j<ticks;j++)mix.Tick(.1f,0f,true,fight,false,place);
                }
                float Gain(string clip)
                {
                    foreach(var source in owner.GetComponents<AudioSource>())
                        if(source.clip&&source.clip.name==clip)return source.volume;
                    return 0f;
                }
                WaitMix("溪边营地",60);
                for(int j=0;j<8;j++)WaitMix(j%2==0?"奶花苔林":"溪边营地",14);
                Verify(Gain("loop_pier")>.2f&&Gain("loop_forest")==0,"border stability");
                foreach(var route in new[]{("奶花苔林","loop_forest"),("水车磨坊","loop_river"),
                    ("东岭栈道","loop_ridge"),("晾潮埠","tide")})
                {
                    WaitMix(route.Item1,80);
                    Verify(Gain(route.Item2)>.2f,"district "+route.Item1);
                }
                foreach(var route in new[]{(Shore.Isles,"loop_isles"),(Shore.City,"loop_city"),(Shore.Sea,"loop_sea")})
                {
                    mix.Approach((int)route.Item1-1,.88f);WaitMix("晾潮埠",22);
                    Verify(Gain(route.Item2)>.045f&&Gain("tide")>.133f,"preview "+route.Item1);
                    mix.Approach(-1,0);WaitMix("晾潮埠",60);
                    Verify(Gain(route.Item2)==0&&Gain("tide")>.2f,"withdraw preview "+route.Item1);
                    mix.Approach((int)route.Item1-1,1);WaitMix("晾潮埠",20);
                    AudioSource hint=null;
                    foreach(var source in owner.GetComponents<AudioSource>())
                        if(source.clip&&source.clip.name==route.Item2)hint=source;
                    Verify(hint&&hint.volume>.05f,"ready at threshold "+route.Item1);
                    mix.Enter(route.Item1);mix.LandMusic(null);WaitMix(null,60);
                    Verify(hint&&hint.clip&&hint.clip.name==route.Item2&&hint.volume>.2f,"retained preview source "+route.Item1);
                    Verify(Gain(route.Item2)>.2f&&Gain("tide")==0,"portal "+route.Item1);
                    WaitMix(null,50,true);
                    Verify(Gain("loop_battle")>.15f&&Gain(route.Item2)<.001f,"battle mix");
                    mix.Boss(true);WaitMix(null,70,true);
                    Verify(Gain("loop_boss")>.15f&&Gain("loop_battle")<.01f,"boss music");
                    mix.Boss(false);WaitMix(null,65,true);
                    Verify(Gain("loop_battle")>.15f&&Gain("loop_boss")<.01f,"leave boss music");
                    WaitMix(null,90);
                    Verify(Gain("loop_battle")==0&&Gain(route.Item2)>.2f,"restore score");
                    mix.Enter(Shore.Pier);mix.LandMusic("晾潮埠");WaitMix("晾潮埠",60);
                    Verify(Gain("tide")>.2f&&Gain(route.Item2)==0,"portal return");
                }
                mix.Volumes(0,1,.4f);
                Verify(Gain("tide")==0&&Gain("amb_pier")>0,"music mute");
                mix.Volumes(.6f,1,0);
                Verify(Gain("tide")>.2f&&Gain("amb_pier")==0,"ambience mute");
                mix.StopForTravel();mix.StartMusic();WaitMix("溪边营地",60);
                Verify(Gain("loop_pier")>.2f,"resume score");
                mix.Volumes(0f,0f,0f,.8f);
                foreach (var card in roster.cards)
                {
                    mix.Cue("swap");
                    mix.Swing(card.id,0,.5f,.19f);
                    Verify(Gain(card.id+"_a")>0||Gain(card.id+"_b")>0,"exertion "+card.id);
                    mix.Swing(card.id,4,.7f,.25f);
                    Verify(Gain(card.id+"_skill")>0,"skill line "+card.id);
                    mix.Swing(card.id,1,.5f,.2f);
                    Verify(Gain(card.id+"_skill")>0,"combo never interrupts a line");
                    mix.Cue("swap");
                    mix.Swing(card.id,3,.65f,.34f);
                    Verify(Gain(card.id+"_a")>0||Gain(card.id+"_b")>0,"charged effort "+card.id);
                    mix.Swing(card.id,5,1f,.36f);
                    Verify(Gain(card.id+"_skill")>0,"burst line "+card.id);
                }
#if UNITY_EDITOR
                mix.Volumes(0f,1f,0f,0f);
                foreach (var card in roster.cards)
                for (int move=0; move<6; move++)
                {
                    mix.StopForTravel();
                    mix.StartMusic();
                    mix.Swing(card.id,move,.5f,.16f);
                    Verify(mix.CheckStroke(card.id,move,0),"prepare "+card.id+" "+move);
                    mix.Release(card.id,move);
                    Verify(mix.CheckStroke(card.id,move,1),"no premature contact "+card.id+" "+move);
                    mix.CancelSwing();
                    Verify(mix.CheckStroke(card.id,move,1),"natural tail survives recovery "+card.id+" "+move);
                    Verify(!mix.CheckStroke(card.id,move,0),"windup cleared on recovery "+card.id+" "+move);
                    mix.Impact(card.id,move,false);
                    Verify(mix.CheckStroke(card.id,move,2),"confirmed contact "+card.id+" "+move);
                }
                // Same weapon across all targets. Neither its release nor a
                // late cancellation can manufacture a surface at a distance.
                string[] materials={"wood","metal","glass","stone","cloth"};
                int[] ids={1874,1878,1889,1924,1865};
                for(int i=0;i<ids.Length;i++){
                    mix.StopForTravel();mix.StartMusic();mix.Volumes(0,1,0,0);
                    mix.Swing("tide_swift",0,.5f,.16f);mix.Release("tide_swift",0);
                    foreach(var kind in materials)Verify(Gain("impact_"+kind)==0,"clean air "+kind);
                    mix.Impact("tide_swift",0,false,surface:ids[i]);
                    foreach(var kind in materials)
                        Verify((Gain("impact_"+kind)>0)==(materials[i]==kind),"target surface "+ids[i]+" "+kind);
                }
                Debug.Log("TIDE QA 5 distinct impact surfaces versus a clean air swing");
                mix.StopForTravel();mix.Volumes(.6f,1,0,0);mix.StartMusic();WaitMix("溪边营地",70);
                mix.Swing("tide_swift",4,.5f,.16f);mix.Release("tide_swift",4);
                WaitMix("溪边营地",4);
                Verify(Gain("loop_pier")>.20f,"no contact duck on miss");
                mix.Impact("tide_swift",4,false);WaitMix("溪边营地",1);
                Verify(Gain("loop_pier")<.17f,"duck on confirmed skill impact");
                mix.StopForTravel();mix.StartMusic();WaitMix("溪边营地",55);
                foreach(var key in new[]{"click","loot","gadget","jump","land","dash","dodge","glide","hurt",
                    "shield","warning","boss","break","wind","boat","heal","portal","leave","discover","victory"}){
                    mix.StopForTravel();mix.StartMusic();mix.Cue(key);
                    Verify(Gain("foley_"+key)>0,"foley "+key);
                }
                foreach(var floor in new[]{"wood","grass","tile","shingle","brook"})
                    for(int i=0;i<3;i++)Verify(Resources.Load<AudioClip>("Sound/Passes/boot_"+floor+"_"+i),"boots "+floor+i);
                Debug.Log("TIDE QA gate approach/retreat/handoff, hit duck, 20 foley cues, 15 footsteps");
                Debug.Log("TIDE QA 25 actors x 6 attacks x prepare / release / confirmed contact");
#endif
                mix.Volumes(0f,0f,0f,0f);
                foreach(var source in owner.GetComponents<AudioSource>())
                    Verify(!source.isPlaying||source.volume==0,"all buses muted");
                Debug.Log("TIDE QA 25 actors voice / jab and charge / skill and burst / no repeated cries");
                Debug.Log("TIDE QA audio 8 districts / border / battle / independent mute / resume");
            }finally{mix.StopForTravel();Destroy(owner);}
        }
        IEnumerator RunSurvey()
        {
            while(loading)yield return null;
            if(Environment.GetEnvironmentVariable("TIDE_FIELD_COMBAT") is "full" or "smoke"){
                var fieldProof=FieldCombatProof();
                while(fieldProof.MoveNext())yield return fieldProof.Current;
                yield break;
            }

            if(Environment.GetEnvironmentVariable("TIDE_HZ_QA")=="1"){VerifyPacing();yield break;}
            if(Environment.GetEnvironmentVariable("TIDE_EAR") is "full" or "smoke"){
                var ear=EarProof();while(ear.MoveNext())yield return ear.Current;yield break;
            }
            if(Environment.GetEnvironmentVariable("TIDE_BRUSH_RUN") is string walkTag && walkTag.Length>0){
                var walk=BrushRun(walkTag);while(walk.MoveNext())yield return walk.Current;yield break;
            }
            if(Environment.GetEnvironmentVariable("TIDE_ROAD_PROOF")=="1"){
                var roads=RoadProof();
                while(roads.MoveNext())yield return roads.Current;
                yield break;
            }
            if(Environment.GetEnvironmentVariable("TIDE_WADE_QA")=="1"){
                var wade=VerifyWade();
                while(wade.MoveNext())yield return wade.Current;
                yield break;
            }
            if(Environment.GetEnvironmentVariable("TIDE_CONTACT_FILM")=="1"){
                var dry=ContactProof();
                while(dry.MoveNext())yield return dry.Current;
                yield break;
            }
            if(Environment.GetEnvironmentVariable("TIDE_BENCHMARK")=="1"||Environment.GetEnvironmentVariable("TIDE_FILM")=="1"){
                var probe=PlayProof(Environment.GetEnvironmentVariable("TIDE_FILM")=="1");
                while(probe.MoveNext())yield return probe.Current;
                yield break;
            }
            Verify(field!=null&&field==hub&&page==Page.Title,"title");
            VerifyAudio();
            cam.aspect=16f/9; TickQA(50);
            Picture("00-title");
            inspectBatch=true;
            try{
                Picture("00-title-hud",1440,810);
                Verify(hudBoard&&boardRects.Count>=62&&playBatch!=null&&playBatch.Draws>0,"native menu board");
            }finally{inspectBatch=false;}
            Begin();TickQA(45);yield return null;var emptyHud=Picture("01-start",1280,720,true);
            fade=0;delayBanner=0;delayNote=0;inspectBatch=true;
            var withHud=Picture("01-controls",1280,720,true);
            inspectBatch=false;
            int modified=0;
            for(int n=0;n<emptyHud.Length;n++)if(PixelDelta(emptyHud[n],withHud[n])>60)modified++;
            Debug.Log("TIDE HUD pixels changed="+modified+" draws="+playBatch?.Draws);
            int topLeft=0,bottomRight=0;
            for(int y=0;y<100;y++)for(int x=0;x<224;x++){
                int a=(719-y)*1280+x,b=(y+65)*1280+1056+x;
                if(PixelDelta(emptyHud[a],withHud[a])>70)topLeft++;
                if(PixelDelta(emptyHud[b],withHud[b])>70)bottomRight++;
            }
            Debug.Log("TIDE HUD map="+topLeft+" attack="+bottomRight);
            Verify(modified>18000&&modified<520000&&topLeft>4500&&bottomRight>2800&&playBatch!=null,"player controls visible");
            Verify(playBatch.Draws<=2,"icons grouped without cutting controls");
            inspectBatch=true;
            try{
                foreach(Page panel in new[]{Page.Settings,Page.Memo,Page.Party,Page.Down}){
                    page=panel;
                    Picture("01-panel-"+page,1440,810);
                    Verify(playBatch!=null&&playBatch.Draws>0&&targets.Count>0,"panel actions "+page);
                }
                page=Page.Settings;Picture("01-panel-wide",2400,1080);
                page=Page.Play;VerifyLayout();
            }finally{page=Page.Play;inspectBatch=false;}
            VerifyMinutes();
            Debug.Log($"TIDE QA hub spawn {pos}, camera {cam.transform.position}");
            yield return null;
            string bindings=Environment.GetEnvironmentVariable("TIDE_READINGS");
            if(!string.IsNullOrEmpty(bindings)){
                var reading=ReadingRooms(bindings);while(reading.MoveNext())yield return reading.Current;
                yield break;
            }
            string packRun=Environment.GetEnvironmentVariable("TIDE_PACK_VIEW");
            if(!string.IsNullOrEmpty(packRun)){
                var sample=PackViews(packRun);while(sample.MoveNext())yield return sample.Current;
                yield break;
            }
            string frameRun=Environment.GetEnvironmentVariable("TIDE_FRAMING");
            if(!string.IsNullOrEmpty(frameRun)){
                var frames=FramingShots(frameRun);while(frames.MoveNext())yield return frames.Current;
                yield break;
            }
            string wallRun=Environment.GetEnvironmentVariable("TIDE_OBSTRUCTION");
            if(!string.IsNullOrEmpty(wallRun)){
                var wall=WallProof(wallRun);while(wall.MoveNext())yield return wall.Current;
                yield break;
            }
            if(Environment.GetEnvironmentVariable("TIDE_SHORES")=="1"){
                var coast=ExploreShores();while(coast.MoveNext())yield return coast.Current;
                yield break;
            }
            if(Environment.GetEnvironmentVariable("TIDE_GARDEN_PASS")=="1"){
                IEnumerator run=Environment.GetEnvironmentVariable("TIDE_MARKET_MODE") switch {
                    "market"=>MarketQA(), "rose"=>RoseQA(), "city"=>CourtyardQA(), "port"=>CloudQA(), "frost"=>FrostQA(),
                    _=>throw new ArgumentException("TIDE_MARKET_MODE must be market, city, port or frost")
                };
                while(run.MoveNext())yield return run.Current;
                yield break;
            }
            if(Environment.GetEnvironmentVariable("TIDE_VILLAGE_QA")=="1"){
                CheckVillageRoutes();yield break;
            }
            if(Environment.GetEnvironmentVariable("TIDE_PORCH_QA")=="1"){
                var porch=PorchGuides();while(porch.MoveNext())yield return porch.Current;
                yield break;
            }
            if(Environment.GetEnvironmentVariable("TIDE_TRIAL_QA")=="1"){
                var onlyTrials=TrialSurvey();while(onlyTrials.MoveNext())yield return onlyTrials.Current;
                yield break;
            }
            if(Environment.GetEnvironmentVariable("TIDE_COTTAGE_QA")=="1"){
                VerifyCraft();yield return null;yield break;
            }
            if(Environment.GetEnvironmentVariable("TIDE_PRACTICE_ONLY")=="1"){
                foreach(var step in VerifyWorkshop())yield return step;
                foreach(var step in VerifyHearth())yield return step;
                var faultQA=BoundarySurvey();while(faultQA.MoveNext())yield return faultQA.Current;
                yield return null;yield break;
            }
            VerifyWings();VerifyValley();VerifyMenus();
            VerifyCraft();VerifyRidge();VerifyCompany();VerifyJournal();VerifyMotion();VerifyGuard();
            foreach(var step in VerifyWorkshop())yield return step;
            foreach(var step in VerifyHearth())yield return step;
            var edgeQA=BoundarySurvey();while(edgeQA.MoveNext())yield return edgeQA.Current;
            var trialsQA=TrialSurvey();while(trialsQA.MoveNext())yield return trialsQA.Current;
            Calm();Guard();FreshParty();ResetPlace(Area.spawn,Area.yaw);ResetTrail();
            Panel(Page.Party);
            for(int i=0;i<25;i++){
                PreviewAsset(i);TickQA(40);yield return null;
                Verify(exhibit&&samplePose!=null,"actor "+i);
                Picture("cast-"+i.ToString("D2"),720,540);
                portraitZoom=1;TickQA(41);yield return null;
                Picture("face-"+i.ToString("D2"),i==23?1280:640,i==23?920:486);
                if(i==23){
                    var lids=new MaterialPropertyBlock();
                    var meshes=exhibit.GetComponentsInChildren<Renderer>(true);
                    for(int k=0;k<3;k++){
                        galleryYaw=(k-1)*43;
                        TickQA(1);yield return null;Picture("petal-angle"+k,900,900);
                        foreach(float closure in new[]{.52f,1f}){
                            lids.SetFloat("_Lid",closure);
                            foreach(var m in meshes)m.SetPropertyBlock(lids);
                            yield return null;Picture("petal-angle"+k+(closure==1?"-shut":"-half"),900,900);
                        }
                        foreach(var m in meshes)m.SetPropertyBlock(null);
                    }
                    galleryYaw=-8;
                    TickQA(91);yield return null;
                    Verify(Time.timeScale==0&&Abs(Shader.GetGlobalFloat(PreviewSeconds)-2.91667f)<.01f,"unscaled preview clock");
                    Picture("petal-natural-shut",900,900);
                    TickQA(14);yield return null;Picture("petal-natural-open",900,900);
                    PreviewMove(3);TickQA(51);yield return null;
                    Picture("petal-sprint");
                    portraitZoom=1;TickQA(41);yield return null;Picture("petal-sprint-face",960,720);
                    portraitZoom=0;TickQA(37);PreviewMove(6);TickQA(16);yield return null;
                    Picture("petal-skill");
                }
                portraitZoom=targetZoom=0;
                yield return null;
            }
            Preview(23);Choose();Verify(current==23&&page==Page.Play&&Shader.GetGlobalFloat(PreviewSeconds)==0,"switch");
            TickQA(24,Vector2.up);yield return null;Picture("02-run");heldSprint=true;
            TickQA(35,Vector2.up);yield return null;Picture("03-sprint");
            heldSprint=false;TickQA(50);AskMove(4);
            TickQA(14);yield return null;Picture("04-lift");
            TickQA(14);yield return null;Picture("04-shield");
            TickQA(86);power[current]=100;AskMove(5);TickQA(36);yield return null;Picture("05-burst");
            TickQA(31);yield return null;Picture("05-wave");
            TickQA(26);yield return null;Picture("05-pulse");
            TickQA(100);
            yield return null;
            Calm();NearGate(0);ReturnHome();CheckHome(0);
            NearGate(1);yield return null;yield return null;yield return null;
            ReturnHome();CheckHome(1);
            yield return null;
            for(int i=-1;i<3;i++){
                if(i>=0){
                    NearGate(i);
                    while(loading)yield return null;
                    Verify(Inside&&Zone==i+1,"zone "+i);
                }else ResetPlace(Area.spawn,Area.yaw);
                TickQA(40);yield return null;Picture(Area.zone+"-enter");InspectView();
                Debug.Log($"TIDE QA {Area.zone} sites={Area.spots.Count} foes={field.foes.Count} walk={Area.walk.Count} stars={field.stars.Count} lens={field.lensName}");
                Verify(field.lensName!=null,"lens");Verify(field.stars.Count==8,"star count");
                Verify(!Occupied(pos)&&SafeEdge(pos),"spawn");
                CheckMap();
                VerifyCombat();
                yield return null;
                for(int j=0;j<Area.walk.Count;j++){
                    var wp=Area.walk[j];bool on=Ground(wp,.38f,.53f,out float h);
                    if(!on||Occupied(wp))Miss($"walk {Area.zone}/{j} ground={on} wall={Occupied(wp)} {wp}");
                }
                Verify(field.cast.CheckDistanceMeshes(Area.zone),"scenic mesh bindings "+Area.zone);
                Routes();yield return null;
                UseEverySite();yield return null;VerifyRooms();yield return null;
                OpenGlass();
                for(int k=0;k<available.Count;k++){
                    SetGlass(k);TickQA(11);Verify(exhibit!=null,"glass "+k);
                    if(k<2)Picture(Area.zone+"-lens"+k);
                    if(k%5==4)yield return null;
                }
                Panel(Page.Play);
                for(int j=0;j<Area.walk.Count;j+=4){
                    var wp=Area.walk[j];var end=Area.walk[(j+1)%Area.walk.Count];
                    if(Range(wp,end)<1)continue;
                    ResetPlace(wp,Heading(end-wp));TickQA(20);
                    yield return null;Picture(Area.zone+"-walk"+j,854,480);
                }
                if(i>=0){
                    if(i==0)Panel(Page.Party);
                    else if(i==1){foreach(int id in book.party)hp[id]=0;page=Page.Down;}
                    else Panel(Page.Map);
                    Dispatch(Key.Exit,0);CheckHome(i);
                    Verify(hp[current]>0&&Time.timeScale==1,"return playable");
                }
                yield return null;
            }
            Verify(book.vistas.Count==97,"all views");
            Verify(visitCount==51&&rideCount==10&&travelTests==6,"interactions and rides");
            Verify(routeFaults==0&&book.Total==32,"route checks "+routeFaults);
        }
    }
}
#endif
