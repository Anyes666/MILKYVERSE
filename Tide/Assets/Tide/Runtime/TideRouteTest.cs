#if UNITY_EDITOR
using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        int visitCount,rideCount,travelTests,routeFaults;
        void Miss(string why)
        {
            Debug.LogWarning($"TIDE QA missed {Zone} {why} at {pos} ground={grounded} page={page} race={raceOn}");
            routeFaults++;
        }
        void VerifyMenus()
        {
            StartRace();TickQA(14);
            Verify(raceOn&&raceTime>0,"timer start");
            Panel(Page.Settings);Dispatch(Key.BackTitle,0);
            Verify(page==Page.Title&&!tracked&&!raceOn&&raceTime==0,"title clears timed run");
            SelectJourney(2);Begin();
            Verify(journey==2&&page==Page.Play&&!HasPoint&&book.Total==0,"clean slot");
            SetPoint(new Vector3(20,0,0),"test point");Panel(Page.Settings);Dispatch(Key.BackTitle,0);
            SelectJourney(1);Begin();
            Verify(!HasPoint&&journey==1,"no wayfinding in other slot");
            StartRace();Recover(false);
            Verify(!raceOn,"fall clears timed run");
            Equip(1,true);hp[22]=0;Panel(Page.Party);Preview(22);Choose();
            Verify(page==Page.Party&&current!=22,"downed member not selectable");
            FreshParty();Panel(Page.Play);
        }
        void Routes()
        {
            // Two continuous runs with real acceleration, sliding, surfaces,
            // monsters, camera-relative input, stamina, pickups and timing.
            for(int pass=0;pass<2;pass++){
                Calm();ResetTrail();Guard();FreshParty();
                ResetPlace(Area.walk[0],Area.yaw);TickQA(4);
                if(pass==1){
                    if(!WalkTo(startLine,false)){Miss("timing pad reach");continue;}
                    TickQA(16);tapUse=true;TickQA(1);
                    if(!raceOn){
                        Miss($"start point {startLine} nearby={nearby?.id} action={goName}");
                        if(page!=Page.Play)Panel(Page.Play);
                        continue;
                    }
                }
                int count=Area.walk.Count;
                for(int j=pass==0?1:0;j<count;j++){
                    Vector3 place=Area.walk[j];
                    if(!WalkTo(place,true)){
                        Miss($"trail pass={pass} {j}/{count} goal={place} prior={Area.walk[Max(j-1,0)]}");break;
                    }
                }
                heldSprint=false;
                TickQA(20);
                if(pass==0&&Count<8)Miss("shells "+Count);
                if(pass==1&&(raceOn||book.trails[Zone]!=1))Miss($"finish at check={check}");
                Debug.Log($"TIDE QA course {Area.zone} {pass} collected={Count} best={book.bestTime[Zone]} gold={TimeGoal[Zone]*100}");
                Verify(page==Page.Play&&!loading,"stayed on walking route");
            }
            Calm();Guard();ResetTrail();FreshParty();ResetPlace(Area.spawn,Area.yaw);
        }
        bool WalkTo(Vector3 goal,bool running)
        {
            float initial=Range(goal,pos);
            int maxSteps=CeilToInt((initial/2.9f+2.3f)/Step);
            for(int k=0;k<maxSteps;k+=3){
                if(loading||page!=Page.Play||pos.y<goal.y-13)return false;
                Vector3 v=Flat(goal-pos);
                if(v.magnitude<(running?.62f:.32f))return Abs(goal.y-pos.y)<.86f;
                heldSprint=running&&v.magnitude>1.55f;
                camYaw=cameraYaw=Heading(v);
                TickQA(3,Vector2.up,false);
            }
            return false;
        }
        bool StandNear(Spot s,out Vector3 point)
        {
            Vector3 here=field.cast.Contact(s);
            for(int j=0;j<6;j++)for(int i=0;i<32;i++){
                point=here+Ahead(11.25f*i)*new[]{1.58f,1.06f,1.92f,.72f,2.12f,.12f}[j];
                if(!Ground(point,.58f,.93f,out float y))continue;
                point.y=y;
                if(!SafeEdge(point)||field.cast.Near(point)!=s)continue;
                return true;
            }
            point=here;return false;
        }
        void UseEverySite()
        {
            foreach(var s in Area.spots){
                if(Target(s)||s.type==Site.Wildlife||s.type==Site.Scenic&&string.IsNullOrEmpty(s.action))continue;
                Calm();ResetTrail();Guard();FreshParty();linger=0;
                if(!StandNear(s,out Vector3 foot)){Miss($"no approach {s.name} {s.id} {foot}");continue;}
                ResetPlace(foot,Heading(field.cast.Contact(s)-foot));
                TickQA(3);
                if(nearby!=s||goName.Length==0||nearFoe!=null){Miss($"use {s.id} near={nearby?.id} duel={nearFoe?.id}");continue;}
                tapUse=true;TickQA(1);
                Verify(book.met.Contains(s.id),"activate "+s.id);
                if(s.id==LensId[Zone])Verify(page==Page.Glass,"telescope");
                if(s.id==1936)Verify(page==Page.Map,"map folding");
                if(page!=Page.Play)Panel(Page.Play);
                visitCount++;
                if(s.type==Site.Whale){
                    Verify(!field.cast.Riding,"whale responds first");
                    Verify(field.cast.Verb(s)=="等鲸回应","whale acknowledgement");
                    TickQA(63,default,false);tapUse=true;TickQA(1);
                    Verify(!field.cast.Riding&&field.cast.Verb(s)=="等鲸回应","no premature boarding");
                    for(int j=0;j<120&&field.cast.Verb(s)=="等鲸回应";j++)TickQA(3,default,false);
                    Verify(field.cast.Verb(s)=="登上鲸背","whale offers boarding");
                    tapUse=true;TickQA(1);
                }
                if(s.type==Site.Boat||s.type==Site.Ride||s.type==Site.Current||s.type==Site.Whale||s.id==1862||s.id==1931){
                    if(!field.cast.Riding){Miss($"board {s.name}");continue;}
                    for(int j=0;j<CeilToInt(s.span*60+10)&&field.cast.Riding;j+=3){
                        TickQA(3,default,false);
                        Verify(!wings.Visible&&!GlidePrimed,"personal wings stowed on transport "+s.id);
                        if(j==RoundToInt(s.span*10)*3)Picture("ride-"+s.id,960,540);
                    }
                    rideCount++;
                    Verify(!field.cast.Riding&&grounded,"dismount "+s.id);
                    if(Occupied(pos)||!Ground(pos,.39f,.42f,out _))Miss($"ride landing {s.name}");
                    if(s.type==Site.Whale){
                        TickQA(25);tapUse=true;TickQA(1);
                        for(int j=0;j<120&&field.cast.Verb(s)=="等鲸回应";j++)TickQA(3,default,false);
                        tapUse=true;TickQA(1);Verify(field.cast.Riding,"whale second trip");
                        TickQA(370,default,false);tapUse=true;TickQA(1);
                        Verify(!field.cast.Riding&&grounded&&Range(pos,s.target)<.6f,"return whale to dock");
                        travelTests++;
                    }
                    if(s.type==Site.Boat||s.id==1862){
                        TickQA(18);tapUse=true;TickQA(1);
                        if(!field.cast.Riding){Miss("return ride "+s.id);continue;}
                        TickQA(33,default,false);tapJump=true;TickQA(1);
                        Verify(!field.cast.Riding&&grounded&&!Occupied(pos),"cancel transport "+s.id);
                        travelTests++;
                    }
                }
            }
            Debug.Log($"TIDE QA site totals {Area.zone} used={visitCount} boarded={rideCount} cancelled={travelTests}");
            Calm();ResetTrail();Guard();FreshParty();ResetPlace(Area.spawn,Area.yaw);
        }
    }
}
#endif
