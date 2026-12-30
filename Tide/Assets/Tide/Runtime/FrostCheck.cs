#if UNITY_EDITOR
using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        IEnumerator FrostQA()
        {
            Verify(Area.valley&&Frost!=null&&!Inside&&Zone==0&&Checking,"attached lake");
            string label=ExpansionLabel();
            bool shots=Environment.GetEnvironmentVariable("TIDE_MARKET_KEEP")=="1";
            string folder=Path.Combine("MarketProof",label);
            Directory.CreateDirectory(Path.Combine(Proof,folder));
            var marks=new List<string>{"label,startX,startY,startZ,endX,endY,endZ,heading,pitch,distance,boom,reach"};
            var m=Frost;
            var pt=FrostLanding.At;
            int legs=0,photos=0,errors=0,guides=0,actions=0,jumps=0;
            float walked=0;
            Vector3 G(float x,float z)=>FrostLanding.G(x,z);
            Vector3 Old(float x,float z)=>HomeValley.Point(x,z);
            void Log(string name,Vector3 p,float reach=-1)
            {
                marks.Add(FormattableString.Invariant($"{name},{p.x:F4},{p.y:F4},{p.z:F4},{pos.x:F4},{pos.y:F4},{pos.z:F4},{cameraYaw:F2},{cameraTilt:F2},{cameraZoom:F2},{boom:F3},{reach:F3}"));
            }
            void SaveLog()=>File.WriteAllLines(Path.Combine(Proof,folder,"walk.csv"),marks);
            void From(Vector3 p,float face=0)
            {
                Calm();Guard();ResetTrail();ResetPlace(p,face);cameraZoom=5.6f;TickQA(19);
                if(!grounded||Occupied(pos)||Abs(pos.y-p.y)>.254f||Range(pos,p)>.32f){
                    errors++;Debug.Log($"TIDE FROST bad start {p:F3} -> {pos:F3} occupied={Occupied(pos)} ground={grounded} edge={SafeEdge(pos)}");
                }
            }
            void To(Vector3 q)
            {
                var start=pos;
                bool ok=WalkTo(q,false);TickQA(15);
                ok=ok&&grounded&&Abs(pos.y-q.y)<.303f&&Range(pos,q)<.57f&&!Occupied(pos);
                legs++;walked+=(pos-start).magnitude;Log("walk"+legs,start,Range(pos,q));
                if(!ok){
                    Debug.Log($"TIDE FROST bad walk {legs} {start:F2}->{q:F2} at {pos:F2} occupied={Occupied(pos)} ground={grounded}");
                    errors++;From(q);
                }
            }
            void Pic(string id,float yaw,float pitch=13,float dist=4.71f,bool hud=false,int wait=47)
            {
                cameraYaw=yaw;cameraTilt=pitch;cameraZoom=dist;TickQA(wait);
                if(!grounded||Occupied(pos)||boom<.51f){Debug.Log($"TIDE FROST bad camera {id}={boom:F3}");errors++;}
                if(shots){
                    var banner=delayBanner;var f=fade;delayBanner=fade=0;inspectBatch=hud;
                    try{Picture(Path.Combine(folder,id),1600,900);}
                    finally{inspectBatch=false;delayBanner=banner;fade=f;}
                }
                Debug.Log($"TIDE FROST photo {id} from={cam.transform.position:F3} foot={pos:F3} boom={boom:F2} hint={goName}");
                photos++;Log(id,cam.transform.position);
            }
            void Press(int id)
            {
                if(FrostStop()!=id||goName!=FrostVerb()){
                    Debug.Log($"TIDE FROST bad action {id} at {pos:F2}, expected={FrostVerb()} got={goName} stop={FrostStop()}");
                    errors++;return;
                }
                int stars=book.Total,met=book.met.Count,vistas=book.vistas.Count;
                Dispatch(Key.Use,0);TickQA(1);
                Verify(!loading&&!Inside&&page==Page.Play&&!west,"frost kept in game "+id);
                Verify(book.Total==stars&&book.met.Count==met&&book.vistas.Count==vistas,"frost writes old game "+id);
                actions++;
            }
            bool Guide(int id,bool capture=false)
            {
                Dispatch(Key.Map,0);
                int i=pins.FindIndex(e=>e.id==id);
                Verify(i>=0,"frost pin "+id);
                if(id>=34601&&id<34700)Verify(mapEntries[i].region==FrostLanding.Place,"frost region "+id);
                if(capture&&shots){
                    inspectBatch=true;field.chart.Zoom(9.8f,G(-2,546));Picture(Path.Combine(folder,"map"),1920,1080);inspectBatch=false;
                }
                var record=pins[i];var start=pos;
                Dispatch(Key.Track,i);Verify(page==Page.Play&&tracked&&mark==record.pos,"frost mark "+id);
                Dispatch(Key.GuideRun,0);int n=0;bool crossed=false;
                while(autoRun&&tracked&&!loading&&n<30870){
                    TickQA(3,default,false);n+=3;
                    if((pos-FrostLanding.Landing).sqrMagnitude<2.05f*2.05f)crossed=true;
                }
                if(capture||guides==13)Verify(crossed,"east ramp direct "+guides);
                TickQA(20);
                bool hit=id>=34601&&id<34700?FrostStop()==id-34601&&goName==FrostVerb():true;
                bool ok=(!capture||n<2140)&&!loading&&grounded&&!autoRun&&!tracked&&!Occupied(pos)&&!Inside&&
                    Abs(pos.y-record.pos.y)<.83f&&Range(pos,record.pos)<2.2f&&page==Page.Play&&hit;
                var intended=guideIndex<guideLine.Count?guideLine[guideIndex]:mark;
                Debug.Log($"TIDE FROST guide {guides} id={id} ok={ok} from={start:F2} to={record.pos:F2} end={pos:F2} target={intended:F2} steps={n} route={guideIndex}/{guideLine.Count} valid={guideValid} hint={goName} note={notice}");
                Log("guide-"+guides+"-"+id,start,Range(pos,record.pos));guides++;
                if(!ok){errors++;ResetTrail();}
                return ok;
            }
            void Jump(string name,Vector3 p,float face,int hold)
            {
                From(p,face);int trapped=0;
                float low=pos.y;
                for(int i=0;i<145;i++){
                    if(i==0||i==16||i==33)Dispatch(Key.Jump,0);
                    camYaw=cameraYaw=face;TickQA(1,i<hold?Vector2.up:Vector2.zero);
                    if(Occupied(pos))trapped++;
                    low=Min(low,pos.y);
                }
                bool ok=grounded&&trapped==0&&Abs(p.y-pos.y)<1.03f&&Range(p,pos)<12&&low>p.y-1.43f;
                Debug.Log($"TIDE FROST leap {name} ok={ok} trapped={trapped} low={low:F3} end={pos:F3}");jumps++;
                if(!ok)errors++;
                Log(name,p,trapped);
            }
            Calm();Guard();FreshParty();
            From(Old(.4f,466.5f));
            Pic("01-shore",0,10,5.73f);
            To(FrostLanding.South);To(FrostLanding.Ramp(.4f,483,19.975f));To(G(.4f,498));Pic("02-crest",0,8,6.25f,true);
            To(G(.4f,519));Pic("03-approach",345,12,6.24f);To(G(.4f,540));Pic("04-table",0,7);
            To(G(0,549));To(pt[3]);Pic("05-seat",267,10,3.65f);Press(3);Pic("06-meal",246,21,3.35f,true,17);
            To(G(0,549));To(G(0,558.5f));Pic("07-cross",268,10);
            To(G(-9.25f,558.5f));Pic("08-art",340,10);
            To(pt[8]);Pic("09-cot",15,-7,3.02f);Press(8);Pic("09-turn",5,-12,2.01f,true,17);
            To(G(-13,567.3f));To(G(-16.55f,567.3f));To(pt[5]);
            Pic("10-canvas",0,2,2.76f);Press(5);TickQA(35);Press(5);TickQA(35);Press(5);Pic("11-star",345,0,2.57f,true);
            To(G(-16.75f,558.5f));SaveLog();yield return null;
            To(G(-32,558.5f));Pic("12-rock",0,7,5.48f);
            To(G(-32,565.1f));Pic("13-kiln",270,16,2.77f);
            To(G(-32,569));Pic("14-portico",0,7,3.31f);
            To(G(-32,573.45f));To(pt[6]);Pic("15-lights",316,0,3.61f);Press(6);
            To(G(-32,573.45f));To(G(-32,540));Pic("16-station",174,7);
            To(G(-47,540));Pic("17-inn",0,6);To(G(-47,550.35f));To(pt[7]);
            Press(7);Pic("18-water",355,15,2.73f,true,22);To(G(-47,549.1f));Pic("19-seating",222,14,2.51f);
            // Follow the open side of the tea island through the wood screen.
            To(G(-45.2f,549.1f));To(G(-45.2f,551.62f));Pic("38-screen",39,8,2.62f);
            To(G(-44.42f,552.58f));Pic("39-bed",38,11,2.15f);
            To(G(-44.42f,553.79f));Pic("40-linen",80,14,2.16f);
            To(G(-45.2f,551.62f));To(G(-45.2f,549.1f));To(G(-46.71f,546.15f));
            Pic("41-lounge",287,8,3.46f);To(G(-48.11f,545.41f));Pic("42-cushion",290,9,2.68f);
            To(G(-49.99f,545.46f));Pic("43-lamp",324,13,2.80f);
            To(G(-48.11f,545.41f));To(G(-47,546.15f));
            To(G(-47,540));To(G(-41,540));Pic("20-door",180,4,3.43f);
            To(G(-41,534.4f));Pic("21-carriage",90,9,2.71f);To(pt[1]);Pic("22-bench",203,3,2.34f);Press(1);
            To(G(-29,534.4f));To(G(-29,540));Pic("23-lanterns",66,9,5.7f);SaveLog();yield return null;
            To(G(-21,540));To(pt[2]);Pic("24-fir",0,-16,6.25f);Press(2);Pic("25-on",13,-16,6.25f,true);
            To(G(-21,540));Pic("25-lake",351,-20,5.59f);To(G(-13.86f,540));Pic("26-engine",217,0,6.25f);
            To(pt[0]);Press(0);Pic("27-steam",142,-24,6.25f,true,50);Pic("27-smoke",151,-17,4.82f,false,22);To(G(-13.86f,540));
            To(G(18,540));Pic("28-glass",0,8,6.25f);To(G(18,550.4f));Pic("29-atlas",38,9,2.61f);
            To(pt[4]);Pic("30-globe",306,-2,3.66f);Press(4);TickQA(20);Press(4);
            Verify(m.phase==1&&m.streak==0,"miss restart");
            for(int j=0;j<3;j++){
                for(int n=0;n<183&&!m.Aligned;n++)TickQA(1);
                Verify(m.Aligned&&m.streak==j,"dial open "+j);
                if(j==1)Pic("31-catch",306,-3,3.62f,true,4);
                Press(4);
            }
            Verify(m.repeat&&!m.FieldOn&&m.pressed==511&&m.Signal==2,"all mechanisms pressed "+m.pressed);
            Pic("32-aligned",305,-2,3.75f,true);
            To(G(18,550.4f));To(G(18,540));To(G(37.5f,540));Pic("33-pier",350,4,5.9f);
            To(G(37.5f,558.5f));To(G(FrostLanding.EastX,558.5f));Pic("34-far",200,7);
            To(FrostLanding.Landing);To(Old(FrostLanding.EastX,538));
            SaveLog();yield return null;
            Jump("west",G(-32,552),90,30);Jump("front",G(-.6f,520),90,37);
            Jump("behind",G(30,540),180,36);Jump("passage",G(-9.1f,550),270,25);Jump("inside",pt[4],270,23);
            foreach(var leg in new[]{FrostLanding.Front,FrostLanding.Back}){
                var qaRoad=new TideNavigation(null,false,true);
                for(int j=1;j<leg.Length;j++){
                    var steps=new List<Vector3>();
                    bool possible=qaRoad.Plan(leg[j-1],leg[j],steps);
                    if(!possible){errors++;Debug.Log($"TIDE FROST seam {leg[j-1]:F2} to={leg[j]:F2} blocked");}
                }
            }
            From(Old(69.75f,535.25f));Guide(34605,true);SaveLog();yield return null;
            foreach(int i in new[]{0,1,2,3,4,5,8,6,7,0}){
                if(!Guide(34601+i))From(pt[i]);
            }
            SaveLog();yield return null;
            From(Old(50,470));Guide(34604);
            From(Old(-59,469));Guide(34601);
            From(pt[0]);Guide(34201);
            From(pt[8]);Guide(10000);
            SaveLog();yield return null;
            // Original stations 40 and 41 straddle the new approach.
            From(Old(-115.397f,467.2671f));Guide(10042);Guide(10041);
            SaveLog();yield return null;
            Verify(errors==0,"frost faults "+errors);
            Debug.Log($"TIDE FROST complete legs={legs} metres={walked:F2} actions={actions} cameras={photos} guides={guides} jumps={jumps} issues={errors}");
        }
    }
}
#endif
