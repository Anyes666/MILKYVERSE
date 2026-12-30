using System.Collections;
using UnityEngine;

namespace Milk.Tide
{
    public static class TideFields
    {
        public static TideLayout Create(Shore zone,Transform root)
        {
            var area = new TideLayout(zone,root);
            foreach(var phase in Draw(area)){}
            return area;
        }

        // Identical seeded generation in the player and the offline survey.
        // The caller chooses when to give a frame back to the exit button.
        internal static IEnumerable Draw(TideLayout area)
        {
            var art=new TideArt(area){LightStudy=area.zone.ToString()};
            IEnumerable garden=area.zone switch {
                Shore.Isles=>IslesGarden.Steps(area,art),
                Shore.City=>CityGarden.Steps(area,art),
                Shore.Sea=>SeaGarden.Steps(area,art),
                _=>null
            };
            if(garden!=null){
                foreach(var part in garden)yield return null;
            }else{
                foreach(var step in ValleyGround.BuildSteps(area,HomeValley.Offset))yield return step;
                // Defer camera submissions until the pier and east road finish planting.
                // Otherwise every new group of crowns rebuilds the entire woodland mesh.
                var forest=area.root.gameObject.AddComponent<ValleyProps>();
                forest.enabled=false;
                foreach(var step in forest.ReadSteps(area,HomeValley.Offset))yield return step;
                foreach(var step in PierGarden.BuildSteps(area,art))yield return step;
                foreach(var step in HomeValley.BuildSteps(area,art))yield return step;
                forest.enabled=true;
                foreach(var node in HillMarket.Steps(area))yield return null;
                foreach(var step in FrostLanding.Steps(area))yield return null;
                ValleyCamp.Build(area.root);
            }
            foreach(var batch in art.FinishSteps())yield return null;
        }
    }
}
