#if UNITY_EDITOR
using UnityEngine;
using System.Collections;
using System.IO;
using static UnityEngine.Mathf;
namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        int preparedLensFrame=-1;
        void PrepareLensQA(int w,int h)
        {
            // Select one actual render resolution for this pose. Its smaller
            // unoccluded controls must use the same projection and skin LOD.
            Verify(preparedLensFrame!=Time.frameCount,"one lens per render frame");
            preparedLensFrame=Time.frameCount;
            var saved=cam.targetTexture;
            var target=RenderTexture.GetTemporary(w,h,24,RenderTextureFormat.ARGB32,RenderTextureReadWrite.Default,2);
            try{
                cam.targetTexture=target;cam.aspect=(float)w/h;
                field.cast.PrepareView(cam,false);
            }finally{
                cam.targetTexture=saved;cam.ResetAspect();
                RenderTexture.ReleaseTemporary(target);
            }
        }
        // Sample the playable silhouette separately from the current enemy.
        // Depth controls are rendered at the same pose, never used for play.
        float PartyShare(out int total,out int seen)
        {
            const int w=640,h=288;
            PrepareLensQA(1280,576);
            var team=body.GetComponentsInChildren<Renderer>(true);
            var others=new System.Collections.Generic.List<Renderer>();
            foreach(var foe in field.foes)foreach(var r in foe.renderers)
                if(r&&r.enabled&&!r.forceRenderingOff)others.Add(r);
            var active=new System.Collections.Generic.List<Renderer>();
            foreach(var r in team)if(r&&r.enabled&&!r.forceRenderingOff)active.Add(r);
            Color32[] actual,empty,solo,baseView;
            try{
                actual=Picture(null,w,h,true);
                foreach(var r in active)r.forceRenderingOff=true;
                empty=Picture(null,w,h,true);
                foreach(var r in others)r.forceRenderingOff=true;
                baseView=Picture(null,w,h,true);
                foreach(var r in active)r.forceRenderingOff=false;
                solo=Picture(null,w,h,true);
            }finally{
                foreach(var r in others)r.forceRenderingOff=false;
                foreach(var r in active)r.forceRenderingOff=false;
            }
            total=seen=0;
            for(int k=0;k<solo.Length;k++)if(PixelDelta(solo[k],baseView[k])>=45){
                total++;
                if(PixelDelta(actual[k],empty[k])>=36)seen++;
            }
            return seen/(float)Max(1,total);
        }
        IEnumerator PackViews(string tag)
        {
            Verify(System.Text.RegularExpressions.Regex.IsMatch(tag,@"^[a-zA-Z0-9_]+$"),"crowd camera run");
            string path=Path.Combine("PackCamera",tag),folder=Path.Combine(Proof,path);
            Verify(!Directory.Exists(folder),"new pack run");Directory.CreateDirectory(folder);
            using var log=new StreamWriter(Path.Combine(folder,"players.csv"));
            using var approach=new StreamWriter(Path.Combine(folder,"approach.csv"));
            using var turns=new StreamWriter(Path.Combine(folder,"turns.csv"));
            turns.WriteLine("scene,step,offset,turn,rotation");
            log.WriteLine("scene,step,actor,move,x,z,yaw,lens,pitch,lock,robotX,robotZ,robotState,catX,catZ,catState,all,kept,share,brassX,brassZ,brassState");
            approach.WriteLine("scene,step,actor,move,x,z,yaw,lens,pitch,lock,robotX,robotZ,robotState,catX,catZ,catState,all,kept,share,brassX,brassZ,brassState");
            smallEffects=false;reduced=false;walking=false;cameraZoom=6.25f;
            book=new TideBook();FreshParty();Guard();ResetTrail();Calm();
            NearGate(1);while(loading)yield return null;
            var brass=field.foes.Find(a=>a.id==1897);
            var robot=field.foes.Find(a=>a.id==1911);
            var cat=field.foes.Find(a=>a.id==1924);
            Verify(brass!=null&&robot!=null&&cat!=null,"three City opponents loaded");
            float PeerMargin(Foe a,Foe b)=>Range(a.Feet,b.Feet)-a.radius-b.radius;
            float GroupSpace()=>Min(PeerMargin(brass,robot),Min(PeerMargin(robot,cat),PeerMargin(cat,brass)));
            int n=0,bad=0,hold=0,worst=0;float low=1;
            void Snap(string scene,int step,bool save,bool extra=false)
            {
                float share=PartyShare(out int total,out int seen);
                float lens=DeltaAngle(camYaw,Heading(cam.transform.forward));
                var row=System.FormattableString.Invariant($"{scene},{step},{current},{act},{pos.x:F4},{pos.z:F4},{camYaw:F2},{lens:F2},{camPitch:F2},{locked?.id??0},{robot.Feet.x:F3},{robot.Feet.z:F3},{robot.mind},{cat.Feet.x:F3},{cat.Feet.z:F3},{cat.mind},{total},{seen},{share:F5},{brass.Feet.x:F3},{brass.Feet.z:F3},{brass.mind}");
                if(scene.StartsWith("stand")&&step<=30)approach.WriteLine(row);
                if(!extra){
                    log.WriteLine(row);
                    n++;low=Min(low,share);if(share<.55f){bad++;hold++;worst=Max(worst,hold);}else hold=0;
                }
                if(save||!extra&&share<.4f&&hold==2){
                    inspectBatch=true;
                    try{Picture(Path.Combine(path,scene+"-"+step),1280,576);}
                    finally{inspectBatch=false;}
                }
            }
            // Approximate the recorded approach using meter position, camera,
            // stick vector and the same input schedule with a few step offsets.
            int[] times={7,37,67,94,121,158,187,223,250,278,323,351,390,417,446,475,507,542,575,610,650,677,705,742};
            string moves="EEJJJ2EJJQ3EJKJ4EJJQ1JJQ";
            Verify(times.Length==moves.Length,"pack control sequence");
            Panel(Page.Map);var bossPin=pins.Find(p=>p.id==1910);Panel(Page.Play);
            Verify(bossPin.id==1910,"champion is on the area map");
            for(int i=0;i<4;i++){
                Calm();Guard();ResetTrail();FreshParty();book=new TideBook();Equip(0,true);
                float tilt=-35.8f+(i==3?8:0);
                ResetPlace(new Vector3(-36.48f,0,42.6f),tilt);
                fade=delayNote=delayBanner=0;cameraIdle=3;
                TickQA(142+(i==1?5:i==2?-6:0),new Vector2(.6647f,.7472f));
                TickQA(8);
                hold=0;
                float priorLens=closeAngle,rollSum=0,maxTurn=0,minSpace=100,minGap=GroupSpace();
                for(int t=0,k=0;t<=894;t++){
                    if(k<times.Length&&t==times[k]){
                        char key=moves[k++];
                        if(key=='E'||key=='Q')AskMove(key=='E'?4:5);
                        else if(key=='J'){PressStrike();ReleaseStrike();}
                        else if(key=='K')tapDash=true;
                        else AskSeat(key-'1');
                    }
                    TickQA(1);
                    float angle=Abs(closeAngle-priorLens);
                    priorLens=closeAngle;maxTurn=Max(maxTurn,angle);rollSum+=angle;
                    foreach(var other in field.foes)if(other==brass||other==cat||other==robot)
                        minSpace=Min(minSpace,Range(pos,other.Feet)-other.radius-Radius);
                    minGap=Min(minGap,GroupSpace());
                    if(t%18==0){Snap("drive"+i,t,i==0&&(t==90||t==324||t==450||t==612||t==846));yield return null;}
                }
                Debug.Log($"TIDE PACK neighbours={i} gap={minGap:F5} hero={minSpace:F5}");
                Verify(minGap>=-.001f,"enemies keep their own space "+i);
                Verify(minSpace>=-.015f&&maxTurn<=3.4f,"no bodies share a centre, no sudden camera reversal "+i);
                Verify(brass.mind==Mind.Yield&&cat.mind==Mind.Yield&&robot.mind==Mind.Yield&&nearFoe!=null,
                    "west pack defeated and rematch prompt retained "+i);
                Debug.Log($"TIDE PACK travel={i} swing={rollSum:F1} peak={maxTurn:F2} margin={minSpace:F3} rematch={nearFoe?.id}");
                TickQA(115);
                guideReady=false;SetPoint(bossPin.pos,bossPin.title);
                GuideStep(mark);Dispatch(Key.GuideRun,0);
                for(int step=0;step<1200&&autoRun&&tracked;step++)TickQA(1);
                Debug.Log($"TIDE PACK onward={i} feet={pos} bossDistance={Range(pos,bossPin.pos):F2}");
                Verify(Range(pos,bossPin.pos)<7,"able to approach the champion after victory "+i);
                ResetTrail();log.Flush();yield return null;
            }
            Verify(n==200&&bad==0,"four west group approaches, 50 visible samples each");
            // Recreate the blind side of a rematch at fixed distances on the
            // same pavement. Both opponents keep their actual models and poses.
            for(int i=0;i<3;i++){
                Calm();Guard();FreshParty();book=new TideBook();Equip(i,true);
                var start=new Vector3(-36.08f,0,52.36f);
                ResetPlace(start,-35.8f);
                foreach(var foe in new[]{robot,cat}){
                    foe.hp=0;foe.Switch(Mind.Yield);foe.age=3;foe.Play("idle");
                }
                robot.root.position=pos-Ahead(camYaw)*(.84f+i*.74f);
                cat.root.position=pos-Ahead(camYaw-34)*2.36f;
                cameraIdle=3;hold=0;
                for(int t=1;t<=110;t++){
                    float beforeOffset=closeAngle;
                    var beforeRotation=cam.transform.rotation;
                    TickQA(1);
                    float eyeTurn=t==1?float.NaN:Quaternion.Angle(beforeRotation,cam.transform.rotation);
                    turns.WriteLine(System.FormattableString.Invariant($"stand{i},{t},{closeAngle:F5},{Abs(closeAngle-beforeOffset):F5},{eyeTurn:F5}"));
                    if(t<=30||t%10==0){
                        bool save=t==1||t==5||t==9||t==10||t==11||t==15||t==19||t==20||t==21||t==25||t==30||t==100;
                        Snap("stand"+i,t,save,t%10!=0);yield return null;
                    }
                }
                approach.Flush();turns.Flush();log.Flush();
                Verify(hold==0&&worst<=1,"no sustained obstruction after a close reset "+i);
                var pre=cam.transform.rotation;
                var empty=new Vector2(W*.63f,H*.32f);
                float pushed=camYaw,goal=cameraYaw,offset=closeAngle,idle=cameraIdle;
                Drag(Vector2.zero);
                Verify(camYaw==pushed&&cameraYaw==goal&&closeAngle==offset&&cameraIdle==idle,
                    "right mouse press does not rotate movement "+i);
                PointerDown(114,empty,true);
                Verify(pan==114&&Abs(offset)>10,"a free touch is held during automatic framing "+i);
                PointerMove(114,empty);
                Verify(camYaw==pushed&&cameraYaw==goal&&closeAngle==offset&&cameraIdle==idle,
                    "stationary right thumb preserves the movement and dash axes "+i);
                PointerMove(114,empty+new Vector2(.46f,-.21f));
                Verify(prior==empty&&camYaw==pushed&&closeAngle==offset&&cameraIdle==idle,
                    "tiny thumb jitter does not steer "+i);
                PointerMove(114,empty+new Vector2(4,-2));
                Verify(Abs(closeAngle)<.01f&&cameraIdle==0&&Abs(DeltaAngle(camYaw,pushed+offset))<.01f,
                    "actual touch pan takes over the moving lens "+i);
                PointerUp(114,false);
                TickQA(1);
                Verify(Quaternion.Angle(pre,cam.transform.rotation)<2.25f,"first camera drag remains continuous after crowd");
                TickQA(26);
                Verify(Abs(closeAngle)<.01f,"free camera overrides crowd framing");
                log.Flush();yield return null;
            }
            // A second body may push the result of a dash back through the
            // first. Start on two tangent limits and exercise both orderings.
            var home=new Vector3(-36.08f,0,52.36f);
            cat.root.position=home+Vector3.left*6;
            for(int sign=-1;sign<=1;sign+=2){
                brass.root.position=home+Vector3.right*(.90f*sign);
                robot.root.position=home-Vector3.right*(.90f*sign);
                float tangent=Sqrt(brass.hull*brass.hull-.81f);
                pos=home+Vector3.forward*tangent;
                float worstMargin=100;
                for(int degree=0;degree<360;degree+=5){
                    var result=ClearLargeBodies(pos+Ahead(degree)*.165f);
                    float margin=Min(Range(result,brass.Feet)-brass.hull,Range(result,robot.Feet)-robot.hull);
                    worstMargin=Min(worstMargin,margin);
                }
                Debug.Log($"TIDE PACK corner={sign} margin={worstMargin:F5}");
                Verify(worstMargin>=-.001f,"escape between two adjacent bodies "+sign);
                var escape=pos+Vector3.forward*.165f;
                Verify((ClearLargeBodies(escape)-escape).sqrMagnitude<.000001f,"clear retreat remains free "+sign);
            }
            Verify(n==233,"complete active and rematch cameras");
            // Approach the boss from the confined end of a won skirmish.
            // The hero must be able to leave in either order without walking
            // through anyone or losing the prompt when standing still.
            var pack=new[]{brass,robot,cat};
            var funnel=new Vector3(-35.84f,0,50.2f);
            Vector3[] delta={new Vector3(.94f,0,.53f),new Vector3(-.31f,0,1.035f),new Vector3(-.77f,0,-.65f)};
            int failures=0;
            using var exits=new StreamWriter(Path.Combine(folder,"exits.csv"));
            exits.WriteLine("layout,guide,ticks,x,z,heroMargin,hop,minPeer,arrived");
            for(int k=0;k<84;k++){
                var spawn=k<48?funnel:funnel+new Vector3(0,0,2.2f);
                Calm();Guard();ResetTrail();FreshParty();ResetPlace(spawn,0);
                float lowSpace=100,maxHop=0;
                for(int j=0;j<3;j++){
                    var a=pack[j];a.hp=0;a.Switch(Mind.Yield);a.age=k%4<2?2.24f:24;
                    float bearing=k==1?-12:k==3?14:k>=12?(k-12)*10:0;
                    var offset=k<48?Quaternion.Euler(0,bearing,0)*delta[j]:
                        Ahead((k-48)*10+j*120)*(a.hull+.006f);
                    a.root.position=pos+offset;a.Play("idle");
                }
                float gap=GroupSpace();
                TickQA(4);
                Verify(nearFoe!=null&&nearFoe.mind==Mind.Yield&&Range(pos,spawn)<.012f,
                    "held rematch before leaving the group "+k);
                bool guide=k<4||k>=12;
                if(guide){
                    guideReady=false;SetPoint(bossPin.pos,bossPin.title);
                    GuideStep(mark);Dispatch(Key.GuideRun,0);
                }else cameraYaw=camYaw=(k-4)*45;
                Vector3 start=pos;
                Vector3[] stepFrom=new Vector3[3];
                int ticks=0;
                for(;ticks<(guide?1200:132)&&(!guide||autoRun&&tracked);ticks++){
                    for(int j=0;j<3;j++)stepFrom[j]=pack[j].Feet;
                    TickQA(1,guide?default:Vector2.up,false);
                    if(brass.mind==Mind.Yield&&robot.mind==Mind.Yield&&cat.mind==Mind.Yield)
                        gap=Min(gap,GroupSpace());
                    for(int j=0;j<3;j++){
                        var a=pack[j];
                        if(a.mind!=Mind.Yield)continue;
                        lowSpace=Min(lowSpace,Range(pos,a.Feet)-a.hull);
                        maxHop=Max(maxHop,Range(stepFrom[j],a.Feet));
                    }
                }
                bool arrived=guide?Range(pos,bossPin.pos)<7:Range(start,pos)>4;
                bool missed=!arrived||lowSpace<-.002f||maxHop>.046f||k>=48&&gap<-.002f;
                exits.WriteLine(System.FormattableString.Invariant($"{k},{guide},{ticks},{pos.x:F4},{pos.z:F4},{lowSpace:F5},{maxHop:F5},{gap:F5},{arrived}"));
                if(missed)failures++;
                if(k<12||missed)Debug.Log($"TIDE PACK leave={k} pos={pos} age={ticks} guide={guide} got={arrived} contact={lowSpace:F4} hop={maxHop:F4}");
            }
            Verify(failures==0,"leaving a won skirmish by foot and guided route, misses "+failures);
            // Use the very first available guide tick after the last knockout.
            // The two neighbours wait at the rim, the last enemy takes its bow
            // immediately ahead and has not yet shown the rematch prompt.
            int earlyMisses=0;
            for(int k=0;k<12;k++){
                var spawn=funnel+Vector3.forward*2.2f;
                Calm();Guard();ResetTrail();FreshParty();ResetPlace(spawn,0);
                var last=k<6?brass:robot;
                var spare=k<6?robot:brass;
                foreach(var foe in pack){
                    foe.hp=0;foe.Switch(Mind.Yield);
                    if(foe!=last){foe.age=3;foe.Play("idle");}
                }
                spare.root.position=spawn+Vector3.left*3.8f;
                cat.root.position=spawn+Vector3.back*3.6f;
                guideReady=false;SetPoint(bossPin.pos,bossPin.title);
                var dir=Flat(GuideStep(mark)-spawn).normalized;
                last.root.position=pos+dir*last.hull;
                fightTime=1.25f;
                TickQA(1);
                int warm=1;
                while(InBattle&&warm<100){TickQA(1);warm++;}
                TickQA(k%6);
                Verify(warm>=75&&warm<80&&tracked&&!InBattle&&last.age<1.86f,
                    "follow opens before rematch "+k);
                Dispatch(Key.GuideRun,0);
                int beats=0;
                while(beats<1130&&autoRun&&tracked){TickQA(1,default,false);beats++;}
                bool good=Range(pos,bossPin.pos)<7;
                if(!good)earlyMisses++;
                Debug.Log($"TIDE PACK early={last.id} start={warm+k%6} beats={beats} got={good} feet={pos}");
            }
            Verify(earlyMisses==0,"immediate guide after bow, misses "+earlyMisses);
            // Synthetic fixtures complement the full west-pack input trace.
            // Compare in the player's view space on the takeover tick.
            void SetClose(float face,int mirror,bool crossed,Vector3 at)
            {
                Calm();Guard();ResetTrail();book=new TideBook();FreshParty();Equip(0,true);
                ResetPlace(at,face);cameraZoom=6.25f;
                foreach(var foe in new[]{robot,cat})
                {
                    foe.hp=0;foe.Switch(Mind.Yield);foe.age=3;foe.Play("idle");
                }
                robot.root.position=pos-Ahead(camYaw)*.84f;
                cat.root.position=pos-Ahead(camYaw-34*mirror)*2.36f;
                if(crossed)brass.root.position=pos-Ahead(camYaw+33*mirror)*2.6f;
                cameraIdle=3;fade=delayNote=delayBanner=0;
            }
            using(var hands=File.CreateText(Path.Combine(folder,"takeover.csv")))
            {
                hands.WriteLine("side,tick,dash,x,z,start,lens,offset,axis,face,aimError,travel,advance,eyeStep,near,lock");
                foreach(int mirror in new[]{1,-1})
                foreach(int step in new[]{10,20,100})
                foreach(bool dash in new[]{false,true})
                {
                    SetClose(-35.8f,mirror,false,home);
                    TickQA(step-2);
                    var left=new Vector2(.16f*W,.738f*H);
                    var right=new Vector2(.63f*W,.32f*H);
                    PointerDown(121,left,true);PointerMove(121,left-Vector2.up*81);
                    Verify(stick==121&&head==Vector2.up,"left thumb held");
                    TickQA(2,head);
                    var xz=pos;
                    var eyeBefore=cam.transform.rotation;
                    float lens=Heading(cam.transform.forward),axisStart=camYaw,from=closeAngle;
                    PointerDown(122,right,true);PointerMove(122,right+new Vector2(.6f,-.2f));
                    Verify(pan==122&&camYaw==axisStart&&closeAngle==from,"jitter during travel");
                    PointerMove(122,right+new Vector2(4,-2));
                    float start=camYaw;
                    float error=Abs(DeltaAngle(lens,start));
                    Verify(Abs(closeAngle)<.01f&&error<.05f&&cameraIdle==0,"eye takes over "+step);
                    tapDash=dash;TickQA(1,head);
                    float eyeDelta=Quaternion.Angle(eyeBefore,cam.transform.rotation);
                    float face=Heading(dash?rolling:wish);
                    float aim=Abs(DeltaAngle(start,face));
                    TickQA(7,head);
                    float ahead=Vector3.Dot(pos-xz,Ahead(lens));
                    float distance=Range(pos,xz);
                    hands.WriteLine(System.FormattableString.Invariant($"{mirror},{step},{dash},{xz.x:F5},{xz.z:F5},{axisStart:F4},{lens:F4},{from:F4},{start:F5},{face:F5},{aim:F4},{distance:F5},{ahead:F5},{eyeDelta:F4},{nearFoe?.id??0},{locked?.id??0}"));
                    Verify(aim<.06f&&eyeDelta<2.25f&&ahead>.01f&&distance>0,"forward after pan "+step+" "+mirror+" "+dash);
                    PointerUp(121,false);PointerUp(122,false);
                    if(dash){PrepareLensQA(1280,576);Picture(Path.Combine(path,$"thumb-{step}-{mirror}"),1280,576);}
                    yield return null;
                }
            }
            using(var probes=File.CreateText(Path.Combine(folder,"blindspot.csv")))
            {
                probes.WriteLine("scenario,step,offset,yaw,eyeStep,boom,feetX,feetY,depth,pixels,kept,ratio,wall");
                foreach(int mirror in new[]{1,-1})foreach(int cross in new[]{0,1,2})
                {
                    // The west facade touches x=-47. Put the intended eye
                    // side towards it for a symmetric close-wall case.
                    bool wall=cross==2;
                    float face=wall?(mirror==1?4:176):-35.8f;
                    SetClose(face,mirror,cross==1,wall?new Vector3(-43.42f,0,53.71f):home);
                    string tag2=$"side-{mirror}-{cross}";
                    Verify(grounded&&!Occupied(pos),"close-wall start");
                    for(int t=1;t<=100;t++)
                    {
                        var previous=cam.transform.rotation;
                        TickQA(1);
                        float deltaEye=t==1?0:Quaternion.Angle(previous,cam.transform.rotation);
                        if(t<=30||t%10==0)
                        {
                            float ratio=PartyShare(out int all,out int kept);
                            var proj=cam.WorldToViewportPoint(pos+Up*1.08f);
                            bool blocked=Physics.CheckSphere(cam.transform.position,.045f,Walls,QueryTriggerInteraction.Ignore);
                            probes.WriteLine(System.FormattableString.Invariant($"{tag2},{t},{closeAngle:F3},{camYaw:F3},{deltaEye:F3},{boom:F4},{proj.x:F4},{proj.y:F4},{proj.z:F4},{all},{kept},{ratio:F6},{blocked}"));
                            if(t==10||t==20||t==100||t%4==0&&ratio<.3f)Picture(Path.Combine(path,$"obscured-{mirror}-{cross}-{t}"),1280,576);
                            yield return null;
                        }
                    }
                    yield return null;
                }
            }
            using(var rematch=File.CreateText(Path.Combine(folder,"retry.csv")))
            {
                rematch.WriteLine("side,tick,phase,target,turn,offset,dist,enemyX,enemyY,enemyZ,tell,pixels,kept,share");
                foreach(int mirror in new[]{1,-1})foreach(int step in new[]{10,20,100})
                {
                    SetClose(-35.8f,mirror,false,home);
                    TickQA(step);
                    Verify(nearFoe==robot&&locked==null,"stand prompt");
                    tapUse=true;bool told=false;
                    for(int d=1;d<=108;d++)
                    {
                        var turn=cam.transform.rotation;
                        if(d==17){ToggleLock();Verify(locked==null,"release after restart");}
                        if(d==27){ToggleLock();Verify(locked!=null,"reacquire after restart");}
                        TickQA(1);
                        if(d==1)Verify(locked==robot&&robot.engaged,"re-start within a shoulder turn");
                        bool cue=!told&&robot.mind==Mind.Tell;
                        if(cue)told=true;
                        var p=cam.WorldToViewportPoint(robot.Heart);
                        float swing=Quaternion.Angle(turn,cam.transform.rotation);
                        float share=-1;int all=0,kept=0;
                        if(d%6==0||cue||d==1)share=PartyShare(out all,out kept);
                        rematch.WriteLine(System.FormattableString.Invariant($"{mirror},{step},{d},{locked?.id??0},{swing:F5},{closeAngle:F5},{Range(pos,robot.Feet):F4},{p.x:F3},{p.y:F3},{p.z:F3},{robot.mind},{all},{kept},{share:F6}"));
                        if(cue||d==1||d==30)Picture(Path.Combine(path,$"retry-{step}-{mirror}-{d}"),1280,576);
                        if(share>=0)yield return null;
                    }
                    Verify(told,"first warning after retry");
                    yield return null;
                }
            }

            Debug.Log($"TIDE PACK VIEW n={n} under55={bad} longest={worst} min={low:F3}");
        }
        // Capture a normal starting lock, then two off-screen controls at the
        // same instant. Of the enemy pixels visible without the party in front,
        // how many survive the actual camera? Never ship a control as evidence.
        IEnumerator FramingShots(string tag)
        {
            Verify(System.Text.RegularExpressions.Regex.IsMatch(tag,@"^[a-zA-Z0-9_]+$"),"framing folder");
            string path=Path.Combine("Framing",tag),folder=Path.Combine(Proof,path);
            Verify(!Directory.Exists(folder),"fresh framing directory");Directory.CreateDirectory(folder);
            using var log=new StreamWriter(Path.Combine(folder,"actors.csv"));
            log.WriteLine("id,foe,range,step,angle,tilt,boom,centerX,centerY,footX,footY,referencePixels,kept,ratio");
            int n=0,bad=0;float low=1;
            smallEffects=false;reduced=false;walking=false;cameraZoom=6.25f;
            book=new TideBook();FreshParty();Guard();ResetTrail();Calm();
            for(int region=0;region<2;region++){
                if(region==1){NearGate(1);while(loading)yield return null;}
                foreach(int target in region==0?new[]{1874}:new[]{1929,1910}){
                    var foe=field.foes.Find(a=>a.id==target);
                    Verify(foe!=null,"framing foe "+target);
                    for(int who=12;who<=24;who++){
                        foreach(float distance in foe.boss?new[]{2.85f,4.1f}:new[]{1.42f,2.32f}){
                            cameraZoom=6.25f;
                            CombatSetup(foe,who,distance);
                            if(locked==null)ToggleLock();
                            Verify(locked==foe,"regular lock "+who+"/"+target);
                            fade=delayBanner=0;int prior=0;
                            foreach(int at in new[]{15,35,55}){
                                TickQA(at-prior);prior=at;
                                {
                                    PrepareLensQA(1280,720);
                                    const int w=512,h=288;
                                    var actual=Picture(null,w,h,true);
                                    Color32[] free,empty;
                                    var player=body.GetComponentsInChildren<Renderer>(true);
                                    var enemies=foe.renderers;
                                    try{
                                        foreach(var r in player)r.forceRenderingOff=true;
                                        free=Picture(null,w,h,true);
                                        foreach(var r in enemies)r.forceRenderingOff=true;
                                        empty=Picture(null,w,h,true);
                                    }finally{
                                        foreach(var r in enemies)r.forceRenderingOff=false;
                                        foreach(var r in player)r.forceRenderingOff=false;
                                    }
                                    var uv=cam.WorldToViewportPoint(foe.Heart);
                                    var foot=cam.WorldToViewportPoint(pos);
                                    int total=0,visible=0;
                                    for(int k=0;k<free.Length;k++){
                                        if(PixelDelta(free[k],empty[k])<45)continue;
                                        total++;if(PixelDelta(free[k],actual[k])<36)visible++;
                                    }
                                    float ratio=visible/(float)Max(1,total);low=Min(low,ratio);
                                    bool blocked=total<48||ratio<.55f||uv.x<.09f||uv.x>.91f||uv.y<.11f||uv.y>.91f;
                                    n++;if(blocked)bad++;
                                    float angle=DeltaAngle(Heading(foe.Feet-pos),Heading(cam.transform.forward));
                                    log.WriteLine(System.FormattableString.Invariant($"{who},{foe.id},{distance:F2},{at},{angle:F2},{camPitch:F2},{boom:F2},{uv.x:F4},{uv.y:F4},{foot.x:F4},{foot.y:F4},{total},{visible},{ratio:F4}"));
                                    if((who==12||who==23||who==24)&&at==35||blocked&&bad<4){
                                        inspectBatch=true;
                                        try{Picture(Path.Combine(path,$"a{who}-t{target}-d{RoundToInt(distance*100)}-s{at}"),1280,720);}
                                        finally{inspectBatch=false;}
                                    }
                                }
                                yield return null;
                            }
                        }
                        if(foe.post){
                            CombatSetup(foe,who,2.32f);TickQA(23);
                            var start=pos;var aim=Flat(foe.Feet-pos).normalized;
                            TickQA(13,Vector2.up);
                            var delta=Flat(pos-start);
                            Verify(Vector3.Dot(aim,delta)>.14f&&Vector3.Cross(aim,delta).magnitude<.022f,
                                "forward closes on locked post for "+who);
                            var eye=cam.transform.rotation;
                            Drag(new Vector2(4,-2));TickQA(1);
                            Verify(closeAngle==0&&Quaternion.Angle(cam.transform.rotation,eye)<2.2f,
                                "first drag catches shoulder view for "+who);
                            TickQA(22);Verify(closeAngle==0,"pointer owns free look during delay");
                        }
                        yield return null;
                    }
                }
            }
            var light=field.foes.Find(a=>a.id==1929);
            CombatSetup(light,24,4.25f);
            float greatest=0,shortened=0;bool soft=false;
            for(int j=0;j<74;j++){
                if(j==15)AskMove(4);
                TickQA(1);
                var ink=fx.ReadFieldInk(Hero.id,false,pos,Vector3.forward);
                if(ink.hook){
                    greatest=Max(greatest,ink.hookTime);
                    if(greatest>.3f&&light.mind==Mind.Tell&&ink.hookTime<.15f){
                        soft=true;shortened=ink.hookTime;
                    }
                }
            }
            Debug.Log($"TIDE FISH prior={greatest:F4} stopped={shortened:F4} slack={soft}");
            Verify(soft,"stopping to telegraph releases tension at the current hook");
            var anchor=field.foes.Find(a=>a.id==1910);
            CombatSetup(anchor,24,4.1f);AskMove(4);TickQA(18);
            var held=fx.ReadFieldInk(Hero.id,false,pos,Vector3.forward);
            fx.CheckLine(anchor.root);
            var after=fx.ReadFieldInk(Hero.id,false,pos,Vector3.forward);
            Verify(held.hook&&held.hookTime>.1f&&after.hookTime==held.hookTime,"fixed anchor ignores its own motor stop");
            Debug.Log($"TIDE FRAMING sampled={n} blocked={bad} min={low:F3}");
            Verify(n==234&&bad==0,"13 adventurers x 3 encounters x 2 ranges x 3 times");
        }
    }
}
#endif
