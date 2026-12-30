#if UNITY_EDITOR
using System;
using System.IO;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;
using static System.FormattableString;

namespace Milk.Tide
{
    public sealed partial class TideFx
    {
        // Query the actual ink mesh after Tick. UV cell identifies the brush.
        // Verify centred Star stamps separately from the contact event queue.
        internal struct FieldInk
        {
            public int flashes,guards,struck,stars,skill,petalBeat;
            public float curtainGap,hookTime;
            public Vector3 hit,tip,aim,beatAt,floatAt;
            public bool hook,release,connected,show,quiet,hasFloat;
        }
        internal FieldInk ReadFieldInk(string owner,bool curtainOn,Vector3 center,Vector3 dir)
        {
            var q=new FieldInk{petalBeat=-1,skill=-1,quiet=low,curtainGap=-1,show=surface&&surface.enabled};
            if(active!=null){
                q.tip=active.pose.tip;q.aim=active.target;q.hook=active.hook;
                q.hookTime=active.pullTime;q.release=active.released;q.connected=active.connected;
                if(active.dye.kind==Art.Carp&&active.move==4&&q.release){
                    // CastLine submits two silk spans followed by a .101 m
                    // bubble. Read the actual quad, without recomputing flight.
                    for(int j=4;j<used;j+=4){
                        var v=vertices[j];
                        if(FloorToInt(v.uv.x*4)+4*FloorToInt(v.uv.y*4)!=(int)Brush.Bubble)continue;
                        if(Abs((vertices[j+1].point-v.point).magnitude-.202f)>.0005f)continue;
                        q.floatAt=transform.TransformPoint((v.point+vertices[j+2].point)*.5f);
                        q.hasFloat=true;break;
                    }
                }
            }
            foreach(var b in beats)
                if(b.live&&b.dye.kind==Art.Peony&&!b.curtain&&b.age<.024f){
                    q.petalBeat=b.index;q.beatAt=b.center;
                }
            for(int i=0;i<total;i++){
                var h=impacts[i];
                if(h.age!=0||h.fresh)continue;
                if(h.guard){q.guards++;continue;}
                if(h.dye.kind!=PaintFor(owner).kind){q.struck++;continue;}
                q.hit=h.point;q.skill=h.move;q.flashes++;
                var local=toLocal.MultiplyPoint3x4(h.point);
                for(int j=0;j<used;j+=4){
                    var v=vertices[j];
                    if(v.tint.a==0||FloorToInt(v.uv.x*4)+4*FloorToInt(v.uv.y*4)!=(int)Brush.Star)continue;
                    var mid=(v.point+vertices[j+2].point)*.5f;
                    if((mid-local).sqrMagnitude<.000001f){q.stars++;break;}
                }
            }
            if(curtainOn){
                // Both endpoints and the centre of the active fan must be in
                // the current mesh, even after a swap. Width is symmetric.
                q.curtainGap=0;
                for(int sign=-1;sign<=1;sign++){
                    var point=center+U*.106f+Quaternion.AngleAxis(sign*60,U)*dir*1.3f;
                    var local=toLocal.MultiplyPoint3x4(point);
                    float gap=100;
                    for(int j=0;j<used;j+=4){
                        var a=(vertices[j].point+vertices[j+3].point)*.5f;
                        var b=(vertices[j+1].point+vertices[j+2].point)*.5f;
                        gap=Min(gap,Min((local-a).sqrMagnitude,(local-b).sqrMagnitude));
                    }
                    q.curtainGap=Max(q.curtainGap,Sqrt(gap));
                }
            }
            return q;
        }
    }

