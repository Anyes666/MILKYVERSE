using UnityEngine;
using static UnityEngine.Mathf;
namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        TideNavigation frostGrid;
        bool LakePath(Vector3 from,Vector3 to)
        {
            bool a=FrostLanding.Here(from),b=FrostLanding.Here(to);
            if(!a&&!b)return valleyGrid.Plan(from,to,guideLine);
            // Only sample original metres reached by the new boardwalk.
            // The independently loaded 1.0 route graph remains immutable.
            if(frostGrid==null)frostGrid=new TideNavigation(null,false,true);
            if(a&&b)return frostGrid.Plan(from,to,guideLine);
            var foot=a?to:from;
            var target=a?from:to;
            var s=FrostLanding.South;var e=FrostLanding.Landing;
            float Cost(Vector3 p)=>Range(foot,p)+Range(p,target);
            bool west=Cost(s)<=Cost(e);
            int n=guideLine.Count;
            for(int k=0;k<2;k++){
                var gate=(k==0)==west?s:e;
                // Use a short straight approach. The immutable atlas may
                // otherwise arrive sideways against the outside of a new post.
                var toe=gate==s?HomeValley.Point(.4f,464.2f):HomeValley.Point(FrostLanding.EastX,536.7f);
                bool first=a?frostGrid.Plan(from,gate,guideLine):valleyGrid.Plan(from,toe,guideLine);
                bool ok=false;
                if(first){
                    var left=a?gate:toe;var right=a?toe:gate;
                    for(int j=1;j<=5;j++)guideLine.Add(Vector3.Lerp(left,right,.2f*j));
                    ok=a?valleyGrid.Plan(toe,to,guideLine):frostGrid.Plan(gate,to,guideLine);
                }
#if UNITY_EDITOR
                if(Checking&&!ok)Debug.Log($"TIDE FROST link rejected from={from:F2} to={to:F2} at={gate:F2} out={a} leg1={first}");
#endif
                if(ok)return true;
                guideLine.RemoveRange(n,guideLine.Count-n);
            }
            return false;
        }
    }
}