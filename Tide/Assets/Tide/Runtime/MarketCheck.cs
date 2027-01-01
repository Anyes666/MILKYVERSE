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
    public sealed partial class TideGame
    {
        IEnumerator MarketQA()
        {
            Verify(Area.valley&&Market!=null&&Zone==0&&!Inside&&Checking,"connected port");
            string label=ExpansionLabel();
            bool shots=Environment.GetEnvironmentVariable("TIDE_MARKET_KEEP")=="1";
            string folder=Path.Combine("MarketProof",label);
            Directory.CreateDirectory(Path.Combine(Proof,folder));
            var m=Market;
            Vector3 G(float x,float z)=>HillMarket.G(x,z);
            Vector3 P(float x,float y,float z)=>new Vector3(x,y,z);
            int points=0,frames=0,auto=0;
            float length=0;
            void BeginPath(Vector3 p,float heading,bool edge=true)
            {
                Calm();Guard();ResetTrail();cameraZoom=6.25f;ResetPlace(p,heading);TickQA(22);
                Verify(grounded&&!Occupied(pos)&&(!edge||SafeEdge(pos))&&Abs(pos.y-p.y)<.125f,"market start "+p.ToString("F3")+" edge="+SafeEdge(pos));
            }
            var list=new List<string>{"name,startX,startY,startZ,endX,endY,endZ,heading,pitch,zoom,boom,reach"};
            void Row(string name,Vector3 from,float v=-1)
            {
                list.Add(FormattableString.Invariant($"{name},{from.x:F4},{from.y:F4},{from.z:F4},{pos.x:F4},{pos.y:F4},{pos.z:F4},{camYaw:F3},{camPitch:F3},{cameraZoom:F3},{boom:F3},{v:F4}"));
            }
            void Mark(string id,float heading,float pitch=13,float zoom=6.25f,bool hud=false)
            {
                cameraYaw=heading;cameraTilt=pitch;cameraZoom=zoom;TickQA(49);
                Verify(grounded&&!Occupied(pos)&&boom>.51f,"market camera "+id+" boom="+boom);
                if(shots){
                    var title=delayBanner;var f=fade;delayBanner=fade=0;inspectBatch=hud;
                    try{Picture(Path.Combine(folder,id),1600,900);}
                    finally{inspectBatch=false;delayBanner=title;fade=f;}
                }
                Debug.Log($"TIDE MARKET {id} at={pos:F3} range={boom:F2} camera={cam.transform.position:F3} label=[{goName}]");
                frames++;Row(id,cam.transform.position);
            }
            void To(Vector3 q,string id="walk")
            {
                var from=pos;bool reached=WalkTo(q,false);
                TickQA(16);
                Verify(reached&&grounded&&Range(pos,q)<.57f&&Abs(pos.y-q.y)<.27f&&!Occupied(pos),"market walk "+from.ToString("F2")+"->"+q.ToString("F2")+" id="+id);
                points++;length+=(pos-from).magnitude;Row(id,from,Range(pos,q));
            }
            void Use(int index)
            {
                Verify(MarketStop()==index&&goName==MarketVerb(),"F target "+index+" expected "+MarketVerb()+" got "+goName);
                Dispatch(Key.Use,0);TickQA(1);
                Verify(page==Page.Play&&!loading,"F stayed in game "+index);
            }
            void SaveLog()=>File.WriteAllLines(Path.Combine(Proof,folder,"walk.csv"),list);
            int bad=0;
            void Edge(string id,Vector3 start,float heading,int sail,int stop,int stride)
            {
                BeginPath(start,heading);
                float minHeight=pos.y,top=pos.y;
                int trapped=0;bool flew=false;
                for(int k=0;k<120;k++){
                    if(k==0&&sail>=0||k==sail&&sail>0||k==stop&&stop>0)Dispatch(Key.Jump,0);
                    camYaw=cameraYaw=heading;
                    TickQA(1,k<stride?Vector2.up:Vector2.zero);
                    if(Occupied(pos))trapped++;
                    minHeight=Min(minHeight,pos.y);top=Max(top,pos.y);flew|=gliding;
                    if(k==32||k==55||k==119)Row(id+"-"+k,start,trapped);
                }
                bool safe=trapped==0&&grounded&&minHeight>=start.y-1.19f&&Abs(pos.y-start.y)<1.7f&&Range(pos,start)<12&&page==Page.Play;
                // These presses occur during ascent or at most once after
                // the apex. Keep probing the same lips with ordinary jumps.
                Verify(!flew&&!wings.Visible,"no glide from ascent taps "+id);
                if(!safe)bad++;
                Debug.Log($"TIDE MARKET edge {id} ok={safe} inside={trapped} low={minHeight:F3} high={top:F3} end={pos:F3} air={flew}");
            }
            Edge("dish",G(-27,-82.30f),270,0,-1,24);
            Edge("east",P(5.25f,0,-43),90,11,24,24);
            Edge("turn",P(1.88f,0,-46.2f),180,-1,-1,76);
            Edge("west1",P(-27.10f,1,-56),180,-1,-1,76);
            Edge("west2",P(-9.1f,.6f,-53),180,-1,-1,76);
            SaveLog();yield return null;
            Edge("jumpSouth",G(-26,-102.36f),180,11,-1,85);
            Edge("jumpWest",G(-34.69f,-94),270,11,-1,81);
            Edge("jumpNorth",G(-11,-74.51f),0,12,-1,82);
            Edge("jumpDown",G(14.74f,-102),166,11,-1,78);
            Edge("edgeUp",G(-15.9f,-76),270,11,26,23);
            Edge("poolLip",G(13.55f,-82.49f),90,11,26,23);
            Edge("bowl",G(2.86f,-83.22f),180,11,26,23);
            Edge("roof",G(8.99f,-102.72f),0,11,26,62);
            SaveLog();Verify(bad==0,"wall and fall traps="+bad);
            yield return null;
            BeginPath(HillMarket.WestWay[0],180);
            Mark("01-west",178,9);
            To(HillMarket.WestWay[1],"turnA");To(G(-18.08f,-72),"westThreshold");
            Mark("02-landing",231,17,8.5f);
            To(G(-18.1f,-78.84f));Mark("03-highroad",92,10,6.25f);
            To(G(-18.08f,-96.5f));Mark("04-rootroad",92,11,6.25f);
            To(G(-26,-99.98f));Mark("05-oven-front",0,10,5.03f);
            int wealth=book.Total,visited=book.met.Count;
            To(G(-26,-96.35f));To(G(-34.6f,-96.35f));
            Mark("33-alcove-door",0,6,3.73f);
            To(G(-34.60f,-92.70f));To(G(-34.56f,-89.0f));
            Mark("34-long-room",1,3,2.91f);
            To(G(-34.47f,-84.65f));Mark("35-writing",32,17,2.64f);
            To(HillMarket.At[5]);
            Mark("36-lattice",358,1,4.86f);
            Verify(m.ringing==0,"window ready");Use(5);
            TickQA(15);float startRing=m.ringing;
            Use(5);Verify(m.ringing<startRing,"ring lock");
            Mark("37-chime",334,-9,2.68f,true);
            To(G(-34.55f,-85.25f));To(G(-34.6f,-93.44f));To(G(-34.6f,-96.29f));
            To(G(-32.7f,-96.29f));Mark("38-kitchen-door",180,11,3.03f);
            To(G(-32.7f,-99.52f));Mark("39-kitchen-table",180,10,2.78f);
            Verify(m.ringing==0,"ring settled");
            To(G(-34.78f,-99.52f));To(HillMarket.At[6]);Mark("40-kettle",271,12,2.63f);
            Verify(m.steeping==0,"cold kettle");Use(6);TickQA(48);
            float left=m.steeping;Use(6);
            Verify(m.steeping<left&&!m.Poured,"tea lock");TickQA(64);
            Mark("41-steam",269,4,2.74f,true);
            Verify(m.Poured&&m.steeping>0&&goName==CottageVerb(6),"tea ready");
            runFuel=42;Use(6);Verify(!m.Poured&&m.steeping==0&&runFuel==100,"cup");
            TickQA(15);Use(6);Verify(m.steeping>0,"second brew");
            To(G(-34.78f,-102.62f));To(G(-30.62f,-102.62f));
            Mark("42-pantry",291,13,3.1f);To(G(-30.62f,-101.4f));
            To(G(-30.62f,-99.52f));To(G(-32.7f,-99.52f));To(G(-30.62f,-99.52f));
            To(G(-30.62f,-101.4f));To(G(-28.22f,-101.4f));
            To(G(-26,-101.7f));Mark("43-atelier-door",92,8,3.05f);
            SaveLog();yield return null;
            To(G(-22.17f,-101.7f));To(G(-18.85f,-101.7f));Mark("44-skylight",191,-19,2.64f);
            To(G(-18.85f,-101.46f));To(G(-16.73f,-101.46f));To(G(-16.73f,-103.64f));
            Mark("45-square",251,12,2.88f);
            To(G(-16.73f,-101.46f));To(G(-18.85f,-101.46f));To(G(-18.85f,-101.7f));
            To(HillMarket.At[7]);Mark("46-hand",199,16,2.73f);
            Verify(m.steeping==0&&m.flying==0,"cooled while away");
            var perch=m.Paper;
            Use(7);
            var flight=new List<string>{"step,x,y,z,intersect"};
            float peak=0;int blocked=0;
            for(int tick=0;tick<421;tick++){
                var v=m.Paper;
                bool intersects=Physics.CheckSphere(v,.43f,Walls|Walkable,QueryTriggerInteraction.Ignore);
                if(intersects)blocked++;
                peak=Max(peak,v.y);
                flight.Add(FormattableString.Invariant($"{tick+1},{v.x:F4},{v.y:F4},{v.z:F4},{(intersects?1:0)}"));
                float remain=m.flying;
                if(tick==20)Dispatch(Key.Use,0);
                if(tick==0){cameraYaw=192;cameraTilt=-21;}
                if(tick==198){cameraYaw=1;cameraTilt=-4;}
                if(shots&&(tick==46||tick==291)){
                    Picture(Path.Combine(folder,"47-flying-"+tick),1600,900);frames++;
                }
                TickQA(1);
                if(tick==20)Verify(m.flying<remain&&m.flying>0,"paper busy");
            }
            File.WriteAllLines(Path.Combine(Proof,folder,"paper.csv"),flight);
            Verify(m.flying==0&&Range(m.Paper,perch)<.001f&&Abs(m.Paper.y-perch.y)<.001f&&
                peak>HillMarket.West+7.95f&&blocked==0,"paper return peak="+peak+" collision="+blocked);
            Verify(book.Total==wealth&&book.met.Count==visited,"no new records");
            Use(7);To(G(-18.85f,-101.7f));To(G(-18.85f,-98.35f));To(G(-18.85f,-96.46f));
            Mark("48-returning",180,-19,2.76f);To(G(-26,-96.46f));SaveLog();yield return null;
            To(G(-26,-94.03f));Mark("06-door-in",0,10,3.31f);
            To(G(-26,-90));Mark("07-basket",304,12,3.24f);
            To(G(-26,-86));Mark("08-cabinet",143,10,3.91f);
            To(G(-29.90f,-86));To(G(-29.90f,-91.75f));Mark("09-window",37,12,2.92f);
            To(G(-29.9f,-86));To(G(-26,-86));To(G(-26,-82.2f));
            Mark("10-prep",276,16,2.82f);
            Mark("50-sideboard",233,9,3.18f);Mark("51-oak",298,8,3.19f);To(HillMarket.At[0]);
            Mark("11-oven",87,9,2.96f,true);
            Verify(m.result==0&&!m.baking,"cold oven");
            int money=book.Total,people=book.met.Count;
            Use(0);TickQA(49);Verify(m.baking&&!m.Hot&&!m.Charred,"pale");
            Use(0);Verify(m.result==1,"early");TickQA(58);
            Use(0);TickQA(109);
            Mark("12-gold",85,7,2.65f,true);
            Verify(m.Hot,"gold window");runFuel=24;Use(0);Verify(m.result==2&&runFuel==100,"gold");
            TickQA(54);Use(0);TickQA(198);Mark("13-char",93,11,2.67f,true);
            Verify(m.Charred,"burnt");Use(0);Verify(m.result==3,"late");
            TickQA(55);Use(0);TickQA(364);Verify(!m.baking&&m.rest==0&&m.result==3,"auto take");Use(0);
            Verify(m.baking&&book.Total==money&&book.met.Count==people,"oven retry no reward");
            To(G(-26,-82.2f));To(G(-26,-78.06f));To(G(-26,-74.67f));Mark("14-oven-rear",176,9,2.67f);
            To(G(-18.08f,-75));To(G(-18.08f,-79));
            SaveLog();yield return null;

            To(G(-12,-78.5f));Mark("15-flowers",101,11,3.7f);To(HillMarket.At[3]);Use(3);
            Mark("16-field",282,11,5.4f);To(G(-3,-79.65f));To(G(0,-79));
            To(G(5.4f,-79));Mark("17-upper",144,10,6.25f);
            To(G(5.4f,-74.6f));To(G(5.4f,-72));Mark("18-gate",180,10,5.55f);
            To(P(5.4f,0,-45.21f),"eastFoot");To(P(5.4f,0,-43),"turnB");
            To(P(0,0,-43),"eastOut");Mark("19-east",94,12,5.71f);
            To(P(5.4f,0,-43));To(P(5.4f,0,-45.21f));To(G(5.4f,-72));To(G(5.4f,-79));
            To(G(8.2f,-82.01f));Mark("20-spring",90,14,3.62f);
            To(G(9.08f,-79.5f));Mark("47-bank",118,3,5.61f);
            To(G(11.06f,-79.38f));Mark("48-water-side",126,4,4.70f);
            To(G(9.08f,-79.5f));To(G(8.2f,-82.01f));
            Verify(!inShallows,"dry sand");To(HillMarket.At[2]);
            Verify(inShallows&&Abs(ValleyGround.WaterLevel(pos-HomeValley.Offset)+HomeValley.Offset.y-HillMarket.Pool.y)<.002f,"court wet");
            int splashes=0;
            for(int k=0;k<48;k++){
                cameraYaw=camYaw=90;TickQA(1,Vector2.up);if(wadeStep)splashes++;
                if(k==26&&shots)Picture(Path.Combine(folder,"21-stream"),1600,900);
            }
            Verify(splashes>0&&inShallows,"court footsteps "+splashes);
            Mark("22-spout",103,8,2.7f);
            Mark("49-cascade",70,6,2.72f);To(HillMarket.At[2]);Use(2);
            To(G(9,-82));TickQA(82);Verify(!inShallows&&!wadeVisible,"court dry");
            To(G(9,-84));Mark("23-study-front",178,12,6.53f);
            To(G(9,-91.60f));Mark("24-screen",180,11,3.2f);
            To(G(9,-94.0f));To(G(13.48f,-94.0f));To(G(13.48f,-98.94f));
            Mark("25-album",300,18,2.65f);
            To(G(8.38f,-98.94f));To(G(8.38f,-94));To(HillMarket.At[1]);
            Mark("26-books",181,23,2.68f);
            Verify(m.leaf==-1,"new volume");
            for(int i=0;i<4;i++){
                Use(1);TickQA(25);
                Verify(m.leaf==i%3&&m.turn>0&&notice==HillMarket.Directions[i%3],"page turn "+i+" "+notice);
                if(shots&&(i==0||i==1)){
                    inspectBatch=i==1;
                    Picture(Path.Combine(folder,"27-leaf-"+i),1600,900);
                    inspectBatch=false;
                }
                TickQA(38);Verify(m.turn==0,"leaf settled");
            }
            Verify(book.Total==money&&book.met.Count==people,"no legacy counters changed");
            To(G(9,-94.2f));To(G(9,-96.5f));To(G(5.3f,-95.9f));Mark("28-window",0,6,2.65f);
            To(G(2.83f,-96.5f));Mark("29-side",91,11,5.7f);To(G(0,-96.5f));To(HillMarket.At[4]);
            Use(4);Mark("30-oak",267,12,5.8f);To(G(-12,-96.05f));To(G(-18.08f,-96.5f));
            To(G(-18.08f,-79));To(G(-18.08f,-72));To(HillMarket.WestWay[1]);To(HillMarket.WestWay[0]);
            Mark("31-return",356,16,6.2f);SaveLog();yield return null;

            // Contact must be immediately usable after the actual guide stops.
            int errors=0;
            void Trace(int id,bool wide=false)
            {
                Dispatch(Key.Map,0);
                int k=pins.FindIndex(e=>e.id==id);
                Verify(k>=0,"map id "+id);
                var to=pins[k];
                if(id>=34201)Verify(mapEntries[k].region==HillMarket.Place,"map region "+id);
                if(wide&&shots){
                    inspectBatch=true;
                    field.chart.Zoom(17.4f,HillMarket.G(-7,-86));
                    Picture(Path.Combine(folder,"32-map"),2400,1080);
                    inspectBatch=false;
                }
                var start=pos;
                Dispatch(Key.Track,k);Verify(page==Page.Play&&tracked&&pin==to.title,"track "+id);
                Dispatch(Key.GuideRun,0);
                int n=0;
                while(autoRun&&tracked&&!loading&&n<29000){TickQA(3,default,false);n+=3;}
                TickQA(22);
                bool hit=(id<34201||MarketStop()==id-34201&&MarketVerb()==goName);
                bool apron=id<10||id>12||AcrossApron(TideLayout.Gates[id-10]);
                bool ok=!loading&&grounded&&!autoRun&&!tracked&&apron&&page==Page.Play&&Range(pos,to.pos)<2.32f&&
                    !Occupied(pos)&&!Inside&&hit&&Abs(pos.y-to.pos.y)<.92f;
                Debug.Log($"TIDE MARKET guided {auto} from={start:F2} to={id} ok={ok} end={pos:F3} steps={n} reached={hit} prompt=[{goName}] guide={guideIndex}/{guideLine.Count} valid={guideValid} note={notice}");
                Row($"guide{auto}-{id}",start,Range(pos,to.pos));
                if(!ok)errors++;
                auto++;
            }
            BeginPath(Area.spawn,0);Trace(34201,true);Trace(34202);Trace(34203);Trace(34204);Trace(34205);Trace(34206);Trace(34207);Trace(34208);
            Trace(34102);Trace(34201);Trace(11);Trace(34202);Trace(17);
            SaveLog();yield return null;
            for(int i=0;i<HillMarket.At.Length;i++){
                BeginPath(P(0,0,-25),180);Trace(34201+i);
                if(MarketStop()==i)Trace(10+i%3);
                BeginPath(G(i<2?5.4f:-18.08f,-75.96f),180);Trace(34201+i);
                yield return null;
            }
            BeginPath(HillMarket.At[3],172);Trace(10000);
            SaveLog();yield return null;
            // Store through both alternating slots, then select another book
            // and return. No QA adapter is allowed to resolve to PlayerPrefs.
            qaShelf=new TideCompanyMemory();
            int restored=0;
            var samples=new[]{P(-18.08f,3.651f,-64.2f),G(-7.70f,-78.41f),
                G(1.65f,-96.5f),G(-26,-87),G(9,-94.18f),G(12.78f,-82),HillMarket.At[5],HillMarket.At[6],HillMarket.At[7],
                P(5.4f,Lerp(0,HillMarket.East,InverseLerp(-45.205f,-72,-59)),-59)};
            foreach(var sample in samples){
                SelectJourney(2);BeginPath(sample,150);
                var saved=pos;
                SetPoint(HillMarket.At[0],HillMarket.Names[0]);
                Verify(RecordHome(-1,true)&&WriteJourney(),"write in memory "+sample);
                m.Read();m.StartBread();m.Ring();m.Brew();m.Fly();
                SelectJourney(3);TickQA(2);
                Verify(!m.baking&&!m.Animating&&m.result==0&&m.leaf==-1&&!book.inValley&&!book.guide,"separate book state");
                SelectJourney(2);
                ResetPlace(SavedSpot(Area),Area.yaw);RestoreGuide();TickQA(5);
                Verify((pos-saved).sqrMagnitude<.001f&&SafeEdge(pos)&&mark==HillMarket.At[0]&&
                       pin==HillMarket.Names[0]&&tracked,"return to slope "+saved+" label="+pin);
                restored++;Row("load"+restored,saved);
            }
            for(int visit=0;visit<2;visit++){
                BeginPath(HillMarket.At[0],90);Use(0);TickQA(26);
                m.Ring();m.Brew();m.Fly();Verify(m.baking&&m.Animating,"fire before title");
                Dispatch(Key.Options,0);Dispatch(Key.BackTitle,0);
                Verify(page==Page.Title&&!m.baking&&m.leaf==-1&&!m.Animating,"clear oven on title");
                if(visit==1)Dispatch(Key.Slot,journey);
                Dispatch(Key.Start,0);TickQA(22);
                Verify(page==Page.Play&&Range(pos,HillMarket.At[0])<.38f&&!m.baking&&m.result==0&&m.leaf==-1,"fresh oven after title "+visit);
            }
            Verify(!ShaderUtil.ShaderHasError(Resources.Load<Shader>("ArtKit/TideVapour")),"tea shader");
            Verify(!ShaderUtil.ShaderHasError(Resources.Load<Shader>("ArtKit/TidePool")),"pond shader");
            Verify(!ShaderUtil.ShaderHasError(Resources.Load<Shader>("ValleyGround/ValleyWater")),"ground shader");
            SaveLog();
            Debug.Log($"TIDE MARKET complete points={points} metres={length:F2} cameras={frames} markers={auto} misses={errors} resumes={restored} edges=13");
            Verify(errors==0,"guidance failures "+errors);
        }
    }
}
#endif