    public sealed partial class TideGame
    {
        // The optional 60 Hz reel gives every pose a separate skin update. Entry is through the existing
        // in-memory batch Survey. No save files, mixer substitutions or HUD overlays.
        IEnumerator FieldCombatProof()
        {
            Verify(Checking&&page==Page.Title&&field==hub&&!loading&&qaShelf==null,"field combat fixture");
            bool smoke=Environment.GetEnvironmentVariable("TIDE_FIELD_COMBAT")=="smoke";
            var folder=Path.Combine(Proof,(smoke?"FieldSmoke-":"FieldCombat-")+DateTime.UtcNow.ToString("yyyyMMdd-HHmmss"));
            Directory.CreateDirectory(folder);
            bool perStep=Environment.GetEnvironmentVariable("TIDE_FIELD_60")=="1";
            int every=perStep?1:2;
            var rate=perStep?60:FilmHz;
            File.WriteAllText(Path.Combine(folder,"film-hz.txt"),rate.ToString());
            bool sampleBones=Environment.GetEnvironmentVariable("TIDE_FIELD_BONES")=="1";
            using var post=sampleBones?new StreamWriter(Path.Combine(folder,"bones.csv")):null;
            if(post!=null)post.WriteLine("frame,take,t,actor,id,scale,name,x,y,z,qx,qy,qz,qw");
            var inserts=Path.Combine(folder,"steps");Directory.CreateDirectory(inserts);
            int w=smoke?640:1280,h=smoke?360:720;
            var texture=RenderTexture.GetTemporary(w,h,24,RenderTextureFormat.ARGB32,RenderTextureReadWrite.Default,2);
            var pixels=new Texture2D(w,h,TextureFormat.RGB24,false);
            var old=RenderTexture.active;var target=cam.targetTexture;
            int previousRate=Time.captureFramerate,limit=frameCap;
            bool enabledBefore=cam.enabled,batch=inspectBatch,calm=reduced,light=smallEffects;
            int frame=0;
            AudioConfiguration originalAudio=AudioSettings.GetConfiguration();
            bool changedBuffer=false;
            Debug.Log($"TIDE FIELD COMBAT path={folder} smoke={smoke}");
            try{
                frameCap=60;reduced=smallEffects=false;ApplyOptions();
                Time.captureFramerate=rate;inspectBatch=true;cam.enabled=false;
                cam.targetTexture=texture;cam.aspect=(float)w/h;
                // The offline renderer needs a DSP block smaller than one
                // output frame. Keep this override local to the editor test.
                if(perStep&&originalAudio.dspBufferSize*60>originalAudio.sampleRate){
                    var audio=originalAudio;
                    audio.dspBufferSize=512;
                    changedBuffer=AudioSettings.Reset(audio);
                    Debug.Log($"TIDE FIELD DSP reset={changedBuffer} initial={originalAudio.dspBufferSize} local={AudioSettings.GetConfiguration().dspBufferSize}");
                }
                using var mix=new FilmMix(folder);
                using var log=new StreamWriter(Path.Combine(folder,"frames.tsv"));
                using var chapters=new StreamWriter(Path.Combine(folder,"chapters.tsv"));
                chapters.WriteLine("take\tactor\tname\tfoe\tstart\tendExclusive\tlow\tcontacts\treceived\tmetersPlayer\tmetersFoe\tvideoStart\tvideoEndExclusive");
                log.WriteLine("frame\ttake\tt\tstep\tpcm0\tpcm1\tjpg\tinput\tactor\tact\tage\tmark\trelease\tlow\tground\thp\tward\tlamp\tcurtain\tseal\tdodge\ttether\tcarry\tpace\tfoeState\tfoeAge\tfoeShot\tfoeHp\tfoeShine\tfoeSpeed\thits\tdamage\tflash\tstar\tfxMove\tguardFx\thurtFx\tvertices\tvisible\tcaught\tlineOut\thook\tpullTime\tfanError\tpetalBeat\tactiveWaves\tsoleL\tsoleR\tgripError\tplayerPos\tfoePos\ttip\taim\timpact\tbeatAt\tleft\tright\trod\trodMid\trodTip\tfish\tfootL\tfootR\twhereHit\twhereHead\twhereFoe\tline1\tline2\tline3\tfloatFound\tfloatAt\ttintGain\thips\twhereRod\twhereFish\twhereLeftFoot\twhereRightFoot\tvideoFrame\tinsert");
                Begin();
                // Existing ContactProof and PlayProof acquire audio at 30 Hz.
                // Use the same master recording clock for all attacks in a reel.
                AudioSettings.GetDSPBufferSize(out int block,out int buffers);
                int hz=AudioSettings.outputSampleRate;
                Debug.Log($"TIDE FIELD COMBAT audio block={block} count={buffers} rate={hz} film={rate}");
                if(perStep){
                    // Flush the DSP lead-in before the first motor step.
                    for(int k=0;k<15;k++){
                        yield return null;
                        Debug.Log($"TIDE FIELD preroll {k} n={AudioRenderer.GetSampleCountForCaptureFrame()} dt={Time.unscaledDeltaTime}");
                        mix.Capture(false);
                    }
                }else{yield return null;mix.Capture(false);}
                int idleBlocks=0;
                var flashBlock=new MaterialPropertyBlock();
                int tint=Shader.PropertyToID("_Tint");
                float FlashGain(Foe foe){
                    float gain=0;
                    foreach(var renderer in foe.renderers){
                        if(!renderer.enabled||!renderer.HasPropertyBlock())continue;
                        var materials=renderer.sharedMaterials;
                        for(int slot=0;slot<materials.Length;slot++){
                            var m=materials[slot];if(!m||!m.HasProperty(tint))continue;
                            renderer.GetPropertyBlock(flashBlock,slot);
                            var change=flashBlock.GetVector(tint)-m.GetVector(tint);
                            gain=Max(gain,Max(change.x,Max(change.y,change.z)));
                        }
                    }
                    return gain;
                }
                static string V(Vector3 v)=>Invariant($"{v.x:F5},{v.y:F5},{v.z:F5}");
                static int B(bool v)=>v?1:0;
                static float Gap(Transform foot,Vector3[] samples,float baseY){
                    float y=100;
                    foreach(var p in samples)y=Min(y,foot.TransformPoint(p).y);
                    return y-baseY;
                }
                IEnumerable Take(string slug,int who,int enemy,int length,float dist=1.42f,bool low=false)
                {
                    string key=who+"-"+slug+(low?"-low":"");
                    int begin=frame;length+=length%2;
                    reduced=low;ApplyOptions();walking=false;showControls=false;
                    var foe=field.foes.Find(a=>a.id==enemy);
                    Verify(foe!=null,"field target "+key);
                    Guard();ResetTrail();CombatSetup(foe,who,dist);
                    if(slug=="burst"||slug=="fixed")power[current]=100;
                    if(slug=="miss"){
                        ResetPlace(Area.spawn,Area.yaw);
                        Verify(Nearest(pos,11)==null,"empty casting lane");
                    }
                    bool wide=dist>3||slug=="miss"||slug=="fixed";
                    // StartDuel sets idle=2, which normally steers the camera
                    // behind the player. Start with a manual orbit instead.
                    cameraIdle=0;
                    bool lamps=slug=="handoff";
                    cameraYaw=camYaw=yaw-(lamps?24:wide?42:62);
                    cameraTilt=camPitch=lamps?22:wide?15:12;
                    cameraZoom=boom=wide?5.15f:3.55f;
                    delayBanner=delayNote=fade=0;
                    int count=contactsLanded,taps=0,received=0;
                    int hero=-1;
                    Dictionary<string,Transform> bones=null;
                    PoseProfile feet=null;
                    GripTrace grip=null;
                    Vector3 Joint(string name)=>bones.TryGetValue(name,out var node)?node.position:default;
                    var from=pos;var there=foe.Feet;
                    float travel=0,enemyTravel=0;
                    // The first pose already has its own presentation yield.
                    // Do not discard a block between adjoining takes.
                    for(int j=0;j<length;j++){
                        var step=combatStep;var last=contactStep;var hits=contactsLanded;
                        float life=foe.hp,own=hp[current];
                        int seat=current;
                        move=Vector2.zero;
                        string input="";
                        void Skill(){AskMove(4);input="E";}
                        void Burst(){AskMove(5);input="Q";}
                        void Seat(){AskSeat(1);input="swap";}
                        switch(slug){
                            case "combo":
                                if(j>=10&&taps<3&&CanCut&&queued<0){
                                    PressStrike();ReleaseStrike();taps++;input="tap";
                                }break;
                            case "heavy":
                                if(j==10){PressStrike();input="hold";}
                                if(j==36){ReleaseStrike();input="release";}break;
                            case "burst":case "fixed":
                                bool anchor=who==16||who==19;
                                if(anchor&&j==10)Skill();
                                if(j==(anchor?53:15))Burst();
                                if(slug=="fixed"){
                                    if(j==47)Seat();
                                    if(j>=48&&j<76)move=Vector2.down;
                                }break;
                            // The first Tell would otherwise cut off the pull
                            // after four ticks. Hit during Tell to interrupt it.
                            case "pull":if(j==22)Skill();break;
                            case "resist":if(j==65)Skill();break;
                            case "counter":if(j==79)Skill();break;
                            case "handoff":
                                if(j==53)Skill();
                                if(j==70)Seat();
                                if(j>=71&&j<84)move=Vector2.down;
                                break;
                            case "instant":if(j==87)Skill();break;
                            default:
                                if(j==15)Skill();
                                if(slug=="cancel"&&j==28){
                                    tapDash=true;move=Vector2.right;input="dash";
                                }
                                if(slug=="skill"&&who==15&&j==43)Skill();
                                break;
                        }
                        if(move!=Vector2.zero)input+=move==Vector2.down?"back":"right";
                        PlayFrame(Step,false);
                        Verify(page==Page.Play&&!loading&&combatStep==step+1&&qaShelf==null,"single step "+key);
                        bool release=last!=contactStep;
                        if(current!=hero){
                            hero=current;bones=MotionNodes(body);feet=PoseProfile.Find(Hero.id);
                            grip=new GripTrace(body,Hero.id);
                        }
                        grip.Read(pos.y);
                        if(post!=null&&current>=12){
                            var root=body.transform;
                            var inverse=Quaternion.Inverse(root.rotation);
                            foreach(var pair in bones){
                                var bone=pair.Value;
                                var p=root.InverseTransformPoint(bone.position);
                                var q=inverse*bone.rotation;
                                post.WriteLine(Invariant($"{frame},{key},{j},{current},{Hero.id},{Hero.scale:R},{pair.Key},{p.x:R},{p.y:R},{p.z:R},{q.x:R},{q.y:R},{q.z:R},{q.w:R}"));
                            }
                        }
                        var ink=fx.ReadFieldInk(roster.cards[who].id,curtain.Live,pos,curtain.axis);
                        Verify(ink.quiet==low,"flash mode "+key);
                        if(seat==current&&hp[current]<own)received++;
                        travel=Max(travel,Range(from,pos));enemyTravel=Max(enemyTravel,Range(there,foe.Feet));
                        bool present=perStep||(j&1)==1;
                        bool keyframe=j<2||j>=length-2||release||hits!=contactsLanded||input!=""||
                            ink.guards>0||ink.petalBeat>=0||foe.connected&&foe.mind==Mind.Strike&&foe.age<.21f;
                        bool insert=!present&&keyframe;
                        bool capture=present&&(!smoke||keyframe||j%16==1);
                        long pcm=mix.Cursor;
                        if(present||insert)field.cast.PrepareView(cam,false);
                        // Only the regular presentation advances Unity's capture
                        // clock. A between-frame contact is a still, never an
                        // extra frame or a duplicated sample on the soundtrack.
                        if(present)yield return null;
                        if(capture||insert)cam.Render();
                        if(present){
                            mix.Capture(true);
                            idleBlocks=mix.Cursor>pcm?0:idleBlocks+1;
                            Verify(idleBlocks<(perStep?7:4),"master bus stalled for "+idleBlocks+" film frames");
                        }
                        if(capture||insert){
                            RenderTexture.active=texture;
                            pixels.ReadPixels(new Rect(0,0,w,h),0,0,false);
                            string picture=insert?Path.Combine(inserts,frame.ToString("D5")+".jpg"):
                                Path.Combine(folder,(frame/every).ToString("D5")+".jpg");
                            File.WriteAllBytes(picture,pixels.EncodeToJPG(94));
                            RenderTexture.active=old;
                        }
                        Vector3 ScreenAt(Vector3 p)=>cam.WorldToViewportPoint(p);
                        float left=feet.left!=null&&bones.TryGetValue("Foot.L",out var footL)?Gap(footL,feet.left,pos.y):100;
                        float right=feet.right!=null&&bones.TryGetValue("Foot.R",out var footR)?Gap(footR,feet.right,pos.y):100;
                        log.Write(Invariant($"{frame}\t{key}\t{j}\t{combatStep}\t{pcm}\t{mix.Cursor}\t{B(capture)}\t{input}\t{current}\t{act}\t{age:F6}\t{markTime:F6}\t{B(release)}\t{B(ink.quiet)}\t{B(grounded)}\t{hp[current]:F4}\t{ward:F4}\t{lampLife:F4}\t{B(curtain.Live)}\t{B(GuardReady)}\t{evade:F5}\t{B(tetherActive)}\t{carry.magnitude:F5}\t{pace:F4}"));
                        log.Write(Invariant($"\t{foe.mind}\t{foe.age:F6}\t{B(foe.mind==Mind.Strike&&foe.connected)}\t{foe.hp:F4}\t{foe.shine:F5}\t{foe.drift.magnitude:F5}\t{contactsLanded-hits}\t{life-foe.hp:F4}\t{ink.flashes}\t{ink.stars}\t{ink.skill}\t{ink.guards}\t{ink.struck}\t{fx.VertexCount}\t{B(ink.show)}\t{B(ink.connected)}\t{B(ink.release)}\t{B(ink.hook)}\t{ink.hookTime:F6}\t{ink.curtainGap:F6}\t{ink.petalBeat}\t{waves.Count}\t{left:F6}\t{right:F6}\t{grip.error:F6}"));
                        log.Write($"\t{V(pos)}\t{V(foe.Feet)}\t{V(ink.tip)}\t{V(ink.aim)}\t{V(ink.hit)}\t{V(ink.beatAt)}\t{V(Joint("Hand.L"))}\t{V(Joint("Hand.R"))}\t{V(Joint("Rod.R"))}\t{V(Joint("RodMid.R"))}\t{V(Joint("RodTip.R"))}\t{V(Joint("Fish.C"))}\t{V(Joint("Foot.L"))}\t{V(Joint("Foot.R"))}\t{V(ScreenAt(ink.hit))}\t{V(ScreenAt(Joint("Head")))}\t{V(ScreenAt(foe.Heart))}");
                        float gain=hits!=contactsLanded?FlashGain(foe):0;
                        log.WriteLine(Invariant($"\t{V(Joint("Line1.C"))}\t{V(Joint("Line2.C"))}\t{V(Joint("Line3.C"))}\t{B(ink.hasFloat)}\t{V(ink.floatAt)}\t{gain:F6}\t{V(Joint("Hips"))}\t{V(ScreenAt(Joint("RodTip.R")))}\t{V(ScreenAt(Joint("Fish.C")))}\t{V(ScreenAt(Joint("Foot.L")))}\t{V(ScreenAt(Joint("Foot.R")))}\t{frame/every}\t{B(insert)}"));
                        frame++;
                    }
                    chapters.WriteLine(Invariant($"{key}\t{who}\t{roster.cards[who].display}\t{enemy}\t{begin}\t{frame}\t{B(low)}\t{contactsLanded-count}\t{received}\t{travel:F5}\t{enemyTravel:F5}\t{begin/every}\t{frame/every}"));
                    chapters.Flush();log.Flush();
                    Debug.Log($"TIDE FIELD COMBAT {key} begin={begin} end={frame} contacts={contactsLanded-count} received={received}");
                }
                // The stationary receiver keeps the wave cap and all later beats
                // measurable independently of incoming attacks. Match VerifyMoves.
                for(int i=12;i<=24;i++){
                    int ticks=i==12?182:i==16||i==19?166:i==20?151:138;
                    foreach(var f in Take("burst",i,1874,ticks))yield return f;
                }
                foreach(var f in Take("fixed",23,1874,117))yield return f;
                Guard();Calm();ResetTrail();NearGate(1);
                while(loading){yield return null;mix.Capture(false);}
                Verify(Zone==2,"field arrival");
                // The isolated ray's first lane is a real projectile. Its Strike
                // phase denies the pull and does not itself propel the receiver.
                foreach(var f in Take("pull",24,1929,89,4.25f))yield return f;
                foreach(var f in Take("boss",24,1910,98,4.1f))yield return f;
                foreach(var f in Take("resist",24,1929,126,4.25f))yield return f;
                foreach(var f in Take("miss",24,1929,89))yield return f;
                foreach(var f in Take("cancel",24,1929,79,4.25f))yield return f;
                foreach(var f in Take("counter",23,1929,152,2.45f))yield return f;
                foreach(var f in Take("handoff",23,1929,137,2.45f))yield return f;
                foreach(var f in Take("handoff",23,1929,137,2.45f,true))yield return f;
                foreach(var f in Take("pull",24,1929,89,4.25f,true))yield return f;
                // A legacy shield is an independent timing control only.
                foreach(var f in Take("instant",2,1929,180,2.45f))yield return f;
                for(int i=12;i<=24;i++){
                    foreach(var f in Take("combo",i,1929,126))yield return f;
                    foreach(var f in Take("heavy",i,1929,97))yield return f;
                    if(i!=23&&i!=24)
                        foreach(var f in Take("skill",i,1929,i==19?130:87))yield return f;
                }
                double drift=mix.Cursor-frame*(double)hz/60;
                Debug.Log(Invariant($"TIDE FIELD COMBAT complete steps={frame} frames={frame/every} smoke={smoke} pcm={mix.Cursor} driftSamples={drift:F2}"));
                Verify(Abs((float)drift)<Max(5*block,hz*.1f),"master duration mismatch");
            }finally{
                RenderTexture.active=old;cam.targetTexture=target;cam.ResetAspect();
                cam.enabled=enabledBefore;inspectBatch=batch;Time.captureFramerate=previousRate;
                frameCap=limit;smallEffects=light;reduced=calm;ApplyOptions();
                RenderTexture.ReleaseTemporary(texture);Destroy(pixels);
                if(changedBuffer)Debug.Log("TIDE FIELD DSP restored="+AudioSettings.Reset(originalAudio));
            }
        }
    }
}
#endif
