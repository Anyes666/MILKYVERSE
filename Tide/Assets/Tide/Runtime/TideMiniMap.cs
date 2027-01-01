using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        // All coordinates are relative to the safe area. The exit owns the
        // first row in other worlds, including large-density mobile layouts.
        Rect MiniBox {
            get {
                float top=Inside?exitY+exitHeight+15:24;
                float side=TrialActive||InBattle?132:Inside?154:166;
                if(TrialActive)side=Clamp(H-top-480,102,side);
                return Box(24,top,side,side);
            }
        }
        float PracticeTop=>MiniBox.yMax+15;
        bool CanFollow=>tracked&&!InBattle&&!field.cast.Riding&&!TrialActive;
        Rect DistrictBox=>Box(Inside?exitEdge+14:MiniBox.xMax+13,23,201,62);
        Rect FollowBox=>Box(MiniBox.xMax+15,Max(96,MiniBox.y+7),157,51);
        Rect DistanceBox=>Box(FollowBox.x,CanFollow||hudEditing?FollowBox.yMax+6:FollowBox.y,199,34);
        readonly Vector2[] miniDots=new Vector2[6];
        int miniCount;
        Texture2D miniRim;
        Material chartMask;

        // A transparent annulus lets the user lower opacity without stacking
        // several opaque gold discs underneath translucent terrain.
        Texture2D CompassRim()
        {
            if(miniRim)return miniRim;
            const int side=384;
            miniRim=new Texture2D(side,side,TextureFormat.RGBA32,true){
                name="海图 · 罗盘刻度",wrapMode=TextureWrapMode.Clamp
            };
            (hub??field).root.GetComponent<TideArtLease>().Keep(miniRim);
            var data=miniRim.GetPixelData<Color32>(0);
            for(int y=0;y<side;y++)for(int x=0;x<side;x++){
                float dx=(x+.5f-side*.5f)*(178f/side),dy=(y+.5f-side*.5f)*(178f/side);
                float d2=dx*dx+dy*dy;
                int i=y*side+x;
                data[i]=default;
                if(d2<75*75||d2>89*89)continue;
                float d=Sqrt(d2);
                float phase=Atan2(dy,dx)*(12/PI);
                int tick=RoundToInt(phase);
                bool axis=tick%6==0;
                float edge=Abs(phase-tick)*d*(PI/12);
                Color gold=Color.Lerp(Honey,Milk,.39f+.33f*dy/89);
                if(d>=82&&d<88.5f)data[i]=Dark(.89f);
                if(Abs(d-83)<.56f||Abs(d-86.65f)<.87f)data[i]=gold;
                if(d>=(axis?75:tick%3==0?78:80)&&d<83&&edge<(axis?1.3f:.78f))
                    data[i]=axis?Milk:gold;
            }
            miniRim.Apply(true,true);
            return miniRim;
        }

        void MiniDot(TideChart.View view,Rect box,Vector3 point,Color tint,float size=4)
        {
            if(miniCount==miniDots.Length)return;
            var p=view.Place(point,box);
            float d2=(p-box.center).sqrMagnitude,limit=box.width*.5f-size-4;
            if(d2>limit*limit||d2<14*14)return;
            if((p-MiniNorth(box)).sqrMagnitude<(size+14)*(size+14))return;
            for(int i=0;i<miniCount;i++)if((p-miniDots[i]).sqrMagnitude<12*12)return;
            miniDots[miniCount++]=p;
            SpotDot(p,size+1.6f,Night);SpotDot(p,size,tint);
        }
        void MiniSites(TideChart.View view,Rect box)
        {
            if(!Inside){
                foreach(var gateAt in TideLayout.Gates)MiniDot(view,box,gateAt,Honey,6);
                MiniDot(view,box,TableCenter,Honey,6);
                if(closest!=null)MiniDot(view,box,closest.Point,Milk);
                foreach(var p in Ridge.Stops)MiniDot(view,box,p,Milk);
                if(Area.valley&&pos.x< -110){
                    foreach(var s in Area.valley.data.sites){
                        MiniDot(view,box,s.Point,s.kind=="story"?Honey:Milk);
                        if(miniCount==miniDots.Length)return;
                    }
                }
            }else if(trialPorch){
                foreach(var p in trialPads)MiniDot(view,box,p,Honey);
            }
            foreach(var s in Area.spots){
                if(miniCount==miniDots.Length)return;
                if(Target(s)||s.type==Site.Wildlife||s.type==Site.Scenic&&string.IsNullOrEmpty(s.action))continue;
                MiniDot(view,box,field.cast.Contact(s),s.type==Site.Whale?Honey:Milk);
            }
        }
        void MiniMap()
        {
            if(drawing==null&&!chartMask){
                var shader=Resources.Load<Shader>("HudArt/ChartDisc");
                if(shader&&shader.isSupported)chartMask=new Material(shader);
            }
            using(HudPart(HudId.Map,MiniBox)){
                MiniCompass(MiniBox);
            }
            using(HudPart(HudId.Region,DistrictBox)){
                var tab=DistrictBox;
                float x=tab.x+39;
                Glyph(tab.x+16,tab.center.y+1,29,"map",Dark(.84f));
                Glyph(tab.x+16,tab.center.y-1,29,"map",Milk);
                Left(x,tab.y+17,Region[Zone],21,Milk,true);
                ColorRect(Box(x,tab.y+32,91,1.3f),Alpha(Honey,.84f));
                string local=TrialActive?"练习场":LocalName;
                Left(x,tab.y+47,local,Min(16,100f/Max(1,local.Length)),Milk,true);
                ColorRect(Mid(tab.xMax-29,tab.center.y,56,29),Dark(.55f),14);
                Glyph(tab.xMax-41,tab.center.y,23,"star",Honey);
                Center(tab.xMax-18,tab.center.y,Count.ToString(),18,Honey,true);
                Hot(tab,Key.Map);
            }
            if(CanFollow||hudEditing){
                using(HudPart(HudId.Follow,FollowBox)){
                    Button(FollowBox,(thumb?"":"T  ")+(autoRun?"停止":"跟路"),Key.GuideRun,0,"flag",autoRun,19);
                }
            }
            if(!hudEditing&&(!HasPoint||TrialActive||InBattle))return;
            using(HudPart(HudId.Distance,DistanceBox)){
                var dest=raceOn?Checkpoint:mark;
                float dy=dest.y-pos.y;
                string vertical=Abs(dy)<2?"":dy>0?" · 上方":" · 下方";
                string label=hudEditing&&!HasPoint?"终点 128 m":
                    (raceOn?"赛点":"终点")+" "+CeilToInt(Range(dest,pos))+" m"+vertical;
                ColorRect(DistanceBox,Dark(.75f),17);
                Txt(DistanceBox,label,16,Honey);
            }
        }
        static Vector2 MiniNorth(Rect box)=>new Vector2(box.center.x,box.y+7);
        void MiniCompass(Rect box)
        {
            float reach=TrialActive?28:field.cast.Riding?118:Inside?64:86;
            var view=new TideChart.View(pos,reach);
            var c=box.center;
            float radius=box.width*.5f;
            var north=MiniNorth(box);
            SpotDot(c,radius,Dark(.97f));
            miniCount=0;
            if(TrialActive&&trial.room!=null)trial.room.MapDeck(view,box);
            else{
                field.chart.Paint(Px(HudRect(box)),drawing,view,HudTint(Snow),false,chartMask);
                MapTrails(box,view,true);
                MiniSites(view,box);
            }
            FadeArea(Wide(box,box.width*(6f/166)),CompassRim(),Snow);
            if(HasPoint&&!TrialActive){
                Vector3 goal=raceOn?Checkpoint:mark;
                var to=view.Place(goal,box)-c;
                float extent=to.magnitude;
                if(extent>0.05f){
                    float limit=radius-13;
                    // Let a marker slide around the north badge without
                    // jumping between fixed offsets or losing its bearing.
                    float along=Vector2.Dot(north-c,to/extent);
                    float chord=23*23-(north-c).sqrMagnitude+along*along;
                    if(along>0&&chord>0)limit=Min(limit,along-Sqrt(chord));
                    var p=c+to*Min(1,limit/extent);
                    if((p-c).sqrMagnitude<23*23){
                        p=c+to.normalized*18;
                        SpotDot(p,5,Night);SpotDot(p,3.5f,Honey);
                    }else{
                        SpotDot(p,11,Night);
                        if(extent>limit)Glyph(p.x,p.y,22,"compass",Honey,Heading(goal-pos)-40);
                        else Glyph(p.x,p.y,21,"flag",Honey);
                    }
                }
            }
            // The thin sight line shows the camera, independently of the
            // character's heading while strafing or turning the camera.
            Vector2 sight=new Vector2(Sin(camYaw*Deg2Rad),-Cos(camYaw*Deg2Rad));
            Line(c+sight*12,c+sight*23,4,Night);Line(c+sight*12,c+sight*23,2,Milk);
            SpotDot(c,13,Night);Glyph(c.x,c.y,30,"compass",Milk,yaw-40);
            SpotDot(north,11.8f,Honey);SpotDot(north,10.5f,Night);
            Center(north.x,north.y,"北",15,Milk);
            Hot(Wide(box,5),Key.Map);
        }

        // Practice courses stand above the shore. Project the current
        // walkable deck and live interactables instead of the streets below.
        sealed partial class TrialRoom
        {
            public void MapDeck(TideChart.View view,Rect box)
            {
                void Surface(float half,float south,float north,Color tint)
                {
                    var a=view.Place(home+P(-half,north),box);
                    var b=view.Place(home+P(half,south),box);
                    var dst=Rect.MinMaxRect(Max(a.x,box.x),Max(a.y,box.y),
                        Min(b.x,box.xMax),Min(b.y,box.yMax));
                    if(dst.width<=0||dst.height<=0)return;
                    TideChart.DiscLayer(g.Px(g.HudRect(box)),g.drawing,g.Px(g.HudRect(dst)),
                        Texture2D.whiteTexture,new Rect(0,0,1,1),g.HudTint(tint),g.chartMask);
                }
                Surface(2.18f,run.stage==run.first?g.Area.spawn.z+3.86f-home.z:-10,0,Brass);
                if(level>=14&&level<=16){
                    Surface(7.5f,0,3,Teal);Surface(7.5f,13.88f,16,Teal);
                }else Surface(7.5f,0,16,Teal);
                if(onboard)g.MiniDot(view,box,home+Buoy(made),Honey,6);
                for(int i=0;i<stops.Length;i++){
                    var s=stops[i];
                    if(s==null||s.used||!s.model||!s.model.gameObject.activeSelf)continue;
                    g.MiniDot(view,box,home+s.p,i==Reset?Salmon:Milk);
                }
            }
        }
    }
}
