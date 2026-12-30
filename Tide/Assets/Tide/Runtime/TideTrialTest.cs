#if UNITY_EDITOR
using System;
using System.Collections;
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        // This driver sends directions, taps and waiting time through StepWorld.
        // It does not modify room progress, vessel positions, rails, timer or scores.
        string TrialLog=>trial==null?"no trial":trial.title+"  local="+(pos-trial.origin)+
            "  guide="+trial.guide+"  near="+goName+"  note="+notice;
        void TrialFrames(int n,Vector2 axis=default)
        {
            for(int j=0;j<n;j++){
                clock+=Step;cameraIdle+=Step;move=axis;
                previousPos=pos;previousYaw=yaw;
                StepWorld(Step);ClearTaps();
                if(loading||page!=Page.Play)throw new InvalidOperationException("Trial control lost "+TrialLog);
            }
        }
        void TrialWalk(Vector3 point,float tolerance=.3f,bool settle=true)
        {
            if(trial?.room!=null)tolerance=trial.room.ApproachRange(point,tolerance);
            int limit=CeilToInt((Range(pos,point)/1.42f+2.48f)*60);
            for(int i=0;i<limit;i+=2){
                Vector3 ray=Flat(point-pos);
                if(ray.magnitude<=tolerance)break;
                cameraYaw=camYaw=Heading(ray);
                TrialFrames(2,Vector2.up);
            }
            if(settle)TrialFrames(12);
            if(Range(point,pos)>tolerance+.43f)throw new InvalidOperationException("Trial path "+point+" "+TrialLog);
        }
        void TG(float x,float z,float tolerance=.29f)=>TrialWalk(trial.origin+new Vector3(x,0,z),tolerance);
        void TF()
        {
            for(int i=0;i<64&&(act>=0||stunned>0);i++)TrialFrames(1);
            if(goName.Length==0)throw new InvalidOperationException("Missing F "+TrialLog);
            tapUse=true;TrialFrames(1);
        }
        void TU(float x,float z)
        {
            TG(x,z);
            if(goName=="解开蛛网"){TF();TrialFrames(8);}
            TF();TrialFrames(4);
        }
        void TE(float x,float z)
        {
            TU(x,z);
            Verify(TrialEchoAvailable,"echo after completed press "+TrialLog);
            tapEcho=true;TrialFrames(3);
        }
        void TrialGo(int n,bool recordPad=false)
        {
            int pad=Array.IndexOf(TrialPlace[gate],n%4);
            Verify(!TrialActive&&Inside&&gate==n/4&&!raceOn,"trial owner");
            TrialWalk(trialPads[pad]);
            if(recordPad){
                Verify(!Occupied(trialPads[pad])&&Occupied(Plinth(trialPads[pad],pad)),"open practice ring and solid lectern "+TrialCode[n]);
                TrialPortrait("pad-"+TrialCode[n],0,11.5f);
            }
            Verify(goName.Contains(TrialName[n]),"physical branch "+n+" "+goName);
            if(n%4==0){
                linger=Step*3;tapUse=true;TrialFrames(1);
                Verify(!TrialActive&&linger>0,"no repeated use on immediate arrival "+n);
                TrialFrames(4);
                Verify(linger<=0&&!TrialActive,"sign becomes usable without walking away "+n);
            }
            TF();
            Verify(TrialActive&&trial.route==n,"start "+n);
            TrialWalk(Area.spawn+new Vector3(0,0,3.16f));
            TG(0,.22f);
            Verify(grounded&&trial.active&&trial.stage==trial.first,"walked approach "+TrialLog);
        }
        IEnumerator ExploreShores()
        {
            for(int g=0;g<3;g++){
                Calm();NearGate(g);
                while(loading)yield return null;
                Verify(trialPorch&&Zone==g+1,"guide survey ready");
                Panel(Page.Map);var fixedPins=pins.ToArray();Panel(Page.Play);
                int good=0,fights=0,failed=0,falls=0;
                foreach(var p in fixedPins){
                    Calm();Guard();ResetPlace(Area.spawn,Area.yaw);ResetTrail();
                    FreshParty();Equip(0,true);
                    guideReady=false;SetPoint(p.pos,p.title);
                    GuideStep(mark);Dispatch(Key.GuideRun,0);
                    float worst=0;
                    int steps=0;
                    for(;steps<3600&&tracked&&autoRun;steps+=3){
                        TickQA(3,default,false);
                        worst=Max(worst,offTime);
                    }
                    bool arrived=Vector3.Distance(pos,p.pos)<2.19f;
                    bool battle=!arrived&&InBattle;
                    if(arrived)good++;
                    else if(battle)fights++;
                    else failed++;
                    if(worst>.35f)falls++;
                    string result=arrived?"land":battle?"fight":"stop";
                    if(p.id==1855&&arrived){
                        fade=delayBanner=0;
                        TickQA(88);Verify(cameraTilt<0,"look up at the flying dragon");
                        inspectBatch=true;
                        try{
                            var skyModel=field.cast.Model(p.id).transform;
                            float top=0,bottom=1;
                            for(int n=0;n<144;n++){
                                if(n%18==0)Picture("dragon-ascent-"+(n/18),1024,576);
                                TickQA(9,default,false);delayNote=0;
                                var screen=cam.WorldToViewportPoint(skyModel.position+Up*1.34f);
                                top=Max(top,screen.y);bottom=Min(bottom,screen.y);
                            }
                            Debug.Log($"TIDE COAST visible dragon min={bottom:F3} max={top:F3}");
                            Verify(bottom>.33f&&top<.94f,"flight centre within lookout view");
                        }finally{inspectBatch=false;}
                    }
                    Debug.Log($"TIDE COAST {Zone} {p.id} {p.title} {result} end={pos} goal={p.pos} steps={steps} index={guideIndex}/{guideLine.Count} air={worst:F2} reason={notice}");
                }
                Debug.Log($"TIDE COAST zone={Zone} all={fixedPins.Length} ok={good} battle={fights} unexpected={failed} air={falls}");
                Verify(failed==0&&falls==0,"shore destinations "+Zone);
                Calm();Guard();ResetPlace(Area.spawn,Area.yaw);ResetTrail();
                ReturnHome();CheckHome(g);yield return null;
            }
        }
        // Match each actual map destination with and without the four lecterns.
        // Only compare the exit from the porch for long routes, except for the
        // two timed combat approaches which are followed to combat range.
        void CheckSeaLandings()
        {
            int gaps=0,count=0;
            foreach(var joint in Area.landings){
                var side=Vector3.Cross(Up,joint.facing);
                for(int x=-8;x<=8;x++)for(int z=-31;z<=2;z++){
                    var point=joint.lip+side*(x*.0593f*joint.width)+joint.facing*(z*.04f);
                    count++;
                    if(!Ground(point,.28f,.33f,out float actual)||Abs(actual-point.y)>.14f){
                        if(gaps<5)Debug.LogWarning($"TIDE LANDING failed point={point} top={actual}");
                        gaps++;
                    }
                }
            }
            Debug.Log($"TIDE LANDING joints={Area.landings.Count} samples={count} gaps={gaps}");
            Verify(gaps==0&&Area.landings.Count==36,"sea ramps meet round rocks");
        }
        IEnumerator PorchGuides()
        {
            for(int g=0;g<3;g++){
                Calm();NearGate(g);
                while(loading)yield return null;
                Verify(trialPorch&&Zone==g+1,"porch ready");
                if(Zone==3)CheckSeaLandings();
                Panel(Page.Map);var fixedPins=pins.ToArray();Panel(Page.Play);
                int good=0,missed=0,priorMisses=0;
                foreach(var p in fixedPins){
                    bool old=false;
                    for(int mode=0;mode<2;mode++){
                        trialPorch.SetActive(mode==1);Physics.SyncTransforms();
                        Calm();Guard();ResetPlace(Area.spawn,Area.yaw);ResetTrail();
                        localGrid=null;guideReady=false;SetPoint(p.pos,p.title);
                        GuideStep(mark);Dispatch(Key.GuideRun,0);
                        bool pack=g==1&&p.id==1924,boss=g==1&&p.id==1910;
                        int steps=0;
                        for(;steps<2100&&tracked&&autoRun;steps+=3){
                            TickQA(3,default,false);
                            if(!pack&&!boss&&Range(pos,Area.spawn)>10)break;
                        }
                        bool clear=pack?pos.x<-26&&pos.z>40:boss?Range(pos,p.pos)<7:
                            Range(pos,Area.spawn)>9.9f||Range(pos,p.pos)<2.19f;
                        if(mode==0){old=clear;if(!clear)priorMisses++;}
                        else if(clear)good++;
                        else if(old||pack||boss)missed++;
                        if(pack||boss||!clear)
                            Debug.Log($"TIDE PORCH route {Zone} {p.id} {p.title} stands={mode} end={pos} ticks={steps} valid={guideValid} clear={clear}");
                    }
                }
                Debug.Log($"TIDE PORCH zone={Zone} all={fixedPins.Length} clear={good} before-miss={priorMisses} regressions={missed}");
                Verify(missed==0,"porch guide regressions "+Zone);
                Calm();Guard();ResetPlace(Area.spawn,Area.yaw);ResetTrail();
                TickQA(28);TrialPortrait("porch-"+g,0,11.5f);
                ReturnHome();CheckHome(g);yield return null;
            }
        }
        void TrialMisstep()
        {
            int stage=trial.stage;
            switch(stage){
                case 0: TU(0,5.52f);break;
                case 1: TU(0,14);break;
                case 2:case 4:case 9:case 18:TU(-3.66f,7.22f);break;
                case 3:TU(0,3.42f);break;
                case 5:TU(0,12.8f);break;
                case 6:TU(0,10.8f);break;
                case 7:TU(-3.91f,3.44f);TU(3.91f,12.21f);break;
                case 8:TU(5.55f,12.7f);break;
                case 10:TU(0,4.66f);break;
                case 11:TU(0,14.14f);break;
                case 12:TU(-1.56f,3.34f);TU(1.56f,3.34f);TrialFrames(233);break;
                case 13:TU(-3.54f,4.54f);TU(0,4.54f);break;
                case 14:case 15:
                    TU(0,2.44f);tapUse=true;TrialFrames(1);break;
                case 16:TU(4.26f,2.15f);break;
                case 17:TU(0,12.86f);break;
                case 19:TU(0,14.1f);break;
                case 20:TU(0,4.65f);TG(0,5.57f);heldSprint=true;
                    TrialWalk(trial.origin+new Vector3(-5.95f,0,5.57f));heldSprint=false;break;
            }
            Verify(!trial.done&&trial.stage==stage&&trial.errors>0,"misstep cannot skip "+TrialLog);
            if(stage==1){
                cameraYaw=camYaw=0;cameraTilt=camPitch=24;TickQA(3);
                Verify(Range(pos,trial.origin+new Vector3(0,0,14))>=.785f,"stand clearance at stamp");
                Verify(GuideRetry&&DeltaAngle(camYaw,Heading(trial.room.RetryFlag-pos))>90,"flag behind after missed delivery "+TrialLog);
                inspectBatch=true;
                try{Picture("trial-retry-flag",1024,768);}finally{inspectBatch=false;}
                cameraYaw=camYaw=180;TickQA(4);
                Verify(GuideRetry&&Abs(DeltaAngle(camYaw,Heading(trial.room.RetryFlag-pos)))<45,"flag ahead after turn");
            }
            Recover(true);TrialFrames(6);
            Verify(trial.stage==stage&&trial.active&&grounded&&trial.errors>0&&!trial.RetryHint,"retry "+TrialLog);
        }
        void TrialWater(int level,int flip)
        {
            if(flip<0&&level!=15)TU(-4.21f,2.07f);
            TU(0,2.44f);
            int targets=level==14?2:3;
            for(int i=0;i<=targets;i++){
                var p=trial.origin+trial.room.Buoy(i);
                if(level==15||flip<0){
                    for(int j=0;j<600&&Range(pos,p)>.47f;j++)TrialFrames(1);
                }else TrialWalk(p,.34f,false);
                Verify(Range(pos,p)<.78f,"arrive buoy "+i+" "+TrialLog);
                if(i<targets){TF();TrialFrames(2);}
                else TrialFrames(22);
            }
            if(level==16)TU(3.35f*flip,14.66f);
        }
        void TrialCarry(int f)
        {
            TU(0,4.65f);
            walking=true;
            TG(3.29f*f,5.23f);TG(3.29f*f,9.11f);
            TrialFrames(94);TG(-3.29f*f,9.23f);TG(-3.29f*f,13.98f);
            TG(0,14.61f);TrialFrames(61);TF();
            walking=false;
        }
        void TrialLampChecks()
        {
            Vector3 light=trial.origin+new Vector3(-3.66f,0,7.22f);
            Vector3 direction=Flat(light-trial.origin-Vector3.forward*11.6f).normalized;
            for(int test=0;test<5;test++){
                TU(0,2.61f);TU(-3.66f,7.22f);
                TrialWalk(light+direction*(test==0||test==4?-1.49f:1.54f),.13f);
                Verify(trial.room.LampBits==1&&trial.room.TellFrame<68,"first lamp armed before tell");
                if(test<2||test==4){
                    // Isolate the target geometry from mark generation, which
                    // is independently covered by the guard combat suite.
                    Defended(pos);TrialFrames(1);AskGuard();TrialFrames(1);
                    Verify(GuardArmed,"guard reserved at actual standing point");
                }else if(test==2)Shield(current,74,5);
                if(test==4)TrialWalk(light-direction*3.21f,.14f);
                float before=hp[current];
                int wait=73-trial.room.TellFrame;
                Verify(wait>=0&&wait<=200,"finite sweep window");
                TrialFrames(wait);
                if(test==3){tapDash=true;TrialFrames(1,Vector2.right);}
                TrialFrames(5);
                Verify(trial.room.LampBits==(test==0||test==4?1:0),
                    "lamp coverage by upstream mark only, case "+test+" "+TrialLog);
                if(test==2)Verify(ward>0&&ward<74,"late shield protected player only");
                if(test==4)Verify(hp[current]<before,"lamp protected but player upstream still hit");
                Recover(true);TrialFrames(8);
            }
            // This point is inside the sweep, but a disc centred here misses
            // the lamp ray by 6.7 cm. Consuming a seal is distinct from shielding
            // each target. The same attack must still extinguish an exposed lamp.
            for(int test=0;test<3;test++){
                TU(0,2.61f);
                if(test!=2)TU(-3.66f,7.22f);
                var point=trial.origin+Vector3.forward*9.78f;
                TrialWalk(point,.14f);
                ResetPlace(point,0);
                TrialFrames(3);
                int wait=73-trial.room.TellFrame;
                Verify(wait>=1&&wait<250,"first lateral sweep time "+wait);
                TrialFrames(wait);
                float before=hp[current];
                bool lit=test!=2;
                Verify(trial.room.LampBits==(lit?1:0)&&immune<=0&&ward<=0,"lateral sweep exposed "+test);
                if(test!=0){
                    Defended(pos);TrialFrames(1);AskGuard();TrialFrames(1);
                    Verify(GuardArmed,"lateral sweep armed "+test);
                }
                TrialFrames(5);
                Verify(!GuardArmed&&trial.room.LampBits==0&&(test==0?hp[current]<before:hp[current]==before),
                    "lateral sweep separates lamp and body "+test+" "+hp[current]+"/"+before+" "+TrialLog);
                Recover(true);TrialFrames(8);
            }
            Debug.Log("TIDE PRACTICE lateral seal protects bearer independently of lamp");
            TU(0,2.61f);TG(-5.98f,5.22f);
            Verify(goName=="手摇挡板"&&!trial.room.PanelUp(1),"unraised left panel");
            stunned=.23f;tapUse=true;TrialFrames(1);
            Verify(!trial.room.PanelUp(1),"no early panel during stagger");
            TrialFrames(19);
            Verify(trial.room.PanelUp(1)&&!trial.room.PanelUp(2)&&goName!="手摇挡板"&&
                TrialGuide.Contains("提左灯"),"buffer the active wheel only, point to left lamp");
            TU(-3.66f,7.22f);
            Verify(trial.room.LampBits==1&&TrialGuide.Contains("右灯"),"point to unprotected right lane bits="+trial.room.LampBits+" "+TrialGuide+" "+TrialLog);
            Recover(true);TrialFrames(7);
            Debug.Log("TIDE PRACTICE lamp mark ahead / mark behind / personal ward behind / dodge behind / upstream player / panel buffer");
        }
        void TrialRouteCredit(int s)
        {
            TU(0,s==9?3.09f:3.02f);
            if(s==18)TG(-3.66f,7.22f,.16f);
            int remaining=76-trial.room.TellFrame;
            Verify(remaining>0&&remaining<=136,"before first full sweep");
            float life=hp[current];
            Shield(current,74,5);
            TrialFrames(remaining+1);
            Verify(ward>0&&ward<74&&hp[current]==life,"absorbed the actual sweep "+s+" ward="+ward+" "+TrialLog);
            int credited=trial.room.MethodBits;
            Verify(credited==(s==9?0:2),"absorption did not imply a winch or side-door action "+s+" "+credited);
            Recover(true);TrialFrames(8);
        }
        void TrialClaspChecks()
        {
            for(int mode=0;mode<3;mode++){
                TU(0,3.02f);TG(-3.66f,7.22f);
                Verify(goName=="侧门脱扣"&&trial.room.LampBits==0,"W2 at unused left clasp");
                // Inject a stagger like the one recorded in W2.2. A single
                // input should survive a normal stun only while in reach.
                stunned=mode==1?.43f:.22f;tapUse=true;
                TrialFrames(1);
                Verify(trial.room.LampBits==0,"no action during stagger");
                if(mode==2){
                    ResetPlace(trial.origin+new Vector3(3.66f,0,7.22f),0);
                    TrialFrames(1);
                }
                TrialFrames(27);
                Verify(trial.room.LampBits==(mode==0?1:0),"W2 one-tap buffer case "+mode+" "+TrialLog);
                Recover(true);TrialFrames(7);
            }
            Debug.Log("TIDE PRACTICE W2.2 clasp buffered through stagger, expired, cancelled on leaving");
        }
        void TrialWheelView()
        {
            float zoom=cameraZoom;
            cameraYaw=camYaw=0;cameraTilt=camPitch=18;cameraZoom=7.1f;cameraIdle=0;
            RenderPose(Step);
            for(int i=0;i<34;i++)FollowCamera(Step);
            Verify(boom>4,"W2.2 wheel visible at back of stand "+boom);
            Verify(Occupied(trial.origin+Vector3.forward*11.6f),"W2.2 solid training stand");
            TrialPortrait("wheel",0,18);
            float length=CameraLength(trial.origin+Up*1.02f+Vector3.forward*14.04f,Vector3.back,6.92f);
            Verify(length>4,"W2.2 camera crosses only the stand "+length);
            cameraZoom=zoom;
            Debug.Log($"TIDE PRACTICE W2.2 camera {boom:F2} low angle {length:F2}");
        }
        void TrialSolve(int stage,int f)
        {
            switch(stage){
            case 0:
                TU(0,2.56f);TU(-3.72f,4.68f);TU(0,5.52f);TrialFrames(61);
                TG(0,10.2f);TU(-3.6f*f,12.43f);TG(0,9.97f);TG(0,6.02f);
                TU(3.72f,4.68f);TG(0,6.02f);TG(0,10.2f);TU(3.6f*f,12.43f);break;
            case 1:
                if(f>0){
                    TU(-1.94f,1.93f);Verify(gliding&&!grounded,"first practice glide");
                    TrialFrames(131);Verify(grounded&&pos.y-trial.origin.y>1.26f,"first wind ledge "+TrialLog);
                    TrialFrames(217);TU(-4.26f,5.42f);Verify(gliding&&!grounded,"second lift");
                    TrialFrames(125);Verify(grounded&&pos.y-trial.origin.y>1.26f,"second wind ledge "+TrialLog);
                    TrialFrames(215);TG(-4.25f,13.7f);
                }else{
                    TG(-4.23f,3.93f);TrialFrames(219);TG(-1.55f,4.25f);TG(-1.55f,9.91f);
                    TG(-4.23f,9.94f);TrialFrames(217);TG(-4.23f,13.32f);
                }
                TU(0,14);break;
            case 2:
                TU(0,3.19f);TU(-3.66f,7.22f);TU(3.66f,7.22f);TG(3.19f,12.19f);TU(0,14.14f);break;
            case 3:
                for(int i=0;i<2;i++){
                    int s=i==0?f:-f;
                    TE(-s*3.32f,3.42f+6.14f*i);TU(s*3.21f,4.42f+6.14f*i);
                    TrialFrames(58);TG(s*2.42f,7.62f+6.14f*i);
                }
                break;
            case 4:
                TU(0,2.61f);TU(-5.98f,5.22f);TU(-3.66f,7.22f);
                TU(5.98f,5.22f);TU(3.66f,7.22f);TU(0,5.43f);TrialFrames(386);TG(2.88f,12.05f);TU(0,14.12f);break;
            case 5:
                TU(0,2.76f);TrialFrames(90);
                if(f<0)TU(4,7);
                TU(-4,7);if(f>0){TF();TU(4,7);}
                TU(0,12.8f);TrialFrames(168);break;
            case 6:
                for(int j=0;j<3;j++){
                    TU(-4.63f*f,6);
                    TU((((j*2+1+(f<0?1:0))%3)-1)*3.71f,10.8f);
                }break;
            case 7:
                for(int i=-1;i<=1;i+=2){
                    TU(3.91f*i,3.44f);TG(3.91f*i*f,6.64f);TU(3.91f*i*f,12.21f);
                    if(i<0)TG(3.91f*i*f,6.67f);
                }break;
            case 8:
                TU(-3.44f,4.32f);if(f>0)TF();TU(3.44f,8.43f);if(f<0)TF();TU(5.55f,12.7f);break;
            case 9:
                TU(0,3.09f);TU(-3.66f,7.22f);
                if(f>0){
                    Verify(trial.room.LampBits==1,"first outer clasp released");
                    foreach(int id in book.party)hp[id]=0;
                    page=Page.Down;Guard();trial.room.AfterKnockdown();TrialFrames(2);
                    Verify(page==Page.Play&&hp[current]>0&&trial.room.LampBits==1&&
                        grounded&&!Occupied(pos),"F1.3 retains outer clasp through defeat");
                }
                TU(3.66f,7.22f);TU(-5.56f,11.51f);TU(0,9.34f);break;
            case 10:
                TU(-4.28f,2.84f);TF();TU(4.28f,2.84f);TF();
                TE(-f*2.29f,4.24f);TrialCarry(f);break;
            case 11:
                int prev=0;
                for(int j=0;j<3;j++){
                    int choice=f>0?(j+2)%3:(4-j)%3;
                    TG(0,7.03f);
                    while(prev!=choice){TF();prev=(prev+1)%3;}
                    TU(0,3.49f);TrialFrames(104);
                }TU(0,14.14f);break;
            case 12:
                for(int i=-1;i<=1;i+=2){
                    TU(i*4.62f,5.11f);TU(i*1.56f,3.34f);
                    TrialFrames(98);TU(-i*1.56f,3.34f);TrialFrames(572);
                }break;
            case 13:
                for(int j=0;j<2;j++){
                    if(j>0){TG(-1.77f,7.22f);TG(-1.77f,4.03f);}
                    TU((j-1)*3.54f,4.54f);TG(-1.77f,4.08f);TG(-1.77f,7.31f);
                    TU(((2+(f<0?1:0)-j)%3-1)*3.54f,9.39f);
                }
                TG(-1.77f,9.04f);TG(-1.77f,11.91f);
                TU(-f*3.52f,13.18f);TU(0,13.18f);break;
            case 14:case 15:case 16:TrialWater(stage,f);break;
            case 17:
                TU(0,2.66f);TU(-f*3.2f,6.35f);TU(f*3.2f,6.35f);TF();TU(0,12.86f);break;
            case 18:
                TU(0,3.02f);
                if(f<0){
                    TG(-5.93f,4.61f);cameraYaw=camYaw=yaw=0;AskMove(0);TrialFrames(55);
                }else TU(-3.66f,7.22f);
                TU(3.66f,7.22f);TG(4.33f*f,8.16f);TU(f*4.33f,11.6f);TU(0,14.04f);break;
            case 19:
                TU(5.19f*f,5.51f);TU(-5.24f*f,5.5f);
                for(int i=-1;i<=1;i+=2){
                    TU(i*f*3.6f,3.34f);TG(i>0&&f>0||i<0&&f<0?-4.92f*f:0,10.44f);
                    TG(0,13.26f);TrialFrames(65);
                }
                TU(0,14.1f);break;
            case 20:TrialCarry(f);break;
            }
        }
        void TrialExitCheck(int gateIndex,string reason)
        {
            Dispatch(Key.Exit,0);CheckHome(gateIndex);
            Verify(!TrialActive&&!trialPorch&&!TrialEchoAvailable&&goName.Length==0,reason+" released");
            Verify(!tapUse&&!tapEcho&&!heldSprint&&!mouseLook&&!field.cast.Riding,reason+" input clear");
        }
        IEnumerator TrialInterrupted(int gateIndex)
        {
            if(gateIndex==0){
                TrialGo(1);TE(-3.32f,3.42f);TG(2.57f,4.33f);
                Verify(TrialEchoHeld,"visible borrowed press");
                TrialPortrait("echo",-39,22);
                int leader=book.active,actor=book.party[leader];
                Equip((leader+1)%4,true);
                Verify(TrialSeat==leader&&current!=actor,"training seat changed");
                TrialExitCheck(0,"held echo");
                Verify(TrialSeat<0&&book.active==leader&&current==actor,"restored original leader and seat");
            }else if(gateIndex==1){
                TrialGo(4);TrialSolve(7,1);
                var record=book.trials.Find("F1",false);
                Verify(record.checkpoint==1&&record.clears==0,"partial completion, no result");
                TrialExitCheck(1,"after first room");
                NearGate(1);while(loading)yield return null;
                TrialGo(4);TG(-2.61f,.57f);
                int elapsed=trial.stageTicks,all=trial.ticks;
                TrialFrames(96);
                Verify(trial.stageTicks==elapsed+96&&trial.ticks==all+96&&goName.Contains("第 2 关"),
                    "timer runs while considering a checkpoint");
                TF();TrialFrames(4);
                Verify(trial.active&&trial.stage==8&&trial.assist==6&&trial.ticks==trial.stageTicks&&trial.ticks==4,"physical second-room restart");
                TrialSolve(8,1);TG(0,14.98f);TG(0,18.36f);TrialFrames(8);
                Verify(trial.stage==9&&record.checkpoint==2,"second checkpoint");
                TU(0,3.09f);TrialFrames(82);
                Verify(TrialCombat,"live drill");
                TrialPortrait("warning",0,27);
                TrialExitCheck(1,"live charge warning");
                NearGate(1);while(loading)yield return null;
                TrialGo(4);TrialSolve(7,1);
                Verify(record.checkpoint==2&&record.clears==0,"earlier replay preserves farthest bridge");
                TrialExitCheck(1,"replayed first room");
                NearGate(1);while(loading)yield return null;
                TrialGo(4);TU(-2.61f,.57f);
                Verify(trial.active&&trial.stage==9&&trial.assist==10,"resume third room after earlier replay");
                TrialExitCheck(1,"after resumed third room");
            }else{
                TrialGo(8);TU(0,2.44f);TG(-3.51f,5.36f);TF();TrialFrames(3);
                Verify(trial.active&&!trial.done,"aboard during exit");
                TrialPortrait("boat",14,22);
                TrialExitCheck(2,"mooring");
            }
            Verify(book.trials?.entries==null||book.trials.entries.TrueForAll(e=>e.clears==0),
                "partial runs have no clear credit");
            if(gateIndex==1){
                var shelf=qaShelf;int savedSlot=journey;
                try{
                    qaShelf=new TideCompanyMemory();journey=2;
                    Verify(TideBook.Open(qaShelf,journey,out book),"F2 empty private journey");
                    FreshParty();Equip(0,true);
                    NearGate(1);while(loading)yield return null;
                    TrialGo(5);TrialSolve(10,1);
                    var row=book.trials.Find("F2",false);
                    Verify(row!=null&&row.checkpoint==1&&row.clears==0&&row.paths==1&&!row.intact,
                        "F2 route logged at its own checkpoint without a result");
                    TrialExitCheck(1,"carry after first turn");
                    Verify(TideBook.Open(qaShelf,journey,out book)&&book.trials?.Find("F2",false)?.paths==1,
                        "checkpoint route reloaded from private page");
                    NearGate(1);while(loading)yield return null;
                    TrialGo(5);TU(-2.61f,.57f);
                    Verify(trial.active&&trial.stage==11&&trial.assist==6,"resume after narrow turn");
                    TrialSolve(11,1);row=book.trials.Find("F2",false);
                    Verify(row.paths==1&&row.clears==1&&!row.intact&&row.checkpoint==0&&row.best.Count==1&&
                        row.best[0].assistance==6&&row.best[0].preserved==3,
                        "F2 resume retains discovery only, separate assisted score");
                    TrialExitCheck(1,"resumed delivery");
                    Debug.Log("TIDE PRACTICE F2 checkpoint, exit, reload, assisted continuation and route credit");
                }finally{qaShelf=shelf;journey=savedSlot;}
            }
            Debug.Log("TIDE PRACTICE exit during "+(gateIndex==0?"held echo":gateIndex==1?"checkpoint and active warning":"boat"));
            book=new TideBook();FreshParty();Equip(0,true);
            NearGate(gateIndex);while(loading)yield return null;
            TickQA(5);Verify(!TrialActive&&!TrialEchoAvailable,"no auto-reentry");
        }
        void TrialPortrait(string name,float yawAt,float tilt)
        {
            fade=delayNote=delayBanner=0;cameraYaw=camYaw=yawAt;cameraTilt=camPitch=tilt;
            RenderPose(Step);FollowCamera(Step);RenderFight(Step);
            inspectBatch=true;
            try{Picture("trial-"+name,1280,720);}finally{inspectBatch=false;}
        }
        void TrialSketchChecks()
        {
            var was=book;var bank=qaShelf;var slot=journey;
            bool writable=saveAllowed,dirty=changed;
            float priorTimer=autosave;
            try{
                var shelf=new TideCompanyMemory();qaShelf=shelf;journey=2;
                saveAllowed=TideBook.Open(shelf,journey,out book);
                Verify(saveAllowed,"fresh isolated page");
                changed=true;autosave=.47f;shelf.stop=1;
                Verify(!StoreSketch("0415")&&changed&&autosave==.47f&&string.IsNullOrEmpty(book.trials?.leftSketch),
                    "interrupted sketch write rolls back the slot and does not discard earlier changes");
                Verify(StoreSketch("0415")&&book.trials.leftSketch=="0415","retry the same drawing");
                int writes=shelf.writes;
                Verify(StoreSketch("0415")&&StoreSketch("514004")&&string.IsNullOrEmpty(book.trials.rightSketch)&&shelf.writes==writes,
                    "reversed or repeated lines do not consume a slot");
                shelf.stop=shelf.writes+2;
                Verify(!StoreSketch("0514")&&string.IsNullOrEmpty(book.trials.rightSketch)&&!changed,"failed second drawing");
                Verify(StoreSketch("0514")&&!StoreSketch("0315"),"new pattern, then preserve both old sketches");
                Verify(TideBook.Open(shelf,2,out var reopened)&&reopened.trials.leftSketch=="0415"&&reopened.trials.rightSketch=="0514",
                    "both drawings visible after restart");
                var panel=new TideCompanyMemory();qaShelf=panel;journey=3;
                saveAllowed=TideBook.Open(panel,journey,out book);
                Verify(saveAllowed&&StoreSketch("02"),"save the full first row");
                Verify(TideBook.Open(panel,journey,out var firstPanel)&&firstPanel.trials.WindowSketch(true)=="02"&&
                    firstPanel.trials.WindowSketch(false)=="02","either approach to the window shows the one stored drawing");
                int count=panel.writes;
                Verify(StoreSketch("0201")&&string.IsNullOrEmpty(book.trials.rightSketch)&&panel.writes==count,
                    "tracing half a window line must not occupy a second sketch");
                Verify(StoreSketch("2110")&&string.IsNullOrEmpty(book.trials.rightSketch)&&panel.writes==count,
                    "two short strokes can cover the same window line");
                Verify(StoreSketch("3543")&&book.trials.rightSketch=="3543","a separate row stays distinct");
                count=panel.writes;
                Verify(StoreSketch("455443")&&panel.writes==count&&!StoreSketch("3412"),
                    "both rows normalized without swallowing diagonal or partial changes");
                Verify(TideBook.Open(panel,journey,out var panelAgain)&&panelAgain.trials.leftSketch=="02"&&
                    panelAgain.trials.rightSketch=="3543"&&panelAgain.trials.WindowSketch(true)=="3543"&&
                    panelAgain.trials.WindowSketch(false)=="02","preserve the original strokes during equality checks");
                Verify(new TideTrialRecord{rightSketch="05"}.WindowSketch(false)=="05","recover right-only sketch");
                Verify(TideTrialRecord.SameSketch("0253","01124534")&&!TideTrialRecord.SameSketch("0253","014534")&&
                    !TideTrialRecord.SameSketch("0513","1503"),"entire rows, partial rows and crossing lines");
            }finally{book=was;qaShelf=bank;journey=slot;saveAllowed=writable;changed=dirty;autosave=priorTimer;}
        }
        void TrialScores()
        {
            TrialSketchChecks();
            var scratch=new TideTrialRecord();
            var e=scratch.Find("P1",true);
            var b=TideTrialRecord.Complete(e,0,0,4,1,900,1,false,out bool improved);
            Verify(improved&&b.ticks==900,"initial record");
            TideTrialRecord.Complete(e,0,0,3,0,350,2,true,out improved);
            Verify(!improved&&b.preserved==4&&b.ticks==900&&e.paths==3,"preservation before speed");
            TideTrialRecord.Complete(e,0,0,4,0,960,1,false,out improved);
            Verify(improved&&b.ticks==960,"corrections before speed");
            TideTrialRecord.Complete(e,0,0,4,0,921,1,false,out improved);
            Verify(improved&&b.ticks==921,"equal score time");
            TideTrialRecord.Complete(e,0,1,4,0,60,1,false,out _);
            Verify(e.best.Count==2&&b.ticks==921,"assisted time isolated");
            var practice=scratch.Find("F1",true);
            var old=TideTrialRecord.Complete(practice,0,2,6,1,490,2,false,out _);
            var second=TideTrialRecord.Complete(practice,0,TideTrialRecord.FromCheckpoint(1),6,3,903,1,false,out _);
            var third=TideTrialRecord.Complete(practice,0,TideTrialRecord.FromCheckpoint(2),3,0,212,2,false,out _);
            Verify(practice.best.Count==3&&old.ticks==490&&second.ticks==903&&third.ticks==212&&
                TideTrialRecord.RunLabel(second.assistance)=="第2关起"&&TideTrialRecord.RunLabel(third.assistance)=="第3关起",
                "legacy, second and third rooms are separate records");
            var copy=JsonUtility.FromJson<TideTrialRecord>(JsonUtility.ToJson(scratch));
            Verify(copy.Sane()&&copy.Find("P1",false).clears==5,"local ledger reloaded");
            copy.entries[0].best[0].ticks=-1;
            Verify(!copy.Sane()&&scratch.Sane(),"malformed clock isolated");
        }
        IEnumerator TrialSurvey()
        {
            Verify(Checking&&field==hub&&page==Page.Play&&!TrialActive,"isolated practice fixture");
            var saved=book;var oldSpot=pos;float face=yaw;var dirty=changed;
            bool low=smallEffects,calm=reduced,walk=walking;
            var health=(float[])hp.Clone();var energy=(float[])power.Clone();
            var oldE=(float[])coolE.Clone();var oldQ=(float[])coolQ.Clone();
            int completions=0;
            try{
                TrialScores();
                book=new TideBook();FreshParty();walking=false;Equip(0,true);
                for(int gateIndex=0;gateIndex<3;gateIndex++){
                    // Keep the outer ledger across shores. Interruption tests
                    // get a separate temporary journey with no known checkpoints.
                    var routes=book.trials;book=new TideBook();FreshParty();Equip(0,true);
                    Calm();NearGate(gateIndex);
                    while(loading)yield return null;
                    Verify(Inside&&Zone==gateIndex+1&&trialPorch,"four physical signposts");
                    var cut=TrialInterrupted(gateIndex);while(cut.MoveNext())yield return cut.Current;
                    book.trials=routes;
                    fade=delayNote=delayBanner=0;
                    TickQA(28);Picture("trial-"+gateIndex+"-approach",1024,576);
                    inspectBatch=true;Picture("trial-"+gateIndex+"-hud",1280,720);inspectBatch=false;
                    for(int n=gateIndex*4;n<gateIndex*4+4;n++)for(int pass=0;pass<2;pass++){
                        reduced=smallEffects=pass==1;
                        TrialGo(n,pass==0);Verify(trial.layout==pass,"changed layout "+n);
                        for(int s=TrialFirst[n];s<TrialFirst[n+1];s++){
                            Verify(trial.stage==s&&trial.active,"continuous room "+TrialLog);
                            if(pass==0){
                                TrialMisstep();
                                if(s==4)TrialLampChecks();
                                if(s==9||s==18)TrialRouteCredit(s);
                                if(s==18)TrialClaspChecks();
                                cameraYaw=camYaw=0;cameraTilt=camPitch=23;TickQA(13);
                                yield return null;Picture("trial-"+TrialCode[n]+"."+(s-TrialFirst[n]+1),1024,576);
                            }
                            TrialSolve(s,pass==0?1:-1);
                            Verify(trial.done,"solved "+TrialLog);
                            if(s==18&&pass==0)TrialWheelView();
                            var rec=book.trials.Find(TrialCode[n],false);
                            Verify(rec!=null&&rec.clears==(s==TrialFirst[n+1]-1?pass+1:pass),"record once "+TrialLog);
                            Debug.Log("TIDE PRACTICE pass="+pass+" stage="+s+" ticks="+trial.stageTicks+" kept="+trial.kept+" corrections="+trial.errors);
                            completions++;
                            if(s<TrialFirst[n+1]-1){
                                TG(0,14.98f);TG(0,18.36f);
                                TrialFrames(8);
                            }
                            yield return null;
                        }
                        var entry=book.trials.Find(TrialCode[n],false);
                        Verify(entry.best.Count==pass+1&&entry.checkpoint==0,"best records separated");
                        Verify(book.trials.Sane(),"record round-trip precondition");
                        if(n%4==3&&pass==1){
                            Dispatch(Key.Exit,0);CheckHome(gateIndex);
                            Verify(!TrialActive&&!trialPorch&&!TrialEchoAvailable,"course and echo cleared on exit");
                        }else{
                            // Test fixture only: reset this same shore between independent
                            // test cases. Every start still walks through its own sign.
                            TrialLeave();Calm();ResetTrail();ResetPlace(Area.spawn,0);TrialLand();Guard();
                            Physics.SyncTransforms();TrialFrames(10);
                        }
                        yield return null;
                    }
                }
                var copy=JsonUtility.FromJson<TideTrialRecord>(JsonUtility.ToJson(book.trials));
                Verify(copy!=null&&copy.Sane()&&copy.entries.Count==12,"12 independent persisted practice records");
                Verify(completions==42,"21 stages across two layouts");
                Verify(book.victories.Count==0&&book.Total==0,"trial does not grant story or normal loot");
                Verify(new TideBook().trials?.entries==null,"empty journey stays empty");
                var oldPage=page;
                string original=JsonUtility.ToJson(book.trials);
                try{
                    Panel(Page.Settings);Dispatch(Key.Album,0);
                    Verify(page==Page.Memo&&printIndex==-1&&PrintCount==12,"stars and seals share a book");
                    inspectBatch=true;Picture("trial-memo",1280,720);
                    Dispatch(Key.Prints,12);Verify(printIndex==0,"first completed print");
                    Picture("trial-prints",1440,810);
                    for(int i=0;i<12;i++){
                        Dispatch(Key.Prints,i);Dispatch(Key.PrintScore,-1);
                        Verify(printIndex==i&&printPage==1,"layout record on its own page "+i);
                        Dispatch(Key.PrintScore,1);Verify(printPage==0,"layout record wraps "+i);
                    }
                    Picture("trial-prints-wide",2400,1080);
                    Dispatch(Key.Close,0);Verify(page==Page.Memo&&printIndex<0,"back to star book");
                    Dispatch(Key.Prints,5);Dispatch(Key.PrintRoute,0);
                    Verify(page==Page.Play&&tracked&&pin.Contains(Portal[1])&&Zone==0,"print tracks flower gate without crossing");
                    Verify(JsonUtility.ToJson(book.trials)==original,"reading and guiding never write a score");
                    ResetTrail();tracked=false;pin="";
                    var stored=book.trials;book.trials=null;
                    try{
                        Panel(Page.Settings);Dispatch(Key.Album,0);Dispatch(Key.Prints,12);
                        Picture("trial-prints-blank",1024,768);
                        Verify(PrintCount==0&&book.trials==null,"new slot read never creates rewards");
                    }finally{book.trials=stored;}
                }finally{
                    printIndex=-1;inspectBatch=false;
                    if(page!=oldPage)Panel(oldPage);
                }
                Debug.Log("TIDE PRACTICE cleared=42 layouts=2 routes=12 stageRetries=21");
            }finally{
                if(Inside)ReturnHome();
                inspectBatch=false;
                book=saved;changed=dirty;smallEffects=low;reduced=calm;walking=walk;
                health.CopyTo(hp,0);energy.CopyTo(power,0);oldE.CopyTo(coolE,0);oldQ.CopyTo(coolQ,0);
                Equip(saved.active,true);ResetPlace(oldSpot,face);ResetTrail();Guard();Calm();
            }
        }
    }
}
#endif
