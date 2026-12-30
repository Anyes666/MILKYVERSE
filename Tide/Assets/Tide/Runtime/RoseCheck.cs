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
        IEnumerator RoseQA()
        {
            Calm();Guard();FreshParty();ResetTrail();NearGate(1);
            while(loading)yield return null;
            TickQA(39);yield return null;
            Verify(Rose!=null&&Inside&&Zone==2&&Checking,"attached south lane");
            var before=book.safeSpot;
            string label=ExpansionLabel();
            bool shots=Environment.GetEnvironmentVariable("TIDE_MARKET_KEEP")=="1";
            string folder=Path.Combine("MarketProof",label);
            Directory.CreateDirectory(Path.Combine(Proof,folder));
            var marks=new List<string>{"label,startX,startY,startZ,endX,endY,endZ,heading,pitch,distance,boom,reach"};
            var m=Rose;
            var pt=RoseDistrict.At;
            int legs=0,photos=0,errors=0,guides=0,actions=0,jumps=0;
            float walked=0;
            Vector3 G(float x,float z)=>RoseDistrict.G(x,z);
            void Log(string name,Vector3 p,float reach=-1)
            {
                marks.Add(FormattableString.Invariant($"{name},{p.x:F4},{p.y:F4},{p.z:F4},{pos.x:F4},{pos.y:F4},{pos.z:F4},{cameraYaw:F2},{cameraTilt:F2},{cameraZoom:F2},{boom:F3},{reach:F3}"));
            }
            void SaveLog()=>File.WriteAllLines(Path.Combine(Proof,folder,"walk.csv"),marks);
            void From(Vector3 p,float face=0)
            {
                Calm();Guard();ResetTrail();ResetPlace(p,face);cameraZoom=5.6f;TickQA(19);
                if(!grounded||Occupied(pos)||Abs(pos.y-p.y)>.254f||Range(pos,p)>.32f){
                    errors++;Debug.Log($"TIDE ROSE bad start {p:F3} -> {pos:F3} occupied={Occupied(pos)} ground={grounded} edge={SafeEdge(pos)}");
                }
            }
            void To(Vector3 q)
            {
                var start=pos;
                bool ok=WalkTo(q,false);TickQA(15);
                ok=ok&&grounded&&Abs(pos.y-q.y)<.303f&&Range(pos,q)<.57f&&!Occupied(pos);
                legs++;walked+=(pos-start).magnitude;Log("walk"+legs,start,Range(pos,q));
                if(!ok){
                    Debug.Log($"TIDE ROSE bad walk {legs} {start:F2}->{q:F2} at {pos:F2} occupied={Occupied(pos)} ground={grounded}");
                    errors++;From(q);
                }
            }
            void Pic(string id,float yaw,float pitch=13,float dist=4.71f,bool hud=false,int wait=47)
            {
                cameraYaw=yaw;cameraTilt=pitch;cameraZoom=dist;TickQA(wait);
                if(!grounded||Occupied(pos)||boom<.51f){Debug.Log($"TIDE ROSE bad camera {id}={boom:F3}");errors++;}
                if(shots){
                    var banner=delayBanner;var f=fade;delayBanner=fade=0;inspectBatch=hud;
                    try{Picture(Path.Combine(folder,id),1600,900);}
                    finally{inspectBatch=false;delayBanner=banner;fade=f;}
                }
                Debug.Log($"TIDE ROSE photo {id} from={cam.transform.position:F3} foot={pos:F3} boom={boom:F2} hint={goName}");
                photos++;Log(id,cam.transform.position);
            }
            void Press(int id)
            {
                if(RoseStop()!=id||goName!=RoseVerb()){
                    Debug.Log($"TIDE ROSE bad action {id} at {pos:F2}, expected={RoseVerb()} got={goName} stop={RoseStop()}");
                    errors++;return;
                }
                int stars=book.Total,met=book.met.Count,vistas=book.vistas.Count;
                Dispatch(Key.Use,0);TickQA(3);
                Verify(!loading&&Inside&&page==Page.Play,"rose kept in game "+id);
                Verify(book.Total==stars&&book.met.Count==met&&book.vistas.Count==vistas,"rose writes old game "+id);
                actions++;
            }
            bool Guide(int id,bool capture=false)
            {
                Dispatch(Key.Map,0);
                int i=pins.FindIndex(e=>e.id==id);
                Verify(i>=0,"rose pin "+id);
                if(id>=34501&&id<34600)Verify(mapEntries[i].region==RoseDistrict.Title,"rose region "+id);
                if(capture&&shots){
                    inspectBatch=true;field.chart.Zoom(5.1f,G(6,-53));Picture(Path.Combine(folder,"map"),1920,1080);inspectBatch=false;
                }
                var record=pins[i];var start=pos;
                Dispatch(Key.Track,i);Verify(page==Page.Play&&tracked&&mark==record.pos,"rose mark "+id);
                Dispatch(Key.GuideRun,0);int n=0;
                while(autoRun&&tracked&&!loading&&n<30870){
                    TickQA(3,default,false);n+=3;
                }
                
                TickQA(20);
                bool hit=id>=34501&&id<34600?RoseStop()==id-34501&&goName==RoseVerb():true;
                bool ok=!loading&&grounded&&!autoRun&&!tracked&&!Occupied(pos)&&Inside&&
                    Abs(pos.y-record.pos.y)<.83f&&Range(pos,record.pos)<2.2f&&page==Page.Play&&hit;
                var intended=guideIndex<guideLine.Count?guideLine[guideIndex]:mark;
                Debug.Log($"TIDE ROSE guide {guides} id={id} ok={ok} from={start:F2} to={record.pos:F2} end={pos:F2} target={intended:F2} steps={n} route={guideIndex}/{guideLine.Count} valid={guideValid} hint={goName} note={notice}");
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
                Debug.Log($"TIDE ROSE leap {name} ok={ok} trapped={trapped} low={low:F3} end={pos:F3}");jumps++;
                if(!ok)errors++;
                Log(name,p,trapped);
            }
            void AssertStep(bool good,string what){
                if(!good){errors++;Debug.Log("TIDE ROSE bad step "+what+" at "+pos.ToString("F2"));}
            }
            var bench=Area.root.GetComponentsInChildren<MeshFilter>(true);
            long faces=0;foreach(var filter in bench)if(filter.sharedMesh&&filter.name.StartsWith("Tide "))
                faces+=filter.sharedMesh.GetIndexCount(0)/3;
            Debug.Log("TIDE ROSE total="+faces+" filters="+bench.Length);
            To(G(-15,0));To(G(-15,-16.25f));Pic("01-entry",180,5);
            To(G(-15,-25.7f));Pic("02-stack",180,-9,2.14f);
            To(G(-15,-31.65f));Pic("03-vault",178,-8,1.98f);
            To(G(-15,-37.87f));To(pt[0]);Press(0);Pic("04-cage",255,2,2.31f,true);
            To(G(-15,-37.87f));To(G(-15,-48.55f));Pic("05-lane",180,6,5.11f);SaveLog();yield return null;
            To(G(-15,-55.95f));Pic("06-yellow",189,-4,2.64f);To(pt[6]);Press(6);Pic("07-sconce",95,0,2.76f);
            To(G(-15,-55.95f));To(G(-15,-63.51f));To(G(-11.3f,-63.53f));Pic("08-yard",137,-4,3.09f);
            To(G(-8.05f,-63.47f));Pic("09-stair",184,-6,1.91f);To(pt[7]);Press(7);
            Pic("10-lantern",103,-4,2.1f,true);Pic("11-high",349,12,1.65f);
            To(G(-8.05f,-63.47f));To(G(-11.3f,-63.47f));To(G(-12.56f,-63.47f));To(G(-12.56f,-68.64f));
            To(G(-10.65f,-70.5f));To(G(-10.57f,-71.83f)+Up*.08f);Pic("12-nook",176,2,2.43f);
            To(G(-10.65f,-70.5f));To(G(-10.62f,-69.25f));To(G(-15,-69.25f));To(G(-15,-80.64f));Pic("13-tower",343,-14);
            To(G(4,-80.64f));Pic("14-bower",0,3,4.29f);To(G(4,-68.08f));Pic("15-wisteria",1,-10,2.25f);
            To(pt[8]);Press(8);Pic("16-bell",91,4,2.83f,true,25);To(G(4,-65.5f));To(G(4,-60.79f));
            Pic("17-arbor",4,-12,2.34f);To(G(4,-53.82f));Pic("18-dome",7,-25,5.65f);SaveLog();yield return null;
            To(G(4,-48.55f));To(G(4,-40.2f));Pic("19-salon",50,1,2.5f);
            To(pt[1]);Press(1);Pic("20-page",254,12,3.77f,true,30);Pic("21-point",281,-8,2.73f);
            To(G(4,-40.2f));To(pt[2]);Press(2);Pic("22-blue",70,8,2.54f);
            To(G(4,-40.2f));To(G(4,-32.6f));To(pt[3]);Press(3);Pic("23-herbs",73,6,2.33f);
            To(G(4,-32.6f));To(G(4,-25.87f));Pic("24-garden",87,7,4.29f);To(G(14.64f,-25.87f));
            To(G(14.04f,-42.97f));To(G(16.71f,-48.55f));Pic("25-bakery",39,1,4.6f);
            To(G(25,-48.55f));To(G(25,-38.13f));Pic("26-juice",355,-3,2.47f);To(pt[4]);
            Press(4);Pic("27-glass",349,11,2.8f,true,25);Press(4);TickQA(27);Press(4);
            To(G(25,-35.96f));To(pt[5]);Press(5);Pic("28-lamps",133,8,1.92f);To(G(25,-35.96f));To(G(25,-48.55f));
            To(G(26,-50.84f));Pic("29-canal",180,3,2.63f);To(G(17.29f,-50.84f));To(pt[9]);Pic("30-ferry",142,15,3.23f);
            Press(9);AssertStep(m.Running,"released");Pic("31-cast",126,11,3.6f,true,20);SaveLog();yield return null;
            To(G(16.68f,-59.93f));Pic("32-ink",138,4,3.73f,false,14);
            To(G(14.12f,-62.36f));To(G(14.12f,-67.5f));To(pt[10]);Pic("33-bridge",352,13,3.17f,true,18);
            Debug.Log($"TIDE ROSE arrive left={m.Until:F3}");
            AssertStep(m.Running,"race in time");
            for(int n=0;n<682&&m.Running&&!m.InReach;n++)TickQA(1);
            AssertStep(m.InReach,"cue");Pic("34-gold",338,16,4.81f,true,10);Press(10);
            AssertStep(m.Lit&&m.Voyages==1,"caught");Pic("35-signal",13,8,3.76f,true,34);
            AssertStep(m.Flags==2047,"all actions "+m.Flags);TickQA(401);Press(10);TickQA(25);Press(10);AssertStep(!m.Lit&&m.Running,"too early");TickQA(893);
            AssertStep(!m.Lit&&!m.Running&&m.Waiting&&m.Voyages==2,"missed");Press(10);
            AssertStep(m.Running&&m.Voyages==3,"restart");
            To(RoseDistrict.Crown(10.67f));Pic("36-embankment",277,6,3.11f);
            To(G(37.48f,-67.5f));To(G(37.48f,-70.43f));To(G(33.68f,-72.7f));To(G(33.65f,-80.3f));Pic("37-back",337,2,3.41f);To(G(26,-80.27f));
            Pic("38-span",0,-1,2.54f);To(G(14,-80.27f));To(G(-25,-80.27f));To(G(-25,-50.77f));
            To(G(-15,-48.56f));To(G(-15,-26.46f));To(G(-15,-5));To(Area.spawn);SaveLog();yield return null;
            Jump("towpath",G(19,-62.1f),90,32);
            Jump("bridge",pt[10],0,34);Jump("flower",G(4,-72.69f),90,25);
            Jump("south",G(-8.7f,-81.91f),180,34);
            Jump("inside",pt[1],267,25);Jump("behind",G(25.41f,-25.64f),0,33);
            From(Area.spawn);Guide(34501,true);
            foreach(int i in new[]{6,7,8,1,2,3,4,5,9,10,8,2,7,4,1,0}){
                if(!Guide(34501+i))From(pt[i]);
            }
            SaveLog();yield return null;
            From(pt[9]);Press(9);Verify(m.Running,"start before exit");
            Dispatch(Key.Exit,0);TickQA(9);CheckHome(1);
            Verify(!Inside&&page==Page.Play&&SafeEdge(pos)&&book.inValley&&Range(pos,before)<1.1f,"from water to gate");
            NearGate(1);while(loading)yield return null;
            TickQA(26);Verify(Rose!=null&&!Rose.Running&&Rose.Flags==0&&Rose.Voyages==0,"no silent replay");
            From(pt[7]);Press(7);Dispatch(Key.Exit,0);TickQA(7);CheckHome(1);
            Debug.Log($"TIDE ROSE complete legs={legs} metres={walked:F2} actions={actions} cameras={photos} guides={guides} jumps={jumps} issues={errors} exits=2");
            Verify(errors==0,"rose crosses "+errors);
        }
    }
}
#endif
