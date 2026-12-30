using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    // The ground, the outer paths and the guard rail belong to the court.
    internal static class SkylightStudio
    {
        static readonly Color Plaster=C("f3ddbb"), Butter=C("ffe9bc"), Lime=C("e6ceb1"),
            Ash=C("d8bf9f"), Stone=C("baa48a"), Cream=C("fff1cf"), Paper=C("ffe6af"),
            Ink=C("402f36"), Bark=C("553733"), Oak=C("865139"), Wood=C("b57549"),
            Honey=C("dc9b5e"), Brass=C("efb761"), Moss=C("437769"), Patina=C("395959"),
            Clay=C("ac4938"), Red=C("e07449"), Rose=C("a74844"), Blue=C("365571");
        static readonly Color[] Spines={Blue,Rose,C("7d864d"),Wood,C("4b7480"),Bark,
            C("d9a552"),Moss,C("735067"),C("a85f3b"),C("586088")};
        const float RidgeZ=.75f, Peak=6.28f, Jamb=1.36f, Spring=3.55f;
        const float Left=-1.56f, Right=.52f, Low=-2.55f, High=-.75f;
        static Vector3 P(float x,float y,float z)=>new Vector3(x,y,z);
        static Vector3 X(float x)=>Vector3.right*x;
        static Vector3 Y(float y)=>Vector3.up*y;
        static Vector3 Z(float z)=>Vector3.forward*z;
        static float H(float z)=>Peak-Abs(z-RidgeZ)*(z<RidgeZ?1.06f:.8f);

        internal static void Build(TideArt a,Vector3 origin)
        {
            Port(a,origin-X(3.38f),Vector3.left,2.94f,3.74f);
            Port(a,origin+Z(2.82f),Vector3.forward,3.26f,4.55f);
            Ends(a,origin);
            SouthWindow(a,origin);
            Roof(a,origin);
            Boards(a,origin);
            Library(a,origin+P(2.91f,0,.32f));
            Worktop(a,origin+P(-.52f,0,-2.04f));
            Chair(a,origin+P(-.91f,0,-1.14f));
            Plant(a,origin+P(-2.65f,.016f,-2.10f),.65f,Patina);
            Stop(a,origin+P(-2.65f,0,-2.10f),.72f,1.54f,.72f,false);
            Stack(a,origin+P(1.42f,.019f,-.53f),4,1.24f,7);
            Stop(a,origin+P(1.42f,0,-.53f),.58f,.285f,.48f,true);
        }

        // A cap on low objects also receives downward foot probes after a jump.
        static void Stop(TideArt a,Vector3 p,float w,float h,float d,bool cap)
        {
            a.Block(p+Y(h*.5f),P(w,h,d));
            if(cap)a.Walk(p+Y(h-.016f),P(w,.032f,d),Quaternion.identity);
        }

        // Width coordinates increase along up x normal. The underside and the
        // inboard face of every stone are real surfaces, including at the key.
        static void Port(TideArt a,Vector3 p,Vector3 n,float half,float baseTop)
        {
            var axis=Vector3.Cross(Vector3.up,n);
            Vector3 At(float x,float y,float d=0)=>p+x*axis+Y(y)+n*d;
            Vector3 Size(float w,float h,float d)=>n.x==0?P(w,h,d):P(d,h,w);
            void B(float x,float y,float w,float h,float d,Color c,float offset=0)
                =>a.Box(At(x,y,offset),Size(w,h,d),c);
            float Top(float x)=>n.x==0?baseTop:Min(4.54f,H(x)+.105f);
            const float trim=.23f, outside=Jamb+trim;
            for(int s=-1;s<=1;s+=2)
            {
                float width=half-outside, mid=s*(half+outside)*.5f;
                float top=n.x==0?baseTop:H(-2.94f);
                B(mid,top*.5f,width,top,.24f,Plaster);
                if(n.x!=0)
                {
                    float l=mid-width*.5f,r=mid+width*.5f;
                    // Each side meets its gable above the shoulder.
                    Upper(a,p,l,r,top,Top(l),Top(r));
                }
                B(s*(Jamb+.115f),Spring*.5f,trim,Spring,.39f,Bark);
                B(s*(Jamb+.044f),Spring*.5f,.061f,Spring,.431f,Wood);
                for(int i=0;i<8;i++)
                    B(s*(Jamb+.134f),Spring*(i+.5f)/8,.268f,Spring/8-.013f,
                        .165f+.009f*(i%3),i%3==1?Ash:Stone,.20f);
                B(s*(Jamb+.151f),.237f,.30f,.474f,.51f,Stone,.047f);
                B(s*(Jamb+.161f),Spring-.066f,.32f,.131f,.54f,Ash,.04f);
                B(mid,.365f,width,.73f,.31f,Stone);
                for(int row=0;row<3;row++)
                    for(int j=0;j<3;j++)
                        B(mid+width*(j-1)/3,(.5f+row)*.24f,width/3-.014f,.23f,.069f,
                            (j+2*row)%3==0?Stone:Ash,.176f);
                B(mid,.769f,width,.081f,.39f,Ash);
                B(s*(half-.122f),top*.5f,.239f,top,.38f,Bark);
                var foot=At(s*(outside+.074f),1.04f,.145f);
                a.Beam(foot,At(s*(half-.12f),top-.32f,.145f),.139f,.146f,Oak);
                float span=half-Jamb;
                a.Block(At(s*(Jamb+span*.5f),top*.5f,.047f),Size(span,top,.496f));
            }
            const int count=16;
            Vector3 Arc(int i,float inset)
            {
                float t=(i/(float)count-.5f)*PI;
                return At((Jamb+inset)*Sin(t),Spring+(.53f+inset)*Cos(t));
            }
            for(int i=0;i<count;i++)
            {
                void Band(float lo,float hi,float back,float face,Color c)
                {
                    var l=Arc(i,lo);var r=Arc(i+1,lo);var v=Arc(i,hi);var u=Arc(i+1,hi);
                    var f=n*face;var b=n*back;
                    a.Quad(l+f,r+f,u+f,v+f,c);
                    a.Quad(v+b,u+b,r+b,l+b,c);
                    a.Quad(l+b,r+b,r+f,l+f,c);
                    a.Quad(v+f,u+f,u+b,v+b,c);
                }
                Band(0,trim,-.19f,.192f,Bark);
                Band(.012f,.061f,-.211f,.203f,Wood);
                Band(.004f,.256f,.154f,.289f,i%3==1?Stone:Ash);
                var q=Arc(i,trim);var end=Arc(i+1,trim);
                float x=Vector3.Dot(q-p,axis),x2=Vector3.Dot(end-p,axis);
                var topL=At(x,Top(x));var topR=At(x2,Top(x2));var depth=n*.12f;
                a.Quad(q+depth,end+depth,topR+depth,topL+depth,Plaster);
                a.Quad(topL-depth,topR-depth,end-depth,q-depth,Plaster);
            }
            B(0,4.206f,.219f,.338f,.205f,Butter,.222f);
            a.Block(At(0,(Spring+4.54f)*.5f,.04f),Size(2*Jamb,4.54f-Spring,.523f));
            if(n.x==0)B(0,4.469f,6.94f,.154f,.436f,Bark);
        }

        // Trapezoids on the side walls, local horizontal is +Z.
        static void Upper(TideArt a,Vector3 p,float l,float r,float b,float h,float k)
        {
            var q=p+P(0,b,l);var u=p+P(0,b,r);var v=p+P(0,k,r);var w=p+P(0,h,l);
            var d=X(.12f);
            a.Quad(q-d,u-d,v-d,w-d,Plaster);
            a.Quad(w+d,v+d,u+d,q+d,Plaster);
        }

        static void Ends(TideArt a,Vector3 o)
        {
            var west=o-X(3.38f);var east=o+X(3.38f);
            a.Box(east+Y(1.14f),P(.24f,2.28f,5.88f),Plaster);
            a.Box(east+Y(.34f),P(.323f,.68f,5.88f),Stone);
            a.Block(east+Y(1.14f),P(.349f,2.28f,5.88f));
            Upper(a,east,-2.94f,RidgeZ,2.28f,H(-2.94f)+.05f,Peak+.05f);
            Upper(a,east,RidgeZ,2.94f,2.28f,Peak+.05f,H(2.94f)+.05f);
            // West spandrels have a level top at 4.54, except the south corner.
            // A continuous sloped strip closes the last few centimetres of pitch.
            float cross=-1.59f*Sin(3*PI/16);

            Upper(a,west,cross,.22f,4.54f,H(cross)+.099f,H(.22f)+.099f);
            Upper(a,west,1.28f,2.94f,4.54f,H(1.28f)+.099f,H(2.94f)+.099f);
            Upper(a,west,.22f,RidgeZ,5.60f,H(.22f)+.099f,Peak+.099f);
            Upper(a,west,RidgeZ,1.28f,5.60f,Peak+.099f,H(1.28f)+.099f);
            var c=west+P(0,5.07f,RidgeZ);
            for(int j=0;j<24;j++)
            {
                Vector3 Ray(int k)=>Z(Cos(k*PI/12))+Y(Sin(k*PI/12));
                var l=Ray(j);var r=Ray(j+1);
                var q=c+.43f*l;var u=c+.43f*r;
                var v=c+r*(.53f/Max(Abs(r.y),Abs(r.z)));
                var w=c+l*(.53f/Max(Abs(l.y),Abs(l.z)));
                var d=X(.12f);
                a.Quad(q+d,u+d,v+d,w+d,Plaster);
                a.Quad(w-d,v-d,u-d,q-d,Plaster);
                a.Quad(q-d,u-d,u+d,q+d,Oak);
                a.Beam(q-X(.122f),u-X(.122f),.086f,.097f,Bark);
                a.Beam(q+X(.123f),u+X(.123f),.079f,.074f,Wood);
                if(j%4==0)a.Rod(c,q,.027f,.018f,Oak,5);
            }
            a.Rod(c-X(.171f),c+X(.163f),.082f,.077f,Brass,8);
            a.Box(west+P(-.126f,4.502f,.77f),P(.163f,.152f,4.32f),Bark);
            for(int s=-1;s<=1;s+=2)
            {
                var heel=west+P(-.143f,4.532f,.75f+s*.638f);
                a.Beam(heel,heel+Y(.997f),.133f,.128f,Oak);
                a.Beam(heel+Y(.63f),heel+Z(s*.829f),.103f,.12f,Bark);
            }
            for(int s=-1;s<=1;s+=2)a.Block(west+P(-.033f,1.78f,s*1.425f),P(.374f,3.56f,.13f));
            // Seal each gable up to its sloping tile bed, leaving the door free.
            for(int k=0;k<8;k++)
            {
                float l=-2.94f+.735f*k,r=l+.735f;
                float h=H(Clamp(RidgeZ,l,r))+.12f;
                a.Block(east+P(0,(h+2.28f)/2,(l+r)/2),P(.31f,h-2.28f,.735f));
                float b=l>=1.36f||r<=-1.36f?H(-2.94f):3.55f;
                if(h>b)a.Block(west+P(-.033f,(h+b)/2,(l+r)/2),P(.374f,h-b,.735f));
            }
        }

        static void SouthWindow(TideArt a,Vector3 o)
        {
            var p=o-Z(2.82f);
            const float top=2.63f;
            a.Block(p+Y(top/2),P(6.53f,top,.386f));
            a.Box(p+P(-1.02f,top/2,0),P(4.48f,top,.24f),Plaster);
            a.Box(p+P(3.07f,top/2,0),P(.38f,top,.24f),Plaster);
            var c=p+X(2.05f);
            a.Box(c+Y(.25f),P(1.66f,.50f,.24f),Plaster);
            a.Box(c+Y(2.395f),P(1.66f,.47f,.24f),Plaster);
            a.Box(p+Y(.195f),P(6.52f,.39f,.35f),Stone);
            a.Box(p+Y(2.28f),P(6.92f,.19f,.362f),Bark);
            a.Box(c+P(0,.456f,.055f),P(2.02f,.095f,.49f),Wood);
            a.Box(c+P(0,.49f,.059f),P(2.04f,.045f,.505f),Honey);
            for(int s=-1;s<=1;s+=2)
            {
                a.Box(c+P(.826f*s,1.33f,0),P(.113f,1.788f,.331f),Oak);
                a.Box(c+P(.757f*s,1.33f,0),P(.032f,1.644f,.304f),Honey);
                a.Box(c+P(0,1.33f+.818f*s,0),P(1.64f,.091f,.313f),Wood);
                for(int i=0;i<6;i++)
                {
                    float x=s*(.716f+i*.054f);
                    var edge=c+P(x,2.233f,.231f+.032f*(i%2));
                    a.Rod(edge,edge+P(s*.119f,-1.845f-.03f*Sin(2*i),.084f),
                        .041f,.051f,i%2==0?Patina:Moss,6);
                }
            }
            a.Rod(c+P(-1.11f,2.24f,.226f),c+P(1.11f,2.24f,.226f),.032f,.032f,Brass,8);
            a.Box(c+Y(1.33f),P(1.56f,.051f,.11f),Oak);
            a.Box(c+Y(1.33f),P(.048f,1.58f,.119f),Oak);
        }

        static void Roof(TideArt a,Vector3 o)
        {
            // The south cut is exactly six courses high. All dimensions are
            // vertical, not measured perpendicular to the sheathing.
            const float side=3.64f;
            Vector3 At(float x,float z)=>o+P(x,H(z),z);
            for(int s=-1;s<=1;s+=2)
            {
                int rows=s<0?13:9;
                float step=s<0?.30f:.288f;
                for(int i=0;i<rows;i++)
                {
                    float z=RidgeZ+i*step*s,next=z+step*s;
                    bool split=s<0&&i>=5&&i<11;
                    void Strip(float x,float end)
                    {
                        var q=At(x,z);var r=At(end,z);var u=At(end,next);var v=At(x,next);
                        var d=Y(.292f);
                        if(s>0)
                        {
                            a.Quad(q,r,u,v,Lime);
                            a.Quad(v+d,u+d,r+d,q+d,Bark);
                        }
                        else
                        {
                            a.Quad(v,u,r,q,Lime);
                            a.Quad(q+d,r+d,u+d,v+d,Bark);
                        }
                        float h=Min(H(z),H(next))-.014f;
                        float h2=Max(H(z),H(next))+.42f;
                        float xl=x<=-side?x-.106f:x,xr=end>=side?end+.106f:end;
                        a.Block(o+P((xl+xr)/2,(h+h2)/2,(z+next)/2),P(xr-xl,h2-h,step+.004f));
                        // Stagger the joint and clip both end tiles to this bay.
                        for(int j=0;j<15;j++)
                        {
                            float l=Max(x,-side+.52f*(j-.5f*(i%2)))+.004f;
                            float rgt=Min(end,-side+.52f*(j+1-.5f*(i%2)))-.004f;
                            if(l>=rgt)continue;
                            float t=((23*j+51*i+j*i*11+37*s+64)%61)/60f;
                            var color=Color.Lerp(Clay,Red,.11f+.79f*t);
                            var dark=Color.Lerp(color,Ink,.44f);
                            var heel=At(0,z)+Y(.285f);
                            var toe=At(0,next)+Y(.36f+.018f*t)+Z(s*.034f);
                            var lip=toe+Z(s*.017f)-Y(.032f);
                            var foot=lip-Y(.142f);
                            var left=X(s<0?l:rgt);var right=X(s<0?rgt:l);
                            a.WashQuad(heel+left,heel+right,toe+right,toe+left,dark,dark,color,color);
                            a.Quad(toe+left,toe+right,lip+right,lip+left,Color.Lerp(color,Butter,.17f));
                            a.Quad(lip+left,lip+right,foot+right,foot+left,dark);
                            a.Quad(heel+left,toe+left,lip+left,foot+left,dark);
                            a.Quad(foot+right,lip+right,toe+right,heel+right,dark);
                        }
                    }
                    if(split){Strip(-side,Left);Strip(Right,side);}
                    else Strip(-side,side);
                }
                float edge=RidgeZ+step*rows*s;
                a.Block(At(0,edge)+Y(.145f),P(7.51f,.47f,.248f));
                a.Box(At(0,edge)+Y(.125f),P(7.47f,.427f,.162f),Bark);
                a.Box(At(0,edge)+P(0,.181f,.084f*s),P(7.51f,.097f,.073f),Wood);
                foreach(float x in new[]{-3.639f,-3.09f,Left-.089f,Right+.089f,2.08f,3.09f,3.639f})
                {
                    bool verge=Abs(x)>3.5f;
                    var delta=Y(verge?.146f:-.024f);
                    a.Beam(At(x,RidgeZ)+delta,At(x,edge)+delta,verge?.176f:.157f,verge?.388f:.176f,verge?Bark:Oak);
                    if(verge)a.Beam(At(x,RidgeZ)+Y(.33f),At(x,edge)+Y(.33f),.187f,.085f,Clay);
                }
            }
            var peak=At(0,RidgeZ);
            a.Block(peak+Y(.177f),P(7.48f,.81f,.385f));
            a.Box(peak-Y(.06f),P(7.44f,.32f,.29f),Bark);
            for(int i=0;i<14;i++)
            {
                var q=peak+P(-3.73f+.53f*i,.383f,0);
                a.Rod(q,q+X(.555f),.157f,.194f,i%2==0?Clay:Red,8);
            }
            for(int j=0;j<2;j++)
            {
                float x=j==0?Left:Right,z=j==0?Low:High;
                float sign=j==0?1:-1;
                a.Beam(At(x,Low)+Y(.153f),At(x,High)+Y(.153f),.132f,.473f,Wood);
                a.Beam(At(x,Low)+X(sign*.061f),At(x,High)+X(sign*.061f),.058f,.102f,Honey);
                a.Box(At(-.52f,z)+Y(.142f),P(2.22f,.579f,.154f),Wood);
                a.Box(At(-.52f,z)+P(0,.025f,sign*.077f),P(2.083f,.125f,.048f),Honey);
                a.Box(At(-.52f,z)+Y(.405f),P(2.24f,.092f,.179f),Patina);
            }
            var latch=At(-.52f,Low)+P(0,.143f,.092f);
            a.Rod(latch,latch+Z(.121f),.031f,.026f,Brass,7);
            a.Rod(latch+Z(.121f),latch+Z(.121f)+X(.159f),.03f,.021f,Brass,7);
        }
        static void Boards(TideArt a,Vector3 o)
        {
            // Visual timber veneer only. Pigment on the board faces carries the
            // falloff and the square casement shadow on lower graphics settings.
            a.Box(o+Y(.002f),P(6.54f,.009f,5.43f),Bark);
            Color lit=C("ffdb93");
            for(int i=0;i<24;i++)
            {
                float l=-3.26f+6.52f*i/24+.003f,r=l+6.52f/24-.006f;
                var grain=Color.Lerp(Oak,Honey,.26f+.37f*(i*19%23)/22f);
                Color Tint(float x,float z)
                {
                    float nx=Abs(x+.27f*(z+2.7f)-2.05f),nz=Abs(z+1.44f);
                    float shine=InverseLerp(.9f,.71f,nx)*InverseLerp(.96f,.82f,nz)*
                        InverseLerp(.01f,.15f,nx)*InverseLerp(.018f,.13f,nz);
                    float dim=.44f*InverseLerp(-1.21f,-1.83f,z)*InverseLerp(1.77f,1.23f,Abs(x+.52f));
                    return Color.Lerp(Color.Lerp(grain,Bark,dim),lit,shine*.8f);
                }
                for(int j=0;j<30;j++)
                {
                    float z=-2.7f+.18f*j,t=z+.18f-((j+i*3)%13==0?.009f:0);
                    a.WashQuad(o+P(l,.012f,z),o+P(l,.012f,t),o+P(r,.012f,t),o+P(r,.012f,z),
                        Tint(l,z),Tint(l,t),Tint(r,t),Tint(r,z));
                }
            }
            a.Box(o-X(3.369f),P(.247f,.028f,2.716f),Wood);
            a.Box(o+Z(2.818f),P(2.716f,.028f,.247f),Wood);
            // Three bands of woven border with repeating contrasting diamonds.
            var rug=o+P(1.39f,.014f,.12f);
            for(int i=0;i<4;i++)
            {
                float w=.917f-i*.049f,d=1.204f-i*.049f;
                var c=rug+Y(i*.0012f);
                a.Quad(c-X(w)-Z(d),c-X(w)+Z(d),c+X(w)+Z(d),c+X(w)-Z(d),
                    i==0?Patina:i==1?Paper:i==2?Rose:C("be8d68"));
            }
            for(int i=-2;i<=2;i++)
                for(int j=-3;j<=3;j++)
                {
                    var c=rug+P(.29f*i,.0047f,.283f*j);
                    a.Quad(c-X(.104f),c+Z(.12f),c+X(.104f),c-Z(.12f),(i+j)%2==0?Rose:Honey);
                }
        }

        static void Stack(TideArt a,Vector3 p,int n,float scale,int seed)
        {
            for(int i=0;i<n;i++)
            {
                var q=p+Y(i*.054f*scale);
                float angle=11*Sin(3.42f*i+seed);
                Color cover=Spines[(i*3+seed)%Spines.Length];
                a.Box(q+Y(.005f*scale),P(.373f,.01f,.277f)*scale,cover,angle);
                a.Box(q+Y(.027f*scale),P(.354f,.034f,.262f)*scale,Paper,angle);
                a.Box(q+Y(.049f*scale),P(.373f,.01f,.277f)*scale,cover,angle);
                var spine=Quaternion.Euler(0,angle,0)*Z(.134f*scale);
                a.Box(q+spine+Y(.027f*scale),P(.374f,.052f,.016f)*scale,cover,angle);
                if(i==n-1)
                {
                    a.Box(q+Y(.055f*scale),P(.22f,.003f,.122f)*scale,Brass,angle);
                    a.Box(q+Y(.057f*scale),P(.198f,.003f,.101f)*scale,cover,angle);
                    a.Box(q+Y(.059f*scale),P(.119f,.003f,.018f)*scale,Paper,angle);
                }
            }
        }

        static void Volumes(TideArt a,Vector3 p,Vector3 n,int count,int seed)
        {
            var axis=Vector3.Cross(Vector3.up,n);
            Vector3 At(float x,float y,float d)=>p+x*axis+Y(y)+d*n;
            for(int i=0;i<count;i++)
            {
                float x=.09f*i,h=.233f+.012f*((seed+7*i)%9);
                var c=Spines[(3*i+seed)%Spines.Length];
                float d=.114f+.009f*(i%3);
                var q=At(x,h/2,0);
                a.Box(q,n.x==0?P(.085f,h,d*2):P(d*2,h,.085f),c);
                var e=axis*.037f;
                foreach(float y in new[]{.032f,h-.049f})
                {
                    var f=At(x,y,d+.002f);
                    a.Quad(f-e,f+e,f+e+Y(.008f),f-e+Y(.008f),Brass);
                }
                if(i%3==0)
                {
                    var f=At(x,.122f,d+.002f);
                    a.Quad(f-e,f+e,f+e+Y(.046f),f-e+Y(.046f),Paper);
                }
            }
        }

        static void Library(TideArt a,Vector3 p)
        {
            a.Box(p+X(.211f)+Y(1.263f),P(.062f,2.52f,2.20f),Bark);
            for(int s=-1;s<=1;s+=2)
            {
                a.Box(p+P(0,1.28f,1.10f*s),P(.482f,2.53f,.084f),Oak);
                a.Box(p+P(-.243f,1.282f,1.101f*s),P(.041f,2.535f,.068f),Wood);
                a.Box(p+P(-.041f,.38f,.54f*s),P(.405f,.56f,1.053f),Wood);
                a.Box(p+P(-.249f,.38f,.54f*s),P(.022f,.413f,.916f),Oak);
                a.Ball(p+P(-.28f,.436f,.169f*s),P(.044f,.037f,.037f),Brass,6);
            }
            a.Box(p+Y(.071f),P(.513f,.121f,2.32f),Bark);
            for(int i=0;i<=4;i++)
            {
                float y=.705f+.45f*i;
                a.Box(p+Y(y),P(.511f,.066f,2.23f),Oak);
                a.Box(p+P(-.259f,y+.015f,0),P(.029f,.036f,2.217f),Wood);
                if(i==4)break;
                for(int s=-1;s<=1;s+=2)
                {
                    var q=p+P(-.059f,y+.033f,.53f*s);
                    if(i==1&&s==-1)Stack(a,q,5,1.03f,6);
                    else Volumes(a,q-Z(.438f),Vector3.left,9+(i+1)%2,2*i+s+3);
                }
            }
            a.Box(p+Y(1.607f),P(.477f,1.787f,.068f),Wood);
            a.Box(p+Y(2.572f),P(.576f,.08f,2.39f),Honey);
            Stack(a,p+P(-.024f,2.612f,-.632f),3,1.09f,1);
            Plant(a,p+P(-.013f,2.612f,.621f),.297f,Clay);
            Stop(a,p,.589f,2.612f,2.365f,false);
        }

        static void Worktop(TideArt a,Vector3 p)
        {
            // A narrow bookcase forms the desk's rear stretcher.
            for(int s=-1;s<=1;s+=2)
            {
                a.Box(p+P(s*1.397f,.435f,0),P(.078f,.855f,.856f),Oak);
                a.Box(p+P(s*1.397f,.412f,.43f),P(.094f,.796f,.046f),Wood);
            }
            a.Box(p+P(0,.441f,-.402f),P(2.76f,.854f,.057f),Bark);
            a.Box(p+P(0,.439f,-.242f),P(.059f,.851f,.318f),Oak);
            for(int i=0;i<2;i++)
            {
                float y=.091f+.379f*i;
                a.Box(p+P(0,y,-.241f),P(2.76f,.052f,.354f),Wood);
                for(int s=-1;s<=1;s+=2)
                    Volumes(a,p+P(.661f*s-.512f,y+.026f,-.224f),Vector3.forward,12,5+i+s);
            }
            a.Box(p+Y(.849f),P(2.979f,.082f,.943f),Oak);
            a.Box(p+Y(.894f),P(2.989f,.032f,.947f),Wood);
            a.Box(p+P(0,.883f,.475f),P(2.961f,.018f,.016f),Honey);
            var q=p+Y(.91f);
            for(int i=0;i<16;i++)
            {
                float l=(i-8)*.182f,r=l+.182f;
                Color Tint(float x)=>Color.Lerp(Wood,Paper,.84f*InverseLerp(1.202f,.559f,Abs(x)));
                a.WashQuad(q+P(l,.001f,-.452f),q+P(l,.001f,.451f),q+P(r,.001f,.451f),q+P(r,.001f,-.452f),
                    Tint(l),Tint(l),Tint(r),Tint(r));
            }
            Stack(a,q+P(1.168f,.002f,.185f),4,1.08f,2);
            Stack(a,q+P(-1.183f,.002f,.121f),2,.979f,4);
            Plant(a,q+P(1.273f,.002f,-.253f),.216f,Cream);
            Plant(a,q+P(-1.207f,.002f,-.259f),.173f,Clay);
            var page=q+P(.52f,.014f,.207f);
            a.Box(page,P(.766f,.019f,.434f),Rose);
            for(int s=-1;s<=1;s+=2)
            {
                var f=page+P(s*.178f,.029f,0);
                var tilt=Quaternion.Euler(0,0,s*4.5f);
                a.Cube(f,P(.347f,.024f,.411f),tilt,Cream);
                for(int j=0;j<8;j++)
                {
                    float w=.213f+.029f*Sin(7*j+s);
                    a.Cube(f+P(0,.014f,.132f-j*.038f),P(w,.003f,j==0?.012f:.005f),tilt,j==0?Rose:Patina);
                }
            }
            a.Rod(page+P(-.298f,.047f,.162f),page+P(-.072f,.054f,-.107f),.011f,.007f,Blue,6);
            // Hinged field atlas with a painted sunrise on the angled reading plate.
            var hinge=q+P(-.121f,.027f,-.145f);
            a.Box(hinge+Z(.144f),P(.518f,.032f,.302f),Patina);
            var frame=Quaternion.Euler(-14,0,0);
            Vector3 On(float x,float y,float d)=>hinge+frame*P(x,y,d);
            a.Cube(On(0,.191f,0),P(.515f,.382f,.036f),frame,Ink);
            a.WashQuad(On(-.235f,.021f,.019f),On(.235f,.021f,.019f),On(.235f,.356f,.019f),
                On(-.235f,.356f,.019f),Rose,Red,Brass,Paper);
            a.Rod(On(-.132f,.239f,.019f),On(-.132f,.239f,.022f),.063f,.063f,Cream,12);
            for(int i=0;i<4;i++)
            {
                float x=-.235f+.114f*i;
                a.Tri(On(x,.024f,.023f),On(x+.122f,.024f,.023f),On(x+.092f,.115f+i*.025f,.023f),Blue);
            }
            Lamp(a,q+P(.658f,.003f,-.25f));
            var cup=q+P(-.731f,.003f,-.265f);
            a.Rod(cup,cup+Y(.194f),.074f,.09f,Patina,9);
            for(int i=-2;i<=2;i++)
                a.Rod(cup+Y(.135f),cup+P(i*.058f,.363f+.043f*Cos(4*i),.034f*Sin(i)),.011f,.009f,i%2==0?Brass:Rose,5);
            Stop(a,p,2.99f,.91f,.948f,true);
        }
        static void Lamp(TideArt a,Vector3 p)
        {
            a.Rod(p,p+Y(.045f),.135f,.101f,Moss,10);
            var hinge=p+P(.165f,.531f,0);
            var top=p+P(-.32f,.781f,-.019f);
            for(int s=-1;s<=1;s+=2)
            {
                var dz=Z(s*.022f);
                a.Rod(p+dz,hinge+dz,.012f,.012f,Patina,6);
                a.Rod(hinge+dz,top+dz,.012f,.012f,Patina,6);
            }
            a.Rod(hinge-Z(.051f),hinge+Z(.051f),.029f,.029f,Brass,8);
            a.Rod(top,top-Y(.092f),.029f,.044f,Brass,8);
            a.Rod(top-Y(.068f),top-Y(.225f),.052f,.134f,Moss,12);
            a.Rod(top-Y(.226f),top-Y(.24f),.137f,.137f,Honey,12);
            a.Ball(top-Y(.238f),P(.087f,.058f,.087f),Cream,8);
            a.Glow(top-Y(.264f),.27f,C("ffd49177"));
        }

        static void Chair(TideArt a,Vector3 p)
        {
            for(int s=-1;s<=1;s+=2)
            {
                for(int t=-1;t<=1;t+=2)
                    a.Rod(p+P(s*.278f,.013f,t*.237f),p+P(.196f*s,.461f,t*.183f),.021f,.036f,Bark,7);
                a.Rod(p+P(.245f*s,.172f,-.226f),p+P(.245f*s,.172f,.226f),.017f,.017f,Oak,6);
            }
            a.Rod(p+P(-.237f,.23f,0),p+P(.237f,.23f,0),.022f,.022f,Oak,6);
            a.Rod(p+Y(.431f),p+Y(.492f),.298f,.318f,Oak,14);
            a.Ball(p+Y(.493f),P(.282f,.044f,.281f),C("a05440"),12);
            Vector3 Bow(int i,float h)
            {
                float t=i*.289f;
                return p+P(Sin(t)*(.289f+h*.083f),.47f+h*.546f,Cos(t)*.289f+h*.057f);
            }
            for(int i=-4;i<=4;i++)
            {
                a.Rod(Bow(i,0),Bow(i,1),.013f,.017f,Oak,6);
                if(i<4)a.Rod(Bow(i,1),Bow(i+1,1),.035f,.035f,Wood,7);
            }
            Stop(a,p,.60f,.522f,.604f,true);
            Stop(a,p+Z(.272f),.674f,1.05f,.146f,true);
        }

        static void Plant(TideArt a,Vector3 p,float h,Color pot)
        {
            Vector3 At(float t)=>p+Y(t*h);
            a.Rod(p,At(.14f),.368f*h,.48f*h,pot,10);
            a.Rod(At(.14f),At(.88f),.48f*h,.57f*h,pot,10);
            a.Rod(At(.88f),At(1),.598f*h,.61f*h,Color.Lerp(pot,Butter,.32f),10);
            a.Rod(At(1),At(1.012f),.531f*h,.536f*h,Bark,10);
            for(int i=0;i<14;i++)
            {
                float phi=i*2.40f;
                var dir=P(Sin(phi),0,Cos(phi));
                var across=Vector3.Cross(Vector3.up,dir);
                float u=i/13f;
                var foot=At(1)+dir*(h*.14f);
                var baseLeaf=At(1.31f+u*.68f)+dir*(h*.32f);
                var tip=At(1.33f+u*1.356f)+dir*((1.19f-.61f*u)*h);
                var c=Color.Lerp(C("23584c"),C("86ab58"),u);
                var vein=Color.Lerp(c,Paper,.39f);
                a.Rod(foot,baseLeaf,.021f*h,.014f*h,Moss,5);
                // A bowed midrib and two folded blades. The back is painted a
                // cooler colour because it remains visible from the desk.
                Vector3 Mid(float t)=>Vector3.Lerp(baseLeaf,tip,t)+Y(h*.291f*Sin(PI*t));
                Vector3 Side(float t,float s)=>Mid(t)+(s*across*.202f-Vector3.up*.079f)*(h*Sin(PI*t));
                for(int k=0;k<4;k++)
                {
                    float t=k*.25f,t2=t+.25f;
                    var l=Mid(t);var r=Mid(t2);
                    for(int s=-1;s<=1;s+=2)
                    {
                        var q=Side(t,s);var v=Side(t2,s);
                        if(s<0){var tmp=l;l=r;r=tmp;tmp=q;q=v;v=tmp;}
                        if(k==0||k==3)
                        {
                            var w=(k==0)==(s>0)?v:q;
                            a.Tri(l,r,w,c);
                            a.Tri(w,r,l,Moss);
                        }
                        else
                        {
                            a.WashQuad(l,r,v,q,vein,vein,c,c);
                            a.Quad(q,v,r,l,Moss);
                        }
                        if(s<0){var tmp=l;l=r;r=tmp;}
                    }
                }
            }
        }
    }
}
