using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    // All points are relative to the zone. The caller owns the level walk surface
    // beneath the planks and the two open thresholds.
    internal static class BakehouseShell
    {
        static readonly Color Lime=C("ffebc5"), Stone=C("dac49e"), Sand=C("f1dab1");
        static readonly Color Walnut=C("653e35"), Oak=C("935b3e"), Honey=C("cc8b54");
        static readonly Color Ink=C("483035"), Brass=C("eab768"), Copper=C("467572");
        static readonly Color Clay=C("b34e37"), Fired=C("dd7649"), Bed=C("783a35");
        static Vector3 V(float x,float y,float z) => new Vector3(x,y,z);
        static Vector3 Y(float y) => new Vector3(0,y,0);
        static Vector3 Z(float z) => new Vector3(0,0,z);

        internal static void Build(TideArt a, Vector3 origin)
        {
            Boards(a,origin);
            for(int s=-1;s<=1;s+=2)
            {
                Side(a,origin,s);
                End(a,origin,s);
                Roof(a,origin,s);
            }
            Framing(a,origin);
            Ridge(a,origin);
            Flue(a,origin+V(4.04f,0,3.8f));
        }

        static void Boards(TideArt a,Vector3 p)
        {
            var dark=C("a96b48");
            var pale=C("cb9160");
            a.Box(p+Y(-.015f),V(9.5f,.046f,15.5f),Walnut);
            const float width=9.5f/32;
            for(int i=0;i<32;i++)
            {
                float x=-4.75f+(i+.5f)*width;
                float start=-7.75f;
                for(int j=0;start<7.75f;j++)
                {
                    float end=Min(7.75f,start+(j==0?.82f+.83f*((i*3)%4):3.52f));
                    Color wood=Color.Lerp(dark,pale,((17*i+13*j+i*j)%23)/22f);
                    a.Box(p+V(x,.005f,(start+end)*.5f),V(width-.006f,.018f,end-start-.009f),wood);
                    start=end;
                }
            }
            for(int s=-1;s<=1;s+=2)
            {
                a.Box(p+Z(s*7.97f),V(3.8f,.028f,.44f),Oak);
                a.Box(p+V(0,.012f,s*8.055f),V(3.79f,.009f,.045f),Brass);
            }
        }

        // Horizontal axis crossed with up gives the outward normal.
        // Depth zero is the centre of the masonry.
        static void Opening(TideArt a,Vector3 p,Vector3 normal,float half,float baseY,float wallTop,
            float sill,float spring,float radius,float rise,bool door=false,bool loft=false)
        {
            var axis=Vector3.Cross(Vector3.up,normal);
            Vector3 At(float x,float y,float d=0) => p+axis*x+Y(y)+normal*d;
            void Box(float x,float bottom,float top,float width,float depth,Color color,float d=0)
            {
                var size=normal.x==0?V(width,top-bottom,depth):V(depth,top-bottom,width);
                a.Box(At(x,(bottom+top)*.5f,d),size,color);
            }
            float rim=door?.28f:.14f, outer=radius+rim;
            if(!door)Box(0,baseY,sill,2*outer,.25f,Lime);
            for(int s=-1;s<=1;s+=2)
            {
                Box(s*(half+outer)*.5f,baseY,wallTop,half-outer,.25f,Lime);
                Box(s*(radius+rim*.5f),sill,spring,rim,.39f,Walnut);
                Box(s*(radius+.035f),sill,spring,.048f,.415f,Oak);
                Box(s*(radius+rim*.5f+(door?.045f:0)),spring-.075f,spring+.04f,rim+.09f,.455f,door?Sand:Honey);
                if(door)
                {
                    for(int j=0;j<7;j++)
                        Box(s*(radius+.16f),j*spring/7,(j+1)*spring/7-.009f,.30f,.22f,
                            j%3==0?Sand:Stone,.219f+.008f*(j%3));
                    Box(s*(radius+.197f),0,.43f,.35f,.56f,Stone,.075f);
                }
            }

            // Each arch is a solid curved reveal through the wall. The four
            // longitudinal faces of each segment meet the next at its seam.
            const int steps=12;
            Vector3 Arc(int k,float extra)
            {
                float t=PI*(k/(float)steps-.5f);
                return At((radius+extra)*Sin(t),spring+(rise+extra)*Cos(t));
            }
            void Band(Vector3 l,Vector3 r,Vector3 u,Vector3 v,float inside,float outside,Color c)
            {
                var front=normal*outside;
                var back=normal*inside;
                a.Quad(l+front,r+front,u+front,v+front,c);
                a.Quad(v+back,u+back,r+back,l+back,c);
                a.Quad(l+back,r+back,r+front,l+front,c);
                a.Quad(v+front,u+front,u+back,v+back,c);
            }
            for(int k=0;k<steps;k++)
            {
                var l=Arc(k,0); var r=Arc(k+1,0);
                var u=Arc(k+1,rim); var v=Arc(k,rim);
                var vl=v+Y(wallTop-(v.y-p.y));
                var ur=u+Y(wallTop-(u.y-p.y));
                var off=normal*.125f;
                a.Quad(v+off,u+off,ur+off,vl+off,Lime);
                a.Quad(vl-off,ur-off,u-off,v-off,Lime);
                Band(l,r,u,v,-.195f,.195f,Walnut);
                if(door)
                    Band(Arc(k,.01f),Arc(k+1,.01f),Arc(k+1,.31f),Arc(k,.31f),.17f,.335f,k%3==0?Sand:Stone);
                else
                    Band(Arc(k,.011f),Arc(k+1,.011f),Arc(k+1,.059f),Arc(k,.059f),-.207f,.207f,Oak);
            }
            if(door)
            {
                Box(0,spring+rise-.057f,spring+rise+.364f,.34f,.27f,Sand,.278f);
                return;
            }

            // Clear air between real rails gives parallax and casts a lattice
            // shadow through the opening without alpha sorting on mobile.
            Box(0,sill-.14f,sill,2*outer+.30f,.59f,Oak,.054f);
            Box(0,sill-.048f,sill+.016f,2*outer+.35f,.64f,loft?Copper:Honey,.062f);
            Box(0,spring-.05f,spring+.05f,2*radius,.153f,Oak);
            int bars=radius>1?4:3;
            for(int k=1;k<bars;k++)
                Box(radius*(2f*k/bars-1),sill,spring,k*2==bars?.081f:.048f,.102f,Walnut);
            if(spring-sill>1)
                for(int j=1;j<=2;j++)
                {
                    float h=Mathf.Lerp(sill,spring,j/3f);
                    Box(0,h-.024f,h+.024f,2*radius,.114f,Oak);
                }
            for(int k=3;k<steps;k+=3)
                a.Beam(At(0,spring),Arc(k,0),.055f,.052f,Oak);
            for(int s=-1;s<=1;s+=2)
            {
                float x=radius*.76f*s;
                a.Beam(At(x,sill-.44f,.134f),At(x,sill-.1f,.336f),.104f,.114f,Walnut);
            }
        }

        static void Side(TideArt a,Vector3 p,int s)
        {
            var n=Vector3.right*s;
            var wall=p+n*4.875f;
            bool high=s>0;
            for(int i=0;i<4;i++)
            {
                var bay=wall+Z((i-1.5f)*3.8f);
                Opening(a,bay,n,1.9f,0,5.2f,high?3.21f:.88f,high?3.92f:3.44f,
                    high?1.07f:1.25f,high?.48f:.87f);
                if(high)
                {
                    a.Box(bay+n*.17f+Y(2.85f),V(.17f,.185f,3.8f),Walnut);
                    for(int j=-1;j<=1;j+=2)
                        a.Beam(bay+n*.164f+V(0,1.64f,j*1.81f),bay+n*.164f+V(0,2.85f,j*.71f),.146f,.145f,Oak);
                }
            }
            for(int j=-1;j<=1;j+=2)
                a.Box(wall+Z(j*7.675f)+Y(2.6f),V(.25f,5.2f,.15f),Lime);
            a.Box(wall+Y(.265f),V(.4f,.53f,15.5f),Stone);
            a.Box(wall+Y(.55f),V(.44f,.088f,15.5f),Sand);
            a.Box(wall+Y(4.96f),V(.49f,.32f,16.38f),Walnut);
            a.Box(wall+Y(4.786f),V(.51f,.075f,16.42f),Oak);
            a.Block(p+n*4.93f+Y(2.6f),V(.64f,5.2f,15.6f));
        }

        static void End(TideArt a,Vector3 p,int s)
        {
            var n=Z(s);
            var wall=p+n*7.875f;
            Opening(a,wall,n,2.32f,0,5.2f,0,3.76f,1.9f,.71f,true);
            for(int j=-1;j<=1;j+=2)
            {
                var pier=wall+V(3.66f*j,0,0);
                Opening(a,pier,n,1.34f,0,5.2f,.98f,3.14f,.79f,.76f);
                a.Box(wall+V(3.59f*j,.265f,0),V(2.82f,.53f,.39f),Stone);
                a.Box(wall+V(3.59f*j,.547f,0),V(2.82f,.085f,.421f),Sand);
                a.Box(wall+V(2.437f*j,2.46f,0),V(.20f,4.92f,.44f),Walnut);
                a.Box(wall+V(4.86f*j,2.48f,0),V(.30f,4.96f,.47f),Walnut);
                a.Box(pier+n*.282f+Y(4.33f),V(2.21f,.122f,.58f),Oak);
                a.Box(pier+n*.314f+Y(4.417f),V(2.3f,.073f,.654f),Copper);
                for(int k=-1;k<=1;k+=2)
                {
                    var foot=pier+V(.892f*k,4.02f,0)+n*.161f;
                    a.Beam(foot,foot+Y(.297f)+n*.344f,.086f,.078f,Walnut);
                }
                a.Block(wall+V(3.49f*j,2.6f,0)+n*.047f,V(3.18f,5.2f,.682f));
            }
            a.Block(wall+n*.047f+Y(4.48f),V(3.8f,1.44f,.682f));
            a.Box(wall+n*.142f+Y(5.022f),V(10.35f,.304f,.759f),Walnut);
            a.Box(wall+n*.371f+Y(5.197f),V(10.41f,.091f,.372f),Oak);
            Gable(a,wall+n*.26f,n);
        }

        static float Pitch(float x)
        {
            float u=x/5.68f;
            return 5.2f+3.7f*(1-u)*(1-.27f*u);
        }

        static void Gable(TideArt a,Vector3 p,Vector3 n)
        {
            const float half=1.42f,top=7.645f;
            var axis=Vector3.Cross(Vector3.up,n);
            Opening(a,p,n,half,5.2f,top,5.65f,6.61f,1.02f,.79f,false,true);
            void Fill(float left,float right,float bottom)
            {
                var l=p+axis*left; var r=p+axis*right;
                var v=l+Y(Pitch(Abs(left))-.094f); var u=r+Y(Pitch(Abs(right))-.094f);
                var off=n*.125f;
                a.Quad(l+Y(bottom)+off,r+Y(bottom)+off,u+off,v+off,Lime);
                a.Quad(v-off,u-off,r+Y(bottom)-off,l+Y(bottom)-off,Lime);
            }
            Fill(-half,0,top);
            Fill(0,half,top);
            for(int s=-1;s<=1;s+=2)
            {
                for(int j=0;j<4;j++)
                {
                    float x=s*Mathf.Lerp(half,5f,j*.25f);
                    float x2=s*Mathf.Lerp(half,5f,(j+1)*.25f);
                    Fill(Min(x,x2),Max(x,x2),5.2f);
                }
                // Seal the end grain of the projecting gable at the eave.
                a.Box(p+axis*(s*4.935f)+Y(5.283f),V(.153f,.273f,.278f),Oak);
                var foot=p+axis*(s*1.34f)+n*.155f+Y(5.19f);
                a.Box(foot+Y(1.234f),V(.21f,2.468f,.215f),Walnut);
                a.Beam(foot+Y(1.41f),foot+axis*(1.81f*s),.18f,.17f,Oak);
                var brace=foot+axis*(s*2.13f);
                a.Box(brace+Y(.52f),V(.16f,1.04f,.208f),Oak);
                var peg=foot+Y(.233f)+n*.094f;
                a.Rod(peg,peg+n*.055f,.061f,.053f,Brass,6);
            }
            a.Box(p+n*.156f+Y(7.954f),V(.184f,1.38f,.17f),Walnut);
            // A carved ear of wheat in the centre of the divided loft light.
            var stem=p+n*.232f+Y(5.61f);
            a.Box(stem+Y(.76f),V(.058f,1.52f,.076f),Brass);
            for(int j=0;j<3;j++)
                for(int s=-1;s<=1;s+=2)
                {
                    var root=stem+Y(.22f+j*.306f);
                    var grain=axis*(s*(.318f-.035f*j))+Y(.32f);
                    a.Rod(root,root+grain*.51f,.033f,.098f,Brass,5);
                    a.Rod(root+grain*.51f,root+grain,.098f,.009f,C("ffdb87"),5);
                }
            a.Rod(stem+Y(1.25f),stem+Y(1.657f),.112f,.012f,Brass,6);
        }

        static void Framing(TideArt a,Vector3 p)
        {
            a.Box(p+Y(5.16f),V(9.61f,.12f,15.62f),C("f8dfb9"));
            for(int i=-1;i<=1;i++)
                a.Box(p+V(i*3.06f,5.008f,0),V(.225f,.236f,15.62f),Oak);
            for(int i=-2;i<=2;i++)
            {
                var q=p+Z(i*3.8f);
                a.Box(q+Y(4.948f),V(10.86f,.396f,.279f),Walnut);
                a.Box(q+Y(4.785f),V(10.97f,.069f,.317f),Oak);
                for(int s=-1;s<=1;s+=2)
                {
                    var post=q+V(s*4.883f,0,0);
                    a.Box(post+Y(2.41f),V(.492f,4.82f,.26f),Walnut);
                    a.Box(post+Y(.345f),V(.555f,.69f,.367f),Stone);
                    a.Box(post+Y(.721f),V(.57f,.084f,.385f),Sand);
                    a.Box(post+Y(4.548f),V(.565f,.402f,.35f),Oak);
                    a.Box(post+Y(4.654f),V(.58f,.09f,.466f),Honey);
                    a.Beam(post+V(.14f*s,4.13f,0),post+V(.53f*s,4.807f,0),.154f,.162f,Oak);
                }
            }
            // Layer 9 stops both the orbit and the character. Keep the sloping
            // roof off the walk layer so ground probes never snap to the attic.
            a.Block(p+Y(4.992f),V(11.45f,.49f,17.26f));
            for(int i=0;i<7;i++)
            {
                float x=5.68f*(1-i/7f);
                float low=Pitch(x);
                float high=Pitch(x-5.68f/7)+.16f;
                a.Block(p+Y((low+high)*.5f),V(2*x,high-low,17.26f));
            }
        }

        // Twelve courses on each slope. The upper edge is buried in the bedding,
        // the rounded lower edge overhangs the next course. Stagger alternate
        // courses by half a tile and close both gable ends with half tiles.
        static void Roof(TideArt a,Vector3 p,int s)
        {
            const int rows=12,columns=28;
            const float depth=8.53f,span=2*depth/columns;
            for(int i=0;i<rows;i++)
            {
                float x=5.68f*i/rows, x2=5.68f*(i+1)/rows;
                var q=p+V(x*s,Pitch(x),0);
                var r=p+V(x2*s,Pitch(x2),0);
                var along=(r-q).normalized;
                a.Beam(q-Y(.128f)-along*.021f,r-Y(.128f)+along*.021f,depth*2,.217f,Bed);
                for(int j=-1;j<=1;j+=2)
                {
                    var edge=Z(j*8.576f);
                    a.Beam(q+edge-Y(.16f)-along*.03f,r+edge-Y(.16f)+along*.03f,.25f,.297f,Walnut);
                    a.Beam(q+edge+Y(.027f)-along*.017f,r+edge+Y(.027f)+along*.017f,.229f,.112f,Clay);
                    a.Beam(q+edge+Z(.126f*j)-Y(.083f)-along*.013f,
                        r+edge+Z(.126f*j)-Y(.083f)+along*.013f,.043f,.05f,Honey);
                }
                for(int j=0;j<columns+i%2;j++)
                {
                    float z=-depth+span*(j-.5f*(i%2));
                    var left=Z(s*(Max(-depth,z)+.006f));
                    var right=Z(s*(Min(depth,z+span)-.006f));
                    float variation=((i*37+j*19+(i+3)*(j+5)*7+29*s+83)%53)/52f;
                    var color=Color.Lerp(Clay,Fired,.09f+variation*.77f);
                    var light=Color.Lerp(color,Sand,.14f);
                    var shadow=Color.Lerp(color,Ink,.45f);
                    var heel=q-Y(.026f);
                    var toe=r+along*(.045f+.027f*variation)+Y(.076f+.023f*variation);
                    var edge=toe+along*.042f-Y(.021f);
                    var foot=edge-Y(.124f);
                    a.WashQuad(heel+left,heel+right,toe+right,toe+left,shadow,shadow,color,color);
                    a.Quad(toe+left,toe+right,edge+right,edge+left,light);
                    a.Quad(edge+left,edge+right,foot+right,foot+left,shadow);
                    a.Quad(heel+left,toe+left,edge+left,foot+left,shadow);
                    a.Quad(foot+right,edge+right,toe+right,heel+right,shadow);
                }
            }
            a.Box(p+V(5.61f*s,5.027f,0),V(.235f,.257f,17.31f),Walnut);
            a.Box(p+V(5.724f*s,5.103f,0),V(.117f,.112f,17.37f),Copper);
            for(int j=-6;j<=6;j++)
            {
                var tail=p+V(5.605f*s,4.981f,j*1.304f);
                a.Beam(tail+V(-.76f*s,.362f,0),tail,.154f,.173f,Oak);
            }
        }

        static void Ridge(TideArt a,Vector3 p)
        {
            var crest=p+Y(8.976f);
            a.Box(crest-Y(.132f),V(.29f,.215f,17.42f),Walnut);
            for(int i=0;i<23;i++)
            {
                var start=crest+Z(-8.71f+i*.756f);
                a.Rod(start,start+Z(.783f),.18f,.218f,i%3==0?Clay:Fired,8);
            }
            for(int s=-1;s<=1;s+=2)
            {
                var end=crest+Z(s*8.721f);
                a.Rod(end-Z(s*.064f),end+Z(s*.03f),.23f,.215f,Bed,10);
                a.Rod(end+Z(s*.03f),end+Z(s*.068f),.126f,.102f,Brass,8);
            }
        }

        static void Flue(TideArt a,Vector3 p)
        {
            a.Box(p+Y(6.55f),V(.92f,3.70f,.98f),C("a65942"));
            a.Box(p+Y(4.797f),V(1.12f,.179f,1.15f),Bed);
            for(int i=0;i<7;i++)
            {
                var course=p+Y(6.26f+i*.319f);
                for(int s=-1;s<=1;s+=2)
                {
                    var brick=course+V(s*.284f,0,s*(i%2==0?.379f:-.379f));
                    a.Box(brick,V(.405f,.286f,.29f),i%3==0?Clay:C("c37954"));
                }
            }
            a.Box(p+Y(8.282f),V(1.061f,.133f,1.096f),Bed);
            a.Box(p+Y(8.446f),V(1.244f,.207f,1.258f),Stone);
            a.Box(p+Y(8.56f),V(.882f,.059f,.912f),Ink);
            for(int j=-1;j<=1;j+=2)
                for(int k=-1;k<=1;k+=2)
                    a.Box(p+V(.446f*j,8.75f,.452f*k),V(.166f,.422f,.171f),Bed);
            a.Box(p+Y(8.983f),V(1.29f,.133f,1.314f),Copper);
            a.Box(p+Y(9.083f),V(1.102f,.085f,1.13f),C("6a9590"));
            a.Block(p+Y(7.645f),V(1.21f,3.01f,1.26f));
        }
    }
}
