using System;
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        // The compass, exits, combat and the motor stay on the owning shore.
        // No external key, travel request or saved coordinate can start a run.
        static readonly string[] TrialCode={"P1","P2","P3","P4","F1","F2","F3","F4","W1","W2","W3","W4"};
        static readonly string[] TrialName={"折风邮路","双哨回风","雨篷一折","灯下听风",
            "镜窗花钟","织棚与分拣线","蜗牛让车","雾窗留痕","灯舷引航","外闸误令","星灯救援","两人合抬"};
        static readonly int[] TrialFirst={0,3,5,6,7,10,12,13,14,17,19,20,21};
        static readonly string[] TrialStage={"风磨辨件","横风送签","蛛网验章","双哨接力","试甲换哨","雨篷一折","灯下听风",
            "上街辨影","双镜开窗","下堰解扣","袖口过桥","正反分拣","蜗牛让车","雾窗留痕",
            "近岸校灯","浮台送标","安全湾靠泊","潮盘分流","外闸训练臂","星灯救援","两人合抬"};
        static readonly string[] TrialPaths={"高低两路","侧闪与灯架","先转角与先合瓦","两组挂点","借撞与绞盘","两侧窄角",
            "两头让车","两向转窗","划行与手摇","侧门与反弹","两种先后","水箱与长梁"};
        static readonly int[][] TrialPlace={new[]{1,0,2,3},new[]{2,0,1,3},new[]{2,0,3,1}};
        static readonly Vector3[] TrialOffsets={new Vector3(-4.45f,0,1.12f),new Vector3(-1.43f,0,3.63f),
            new Vector3(1.43f,0,3.63f),new Vector3(4.52f,0,.48f)};
        readonly Vector3[] trialPads=new Vector3[4];
        static Vector3 Plinth(Vector3 foot,int pad)
            =>foot+new Vector3(pad<2?-.34f:.34f,0,1.16f);
        GameObject trialPorch;
        TideArt trialPaint;
        Course trial;
        bool tapEcho;
        bool TrialActive=>trial!=null;
        int TrialSeat=>trial?.entrySeat??-1;
        bool TrialEchoAvailable=>trial!=null&&!trial.done&&trial.room.CanEcho;
        bool TrialEchoHeld=>trial!=null&&!trial.done&&trial.room.EchoHeld;
        bool TrialCombat=>trial!=null&&trial.active&&!trial.done&&trial.room.Hostile;
        string TrialTitle=>trial?.title??"";
        string TrialGuide=>trial?.guide??"";
        string TrialStats=>trial?.stats??"";
        int TrialId(int i)=>4*gate+TrialPlace[gate][i];
        static void TrialDrop(GameObject obj)
        {
            if(obj){obj.SetActive(false);Destroy(obj);}
        }
        TideArt TrialArt(GameObject root,TideArt shared=null)
        {
            return new TideArt(new TideLayout(Area.zone,root.transform){
                fogStart=Area.fogStart,fogEnd=Area.fogEnd,sky=Area.sky,mist=Area.mist,ambient=Area.ambient
            },shared);
        }
        void TrialLand()
        {
            if(!Inside||field==hub||gate>=3||Zone!=gate+1)return;
            trialPorch=Child("四方练习牌",field.root.transform);
            trialPaint=TrialArt(trialPorch);
            for(int i=0;i<4;i++){
                Vector3 p=Area.spawn+TrialOffsets[i];
                if(Ground(p,.45f,.68f,out float y))p.y=y;
                trialPads[i]=p;TrialRoom.Signpost(trialPaint,p,Plinth(p,i),TrialId(i));
            }
            // Create the material set once. All animated pieces and stages share it.
            trialPaint.Glow(Area.spawn-3*Up,.001f,Color.black);
            if(Zone==3)trialPaint.Water(Area.spawn-4*Up,new Vector2(.05f,.05f),Color.blue);
            trialPaint.Finish();
            Physics.SyncTransforms();
        }
        void TrialLeave()
        {
            tapEcho=false;
            if(trial!=null){
                trial.Release();trial=null;goName="";
            }
            TrialDrop(trialPorch);trialPorch=null;trialPaint=null;
        }
        void TrialSigns()
        {
            if(!Inside||!trialPorch||field==hub||loading||raceOn||field.cast.Riding)return;
            if(trial!=null){trial.Signs();return;}
            if(Range(pos,Area.spawn)>14||InBattle)return;
            for(int i=0;i<4;i++){
                int n=TrialId(i);
                string name=(n==8||n==9?"训练 · ":"")+TrialName[n];
                Tag(Plinth(trialPads[i],i)+Up*(i==0||i==3?1.79f:2.04f),name,Honey,17,post:true);
            }
        }
        bool TrialStep(float dt)
        {
            if(!Inside||!trialPorch||field==hub||loading)return false;
            if(trial!=null){
                trial.Tick(dt);return true;
            }
            if(!grounded||raceOn||tracked&&autoRun||InBattle||field.cast.Riding||
                Range(pos,Area.spawn)>6||Abs(pos.y-Area.spawn.y)>.5f)return false;
            int pad=-1;
            for(int i=0;i<4;i++)if(Range(pos,trialPads[i])<.91f){pad=i;break;}
            if(pad<0)return false;
            int n=TrialId(pad);
            var previous=book.trials?.Find(TrialCode[n],false);
            goName=(previous!=null&&previous.clears>0?"重玩 · ":"练习 · ")+TrialName[n];
            atStart=false;nearby=null;
            if(tapUse&&act<0&&linger<=0&&!autoRun){
                Calm();ClearEffects();Guard();ResetGuard();ResetTrail();
                // Park the ordinary route's markers while the practice bridge
                // is open. None of the pickups under the course should beckon.
                for(int i=0;i<field.stars.Count;i++)field.beacon.Shell(i,field.stars[i],false);
                field.beacon.Shell(15,startLine,false);
                trialPorch.SetActive(false);
                try{
                    trial=new Course(this,n,previous);
                    trial.Begin();
                }catch(Exception e){
                    Debug.LogException(e);ReturnHome();Note("练习台未就绪，已回到原门外");
                }
            }
            return true;
        }
        bool TrialRecover(bool manual)
        {
            if(trial==null)return false;
            if(manual){trial.Retry();return true;}
            trial.ReturnDry();return true;
        }
        partial void TrialStrike(int move,float reach,float arc)
        {
            if(trial!=null&&trial.active&&!trial.done)trial.room.Strike(move,reach,arc);
        }

        sealed class Course
        {
            public readonly TideGame g;
            public readonly int route,first,end,layout,entrySeat;
            public readonly GameObject root;
            public readonly int resume;
            readonly float[] health,energy,skill,burst;
            readonly float originalZoom;
            public TrialRoom room;
            public int stage,ticks,kept,errors,paths,assist;
            public int stageTicks;
            int hintUntil;
            public bool RetryHint=>active&&!done&&stageTicks<hintUntil&&room!=null&&room.Ashore;
            int priorKept,priorPaths,priorAssist,priorErrors,completeDelay;
            public bool intact=true;
            bool unsaved,started;
            public bool done,active;
            public string title="",guide="",stats="";
            Vector3 start;
            public Vector3 origin;
            string Summary=> "保全 "+kept+"  纠错 "+errors+"  "+(ticks*Step).ToString("0.0")+" 秒";
            string StageSummary=> "本关保全 "+(kept-priorKept)+"  纠错 "+(errors-priorErrors)+"  "+(stageTicks*Step).ToString("0.0")+" 秒";
            bool Last=>stage==end-1;
            public Course(TideGame owner,int n,TideTrialRecord.Entry prior)
            {
                g=owner;route=n;first=TrialFirst[n];end=TrialFirst[n+1];
                entrySeat=g.book.active;
                layout=(prior?.clears??0)%2;
                resume=Clamp(prior?.checkpoint??0,0,end-first-1);
                health=(float[])g.hp.Clone();energy=(float[])g.power.Clone();
                skill=(float[])g.coolE.Clone();burst=(float[])g.coolQ.Clone();
                originalZoom=g.cameraZoom;
                root=Child("练习 · "+TrialName[route],g.field.root.transform);
            }
            public void Begin()
            {
                // Deploy a sloped bridge only after accepting the physical sign.
                // The fixed side rails keep the player's motor off the old path.
                start=g.Area.spawn+Vector3.forward*3.86f+Up*.055f;
                // The waterfall north of the mill reaches y=16 with pines up
                // to y=23. Only the two long cloud routes pass over that island.
                origin=g.Area.spawn+(route<=1?new Vector3(0,23.8f,34):
                    new Vector3(0,g.Zone==1?13:g.Zone==2?10:6.6f,21));
                var a=g.TrialArt(root,g.trialPaint);
                TrialRoom.Approach(a,start,origin,g.Zone);
                a.Finish();g.goName="";g.FreshParty();
                g.cameraYaw=Abs(g.pos.x)>2.6f?Heading(start-g.pos):0;g.cameraTilt=7;
                g.Announce(TrialName[route]+(layout==1?" · 换向练习":" · 练习"),1.7f);
                Open(first);
            }
            void Open(int number)
            {
                stage=number;priorKept=kept;priorPaths=paths;priorAssist=assist;priorErrors=errors;
                hintUntil=stageTicks=0;active=done=false;
                title=TrialCode[route]+"."+(stage-first+1)+"  "+TrialStage[stage]+(layout==1?" · 换向":"");
                guide=started?"踏入下一处练习场":"往中央桥头走，沿金色栈桥上行";
                if(!started&&resume>0)guide="上桥后左侧可从第 "+(resume+1)+" 关重试";
                stats=TrialPaths[route]+"  ·  "+(stage-first+1)+" / "+(end-first);
                room=new TrialRoom(this);
                g.RecordPractice("open",this);
                g.ClearEffects();g.ResetGuard();g.goName="";g.runFuel=100;
                Physics.SyncTransforms();
            }
            public void Release()
            {
                TrialDrop(root);g.ResetGuard();g.cameraZoom=originalZoom;
                health.CopyTo(g.hp,0);energy.CopyTo(g.power,0);
                skill.CopyTo(g.coolE,0);burst.CopyTo(g.coolQ,0);
                g.book.active=entrySeat;
                if(g.current!=g.book.party[entrySeat])g.Equip(entrySeat,true);
            }
            public void ReturnDry()
            {
                if(!started){
                    g.ResetPlace(g.Area.spawn,0);g.Guard();g.Note("回到桥头，沿中线前进");return;
                }
                Error("回到本段干台，已完成的机关保留");
                room.Dry();g.CancelAction();
                g.ResetPlace(origin+room.dry,0);g.immune=1.2f;g.Guard();
            }
            void Shift(int next)
            {
                room.Retire();
                origin+=Vector3.forward*18;
                Open(next);g.FreshParty();g.Announce(title,1.4f);
            }
            public void Retry()
            {
                if(!started){ReturnDry();return;}
                if(done&&Last){
                    if(unsaved&&!SaveScore())return;
                    // Re-entering another route always requires its own physical sign.
                    g.ReturnHome();return;
                }
                int elapsed=stageTicks,before=priorErrors;
                TrialDrop(room.root);g.Guard();g.FreshParty();g.page=Page.Play;
                if(done){kept=priorKept;paths=priorPaths;assist=priorAssist;}
                intact=false;Open(stage);stageTicks=elapsed;priorErrors=before;
                g.Note("本关已复位，前段成绩保留");
                started=true;g.ResetPlace(origin+Vector3.forward*.4f,0);g.cameraTilt=22;
            }
            public void Error(string why)
            {
                if(errors<int.MaxValue)errors++;
                hintUntil=stageTicks+12*60;
                intact=false;g.Note(why);g.sound.Cue("wind");
            }
            bool SaveScore()
            {
                if(!g.saveAllowed){
                    unsaved=false;g.Note("手记只读，本局可以继续，成绩不保存",4);
                    return true;
                }
                g.Remember();unsaved=!g.Save();
                if(unsaved)g.Note("未写入，请按交互重试保存",4);
                return !unsaved;
            }
            public void Win(int objects,int path=0,bool safe=true,int help=0)
            {
                if(done)return;
                done=true;active=false;kept+=objects;paths|=path;assist|=help;intact&=safe;completeDelay=42;
                g.CancelAction();g.ResetGuard();room.Finish();g.goName="";
                g.RecordPractice("clear",this);
                if(!g.saveAllowed){
                    unsaved=false;
                    title=(Last?TrialName[route]:TrialStage[stage])+" · 练习完成";
                    guide=Last?"手记只读 · 本次成绩不保存":"只读不记分 · 沿桥前往"+TrialStage[stage+1];
                    stats=Last?Summary:StageSummary;
                    g.Note("手记只读，本次不保存成绩和进度",4);
                    g.sound.Cue("victory");return;
                }
                if(g.book.trials==null)g.book.trials=new TideTrialRecord();
                var row=g.book.trials.Find(TrialCode[route],true);
                if(!Last){
                    // Replaying an earlier room must not shorten the next visit.
                    // Completion still retires the checkpoint for this layout.
                    row.checkpoint=Max(row.checkpoint,stage-first+1);
                    // A completed room permanently records its route. The
                    // print, intact bonus and score still require a full clear.
                    row.paths|=path;
                    title=TrialStage[stage]+" · 本关通过";
                    guide="沿亮起的桥前进 · "+TrialStage[stage+1];
                    stats=StageSummary;g.Announce("本关通过  ·  "+(stageTicks*Step).ToString("0.0")+" 秒",2);
                }else{
                    bool firstPrint=row.clears==0;
                    var best=TideTrialRecord.Complete(row,layout,assist,kept,errors,ticks,paths,intact,out bool better);
                    title=TrialName[route]+(firstPrint?" · 收到拓印":" · 练习完成");
                    stats=Summary;
                    guide=(better?"新纪录":"最佳 "+(best.ticks*Step).ToString("0.0")+" 秒")+
                        (row.paths==3?"  双线完成":"  "+TrialPaths[route])+(row.intact?" · 保全":"");
                    if(stage>first)g.Note(StageSummary,3);
                    g.Announce(title,2);
                }
                g.sound.Cue("victory");SaveScore();
            }
            public void Signs()
            {
                if(!started){
                    g.Tag(start+Up*.84f,"练习栈桥",Honey,17,"flag");
                }else if(done&&!Last)g.Tag(origin+new Vector3(0,1.65f,16),TrialStage[stage+1],Honey,17,"flag");
                else if(!done)room.Signs();
            }
            public void Tick(float dt)
            {
                var p=g.pos-origin;g.goName="";
                if(!started){
                    if(g.pos.z<start.z-7||Abs(g.pos.x)>7.1f||g.pos.y<g.Area.spawn.y-.65f){ReturnDry();return;}
                    if(g.pos.z>start.z-.72f&&Abs(g.pos.x)<2&&g.cameraIdle>.45f)
                        g.cameraYaw=LerpAngle(g.cameraYaw,0,Ease(9,dt));
                    if(p.z<-.8f)return;
                    if(!g.grounded||p.y<-.78f){if(p.y<-1.2f)ReturnDry();return;}
                    started=true;g.cameraZoom=Max(7.1f,originalZoom);g.cameraTilt=23;
                }
                if(p.z<-2.15f||p.y<-1.04f||Abs(p.x)>8.14f||p.z>18.05f&&!done){
                    ReturnDry();return;
                }
                if(done){
                    if(!g.saveAllowed)unsaved=false;
                    if(unsaved){
                        g.goName="重试保存";
                        if(g.tapUse)SaveScore();
                        return;
                    }
                    if(Last){
                        if(completeDelay-->0)return;
                        g.goName="练习结束 · 回门外";
                        if(g.tapUse)g.ReturnHome();
                    }else if(p.z>=17.25f&&Abs(p.x)<2.7f&&g.grounded)Shift(stage+1);
                    return;
                }
                if(!active){
                    if(p.z<-.8f)return;
                    active=true;g.Note("走近带环的器具操作，失手可回桥头复位");
                }
                bool atResume=!unsaved&&stage==first&&resume>0&&g.grounded&&
                    Range(p,new Vector3(-2.6f,0,.57f))<1.21f;
                if(atResume&&g.tapUse){
                    TrialDrop(room.root);assist=TideTrialRecord.FromCheckpoint(resume);
                    ticks=kept=errors=paths=0;intact=false;Open(first+resume);
                    g.Note("本次只记续练，单列成绩");
                    return;
                }
                if(ticks<int.MaxValue)ticks++;
                if(stageTicks<int.MaxValue)stageTicks++;
                if(stageTicks%15==1)stats=StageSummary;
                room.Tick(p,dt);
                if(atResume&&!done)g.goName="从第 "+(resume+1)+" 关重试";
            }
        }
    }
}
