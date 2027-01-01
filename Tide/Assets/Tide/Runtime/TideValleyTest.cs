#if UNITY_EDITOR
using System;
using UnityEngine;
using static UnityEngine.Mathf;
namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        void CheckVillageRoutes()
        {
            Panel(Page.Map);var points=pins.GetRange(0,6);Panel(Page.Play);
            int failed=0,count=0;
            var from=new[]{new Vector3(0,0,10.8f),new Vector3(-23,0,10.8f),new Vector3(23,0,10.8f),
                HomeValley.Pass,LibraryDoor,HearthDoor,Area.valley.coast[Area.valley.coast.Length-1],
                new Vector3(10.01f,.72f,3),new Vector3(8,.85f,3),new Vector3(6,.72f,3),
                new Vector3(-32.8f,0,4.06f),new Vector3(-32.71f,0,3),
                new Vector3(-15.63f,0,21.99f),new Vector3(-17.04f,0,20.77f),
                new Vector3(-16.81f,0,20.73f),new Vector3(23,0,12),
                new Vector3(-23,0,12),new Vector3(0,0,12),
                new Vector3(8,.85f,24),new Vector3(8,.85f,-19)};
            for(int i=0;i<from.Length;i++)for(int j=0;j<points.Count;j++){
                if(i==j||Range(from[i],points[j].pos)<2.3f)continue;
                Calm();ResetPlace(from[i],180);ResetTrail();followTime=0;
                guideReady=false;TickQA(3,default,false);
                var p=points[j];SetPoint(p.pos,p.title);GuideStep(mark);Dispatch(Key.GuideRun,0);
                int n=0;
                for(;autoRun&&tracked&&!loading&&n<6000;n+=3)TickQA(3,default,false);
                TickQA(18,default,false);
                bool ok=grounded&&!Inside&&!loading&&Range(pos,p.pos)<2.3f&&
                    (j>=3||pos.z>=10.8f&&pos.z<14&&Abs(pos.x-p.pos.x)<=1.5f&&Range(pos,TideLayout.Gates[j])>1.7f);
                int ix=Min(guideIndex,guideLine.Count);
                Debug.Log($"TIDE LINK {i}>{j} {(ok?"ok":"fail")} ticks={n} pos={pos:F2} goal={p.pos:F2} step={ix}/{guideLine.Count} next={(ix==guideLine.Count?p.pos:guideLine[ix]):F2} valid={guideValid} ground={grounded}");
                if(!ok){
                    failed++;
                    Debug.Log($"TIDE BEND {i}>{j} path="+string.Join("/",guideLine.GetRange(Max(0,ix-5),Min(guideLine.Count,ix+7)-Max(0,ix-5))));
                    foreach(var wall in Physics.OverlapSphere(pos+Up*.5f,2,1<<9,QueryTriggerInteraction.Ignore))
                        Debug.Log($"TIDE BEND wall {wall.name} bounds={wall.bounds} nearest={wall.ClosestPoint(pos+Up*.5f)}");
                }
                count++;tracked=autoRun=false;
                Verify(!Inside&&!loading,"unintended gate crossing");
            }
            int edges=0;
            for(int j=0;j<3;j++){
                var p=points[j];var gate=TideLayout.Gates[j];
                foreach(var offset in new[]{new Vector3(0,0,.4f),new Vector3(2.5f,0,-1.6f),
                    new Vector3(-2.5f,0,-1.6f),new Vector3(1.92f,0,-1.5f),new Vector3(-1.7f,0,1.8f),
                    new Vector3(0,0,3.4f),new Vector3(-.5f,0,.1f),new Vector3(.5f,0,-.3f),
                    new Vector3(1.75f,0,-1.45f),new Vector3(0,0,-1.45f),new Vector3(-1.7f,0,-1.1f),
                    new Vector3(1.7f,0,-2.25f),new Vector3(0,0,-1.18f),new Vector3(-1.92f,0,-.1f)}){
                    Calm();ResetPlace(gate+offset,180);ResetTrail();followTime=0;guideReady=false;
                    TickQA(3,default,false);Verify(!Occupied(pos)&&Range(pos,gate+offset)<.01f,"free gate flank "+offset);
                    SetPoint(p.pos,p.title);GuideStep(mark);Dispatch(Key.GuideRun,0);
                    int n=0;
                    for(;autoRun&&tracked&&!loading&&n<1200;n+=3)TickQA(3,default,false);
                    TickQA(18,default,false);
                    bool ok=grounded&&!Inside&&!loading&&pos.z>=10.8f&&pos.z<14&&Abs(pos.x-p.pos.x)<=1.5f&&n<1200&&!tracked&&!autoRun;
                    Debug.Log($"TIDE EDGE {j} offset={offset:F2} {(ok?"ok":"fail")} pos={pos:F2} ticks={n} valid={guideValid} tracked={tracked}");
                    if(!ok)failed++;
                    edges++;tracked=autoRun=false;
                    Verify(!Inside&&!loading,"unintended side entrance");
                }
            }
            Debug.Log($"TIDE LINKS count={count} edges={edges} failed={failed}");
            Verify(failed==0&&count==106&&edges==42,"village routes");
        }
        void VerifyValley(){
            var map=Area.valley;
            Verify(map&&map.data.sites.Length==146&&map.distinct.Count==124&&map.data.plots.Length==48,"original addresses and five dinner stops");
            var failures=0;var access=0;
            foreach(var site in map.data.sites){
                bool ok=false;
                for(int n=0;n<65&&!ok;n++){
                    var p=site.Point+(n==0?Vector3.zero:Ahead(n*22.5f)*(.64f*(1+(n-1)/16)));
                    if(!Ground(p,1.38f,1.38f,out float y))continue;
                    p.y=y;
                    if(SafeEdge(p)){access++;ok=true;}
                }
                if(!ok){Debug.LogWarning("TIDE ACCESS "+site.id+" "+site.Point);failures++;}
            }
            Debug.Log("TIDE ORIGINAL access="+access+" failed="+failures);
            Verify(failures==0,"original site approach");
            var table=TableApproach();
            Verify(BesideTable(table-HomeValley.Offset)&&SafeEdge(table),"table reach");
            ResetPlace(table,0);TickQA(4);Verify(atTable&&AtOriginal,"old journey on table approach");
            Debug.Log("TIDE CAMP table "+(table-HomeValley.Offset)+" "+goName);
            ResetPlace(Area.spawn,Area.yaw);TickQA(2);
            Verify(atTable&&AtOriginal,"original camp entry");
            SetPoint(TideLayout.Gates[0],"纸门");autoRun=true;
            float travelled=0;
            for(int n=0;autoRun&&tracked&&!loading&&n<3600;n++){
                Vector3 from=pos;
                TickQA(6,default,false);travelled+=Range(from,pos);
                if(n==200||n==700)Picture("hike-"+n);
                if(!grounded&&offTime>.12f){
                    var below=pos-HomeValley.Offset;
                    var ray=Physics.Raycast(pos+Up*20,Vector3.down,out var hit,50,Walkable);
                    Debug.LogWarning($"TIDE STEP lost at {below} last={lastGround-HomeValley.Offset} guide={guideIndex} geo={ValleyGround.Height(below.x,below.z)} ray={ray} point={hit.point-HomeValley.Offset} n={hit.normal}");
                    Picture("hike-loss");break;
                }
            }
            Debug.Log($"TIDE HIKE d={travelled:F1} at={pos} goal={mark} guide={guideIndex}/{guideLine.Count} step={AimPoint} ground={grounded}");
            Verify(!Inside&&!loading,"guided walks cannot enter a gate");
            if(Range(pos,TideLayout.Gates[0])>3.3f)Miss("camp to gate guided walk incomplete");
            else Verify(grounded&&Range(pos,TideLayout.Gates[0])>1.7f,"stop outside gate");
            tracked=autoRun=false;
            for(int i=0;i<3;i++)for(int j=0;j<3;j++)if(i!=j){
                ResetPlace(TideLayout.Gates[i]-Vector3.forward*4.2f,180);TickQA(2);
                SetPoint(TideLayout.Gates[j]-Vector3.forward*1.45f,Portal[j]);autoRun=true;
                for(int n=0;autoRun&&tracked&&!loading&&n<350;n++)TickQA(6,default,false);
                TickQA(18);
                Debug.Log($"TIDE GATES {i} to {j} at={pos} ground={grounded}");
                if(!grounded||Abs(pos.x-TideLayout.Gates[j].x)>1.5f||pos.z<10.8f||pos.z>=14.99f)Miss("gate street "+i+" to "+j);
                Verify(!Inside&&!loading,"gate street stops outside");
                autoRun=tracked=false;
            }
            foreach(var origin in new[]{new Vector3(-23,0,10.8f),new Vector3(0,0,-25)} )
            foreach(var door in new[]{LibraryDoor,HearthDoor}){
                ResetPlace(origin,180);TickQA(3);
                SetPoint(door,door==LibraryDoor?"高窗书屋":"炉边起居室");guideReady=false;autoRun=true;
                for(int step=0;autoRun&&tracked&&!loading&&step<160;step++)TickQA(6,default,false);
                TickQA(18);
                Debug.Log($"TIDE READING from={origin} goal={door} at={pos} ground={grounded}");
                Verify(grounded&&!Inside&&!loading&&Range(pos,door)<2.3f,"reading room approach "+door);
                tracked=autoRun=false;
            }
            ResetPlace(Area.spawn,Area.yaw);
            foreach(var s in map.data.sites)if(s.kind=="story"&&(s.number==1||s.number==48||s.number==30||s.number==38)){
                ResetPlace(s.Point,0);TickQA(6);Picture("original-"+s.number);
            }
            ResetPlace(HomeValley.Pass,90);TickQA(3);Picture("valley-east");
            for(int direction=0;direction<2;direction++){
                int step=direction==0?1:-1;
                for(int i=direction==0?1:map.coast.Length-2;i>=0&&i<map.coast.Length;i+=step){
                    Verify(WalkTo(map.coast[i],false),"pass "+i+" dir="+direction);
                    if(i==6&&direction==0){TickQA(2);Picture("valley-planks");}
                }
            }
            foreach(var v in new[]{new Vector3(0,0,-32),new Vector3(-34,0,7),new Vector3(-10,0,2),new Vector3(21,0,-15)}){
                ResetPlace(v,v.x==-10?180:0);TickQA(8);Picture("port-"+v.x);
            }
            heldSprint=false;Calm();ResetPlace(Area.spawn,Area.yaw);TickQA(3);
        }
    }
}
#endif
