using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    // 050. Local +Z looks through the north lattice. The market supplies the
    // walkable floor and threshold. All geometry stays in the zone batches.
    internal static class WindowAlcove
    {
        static readonly Color Ink=C("422d31"), Nut=C("633d34"), Cedar=C("8c543c"), Oak=C("ac7046"),
            Gold=C("e3b268"), Clay=C("b45039"), Fired=C("e5794b"), Lime=C("f3dcb4"),
            Birch=C("f0bd7a"), Linen=C("ebcd9d"), Cream=C("ffedc9"), Teal=C("416765"),
            Russet=C("ae5640"), Sage=C("718d46"), Moss=C("375d41"), Plum=C("785462");
        static Vector3 V(float x,float y,float z)=>new Vector3(x,y,z);
        static Vector3 X(float x)=>Vector3.right*x;
        static Vector3 Y(float y)=>Vector3.up*y;
        static Vector3 Z(float z)=>Vector3.forward*z;
        const float Pane=.36f, Sill=1.36f, WindowZ=6.90f;

        internal static void Build(TideArt a,Vector3 origin)
        {
            Shell(a,origin);
            Lattice(a,origin);
            Tiles(a,origin);
            Boards(a,origin);
            Daybed(a,origin);
            Wardrobe(a,origin+V(-1.55f,0,1.46f));
            WritingTable(a,origin+V(1.51f,0,1.56f));
            Hangings(a,origin);
            Lantern(a,origin+V(0,3.64f,2.46f));
        }

        static void Shell(TideArt a,Vector3 o)
        {
            // Jambs and decorative timber are set into the outside face.
            for(int s=-1;s<=1;s+=2)
            {
                var wall=o+X(s*2.012f);
                a.Box(wall+Y(2.30f),V(.144f,4.60f,13.66f),Lime);
                a.Block(o+V(s*1.93f,2.30f,0),V(.34f,4.60f,13.60f));
                for(int j=0;j<4;j++)
                {
                    float y=j==0?.22f:j==1?.46f:j==2?3.29f:4.22f;
                    float h=j==0?.41f:j==1?.062f:j==2?.14f:.31f;
                    a.Box(o+V(s*1.875f,y,0),V(.153f,h,13.66f),j==1?Oak:Nut);
                    // Exterior boards replace an inset strip of the lime render.
                    a.Box(o+V(s*2.077f,y,0),V(.04f,h,13.61f),j==0?Oak:Cedar);
                }
                var jamb=o+V(s*1.76f,0,-6.90f);
                a.Box(jamb+Y(2.30f),V(.68f,4.60f,.18f),Lime);
                a.Block(jamb+V(0,2.30f,.052f),V(.68f,4.60f,.304f));
                a.Box(jamb+V(-s*.23f,1.84f,.021f),V(.22f,3.68f,.242f),Nut);
                a.Box(jamb+V(-s*.27f,1.84f,.070f),V(.072f,3.68f,.19f),Oak);
                a.Box(jamb+V(-s*.23f,.22f,.059f),V(.22f,.44f,.307f),Cedar);
                var end=o+Z(s*6.9f);
                var l=end-X(s*2.10f)+Y(4.60f);
                var r=end+X(s*2.10f)+Y(4.60f);
                var apex=end+Y(5.965f);
                a.Tri(l+Z(s*.09f),r+Z(s*.09f),apex+Z(s*.09f),Lime);
                a.Tri(apex-Z(s*.1f),r-Z(s*.1f),l-Z(s*.1f),Lime);
                a.Box(end+Y(4.474f),V(4.20f,.252f,.20f),Nut);
                a.Box(end+Y(5.195f),V(.185f,1.24f,.198f),Cedar);
                for(int k=-1;k<=1;k+=2)
                {
                    a.Beam(end+V(k*1.27f,4.54f,0),end+V(k*.072f,5.41f,0),.199f,.132f,Cedar);
                    a.Beam(end+Y(5.91f)+Z(s*.285f),end+V(k*2.46f,4.31f,s*.285f),.19f,.19f,Nut);
                }
            }
            a.Box(o+V(0,4.14f,-6.9f),V(2.84f,.92f,.18f),Lime);
            a.Box(o+V(0,3.84f,-6.844f),V(3.44f,.32f,.308f),Nut);
            a.Box(o+V(0,3.741f,-6.828f),V(3.54f,.064f,.332f),Oak);
            a.Block(o+V(0,4.14f,-6.838f),V(2.84f,.92f,.324f));
            a.Box(o+V(0,.009f,-6.90f),V(2.84f,.022f,.2f),Oak);
            a.Box(o+V(0,.017f,-6.96f),V(2.835f,.009f,.017f),Gold);
            // Alternating long ceiling boards and five round lengthwise purlins.
            for(int i=0;i<14;i++)
                a.Box(o+V((i-6.5f)*.277f,4.495f,0),V(.277f,.157f,13.6f),
                    Color.Lerp(Cedar,Oak,(i*7%11)*.075f));
            for(int i=-2;i<=2;i++)
                a.Rod(o+V(i*.703f,4.39f,-6.80f),o+V(i*.703f,4.39f,6.80f),.097f,.097f,Cedar,9);
            foreach(float z in new float[]{-6.67f,-3.76f,-.57f,3.90f,6.67f})
            {
                var q=o+Z(z);
                a.Box(q+Y(4.19f),V(3.92f,.327f,.212f),Nut);
                a.Box(q+Y(4.07f),V(3.90f,.055f,.233f),Cedar);
                // Fine grain and end pegs on the beam face seen from the door.
                for(int i=0;i<15;i++)
                {
                    var knot=q+V(1.21f*Sin(11*i),4.22f+.079f*Sin(i*17),-.109f);
                    var run=X(.246f+.165f*Cos(5*i));
                    a.Tri(knot-run,knot+Y(.011f),knot+run,i%3==0?Ink:Cedar);
                }
                for(int s=-1;s<=1;s+=2)
                {
                    var post=q+X(s*1.925f);
                    a.Box(post+Y(2.21f),V(.35f,4.42f,.195f),Nut);
                    a.Box(post+V(-s*.04f,3.93f,0),V(.421f,.218f,.258f),Cedar);
                    a.Beam(post+V(-s*.116f,3.53f,0),post+V(-s*.65f,4.069f,0),.136f,.143f,Oak);
                    a.Rod(post+V(-s*.29f,3.75f,-.061f),post+V(-s*.29f,3.75f,-.092f),.026f,.026f,Gold,6);
                }
            }
            a.Block(o+Y(4.331f),V(4.2f,.622f,14));
        }

        static void Lattice(TideArt a,Vector3 o)
        {
            var c=o+Z(WindowZ);
            a.Block(c+Y(2.30f),V(4.2f,4.60f,.20f));
            a.Box(c+Y(.68f),V(4.2f,1.36f,.18f),Lime);
            a.Box(c+Y(4.24f),V(4.2f,.72f,.18f),Lime);
            for(int s=-1;s<=1;s+=2)
            {
                a.Box(c+V(s*1.77f,2.62f,0),V(.66f,2.52f,.18f),Lime);
                a.Box(c+V(s*1.517f,2.62f,-.050f),V(.154f,2.52f,.30f),Nut);
                a.Box(c+V(s*1.465f,2.62f,-.071f),V(.05f,2.52f,.336f),Oak);
                a.Box(c+V(s*1.292f,1.082f,-.18f),V(.092f,.27f,.26f),Nut);
            }
            a.Box(c+V(0,1.279f,-.134f),V(3.35f,.162f,.462f),Cedar);
            a.Box(c+V(0,1.327f,-.15f),V(3.42f,.066f,.5f),Oak);
            a.Box(c+V(0,3.956f,-.07f),V(3.39f,.152f,.34f),Nut);
            for(int i=1;i<8;i++)
            {
                float x=(i-4)*Pane;
                a.Box(c+V(x,2.62f,0),V(i==4?.091f:.034f,2.52f,i==4?.132f:.073f),i==4?Nut:Cedar);
                a.Box(c+V(x,2.62f,-.032f),V(i==4?.031f:.019f,2.52f,i==4?.076f:.019f),i==4?Oak:Cream);
            }
            for(int j=1;j<7;j++)
            {
                a.Box(c+Y(Sill+j*Pane),V(2.88f,.034f,.068f),Cedar);
                a.Box(c+V(0,Sill+j*Pane+.003f,-.031f),V(2.88f,.019f,.017f),Cream);
            }
            // Recessed leaf panels beneath the daylight opening.
            for(int i=-4;i<4;i++)
            {
                var p=c+V((i+.5f)*Pane,1.025f,-.126f);
                a.Box(p,V(.354f,.358f,.068f),Nut);
                a.Box(p-Z(.038f),V(.305f,.27f,.018f),Oak);
                for(int s=-1;s<=1;s+=2)
                    a.Beam(p+V(-s*.111f,-.107f,-.058f),p+V(s*.111f,.107f,-.058f),.021f,.022f,Birch);
            }
            Pot(a,c+V(-1.16f,Sill,-.218f),.134f,Teal);
            Sprig(a,c+V(-1.16f,Sill+.18f,-.218f),.37f);
            Pot(a,c+V(-.61f,Sill,-.215f),.079f,Oak);
            Sprig(a,c+V(-.61f,Sill+.103f,-.215f),.215f);
            Books(a,c+V(.789f,Sill,-.208f),2);
        }

        static void Tiles(TideArt a,Vector3 o)
        {
            // Alternate half tiles. The raised curved lips turn down over the
            // next row. Z winding reverses on the opposite slope.
            const float span=2.44f, depth=7.36f;
            Vector3 Ridge(float x,int s)=>o+V(s*x,6.063f-.65f*x,0);
            for(int s=-1;s<=1;s+=2)
            {
                a.Beam(Ridge(0,s),Ridge(span,s),2*depth,.209f,Nut);
                a.Box(o+V(s*2.417f,4.392f,0),V(.119f,.211f,14.75f),Cedar);
                a.Box(o+V(s*2.462f,4.345f,0),V(.05f,.052f,14.76f),Oak);
                for(int i=0;i<8;i++)
                {
                    var q=Ridge(i*span/8,s)+Y(.102f);
                    var r=Ridge((i+1)*span/8,s)+Y(.189f)+X(.041f*s);
                    for(int j=0;j<36+i%2;j++)
                    {
                        float z=-depth+(j-.5f*(i%2))*(depth/18);
                        var l=Z(s*(Max(-depth,z)+.004f));
                        var h=Z(s*(Min(depth,z+depth/18)-.004f));
                        var m=(l+h)*.5f;
                        var colour=Color.Lerp(Clay,Fired,((i*29+j*13+i*j+2*s+21)%31)/34f);
                        var low=Color.Lerp(colour,Ink,.49f);
                        var mid=r+m+Y(.036f);
                        var heel=q+m+Y(.016f);
                        a.WashQuad(q+l,heel,mid,r+l,low,low,colour,colour);
                        a.WashQuad(heel,q+h,r+h,mid,low,low,colour,colour);
                        a.WashQuad(r+l,mid,mid-Y(.095f),r+l-Y(.095f),colour,colour,low,low);
                        a.WashQuad(mid,r+h,r+h-Y(.095f),mid-Y(.095f),colour,colour,low,low);
                        a.Tri(q+l,r+l,r+l-Y(.095f),low);
                        a.Tri(q+h,r+h-Y(.095f),r+h,low);
                    }
                }
            }
            a.Rod(o+V(0,6.145f,-7.40f),o+V(0,6.145f,7.40f),.173f,.173f,Clay,10);
            for(int j=-12;j<=12;j++)
            {
                var at=o+V(0,6.15f,j*.61f);
                a.Rod(at-Z(.026f),at+Z(.026f),.19f,.19f,Fired,8);
            }
            for(int k=0;k<5;k++)
            {
                float x=2.52f-.504f*k;
                a.Block(o+Y(4.557f+.324f*k),V(2*x,k==4?.995f:.55f,14.77f));
            }
        }

        // Project the actual lattice onto the board and thread surfaces. A
        // shared cut at each side of a muntin keeps edges clean under MSAA.
        static void Boards(TideArt a,Vector3 o)
        {
            a.Box(o+Y(.001f),V(3.89f,.023f,13.6f),Nut);
            Color Light(Color c,float x,float z,bool lit)
            {
                float d=.5f+.26f*Sin(x*9+z*4)+.21f*Sin(z*12-x*5);
                float door=InverseLerp(-3.18f,-6.91f,z)*InverseLerp(1.81f,1.18f,Abs(x));
                return Color.Lerp(c,Cream,lit?.39f+.36f*d:.29f*door);
            }
            void Surface(float left,float right,float near,float far,float y,Color hue)
            {
                void Band(float b,float t,bool row)
                {
                    if(t<=b)return;
                    void Cut(float u,float v,bool lit)
                    {
                        float l=Clamp(u+.103f*(b-WindowZ),left,right);
                        float r=Clamp(v+.103f*(b-WindowZ),left,right);
                        float m=Clamp(u+.103f*(t-WindowZ),left,right);
                        float n=Clamp(v+.103f*(t-WindowZ),left,right);
                        if(l==r&&m==n)return;
                        var p=o+V(l,y,b);var q=o+V(m,y,t);var h=o+V(n,y,t);var k=o+V(r,y,b);
                        if(l==r)a.Tri(p,q,h,Light(hue,n,t,lit));
                        else if(m==n)a.Tri(p,q,k,Light(hue,l,b,lit));
                        else a.WashQuad(p,q,h,k,Light(hue,l,b,lit),Light(hue,m,t,lit),
                            Light(hue,n,t,lit),Light(hue,r,b,lit));
                    }
                    if(!row){Cut(-4,4,false);return;}
                    float start=-4;
                    for(int i=-4;i<4;i++)
                    {
                        float l=i*Pane+(i==0?.053f:.026f);
                        float r=(i+1)*Pane-(i==-1?.053f:.026f);
                        Cut(start,l,false);Cut(l,r,true);
                        start=r;
                    }
                    Cut(start,4,false);
                }
                float prev=near;
                for(int j=6;j>=0;j--)
                {
                    float z=WindowZ-(Sill+(j+.5f)*Pane-y)/.72f;
                    float b=Clamp(z-.208f,near,far),t=Clamp(z+.208f,near,far);
                    Band(prev,b,false);Band(b,t,true);
                    prev=t;
                }
                Band(prev,far,false);
            }
            for(int i=0;i<16;i++)
            {
                float x=-1.94f+i*.2425f;
                float start=-6.8f;
                for(int j=0;start<6.80f;j++)
                {
                    float end=Min(6.8f,start+(j==0?1.14f+.76f*(i%4):3.42f));
                    var colour=Color.Lerp(Cedar,Birch,((i*13+j*7)%19)/30f);
                    Surface(x+.003f,x+.2395f,start+.004f,end-.004f,.02f,colour);
                    start=end;
                }
            }
            // Rust and indigo selvage, staggered hand-knotted ends.
            for(int i=0;i<42;i++)
            {
                float x=-1.06f+.045f*i;
                int k=Min(i,41-i);
                var color=k==0||k==3?Nut:k==1?Teal:k==2?Birch:k==4?Russet:
                    Color.Lerp(Oak,Linen,.31f+.19f*(i%2)+.048f*(i%5));
                // Mirrored lozenges woven directly into the two end bands.
                if(k<5)Surface(x,x+.045f,1.39f,3.84f,.032f,color);
                else
                {
                    float zig=Abs((i-5)%8-3.5f)*.033f;
                    float lo=1.49f+zig,hi=3.74f-zig;
                    Surface(x,x+.045f,1.39f,lo,.032f,color);
                    Surface(x,x+.045f,lo,lo+.051f,.032f,Russet);
                    Surface(x,x+.045f,lo+.051f,hi-.051f,.032f,color);
                    Surface(x,x+.045f,hi-.051f,hi,.032f,Russet);
                    Surface(x,x+.045f,hi,3.84f,.032f,color);
                }
                for(int s=-1;s<=1;s+=2)
                {
                    float z=s==1?3.84f:1.39f;
                    float tip=z+s*(.073f+.015f*Sin(i*31));
                    Surface(x+.007f,x+.035f,Min(z,tip),Max(z,tip),.028f,i%2==0?Nut:Oak);
                }
            }
        }

        static void Daybed(TideArt a,Vector3 o)
        {
            // Full-width support. The wall layer is inset by one player radius
            // at the exposed edge so a centre ray can find the walkable quilt.
            a.Block(o+V(0,.375f,5.985f),V(3.88f,.75f,1.63f));
            a.Walk(o+V(0,.762f,5.84f),V(3.88f,.036f,1.92f),Quaternion.identity);
            a.Box(o+V(0,.15f,5.855f),V(3.82f,.26f,1.89f),Nut);
            a.Box(o+V(0,.252f,5.84f),V(3.85f,.098f,1.92f),Cedar);
            a.Box(o+V(0,.43f,5.966f),V(3.66f,.26f,1.668f),Ink);
            for(int j=-2;j<=2;j++)
            {
                var panel=o+V(j*.71f,.429f,5.124f);
                a.Box(panel,V(.699f,.243f,.062f),Cedar);
                a.Box(panel-Z(.035f),V(.632f,.177f,.021f),Oak);
                a.Box(panel-Z(.048f),V(.585f,.141f,.012f),Cedar);
                a.Rod(panel-Z(.049f),panel-Z(.081f),.035f,.027f,Gold,7);
            }
            a.Box(o+V(0,.576f,5.898f),V(3.74f,.06f,1.765f),Oak);
            a.Box(o+V(0,.675f,5.913f),V(3.45f,.15f,1.624f),Linen);
            // Continuous folded surface. The ochre throw drapes lower than
            // the hem, with extra fullness on the stitched return edges.
            Vector3 Quilt(int i,int j)
            {
                float x=(i-22)*.078f;
                float d=Clamp01((5-j)/5f);
                float t=1-d;
                float edge=InverseLerp(1.55f,1.716f,Abs(x));
                float z=5.164f-.176f*Cos(t*PI*.5f)+Max(0,j-5)*.086f;
                float wave=Sin(i*1.38f+.72f*z)+.58f*Sin(i*2.17f-z);
                float wide=InverseLerp(2.1f,.68f,Abs(i-9.5f)*.23f);
                z+=.021f*d*wave+.046f*edge*edge;
                float y=.811f-.239f*(1-Sin(t*PI*.5f))-.074f*d*d
                    +wide*(.031f-.117f*d)+.017f*wave-.081f*edge*edge
                    +.009f*Sin(z*17+x*6);
                return V(x,y,z);
            }
            Color Fibre(Vector3 p,Color tint)
            {
                float u=(p.x+.103f*(WindowZ-p.z))/Pane;
                float v=(p.y+.72f*(WindowZ-p.z)-Sill)/Pane;
                float sun=InverseLerp(.02f,.18f,Abs(u-Round(u)))*InverseLerp(.01f,.16f,Abs(v-Round(v)))*
                    InverseLerp(3.98f,3.84f,Abs(u))*InverseLerp(.05f,.15f,v);
                return Color.Lerp(tint,Cream,.52f*sun);
            }
            for(int i=0;i<44;i++)
            for(int j=0;j<23;j++)
            {
                var p=Quilt(i,j);var q=Quilt(i,j+1);
                var r=Quilt(i+1,j+1);var k=Quilt(i+1,j);
                bool stripe=i>=4&&i<15;
                Color c=stripe?(i==5||i==13||j==1?Birch:Russet):(j==1?Oak:Linen);
                c=Color.Lerp(c,Nut,(j<3?.19f:.04f)+(i%4==1?.06f:0));
                a.WashQuad(o+p,o+q,o+r,o+k,Fibre(p,c),Fibre(q,c),Fibre(r,c),Fibre(k,c));
                if(i==0)a.Quad(o+p,o+p-Y(.124f),o+q-Y(.124f),o+q,Linen);
                if(i==43)a.Quad(o+k,o+r,o+r-Y(.124f),o+k-Y(.124f),Linen);
                if(j==0&&stripe)
                {
                    var foot=o+(p+k)*.5f;
                    a.Rod(foot,foot+V(.01f,-.047f,-.021f),.011f,.016f,Birch,4);
                }
            }
            Pillow(a,o+V(1.369f,.989f,6.046f),V(.279f,.201f,.56f),-34,Plum);
            Pillow(a,o+V(.948f,.929f,5.812f),V(.292f,.158f,.471f),-14,Birch);
        }

        static void Pillow(TideArt a,Vector3 center,Vector3 radii,float angle,Color tint)
        {
            var turn=Quaternion.Euler(0,8,angle);
            float Soft(float f)=>Sign(f)*Pow(Abs(f),.58f);
            Vector3 At(int i,int j)
            {
                float u=(i%20)*PI*.1f,v=j*PI/10;
                float ring=Soft(Cos(v))*(j==0?1.036f:1);
                var n=V(ring*Soft(Cos(u)),Soft(Sin(v))*(1-.083f*Cos(6*u)*Cos(v)),-ring*Soft(Sin(u)));
                return center+turn*Vector3.Scale(n,radii);
            }
            for(int i=0;i<20;i++)
            {
                for(int j=-4;j<4;j++)
                {
                    var c=Color.Lerp(tint,j<0?Nut:Cream,j==-1||j==0?.31f:.12f);
                    a.Quad(At(i,j),At(i+1,j),At(i+1,j+1),At(i,j+1),c);
                }
                a.Tri(At(i,4),At(i+1,4),center+turn*Y(radii.y),tint);
                a.Tri(At(i+1,-4),At(i,-4),center-turn*Y(radii.y),tint);
            }
        }

        static void Wardrobe(TideArt a,Vector3 c)
        {
            a.Block(c+V(0,1.461f,0),V(.83f,2.922f,2.84f));
            a.Box(c+Y(1.441f),V(.612f,2.64f,2.682f),Nut);
            a.Box(c+Y(.113f),V(.683f,.186f,2.767f),Cedar);
            a.Box(c+Y(2.798f),V(.691f,.098f,2.811f),Oak);
            a.Box(c+Y(2.881f),V(.743f,.071f,2.864f),Nut);
            for(int s=-1;s<=1;s+=2)
            {
                var door=c+V(.324f,1.774f,s*.644f);
                a.Box(door,V(.055f,1.884f,1.266f),Oak);
                a.Box(door+X(.029f),V(.023f,1.801f,1.183f),Nut);
                for(int i=-2;i<=2;i++)
                {
                    var v=door+V(.042f,0,i*.223f);
                    a.Box(v,V(.02f,1.725f,.222f),Color.Lerp(Cedar,Oak,(i*i+1)*.093f));
                    for(int j=0;j<4;j++)
                    {
                        var p=v+V(.0109f,Sin(6*i+3*j)*.46f,.08f*Sin(i*13-4*j));
                        a.Tri(p-Y(.31f),p+Y(.301f),p+Z(.008f),Nut);
                    }
                }
                var grip=door+V(.051f,-.091f,-s*.514f);
                a.Ball(grip,V(.016f,.161f,.045f),Ink,8);
                for(int j=-1;j<=1;j+=2)
                    a.Rod(grip+Y(.096f*j),grip+V(.064f,.074f*j,0),.022f,.014f,Gold,6);
                a.Rod(grip+V(.064f,-.076f,0),grip+V(.064f,.076f,0),.013f,.013f,Gold,6);
                for(int j=0;j<2;j++)
                {
                    var box=c+V(.327f,.36f+j*.307f,s*.644f);
                    a.Box(box,V(.057f,.291f,1.266f),Cedar);
                    a.Box(box+X(.036f),V(.017f,.22f,1.184f),Oak);
                    var pull=box+X(.063f);
                    a.Rod(pull-X(.021f),pull+X(.017f),.047f,.039f,Nut,8);
                    a.Rod(pull,pull+X(.041f),.018f,.026f,Gold,6);
                    Vector3 Ring(int k)=>pull+V(.036f,-.047f+.051f*Cos(k*PI*.25f),.051f*Sin(k*PI*.25f));
                    for(int k=0;k<8;k++)a.Rod(Ring(k),Ring(k+1),.009f,.009f,Gold,5);
                }
            }
            Pot(a,c+V(.105f,2.916f,.836f),.177f,Teal);
            Vine(a,c+V(.083f,3.177f,.836f),1);
            Pot(a,c+V(-.01f,2.916f,-.826f),.213f,Oak);
        }

        static void WritingTable(TideArt a,Vector3 c)
        {
            // Keep the chair backs and the projecting tea spout inside the
            // same footprint. No narrow gaps for the camera between seats.
            a.Block(c+V(.006f,.805f,0),V(.91f,1.61f,3.513f));
            a.Box(c+Y(.881f),V(.77f,.092f,2.286f),Nut);
            for(int j=-1;j<=1;j++)
                a.Box(c+V(j*.251f,.935f,0),V(.246f,.028f,2.28f),j==0?Cedar:Oak);
            for(int s=-1;s<=1;s+=2)
            {
                a.Box(c+V(s*.307f,.756f,0),V(.051f,.166f,2.145f),Cedar);
                a.Box(c+V(0,.759f,s*1.031f),V(.628f,.164f,.051f),Cedar);
                for(int k=-1;k<=1;k+=2)
                {
                    var top=c+V(k*.286f,.827f,s*1.021f);
                    var foot=c+V(k*.317f,.021f,s*1.049f);
                    a.Beam(foot,top,.074f,.074f,Nut);
                    a.Box(foot+Y(.064f),V(.086f,.129f,.086f),Oak);
                    a.Beam(top+V(0,-.243f,0),top+V(0,-.042f,-s*.218f),.043f,.046f,Cedar);
                }
                Chair(a,c+V(-.144f,0,s*1.408f),s);
            }
            var baseTop=c+Y(.949f);
            a.Box(baseTop+V(0,.018f,.37f),V(.602f,.036f,.925f),Ink);
            var tea=baseTop+V(.022f,.036f,.347f);
            Pot(a,tea,.151f,Teal);
            a.Ball(tea+Y(.239f),V(.096f,.036f,.096f),Teal,9);
            a.Ball(tea+Y(.28f),V(.03f,.024f,.03f),Gold,6);
            a.Rod(tea+Z(.088f)+Y(.084f),tea+Z(.207f)+Y(.143f),.055f,.036f,Teal,8);
            a.Rod(tea+Z(.204f)+Y(.135f),tea+Z(.268f)+Y(.233f),.036f,.025f,Teal,8);
            a.Rod(tea+Z(.268f)+Y(.233f),tea+Z(.271f)+Y(.237f),.02f,.02f,Ink,8);
            Vector3 Handle(int i)=>tea+V(0,.131f+.088f*Cos(i*PI/8),-.11f-.114f*Sin(i*PI/8));
            for(int i=0;i<8;i++)a.Rod(Handle(i),Handle(i+1),.014f,.015f,Oak,5);
            for(int j=-1;j<=1;j+=2)
            {
                var cup=tea+V(-.199f,0,j*.234f);
                a.Rod(cup,cup+Y(.116f),.047f,.072f,Linen,9);
                a.Rod(cup+Y(.116f),cup+Y(.122f),.062f,.062f,Nut,9);
                a.Rod(cup+Y(.082f),cup+Y(.094f),.069f,.072f,Teal,9);
            }
            Books(a,baseTop+V(-.084f,0,-.611f),3);
            Pot(a,baseTop+V(.18f,0,-.93f),.126f,Oak);
            Sprig(a,baseTop+V(.18f,.18f,-.93f),.466f);
        }

        static void Chair(TideArt a,Vector3 p,int s)
        {
            a.Box(p+Y(.481f),V(.523f,.082f,.494f),Nut);
            for(int i=-2;i<=2;i++)
                a.Box(p+V(i*.102f,.534f,0),V(.098f,.031f,.491f),i%2==0?Oak:Cedar);
            for(int i=-1;i<=1;i+=2)
            {
                for(int j=-1;j<=1;j+=2)
                    a.Beam(p+V(i*.242f,.02f,j*.223f),p+V(i*.207f,.49f,j*.185f),.047f,.047f,Nut);
                a.Beam(p+V(i*.227f,.21f,-.209f),p+V(i*.227f,.21f,.209f),.035f,.041f,Cedar);
                a.Beam(p+V(i*.222f,.488f,s*.216f),p+V(i*.211f,1.102f,s*.31f),.054f,.055f,Cedar);
                a.Beam(p+V(i*.189f,.899f,s*.281f),p+V(-i*.18f,.641f,s*.236f),.034f,.034f,Oak);
            }
            a.Box(p+V(0,.21f,0),V(.461f,.043f,.041f),Cedar);
            a.Box(p+V(0,1.012f,.295f*s),V(.471f,.122f,.058f),Nut);
            a.Box(p+V(0,1.067f,.296f*s),V(.49f,.027f,.065f),Oak);
        }

        static void Books(TideArt a,Vector3 p,int count)
        {
            for(int i=0;i<count;i++)
            {
                var c=p+V(.023f*Sin(i*4),.036f+i*.072f,0);
                var tint=i==0?Teal:i==1?Russet:Plum;
                float angle=5-i*7;
                a.Box(c,V(.353f,.054f,.227f),Linen,angle);
                for(int s=-1;s<=1;s+=2)
                    a.Box(c+Y(.031f*s),V(.371f,.009f,.247f),tint,angle);
                a.Box(c+Quaternion.Euler(0,angle,0)*Z(-.113f),V(.37f,.064f,.024f),tint,angle);
            }
        }

        static void Pot(TideArt a,Vector3 p,float r,Color body)
        {
            void Band(float lo,float hi,float l,float h,Color tint)
                =>a.Rod(p+Y(lo*r),p+Y(hi*r),r*l,r*h,tint,9);
            Band(0,.13f,.64f,.69f,Nut);
            Band(.13f,.64f,.69f,1,body);
            Band(.64f,1.04f,1,.94f,body);
            Band(1.04f,1.36f,.94f,.59f,body);
            Band(1.36f,1.49f,.59f,.61f,body);
            Band(1.49f,1.56f,.66f,.66f,Gold);
            Band(1.56f,1.568f,.565f,.565f,Ink);
        }

        static void Leaf(TideArt a,Vector3 p,Vector3 delta,float w,Color tint)
        {
            var mid=p+.49f*delta;
            var tangent=Vector3.Cross(delta,Vector3.up).normalized*w;
            var ridge=mid+Y(w*.47f);
            for(int s=-1;s<=1;s+=2)
            {
                var wing=mid+s*tangent;
                var color=s==1?tint:Color.Lerp(tint,Moss,.54f);
                a.Tri(p,wing,ridge,color);
                a.Tri(ridge,wing,p+delta,color);
                a.Tri(ridge,wing,p,color);
                a.Tri(p+delta,wing,ridge,color);
            }
        }
        static void Sprig(TideArt a,Vector3 c,float h)
        {
            for(int i=0;i<6;i++)
            {
                var d=V(Cos(i*2.4f),0,Sin(i*2.4f));
                var tip=c+(Y(1-i*.094f)+d*(.13f+.064f*i))*h;
                a.Rod(c,tip,.009f,.004f,Moss,4);
                Leaf(a,tip,d*(h*.339f)+Y(h*.177f),h*.121f,i%2==0?Sage:Moss);
                Leaf(a,Vector3.Lerp(c,tip,.689f),Vector3.Cross(d,Vector3.up)*(.34f*h)+Y(.057f*h),h*.097f,Sage);
            }
        }
        static void Vine(TideArt a,Vector3 p,int s)
        {
            for(int j=-1;j<=1;j++)
            {
                var prev=p;
                for(int i=0;i<10;i++)
                {
                    float v=Max(0,i-1);
                    var u=p+V(s*(.361f*Min(1,(i+1)*.37f)+.044f*Sin(i+3*j)),
                        .073f-v*(.118f-.023f*j),.19f*j*Min(1,(i+1)*.36f)+.067f*Sin(i*.77f+2*j));
                    a.Rod(prev,u,.008f,.006f,Moss,4);
                    Leaf(a,u,V(s*.092f,.029f-i*.014f,(i%2==0?1:-1)*.137f),.064f,(j+i)%3==0?Sage:Moss);
                    prev=u;
                }
            }
        }

        static void Hangings(TideArt a,Vector3 o)
        {
            var shelf=o+V(1.718f,2.748f,1.455f);
            a.Box(shelf,V(.46f,.086f,3.096f),Cedar);
            a.Box(shelf-X(.214f),V(.044f,.063f,3.113f),Oak);
            for(int s=-1;s<=1;s+=2)
            {
                var p=shelf+Z(1.264f*s);
                a.Beam(p+V(.184f,-.365f,0),p+V(-.161f,-.041f,0),.072f,.081f,Nut);
                var plant=p+V(-.015f,.043f,-.30f*s);
                Pot(a,plant,.141f,s==1?Oak:Teal);
                Vine(a,plant+Y(.217f),-1);
            }
            // A pair of ink landscapes on silk along the entrance, plus a
            // shorter hanging opposite the bed. Painted mountain silhouettes
            // sit on the inner face, above the player shoulder line.
            void Scroll(float x,float z,int side)
            {
                var c=o+V(x,2.045f,z);
                a.Box(c,V(.04f,1.786f,.872f),Nut);
                a.Box(c+X(.023f*side),V(.021f,1.643f,.781f),Linen);
                for(int s=-1;s<=1;s+=2)
                {
                    var bar=c+Y(s*.895f);
                    a.Rod(bar-Z(.528f),bar+Z(.528f),.038f,.038f,Cedar,7);
                    a.Rod(bar+Z(.479f*s),bar+Z(.556f*s),.047f,.047f,Gold,6);
                }
                var paper=c+X(side*.036f);
                a.Rod(paper+V(0,.437f,.126f),paper+V(.004f*side,.437f,.126f),.096f,.096f,Russet,12);
                for(int j=0;j<3;j++)
                {
                    var baseLine=paper+V(.004f*j*side,-.566f-.062f*j,0);
                    var tint=Color.Lerp(Sage,Teal,j*.45f);
                    for(int k=0;k<3;k++)
                    {
                        float l=-.362f+.242f*k;
                        a.Tri(baseLine+Z(l*side),baseLine+V(0,.659f-.11f*j+.219f*Sin(2*k+j),side*(l+.098f)),
                            baseLine+Z((l+.242f)*side),tint);
                    }
                }
            }
            Scroll(-1.909f,-4.93f,1);
            Scroll(1.909f,-2.18f,-1);
            Scroll(1.909f,4.705f,-1);
            // West book niche in the remaining bay, set off the path.
            var bookcase=o+V(-1.721f,0,-2.184f);
            a.Block(bookcase+Y(1.405f),V(.46f,2.81f,1.86f));
            for(int s=-1;s<=1;s+=2)
                a.Box(bookcase+V(0,1.401f,.89f*s),V(.438f,2.76f,.085f),Nut);
            for(int i=0;i<6;i++)
            {
                var board=bookcase+Y(.116f+i*.526f);
                a.Box(board,V(.461f,.075f,1.862f),i==5?Oak:Cedar);
                if(i==5)continue;
                if(i==2)
                {
                    Pot(a,board+Y(.038f),.15f,Teal);
                    Books(a,board+V(0,.038f,-.55f),3);
                    Books(a,board+V(0,.038f,.55f),4);
                    continue;
                }
                for(int k=0;k<15;k++)
                {
                    var spine=board+V(.027f,.038f,-.769f+.108f*k);
                    float h=.288f+((k*13+7*i)%11)*.015f;
                    Color tone=(k+i)%4==0?Teal:k%3==0?Russet:k%2==0?Plum:Oak;
                    a.Box(spine+Y(h*.5f),V(.314f,h,.102f),tone);
                    var f=spine+V(.158f,h*.682f,0);
                    a.Quad(f-Z(.044f),f+Y(.029f)-Z(.044f),f+Y(.029f)+Z(.044f),f+Z(.044f),Gold);
                }
            }
        }

        static void Lantern(TideArt a,Vector3 c)
        {
            // A woven rib and horizontal cane at the edge of each paper cell.
            // The lantern hangs from the centre purlin, clear of the sightline.
            a.Rod(c+Y(.257f),c+Y(.689f),.012f,.012f,Nut,6);
            Vector3 Ring(float i,float j)
            {
                float u=i*PI/9,v=j*.23f;
                float r=.336f*Cos(v);
                return c+V(r*Cos(u),.301f*Sin(v),-r*Sin(u));
            }
            Color glow=C("fff5b4");
            for(int i=0;i<18;i++)
            for(int j=-5;j<5;j++)
            {
                var paper=Color.Lerp(glow,Gold,.16f*Abs(j+.5f));
                var p=Ring(i,j);var q=Ring(i+.091f,j);var r=Ring(i+1,j);
                var u=Ring(i,j+1);var v=Ring(i+.091f,j+1);
                var l=Ring(i+.091f,j+.107f);var h=Ring(i+1,j+.107f);
                a.Quad(p,q,v,u,i%3==0?Cedar:Oak);
                a.Quad(q,r,h,l,(i+j)%2==0?Oak:Birch);
                a.Quad(l,h,Ring(i+1,j+1),v,paper);
            }
            for(int s=-1;s<=1;s+=2)
            {
                var q=c+Y(.266f*s);
                a.Rod(q,q+Y(.043f*s),.167f,.122f,Nut,15);
                a.Rod(q+Y(.019f*s),q+Y(.029f*s),.155f,.147f,Gold,15);
            }
            a.Rod(c-Y(.30f),c-Y(.412f),.008f,.009f,Cedar,5);
            a.Ball(c-Y(.398f),V(.035f,.042f,.035f),Russet,7);
            a.Rod(c-Y(.427f),c-Y(.592f),.026f,.038f,Russet,9);
            a.Rod(c-Y(.435f),c-Y(.448f),.032f,.032f,Gold,9);
            a.Glow(c,.816f,C("ffbc6375"));
        }
    }
}

