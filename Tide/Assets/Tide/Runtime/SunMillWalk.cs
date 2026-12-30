using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    // Origin on the existing path. The south entrance faces the approach from the arch.
    internal static class SunMillWalk
    {
        static readonly Vector3 X=Vector3.right, U=Vector3.up, Z=Vector3.forward;
        static Vector3 V(float x,float y,float z)=>new Vector3(x,y,z);
        static readonly Color ink=C("263957"), jade=C("1c6470"), verdigris=C("4daaa6"),
            oak=C("925539"), copper=C("d57741"), gold=C("ffcf65"), paper=C("fff3d4"),
            milk=C("fff9e6"), scarlet=C("e5533e"), steel=C("82a4b5"), silver=C("d6e6e2");
        const float South=-2.06f, North=3.54f, Mid=.74f, Length=North-South;
        internal static readonly Vector3 GaugeOffset=V(1.545f,1.48f,-1.25f);

        internal static void Build(TideArt a,Vector3 o)
        {
            Paving(a,o);
            for(int s=-1;s<=1;s+=2)
            {
                Verge(a,o,s);
                a.Block(o+V(s*1.975f,1.96f,Mid),V(.96f,3.92f,Length));
            }
            // Keep a pitched-up follow camera under the roof. Both portals stay open.
            a.Block(o+V(0,4.37f,Mid),V(4.92f,.16f,Length));
            LanternRoof(a,o);
            SteamBank(a,o);
            Press(a,o);
            Stores(a,o);
        }

        static void Paving(TideArt a,Vector3 o)
        {
            // Dressed octagonal edges, split courses and a slight bend on the approach.
            var cool=C("9bb4b5");var sun=C("f3ddb5");
            float z=-4.58f;
            for(int i=0;i<13;i++)
            {
                bool garden=i<5;
                float dz= garden?.502f:.70f;
                float half=garden?1.18f+.085f*i:1.54f;
                float bend=garden?.14f*Sin(i*1.37f):0;
                int n=garden?4+i%2:3;
                float l=bend-half;
                for(int j=0;j<n;j++)
                {
                    float r=bend-half+2*half*(j+1)/n+(j==n-1?0:.11f*Sin(4*i+9*j));
                    float cut=garden?.068f+.031f*Cos(j+4*i):.025f;
                    float h=.008f+.002f*Cos(i+7*j);
                    var p=o+V((l+r)*.5f,h,z+.5f*dz);
                    float x=(r-l)*.5f-.012f, w=dz*.5f-.011f;
                    var tint=Color.Lerp(cool,sun,(garden?.49f:.67f)+(garden?.33f:.10f)*Sin(i+8*j));
                    Vector3 Corner(int k)
                    {
                        int c=(k/2)%4;
                        bool along=(k+c)%2==1;
                        return p+V((c<2?-1:1)*(x-(along?0:cut)),0,
                            (c==0||c==3?-1:1)*(w-(along?cut:0)));
                    }
                    for(int k=0;k<8;k++)
                    {
                        var v=Corner(k);var b=Corner(k+1);
                        a.Tri(p,v,b,tint);
                        a.Quad(v,v-.012f*U,b-.012f*U,b,steel);
                    }
                    l=r;
                }
                z+=dz;
            }
            // Copper seam with a split, folded-paper mark at each end.
            a.Box(o+V(0,.012f,Mid),V(.078f,.009f,4.71f),copper);
            a.Box(o+V(0,.016f,Mid),V(.048f,.003f,4.73f),gold);
            for(int s=-1;s<=1;s+=2)
            {
                var p=o+V(0,.016f,Mid+s*2.48f);
                a.Tri(p-Z*.17f,p-X*.145f,p+Z*.248f,gold);
                a.Tri(p-Z*.17f,p+Z*.248f,p+X*.145f,copper);
            }
        }

        static void Verge(TideArt a,Vector3 o,int s)
        {
            // The old island already has a mature pine on the west shoulder.
            if(s>0)Pine(a,o+V(2.06f,0,-3.07f));
            for(int i=0;i<5;i++)
            {
                var foot=o+V(s*(2.06f+.083f*Sin(7*i+s)),0,-3.79f+i*.345f);
                int seed=610+i*11+s;
                a.Rock(foot+X*(s*.087f),V(.34f,.17f+.09f*Cos(i+s),.38f),steel,seed);
                a.Grass(foot-X*(s*.132f),.072f,5,C("84b848"),seed);
                a.Flowers(foot-X*(s*.093f),.096f,4,i%3==0?gold:s<0?scarlet:C("f78d89"),seed);
            }
        }

        static void Pine(TideArt a,Vector3 p)
        {
            const float h=2.21f;
            Vector3 Stem(float t)=>p+V(.045f*Sin(5*t),h*t,.15f*t*t);
            for(int i=0;i<4;i++)
                a.Rod(Stem(i*.25f),Stem((i+1)*.25f),.111f-.024f*i,.087f-.024f*i,oak,7);
            a.Block(p+U*(h*.45f),V(.28f,h*.9f,.36f));
            a.TreeShade(p,h);
            for(int i=0;i<5;i++)
            {
                var tint=Color.Lerp(C("246451"),C("9ac44f"),i*.21f);
                for(int j=0;j<5;j++)
                {
                    float angle=j*PI*.4f+i*1.51f+.79f;
                    var root=Stem(.34f+i*.15f+.026f*Sin(angle));
                    var ray=V(.296f*Cos(angle),.06f,.48f*Sin(angle))*(1-.136f*i);
                    var fork=root+ray*.44f-U*.052f;
                    a.Rod(root,fork,.033f,.012f,oak,4);
                    a.NeedleFan(fork,root+ray+U*(.04f*i),.44f-.053f*i,tint,i*5+j);
                }
            }
        }

        static float Crown(float x)=>4.99f-.146f*x*x;
        static void LanternRoof(TideArt a,Vector3 o)
        {
            Vector3 Rib(float x,float z)=>o+V(x,Crown(x),z);
            // Daylight through the central lights. The outer bays are boarded on both sides.
            for(int i=0;i<=12;i++)
            {
                float x=(i-6)*.47f;
                bool eave=i==0||i==12;
                bool sill=i==3||i==9;
                float width=eave?.104f:sill?.116f:.046f;
                a.Box(Rib(x,Mid),V(width,eave?.16f:.094f,Length),eave?oak:sill?copper:silver);
                if(i==12||i>=3&&i<9)continue;
                var p=Rib(x,South);var q=Rib(x+.47f,South);
                var t=Z*Length;
                a.WashQuad(p,p+t,q+t,q,jade,verdigris,verdigris,jade);
                a.WashQuad(p,q,q+t,p+t,paper,paper,C("d3ad78"),C("d3ad78"));
            }
            for(int i=0;i<=9;i++)
            {
                float z=Mid+(i-4.5f)*.6f;
                bool main=i%3==0;
                for(int j=-6;j<6;j++)
                {
                    var p=Rib(j*.47f,z);var q=Rib((j+1)*.47f,z);
                    a.Beam(p,q,main?.148f:.044f,main?.194f:.059f,main?jade:steel);
                    if(main)a.Beam(p-U*.098f,q-U*.098f,.126f,.034f,gold);
                }
                if(!main)continue;
                for(int s=-1;s<=1;s+=2)
                {
                    var f=o+V(2.345f*s,0,z);
                    a.Box(f+U*2.08f,V(.175f,4.16f,.17f),jade);
                    a.Box(f+U*.19f,V(.24f,.38f,.196f),ink);
                    a.Box(f+U*3.67f,V(.235f,.118f,.195f),gold);
                    a.Beam(f+U*3.54f,Rib(1.41f*s,z),.107f,.112f,oak);
                }
            }
            for(int s=-1;s<=1;s+=2)
            {
                a.Box(o+V(s*2.345f,4.014f,Mid),V(.213f,.243f,Length),oak);
                a.Box(o+V(s*2.235f,3.954f,Mid),V(.021f,.046f,Length),copper);
                var l=o+V(s*1.41f,3.98f,Mid+s*.9f);
                a.Rod(l,l+U*.728f,.019f,.019f,ink,6);
                a.Rod(l,l+U*.12f,.174f,.052f,copper,12);
                a.Ball(l-U*.04f,V(.087f,.112f,.087f),milk,10);
            }
        }

        // Circular tube swept in the YZ plane. Used for the cast handwheel and steam elbows.
        static void Bend(TideArt a,Vector3 p,float radius,float tube,float start,float arc,int cuts,Color dye)
        {
            Vector3 Point(int i,int j)
            {
                float t=start+arc*i/cuts, v=PI*.25f*j;
                return p+(radius+tube*Cos(v))*(Cos(t)*U+Sin(t)*Z)+X*(tube*Sin(v));
            }
            for(int i=0;i<cuts;i++)
                for(int j=0;j<8;j++)
                {
                    var tint=Color.Lerp(dye,milk,.23f*Max(0,Cos((j+.5f)*PI*.25f)));
                    a.Quad(Point(i,j),Point(i+1,j),Point(i+1,j+1),Point(i,j+1),tint);
                }
        }

        static void SteamBank(TideArt a,Vector3 o)
        {
            var f=o+V(-1.986f,0,Mid);
            a.Box(f+U*.078f,V(.896f,.156f,5.51f),ink);
            a.Box(f+V(.448f,.106f,0),V(.021f,.037f,5.46f),gold);
            var header=f+U*3.366f;
            a.Rod(header-2.55f*Z,header+2.61f*Z,.099f,.099f,steel,12);
            var returnLine=f+V(-.32f,.264f,0);
            a.Rod(returnLine-2.51f*Z,returnLine+2.57f*Z,.082f,.082f,copper);
            for(int i=0;i<4;i++)
            {
                float z=-2.06f+1.36f*i;
                var p=f+Z*z;
                float h=i%2==0?2.64f:2.23f;
                Vat(a,p,h,i);
                var neck=p+U*3.09f;
                a.Rod(p+U*h,neck+U*.008f,.074f,.074f,silver);
                Bend(a,neck+Z*.276f,.276f,.074f,-PI*.5f,PI*.5f,6,silver);
                var band=header+Z*(z+.276f);
                a.Rod(band-.061f*Z,band+.061f*Z,.119f,.119f,copper,12);
                a.Rod(p+V(-.32f,.264f,0),p+V(-.32f,.57f,0),.057f,.057f,steel);
                // Clamp the header to the longitudinal timber.
                a.Beam(band+U*.079f,band+V(-.32f,.62f,0),.051f,.051f,jade);
            }
        }

        static void Vat(TideArt a,Vector3 p,float h,int index)
        {
            // Spun shoulders, rolled seams and painted reflections on the silver body.
            const int n=20;
            Vector3 Ring(int i,float y,float r)
            {
                float t=2*PI*i/n;
                return p+V(r*Cos(t),y,-r*Sin(t));
            }
            Color Glint(int i)
            {
                float t=2*PI*i/n;
                float sky=Pow(Max(0,Cos(t-.67f)),32)+.68f*Pow(Max(0,Cos(t+1.28f)),18);
                return Color.Lerp(steel,milk,.23f+.15f*Cos(t*3)+.76f*sky);
            }
            void Shell(float y,float r,float top,float wide,Color tint,float shine)
            {
                for(int i=0;i<n;i++)
                {
                    var l=Color.Lerp(tint,Glint(i),shine);
                    var b=Color.Lerp(tint,Glint(i+1),shine);
                    a.WashQuad(Ring(i,y,r),Ring(i+1,y,r),Ring(i+1,top,wide),Ring(i,top,wide),l,b,b,l);
                }
            }
            a.Rod(p+U*.152f,p+U*.401f,.297f,.244f,jade,12);
            Shell(.33f,.214f,.417f,.343f,ink,.47f);
            Shell(.417f,.343f,.531f,.389f,steel,.76f);
            Shell(.531f,.389f,h-.262f,.389f,silver,.86f);
            Shell(h-.262f,.389f,h-.155f,.359f,silver,.81f);
            Shell(h-.155f,.359f,h-.058f,.246f,silver,.74f);
            Shell(h-.058f,.246f,h,.103f,milk,.65f);
            a.Rod(p+U*(h-.012f),p+U*(h+.093f),.132f,.132f,copper,12);
            for(int i=0;i<2;i++)
            {
                float y=i==0?.534f:h-.34f;
                a.Rod(p+U*y,p+U*(y+.047f),.403f,.403f,jade,n);
                a.Rod(p+U*(y+.037f),p+U*(y+.055f),.409f,.409f,gold,n);
            }
            // Two brass ferrules hold a blue sight tube. The levels vary with the vats.
            var g=p+V(.407f,.772f,-.127f);
            a.Rod(g,g+U*.829f,.031f,.031f,silver);
            a.Rod(g,g+U*(.37f+.15f*Sin(index*4)),.033f,.033f,verdigris);
            for(int i=0;i<2;i++)
            {
                var q=g+U*(i*.829f);
                a.Rod(q-X*.091f,q+X*.045f,.057f,.057f,copper);
            }
            var plate=p+V(.38f,1.344f,.116f);
            a.Box(plate,V(.064f,.343f,.21f),jade);
            Wing(a,plate+X*.035f,.089f,gold,paper);
            for(int i=0;i<=index;i++)
                a.Box(plate+V(.035f,-.108f,(i-index*.5f)*.033f),V(.009f,.051f,.016f),gold);
        }

        // Double-sided folded seal, also stamped on the sheet being fed off the press.
        static void Wing(TideArt a,Vector3 p,float r,Color left,Color right)
        {
            var b=p-U*(.37f*r);var tip=p+U*(1.32f*r);
            for(int s=-1;s<=1;s+=2)
            {
                var q=p+(Z*s-U*.72f)*r;
                var c=s<0?left:right;
                a.Tri(b,tip,q,c);
                a.Tri(q,tip,b,c);
            }
        }

        static Vector3 Hand(float degrees)=>U*Cos(Deg2Rad*degrees)+Z*Sin(Deg2Rad*degrees);

        static void Press(TideArt a,Vector3 o)
        {
            var p=o+GaugeOffset;
            var f=o+V(1.994f,0,-1.106f);
            a.Joinery(f+U*.103f,V(.851f,.206f,1.565f),.08f,ink,Quaternion.identity);
            a.Joinery(f+U*1.09f,V(.59f,1.818f,1.22f),.079f,jade,Quaternion.identity);
            a.Box(f+U*1.936f,V(.682f,.106f,1.359f),oak);
            a.Box(f+V(-.346f,1.947f,0),V(.022f,.046f,1.297f),gold);
            a.Box(f+V(-.295f,1.304f,-.144f),V(.042f,1.017f,.686f),ink);
            // The feed loop rises from the press, turns twice and enters the roller bearing.
            var q=f+V(.086f,2.614f,-.417f);
            a.Rod(q-.655f*U,q+.007f*U,.066f,.066f,steel);
            Bend(a,q+.199f*Z,.199f,.066f,-.5f*PI,.5f*PI,6,steel);
            a.Rod(q+V(0,.199f,.191f),q+V(0,.199f,1.348f),.066f,.066f,steel);
            Bend(a,q+1.34f*Z,.199f,.066f,0,.5f*PI,6,steel);
            a.Rod(q+1.539f*Z+U*.007f,q+1.539f*Z-U*.20f,.066f,.066f,steel);
            a.Rod(q+V(.014f,-.204f,1.539f),q+V(-.126f,-.204f,1.539f),.118f,.118f,copper,12);
            a.Rod(q+V(0,.199f,.645f),q+V(0,.199f,.761f),.091f,.091f,copper,10);
            for(int j=0;j<5;j++)
                a.Box(f+V(-.302f,.337f+j*.061f,0),V(.054f,.027f,.872f),steel);
            // West-facing dial. The animated needle and pin are fitted by the scene.
            a.Rod(p+.174f*X,p+.018f*X,.235f,.267f,copper,32);
            a.Rod(p+.021f*X,p+.008f*X,.267f,.26f,gold,32);
            a.Rod(p+.013f*X,p+.004f*X,.244f,.238f,ink,32);
            a.Rod(p+.009f*X,p,.226f,.226f,milk,32);
            for(int i=-8;i<=8;i++)
            {
                float t=16*i;
                var r=Hand(t);
                if(i<8)
                {
                    var b=Hand(t+16);
                    var c=t>=80?scarlet:t>=-64&&t<48?verdigris:gold;
                    var center=p-X*.003f;
                    a.Quad(center+r*.197f,center+b*.197f,center+b*.215f,center+r*.215f,c);
                }
                var v=p-X*.006f;
                a.Beam(v+r*(i%2==0?.165f:.181f),v+r*.213f,.006f,.008f,ink);
            }
            Wing(a,p-U*.097f-X*.004f,.036f,verdigris,jade);
            var w=p-.57f*U+X*.004f;
            a.Rod(w+.194f*X,w-.022f*X,.071f,.044f,steel,12);
            Bend(a,w,.178f,.026f,0,PI*2,24,scarlet);
            for(int j=0;j<5;j++)
                a.Rod(w+X*.019f,w+Hand(72*j)*.18f,.025f,.013f,copper,6);
            a.Rod(w-.018f*X,w-.045f*X,.046f,.038f,gold,6);
            // Brass pressure relief ports along the north edge of the casing.
            for(int i=0;i<3;i++)
            {
                var v=f+V(-.278f,.916f+i*.31f,.401f);
                a.Rod(v,v-.089f*X,.077f,.077f,copper,10);
                a.Rod(v-.087f*X,v-.104f*X,.057f,.057f,i==2?gold:silver,10);
            }
        }

        static void Stores(TideArt a,Vector3 o)
        {
            // One open bay feeds a sheet, one stores bound rolls and cobalt dye.
            for(int i=0;i<3;i++)
            {
                var f=o+V(1.651f,0,-.16f+1.8f*i);
                a.Box(f+U*1.581f,V(.119f,3.162f,.126f),ink);
                a.Box(f+U*.143f,V(.201f,.286f,.196f),jade);
                a.Beam(f+U*2.49f,f+V(.66f,3.045f,0),.081f,.097f,copper);
                a.Box(f+V(.358f,3.096f,0),V(.824f,.112f,.134f),oak);
            }
            for(int i=0;i<4;i++)
            {
                bool full=i==0||i==3;
                var p=o+V(1.997f,.18f+.96f*i,full?1.64f:2.54f);
                float length=full?3.623f:1.82f;
                a.Box(p,V(.816f,.088f,length),oak);
                a.Box(p-X*.409f,V(.079f,.151f,length+.014f),copper);
                a.Box(p+V(-.453f,.037f,0),V(.018f,.018f,length),gold);
                if(i==3)continue;
                for(int j=0;j<3;j++)
                {
                    var q=p+V(.014f,.044f,(j-1)*.55f+(full?.9f:0));
                    if(i==1)DyePot(a,q,j==1?verdigris:C("38608c"));
                    else Roll(a,q,j+i);
                    if(i==0)DyePot(a,q-Z*1.8f,C("426e99"));
                }
            }
            Sheet(a,o+V(1.96f,2.41f,.74f));
        }

        static void DyePot(TideArt a,Vector3 f,Color glaze)
        {
            a.Rod(f,f+U*.512f,.196f,.233f,glaze,12);
            a.Rod(f+U*.512f,f+U*.63f,.233f,.159f,glaze,12);
            a.Rod(f+U*.628f,f+U*.695f,.186f,.186f,oak,12);
            a.Rod(f+U*.624f,f+U*.652f,.19f,.19f,gold,12);
            var p=f+V(-.212f,.331f,0);
            a.Box(p,V(.033f,.2f,.19f),paper);
            Wing(a,p-X*.02f,.08f,jade,copper);
        }

        static void Roll(TideArt a,Vector3 f,int seed)
        {
            var p=f+V(-.365f,.232f,0);
            var tint=seed%2==0?paper:C("f0d4ad");
            a.Rod(p,p+X*.712f,.232f,.232f,tint,16);
            a.Rod(p+X*.004f,p-X*.011f,.182f,.182f,milk,16);
            a.Rod(p-X*.021f,p+X*.01f,.084f,.084f,oak,12);
            a.Rod(p-X*.023f,p-X*.017f,.056f,.056f,ink,12);
            for(int i=0;i<2;i++)
                a.Rod(p+X*(.116f+.42f*i),p+X*(.172f+.42f*i),.235f,.235f,i==0?jade:copper,12);
            // Low chocks keep the rolls separated on the shelf.
            for(int s=-1;s<=1;s+=2)
                a.Box(f+V(0,.047f,s*.207f),V(.578f,.094f,.068f),oak);
        }

        static void Sheet(TideArt a,Vector3 p)
        {
            const float drop=1.168f;
            for(int i=0;i<2;i++)
            {
                var q=p-U*(drop*i);
                a.Rod(q-.919f*Z,q+.919f*Z,.068f,.068f,steel);
                a.Rod(q-.634f*Z,q+.634f*Z,.226f,.226f,i==0?paper:jade,20);
                for(int s=-1;s<=1;s+=2)
                {
                    var b=q+Z*(s*.786f);
                    a.Box(b,V(.613f,.185f,.178f),oak);
                    a.Rod(b-Z*.081f,b+Z*.081f,.111f,.111f,copper,12);
                }
            }
            Vector3 At(float t,float z)=>p+V(-.222f-.117f*Sin(PI*t),-drop*t,z);
            for(int i=0;i<12;i++)
            {
                float lo=i/12f,hi=(i+1)/12f;
                for(int j=-1;j<=1;j++)
                {
                    float left=j<0?-.599f:j==0?-.569f:.569f;
                    float right=j<0?-.569f:j==0?.569f:.599f;
                    var b=At(lo,left);var c=At(hi,left);var d=At(hi,right);var e=At(lo,right);
                    var dye=j==0?paper:gold;
                    a.Quad(b,c,d,e,dye);
                    a.Quad(e,d,c,b,dye);
                }
            }
            // Stamp on the front of the bowed web. Keep the two-tone fold on its surface.
            Vector3 Print(int row,float across)=>At((3+row)/12f,across)-X*.006f;
            for(int s=-1;s<=1;s+=2)
            {
                var dye=s<0?jade:verdigris;
                Vector3 Outer(int j)=>Print(j,s*.061f*j);
                Vector3 Inner(int j)=>Print(j,s*.183f*Max(0,j-4));
                for(int j=0;j<6;j++)
                {
                    var l=s<0?Outer(j):Inner(j);var r=s<0?Inner(j):Outer(j);
                    var b=s<0?Outer(j+1):Inner(j+1);var c=s<0?Inner(j+1):Outer(j+1);
                    if(j!=5)a.Tri(l,b,c,dye);
                    if(j!=0)a.Tri(l,c,r,dye);
                }
            }
        }
    }
}
