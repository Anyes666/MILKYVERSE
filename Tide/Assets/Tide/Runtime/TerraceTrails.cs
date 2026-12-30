using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    // The terrace owns the walk collider. Every painted ground vertex follows
    // its plane, including the edges of the stepping stones and the root toes.
    internal static class TerraceTrails
    {
        static readonly Color Bark=C("60473a"), Moss=C("68834a"), Fern=C("357159"),
            Leaf=C("90b749"), Plum=C("8353c9"), Orange=C("f26931"), Cream=C("fff1b0");
        static Vector3 Up(float h)=>Vector3.up*h;
        static Vector3 Ray(float t)=>new Vector3(Cos(t),0,-Sin(t));
        static Vector3 Ground(float x,float z,float dy=0)=>new Vector3(x,7.35f+.35f*(x+15)+dy,z);
        static Vector3 OnSlope(Vector3 p,Vector3 v)=>p+v+Up(.35f*v.x);
        static float Lane(float x,bool grove)
        {
            float t=(x+15)*PI/15;
            return grove?-96.5f+.62f*Sin(t)+.22f*Sin(2*t):-79+.71f*Sin(2*t);
        }

        internal static void Build(TideArt a)
        {
            Track(a,false);
            Track(a,true);
            FlowerBank(a);
            Flags(a);
            // Height and azimuth are paired with the original Tree0 mesh.
            var oak=TreeSeat(a,-9.25f,-85.9f,10.25f,4,.37f);
            var west=TreeSeat(a,-9.8f,-90.55f,9.6f,12,.79f);
            var east=TreeSeat(a,-3.6f,-90.85f,6.7f,18,.98f);
            var south=TreeSeat(a,-7.02f,-100.73f,5.15f,24,1.62f);
            Bough(a,oak+Up(4.91f),Ground(-8.8f,-82.1f,6.52f),Ground(-6.8f,-79.8f,7.25f),false);
            var arch=Ground(-8.1f,-96.3f,6.54f);
            Bough(a,west+Up(4.59f),Ground(-9.73f,-93.8f,6.63f),arch,true);
            Bough(a,south+Up(3.79f),Ground(-6.84f,-98.37f,6.78f),arch,true);
            Bough(a,east+Up(4.12f),Ground(-3,-93.46f,6.2f),Ground(-3.97f,-94.9f,7.2f),true);
            Spur(a,-12.82f,-87.5f,2.46f,1.95f,23);
            Spur(a,-6.55f,-87.15f,3.76f,3.42f,51);
            Spur(a,-3.7f,-86.2f,2.9f,2.3f,11);
            Fungi(a);
        }

        // Colour moves from the wheel-worn centre through a broken shoulder
        // into the banks. The last edge dips below the ground on both sides.
        static void Track(TideArt a,bool grove)
        {
            Color[] tones=grove
                ? new[]{C("727763"),C("646c51"),C("475943"),C("455f3e"),C("678347")}
                : new[]{C("f7d699"),C("eec084"),C("b6a15c"),C("7da34d"),C("92b558")};
            var prev=new Vector3[9];var ink=new Color[9];
            for(int i=0;i<=32;i++){
                float x=-15+15*i/32f;
                Vector3 back=default,here=default;
                Color old=default,current=default;
                for(int j=0;j<=8;j++){
                    int k=Abs(j-4);
                    float wave=Sin(i*.86f+j*1.74f)*.11f+Sin(i*2.47f+j*3.16f)*.07f;
                    float d=k==0?0:k==1?.97f:k==2?1.58f:k==3?2.24f:3.6f;
                    var p=Ground(x,Lane(x,grove)+Sign(j-4)*(d+wave*k*.58f),k==4?-.009f:.016f);
                    var tint=Color.Lerp(tones[k],tones[Min(4,k+1)],.23f+wave*1.25f);
                    if(i>0&&j>0)a.WashQuad(back,prev[j],p,here,old,ink[j],tint,current);
                    back=prev[j];old=ink[j];here=prev[j]=p;current=ink[j]=tint;
                }
            }
            // Thin chips, fallen leaves and lighter flecks in the soil.
            for(int i=0;i<91;i++){
                float x=-14.72f+i*.16f,z=Lane(x,grove)+Sin(8.12f*i)*1.68f;
                var p=Ground(x,z,.021f);
                var u=Ray(i*2.43f)*(.054f+.058f*Abs(Sin(i)));
                var v=Vector3.Cross(Vector3.up,u)*.38f;
                a.Quad(OnSlope(p,u),OnSlope(p,v),OnSlope(p,-u),OnSlope(p,-v),
                    Color.Lerp(tones[1],i%5==0?Cream:tones[3],.27f+.21f*Sin(i*4)));
            }
        }

        // Two offset runs of seven-sided slate, each with its own bevel.
        static void Flags(TideArt a)
        {
            Color shadow=C("465457"),baseTone=C("84928d"),tip=C("cbd3b0");
            for(int i=0;i<17;i++)for(int side=-1;side<=1;side+=2){
                float x=-14.48f+i*.847f+.153f*(side+1)+.022f*side*Sin(i*4);
                float z=Lane(x,true)+side*(.7f+.074f*Cos(3*i+side));
                var p=Ground(x,z,.058f+.008f*Sin(i+side));
                var c=Color.Lerp(baseTone,tip,.3f+.27f*Sin(i*1.93f+side));
                float angle=i*1.61f+side;
                Vector3 Edge(int j){
                    var ray=Ray(angle+(j%7)*2*PI/7);
                    return new Vector3(ray.x*(.356f+.034f*Cos(i*2+side)),0,ray.z*(.51f+.057f*Sin(i*3+side)));
                }
                for(int k=0;k<7;k++){
                    var u=Edge(k);var v=Edge(k+1);
                    var b=OnSlope(p,u*.93f);var d=OnSlope(p,v*.93f);
                    a.WashQuad(OnSlope(p,u)-Up(.06f),OnSlope(p,v)-Up(.06f),d,b,shadow,shadow,c,c);
                    a.Tri(p+Up(.006f),b,d,Color.Lerp(c,tip,.07f+.06f*Sin(k*3+i)));
                }
            }
        }

        static void Blade(TideArt a,Vector3 p,Vector3 dir,float width,Color color,float wind)
        {
            var mid=p+dir*.48f+Up(width*.72f);
            var side=Vector3.Cross(Vector3.up,dir).normalized*width;
            a.Sail(p,mid-side,p+dir,mid+side,color,0,wind*.47f,wind,wind*.47f);
        }

        static void FlowerBank(TideArt a)
        {
            for(int side=-1;side<=1;side+=2)for(int i=0;i<17;i++){
                int seed=i+43+19*side;
                float x=-14.03f+i*.805f+.1f*Sin(seed*7);
                float d=2.47f+.16f*Cos(seed*4);
                var p=Ground(x,Lane(x,false)+side*d);
                a.Flowers(p-Up(.034f),.095f,3,i%3==0?Cream:i%2==0?Orange:Plum,seed);
                a.Grass(p-Up(.04f),.13f,9,Leaf,seed+1);
                for(int j=0;j<3;j++){
                    float xx=x+.275f*(j-1);
                    var q=Ground(xx,Lane(xx,false)+side*(d+.37f+j*.39f+.15f*Sin(seed+j)));
                    float h=.68f+.17f*j+.2f*Sin(seed*3.7f+j*5.4f);
                    Spike(a,q,h,(i/2+j+side)%3==0?Orange:Plum,seed+j*8);
                }
            }
        }

        static void Spike(TideArt a,Vector3 p,float h,Color petal,int seed)
        {
            var v=Up(h)+Ray(seed)*.115f;
            for(int i=0;i<2;i++){
                var w=Ray(i*PI*.5f)*.014f;
                a.Sail(p-w,p+w,p+v+w,p+v-w,Fern,0,0,.033f,.033f);
            }
            for(int i=0;i<4;i++)
                Blade(a,p+v*(.034f+i*.075f),Ray(i*2.4f+seed)*.31f+Up(.19f),.073f,i%2==0?Leaf:Fern,.032f);
            for(int k=0;k<9;k++){
                float t=k/8f;
                var root=p+v*(.45f+t*.53f);
                var outwards=Ray(seed+k*2.4f);
                var w=Vector3.Cross(Vector3.up,outwards)*(.105f-.05f*t);
                var head=root+outwards*(.13f-.074f*t)+Up(.066f);
                var peak=head+Up(.056f);
                float wind=.033f*(.45f+t*.53f);
                var color=Color.Lerp(petal,Cream,.12f+t*t*.63f);
                a.Sail(root,head-w,peak,head+w,color,wind,wind,wind,wind);
                a.Sail(root,head+w,head+outwards*.042f,head-w,
                    Color.Lerp(color,Cream,.28f),wind,wind,wind,wind);
            }
        }

        static void Spur(TideArt a,float x,float z,float width,float h,int seed)
        {
            var p=Ground(x,z);
            a.Rock(p-Up(width*.21f),new Vector3(width,h+width*.21f,width*.83f),C("7c8174"),seed);
            a.Block(p+Up(h*.42f),new Vector3(width*.81f,h*1.27f,width*.67f));
            for(int i=0;i<6;i++){
                var q=OnSlope(p,Ray(i*1.19f+seed)*(.49f*width));
                a.Rock(q-Up(.23f),new Vector3(.81f,.45f+.25f*Abs(Sin(seed+i)),.85f),Moss,i+seed);
                a.Grass(q-Up(.038f),.11f,4,Leaf,i+seed);
            }
        }

        // Curved buttress roots descend from the holt to the tilted soil.
        static Vector3 TreeSeat(TideArt a,float x,float z,float h,int seed,float rise)
        {
            var p=Ground(x,z);var foot=p+Up(rise);
            a.Tree(foot,h,Leaf,seed);
            a.Block(p+Up(2.88f),new Vector3(1.46f,6.55f,1.46f));
            const int count=14;
            Vector3 Rim(int j)=>Ray(j*2*PI/count)*(1.09f+.09f*Sin(j*4+seed));
            for(int i=0;i<count;i++){
                var u=Rim(i);var v=Rim((i+1)%count);
                var b=foot+u*.86f;var c=foot+v*.86f;
                a.WashQuad(OnSlope(p,u*1.32f)-Up(.17f),OnSlope(p,v*1.32f)-Up(.17f),
                    c,b,Bark,Bark,Moss,Moss);
                a.Tri(b,c,foot+Up(.093f),Moss);
            }
            for(int i=0;i<7;i++){
                var dir=Ray(i*2*PI/7+seed);
                var turn=Vector3.Cross(Vector3.up,dir)*(.33f*Sin(seed+i*1.7f));
                var q=foot+dir*.23f+Up(1.18f+.29f*Sin(i));
                var knee=foot+dir*.83f+Up(.21f)+turn*.5f;
                var toe=OnSlope(p,dir*1.48f+turn)+Up(.12f);
                var end=OnSlope(p,dir*(1.98f+.26f*Cos(i))+turn*.45f)-Up(.045f);
                var bark=Color.Lerp(Bark,Moss,.13f+.12f*Sin(i*2));
                a.Rod(q,knee,.14f,.33f,bark,6);
                a.Rod(knee,toe,.34f,.18f,bark,6);
                a.Rod(toe,end,.18f,.036f,bark,5);
                a.Rod(knee+Up(.28f),toe+Up(.14f),.086f,.044f,Moss,4);
                a.Rod(toe,OnSlope(p,dir*1.89f+turn+Vector3.Cross(dir,Vector3.up)*.43f),
                    .107f,.027f,Bark,5);
            }
            return foot;
        }

        static void Bough(TideArt a,Vector3 root,Vector3 elbow,Vector3 tip,bool hanging)
        {
            a.Rod(root,elbow,.36f,.22f,Bark,8);
            a.Rod(elbow,tip,.24f,.105f,Bark,7);
            a.Rod(elbow+Up(.19f),tip+Up(.093f),.099f,.042f,Moss,6);
            for(int i=0;i<4;i++){
                var p=Vector3.Lerp(elbow,tip,.07f+.285f*i);
                var fork=p+Ray(i*2.41f+elbow.x)*1.04f+Up(.69f);
                a.Rod(p,fork,.095f,.028f,Bark,5);
                for(int j=0;j<7;j++)
                    Blade(a,Vector3.Lerp(p,fork,.42f+j*.094f),Ray(j*2.4f+i)*.46f+Up(.11f),
                        .139f,j%2==0?Leaf:Moss,.047f);
                if(!hanging)continue;
                var q=p;
                for(int j=1;j<=6;j++){
                    var v=p+new Vector3(.067f*Sin(j+i),-j*(.094f+.017f*i),.04f*Cos(j));
                    a.Rod(q,v,.021f,.015f,Fern,3);
                    Blade(a,v,Ray(i+j*2.67f)*.143f-Up(.116f),.045f,Moss,.017f);
                    q=v;
                }
            }
        }

        static void Fungi(TideArt a)
        {
            for(int i=0;i<12;i++){
                int side=i%2==0?1:-1;
                float x=-13.51f+i*1.08f+.29f*Sin(i*3);
                var p=Ground(x,Lane(x,true)+side*(3.03f+.21f*Sin(4*i)));
                for(int j=0;j<3;j++){
                    var q=OnSlope(p,Ray(j*2.15f+i)*.334f);
                    float r=(.32f-.079f*j)*(.93f+.18f*Sin(i*4+j));
                    Mushroom(a,q,r,(i+j/2)%3==0);
                }
                for(int k=0;k<2;k++){
                    var q=OnSlope(p,new Vector3(.48f*(2*k-1),0,side*.43f));
                    for(int j=0;j<9;j++)
                        Blade(a,q,Ray(j*2.4f+i)*.51f+Up(.37f+.14f*Sin(j)),.091f,
                            j%3==0?Moss:Fern,.035f);
                    a.Glow(q+Up(.57f+.52f*Cos(i+k*3.61f)),.123f,C("fffab2"));
                }
            }
        }

        static void Mushroom(TideArt a,Vector3 p,float r,bool blue)
        {
            var glow=blue?C("68fbff"):C("ffbe51");
            var cap=blue?C("287e96"):C("bc612f");
            var q=p+Up(r*1.54f)+Vector3.right*(r*.22f);
            a.Rod(p-Up(.03f),q,.32f*r,.17f*r,C("ead3a0"),5);
            for(int k=0;k<9;k++){
                var u=Ray(k*2*PI/9)*r;var v=Ray((k+1)*2*PI/9)*r;
                var b=q+u*.71f+Up(.41f*r);var c=q+v*.71f+Up(.41f*r);
                a.Tri(q-Up(.18f*r),q+v,q+u,k%2==0?glow:Cream);
                a.WashQuad(q+u,q+v,c,b,glow,glow,cap,cap);
                a.Tri(b,c,q+Up(.63f*r),Color.Lerp(cap,Cream,.14f+.1f*Sin(3*k)));
            }
            a.Glow(q-Up(.185f*r),r*2.24f,glow);
        }
    }
}
