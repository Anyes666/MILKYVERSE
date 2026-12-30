using System.Collections;
using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    // The two ramps join existing ground at the rim of the moon lake.
    // Coordinates are old-valley metres. Only the point factories apply the offset.
    internal sealed partial class FrostLanding
    {
        internal const string Place="玄月雪栈";
        internal const float Deck=28,SouthX=.4f,EastX=65.1f,EastHalf=1.39f,Shoulder=37.5f;
        internal static Vector3 P(float x,float y,float z)=>new Vector3(x,y,z);
        internal static Vector3 Y(float y)=>Vector3.up*y;
        internal static Vector3 G(float x,float z)=>HomeValley.Offset+P(x,Deck,z);
        internal static Vector3 Ramp(float x,float z,float top)=>G(x,z)+Y(top-Deck);
        internal static Vector3 South=>Ramp(SouthX,468,11.95f);
        internal static Vector3 Landing=>Ramp(EastX,540,24.177f);
        internal static Vector3 Crescent=>G(-47,550.35f);
        internal static Vector3 Stone=>G(-32,570);
        internal static Vector3 Canvas=>G(-13,567.3f);
        internal static Vector3 Maple=>G(0,549.25f);
        internal static Vector3 Cedar=>G(18,550.4f);
        internal static Vector3 Pine=>G(-21,548.5f);
        internal static readonly Vector3[] Front={
            South,G(SouthX,498),G(SouthX,521),G(SouthX,540)};
        internal static readonly Vector3[] Back={
            Landing,G(EastX,555.5f),G(EastX,558.5f),G(Shoulder,558.5f),G(Shoulder,540),
            G(18,540),G(9.4f,540),G(SouthX,540),G(-9.25f,540),G(-16.75f,540),
            G(-21,540),G(-32,540),G(-47,540)};
        internal static readonly Vector3[] Gallery={
            G(-32,540),G(-32,558.5f),G(-16.75f,558.5f),G(-9.25f,558.5f),G(0,558.5f),
            G(9.4f,558.5f),G(9.4f,540)};
        static readonly Color Wal=C("74403a"),Ink=C("453445"),Ebon=C("342c39"),Copper=C("b7583f"),
            Gilt=C("efb64b"),Blue=C("396575"),Sea=C("3a8580"),Ice=C("b6d8eb"),
            Snow=C("eff4f0"),Candle=C("ffe7a1"),Bone=C("eee1bd"),Ochre=C("cc8d54"),
            Spruce=C("296255"),Pale=C("91c3ac"),Scarlet=C("d7473c");
        readonly TideArt art;
        readonly TideLayout area;
        FrostLanding(TideLayout w,TideArt kit){art=kit;area=w;}
        internal static IEnumerable Steps(TideLayout w)
        {
            // Independent wash field, same texels/metre as the original port.
            var a=new TideArt(w){LightStudy="Frost",AtlasAcross=3.55f,AtlasOffset=-1.09f};
            var h=new FrostLanding(w,a);
            h.Approach();yield return null;
            h.Framework();yield return null;
            h.Balusters();yield return null;
            h.SnowTree();yield return null;
            h.Locomotive();yield return null;
            h.Carriage();yield return null;
            MapleTable.Build(a,Maple);yield return null;
            CedarAtlas.Build(a,Cedar);yield return null;
            CanvasLodge.Build(a,Canvas);yield return null;
            CrescentHouse.Build(a,Crescent);yield return null;
            LimestoneInn.Build(a,Stone);yield return null;
            h.Props();h.Reset();yield return null;
            foreach(var step in a.FinishSteps())yield return null;
            w.frost=h;
        }

        // The lake bed and the top of the lake are still the original terrain.
        // Only floor regions and the two sloping approaches belong to the new route.
        internal static float Surface(float x,float z)
        {
            if(Abs(x-SouthX)<2.65f&&z>=467.5f&&z<537.92f)
                return Lerp(11.95f,Deck,(z-468)/30);
            if(Abs(x-EastX)<EastHalf+.27f&&z>=539.55f&&z<556.5f)
                return Lerp(24.177f,Deck,(z-540)/15.5f);
            if(x> -56.4f&&x<EastX+2.15f&&z>530.65f&&z<579.86f)
                foreach(var w in Wharves)
                    if(x>=w.l-.27f&&x<=w.r+.27f&&z>=w.s-.27f&&z<=w.n+.27f)return Deck;
            return float.NegativeInfinity;
        }
        internal static float ExpectedFooting(Vector3 probe,Vector3 safe)
        {
            var v=probe-HomeValley.Offset;
            float y=Surface(v.x,v.z);
            return y>0?y+HomeValley.Offset.y:safe.y;
        }
        internal static bool Here(Vector3 point)
        {
            var v=point-HomeValley.Offset;
            float floor=Surface(v.x,v.z);
            return floor>0&&v.y>=floor-.62f&&v.y<floor+11.5f;
        }
    }
}
