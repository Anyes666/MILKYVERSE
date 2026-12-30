using UnityEngine;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        float positionDelay;
        static bool ValidHome(Vector3 point)=>point.sqrMagnitude<1600*1600;
        static bool Landing(Vector3 p,out Vector3 safe)
        {
            safe=p;
            if(!ValidHome(p)||!Ground(p,.8f,1.4f,out safe.y))return false;
            return SafeEdge(safe);
        }
        Vector3 GateLanding(int door)
        {
            var origin=TideLayout.Gates[door]-Vector3.forward*4.2f;
            if(Landing(origin,out var safe))return safe;
            // Revalidate on the *active* home field, always south of the gate.
            for(int ring=1;ring<=6;ring++)for(int n=0;n<16;n++){
                var site=origin+Ahead(n*22.5f)*(ring*.55f);
                if(site.z<=origin.z+1.4f&&Landing(site,out safe))return safe;
            }
            foreach(var point in hub.layout.walk)if(point.z<11&&Landing(point,out safe))return safe;
            return hub.layout.spawn;
        }
        Vector3 SavedSpot(TideLayout layout)
        {
            return book.inValley&&Landing(book.safeSpot,out var safe)?safe:layout.spawn;
        }
        Vector3 ReturnSpot(TideLayout layout)
        {
            if(ReturningPosition(journey,out var p)){
                if(Landing(p+HomeValley.Offset,out var safe))return safe;
                for(int ring=1;ring<=4;ring++)for(int i=0;i<12;i++){
                    var t=p+Ahead(i*30)*(.42f*ring);
                    if(Landing(HomeValley.Point(t.x,t.z),out safe))return safe;
                }
            }
            return book.inValley?SavedSpot(layout):new Vector3(0,0,-21);
        }
        bool RecordHome(int doorway=-1,bool exact=false)
        {
            if(!saveAllowed||loading||west||Inside||field==null||field!=hub||page==Page.Title)return false;
            var p=doorway<0?lastSafe:GateLanding(doorway);
            if(!Landing(p,out var safe)||doorway>=0&&Range(p,TideLayout.Gates[doorway])>9)return false;
            // Coalesce nearby autosaves, but keep the last stable foothold on a handoff.
            if(book.inValley&&!exact&&(book.safeSpot-safe).sqrMagnitude<(doorway<0?1:.001f)&&tracked==book.guide&&
               (!tracked||(book.destination==mark&&book.waypoint==pin)))return true;
            book.inValley=true;book.safeSpot=safe;book.guide=tracked;
            book.destination=mark;book.waypoint=pin;Remember();return true;
        }
        void RestoreGuide()
        {
            tracked=book.guide&&ValidHome(book.destination)&&!string.IsNullOrEmpty(book.waypoint)&&book.waypoint.Length<=80;
            if(tracked){mark=book.destination;pin=book.waypoint;}
        }
    }
}
