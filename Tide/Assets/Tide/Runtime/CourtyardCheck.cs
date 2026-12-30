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
        IEnumerator CourtyardQA()
        {
            string label=ExpansionLabel();
            bool shots=Environment.GetEnvironmentVariable("TIDE_MARKET_KEEP")=="1";
            string folder=Path.Combine("MarketProof",label);
            Directory.CreateDirectory(Path.Combine(Proof,folder));
            var log=new List<string>{"test,fromX,fromY,fromZ,toX,toY,toZ,camYaw,camPitch,zoom,boom,delta"};
            float metres=0;int legs=0,pictures=0,issues=0,marks=0;
            Vector3 P(float x,float z)=>new Vector3(x,7,z);
            Vector3 L(float x,float z)=>new Vector3(x,0,z);
            void Record(string name,Vector3 from,float gap=0)
            {
                log.Add(FormattableString.Invariant($"{name},{from.x:F4},{from.y:F4},{from.z:F4},{pos.x:F4},{pos.y:F4},{pos.z:F4},{camYaw:F3},{camPitch:F3},{cameraZoom:F3},{boom:F3},{gap:F4}"));
            }
            void SaveLog()=>File.WriteAllLines(Path.Combine(Proof,folder,"walk.csv"),log);
            Calm();Guard();FreshParty();ResetTrail();NearGate(1);
            while(loading)yield return null;
            TickQA(38);yield return null;
            Verify(Zone==2&&GardenPlay!=null,"enter East");
            var c=GardenPlay;
            long mesh=0,tri=0,vertices=0;
            var filters=Area.root.GetComponentsInChildren<MeshFilter>(true);
            foreach(var m in filters)if(m.name.StartsWith("Tide ")&&m.sharedMesh){
                mesh++;tri+=m.sharedMesh.GetIndexCount(0)/3;vertices+=m.sharedMesh.vertexCount;
            }
            Debug.Log($"TIDE COURT meshes={mesh} tri={tri} verts={vertices}");
            var stops=CityPetals.At;
            void From(Vector3 p,float heading)
            {
                Calm();Guard();ResetTrail();ResetPlace(p,heading);TickQA(16);
                Verify(grounded&&!Occupied(pos)&&Abs(pos.y-p.y)<.13f,"court start "+p);
            }
            void To(Vector3 q,string name="walk")
            {
                var p=pos;
                bool reached=WalkTo(q,false);TickQA(13);
                Verify(reached&&grounded&&!Occupied(pos)&&Range(pos,q)<.52f&&Abs(q.y-pos.y)<.32f,"court "+name+" "+p.ToString("F2")+"->"+q.ToString("F2"));
                Record(name,p,Range(pos,q));legs++;metres+=(p-pos).magnitude;
            }
            void Snap(string name,float heading,float pitch=12,float distance=6.25f,bool hud=false)
            {
                cameraZoom=distance;cameraYaw=heading;cameraTilt=pitch;TickQA(52);
                Verify(boom>.52f&&grounded&&!Occupied(pos),"court camera "+name+" d="+boom);
                if(shots){
                    inspectBatch=hud;var f=fade;var b=delayBanner;fade=delayBanner=0;
                    try{Picture(Path.Combine(folder,name),1600,900);}
                    finally{inspectBatch=false;delayBanner=b;fade=f;}
                }
                Record(name,cam.transform.position);pictures++;
                var frustum=GeometryUtility.CalculateFrustumPlanes(cam);long count=0,draws=0;
                foreach(var t in filters)if(t&&t.gameObject.activeInHierarchy&&t.name.StartsWith("Tide ")&&t.sharedMesh&&GeometryUtility.TestPlanesAABB(frustum,t.GetComponent<Renderer>().bounds)){
                    count+=t.sharedMesh.GetIndexCount(0)/3;draws++;
                }
                Debug.Log($"TIDE COURT image {name} at={pos:F2} d={boom:F2} visible={count} meshes={draws} hint={goName}");
            }
            void Go(int i)
            {
                Verify(PetalStop()==i&&goName==PetalVerb(),"flower F "+i+" shown="+goName+" want="+PetalVerb());
                Dispatch(Key.Use,0);TickQA(1);
                Verify(page==Page.Play&&!loading&&Inside,"F on city");
            }
            void Hop(int i)
            {
                int mask=c.lights;
                Verify(PetalStop()==i&&!c.Hit(i),"unlit at "+i);
                Dispatch(Key.Jump,0);TickQA(22);
                Verify(!grounded&&c.lights==(mask|(1<<i)),"airborne touch "+i);
                if(shots)Picture(Path.Combine(folder,"jump-"+i),1600,900);
                TickQA(55);
                Verify(grounded&&c.Hit(i)&&!Occupied(pos),"flower landing "+i);
            }
            void Guide(int i,bool capture=false)
            {
                var p=pos;
                Dispatch(Key.Map,0);
                int index=pins.FindIndex(t=>t.id==34301+i);
                Verify(index>=0&&pins[index].pos==stops[i]&&mapEntries[index].region==(i<4?"上街":"下街"),"city index "+i);
                if(capture&&shots){
                    inspectBatch=true;field.chart.Zoom(2.7f,P(37,25));Picture(Path.Combine(folder,"map"),1920,1080);inspectBatch=false;
                }
                Dispatch(Key.Track,index);
                Verify(tracked&&mark==stops[i],"city mark "+i);
                Dispatch(Key.GuideRun,0);
                int steps=0;
                while(autoRun&&tracked&&!loading&&steps<6600){TickQA(3,default,false);steps+=3;}
                TickQA(18);
                bool ok=grounded&&!Occupied(pos)&&!loading&&page==Page.Play&&PetalStop()==i&&
                    goName==PetalVerb()&&Range(pos,stops[i])<(i<3?1.07f:1.24f)&&!tracked;
                Debug.Log($"TIDE COURT guide {marks} from={p:F2} i={i} ok={ok} at={pos:F3} steps={steps} hint={goName} route={guideIndex}/{guideLine.Count} valid={guideValid} note={notice}");
                Record($"guide{marks}-{i}",p,Range(pos,stops[i]));marks++;
                if(!ok)issues++;
            }
            var before=book.safeSpot;
            int met=book.met.Count,vistas=book.vistas.Count,total=book.Total;
            Guide(0,true);SaveLog();yield return null;
            From(P(36.26f,5),90);
            Snap("01-east",90,11,5.66f);To(P(41.8f,5));To(P(46.86f,5));To(P(46.8f,11.51f));
            Snap("02-petals",0,5,5.64f);To(stops[0]);
            Go(0);TickQA(30);Verify(c.lights==0,"examination did not award");Hop(0);Snap("03-tree",349,2,3.81f,true);
            To(P(46.8f,25.68f));Snap("04-town",36,6,4.8f);
            To(P(46.8f,29));To(stops[3]);Go(3);TickQA(28);Verify(c.stream==0,"partial stay");
            Snap("05-spring",0,6,3.67f);
            To(P(53.2f,29));To(P(53.2f,33.2f));To(P(50,33.2f));Snap("06-tea",0,3,3.32f);
            To(P(46.8f,33.2f));To(P(46.8f,29));To(P(46.8f,25.22f));To(P(53.2f,25.22f));
            Snap("07-amber",180,7,4.96f);To(stops[2]);Hop(2);Snap("08-stall",103,4,2.71f);
            To(P(53.2f,18.02f));Snap("09-arches",180,6,3.2f);
            To(stops[1]);Hop(1);Snap("10-gate",178,5,3.75f);
            To(P(53.2f,11.54f));To(P(46.8f,11.54f));Verify(c.lights==7,"all petals");
            To(P(46.8f,29));To(stops[3]);Go(3);Verify(c.stream>5.95f,"flower spray");
            Snap("11-water",0,0,4.4f,true);Snap("12-flower",0,-6,3.47f);
            TickQA(265);Verify(c.lights==0&&c.stream==0,"spray retry");
            Verify(book.met.Count==met&&book.vistas.Count==vistas&&book.Total==total,"east no legacy rewards");
            SaveLog();yield return null;

            From(L(19,50),270);To(L(15,50));Snap("13-quay",316,13,5.9f);
            To(L(15,53.55f));Snap("14-bridge",270,9,4.32f);To(stops[4]);
            Snap("15-opening",0,9,2.92f);
            Go(4);Verify(c.passing>4.7f&&!c.delivered,"lamp release");
            TickQA(196);Snap("16-lotus",0,49,3.07f);
            TickQA(54);Verify(c.delivered&&c.passing==0,"under the bridge");
            To(L(7,53.55f));To(L(7,57));Snap("17-alcove",35,3,2.89f);
            To(L(8,58.5f));To(stops[5]);Go(5);TickQA(52);Verify(c.lamp==1,"bowl");
            Snap("18-basin",90,9,2.88f);
            Go(5);TickQA(52);Go(5);TickQA(52);Verify(c.lamp==0,"bowl home");
            To(L(8,62));Snap("19-shelves",134,4,3.04f);
            To(L(13,62));To(L(13,58.4f));Snap("20-skylight",292,-10,2.92f);
            To(L(8,58.42f));To(L(7,57));To(L(7,53.55f));To(L(7,50));To(L(15,50));To(L(19,50));
            To(L(18.97f,62));To(L(13,62));To(L(8,62));To(L(8,58.48f));To(L(7,57));To(L(7,53.55f));
            To(stops[4]);To(L(15,53.55f));To(L(15,50));To(L(19,50));SaveLog();yield return null;
            for(int i=0;i<6;i++){From(Area.spawn,0);Guide(i);SaveLog();yield return null;}
            for(int i=0;i<6;i++){From(stops[(i+1)%6],0);Guide(i);yield return null;}
            for(int i=0;i<6;i++){From(i<4?P(41,5):L(19,50),0);Guide(i);yield return null;}
            SaveLog();
            void Leap(string name,Vector3 p,float dir,bool wings,int release)
            {
                From(p,dir);
                int contacts=0;
                Dispatch(Key.Jump,0);
                for(int j=0;j<126;j++){
                    if(wings&&(j==11||j==28))Dispatch(Key.Jump,0);
                    camYaw=cameraYaw=dir;
                    TickQA(1,j<release?Vector2.up:Vector2.zero);
                    if(Occupied(pos))contacts++;
                }
                bool ok=grounded&&contacts==0&&Abs(pos.y-p.y)<1.28f&&Range(pos,p)<9.2f;
                Debug.Log($"TIDE COURT leap {name} ok={ok} inside={contacts} at={pos:F2}");
                Record(name,p,contacts);if(!ok)issues++;
            }
            Leap("spray",stops[3],0,false,27);
            Leap("ledge",P(46.82f,9),270,true,43);
            Leap("tea",P(46.81f,26.83f),90,true,35);
            Leap("skylight",stops[5],90,false,21);
            Leap("under",stops[4],0,true,19);
            Leap("water",L(9.35f,49.92f),0,true,25);
            // Original field checks and the player-facing upper-left exit.
            int faults=routeFaults;
            From(Area.spawn,0);Routes();yield return null;UseEverySite();yield return null;VerifyRooms();yield return null;
            Verify(routeFaults==faults,"original city faults "+(routeFaults-faults));
            From(stops[4],0);Go(4);Verify(c.passing>0,"lamp in transit");
            Dispatch(Key.Exit,0);TickQA(5);CheckHome(1);
            Verify(!Inside&&page==Page.Play&&SafeEdge(pos)&&book.inValley&&Range(pos,before)<1.1f,"normal gate restore");
            NearGate(1);while(loading)yield return null;
            TickQA(26);
            Verify(Inside&&Zone==2&&GardenPlay!=null&&!GardenPlay.delivered&&GardenPlay.lights==0&&GardenPlay.passing==0,"field state reset");
            c=GardenPlay;
            From(stops[5],89);Go(5);Verify(GardenPlay.lamp==0&&!GardenPlay.delivered,"empty water bowl");
            From(stops[0],0);Hop(0);Dispatch(Key.Exit,0);TickQA(8);CheckHome(1);
            SaveLog();
            Debug.Log($"TIDE COURT complete legs={legs} metres={metres:F2} cameras={pictures} markers={marks} issues={issues} exit=2 leaps=6");
            Verify(issues==0,"east guidance or landing faults "+issues);
        }
    }
}
#endif
