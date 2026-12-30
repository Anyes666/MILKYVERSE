using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    // Winter ridge. The kitchen opens directly into a rock-cut sleeping chamber.
    // The only walk surface is the low mortar bed. All other bounds are barriers.
    internal static class LimestoneInn
    {
        static readonly Vector3 X=Vector3.right, Y=Vector3.up, Z=Vector3.forward;
        static readonly Color
            ink=C("1d283b"), blue=C("30455f"), slate=C("516f85"), ice=C("8cacc0"),
            snow=C("e5f5f6"), mortar=C("716461"), lime=C("e5cba2"), sand=C("ad9381"),
            wood=C("693d32"), oak=C("a0613e"), honey=C("cf9358"), gilt=C("edbb71"),
            brass=C("ab6d40"), copper=C("508083"), clay=C("b66241"), cream=C("fff1d3"),
            silk=C("f4d2ac"), fold=C("a26c60"), fire=C("ffaf48"), hot=C("fff2a3"),
            halo=C("ffac59de"), coal=C("301d25");
        const float Tau=2*PI;
        static Vector3 V(float x,float y,float z) => new Vector3(x,y,z);
        static Color Mix(Color a,Color b,float t) => Color.Lerp(a,b,t);
        static float Grain(int i) => ((i*37+17)%101)/100f;

        internal static void Build(TideArt a,Vector3 o)
        {
            Flags(a,o);
            Kitchen(a,o);
            Hollow(a,o);
            Fireplace(a,o+V(-4.10f,0,-3.75f));
            Pottery(a,o+V(4.49f,0,-3.73f));
            Bed(a,o+Z*5.96f);
            for(int s=-1;s<=1;s+=2) Shrine(a,o+V(s*2.75f,0,4.90f),s);
        }

        // Split corners and a shallow chamfer. The back of each stone is
        // buried in continuous backing, even along the jagged course joints.
        static void Chip(TideArt a,Vector3 p,Vector3 u,Vector3 v,float w,float h,float d,Color c,int seed)
        {
            var n=Vector3.Cross(v,u);
            float b=Min(.115f,Min(w,h)*.28f), l=b*(.48f+.52f*Grain(seed));
            w*=.5f; h*=.5f;
            Vector3 Pt(int i)
            {
                switch(i)
                {
                    case 0:return u*(-w+l)-v*h;
                    case 1:return u*(w-b)-v*h;
                    case 2:return u*w-v*(h-l);
                    case 3:return u*w+v*(h-b);
                    case 4:return u*(w-l)+v*h;
                    case 5:return u*(-w+b)+v*h;
                    case 6:return -u*w+v*(h-.63f*b);
                    default:return -u*w-v*(h-b);
                }
            }
            var q=p+n*d;
            Vector3 prev=Pt(7);
            var shade=Mix(c,ink,.26f);
            for(int i=0;i<8;i++)
            {
                var next=Pt(i);
                var t=q+prev*.954f;
                var r=q+next*.954f;
                a.WashQuad(p+prev,t,r,p+next,shade,c,c,shade);
                if(i>0 && i<7) a.Tri(q+Pt(7)*.954f,r,t,c);
                prev=next;
            }
        }

        static void Flags(TideArt a,Vector3 o)
        {
            a.Floor(o+V(0,.026f,.06f),new Vector2(10.32f,16.42f),.048f,ink);
            for(int row=0;row<15;row++)
            for(int j=0;j<7;j++)
            {
                float Edge(int k) => -5.15f+k*(10.30f/7)+((k==0||k==7)?0:.42f*Sin(row*5+k*.61f));
                float x=(Edge(j)+Edge(j+1))*.5f, z=-8.14f+(row+.5f)*1.093f;
                var c=Mix(row<7?sand:slate,row<7?lime:blue,Grain(row*13+j)*.76f);
                float heat=1/(1+.48f*((x+3.72f)*(x+3.72f)+(z+3.75f)*(z+3.75f)));
                Chip(a,o+V(x,.021f,z),X,Z,Edge(j+1)-Edge(j)-.009f,1.084f,.024f,
                    Mix(c,honey,.80f*heat),row*7+j);
            }
        }

        static void Courses(TideArt a,Vector3 p,Vector3 right,float span,float height,
            int across,int rows,Color low,Color high)
        {
            float h=height/rows;
            for(int j=0;j<rows;j++)
            for(int k=0;k<across;k++)
            {
                float Edge(int i) => span*((i+((i==0||i==across)?0:
                    .24f*Sin(j*2.71f+i*1.58f)))/across-.5f);
                int id=j*23+k*17;
                var c=Mix(low,high,.13f+.72f*Grain(id));
                Chip(a,p+right*((Edge(k)+Edge(k+1))*.5f)+Y*((j+.5f)*h),right,Y,
                    Edge(k+1)-Edge(k)-.009f,h-.009f,.063f+.046f*Grain(id+11),c,id);
            }
        }

        // Sweep from the left spring to the right one. The horizontal axis
        // points right as seen by someone standing in front of the opening.
        static Vector3 Arch(Vector3 p,Vector3 u,float r,float spring,float rise,float t,float extra=0)
        {
            float angle=(t-.5f)*PI;
            return p+u*((r+extra)*Sin(angle))+Y*(spring+(rise+extra)*Cos(angle)*(1-.19f*Abs(Sin(angle))));
        }

        static void Ring(TideArt a,Vector3 p,Vector3 u,float r,float spring,float rise,
            float rim,float depth,Color c,Color high,int count)
        {
            var n=Vector3.Cross(Y,u);
            for(int j=0;j<count;j++)
            {
                bool key=j==count/2;
                float t=j/(float)count, b=(j+1f)/count;
                var f=n*(key?.042f:.009f);
                Vector3 At(float k,float edge) => Arch(p,u,r,spring,rise,k,edge)+f;
                var l=At(t,0); var v=At(t,rim);
                var m=At(b,0); var w=At(b,rim);
                var d=-n*depth-f;
                var tint=Mix(c,high,key?.94f:.12f+.53f*Grain(j));
                var e=n*(rim*.12f);
                var g=At(t+.073f/count,.11f*rim)+e; var h=At(t+.073f/count,.9f*rim)+e;
                var i=At(b-.073f/count,.9f*rim)+e; var k1=At(b-.073f/count,.11f*rim)+e;
                a.Quad(l,m,m+d,l+d,c);
                a.Quad(v+d,w+d,w,v,tint);
                a.Quad(l+d,v+d,v,l,c);
                a.Quad(m,w,w+d,m+d,c);
                a.Quad(l+d,m+d,w+d,v+d,c);
                a.Quad(l,v,h,g,c);
                a.Quad(v,w,i,h,high);
                a.Quad(w,m,k1,i,c);
                a.Quad(m,l,g,k1,c);
                a.WashQuad(g,h,i,k1,tint,high,tint,tint);
            }
        }

        // The front wall and the kiln hood share a through-cut arch, with
        // separate soffit, front, back and sloped cap. No panel spans the air.
        static void Portal(TideArt a,Vector3 p,Vector3 u,float half,float r,float spring,float rise,
            float peak,float slope,float depth,float rim,Color body,Color trim,Color pale)
        {
            var n=Vector3.Cross(Y,u);
            var back=-n*depth;
            const int count=16;
            Vector3 Top(Vector3 b) => b+Y*(peak-(b-p).y-slope*Abs(Vector3.Dot(u,b-p)));
            void Span(Vector3 l,Vector3 m,bool reveal)
            {
                var v=Top(l); var w=Top(m);
                a.Quad(l,v,w,m,body);
                a.Quad(l+back,m+back,w+back,v+back,body);
                a.Quad(v,v+back,w+back,w,body);
                if(reveal) a.Quad(l,m,m+back,l+back,body);
            }
            for(int i=0;i<count;i++)
                Span(Arch(p,u,r,spring,rise,i/(float)count),Arch(p,u,r,spring,rise,(i+1f)/count),true);
            for(int s=-1;s<=1;s+=2)
            {
                var l=p+u*(s*r); var m=p+u*(s*half);
                Span(s<0?m:l,s<0?l:m,false);
                var f=Top(m);
                if(s<0)
                {
                    a.Quad(l,l+Y*spring,l+Y*spring+back,l+back,body);
                    a.Quad(m,m+back,f+back,f,body);
                }
                else
                {
                    a.Quad(l,l+back,l+Y*spring+back,l+Y*spring,body);
                    a.Quad(m,f,f+back,m+back,body);
                }
                var pier=l+u*(s*rim*.5f);
                var size=u==X?V(rim,spring,depth+.15f):V(depth+.15f,spring,rim);
                a.Box(pier+Y*(spring*.5f)+back*.5f+n*.061f,size,trim);
                Courses(a,pier+n*.124f,u,rim,spring,1,r>2?6:4,trim,pale);
            }
            Ring(a,p+n*.145f,u,r,spring,rise,rim,depth+.17f,trim,pale,17);
        }

        static void Kitchen(TideArt a,Vector3 o)
        {
            var front=o-Z*7.63f;
            Portal(a,front,X,5.39f,2.27f,3.44f,1.55f,6.79f,.377f,.55f,.445f,mortar,sand,lime);
            a.Block(front+V(0,5.10f,.20f),V(4.54f,3.20f,.94f));
            for(int s=-1;s<=1;s+=2)
            {
                Courses(a,front+X*(4.03f*s)+Z*.007f,X,2.61f,4.72f,3,8,sand,lime);
                Courses(a,front+X*(3.86f*s)+Z*.543f,-X,3.13f,4.7f,3,8,sand,lime);
                a.Block(front+V(3.82f*s,2.49f,.19f),V(3.18f,4.98f,.96f));
                var side=o+V(5.18f*s,0,-3.66f);
                a.Box(side+Y*2.375f,V(.49f,4.75f,6.90f),mortar);
                Courses(a,side-X*(s*.237f),Z*(-s),6.85f,4.68f,7,8,sand,lime);
                Courses(a,side+X*(s*.235f),Z*s,6.88f,4.69f,6,7,slate,ice);
                a.Block(side+Y*2.39f,V(.95f,4.78f,7.36f));
                a.Rod(side+V(-s*.28f,4.57f,-3.97f),side+V(-s*.28f,4.57f,3.69f),.216f,.19f,wood);
                // Open gable trusses below the decking. The snow lip rolls out
                // beyond the split boards, leaving their end grain visible.
                Vector3 Pitch(float x,float z) => o+V(x*s,6.72f-.377f*x,z);
                for(int k=0;k<13;k++)
                {
                    float t=k*5.82f/13, b=(k+1)*5.82f/13, mid=(t+b)*.5f;
                    var p=Pitch(mid,-4.09f);
                    a.Beam(p-Z*4.22f,p+Z*4.22f,.477f,.124f,k%3==1?oak:wood);
                    var start=Pitch(t,-4.14f)+Y*.147f;
                    var end=Pitch(b,-4.14f)+Y*.147f;
                    a.Beam(start,end,8.59f,.256f,k%4==1?Mix(snow,ice,.16f):snow);
                }
                for(int i=0;i<7;i++)
                {
                    float z=-8.15f+i*1.30f;
                    var foot=Pitch(5.85f,z)-Y*.16f;
                    var head=Pitch(0,z)-Y*.16f;
                    a.Rod(foot,head,.162f,.145f,i%2==0?oak:honey,7);
                    a.Rod(foot-Z*.123f,head-Z*.123f,.033f,.022f,wood,5);
                    if(i%2==0)
                    {
                        a.Rod(Pitch(4.88f,z)-Y*.30f,o+V(s*2.38f,4.92f,z),.123f,.139f,oak,7);
                        a.Rod(o+V(s*2.39f,4.92f,z),Pitch(1.25f,z)-Y*.21f,.108f,.128f,honey,7);
                    }
                }
                for(int j=0;j<9;j++)
                {
                    var p=Pitch(5.81f,-7.98f+j*.919f)+Y*.052f;
                    a.Ball(p,V(.212f,.198f+.089f*Grain(j),.52f),snow,7);
                    if(j%3!=2) a.Rod(p-Y*.123f,p-Y*(.44f+.32f*Grain(j)),.072f,0,ice,5);
                }
                var corner=front+V(s*4.81f,0,-.185f);
                a.Rod(corner,corner+Y*4.76f,.225f,.178f,wood);
                a.Rod(corner,corner+Y*.46f,.34f,.312f,slate);
                a.Rod(corner+Y*.46f,corner+Y*.546f,.315f,.261f,ice);
                a.Rod(corner+Y*3.54f,front+V(s*3.65f,4.65f,-.18f),.107f,.139f,oak);
                var arm=front+V(s*2.95f,3.3f,-.55f);
                a.Rod(arm,arm+Z*.59f,.053f,.064f,brass,6);
                a.Rod(arm,arm-Y*.43f,.014f,.018f,brass,5);
                a.Rod(arm-Y*.435f,arm-Y*.52f,.048f,.18f,copper);
                a.Rod(arm-Y*.52f,arm-Y*.834f,.135f,.117f,hot);
                a.Rod(arm-Y*.834f,arm-Y*.91f,.156f,.056f,brass);
                a.Glow(arm-Y*.67f,.4f,halo);
                a.Block(arm-Y*.43f+Z*.14f,V(.46f,1.15f,.75f));
                a.Block(o+V(s*4.25f,5.3f,-4.14f),V(3.62f,2.24f,8.68f));
            }
            for(int i=0;i<4;i++)
            {
                var p=o+V(0,4.95f,-8.15f+i*2.60f);
                a.Rod(p-X*2.45f,p+X*2.45f,.157f,.146f,oak);
                a.Rod(p,p+Y*1.69f,.094f,.125f,wood,7);
                a.Rod(p-Y*.103f,p+Y*.136f,.165f,.163f,brass,7);
            }
            a.Rod(o+V(0,6.40f,-8.37f),o+V(0,6.40f,.18f),.18f,.196f,wood);
            a.Block(o+V(0,5.9f,-4.14f),V(4.90f,2.32f,8.68f));
        }

        // One common contour parameter runs from the left foot through the
        // pointed crown to the right foot. The inner ring starts narrow and
        // rapidly widens. Two separate end fans close the rear of the cavern.
        static void Hollow(TideArt a,Vector3 o)
        {
            const int last=28, depth=12;
            Vector3 Point(int i,int j,bool outer)
            {
                float g=Grain(i*29+j*13), f=Grain(j*7+i*17+131);
                float t=Clamp01((i-5)/18f);
                float s=Min(1,Min(i,last-i)*.2f);
                float flare=Min(1,j/3f);
                float r=outer?6.04f+.66f*g:2.65f+flare*(2.40f+.34f*g);
                float h=outer?4.50f+.52f*f:3.05f+flare*(.68f+.45f*f);
                float rise=outer?3.55f+.63f*g:2.45f+flare*(.64f+.68f*g);
                float z=outer?Lerp(-.60f,8.69f,j/(float)depth)+.22f*(f-.5f):
                    Lerp(-.39f,7.99f,j/(float)depth)+(j==0?0:.196f*(g-.5f));
                var b=Arch(o+Z*z,X,r,h*s,rise,t);
                return b+(outer && i>=9 && i<=19?Y*(.08f+.23f*g):Vector3.zero);
            }
            Color Tone(int i,int j,bool outer)
            {
                float g=Grain(i*13+j*5);
                if(outer) return i>=9 && i<=19?Mix(ice,snow,.75f+.25f*g):Mix(blue,ice,.2f+.64f*g);
                var c=Mix(ink,slate,.16f+.62f*g);
                return Mix(c,honey,.53f*Clamp01(1-Abs(i-3f)/4)*Clamp01(1-Abs(j-8f)/3));
            }
            for(int pass=0;pass<2;pass++)
            {
                bool outer=pass==1;
                var center=o+V(0,2.64f,outer?8.79f:7.90f);
                for(int i=0;i<last;i++)
                {
                    for(int j=0;j<depth;j++)
                    {
                        var p=Point(i,j,outer); var q=Point(i+1,j,outer);
                        var r=Point(i+1,j+1,outer); var b=Point(i,j+1,outer);
                        var c=Tone(i,j,outer); var e=Tone(i+1,j+1,outer);
                        if(outer) { a.Tri(p,b,r,c); a.Tri(p,r,q,e); }
                        else { a.Tri(p,q,r,c); a.Tri(p,r,b,e); }
                    }
                    var l=Point(i,depth,outer); var m=Point(i+1,depth,outer);
                    var ll=Vector3.Lerp(l,center,.45f)+Z*(.15f*Grain(i*3));
                    var mm=Vector3.Lerp(m,center,.45f)+Z*(.15f*Grain((i+1)*3));
                    var c1=outer?slate:blue; var c2=Tone(i,depth,outer);
                    if(outer) { a.Quad(m,l,ll,mm,c2); a.Tri(mm,ll,center,c1); }
                    else { a.Quad(l,m,mm,ll,c2); a.Tri(ll,mm,center,c1); }
                }
                var foot=Point(0,depth,outer); var end=Point(last,depth,outer);
                // Reuse both endpoints of the inner loop to close its bottom.
                var left=Vector3.Lerp(foot,center,.45f)+Z*(.15f*Grain(0));
                var right=Vector3.Lerp(end,center,.45f)+Z*(.15f*Grain(last*3));
                if(outer) { a.Quad(foot,end,right,left,blue); a.Tri(left,right,center,blue); }
                else { a.Quad(end,foot,left,right,ink); a.Tri(right,left,center,ink); }
            }
            for(int i=0;i<last;i++)
            {
                var l=Point(i,0,false); var m=Point(i+1,0,false);
                var r=Point(i+1,0,true); var b=Point(i,0,true);
                var p=Vector3.Lerp(l,b,.44f)-Z*(.12f+.23f*Grain(i));
                var q=Vector3.Lerp(m,r,.44f)-Z*(.12f+.23f*Grain(i+1));
                a.WashQuad(l,p,q,m,blue,slate,Tone(i,0,false),blue);
                a.WashQuad(p,b,r,q,blue,Tone(i,0,true),slate,Tone(i,0,false));
            }
            Ring(a,o-Z*.78f,X,2.56f,3.05f,2.34f,.45f,.63f,blue,ice,21);
            // A second freestanding rib follows the line of the raised bed.
            // Its bronze inlay runs down the jambs and under each spring.
            var rib=o+Z*4.06f;
            Ring(a,rib,X,4.06f,2.88f,2.95f,.43f,.59f,blue,slate,25);
            for(int j=0;j<32;j++)
            {
                Vector3 Line(int k) => Arch(rib-Z*.081f,X,4.06f,2.88f,2.95f,k/32f,.096f);
                a.Rod(Line(j),Line(j+1),.029f,.029f,j%5==0?gilt:brass,5);
            }
            for(int s=-1;s<=1;s+=2)
            {
                var pier=rib+X*(s*4.275f);
                a.Box(pier+V(0,1.44f,.295f),V(.43f,2.88f,.59f),blue);
                Courses(a,pier+Z*.012f,X,.426f,2.88f,1,6,blue,slate);
                var trim=rib+V(4.156f*s,0,-.081f);
                a.Rod(trim,trim+Y*2.88f,.032f,.029f,brass,6);
                a.Block(pier+V(0,2.17f,.24f),V(.60f,4.34f,.85f));
                var p=o+V(2.796f*s,0,-.49f);
                a.Box(p+Y*1.525f,V(.472f,3.05f,.65f),blue);
                Courses(a,p-Z*.314f,X,.475f,3.05f,1,5,slate,ice);
                for(int j=0;j<5;j++)
                {
                    var rock=o+V(5.71f*s,0,.44f+j*1.75f);
                    float h=2.61f+2.44f*Grain(j+5);
                    a.Rock(rock,V(1.97f,h,2.07f),j%2==1?blue:slate,76+j*7+s);
                    a.Rock(rock+Y*(h*.76f),V(1.42f,.32f*h,1.69f),ice,76+j*7+s);
                }
                a.Block(o+V(s*4.61f,3.03f,.067f),V(4.19f,6.06f,2.07f));
                a.Block(o+V(s*4.99f,2.67f,1.39f),V(3.48f,5.34f,1.01f));
                a.Block(o+V(s*5.53f,2.72f,2.16f),V(2.40f,5.44f,1.03f));
                a.Block(o+V(s*5.70f,2.61f,5.28f),V(2.17f,5.22f,6.53f));
                a.Block(o+V(s*4.77f,5.52f,4.09f),V(3.63f,3.31f,9.53f));
            }
            a.Block(o+V(0,4.78f,-.01f),V(5.07f,2.53f,1.79f));
            a.Block(o+V(0,3.31f,8.29f),V(12.68f,6.62f,1.04f));
            a.Block(o+V(0,7.74f,4.06f),V(7.37f,3.50f,9.70f));
        }

        // Open, wheel-thrown pots. The last two turns fold the lip back down
        // into the vessel. A recessed dark disc seals the throat.
        static void Jar(TideArt a,Vector3 p,float r,float h,int seed)
        {
            var c=seed%4==0?copper:Mix(clay,lime,Grain(seed)*.73f);
            float mouth=seed%3==0?.65f:.41f;
            Vector3 At(int k,float radius,float y) =>
                p+V(Cos(Tau*k/9)*radius*r,y*h,-Sin(Tau*k/9)*radius*r);
            void Turn(float x,float y,float u,float v,Color l,Color m)
            {
                for(int k=0;k<9;k++)
                    a.WashQuad(At(k,x,y),At(k+1,x,y),At(k+1,u,v),At(k,u,v),l,l,m,m);
            }
            Turn(.59f,0,.92f,.20f,Mix(c,coal,.48f),c);
            Turn(.92f,.20f,1,.54f,c,c);
            Turn(1,.54f,.96f,.63f,seed%2==0?gilt:c,cream);
            Turn(.96f,.63f,mouth,.86f,c,c);
            Turn(mouth,.86f,mouth+.10f,1,c,honey);
            Turn(mouth+.10f,1,mouth-.064f,1,lime,lime);
            Turn(mouth-.064f,1,mouth-.085f,.76f,c,coal);
            for(int k=0;k<9;k++) a.Tri(At(k,mouth-.085f,.76f),At(k+1,mouth-.085f,.76f),p+Y*(h*.75f),coal);
        }

        static void Pottery(TideArt a,Vector3 p)
        {
            for(int s=-1;s<=1;s+=2)
            {
                var foot=p+Z*(2.07f*s);
                a.Rod(foot,foot+Y*2.73f,.098f,.076f,wood);
                a.Rod(foot+Y*1.83f,foot+Y*2.48f-X*.42f,.068f,.072f,oak,6);
            }
            for(int i=0;i<3;i++)
            {
                float y=.24f+1.12f*i;
                a.Joinery(p+V(-.08f,y,0),V(.98f,.159f,4.80f),.069f,oak,Quaternion.identity);
                a.Rod(p+V(-.56f,y,-2.37f),p+V(-.56f,y,2.37f),.038f,.038f,honey,6);
                for(int j=0;j<6;j++)
                {
                    int k=i*11+j+1;
                    Jar(a,p+V(-.21f+.185f*Grain(k+7),y+.079f,(j-2.5f)*.675f),
                        .204f+.114f*Grain(k),.41f+.46f*Grain(k+17),k);
                }
            }
            for(int i=0;i<3;i++) Jar(a,p+V(-1.04f,.045f,-1.63f+i*.79f),.36f,.56f+.28f*i,19+i);
            a.Block(p+V(-.046f,1.69f,0),V(1.14f,3.38f,4.85f));
            a.Block(p+V(-1.04f,.575f,-.84f),V(.78f,1.15f,2.38f));
        }

        static void Fireplace(TideArt a,Vector3 p)
        {
            Portal(a,p,Z,1.77f,1.02f,1.15f,.80f,2.42f,0,.77f,.286f,wood,brass,honey);
            a.Box(p+V(-.742f,1.046f,0),V(.118f,2.08f,2.21f),coal);
            a.Joinery(p+V(.03f,.165f,0),V(1.56f,.245f,4.06f),.17f,sand,Quaternion.identity);
            a.Joinery(p+V(-.18f,2.506f,0),V(1.46f,.214f,4.11f),.073f,wood,Quaternion.identity);
            a.Box(p+V(-.50f,3.87f,0),V(.75f,2.58f,3.26f),mortar);
            Courses(a,p+V(-.141f,2.609f,0),Z,3.26f,2.55f,4,5,sand,lime);
            for(int s=-1;s<=1;s+=2)
            {
                Courses(a,p+Z*(1.54f*s)-X*.008f,Z,.44f,2.39f,1,5,sand,lime);
                a.Rod(p+V(.012f,1.73f,1.52f*s),p+V(.413f,2.45f,1.52f*s),.112f,.152f,oak,7);
                var q=p+Z*(2.31f*s);
                Jar(a,q+Y*.045f,.344f,.87f,s+9);
                Jar(a,q+V(.49f,.045f,.33f*s),.2f,.49f,s+6);
            }
            for(int j=0;j<6;j++) Jar(a,p+V(.249f,2.613f,.576f*(j-2.5f)),.177f+.072f*Grain(j),.32f+.29f*Grain(j+4),j+1);
            for(int j=0;j<5;j++)
            {
                var q=p+V(.19f-.138f*j,.37f+.06f*(j%2),0);
                var d=V(.062f*Sin(j),.04f,.77f);
                a.Rod(q-d,q+d,.10f,.086f,coal,7);
                a.Rod(q-d+V(.069f,.06f,.18f),q+d+V(.069f,.052f,-.19f),.015f,.018f,fire,5);
            }
            a.HearthFire(p+V(.008f,.477f,0),Vector3.right,V(1.41f,.98f,.71f));
            a.Glow(p+V(.34f,.76f,0),1.19f,C("ffac5967"));
            a.Glow(p+V(.35f,.56f,0),.61f,C("ffd8693f"));
            a.Block(p+V(-.14f,1.32f,0),V(1.43f,2.64f,4.04f));
            a.Block(p+V(.17f,.5f,0),V(1.32f,1,5.74f));
            a.Block(p+V(-.39f,3.76f,0),V(.94f,2.54f,3.36f));
            // Stone flue proud of the roof, with a snow-capped vent.
            var flue=p+V(-.14f,4.60f,0);
            a.Box(flue+Y*1.13f,V(1.12f,2.26f,1.33f),slate);
            for(int s=-1;s<=1;s+=2)
            {
                Courses(a,flue+V(.554f*s,.81f,0),Z*s,1.33f,1.45f,2,4,slate,ice);
                Courses(a,flue+V(0,.81f,.656f*s),-X*s,1.12f,1.45f,2,4,slate,ice);
                a.Box(flue+V(.48f*s,2.433f,0),V(.18f,.37f,1.29f),blue);
            }
            a.Joinery(flue+Y*2.692f,V(1.58f,.208f,1.74f),.108f,snow,Quaternion.identity);
            a.Block(flue+Y*1.397f,V(1.59f,2.794f,1.75f));
        }

        static void Shrine(TideArt a,Vector3 p,int sign)
        {
            var q=p+Z*.56f;
            Portal(a,q,X,.93f,.568f,1.78f,.76f,2.95f,.25f,.604f,.178f,blue,slate,ice);
            a.Box(q+V(0,1.27f,.577f),V(1.17f,2.54f,.114f),wood);
            a.Rod(p+Y*.041f,p+Y*.287f,.49f,.413f,slate,10);
            a.Rod(p+Y*.287f,p+Y*.94f,.269f,.202f,blue,9);
            a.Rod(p+Y*.94f,p+Y*1.157f,.214f,.482f,brass,10);
            a.Rod(p+Y*1.157f,p+Y*1.232f,.486f,.49f,gilt,10);
            for(int i=-1;i<=1;i++)
            {
                var basePt=p+V(.231f*i,1.232f,.073f*Abs(i));
                var tip=basePt+Y*(i==0?.304f:.217f+.054f*i*sign);
                a.Rod(basePt,tip,.084f,.080f,cream);
                a.Rod(tip,tip+Y*.052f,.011f,.008f,coal,5);
                var flame=tip+Y*.074f;
                a.Rod(tip+Y*.026f,flame,.014f,.039f,fire,6);
                a.Rod(flame,flame+V(.024f,.117f,0),.039f,0,hot,6);
                a.Glow(flame,.257f,halo);
            }
            a.Glow(p+Y*1.61f,.73f,halo);
            a.Block(q+V(0,1.48f,.20f),V(1.90f,2.96f,.89f));
            a.Block(p+Y*.88f,V(1.0f,1.76f,1.05f));
        }

        // Both faces use the same diagonal. Opposite winding and a distinct
        // reverse dye keep folded hems visible without a transparent pass.
        static void Cloth(TideArt a,Vector3 l,Vector3 r,Vector3 b,Vector3 e,Color c,Color d)
        {
            a.WashQuad(l,r,b,e,c,d,d,c);
            a.WashQuad(l,e,b,r,Mix(c,fold,.18f),Mix(c,fold,.18f),Mix(d,fold,.18f),Mix(d,fold,.18f));
        }

        static void Leaf(TideArt a,Vector3 post,int side,int end)
        {
            const int rows=13, cols=16;
            Vector3 Pt(int i,int j)
            {
                float u=i/(float)cols, t=j/(float)rows;
                float g=Abs(t-.61538f);
                float width=.126f+(t<.616f?2.46f:1.83f)*Pow(g,1.51f);
                float wave=Cos(6*PI*u+.67f*Sin(t*6+u*2));
                float x=side*(.037f-u*width+.32f*t*t*t*t);
                float y=Lerp(3.66f,.371f,t)+.039f*wave*t*t*t*t;
                float z=end*(.104f+.104f*Sin(PI*t)+(.028f+.116f*g)*wave+.055f*t*t);
                return post+V(x,y,z);
            }
            Color Tint(int i,int j)
            {
                if(i==cols || i==0) return gilt;
                float wave=Cos(6*PI*i/cols+.67f*Sin(j*6f/rows+2f*i/cols));
                return Mix(fold,cream,.66f+.30f*wave-.10f*j/rows);
            }
            for(int i=0;i<cols;i++)
            for(int j=0;j<rows;j++)
                Cloth(a,Pt(i,j),Pt(i+1,j),Pt(i+1,j+1),Pt(i,j+1),Tint(i,j),Tint(i+1,j));
            var tie=post+V(.02f*side,1.636f,.22f*end);
            a.Ball(tie,V(.136f,.056f,.115f),gilt);
            var tassel=tie+V(.09f*side,-.287f,.09f*end);
            a.Rod(tie,tassel,.012f,.014f,brass,5);
            a.Rod(tassel,tassel-Y*.144f,.031f,.068f,gilt,7);
        }

        static void Swag(TideArt a,Vector3 p,Vector3 along,Vector3 outwards)
        {
            Vector3 Pt(int i,int j)
            {
                float u=i/16f, v=j/6f, sag=Sin(PI*u);
                return p+along*(u*2-1)+Y*(3.667f-.173f*v-sag*(.23f+.34f*v))+
                    outwards*(.039f+.055f*sag+.045f*Cos(PI*5*v+u));
            }
            for(int i=0;i<16;i++)
            for(int j=0;j<6;j++)
            {
                var c=j==5?gilt:Mix(fold,silk,j%2==0?.67f:1f);
                Cloth(a,Pt(i,j),Pt(i+1,j),Pt(i+1,j+1),Pt(i,j+1),c,c);
            }
        }

        static void Quilt(TideArt a,Vector3 p)
        {
            // A continuous cover rounds the mattress at the foot. Two more
            // rows curl up and under the duvet at its head.
            Vector3 Pt(int i,int j)
            {
                float x=(i-12)/12f;
                float t=Clamp01((j-5)/11f);
                float drop=Max(0,(5-j)/5f);
                float roll=Max(0,(j-16)*.5f);
                float ripple=Sin(5*PI*x+1.8f*t)+.53f*Sin(3*PI*x-6*t);
                float y=1.187f-.093f*x*x+.031f*ripple-.66f*drop+.073f*Sin(PI*roll);
                float z=-1.21f+t*1.66f-.135f*Sqrt(drop)-.039f*drop*ripple+.032f*ripple*t-.119f*roll;
                return p+V(x*(1.513f+.051f*drop),y,z);
            }
            for(int i=0;i<24;i++)
            for(int j=0;j<18;j++)
            {
                var c=j>=16?cream:(j==1||i==1||i==22?gilt:Mix(fold,silk,.71f+.17f*Cos(i*1.3f)));
                Cloth(a,Pt(i,j),Pt(i,j+1),Pt(i+1,j+1),Pt(i+1,j),c,Mix(c,cream,.13f));
            }
        }

        static void Bed(TideArt a,Vector3 p)
        {
            void Tier(float y,float w,float h,float d,float z,float r,Color c)
                => a.Joinery(p+V(0,y,z),V(w,h,d),r,c,Quaternion.identity);
            Tier(.137f,5.09f,.196f,3.92f,.012f,.28f,slate);
            Tier(.287f,4.71f,.136f,3.69f,.05f,.212f,ice);
            Tier(.525f,3.36f,.353f,2.66f,0,.13f,wood);
            Tier(.744f,3.51f,.088f,2.76f,0,.115f,gilt);
            Tier(.908f,3.28f,.264f,2.59f,0,.128f,cream);
            a.Joinery(p+V(0,1.18f,1.27f),V(3.36f,1.31f,.21f),.097f,oak,Quaternion.identity);
            a.Ball(p+V(0,1.57f,1.196f),V(1.46f,.48f,.146f),honey,14);
            Quilt(a,p);
            for(int s=-1;s<=1;s+=2)
            {
                var left=p+V(-1.69f,3.675f,s*1.435f);
                a.Rod(left,left+X*3.38f,.058f,.058f,brass);
                var front=p+V(s*1.69f,3.675f,-1.435f);
                a.Rod(front,front+Z*2.87f,.058f,.058f,gilt);
                Swag(a,p+Z*(s*1.435f),X*1.69f,Z*s);
                Swag(a,p+X*(s*1.69f),Z*1.435f,X*s);
                a.Ball(p+V(.71f*s,1.354f,.995f),V(.68f,.324f,.22f),silk,12);
                a.Ball(p+V(.68f*s,1.19f,.72f),V(.613f,.17f,.289f),cream,12);
                for(int t=-1;t<=1;t+=2)
                {
                    var post=p+V(1.69f*s,0,1.435f*t);
                    a.Rod(post+Y*.35f,post+Y*3.696f,.069f,.046f,wood);
                    a.Rod(post+Y*3.635f,post+Y*3.741f,.097f,.089f,gilt);
                    a.Rod(post+Y*3.741f,post+Y*3.94f,.086f,0,gilt);
                    Leaf(a,post,s,t);
                }
            }
            a.Block(p+V(0,.197f,.012f),V(5.10f,.394f,3.92f));
            a.Block(p+Y*1.974f,V(4.12f,3.948f,3.52f));
        }
    }
}
