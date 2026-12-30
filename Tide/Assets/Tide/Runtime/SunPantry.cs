using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    // 049, the little household kitchen under the south terrace.
    // The courtyard owns the common walking surface and both approaches.
    internal static class SunPantry
    {
        static readonly Color Bone=C("f2e3c3"), Sand=C("d7c49d"), Chalk=C("fff2c9"),
            Ink=C("3b3032"), Root=C("5a3830"), Oak=C("895334"), Wheat=C("c2874b"),
            Wood=C("a86a3e"), Edge=C("dba566"), Gold=C("efbe67"), Rust=C("a84836"),
            Brick=C("ce5940"), Leaf=C("476947"), Sage=C("91a75e"), Mint=C("9bb8aa"),
            Teal=C("396269"), Steel=C("465254"), Plum=C("742e38"), Juice=C("d95034"),
            Sunlit=C("ffe4a0"), RedTile=C("ec7952"), Rye=C("956340"), Toast=C("c88e58");
        static readonly Color[] Covers={Teal,Rust,C("596981"),Oak,Leaf,Plum,Wheat,C("67837b")};
        static Vector3 P(float x,float y,float z)=>new Vector3(x,y,z);
        static Vector3 X(float x)=>Vector3.right*x;
        static Vector3 Y(float y)=>Vector3.up*y;
        static Vector3 Z(float z)=>Vector3.forward*z;

        internal static void Build(TideArt a,Vector3 origin)
        {
            Planks(a,origin);
            Front(a,origin,false);
            Front(a,origin,true);
            Walls(a,origin);
            Roof(a,origin);
            Range(a,origin);
            Pantry(a,origin);
            Table(a,origin+Z(.33f));
        }

        // Positive depth points outwards. Insets, keys and stone courses
        // stay inside the 8 x 6.5 wall footprint, even at the two rear corners.
        static void Front(TideArt a,Vector3 o,bool east)
        {
            Vector3 normal=east?Vector3.right:Vector3.forward;
            Vector3 axis=east?Vector3.back:Vector3.right;
            float half=east?2.91f:3.66f;
            var p=o+normal*(east?3.83f:3.08f);
            Vector3 At(float x,float y,float d=0)=>p+axis*x+Y(y)+normal*d;
            Vector3 Size(float w,float h,float d)=>east?P(d,h,w):P(w,h,d);
            void B(float x,float y,float w,float h,float d,Color c,float offset=0)
                =>a.Box(At(x,y,offset),Size(w,h,d),c);
            const float spring=3.60f, r=1.32f;
            float light=east?.437f:.745f, sill=east?2.77f:1.25f;
            for(int s=-1;s<=1;s+=2)
            {
                float mid=s*(half+1.64f)*.5f;
                float span=half-1.64f;
                B(mid,sill*.5f,span,sill,.228f,Bone);
                B(mid,3.93f,span,.70f,.228f,Bone);
                for(int k=-1;k<=1;k+=2)
                {
                    float rim=span*.5f-light;
                    B(mid+k*(light+rim*.5f),.5f*(3.58f+sill),rim,3.58f-sill,.228f,Bone);
                    B(mid+k*light,.5f*(3.58f+sill),.092f,3.58f-sill,.272f,Oak);
                }
                B(mid,sill,2*light+.24f,.12f,.327f,Wood);
                B(mid,3.58f,2*light+.17f,.11f,.305f,Oak);
                B(mid,(sill+3.58f)*.5f,.055f,3.58f-sill,.105f,Oak);
                for(int i=1;i<=(east?1:2);i++)
                    B(mid,Mathf.Lerp(sill,3.58f,i/(east?2f:3f)),2*light,.052f,.11f,Wood);
                B(1.48f*s,1.8f,.32f,spring,.30f,Root);
                B(1.363f*s,1.8f,.062f,spring,.325f,Wood);
                B(1.50f*s,3.55f,.36f,.134f,.34f,Edge);
                for(int i=0;i<8;i++)
                    B(1.51f*s,.219f+i*.44f,.26f,.426f,.102f,i%3==0?Bone:Sand,.119f);
                B(mid,.377f,span,.754f,.245f,C("988874"));
                for(int row=0;row<3;row++)
                {
                    int stones=(east?2:3)+row%2;
                    for(int j=0;j<stones;j++)
                        B(mid+span*((j+.5f)/stones-.5f),.12f+.25f*row,span/stones-.019f,
                            .232f,.05f,(j+row)%3==0?Sand:C("c0b295"),.14f);
                }
                B(mid,.789f,span,.084f,.332f,Sand);
                a.Block(At(s*(half+r)*.5f,2.14f),Size(half-r,4.28f,.34f));
            }
            // The shallow segmental arch has a curved soffit, two mouldings
            // and individual tapered voussoirs over a constant-width passage.
            Vector3 Arc(int i,float add,float d)
            {
                float t=(i/12f-.5f)*PI;
                return At((r+add)*Sin(t),spring+(.322f+add)*Cos(t),d);
            }
            for(int i=0;i<12;i++)
            {
                void Band(float lo,float hi,float d,Color color)
                {
                    var l=Arc(i,lo,d); var q=Arc(i+1,lo,d);
                    var u=Arc(i+1,hi,d); var v=Arc(i,hi,d);
                    if(d>0)a.Quad(l,q,u,v,color);else a.Quad(v,u,q,l,color);
                }
                a.Quad(Arc(i,0,-.15f),Arc(i+1,0,-.15f),Arc(i+1,0,.15f),Arc(i,0,.15f),Oak);
                for(int s=-1;s<=1;s+=2)
                {
                    Band(0,.063f,s*.15f,Wood);
                    Band(.063f,.32f,s*.15f,s>0?(i%3==0?Bone:Sand):Root);
                    var l=Arc(i,.32f,s*.15f); var q=Arc(i+1,.32f,s*.15f);
                    var u=q+Y(o.y+4.28f-q.y); var v=l+Y(o.y+4.28f-l.y);
                    if(s>0)a.Quad(l,q,u,v,Bone);else a.Quad(v,u,q,l,Bone);
                }
            }
            for(int s=-1;s<=1;s+=2)
                B(1.643f*s,3.94f,.016f,.68f,.301f,Bone);
            B(0,4.091f,.228f,.34f,.34f,Edge);
            a.Block(At(0,3.94f),Size(2*r,.68f,.34f));
            B(0,4.16f,2*half,.17f,.329f,Root);
            B(0,.01f,2*r,.02f,.264f,Wheat,.038f);
        }

        static void Walls(TideArt a,Vector3 o)
        {
            for(int s=-1;s<=1;s+=2)
                for(int t=-1;t<=1;t+=2)
                {
                    var c=o+P(3.83f*s,0,3.08f*t);
                    a.Box(c+Y(2.57f),P(.34f,3.42f,.34f),Root);
                    a.Box(c+Y(.43f),P(.34f,.86f,.34f),Sand);
    
                    // East/north jambs finish against these same corner posts.
                }
            a.Box(o+P(0,2.14f,-3.08f),P(7.32f,4.28f,.25f),Bone);
            a.Box(o+P(0,.37f,-3.08f),P(7.32f,.74f,.34f),Sand);
            a.Block(o+P(0,2.14f,-3.08f),P(8,4.28f,.34f));
            a.Block(o+P(-3.83f,2.14f,0),P(.34f,4.28f,6.50f));
            a.Block(o+P(3.83f,2.14f,3.08f),P(.34f,4.28f,.34f));
            var w=o-X(3.83f);

            a.Box(w+Y(.665f),P(.25f,1.33f,5.82f),Bone);
            a.Box(w+Y(.37f),P(.34f,.74f,5.82f),Sand);
            a.Box(w+Y(3.97f),P(.25f,.62f,5.82f),Bone);
            for(int s=-1;s<=1;s+=2)
            {
                a.Box(w+P(0,2.495f,s*2.475f),P(.25f,2.33f,.87f),Bone);
                a.Box(w+P(0,2.495f,s*2.04f),P(.318f,2.33f,.135f),Oak);
                a.Box(w+P(.14f,2.495f,s*2.04f),P(.045f,2.33f,.04f),Edge);
                a.Box(w+P(0,2.495f,s*1.02f),P(.094f,2.33f,.045f),Wood);
            }
            a.Box(w+Y(2.495f),P(.155f,2.33f,.107f),Oak);
            for(int j=0;j<=3;j++)
                a.Box(w+Y(1.33f+2.33f*j/3),j==0||j==3?P(.333f,.14f,4.42f):P(.11f,.05f,4.08f),Wood);
            a.Box(w+P(.22f,1.323f,0),P(.35f,.102f,4.48f),Edge);
            a.Rod(w+P(.092f,2.12f,0),w+P(.113f,2.29f,0),.021f,.028f,Gold,6);
            for(int s=-1;s<=1;s+=2)
            {
                var knot=w+P(.224f,3.58f,s*2.04f);
                a.Beam(knot-X(.11f),knot+X(.055f),.036f,.044f,Root);
                a.Rod(knot,knot-Y(.29f),.013f,.036f,Edge,6);
                for(int i=0;i<9;i++)
                {
                    var end=knot+P(.13f*Cos(2.4f*i),-.46f-.04f*(i%4),.16f*Sin(2.4f*i));
                    a.Rod(knot-Y(.22f),end,.012f,.037f,i%2==0?Leaf:Sage,5);
                    a.Ball(end,P(.042f,.083f,.044f),i%3==0?Gold:C("bf7240"),5);
                }
            }
        }

        static void Roof(TideArt a,Vector3 o)
        {
            // Closed timber ceiling. The attic is outside the navigable volume.
            const float run=4.35f, depth=3.57f;
            float Height(float x)=>8.20f-.906f*Abs(x);
            a.Box(o+Y(4.29f),P(8,.14f,6.5f),Root);
            for(int j=0;j<22;j++)
                a.Box(o+P((j-10.5f)/3,4.216f,0),P(.327f,.056f,5.86f),
                    Color.Lerp(Wheat,Edge,(j*17%11)*.082f));
            for(int j=-1;j<=1;j++)
                a.Box(o+P(0,4.108f,j*2.76f),P(7.38f,.185f,.173f),Oak);
            a.Block(o+Y(4.18f),P(8.94f,.39f,7.47f));
            for(int i=0;i<8;i++)
            {
                float x=run*(1-i/8f);
                a.Block(o+Y(Height(x)+.227f),P(2*x+.24f,.61f,7.47f));
            }
            for(int s=-1;s<=1;s+=2)
            {
                var face=o+Z(s*3.218f);
                Vector3 G(float x,float y,float d=0)=>face+P(x*s,y,d*s);
                // A true divided loft light with a fan of radial bars.
                for(int t=-1;t<=1;t+=2)
                {
                    float x=t*1.04f;
                    var b=G(x,4.28f); var c=G(x,Height(x)-.075f);
                    var q=G(4*t,4.28f); var u=G(4*t,Height(4)-.075f);
                    if(t>0)a.Quad(b,q,u,c,Bone);else a.Quad(q,b,c,u,Bone);
                    a.Box(G(x,5.69f,.026f),P(.176f,2.82f,.194f),Root);
                    a.Beam(G(1.05f*t,5.98f,.043f),G(2.71f*t,4.38f,.043f),.164f,.139f,Oak);
                    a.Box(G(2.72f*t,4.92f,.05f),P(.126f,1.28f,.13f),Root);
                }
                a.Box(G(0,4.56f),P(2.08f,.56f,.08f),Sand);
                a.Box(G(0,4.38f,.035f),P(8.37f,.231f,.24f),Root);
                a.Box(G(0,4.82f,.069f),P(2.33f,.12f,.31f),Wood);
                for(int k=-2;k<=2;k++)
                    a.Box(G(k*.332f,5.43f),P(.05f,1.18f,.113f),Oak);
                for(int k=0;k<3;k++)
                    a.Box(G(0,5.22f+k*.4f),P(2.02f,.053f,.124f),Oak);
                Vector3 Arc(float t)=>G(1.04f*Sin(t),6.02f+.834f*Cos(t));
                for(int k=0;k<12;k++)
                {
                    float t=(k-6)*PI/12f;
                    var l=Arc(t); var r=Arc(t+PI/12);
                    Vector3 Peak(Vector3 v)=>o+P(v.x-o.x,Height(v.x-o.x)-.075f,v.z-o.z);
                    a.Quad(l,r,Peak(r),Peak(l),Bone);
                    a.Beam(l,r,.156f,.104f,Root);
                    if(k%2==0&&k>0)a.Beam(G(0,6.02f),l,.05f,.043f,Wood);
                }
                a.Box(G(0,7.44f,.043f),P(.156f,1.19f,.17f),Oak);
                var high=o+Y(Height(0)); var low=o+P(s*run,Height(run),0);
                Vector3 slope=(low-high).normalized;
                a.Beam(high-Y(.104f),low-Y(.104f),2*depth,.181f,Root);
                for(int t=-1;t<=1;t+=2)
                {
                    var off=Z(t*3.61f);
                    a.Beam(high+off-Y(.082f),low+off-Y(.082f),.182f,.239f,Root);
                    a.Beam(high+off+Y(.032f),low+off+Y(.032f),.188f,.092f,Brick);
                    a.Beam(high+Z(t*3.71f)-Y(.093f),low+Z(t*3.71f)-Y(.093f),.036f,.042f,Edge);
                }
                a.Box(low-Y(.153f),P(.19f,.21f,7.32f),Root);
                // Staggered fired clay. The raised toe catches a narrow line
                // of light and the dark return closes the seam below it.
                for(int i=0;i<11;i++)
                {
                    var heel=Vector3.Lerp(high,low,i/11f);
                    var toe=Vector3.Lerp(high,low,(i+1)/11f)+Y(.062f)+slope*.062f;
                    for(int j=0;j<14+i%2;j++)
                    {
                        float z=-depth+(.51f*(j-.5f*(i%2)));
                        var l=Z(s*(Max(-depth,z)+.006f));var r=Z(s*(Min(depth,z+.51f)-.006f));
                        var c=Color.Lerp(Rust,RedTile,((19*i+31*j+i*j*5)%47)/50f);
                        var shadow=Color.Lerp(c,Ink,.49f);
                        var lip=toe+slope*.043f;
                        a.WashQuad(heel+l,heel+r,toe+r,toe+l,shadow,shadow,c,c);
                        a.Quad(toe+l,toe+r,lip+r,lip+l,Color.Lerp(c,Edge,.35f));
                        a.Quad(lip+l,lip+r,lip+r-Y(.146f),lip+l-Y(.146f),shadow);
                        a.Tri(heel+l,lip+l,lip+l-Y(.146f),shadow);
                        a.Tri(heel+r,lip+r-Y(.146f),lip+r,shadow);
                    }
                }
            }
            a.Block(o+Y(8.31f),P(.49f,.32f,7.47f));
            for(int i=0;i<14;i++)
            {
                var start=o+P(0,8.25f,-3.71f+.53f*i);
                a.Rod(start,start+Z(.543f),.158f,.187f,i%3==0?Rust:Brick,8);
            }
            var flue=o+P(-2.93f,0,-1.83f);
            a.Box(flue+Y(6.19f),P(.68f,2.15f,.71f),Rust);
            for(int j=0;j<5;j++)
                a.Box(flue+P((j%2==0?.159f:-.159f),6.00f+j*.244f,.342f),P(.307f,.181f,.053f),Brick);
            a.Box(flue+Y(7.225f),P(.83f,.146f,.88f),Sand);
            a.Box(flue+Y(7.349f),P(.97f,.102f,.999f),Root);
            a.Box(flue+Y(7.414f),P(.58f,.04f,.602f),Ink);
            a.Block(flue+Y(6.27f),P(.98f,2.36f,1));
        }

        // Inverse projection to the four-by-three west sash. Painting the
        // incident light into the material preserves it at low shadow settings.
        static Color Sun(float x,float y,float z,Color tint)
        {
            float d=x+3.83f;
            float h=y+d*.675f;
            float u=z-.17f*d;
            float frame=Min(Min(h-1.40f,3.59f-h),1.976f-Abs(u));
            float slats=Min(Abs(u),Abs(Abs(u)-1.02f));
            float rails=Min(Abs(h-2.107f),Abs(h-2.883f));
            float cast=InverseLerp(-.08f,.11f,frame)*InverseLerp(.02f,.142f,Min(slats,rails));
            if(y<.10f)
            {
                float shade=Max(Abs(x-1.44f)-1.2f,Abs(z-.57f)-.69f);
                cast*=InverseLerp(-.04f,.14f,shade);
                tint=Color.Lerp(tint,Ink,.35f*InverseLerp(.35f,-.17f,
                    Max(Abs(x)-1.2f,Abs(z-.33f)-.69f)));
            }
            return Color.Lerp(tint,Sunlit,cast*.58f);
        }

        static void Lit(TideArt a,Vector3 o,float x,float z,float endX,float endZ,float y,Color c)
        {
            a.WashQuad(o+P(x,y,z),o+P(x,y,endZ),o+P(endX,y,endZ),o+P(endX,y,z),
                Sun(x,y,z,c),Sun(x,y,endZ,c),Sun(endX,y,endZ,c),Sun(endX,y,z,c));
        }

        static void Planks(TideArt a,Vector3 o)
        {
            a.Box(o+Y(.005f),P(7.48f,.02f,5.98f),Root);
            for(int j=0;j<24;j++)
            {
                float z=(j-12)*.248f;
                for(int i=0;i<26;i++)
                {
                    float x=(i-13)*.287f;
                    int k=(i+(j*3)%8)/9;
                    var c=Color.Lerp(Rye,Toast,((j*7+k*13)%21)/21f);
                    Lit(a,o,x,z,x+.287f-((i+1+(j*3)%8)%9==0?.008f:0),z+.241f,.02f,c);
                }
            }
            var b=o+Z(.33f);
            a.Box(b+Y(.026f),P(4.1f,.018f,3.06f),Plum);
            for(int j=0;j<26;j++)
                for(int i=0;i<36;i++)
                {
                    float x=(i-18)*.112f, z=(j-13)*.116f;
                    float edge=Min(Min(i,35-i),Min(j,25-j));
                    var tint=edge==0||edge==3?Wheat:edge==1?Teal:edge==2?Root:
                        Color.Lerp(Plum,Rust,(1+Sin(i*2.75f+j*4.15f))*.23f);
                    Lit(a,o,x,.33f+z,x+.112f,.446f+z,.038f,tint);
                }
            for(int s=-1;s<=1;s+=2)
            {
                for(int j=0;j<25;j++)
                    a.Box(b+P(2.09f*s,.026f,(j-12)*.116f),P(.11f,.013f,.028f),Sand);
                for(int k=0;k<2;k++)
                    for(int i=-5+k;i<=5-k;i++)
                    {
                        var p=b+(k==0?P(i*.33f,.041f,1.273f*s):P(s*1.792f,.041f,i*.26f));
                        for(int t=0;t<2;t++)
                        {
                            float r=t==0?.098f:.049f;
                            var c=p+Y(t*.002f);
                            a.Quad(c-X(r),c+Z(r),c+X(r),c-Z(r),t==0?Gold:Plum);
                        }
                    }
            }
        }

        // Revolved household stoneware with an unbroken outline. Each
        // (height,radius) pair is one ring, in ascending profile order.
        static void Vessel(TideArt a,Vector3 p,Color color,int n,params float[] rings)
        {
            for(int j=0;j<n;j++)
            {
                float t=2*PI*j/n,u=2*PI*(j+1)/n;
                var l=P(Cos(t),0,-Sin(t));var r=P(Cos(u),0,-Sin(u));
                for(int k=0;k+3<rings.Length;k+=2)
                {
                    var low=p+Y(rings[k]); var top=p+Y(rings[k+2]);
                    float rb=rings[k+1],rt=rings[k+3];
                    var c=k==0?Color.Lerp(color,Root,.28f):color;
                    if(rt==0)a.Tri(low+l*rb,low+r*rb,top,c);
                    else a.WashQuad(low+l*rb,low+r*rb,top+r*rt,top+l*rt,c,c,color,color);
                }
            }
        }

        static void Crock(TideArt a,Vector3 p,int index)
        {
            float h=.155f+.035f*(index%4);
            Color c=Covers[(index*5+2)%8];
            Vessel(a,p,c,7,0,.079f,h*.18f,.096f,h*.81f,.093f,h,.067f);
            a.Rod(p+Y(h),p+Y(h+.047f),.08f,.079f,index%3==0?Gold:Wood,7);
            a.Box(p+P(0,.5f*h,.091f),P(.106f,.065f,.014f),Bone);
        }

        static void Sprig(TideArt a,Vector3 p,float size,int count)
        {
            for(int j=0;j<count;j++)
            {
                float t=j*2.4f;
                var outwards=P(Cos(t),0,Sin(t));
                var side=P(-Sin(t),0,Cos(t));
                var stem=(Y(.26f+.064f*(j%4))+outwards*(.13f+.057f*(j%3)))*size;
                var mid=p+stem*.47f;var end=p+stem;
                a.Rod(p,end,.009f*size,.005f*size,Leaf,4);
                var tip=mid+(outwards*.154f+Y(.092f))*size;
                var fold=(mid+tip)*.5f;
                var w=side*.051f*size;
                a.Sail(mid,fold+w,tip,fold-w,j%2==0?Leaf:Sage,0,0,0,0);
                for(int k=0;k<5;k++)
                {
                    float phi=2*PI*k/5;
                    var dir=(side*Cos(phi)+(Y(.7f)-outwards*.7f)*Sin(phi))*.069f*size;
                    var wing=Vector3.Cross(outwards+Vector3.up,dir)*.19f;
                    a.Sail(end,end+dir*.69f+wing,end+dir,end+dir*.69f-wing,Chalk,0,0,0,0);
                }
                a.Ball(end,P(.029f,.027f,.029f)*size,Gold,5);
            }
        }

        // Raised-panel doors, with a carved four-point bloom on the uppers.
        static void Door(TideArt a,Vector3 p,float w,float h,bool west,bool upper,int side)
        {
            Vector3 f=west?Vector3.right:Vector3.forward;
            Vector3 u=west?Vector3.back:Vector3.right;
            void Panel(float x,float y,float d,float width,float height,float depth,Color c)
                =>a.Box(p+u*x+Y(y)+f*d,west?P(depth,height,width):P(width,height,depth),c);
            Panel(0,0,0,w,h,.045f,Oak);
            Panel(0,0,.022f,w-.12f,h-.145f,.028f,Wood);
            for(int j=-1;j<=1;j+=2)
            {
                Panel(j*(w-.072f)*.5f,0,.034f,.055f,h-.02f,.043f,j>0?Oak:Wheat);
                Panel(0,j*(h-.084f)*.5f,.036f,w-.108f,.06f,.042f,j>0?Wheat:Oak);
            }
            var handle=p+u*(w*.36f*side)+Y(h*(upper?-.29f:.28f));
            a.Rod(handle+f*.037f,handle+f*.097f,.022f,.041f,Gold,7);
            if(!upper)return;
            var hub=p+f*.04f;
            for(int i=0;i<4;i++)
            {
                float t=PI*.5f*i;
                var dir=u*Cos(t)+Y(Sin(t));
                var across=-u*Sin(t)+Y(Cos(t));
                var mid=hub+dir*.115f;
                a.Quad(hub+dir*.039f,mid-across*.053f,hub+dir*.209f,mid+across*.053f,Root);
            }
            a.Rod(hub,hub+f*.021f,.037f,.029f,Gold,6);
        }

        static void Range(TideArt a,Vector3 o)
        {
            var c=o+P(-3.283f,0,.29f);
            a.Box(c+Y(.53f),P(.722f,1.02f,4.86f),Root);
            a.Box(c+Y(1.061f),P(.887f,.106f,4.965f),Sand);
            a.Box(c+P(.411f,1.008f,0),P(.056f,.062f,4.947f),Wheat);
            a.Block(o+P(-3.248f,1.02f,.29f),P(.888f,2.04f,5.24f));
            for(int i=0;i<6;i++)
            {
                var p=c+P(.368f,.548f,(i-2.5f)*.802f);
                if(i!=2&&i!=3)Door(a,p,.783f,.866f,true,false,i%2==0?-1:1);
                else
                {
                    a.Box(p,P(.064f,.867f,.789f),Steel);
                    a.Box(p+X(.042f),P(.03f,.47f,.653f),Ink);
                    a.Box(p+P(.074f,.308f,0),P(.074f,.064f,.673f),Gold);
                    for(int j=-1;j<=1;j+=2)
                        a.Rod(p+P(.034f,-.323f,j*.17f),p+P(.087f,-.323f,j*.17f),.069f,.063f,Oak,8);
                }
            }
            var stove=c+Y(1.131f);
            a.Box(stove,P(.735f,.047f,1.58f),Steel);
            for(int s=-1;s<=1;s+=2)
            {
                var fire=stove+Z(s*.388f);
                a.Rod(fire+Y(.022f),fire+Y(.059f),.317f,.301f,Ink,12);
                a.Rod(fire+Y(.056f),fire+Y(.077f),.242f,.248f,Brick,12);
                a.Rod(fire+Y(.076f),fire+Y(.091f),.204f,.21f,Root,12);
            }
            var kettle=stove+P(0,.091f,-.388f);
            Vessel(a,kettle,C("b96a3f"),12,0,.157f,.046f,.226f,.217f,.253f,
                .308f,.204f,.369f,.147f,.381f,.161f,.393f,.16f,.437f,.04f,.439f,0);
            a.Ball(kettle+Y(.459f),P(.061f,.049f,.061f),Root,7);
            a.Rod(kettle+P(.04f,.169f,.187f),kettle+P(.102f,.245f,.359f),.104f,.069f,Wheat,8);
            a.Rod(kettle+P(.102f,.245f,.359f),kettle+P(.127f,.39f,.426f),.067f,.045f,Edge,8);
            for(int k=0;k<10;k++)
            {
                Vector3 Loop(int i)=>kettle+P(0,.213f+.433f*Sin(i*PI/10),.234f*Cos(i*PI/10));
                a.Rod(Loop(k),Loop(k+1),.027f,.027f,k>=3&&k<=6?Root:Steel,6);
            }
            var herbs=c+P(0,1.114f,1.751f);
            Vessel(a,herbs,Teal,10,0,.142f,.247f,.208f,.267f,.221f,.296f,.218f,.296f,0);
            Sprig(a,herbs+Y(.28f),1.25f,9);
            var dish=c+P(0,1.114f,-1.643f);
            Vessel(a,dish,Wood,10,0,.15f,.14f,.31f,.166f,.308f,.155f,.28f,.067f,.146f,.066f,0);
            for(int i=0;i<5;i++)
                a.Ball(dish+P(.145f*Cos(i*2.4f),.154f+i*.013f,.145f*Sin(i*2.4f)),P(.108f,.109f,.106f),i%2==0?Juice:Gold,7);
            // A few flecks of light at metal and earthenware highlights.
            a.Glow(kettle+P(.116f,.372f,.109f),.17f,C("ffe9b579"));
            a.Glow(c+P(.087f,1.256f,.442f),.37f,C("ff9d4360"));
        }

        static void Pantry(TideArt a,Vector3 o)
        {
            var p=o+P(-1.606f,0,-2.59f);
            a.Box(p+Y(.529f),P(3.72f,1.017f,.658f),Root);
            a.Box(p+Y(1.061f),P(3.87f,.106f,.76f),Bone);
            a.Box(p+Y(2.91f),P(3.73f,1.442f,.625f),Root);
            a.Box(p+Y(3.656f),P(3.874f,.095f,.756f),Oak);
            a.Box(p+Y(3.72f),P(3.943f,.054f,.801f),Wheat);
            a.Box(p+P(0,1.80f,.04f),P(3.732f,.081f,.636f),Oak);
            a.Box(p+P(0,1.80f,.36f),P(3.76f,.04f,.033f),Edge);
            a.Block(o+P(-1.60f,1.88f,-2.525f),P(3.94f,3.76f,.79f));
            for(int i=0;i<4;i++)
            {
                float x=(i-1.5f)*.918f;
                Door(a,p+P(x,.55f,.34f),.896f,.866f,false,false,i%2==0?1:-1);
                Door(a,p+P(x,2.911f,.318f),.896f,1.385f,false,true,i%2==0?1:-1);
            }
            for(int j=0;j<13;j++)
                Crock(a,p+P((j-6)*.283f,1.84f,.154f+.023f*(j%2)),j);
            for(int j=0;j<5;j++)
                Crock(a,p+P((j-2)*.234f,1.114f,.164f*Sin(j*4)),j+2);
            var spoons=p+P(1.262f,1.114f,.051f);
            Vessel(a,spoons,Oak,9,0,.115f,.23f,.148f,.25f,.16f,.281f,.15f,.28f,0);
            for(int j=-2;j<=2;j++)
            {
                var top=spoons+P(j*.114f,.579f+.061f*Sin(j*1.45f),.101f*Cos(j*2.51f));
                a.Rod(spoons+Y(.11f),top,.016f,.021f,Wheat,5);
                a.Ball(top,P(.059f,.081f,.028f),Edge,6);
            }
            var jug=p+P(-1.207f,1.114f,0);
            Vessel(a,jug,Teal,10,0,.137f,.062f,.176f,.274f,.207f,.39f,.131f,
                .51f,.106f,.539f,.129f,.54f,.11f,.35f,.10f,.34f,0);
            Icebox(a,o+P(1.039f,0,-2.57f));
            Books(a,o+P(2.846f,0,-2.65f));
        }

        // Rounded enamel doors. Both contours use the same 16-segment
        // profile so the bevel continues neatly around all four corners.
        static void Icebox(TideArt a,Vector3 p)
        {
            a.Box(p+Y(1.537f),P(1.256f,3.005f,.64f),Steel);
            a.Block(p+P(0,1.59f,.071f),P(1.373f,3.18f,.945f));
            void Enamel(float center,float half)
            {
                Vector3 Rim(int i,float inset,float depth)
                {
                    float t=(i/4*3+i%4)*PI/6;
                    float x=(i<4||i>=12?1:-1)*.531f;
                    float y=(i<8?1:-1)*(half-.135f);
                    return p+P(x+(.135f-inset)*Cos(t),center+y+(.135f-inset)*Sin(t),depth);
                }
                for(int j=0;j<16;j++)
                {
                    int k=(j+1)%16;
                    var l=Rim(j,0,.345f);var r=Rim(k,0,.345f);
                    var v=Rim(j,.065f,.411f);var u=Rim(k,.065f,.411f);
                    a.Quad(Rim(j,0,-.294f),Rim(k,0,-.294f),r,l,Mint);
                    a.WashQuad(l,r,u,v,Mint,Mint,Bone,Bone);
                    a.Tri(v,u,p+P(0,center,.411f),C("d8d8b7"));
                }
                var h=p+P(-.437f,center-half*.43f,.419f);
                for(int s=-1;s<=1;s+=2)
                    a.Rod(h+X(.121f*s),h+X(.121f*s)+Z(.078f),.039f,.027f,Steel,7);
                a.Rod(h-X(.149f)+Z(.078f),h+X(.149f)+Z(.078f),.029f,.029f,Steel,8);
            }
            Enamel(.904f,.854f);
            Enamel(2.453f,.671f);
            void Note(float x,float y,float angle,float size,int kind)
            {
                var c=p+P(x,y,.416f+.002f*kind);
                var q=Quaternion.Euler(0,0,angle);
                Vector3 At(float u,float v,float d=0)=>c+q*P(u*size,v*size,d);
                void Mark(float u,float v,float endU,float endV,Color color)
                    =>a.Quad(At(u,v,.004f),At(endU,v,.004f),At(endU,endV,.004f),At(u,endV,.004f),color);
                a.Quad(At(-.5f,-.649f),At(.5f,-.649f),At(.5f,.649f),At(-.5f,.649f),kind%2==0?Chalk:Sand);
                var pin=At(0,.563f);
                a.Rod(pin,pin+Z(.027f),.036f,.029f,kind%2==0?Gold:Rust,8);
                Mark(-.34f,.33f,.18f,.384f,Oak);
                if(kind%2==0)
                {
                    for(int j=0;j<5;j++)
                        Mark(-.338f,.164f-.145f*j,.32f-.056f*((j+kind)%3),.193f-.145f*j,Wood);
                }
                else
                {
                    Mark(-.02f,-.432f,.015f,.21f,Leaf);
                    for(int j=0;j<4;j++)
                    {
                        float h=-.39f+.126f*j;
                        float w=j%2==0?.24f:-.24f;
                        var low=At(0,h,.006f);var high=At(w,h+.212f,.006f);
                        var m=(high+low)*.5f;
                        a.Quad(low,m+X(.021f),high,m-X(.021f),j%2==0?Leaf:Sage);
                    }
                }
            }
            Note(-.26f,2.693f,12,.43f,1);
            Note(.241f,2.741f,-11,.362f,2);
            Note(.185f,2.143f,-16,.306f,3);
            Note(.021f,1.218f,8,.48f,4);
            Note(.333f,.599f,-7,.307f,5);
            Vessel(a,p+P(.13f,3.124f,0),Oak,9,0,.104f,.264f,.168f,.31f,.116f,.352f,.137f,.382f,.031f,.422f,0);
        }

        static void Books(TideArt a,Vector3 p)
        {
            a.Box(p+P(0,1.857f,-.239f),P(1.576f,3.672f,.08f),Root);
            for(int s=-1;s<=1;s+=2)
                a.Box(p+P(.77f*s,1.86f,0),P(.093f,3.68f,.553f),Oak);
            for(int i=0;i<=6;i++)
            {
                var shelf=p+Y(.132f+i*.582f);
                a.Box(shelf,P(1.63f,.081f,.584f),Wood);
                a.Box(shelf+P(0,.016f,.292f),P(1.64f,.026f,.033f),Wheat);
                if(i==6)break;
                if(i==2||i==5)
                {
                    for(int j=0;j<4;j++)
                    {
                        var stack=shelf+P(.426f,.089f+.092f*j,.028f);
                        a.Box(stack,P(.489f,.089f,.381f),Covers[(i+j)%8],j%2==0?-6:1);
                        a.Box(stack+Z(.012f),P(.47f,.056f,.378f),Sand,j%2==0?-6:1);
                    }
                }
                for(int j=0;j<(i==2||i==5?7:11);j++)
                {
                    int k=(13*i+7*j+i*j)%23;
                    float h=.321f+.007f*k;
                    var spine=shelf+P((j-5)*.128f,.041f,.223f-.008f*(k%5));
                    var c=Covers[k%8];
                    a.Box(spine+P(0,.5f*h,-.173f),P(.119f,h,.346f),c);
                    a.Box(spine+P(0,h,.0f)-Z(.19f),P(.083f,.007f,.279f),Sand);
                    for(int t=-1;t<=1;t+=2)
                    {
                        var l=spine+P(-.056f,h*.50f+.34f*t*h,.003f);
                        a.Quad(l,l+X(.112f),l+X(.112f)+Y(.017f),l+Y(.017f),Gold);
                    }
                    var title=spine+P(-.036f,h*.452f,.003f);
                    a.Quad(title,title+X(.072f),title+X(.072f)+Y(.088f),title+Y(.088f),Sand);
                }
            }
            a.Block(p+Y(1.87f),P(1.648f,3.74f,.622f));
        }

        static void Table(TideArt a,Vector3 c)
        {
            // Movement tests the barrier before falling, so the island guard
            // rises above a running jump and encloses the dishes as well.
            a.Block(c+Y(.91f),P(2.416f,1.82f,1.396f));
            for(int s=-1;s<=1;s+=2)
            {
                a.Box(c+P(0,.828f,.553f*s),P(2.19f,.217f,.097f),Oak);
                a.Box(c+P(0,.763f,.602f*s),P(2.115f,.031f,.02f),Wheat);
                a.Box(c+P(1.066f*s,.83f,0),P(.101f,.215f,1.16f),Wood);
                for(int t=-1;t<=1;t+=2)
                {
                    var leg=c+P(1.051f*s,0,.541f*t);
                    a.Box(leg+Y(.134f),P(.159f,.191f,.159f),Oak);
                    a.Box(leg+Y(.228f),P(.175f,.052f,.175f),Wood);
                    Vessel(a,leg,Wood,8,.254f,.079f,.31f,.092f,.382f,.071f,.598f,.083f,
                        .636f,.106f,.68f,.106f,.703f,.083f);
                    a.Box(leg+Y(.817f),P(.19f,.248f,.19f),Oak);
                    a.Rod(leg+P(0,.842f,.093f*t),leg+P(0,.842f,.107f*t),.024f,.022f,Gold,6);
                }
            }
            a.Box(c+Y(.979f),P(2.4f,.112f,1.38f),Wood);
            for(int j=0;j<8;j++)
            {
                float z=.33f+(j-4)*.1725f;
                var color=Color.Lerp(Wheat,Edge,((5*j)%8)/8f);
                for(int i=-12;i<12;i++)
                    Lit(a,c-Z(.33f),i*.10f,z,(i+1)*.10f,z+.168f,1.041f,color);
            }
            var p=c+Y(1.041f);
            var vase=p+P(-.922f,0,.107f);
            Vessel(a,vase,Oak,12,0,.101f,.042f,.137f,.191f,.176f,.251f,.139f,.288f,.069f,.317f,.086f,.318f,0);
            a.Rod(vase+Y(.186f),vase+Y(.204f),.179f,.17f,Gold,12);
            Sprig(a,vase+Y(.296f),.891f,10);
            var tea=p+P(-.438f,0,-.328f);
            Vessel(a,tea,Rust,12,0,.108f,.041f,.136f,.142f,.174f,.235f,.124f,
                .246f,.131f,.269f,.124f,.303f,.031f,.309f,0);
            a.Ball(tea+Y(.323f),P(.037f,.033f,.037f),Gold,7);
            a.Rod(tea-X(.111f)+Y(.099f),tea-X(.261f)+Y(.264f),.068f,.035f,Rust,8);
            for(int i=0;i<7;i++)
            {
                Vector3 Handle(int j)=>tea+P(.116f+.145f*Sin(j*PI/7),.154f+.086f*Cos(j*PI/7),0);
                a.Rod(Handle(i),Handle(i+1),.022f,.022f,Oak,6);
            }
            Glass(a,p+P(.257f,0,-.318f));
            var cup=p+P(.865f,0,-.289f);
            Vessel(a,cup,Bone,10,0,.073f,.023f,.094f,.179f,.113f,.19f,.101f,.08f,.081f);
            a.Rod(cup+Y(.108f),cup+Y(.144f),.095f,.101f,Root,10);
            a.Rod(cup+Y(.039f),cup+Y(.056f),.098f,.101f,Teal,10);
            for(int i=0;i<6;i++)
            {
                Vector3 Ear(int j)=>cup+P(.089f+.077f*Sin(j*PI/6),.10f+.061f*Cos(j*PI/6),0);
                a.Rod(Ear(i),Ear(i+1),.014f,.014f,Bone,5);
            }
            var board=p+P(-.226f,.023f,.279f);
            a.Box(board,P(.843f,.046f,.488f),Oak,-6);
            a.Box(board+Y(.024f),P(.809f,.018f,.467f),Edge,-6);
            a.Box(board+P(.441f,0,.046f),P(.209f,.039f,.112f),Oak,-6);
            a.Rod(board+P(.506f,.019f,.054f),board+P(.506f,.023f,.054f),.026f,.023f,Root,7);
            for(int i=0;i<3;i++)
            {
                var fruit=board+P(-.284f+i*.201f,.119f,(i%2==0?-.057f:.071f));
                a.Ball(fruit,P(.101f,.091f,.099f),i==1?Gold:Juice,9);
                a.Rod(fruit+Y(.074f),fruit+P(.021f,.133f,0),.012f,.009f,Root,5);
                a.Ball(fruit+P(.045f,.11f,0),P(.051f,.015f,.037f),Leaf,6);
                a.Ball(fruit+P(-.052f,.065f,.028f),P(.016f,.016f,.017f),Chalk,5);
            }
            var root=board+P(.187f,.081f,.11f);
            a.Rod(root,root+P(.117f,-.027f,-.251f),.057f,.009f,C("ed873c"),8);
            for(int i=-1;i<=1;i++)a.Rod(root,root+P(i*.064f,.042f,.107f),.013f,.029f,i==0?Leaf:Sage,5);
            Papers(a,p+P(.691f,0,.283f));
        }

        static void Glass(TideArt a,Vector3 p)
        {
            // Hollow glass. Real gaps between reflection strips show the
            // shelf, table and fruit through the jar from either doorway.
            Color rim=C("dff2d7"), glint=C("fffbe3");
            a.Rod(p,p+Y(.027f),.116f,.139f,Mint,14);
            Vessel(a,p,Gold,12,.028f,.115f,.061f,.135f,.154f,.14f,.153f,0);
            for(int i=0;i<16;i++)
            {
                Vector3 Ring(float j,float y,float radius)
                    =>p+P(radius*Cos(j*PI/8),y,-radius*Sin(j*PI/8));
                a.Rod(Ring(i,.406f,.093f),Ring(i+1,.406f,.093f),.014f,.014f,rim,5);
                a.Rod(Ring(i,.16f,.153f),Ring(i+1,.16f,.153f),.006f,.006f,glint,4);
                a.Rod(Ring(i,.323f,.096f),Ring(i+1,.323f,.096f),.007f,.007f,Mint,4);
                if(i%4==2||i%4==3)continue;
                float next=i+(i%4==0?.27f:.108f);
                var c=i%4==0?rim:glint;
                void Strip(float y,float r,float h,float u)
                    =>a.Sail(Ring(i,y,r),Ring(next,y,r),Ring(next,h,u),Ring(i,h,u),c,0,0,0,0);
                Strip(.024f,.134f,.16f,.153f);
                Strip(.16f,.153f,.26f,.143f);
                Strip(.26f,.143f,.323f,.096f);
                Strip(.323f,.096f,.403f,.093f);
            }
            for(int i=0;i<7;i++)
            {
                Vector3 Ear(int j)=>p+P(.108f+.145f*Sin(j*PI/7),.23f+.136f*Cos(j*PI/7),0);
                a.Rod(Ear(i),Ear(i+1),.018f,.018f,rim,6);
            }
            a.Glow(p+P(-.096f,.404f,0),.114f,C("fff4bd9b"));
        }

        static void Papers(TideArt a,Vector3 p)
        {
            a.Box(p+P(.081f,.004f,-.072f),P(.562f,.008f,.481f),Sand,12);
            var q=Quaternion.Euler(0,-11,0);
            Vector3 At(float x,float z,float h=.012f)=>p+q*P(x,h,z);
            void Stroke(float x,float z,float w,float h,Color c)
                =>a.Quad(At(x,z,.015f),At(x,z+h,.015f),At(x+w,z+h,.015f),At(x+w,z,.015f),c);
            a.Quad(At(-.314f,-.224f),At(-.314f,.224f),At(.314f,.224f),At(.314f,-.224f),Chalk);
            Stroke(-.268f,-.173f,.343f,.021f,Root);
            for(int i=0;i<6;i++)
                Stroke(-.262f,-.109f+i*.047f,.241f+.029f*((i*2)%5),.009f,Oak);
            Stroke(.184f,-.119f,.013f,.263f,Leaf);
            for(int j=0;j<3;j++)
            {
                var berry=At(.141f+.108f*(j%2),-.072f+j*.092f,.016f);
                a.Rod(berry,berry+Y(.003f),.037f,.037f,Juice,8);
            }
            a.Rod(p+P(.34f,.023f,.262f),p+P(.415f,.023f,-.147f),.015f,.015f,Wheat,6);
            a.Rod(p+P(.415f,.023f,-.147f),p+P(.422f,.023f,-.189f),.015f,.002f,Ink,6);
        }
    }
}
