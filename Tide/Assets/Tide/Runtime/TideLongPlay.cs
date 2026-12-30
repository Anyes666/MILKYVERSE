#if UNITY_EDITOR
using System;
using System.Collections;
using System.IO;
using UnityEngine;
using UnityEngine.Profiling;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        // Batch-only in-memory journey. One input update, one PlayFrame and one
        // camera submission per player loop, without movie capture or readback.
        static readonly string[] LongRoutes={"camp","house","ridge","fight"};
        static readonly string[] LongPhases={"warm","before","continuous","after"};
        static readonly int[] LongRounds={1,3,5,3};
        const double LongSeconds=60;
        const string LongSchema=
            "d:elapsed_s d:end_s d:wall_s f:dt_s i:frame i:steps "+
            "f:x f:y f:z f:yaw f:cameraYaw f:pitch f:boom f:stickX f:stickY "+
            "i:district i:node i:command i:sprint i:ground i:actor i:action f:hp f:fuel "+
            "i:engaged i:boss i:battle i:hits i:enemyMoves i:released i:skills i:bursts "+
            "i:draws i:hud i:body i:teleport i:memorySample q:allocated q:reserved q:mono";

        [Serializable] sealed class LongResult
        {
            public string file,phase,route,termination="exception";
            public int round,frames,steps,switches,hits,attacks,released,skills,bursts,groupPeak;
            public int cycles,windows,books,outer,turnbacks,discontinuities,badFrames;
            public double start,seconds,battle,group,boss,harbour,ridge,sprinting,stuckMax;
            public float distance,rotation,minHealth=10000;
            public Vector3 origin,finish;
            public bool ok;
        }
        sealed class LongPath
        {
            public int node,direction=1,command;
            public float pause,swapAt=3.8f,attackAt=.32f;
            public bool dwelling;
            public Foe boss;
            public Vector3[] points;
            public LongResult stats;
        }
        // Order matches the walk through the furnished cottage in VerifyCraft.
        // All positions here are goals for the actual joystick, never player writes.
        static Vector3[] LongHouse()=>new[]{
            ValleyCraft.Outer,ValleyCraft.Porch,ValleyCraft.Threshold,ValleyCraft.Inner,ValleyCraft.Book,
            ValleyCraft.At(2,-.395f),ValleyCraft.At(1.78f,1.65f),ValleyCraft.At(-1.19f,1.58f),
            ValleyCraft.At(-1.25f,-.395f),ValleyCraft.Threshold,ValleyCraft.Porch
        };
        Vector3[] LongRidge()
        {
            var coast=Area.valley.coast;
            return new[]{
                Ridge.Start,Ridge.Fork,new Vector3(-94.65f,-.35f,-10.5f),new Vector3(-91.5f,-.35f,-13.1f),
                new Vector3(-91.5f,-.65f,-28),new Vector3(-91.5f,2.4f,-45.58f),new Vector3(-96,2.4f,-45.58f),
                new Vector3(-96,3.15f,-62),new Vector3(-83,2.7f,-62),new Vector3(-66,1,-62),
                new Vector3(-40,1,-62),new Vector3(-40,1,-53.5f),coast[7],coast[8],coast[9],coast[10],coast[11]
            };
        }
        LongPath LongFixture(int route,LongResult report)
        {
            var p=new LongPath{stats=report};
            Guard();Calm();ResetTrail();FreshParty();Equip(0,true);
            foreach(var a in field.foes)a.Home();
            walking=heldSprint=showControls=false;
            cameraZoom=6.25f;
            if(route==0)ResetPlace(Area.spawn,Area.yaw);
            if(route==1){
                cameraZoom=3.6f;p.points=LongHouse();
                ResetPlace(p.points[0],Heading(-ValleyCraft.Out));
            }
            if(route==2){
                p.points=LongRidge();p.node=1;
                ResetPlace(p.points[0],180);
            }
            if(route==3){
                var pack=field.foes.Find(a=>a.id==1924);
                p.boss=field.foes.Find(a=>a.id==1910);
                p.points=new[]{new Vector3(-32,0,63),new Vector3(-32,0,82),new Vector3(-12,0,82)};
                cameraZoom=6.5f;
                ResetPlace(pack.site.pos+Vector3.back*1.75f,0);
                cameraTilt=camPitch=16;
            }
            Physics.SyncTransforms();ScanValley();sound.LandMusic(district);
            Verify(!Occupied(pos)&&grounded&&page==Page.Play&&!loading&&
                   Zone==(route==3?2:0)&&book.charm==0&&book.party[0]==22&&book.party[1]==21&&
                   book.party[2]==23&&book.party[3]==24,"long play fixture");
            return p;
        }
        void LongLook(float face,float pitch,float dt)
        {
            float dx=Clamp(DeltaAngle(cameraYaw,face),-156*dt,156*dt);
            float dy=Clamp(pitch-cameraTilt,-50*dt,50*dt);
            Drag(new Vector2(dx/(.23f*lookSpeed),dy/(.18f*lookSpeed)));
        }
        void LongWalk(Vector3 target,float dt,bool sprint=false,bool look=true)
        {
            var v=Flat(target-pos);
            float angle=Heading(v);
            if(look)LongLook(angle,sprint?14:9,dt);
            // Invert Drive's camera-relative steering including a rapid turn.
            float view=Abs(DeltaAngle(camYaw,cameraYaw))>72?cameraYaw:camYaw;
            float a=(angle-view)*Deg2Rad;
            move=new Vector2(Sin(a),Cos(a))*Clamp(.15f+v.magnitude*1.45f,.24f,1);
            heldSprint=sprint&&v.sqrMagnitude>.85f;
        }
        void LongIndoor(LongPath p,float dt)
        {
            int n=p.node;
            var target=p.points[n];
            if(!p.dwelling&&Range(pos,target)>.17f){LongWalk(target,dt);return;}
            if(!p.dwelling){
                p.dwelling=true;
                p.pause=n==4?2.35f:n==3?1.65f:n==0||n==1||n==8?1.1f:.32f;
                if(n==3)p.stats.windows++;
                if(n==4)p.stats.books++;
                if(n==10)p.stats.outer++;
                if((n==4&&!rackBrace||n==10&&rackBrace)&&WorkshopContact()==TaskPoint.BraceRack){
                    tapUse=true;p.command=1;
                }
            }
            Vector3 where=n==0||n==3?ValleyCraft.Sill:n==1?ValleyCraft.Door:
                          n==4?ValleyCraft.At(.34f,.21f):n==8?ValleyCraft.At(-2.29f,0):
                          p.points[(n+1)%p.points.Length];
            LongLook(Heading(where-pos),n==4?-4:7,dt);
            p.pause-=dt;
            if(p.pause<=0){
                p.dwelling=false;
                p.node=(n+1)%p.points.Length;
                if(p.node==0)p.stats.cycles++;
            }
        }
        void LongCrossing(LongPath p,float dt)
        {
            if(Range(pos,p.points[p.node])<.44f){
                if(p.node==p.points.Length-1||p.node==0){
                    p.direction=-p.direction;p.stats.turnbacks++;
                }
                p.node+=p.direction;
            }
            LongWalk(p.points[p.node],dt,true);
        }
        void LongBattle(LongPath p,float t,float dt)
        {
            Foe target=null;
            if(p.node==0){
                float nearest=float.PositiveInfinity;
                foreach(var a in field.foes){
                    if(!a.active||(a.id!=1924&&a.id!=1897&&a.id!=1911))continue;
                    float d=Range(a.Feet,pos);
                    if(d<nearest){nearest=d;target=a;}
                }
                if(target==null||t>=15)p.node=1;
            }
            if(p.node>=1&&p.node<=p.points.Length){
                var goal=p.points[p.node-1];
                if(Range(pos,goal)>.55f){LongWalk(goal,dt,true);return;}
                p.node++;return;
            }
            if(p.node>p.points.Length){
                target=p.boss;
                if(!target.engaged){
                    if(nearFoe==target&&act<0&&linger<=0&&grounded){
                        tapUse=true;p.command=1;return;
                    }
                    if(Range(pos,target.Feet)>3.25f)LongWalk(target.Feet,dt,true);
                    else LongLook(Heading(target.Feet-pos)+12*Sin(t*2),16,dt);
                    return;
                }
            }
            if(target==null)return;
            var delta=target.Feet-pos;
            LongLook(Heading(delta),16,dt);
            float range=Flat(delta).magnitude;
            if(range>(target.boss?2.42f:1.75f))LongWalk(target.Feet,dt,false,false);
            if(danger!=null&&danger.mind==Mind.Strike&&!danger.connected&&
               LockSpan-danger.age<=.13f&&evadeDelay<=0&&runFuel>=15&&stunned<=0&&
               (act!=5||fired)&&InShape(danger,pos)){
                move=Sin(t)>0?Vector2.right:Vector2.left;tapDash=true;p.command=2;return;
            }
            if(GuardReady&&!GuardArmed&&!guardTap){AskGuard();p.command=3;return;}
            if(t>=p.swapAt&&CanCut&&swapWait<=0&&stunned<=0){
                for(int j=1;j<4;j++){
                    int seat=(book.active+j)%4;
                    if(hp[book.party[seat]]<=0)continue;
                    AskSeat(seat);p.command=10+seat;break;
                }
                p.swapAt=t+3.65f;return;
            }
            if(t<p.attackAt||!CanCut||evade>0||stunned>0||range>5.2f)return;
            int strike=coolQ[current]<=0&&power[current]>=Hero.cost?5:coolE[current]<=0?4:0;
            if(strike==0&&range>3.15f)return;
            AskMove(strike);p.command=20+strike;p.attackAt=t+.23f;
        }
        void LongInput(int route,LongPath p,float t,float dt)
        {
            move=Vector2.zero;heldSprint=false;p.command=0;
            if(route==0)LongLook(Area.yaw+30*t,13+8*Sin(t*PI/6),dt);
            else if(route==1)LongIndoor(p,dt);
            else if(route==2)LongCrossing(p,dt);
            else LongBattle(p,t,dt);
        }
        // Serialize blittable numbers to a reusable buffer. No console, disk
        // writes, screenshots or forced GPU synchronization in the timed loop.
        sealed class LongTrace
        {
            public readonly MemoryStream bytes=new MemoryStream(2097152);
            public readonly BinaryWriter writer;
            public long used,reserved,mono;
            public double nextSample,stuck;
            public float lastFade;
            public int frame;
            public LongTrace(){writer=new BinaryWriter(bytes);}
            public void Begin(){
                bytes.SetLength(0);bytes.Position=0;
                nextSample=stuck=0;frame=Time.frameCount;
            }
            public void Save(string path){
                writer.Flush();
                using(var output=new FileStream(path,FileMode.CreateNew,FileAccess.Write))
                    bytes.WriteTo(output);
            }
        }
        void LongSample(LongTrace trace,LongPath p,double end,double interval,float dt,
                        Vector3 from,float beforeYaw,int actor,Vector2 stick,bool sprint)
        {
            var r=p.stats;
            r.frames++;r.seconds=end-r.start;r.finish=pos;
            float moved=Range(pos,from);
            r.distance+=moved;r.rotation+=Abs(DeltaAngle(beforeYaw,camYaw));
            if(actor!=current)r.switches++;
            r.minHealth=Min(r.minHealth,hp[current]);
            // A short fall can Recover to a nearby safe point within 1.8 m.
            // Recover also starts a fresh fade; natural entry fades only decay.
            bool jump=Vector3.Distance(from,pos)>1.8f||fade>trace.lastFade+.0001f;
            trace.lastFade=fade;
            if(jump)r.discontinuities++;
            bool drawn=body&&body.activeInHierarchy&&field.root.activeInHierarchy&&cam.cullingMask!=0;
            bool hud=hudFrame==Time.frameCount&&playBatch!=null&&playBatch.Draws>0;
            if(!hud||!drawn||Time.frameCount!=trace.frame+1||interval<=0||loading||west||page!=Page.Play)r.badFrames++;
            trace.frame=Time.frameCount;
            int engaged=0;
            bool boss=false;
            foreach(var foe in field.foes)if(foe.engaged){engaged++;boss|=foe.boss;}
            r.groupPeak=Max(r.groupPeak,engaged);
            if(engaged>=2)r.group+=interval;
            if(boss)r.boss+=interval;
            if(InBattle)r.battle+=interval;
            int region=Inside?3:district=="东岭栈道"?1:district=="晾潮埠"?2:0;
            if(region==1)r.ridge+=interval;
            if(region==2)r.harbour+=interval;
            if(sprint&&pace>4.6f)r.sprinting+=interval;
            if(stick.sqrMagnitude>.04f&&moved<.001f&&act<0&&stunned<=0)trace.stuck+=dt;
            else trace.stuck=0;
            r.stuckMax=Math.Max(r.stuckMax,trace.stuck);
            bool sample=r.seconds>=trace.nextSample;
            if(sample){
                trace.used=Profiler.GetTotalAllocatedMemoryLong();
                trace.reserved=Profiler.GetTotalReservedMemoryLong();
                trace.mono=Profiler.GetMonoUsedSizeLong();
                trace.nextSample=Math.Floor(r.seconds)+1;
            }
            var w=trace.writer;
            w.Write(r.seconds);w.Write(end);w.Write(interval);w.Write(dt);w.Write(trace.frame);w.Write(window.logicSteps);
            w.Write(pos.x);w.Write(pos.y);w.Write(pos.z);w.Write(yaw);w.Write(camYaw);w.Write(camPitch);w.Write(boom);
            w.Write(stick.x);w.Write(stick.y);w.Write(region);w.Write(p.node);w.Write(p.command);
            w.Write(sprint?1:0);w.Write(grounded?1:0);w.Write(current);w.Write(act);w.Write(hp[current]);w.Write(runFuel);
            w.Write(engaged);w.Write(boss?1:0);w.Write(InBattle?1:0);w.Write(contactsLanded);w.Write((int)attackSerial);
            w.Write(window.released);w.Write(window.skillUses);w.Write(window.burstUses);
            w.Write(playBatch?.Draws??0);w.Write(hud?1:0);w.Write(drawn?1:0);w.Write(jump?1:0);
            w.Write(sample?1:0);w.Write(trace.used);w.Write(trace.reserved);w.Write(trace.mono);
        }
        static bool LongValid(LongResult r,int route)
        {
            if(r.termination!="complete"||r.seconds<LongSeconds||r.frames==0||r.badFrames!=0||
               r.discontinuities!=0||r.stuckMax>1.5)return false;
            if(route==0)return r.rotation>=1600&&r.distance<.5f;
            if(route==1)return r.windows>=2&&r.books>=2&&r.cycles>=2&&r.distance>25;
            if(route==2)return r.turnbacks>=1&&r.sprinting>15&&r.harbour>1&&r.ridge>15&&r.distance>185;
            return r.groupPeak>=2&&r.group>.6&&r.boss>15&&r.battle>25&&r.hits>=12&&
                   r.switches>=4&&r.attacks>=3&&r.skills>0&&r.bursts>0&&r.distance>35;
        }
        IEnumerator LongReplay()
        {
            string smoke=Environment.GetEnvironmentVariable("TIDE_LONG_SMOKE")??"0";
            while(loading)yield return null;
            Verify(Checking&&field==hub&&page==Page.Title&&qaShelf==null&&frameTimes==null,"long test isolation");
            if(smoke=="compile")yield break;
            bool formal=smoke=="0",loop=smoke=="loop";
            int only=Array.IndexOf(LongRoutes,smoke);
            Verify(formal||loop||smoke=="1"||only>=0,"TIDE_LONG_SMOKE");
            string tag=Environment.GetEnvironmentVariable("TIDE_LONG_LABEL")??DateTime.UtcNow.ToString("yyyyMMddHHmmss");
            Verify(System.Text.RegularExpressions.Regex.IsMatch(tag,@"\A[A-Za-z0-9_]{1,72}\z"),"long replay label");
            string dir=Path.Combine(Proof,"Long",tag);
            Verify(!Directory.Exists(dir),"unique long test folder");
            Directory.CreateDirectory(dir);File.WriteAllText(Path.Combine(dir,"schema.txt"),LongSchema);
            Verify(Time.captureFramerate==0&&Time.timeScale==1&&Application.targetFrameRate==60&&frameCap==60&&
                   !smallEffects&&!reduced&&QualitySettings.antiAliasing==2,"fine 60 without capture");
            var rt=RenderTexture.GetTemporary(1920,1080,24,RenderTextureFormat.ARGB32,RenderTextureReadWrite.Default,2);
            var old=RenderTexture.active;bool enabledBefore=cam.enabled;
            var trace=new LongTrace();
            try{
                Begin();cam.enabled=false;inspectBatch=true;cam.targetTexture=rt;cam.aspect=16f/9;
                Verify(rt.antiAliasing==2&&UiW==1920&&UiH==1080,"long output");
                string header=$"mode={smoke} unity={Application.unityVersion} gpu={SystemInfo.graphicsDeviceName} api={SystemInfo.graphicsDeviceType} target={Application.targetFrameRate} msaa={rt.antiAliasing} size={UiW}x{UiH} low={Low} capture={Time.captureFramerate} utc={DateTime.UtcNow:O}";
                Debug.Log("TIDE LONG "+header);File.WriteAllText(Path.Combine(dir,"run.txt"),header);
                int serial=0,failed=0;
                for(int phase=0;phase<(formal?4:loop?2:1);phase++)
                for(int round=1;round<=(formal?LongRounds[phase]:1);round++)
                for(int route=0;route<(loop&&phase==1?1:4);route++){
                    if(only>=0&&route!=only)continue;
                    string group=formal?LongPhases[phase]:phase==0?"smoke":"return";
                    string id=(++serial).ToString("D2")+"-"+group+"-"+round+"-"+LongRoutes[route];
                    if(Inside){ReturnHome();yield return null;}
                    SelectJourney(1);
                    if(route==3){Through(1);while(loading)yield return null;}
                    var r=new LongResult{file=id+".bin",phase=group,round=round,route=LongRoutes[route]};
                    var path=LongFixture(route,r);
                    Debug.Log($"TIDE LONG setup={id} reset=book,party,actors,position origin={pos} actor={current}");
                    // Settle just the camera and one render submission outside the sample.
                    // Leave regular gameplay effects, notes and HUD intact.
                    yield return null;
                    PlayFrame(Clamp(Time.unscaledDeltaTime,0,.1f),false);
                    yield return null;cam.Render();
                    int hits=contactsLanded;long attacks=attackSerial;
                    window=new FrameWindow();trace.Begin();r.origin=pos;trace.lastFade=fade;
                    double last=r.start=Time.realtimeSinceStartupAsDouble;
                    try{
                        while(r.seconds<LongSeconds){
                            float dt=Clamp(Time.unscaledDeltaTime,0,.1f);
                            Vector3 from=pos;float face=camYaw;int actor=current;
                            LongInput(route,path,(float)r.seconds,dt);
                            var stick=move;bool sprint=heldSprint;
                            PlayFrame(dt,false);
                            // Normal LateUpdate prepares the visible cast once between
                            // this gameplay step and its camera submission.
                            yield return null;
                            cam.Render();
                            double now=Time.realtimeSinceStartupAsDouble;
                            LongSample(trace,path,now,now-last,dt,from,face,actor,stick,sprint);
                            last=now;
                            if(page!=Page.Play||loading||west||fault!="")break;
                        }
                        r.termination=page==Page.Down?"defeat":
                            page!=Page.Play||loading||west||fault!=""?"interrupted":"complete";
                    }finally{
                        // Keep the entire attempted segment on a failed route or
                        // managed exception. A failure never triggers a retry.
                        r.steps=window.logicSteps;r.released=window.released;r.skills=window.skillUses;r.bursts=window.burstUses;
                        window=null;r.hits=contactsLanded-hits;r.attacks=(int)(attackSerial-attacks);
                        r.ok=LongValid(r,route);
                        trace.Save(Path.Combine(dir,r.file));
                        var json=JsonUtility.ToJson(r);
                        File.AppendAllText(Path.Combine(dir,"segments.jsonl"),json+"\n");
                        Debug.Log("TIDE LONG result="+json);
                        if(!r.ok)failed++;
                    }
                    if(page==Page.Down){
                        Dispatch(Key.Again,0);
                        Debug.Log($"TIDE LONG defeat={id} invalid=true afterSample=Again position={pos}");
                        yield return null;
                    }
                    Verify(page==Page.Play&&!loading&&!west&&fault=="","long replay interrupted "+id);
                }
                Verify(failed==0&&(!formal||serial==48),"long replay invalid segments "+failed);
                File.WriteAllText(Path.Combine(dir,"complete.txt"),serial.ToString());
            }finally{
                window=null;trace.writer.Dispose();inspectBatch=false;cam.targetTexture=null;
                cam.enabled=enabledBefore;RenderTexture.active=old;RenderTexture.ReleaseTemporary(rt);
            }
        }
    }
}
#endif
