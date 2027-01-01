#if UNITY_EDITOR
using System.Collections;
using UnityEngine;
using static UnityEngine.Mathf;
namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        void PracticeShot(string name)
        {
            var old=inspectBatch;inspectBatch=true;delayBanner=delayNote=0;fade=0;
            try{ Picture("yard-"+name,1440,810); }finally{inspectBatch=old;}
        }
        void StandAt(Vector3 dest,float angle)
        {
            ResetPlace(dest,angle);linger=0;TickQA(31);
            Verify(grounded&&!Occupied(pos)&&Abs(dest.y-pos.y)<.46f,"practice footing "+(dest-HomeValley.Offset));
        }
        void WorkPress(TaskPoint p,int ticks=22)
        {
            Verify(WorkshopContact()==p&&goName!="",$"expected {p} got {WorkshopContact()} F={goName} ground={grounded} act={act} shadow={shadow}");
            tapUse=true;TickQA(ticks);
        }
        void ReachWork(Vector3 p)
        {
            Verify(WalkTo(p,false),"yard walk "+(p-HomeValley.Offset));TickQA(19);
            Verify(grounded&&!Occupied(pos),"yard land "+p);
        }
        IEnumerable VerifyWorkshop()
        {
            var saved=book;bool dirty=changed;
            var here=pos;float face=yaw;
            Guard();ResetTrail();ResetWorkshop();Calm();
            book=new TideBook();FreshParty();Equip(0,true);
            try{
                for(int zi=-46;zi>=-60;zi--){
                    string cells="";for(int xi=-18;xi<=20;xi++){
                        var pt=HomeValley.Point(xi,zi);
                        cells+=Occupied(pt)?"#":!Landing(pt,out var safe)?"!":Abs(safe.y-TableCenter.y)>.38f?"~":".";
                    }Debug.Log($"TIDE GRID {zi} {cells}");
                }
                var outside=ValleyCraft.Outer;
                float toward=Heading(-ValleyCraft.Out);
                StandAt(outside,toward);
                Verify(Area.valley.sash&&school!=null&&school.root&&school.echoMaterial&&!UnityEditor.ShaderUtil.ShaderHasError(school.echoMaterial.shader),"red house hinge and shader");
                tapEcho=true;TickQA(1);Verify(shadow==Press.None,"empty echo");
                WorkPress(TaskPoint.Window,5);TickQA(22,Vector2.down);
                Verify(pressing.anchor==Press.None&&trace.anchor==Press.None,"walking cancels hold");
                ReachWork(outside);cameraYaw=toward;TickQA(29);yield return null;PracticeShot("00-shut");
                WorkPress(TaskPoint.Window,35);Verify(trace.anchor==Press.Window&&CanBorrow,"handprint");
                tapEcho=true;TickQA(22);Verify(shadow==Press.Window&&shadeBody&&sashLift>.97f,"physical shadow");
                AskSeat(1);TickQA(24);
                Verify(current==21&&shadow==Press.Window&&trace.actor==22&&GuardReady==false,"actor switch retains original hand");
                cameraYaw=toward+35;TickQA(21);yield return null;PracticeShot("01-window");
                WorkPress(TaskPoint.Window,1);
                Verify(vaulting,"window entry "+notice+" edge="+outside+" dest="+ValleyCraft.Inner);
                float biggest=0,maxHeight=0;int crossed=0;int stepCount=0;
                while(vaulting&&stepCount<100){
                    var last=pos;TickQA(1);biggest=Max(biggest,Vector3.Distance(last,pos));maxHeight=Max(maxHeight,pos.y);
                    if(Abs(Vector3.Dot(pos-ValleyCraft.Sill,ValleyCraft.Out))<.155f){
                        crossed++;Verify(pos.y>ValleyCraft.Sill.y+.122f,"foot clears sill "+pos.y);
                    }
                    if(++stepCount==41){
                        Debug.Log($"TIDE vault hips={vaultBones["Hips"].position-pos} knee={vaultBones["Shin.L"].position-pos} face={vaultBones["Head"].position-pos}");
                        yield return null;PracticeShot("02-vault");
                    }
                    if(stepCount==59){yield return null;PracticeShot("02-reverse");}
                }
                Verify(!vaulting&&grounded&&!Occupied(pos)&&NextTo(pos,ValleyCraft.Inner,.23f)&&(book.practice&1)!=0,"window landed");
                Verify(crossed>2&&biggest<.173f&&maxHeight>ValleyCraft.Sill.y,"sill crossing delta="+biggest);
                TickQA(32);yield return null;PracticeShot("03-room");
                WorkPress(TaskPoint.InsideLatch,96);
                Verify(NextTo(pos,outside,.22f)&&!Occupied(pos),"window return");
                ResetWorkshop();StandAt(ValleyCraft.Porch,toward);
                WorkPress(TaskPoint.BraceRack);Verify(rackBrace,"rack strut");
                StandAt(outside,toward);WorkPress(TaskPoint.Window,32);
                Verify(leverBrace&&!rackBrace&&shadow==Press.None,"no-echo strut");
                WorkPress(TaskPoint.Window,111);
                Verify(NextTo(pos,ValleyCraft.Inner,.3f)&&sillLatched,"fallback entry");
                ResetWorkshop();book.practice&=~1;
                StandAt(ValleyCraft.Porch,toward);WorkPress(TaskPoint.BraceRack);
                StandAt(outside,toward);WorkPress(TaskPoint.Window,32);
                Verify(leverBrace&&!sillLatched&&latchBlend==0&&(book.practice&1)==0,"strut has no catch on the outside");
                // Walk to the door, rather than taking the vault input a second time.
                ReachWork(ValleyCraft.Porch);ReachWork(ValleyCraft.Door);
                ReachWork(ValleyCraft.Threshold);ReachWork(ValleyCraft.Inner);
                Verify(FieldAction()=="扣紧窗销"&&!vaulting,"interior pin approachable with exterior brace");
                WorkPress(TaskPoint.InsideLatch,37);
                Verify(leverBrace&&sillLatched&&latchBlend>.98f&&(book.practice&1)!=0&&!vaulting&&FieldAction()=="翻到窗外","door walk fastens catch");
                cameraYaw=Heading(ValleyCraft.Out);TickQA(38);yield return null;PracticeShot("03-latch");
                WorkPress(TaskPoint.InsideLatch,100);
                Verify(NextTo(pos,outside,.26f),"after pin can vault out");
                StandAt(ValleyCraft.Porch,toward);WorkPress(TaskPoint.BraceRack,35);
                Verify(!leverBrace&&!sillLatched&&!rackBrace&&latchBlend<.02f,"rack clears both states");
                ResetWorkshop();
                StandAt(FootPad,180);WorkPress(TaskPoint.Foot,36);
                Verify(postLift>.9f&&shadow==Press.None,"plate pressing");
                ReachWork(PostSign);Verify(postLift<.1f,"visible fallback");
                WorkPress(TaskPoint.Sign);Verify(!brickRead,"cannot read fallen sign");
                ReachWork(FootPad);Verify(trace.anchor==Press.Brick&&CanBorrow,"original print preserved");
                tapEcho=true;TickQA(14);
                Verify(shadow==Press.Brick,"borrow at original print");
                ReachWork(PostSign);cameraYaw=27;TickQA(26);yield return null;PracticeShot("04-post");
                WorkPress(TaskPoint.Sign);Verify(brickRead&&(book.practice&2)!=0,"plate read");
                WorkPress(TaskPoint.Sign);Verify(!brickRead&&shadow==Press.None,"repeatable plate");
                ReachWork(StoneTray);WorkPress(TaskPoint.Stone);ReachWork(PostSign);
                WorkPress(TaskPoint.Sign);Verify(brickRead&&stoneBrace,"independent wedge");
                ResetWorkshop();StandAt(Brake,180);WorkPress(TaskPoint.Rail);
                WorkPress(TaskPoint.Rail,24);Verify(!RailHeld&&trace.anchor==Press.None,"early bell rejected");
                TickQA(64);Verify(RailAnswer,"second bell after silence");
                WorkPress(TaskPoint.Rail,36);tapEcho=true;TickQA(5);Verify(RailHeld,"brake print held");
                ReachWork(Coupler);WorkPress(TaskPoint.Cart);Verify(railHook,"repair coupling");
                cameraYaw=51;TickQA(36);yield return null;PracticeShot("05-cart");ReachWork(DropArm);TickQA(83);
                WorkPress(TaskPoint.Return);
                Verify(railDone&&(book.practice&8)!=0&&shadow==Press.None,"mail deposited");
                WorkPress(TaskPoint.Return);ReachWork(Brake);WorkPress(TaskPoint.Rail,93);ReachWork(Cotter);
                WorkPress(TaskPoint.Pin);Verify(railWedge&&RailHeld,"mechanical catch");
                ReachWork(Coupler);WorkPress(TaskPoint.Cart);ReachWork(DropArm);TickQA(88);
                WorkPress(TaskPoint.Return);Verify(railDone,"pin fallback");
                ResetWorkshop();StandAt(Drum,-90);
                WorkPress(TaskPoint.Bronze,3);Verify(drill&&WaveLive,"drill start");
                ReachWork(OnBridge(-5.66f));camYaw=cameraYaw=-90;
                yield return null;PracticeShot("06-sweep");
                for(int n=0;n<65&&waveTime<TellDuration-.1f;n++)TickQA(1);
                tapDash=true;TickQA(9,Vector2.down);
                Verify(GuardReady&&!GuardArmed,"sweep leaves guard "+waveTime);
                AskGuard();TickQA(1);Verify(GuardArmed,"armed before second");float beforeHit=hp[22];
                AskSeat(0);TickQA(39);yield return null;PracticeShot("07-guard");TickQA(75);
                Verify(drillGuard&&GuardLock>0&&!GuardArmed&&beforeHit==hp[22]&&Lane(SweepFrom,Vector3.right,SweepReach,SweepWidth,pos),"guard across switch blocks actual follow-up without damage");
                ReachWork(KnotA);WorkPress(TaskPoint.EastKnot);Verify(knots==1,"first knot");
                for(int i=0;i<128&&!webbing;i++){
                    camYaw=cameraYaw=Heading(WebAt-pos);TickQA(1,Vector2.up);
                }
                Verify(webbing&&Range(pos,WebAt)<.73f,"web catches");WorkPress(TaskPoint.Web,46);
                Verify(!webbing&&webWait>0,"tap to exit web");
                ReachWork(KnotB);WorkPress(TaskPoint.WestKnot);
                Verify(knots==3,"both knots");ReachWork(Package);WorkPress(TaskPoint.Parcel);
                Verify((book.practice&15)==15&&!drill&&GuardLock==0,"delivery and clean return");
                StandAt(Drum,-90);WorkPress(TaskPoint.Bronze);
                ReachWork(OnBridge(-3.81f,2.23f));ReachWork(OnBridge(-6.24f,2.14f));WorkPress(TaskPoint.EastKnot);
                ReachWork(OnBridge(-9.84f,2.16f));ReachWork(KnotB);WorkPress(TaskPoint.WestKnot);
                Verify(drillOuter&&!drillGuard&&knots==3,"side bypass without guard");
                ReachWork(Package);WorkPress(TaskPoint.Parcel);Verify(!drill,"side bypass delivery");
                Debug.Log($"TIDE YARD done bits={book.practice} window_steps={stepCount} delta={biggest:F4} crossings={crossed}");
            }finally{
                book=saved;changed=dirty;Calm();ResetTrail();ResetWorkshop();
                FreshParty();Equip(book.active,true);ResetPlace(here,face);Guard();TickQA(25);
            }
        }
        IEnumerable VerifyHearth()
        {
            var saved=book;bool dirty=changed;var here=pos;float face=yaw;
            try{
                book=new TideBook();Calm();ResetTrail();FreshParty();Equip(0,true);Guard();
                StandAt(Area.spawn,Area.yaw);Verify(atTable&&goName.Contains("长桌"),"local meal at camp "+goName);
                yield return null;PracticeShot("08-camp");tapUse=true;TickQA(1);Verify(HearthOpen&&page==Page.Play,"seat without transfer");
                float step=0;
                for(int i=0;i<245&&supper==HearthState.Approach;i++){
                    var origin=pos;TickQA(1);step=Max(step,Range(origin,pos));
                }
                TickQA(58);
                Verify(supper==HearthState.Sitting&&seatBlend>.99f&&step<.052f,$"stool walk {supper} {notice} stride={step}");
                Verify(grounded&&!Occupied(pos)&&atTable,"sitting in place");
                yield return null;PracticeShot("09-table");hp[current]=24;HearthChoice(0);TickQA(61);yield return null;PracticeShot("10-soup");
                TickQA(77);Verify(book.suppers==1&&hp[current]==MaxLife(current),"meal once");
                HearthChoice(1);TickQA(28);Verify(book.hosts!=0,"meal talk");
                for(int i=0;i<Speakers.Length;i++){
                    HearthChoice(2);TickQA(20);Verify(companion==Speakers[i]&&memoryPage==i&&page==Page.Play,"old memory "+i);
                }
                yield return null;PracticeShot("11-memory");HearthChoice(4);TickQA(44);
                Verify(!HearthOpen&&seatBlend==0&&!Occupied(pos)&&page==Page.Play,"meal leave");
                StandAt(Area.spawn,Area.yaw);
                tapUse=true;TickQA(1);
                for(int n=0;n<270&&supper==HearthState.Approach;n++)TickQA(1);
                TickQA(58);
                var originalField=field;
                Dispatch(Key.Hearth,3);
                Verify(page==Page.Journal&&!HearthOpen&&field==originalField&&journalButtons.Count>0,"table opens journal in place");
                int startAction=journalRevision;
                inspectBatch=true;
                try{
                    Picture("journal-01-home",1440,810);
                    Dispatch(Key.Journal,startAction);
                    Verify(book.journalIntro&&book.JournalGoal()=="story-1"&&page==Page.Journal,"first address revealed");
                    Dispatch(Key.Journal,startAction);
                    Verify(page==Page.Journal&&!tracked,"stale click ignored");
                    Dispatch(Key.Journal,journalRevision);
                    Verify(page==Page.Play&&tracked&&field==originalField,"route begins without scene change");
                    ResetTrail();
                    var first=JournalAddress("story-1");
                    StandAt(first.Point,0);
                    Verify(AtOriginal&&closest==first,"first letter within reach");
                    ReadHere();
                    Verify(page==Page.Journal&&field==originalField,"story opens without scene change");
                    Picture("journal-02-first",1440,810);
                    Back();
                    Verify(page==Page.Play&&field==originalField,"leave letter in place");
                }finally{inspectBatch=false;}
                int met=0;
                for(int i=0;i<12;i++){
                    var home=neighbours[i].home;
                    StandAt(home,0);
                    Verify(ClosestFriend()==i,"friend within reach "+i+" found "+ClosestFriend()+" "+goName);
                    if(handPartner==i){tapUse=true;TickQA(2);}else WorkshopChoice(8);
                    Verify((book.hosts&(1<<i))!=0,"talk "+i);met++;
                }
                Debug.Log($"TIDE HEARTH residents={met} memories={Speakers.Length} step={step:F4} visits={book.suppers}");
            }finally{
                CloseMeal();book=saved;changed=dirty;ResetTrail();Guard();Calm();FreshParty();Equip(book.active,true);
                ResetPlace(here,face);TickQA(23);
            }
        }
    }
}
#endif
