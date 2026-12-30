#if UNITY_EDITOR
using System;
using System.IO;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;
namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        IEnumerator CloudQA()
        {
            string label=ExpansionLabel();
            bool shots=Environment.GetEnvironmentVariable("TIDE_MARKET_KEEP")=="1";
            string folder=Path.Combine("MarketProof",label);
            Directory.CreateDirectory(Path.Combine(Proof,folder));
            var log=new List<string>{"test,fromX,fromY,fromZ,toX,toY,toZ,camYaw,camPitch,zoom,boom,delta"};
            float metres=0;int legs=0,pictures=0,issues=0,marks=0;
            Vector3 P(float x,float y,float z)=>new Vector3(x,y,z);
            void Record(string name,Vector3 from,float gap=0)
            {
                log.Add(FormattableString.Invariant($"{name},{from.x:F4},{from.y:F4},{from.z:F4},{pos.x:F4},{pos.y:F4},{pos.z:F4},{camYaw:F3},{camPitch:F3},{cameraZoom:F3},{boom:F3},{gap:F4}"));
            }
            void SaveLog()=>File.WriteAllLines(Path.Combine(Proof,folder,"walk.csv"),log);
            void From(Vector3 p,float heading)
            {
                Calm();Guard();ResetTrail();ResetPlace(p,heading);TickQA(16);
                Verify(grounded&&!Occupied(pos)&&Abs(pos.y-p.y)<.13f,"cloud start "+p);
            }
            void To(Vector3 q,string name="walk")
            {
                var p=pos;
                bool reached=WalkTo(q,false);TickQA(14);
                Verify(reached&&grounded&&!Occupied(pos)&&Range(pos,q)<.55f&&Abs(q.y-pos.y)<.32f,"cloud "+name+" "+p.ToString("F2")+"->"+q.ToString("F2"));
                Record(name,p,Range(pos,q));legs++;metres+=(p-pos).magnitude;
            }
            void Snap(string name,float heading,float pitch=12,float distance=6.25f,bool hud=false)
            {
                cameraZoom=distance;cameraYaw=heading;cameraTilt=pitch;TickQA(52);
                Verify(boom>.51f&&grounded&&!Occupied(pos),"sky camera "+name+" d="+boom);
                if(shots){
                    inspectBatch=hud;var f=fade;var b=delayBanner;fade=delayBanner=0;
                    try{Picture(Path.Combine(folder,name),1600,900);}
                    finally{inspectBatch=false;delayBanner=b;fade=f;}
                }
                Record(name,cam.transform.position);pictures++;
                Debug.Log($"TIDE CLOUD {name} from={cam.transform.position:F3} foot={pos:F3} boom={boom:F2} caption={goName}");
            }
            void Use(int i)
            {
                Verify(CloudStop()==i&&goName==CloudVerb(),"sky F target "+i+" at="+pos+" actual="+goName+" exp="+CloudVerb());
                int original=book.Total,shells=book.shells[Zone],album=book.vistas.Count,people=book.met.Count;
                Dispatch(Key.Use,0);TickQA(1);
                Verify(book.Total==original&&book.shells[Zone]==shells&&book.vistas.Count==album&&book.met.Count==people,"cloud use changed book "+i);
                Verify(page==Page.Play&&!loading&&Inside,"sky stay "+i);
            }
            void Guide(int i,bool capture=false)
            {
                var dest=i==4?KeelGauge.At:WindPress.Spots[i];var p=pos;
                Dispatch(Key.Map,0);
                int index=pins.FindIndex(t=>t.id==34401+i);
                Verify(index>=0&&pins[index].pos==dest&&mapEntries[index].region==Region[Zone],"cloud index "+i);
                if(capture&&shots){
                    inspectBatch=true;field.chart.Zoom(2.45f,dest);Picture(Path.Combine(folder,"map-"+i),1920,1080);inspectBatch=false;
                }
                Dispatch(Key.Track,index);
                Verify(tracked&&mark==dest,"cloud mark "+i);
                Dispatch(Key.GuideRun,0);
                int steps=0;
                while(autoRun&&tracked&&!loading&&steps<6400){TickQA(3,default,false);steps+=3;}
                TickQA(18);
                bool ok=grounded&&!Occupied(pos)&&!loading&&page==Page.Play&&CloudStop()==i&&
                    goName==CloudVerb()&&Range(pos,dest)<1.04f&&!tracked;
                Debug.Log($"TIDE CLOUD guide {marks} from={p:F2} i={i} ok={ok} at={pos:F3} steps={steps} hint={goName} route={guideIndex}/{guideLine.Count} valid={guideValid} note={notice}");
                Record($"guide{marks}-{i}",p,Range(pos,dest));marks++;
                if(!ok)issues++;
            }
            void Leap(string name,Vector3 p,float dir,int release,bool sail=true)
            {
                From(p,dir);
                int contacts=0;
                Dispatch(Key.Jump,0);
                for(int j=0;j<144;j++){
                    if(sail&&(j==11||j==33))Dispatch(Key.Jump,0);
                    camYaw=cameraYaw=dir;
                    TickQA(1,j<release?Vector2.up:Vector2.zero);
                    if(Occupied(pos))contacts++;
                }
                bool ok=grounded&&contacts==0&&Abs(pos.y-p.y)<1.28f&&Range(pos,p)<9.2f;
                Debug.Log($"TIDE CLOUD leap {name} ok={ok} inside={contacts} at={pos:F2}");
                Record(name,p,contacts);if(!ok)issues++;
            }
            Calm();Guard();FreshParty();ResetTrail();NearGate(0);
            while(loading)yield return null;
            TickQA(38);yield return null;
            Verify(Zone==1&&Area.press!=null&&OnWorkshopTour,"paper transfer");
            var c=Area.press;
            var v=WindPress.Spots;var w=WindPress.Walk;
            Guide(0,true);Guide(3);Guide(1);Guide(2);Guide(0);SaveLog();yield return null;
            int coins=book.Total,vistas=book.vistas.Count,met=book.met.Count;
            // The legacy trail has an automatic shell at the arch (bit 3).
            // Check that exact pickup before requiring all new actions and the return
            // to the same arch to preserve the complete count.
            int beforeBits=book.shells[Zone];
            Verify((field.stars[3]-w[0]).sqrMagnitude<.06f,"legacy shell anchor moved");
            From(w[0],0);
            int expectedBits=beforeBits|(1<<3);
            int expectedTotal=coins+TideBook.Bits(expectedBits)-TideBook.Bits(beforeBits);
            Verify(book.shells[Zone]==expectedBits&&book.Total==expectedTotal&&book.vistas.Count==vistas&&book.met.Count==met,"legacy arch pickup");
            Debug.Log($"TIDE CLOUD arch before={beforeBits} after={book.shells[Zone]} total={book.Total}");
            coins=expectedTotal;
            Snap("01-anchor",32,11,4.48f);
            To(w[1]);To(w[2]);Snap("02-path",5,8,4.7f);Snap("24-bend",291,3,4.9f);To(w[3]);
            To(v[0]);Snap("03-gauge",92,8,2.7f);
            Use(0);TickQA(21);Verify(c.driving&&!c.InBand,"premature");Use(0);Verify(!c.primed&&!c.driving,"too early");
            TickQA(21);Use(0);TickQA(17);Snap("04-green",88,7,2.65f,true);
            Verify(c.driving&&c.InBand,"press green region");Use(0);Verify(c.primed&&!c.driving,"catch");
            TickQA(25);To(P(-13.5f,WindPress.Neck,77.05f));Snap("05-aisle",0,6,3.6f);
            To(w[4]);Snap("06-platform",358,12,4.93f);To(w[5]);
            To(v[1]);Snap("07-bower",271,-4,4.81f);
            Use(1);Snap("08-stars",270,-11,2.8f,true);Verify(c.stars,"pendant activation");
            Use(1);TickQA(19);Verify(!c.stars,"stow");Use(1);TickQA(25);
            To(w[5]);To(v[2]);Snap("09-relief",90,21,3.7f);
            for(int i=1;i<=4;i++){
                Use(2);TickQA(47);Snap("10-terrain-"+i,92,25,2.66f,i==3);
                Verify(c.face==i%4,"turn miniature");
            }
            To(w[5]);To(w[6]);To(v[3]);Snap("11-bridge",112,5,3.12f);
            Use(3);TickQA(86);Snap("12-pagoda",112,-14,2.68f);
            Snap("25-blossom",94,-5,3.49f);Snap("26-tower",128,-8,3.76f);
            Snap("27-courtyard",139,5,3.71f);
            To(w[6]);To(w[5]);To(w[4]);Snap("13-back",181,8,4.24f);
            To(P(-13.5f,WindPress.Neck,77.05f));To(v[0]);Use(0);TickQA(138);
            Verify(c.driving&&!c.InBand&&c.Crossed,"late stop");
            Use(0);TickQA(20);Verify(!c.primed&&!c.driving,"late release");Use(0);TickQA(183);
            Verify(!c.driving&&!c.primed,"pressure cut");
            To(P(-13.5f,WindPress.Neck,77.05f));To(w[3]);To(w[2]);To(w[1]);To(w[0]);
            Verify(book.shells[Zone]==expectedBits&&book.Total==coins&&book.vistas.Count==vistas&&book.met.Count==met,$"paper unchanged from={coins}/{vistas}/{met} actual={book.Total}/{book.vistas.Count}/{book.met.Count} bits={book.shells[Zone]}");
            SaveLog();yield return null;
            Leap("balcony",w[6],0,46);
            Leap("cover",v[1],270,25,false);
            Leap("lake",v[2],90,43);
            Leap("needle",v[0],90,22,false);
            From(P(-27,6,39),0);Guide(1);Guide(3);SaveLog();yield return null;
            From(P(14,13,68),270);Guide(3);Guide(2);Guide(1);Guide(0);
            int faults=routeFaults;
            From(Area.spawn,0);Routes();yield return null;UseEverySite();yield return null;VerifyRooms();yield return null;
            Verify(faults==routeFaults,"paper original "+(routeFaults-faults));
            From(v[1],270);Use(1);TickQA(12);Dispatch(Key.Exit,0);TickQA(6);CheckHome(0);
            NearGate(0);while(loading)yield return null;
            TickQA(26);
            Verify(Area.press!=null&&!Area.press.stars&&!Area.press.primed&&Area.press.face==0&&!Area.press.Active,"clear islands");
            From(v[0],90);Use(0);TickQA(8);Verify(Area.press.driving,"running press");
            Dispatch(Key.Exit,0);TickQA(6);CheckHome(0);
            SaveLog();yield return null;

            NearGate(2);while(loading)yield return null;
            TickQA(32);
            Verify(Zone==3&&Area.keel!=null&&OnWorkshopTour,"sea transfer");
            var k=Area.keel;var path=KeelGauge.Walk;
            Guide(4,true);SaveLog();yield return null;
            From(path[0],90);Snap("14-pier",90,9,4.54f);
            To(path[1]);Snap("15-entry",77,6,3.61f);To(path[2]);Snap("16-copper",14,5,3.1f);
            To(P(40.26f,2.379f,29.02f));Snap("17-tools",351,-2,2.82f);
            To(P(40.26f,2.379f,32.85f));To(path[3]);Snap("18-wheel",350,5,2.87f);
            Use(4);TickQA(21);Verify(k.stage==1&&k.effect>0,"wheel");
            float stopped=k.effect;Use(4);Verify(k.stage==1&&k.effect<stopped,"wheel busy");
            Snap("19-flow",358,-12,3.46f,true);
            Verify(k.Trace.y>KeelGauge.Valve.y+.63f,"rising");
            TickQA(92);Use(4);TickQA(152);Verify(k.stage==2&&k.effect==0,"second seal");
            Use(4);TickQA(156);Verify(k.stage==0&&k.effect==0,"return dial");
            To(path[2]);To(path[1]);To(path[0]);Snap("20-slip",273,9,4.11f);
            Leap("gantry",path[3],0,26,false);
            From(P(35,6.75f,55),180);Guide(4);yield return null;
            From(P(33.5f,1.15f,20),0);Guide(4);yield return null;
            From(Area.spawn,0);Routes();yield return null;UseEverySite();yield return null;VerifyRooms();yield return null;
            Verify(faults==routeFaults,"sea original "+(routeFaults-faults));
            From(path[3],0);Use(4);TickQA(21);Dispatch(Key.Exit,0);TickQA(5);CheckHome(2);
            NearGate(2);while(loading)yield return null;
            TickQA(26);
            Verify(Area.keel!=null&&Area.keel.stage==0&&Area.keel.effect==0,"no residual pressure");
            Dispatch(Key.Exit,0);TickQA(8);CheckHome(2);
            SaveLog();
            Debug.Log($"TIDE CLOUD complete legs={legs} metres={metres:F2} cameras={pictures} markers={marks} issues={issues} exit=4 leaps=5");
            Verify(issues==0,"cloud guidance or landing faults "+issues);
        }
    }
}
#endif
