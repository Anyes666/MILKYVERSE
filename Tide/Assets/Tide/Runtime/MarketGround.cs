using System.Collections;
using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public sealed partial class TideArt
    {
        internal void Parapet(Vector3 p,Vector3 q,float width,float rise)
        {
            var d=q-p;
            var rot=Quaternion.LookRotation(d,Vector3.up);
            float c=Vector3.Dot(rot*Vector3.up,Vector3.up);
            Collision((p+q)*.5f+Vector3.up*((rise-.25f)*.5f),
                new Vector3(width,(rise+.25f)*c,d.magnitude+.35f),rot,9);
        }
    }

    // Continuation of two side rails on the coast. Positions are local to the
    // original port, never converted into old-valley addresses or journal IDs.
    internal sealed partial class HillMarket
    {
        internal const float West=7.35f, East=12.60f, North=-72, South=-105, Left=-37, Right=18;
        internal const string Place="东岭南坡";
        static Vector3 U=>Vector3.up;
        static Vector3 X=>Vector3.right;
        static Vector3 Z=>Vector3.forward;
        internal static Vector3 P(float x,float y,float z)=>new Vector3(x,y,z);
        internal static float Rise(float x)=>West+Clamp(x+15,0,15)*.35f;
        internal static Vector3 G(float x,float z)=>P(x,Rise(x),z);
        static Vector3 Y(float h)=>U*h;
        static readonly Color Log=C("683e35"), Pale=C("ecc28c"), Ebony=C("43333a"),
            Timber=C("ac6953"), Rust=C("ac4931"), Tea=C("35695f"), Glaze=C("316571"),
            Ivory=C("f1dfbb"), Carbon=C("3b414d"), Moss=C("6f934d"), Lime=C("a9bd60"),
            Brass=C("dda24a"), Sand=C("debb88"), Grout=C("867361"), Rock=C("74746c"),
            Pergola=C("516264");
        internal static Vector3 Bake=>G(-26,-86);
        internal static Vector3 Study=>G(9,-96.5f);
        internal static readonly Vector3 WestDoor=G(-18.08f,North),EastDoor=G(5.4f,North);
        internal static readonly Vector3 Turn=P(5.4f,0,-43);
        internal static readonly Vector3[] WestWay={
            P(-18.5f,.80f,-54.50f),P(-18.08f,.80f,-58.20f),WestDoor,G(-18.08f,-78.92f),
            G(-18.08f,-96.5f),G(-26,-96.5f),G(-26,-98),G(-26,-86),G(-26,-75),G(-18.08f,-75)};
        internal static readonly Vector3[] EastWay={
            P(0,0,-43),Turn,EastDoor,G(5.4f,-79),G(9,-84),G(9,-96.5f)};
        internal static readonly Vector3[] Flowers={G(-18.08f,-79),G(-12,-79),G(-6.5f,-78.4f),G(0,-79),G(5.4f,-79)};
        internal static readonly Vector3[] Roots={G(-18.08f,-96.5f),G(-12,-96.5f),G(-7,-96),G(0,-96.5f),G(3,-96.5f),G(9,-96.5f)};

        internal static bool Here(Vector3 p)=>
            (p.z< -71.45f&&p.z> -107&&p.x> -38&&p.x<19)||
            (p.z< -56.4f&&p.z>=-72&&Abs(p.x+18.08f)<2.92f)||
            (p.z< -40.1f&&p.z>=-72&&p.x>=2.18f&&p.x<7.90f);

        internal static bool SideRail(TideArt a,int i,int sign,Vector3 p,Vector3 q,Vector3 side)
        {
            if(sign!=1||(i!=8&&i!=10))return false;
            var shift=side*2.42f;
            var mid=(p+q)*.5f+shift;
            var edge=(q-p).normalized*(i==8?2.26f:2.15f);
            // Join the outside of the three mitres. The original planks
            // end on square caps and the two offset rails do not meet there.
            const float r=2.42f;
            Vector3 Side(Vector3 v)=>Vector3.Cross(U,v).normalized*r;
            if(i==8){
                Rail(a,p+Side(p-P(-53,1,-51)),p+shift,false,true);
                Rail(a,q+shift,q+Side(P(0,0,-47)-q),false,true);
            }else Rail(a,p+Side(p-P(-10,.6f,-53)),p+shift,false,true);
            Rail(a,p+shift,mid-edge,false,true);
            Rail(a,mid+edge,q+shift,false,true);
            return true;
        }

        readonly TideArt art;
        readonly TideLayout area;
        HillMarket(TideLayout owner,TideArt painter){area=owner;art=painter;}

        internal static IEnumerable Steps(TideLayout owner)
        {
            // Give the new slope its own contact atlas, retaining the original
            // pixel density and the valley field on every existing surface.
            var painter=new TideArt(owner){LightStudy="Market",AtlasOffset=.838f,WalkingPool=true};
            var h=new HillMarket(owner,painter);
            h.Decks();yield return null;
            h.Headland();yield return null;
            h.Cobbles();yield return null;
            h.Yard();yield return null;
            h.Orchard();yield return null;
            h.Grove();h.Veranda();yield return null;
            h.TimberGate();yield return null;
            TerraceTrails.Build(painter);yield return null;
            BakehouseShell.Build(painter,Bake);yield return null;
            OvenCounter.Build(painter,Bake);yield return null;
            MatStudy.Build(painter,Study);yield return null;
            WindowAlcove.Build(painter,Alcove);yield return null;
            SunPantry.Build(painter,Pantry);yield return null;
            SkylightStudio.Build(painter,Studio);yield return null;
            h.Props();yield return null;
            h.Oven();h.Book();h.Reset();yield return null;
            foreach(var step in painter.FinishSteps())yield return null;
            owner.market=h;
        }

        static void Rail(TideArt a,Vector3 p,Vector3 q,bool shine=false,bool stub=false)
        {
            var d=q-p;
            float len=d.magnitude;
            if(len<.04f)return;
            int n=Max(1,CeilToInt(len/3.06f));
            float rise=stub?1.26f:1.51f;
            a.Beam(p+Y(.16f),q+Y(.16f),.23f,.24f,Ebony);
            a.Beam(p+Y(rise-.18f),q+Y(rise-.18f),.14f,.14f,Tea);
            a.Beam(p+Y(rise-.10f),q+Y(rise-.10f),.153f,.041f,Pale);
            a.Parapet(p,q,.22f,1.78f);
            if(stub)a.Beam(p+Y(1.34f),q+Y(1.34f),.097f,.082f,Tea);
            for(int j=0;j<=n;j++){
                var u=p+d*(j/(float)n);
                a.Rod(u-Y(.28f),u+Y(rise),.125f,.099f,Log,7);
                a.Rod(u+Y(rise-.19f),u+Y(rise-.12f),.137f,.124f,Brass,7);
                a.Rod(u+Y(rise-.061f),u+Y(rise+.072f),.167f,.087f,Glaze,7);
                if(shine&&j%3==0){
                    a.Rod(u+Y(rise+.06f),u+Y(rise+.39f),.132f,.114f,Ivory,7);
                    a.Rod(u+Y(rise+.39f),u+Y(rise+.47f),.206f,.04f,Tea,7);
                    a.Glow(u+Y(rise+.22f),.37f,Pale);
                }
                if(j==n||stub)continue;
                var v=p+d*((j+1f)/n);
                var m=(u+v)*.5f+Y(.38f);
                a.Beam(u+Y(1.04f),m,.072f,.069f,Timber);
                a.Beam(m,v+Y(1.04f),.072f,.069f,Timber);
                a.Beam(m,m+Y(.87f),.072f,.068f,Tea);
            }
        }

        void Approach(Vector3 from,Vector3 to,float span)
        {
            var d=to-from;
            var rot=Quaternion.LookRotation(d,U);
            var side=rot*X;
            var up=rot*U;
            int n=CeilToInt(d.magnitude/.44f);
            art.Path(from,to,span,.39f,Ebony);
            for(int k=0;k<n;k++){
                var v=from+d*((k+.5f)/n);
                var tone=Color.Lerp(Timber,Pale,.36f+.22f*Sin(k*7.63f)+.08f*Sin(k*2.28f));
                art.Cube(v-up*.018f,P(span-.018f,.066f,d.magnitude/n-.012f),rot,tone);
                if(k%5==0){
                    art.Cube(v+up*.017f,P(span-.09f,.009f,.087f),rot,Tea);
                    for(int sign=-1;sign<=1;sign+=2){
                        var rivet=v+side*(sign*(span*.5f-.36f))+up*.021f;
                        art.Rod(rivet,rivet+up*.013f,.045f,.037f,Brass,6);
                    }
                }
            }
            for(int sign=-1;sign<=1;sign+=2){
                var shift=sign*side*(span*.5f-.094f);
                Rail(art,from+shift,to+shift,true);
                art.Beam(from+shift-Y(.39f),to+shift-Y(.39f),.32f,.42f,Log);
                for(int k=0;k<n;k+=12){
                    var u=from+shift+d*((k+.7f)/n);
                    art.Rod(P(u.x,-12.8f,u.z),u-Y(.16f),.315f,.208f,Log,7);
                    art.Rod(u-Y(1.44f),u-Y(1.31f),.275f,.257f,Glaze,7);
                    art.Beam(u-Y(2.56f),u-Y(.6f)-shift*.67f,.19f,.23f,Timber);
                    if(k+7<n)art.Beam(u-Y(3.1f),u-Y(.52f)+d*(7f/n),.24f,.25f,Log);
                }
            }
        }

        void Decks()
        {
            // The first side opening sits on a 2.32% slope. Bridge the offset
            // with a level landing. The opposite landing folds around a tree.
            float hx=-18.08f;
            art.Floor(P(hx,.806f,-57.20f),new Vector2(4.42f,2.035f),.34f,Timber);
            for(int sign=-1;sign<=1;sign+=2){
                float x=hx+2.116f*sign;
                var p=P(x,.8f-sign*.052f,-56.88f+sign*.373f);
                Rail(art,p,P(x,.806f,-58.20f),false,true);
            }
            Approach(P(hx,.806f,-58.20f),WestDoor,4.42f);
            art.Floor(P(4.885f,0,-43),new Vector2(5.48f,4.42f),.39f,Timber);
            Rail(art,P(2.41f,0,-40.884f),P(7.516f,0,-40.884f));
            Rail(art,P(7.516f,0,-40.884f),P(7.516f,0,-45.207f),true);
            Rail(art,P(2.41f,0,-45.116f),P(3.284f,0,-45.206f),false,true);
            for(int k=0;k<12;k++)
                art.Box(P(2.66f+.424f*k,-.032f,-43),P(.408f,.088f,4.36f),Color.Lerp(Pale,Timber,.33f+.24f*Sin(k)));
            Approach(P(5.4f,0,-45.205f),EastDoor,4.42f);
            art.Floor(P(-26,West,-88.50f),new Vector2(22,33.008f),.38f,Grout);
            art.Path(P(-15,West,-88.5f),P(0,East,-88.5f),33,.34f,Moss);
            art.Floor(P(9,East,-88.50f),new Vector2(18,33.008f),.36f,Sand);
            void Edge(float x0,float z0,float x1,float z1)=>Rail(art,G(x0,z0),G(x1,z1),false);
            Edge(Left+.14f,South+.14f,Left+.14f,North-.14f);
            Edge(Left+.14f,North-.14f,hx-2.116f,North-.14f);
            Edge(hx+2.116f,North-.14f,-15,North-.14f);
            Edge(-15,North-.14f,0,North-.14f);
            Edge(0,North-.14f,3.284f,North-.14f);
            Edge(7.516f,North-.14f,Right-.14f,North-.14f);
            Edge(Right-.14f,North-.14f,Right-.14f,South+.14f);
            Edge(Right-.14f,South+.14f,0,South+.14f);
            Edge(0,South+.14f,-15,South+.14f);
            Edge(-15,South+.14f,Left+.14f,South+.14f);
        }
    }
}
