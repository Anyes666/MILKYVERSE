using UnityEngine;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    // 058 and 022. All coordinates are local to the lower quay. No secondary
    // water plane, random stream, stand-alone renderers or navigation targets.
    internal static class PorchBay
    {
        static readonly Vector3 U=Vector3.up, R=Vector3.right, F=Vector3.forward;
        static Vector3 V(float x,float y,float z)=>new Vector3(x,y,z);
        static Vector3 Ray(float t)=>Mathf.Cos(t)*R-Mathf.Sin(t)*F;
        static readonly Color
            salt=C("fff0cc"), ash=C("debea2"), sand=C("e8d4bc"), dusk=C("887a89"), deep=C("473f5b"),
            cedar=C("854953"), cane=C("e7ac64"), bronze=C("ad6b44"), gold=C("ffce76"), warm=C("fff4ad"),
            celadon=C("3fa69c"), cobalt=C("305879"), plum=C("bc477e"), rose=C("ff86aa"), lilac=C("b185ef"),
            moss=C("246562"), jade=C("57975e"), spring=C("a4ce68"), lavender=C("e6c0ff");

        internal static void Build(TideArt a)
        {
            Shore(a);
            Bridge(a);
            Garden(a);
            Gallery(a);
            Shelves(a);
            Basin(a);
        }

        // Bounds are kept as intervals, including the four independent
        // pieces around the open skylight. Only the actual roof stops the eye.
        static void Stop(TideArt a,float x0,float x1,float z0,float z1,float bottom,float top)
            => a.Block(V((x0+x1)*.5f,(bottom+top)*.5f,(z0+z1)*.5f),V(x1-x0,top-bottom,z1-z0));

        static void Shore(TideArt a)
        {
            void Bank(float west,float east,float south,float north)
                => a.Floor(V((west+east)*.5f,0,(south+north)*.5f),new Vector2(east-west,north-south),1.5f,dusk);
            Bank(4.45f,8.8f,48.15f,56);
            Bank(13.8f,16,48.15f,56);
            Bank(8.8f,13.8f,48.15f,51.15f);
            Pave(a,4.45f,8.8f,48.15f,56,10,false);
            Pave(a,13.8f,16,48.15f,56,10,false);
            Pave(a,8.8f,13.8f,48.15f,51.15f,4,false);
            Stop(a,4.45f,16,48.15f,48.48f,-.4f,1.45f);
            Stop(a,4.45f,4.84f,48.15f,56,-.4f,2.78f);
            Stop(a,8.61f,13.99f,50.98f,51.32f,-.4f,1.38f);
            Stop(a,8.61f,8.98f,51.15f,52.34f,-.4f,1.38f);
            Stop(a,13.62f,13.99f,51.15f,52.34f,-.4f,1.38f);
            Stop(a,8.61f,8.98f,54.76f,56,-.4f,1.38f);
            Stop(a,13.62f,13.99f,54.76f,56,-.4f,1.38f);
            // Complete the return behind the retained rail at the north quay.
            Stop(a,8.8f,13.8f,55.73f,56,-.4f,1.38f);
            Fence(a,V(4.61f,0,48.31f),R,11.28f,6);
            Fence(a,V(8.8f,0,51.15f),R,5,3);
            for(int s=-1;s<=1;s+=2)
            {
                float x=11.3f+s*2.5f;
                Fence(a,V(x,0,51.15f),F,1.1f,1);
                Fence(a,V(x,0,54.85f),F,1.02f,1);
                for(int i=0;i<7;i++)
                {
                    float h=.55f+.14f*Mathf.Sin(2.32f*i);
                    var p=V(9.27f+.672f*i,-.69f,53.55f+s*(2.21f+.068f*Mathf.Cos(i)));
                    a.Rock(p,V(.91f,h,.59f),i%2==0?dusk:moss,80+i+s);
                    a.CityLeaf(p+.9f*h*U,p+.91f*h*U-.31f*s*F,.12f*R,.1f*U,jade,true);
                }
                var pad=V(11.3f+1.45f*s,-.422f,53.55f+s*1.76f);
                a.Rod(pad,pad+.022f*U,.21f,.23f,jade,9);
                a.CityBloom(pad+.042f*U,U,.18f,s<0?rose:salt,.33f,true);
            }
        }

        // Staggered flagstones with a cut corner and a thin bevel over the
        // continuous walk plane. The old quay supplies the floor in the gallery.
        static void Pave(TideArt a,float left,float right,float near,float far,int rows,bool inside)
        {
            float depth=(far-near)/rows;
            for(int j=0;j<rows;j++)
            {
                float z=near+j*depth;
                for(float x=left;x<right;)
                {
                    float d=Mathf.Sin(x*6.48f+j*1.83f);
                    float end=x+(x==left&&j%2==1?.62f:1.18f+.24f*d);
                    if(end>right-.49f)end=right;
                    var p=V(x+.011f,.016f,z+.011f);
                    var e=R*(end-x-.022f);
                    var n=F*(depth-.022f);
                    float sun=inside ? Mathf.Clamp01(1.8f-.5f*Mathf.Abs(x-9.84f)-.38f*Mathf.Abs(z-59.65f)) : .61f;
                    Color face=Color.Lerp(inside?dusk:ash,salt,.16f+.1f*d+.65f*sun);
                    var nick=.043f*R;
                    a.WashQuad(p+nick,p+n+nick,p+n+e,p+e,face,face,Color.Lerp(face,ash,.19f),face);
                    a.Tri(p+nick,p+.07f*F,p+n+nick,face);
                    a.Tri(p+.07f*F,p+n,p+n+nick,face);
                    a.Quad(p+n+e,p+n+e-.018f*U,p+e-.018f*U,p+e,ash);
                    a.Quad(p+n+e,p+n,p+n-.018f*U,p+n+e-.018f*U,sand);
                    x=end;
                }
            }
        }

        static void Fence(TideArt a,Vector3 p,Vector3 axis,float span,int count)
        {
            var end=p+axis*span;
            a.Beam(p+.13f*U,end+.13f*U,.3f,.27f,dusk);
            a.Beam(p+.25f*U,end+.25f*U,.32f,.079f,sand);
            for(int i=0;i<2;i++)
            {
                var start=p+(.52f+.52f*i)*U;
                a.Rod(start,start+axis*span,.056f,.056f,i==0?bronze:cane,7);
            }
            for(int i=0;i<=count;i++)
            {
                var q=p+axis*(span*i/count);
                a.Rod(q,q+U*1.22f,.112f,.088f,cedar,8);
                a.Rod(q+1.11f*U,q+1.23f*U,.128f,.096f,cobalt,8);
                a.Ball(q+1.25f*U,V(.082f,.081f,.082f),gold,6);
            }
        }

        // Eight true sloped tops. The stone soffit falls faster near the
        // springers, leaving an unobstructed water channel beneath the crown.
        static Vector3 Top(int i)=>V(8.8f+.625f*i,.55f*(1-(i-4)*(i-4)/16f),53.55f);
        static Vector3 Under(int i)=>Top(i)-U*(.255f+.023f*(i-4)*(i-4));

        static void Bridge(TideArt a)
        {
            for(int i=0;i<8;i++)
            {
                var p=Top(i); var q=Top(i+1);
                var lo=Under(i); var hi=Under(i+1);
                a.Path(p,q,2.88f,.158f,dusk);
                var edge=1.44f*F;
                a.Quad(lo-edge,hi-edge,hi+edge,lo+edge,deep);
                for(int k=0;k<2;k++)
                {
                    var start=Vector3.Lerp(p,q,.5f*k+.013f)+.016f*U;
                    var end=Vector3.Lerp(p,q,.5f*k+.486f)+.016f*U;
                    float seam=(i+k)%2==0?.29f:-.29f;
                    for(int j=0;j<2;j++)
                    {
                        var left=F*(j==0?-1.17f:seam+.009f);
                        var right=F*(j==0?seam-.009f:1.17f);
                        var tint=(i+j+2*k)%3==0?ash:sand;
                        a.WashQuad(start+left,start+right,end+right,end+left,tint,tint,salt,tint);
                    }
                }
                for(int s=-1;s<=1;s+=2)
                {
                    var f=s*F;
                    var e=1.446f*f;
                    var rail=1.3f*f;
                    var tone=(i+(s+1)/2)%2==0?ash:sand;
                    if(s<0)a.Quad(lo+e,p+e,q+e,hi+e,tone);
                    else a.Quad(hi+e,q+e,p+e,lo+e,tone);
                    a.CityTrim(lo+e,hi+e,f,.094f,.04f,cane);
                    a.CityTrim(lo+e,p+e,f,.029f,.014f,dusk);
                    a.Beam(p+rail+.058f*U,q+rail+.058f*U,.28f,.125f,tone);
                    a.Rod(p+rail+U,q+rail+U,.075f,.075f,cane,8);
                    a.Rod(p+rail+.56f*U,q+rail+.56f*U,.036f,.036f,cedar,6);
                    if(i%2==0)Finial(a,p+rail);
                    if(i==7)Finial(a,q+rail);
                }
            }
            // Step the guard heights to keep the shoulder camera clear of
            // the lower finials while covering the full rise at the crown.
            Stop(a,8.68f,9.45f,52.1f,52.4f,-.18f,1.55f);
            Stop(a,9.45f,10.1f,52.1f,52.4f,-.18f,1.74f);
            Stop(a,10.1f,12.5f,52.1f,52.4f,-.18f,1.91f);
            Stop(a,12.5f,13.15f,52.1f,52.4f,-.18f,1.74f);
            Stop(a,13.15f,13.92f,52.1f,52.4f,-.18f,1.55f);
            Stop(a,8.68f,9.45f,54.7f,55,-.18f,1.55f);
            Stop(a,9.45f,10.1f,54.7f,55,-.18f,1.74f);
            Stop(a,10.1f,12.5f,54.7f,55,-.18f,1.91f);
            Stop(a,12.5f,13.15f,54.7f,55,-.18f,1.74f);
            Stop(a,13.15f,13.92f,54.7f,55,-.18f,1.55f);
        }

        static void Finial(TideArt a,Vector3 p)
        {
            a.Rod(p,p+1.16f*U,.105f,.082f,bronze,8);
            a.Rod(p+.1f*U,p+.22f*U,.147f,.113f,dusk,8);
            a.Rod(p+1.07f*U,p+1.18f*U,.137f,.12f,cobalt,8);
            a.Rod(p+1.18f*U,p+1.212f*U,.121f,.122f,gold,8);
            a.Ball(p+1.27f*U,V(.103f,.121f,.103f),deep,7);
        }

        static void Garden(TideArt a)
        {
            // Bound bamboo screen, with alternating poles and two dark ties
            // at each upright. The leafy side faces the stone lanterns.
            a.Box(V(4.58f,1.29f,52.05f),V(.18f,2.6f,7.8f),bronze);
            for(int i=0;i<48;i++)
            {
                var p=V(4.67f,0,48.25f+i*.161f);
                a.Rod(p,p+U*2.58f,.087f,.081f,i%3==0?ash:cane,6);
                if(i%6==0)
                {
                    a.Rod(p+.073f*R,p+.073f*R+2.72f*U,.092f,.085f,cedar,6);
                    for(int j=0;j<2;j++)
                    {
                        var tie=p+.075f*R+(.66f+j*1.12f)*U;
                        a.Rod(tie,tie+.07f*U,.105f,.105f,deep,6);
                    }
                }
            }
            for(int j=0;j<3;j++)
            {
                var p=V(4.74f,j==2?2.63f:.69f+j*1.12f,48.15f);
                a.Beam(p,p+7.8f*F,j==2?.25f:.08f,j==2?.14f:.065f,j==2?cobalt:cedar);
            }
            Stop(a,4.72f,5.9f,48.46f,52.13f,-.2f,3.48f);
            Stop(a,4.72f,5.78f,54.23f,55.86f,-.2f,1.45f);
            Stop(a,13.96f,15.53f,55.04f,55.86f,-.2f,1.55f);
            Stop(a,9.46f,15.2f,56,56.86f,-.2f,.94f);
            for(int i=0;i<7;i++)
            {
                var p=i<3 ? V(5.27f,0,48.97f+i*1.14f)
                      : i==3 ? V(5.19f,0,55.16f)
                      : i==4 ? V(14.81f,0,55.46f) : V(11.13f+(i-5)*2.25f,0,56.42f);
                float span=i<4?.96f:i==4?1.42f:2.38f;
                a.Rock(p-.08f*U,V(span,.39f,i<4?1.32f:.82f),moss,141+i);
                if(i==0)Pine(a,p+.18f*U);
                else if(i==2||i==4)Lantern(a,p+.22f*U);
                else Bush(a,p+.2f*U,span*.46f,i==1?plum:i==3?rose:lilac,i);
            }
            // Kneeling stones at the foot of the tree and the lily bank.
            for(int j=0;j<9;j++)
            {
                var p=V(5.53f+.053f*Mathf.Sin(j),-.05f,48.71f+.394f*j);
                a.Rock(p,V(.58f,.18f+.09f*(j%3),.53f),j%3==0?dusk:jade,j+5);
            }
        }

        static void Pine(TideArt a,Vector3 p)
        {
            var tip=p;
            for(int k=0;k<5;k++)
            {
                var next=p+V(.16f*Mathf.Sin(2.3f*k),.614f*(k+1),.28f*(k%2)+k*.087f);
                a.Rod(tip,next,.19f-k*.03f,.16f-k*.03f,cedar,8);
                tip=next;
                if(k==0)continue;
                for(int s=-1;s<=1;s+=2)
                {
                    var branch=tip+V(s==1?.43f:-.14f,.051f,s*(1.14f-k*.147f));
                    var bend=Vector3.Lerp(tip,branch,.63f)-.14f*U;
                    a.Rod(tip,bend,.081f,.045f,cedar,6);
                    a.Rod(bend,branch,.052f,.026f,cedar,6);
                    for(int j=-1;j<=1;j++)
                    {
                        var q=branch+.23f*j*F-.14f*j*R+(.13f-.071f*j*j)*U;
                        a.Ball(q,V(.456f,.214f,.387f),j==0?jade:moss,7);
                        for(int m=0;m<4;m++)
                        {
                            var d=Ray(.81f+k+1.57f*m);
                            a.CityLeaf(q+.1f*U+.21f*d,q+.17f*U+.47f*d,.088f*Vector3.Cross(U,d),.09f*U,
                                m%2==0?spring:jade,false);
                        }
                    }
                }
            }
        }

        static void Bush(TideArt a,Vector3 p,float radius,Color petals,int seed)
        {
            a.Ball(p,V(radius,.34f,.36f),moss,8);
            for(int j=0;j<24;j++)
            {
                float y=(j+.5f)/24;
                var d=Ray(seed+j*2.4f)*Mathf.Sqrt(1-y*y);
                var q=p+V(radius*d.x,.33f*y,.35f*d.z);
                var n=(d+y*U).normalized;
                a.CityLeaf(q-.09f*n,q+.15f*n,Vector3.Cross(U,n).normalized*.1f,.09f*U,j%2==0?jade:spring,true);
                a.CityBloom(q+.09f*n,n,.109f+.024f*(j%3),j%3==0?Color.Lerp(petals,salt,.44f):petals,j*.33f,j%4==0);
            }
        }

        static void Lantern(TideArt a,Vector3 p)
        {
            a.Rod(p,p+.15f*U,.39f,.24f,dusk);
            a.Rod(p+.13f*U,p+.51f*U,.23f,.14f,ash);
            a.Rod(p+.51f*U,p+.61f*U,.19f,.38f,dusk);
            a.Rod(p+.61f*U,p+.68f*U,.38f,.36f,sand);
            a.Rod(p+.68f*U,p+1.05f*U,.194f,.165f,warm,6);
            for(int j=0;j<6;j++)
            {
                var q=p+.241f*Ray(j*Mathf.PI/3);
                a.Rod(q+.67f*U,q+1.07f*U,.038f,.032f,cedar,5);
            }
            a.Rod(p+1.055f*U,p+1.104f*U,.47f,.46f,dusk);
            a.Rod(p+1.104f*U,p+1.32f*U,.48f,.104f,cobalt);
            a.Ball(p+1.36f*U,V(.082f,.117f,.082f),gold,6);
            a.Glow(p+.864f*U,.39f,gold);
        }

        static void Gallery(TideArt a)
        {
            Pave(a,5.3f,15.15f,56.62f,63.43f,10,true);
            a.Box(V(5.45f,2.16f,60.1f),V(.42f,4.32f,6.58f),dusk);
            a.Box(V(12.3f,2.16f,57.01f),V(5.72f,4.32f,.42f),dusk);
            a.Box(V(14.94f,2.16f,58.12f),V(.44f,4.32f,1.86f),dusk);
            Stop(a,5.24f,5.74f,56.8f,63.39f,0,4.4f);
            Stop(a,9.44f,15.16f,56.8f,57.33f,0,4.4f);
            Stop(a,14.62f,15.16f,57.22f,59.05f,0,4.4f);
            Stonework(a,V(5.237f,0,56.86f),-R,6.46f);
            Stonework(a,V(9.46f,0,57.221f),F,5.27f);
            Stonework(a,V(15.162f,0,59.01f),R,2.15f);
            Pier(a,5.53f,57.08f);
            Pier(a,9.58f,57.08f);
            Pier(a,14.89f,58.96f);
            Pier(a,14.89f,63.02f);
            Pier(a,5.53f,63.02f);
            // Open to the existing northern house, whose awning starts at
            // z=63.74. No opaque panel or collision crosses any of the doors.
            Stop(a,5.11f,15.29f,56.57f,57.66f,3.63f,4.89f);
            Stop(a,5.11f,15.29f,62.56f,63.51f,3.63f,4.89f);
            Stop(a,5.11f,8.39f,57.66f,62.56f,3.63f,4.89f);
            Stop(a,12.61f,15.29f,57.66f,62.56f,3.63f,4.89f);
            Roof(a,V(10.2f,4.29f,57.115f),10.18f,1.09f);
            Roof(a,V(10.2f,4.29f,63.035f),10.18f,.95f);
            Roof(a,V(6.75f,4.29f,60.11f),3.28f,4.9f);
            Roof(a,V(13.95f,4.29f,60.11f),2.68f,4.9f);
            Header(a,V(5.53f,0,57.08f),R,4.05f);
            Header(a,V(14.89f,0,58.96f),F,4.06f);
            Header(a,V(14.89f,0,63.02f),-R,9.36f);
            Lattice(a);
            for(int s=-1;s<=1;s+=2)
            {
                var p=V(10.5f+s*2.24f,4.69f,57.51f);
                a.Beam(p,p+5.2f*F,.26f,.5f,sand);
                a.Beam(p+.24f*U,p+.24f*U+5.2f*F,.36f,.112f,cane);
                for(int j=0;j<9;j++)
                {
                    var rib=V(s<0?5.31f:15.09f,4.02f,57.86f+j*.56f);
                    a.Beam(rib,rib-s*(s<0?2.98f:2.38f)*R,.136f,.21f,ash);
                    if(j%2==0)Vine(a,p+.256f*U+F*(.49f+j*.524f)-.145f*s*R,-s*R,4+j%3,j+s);
                }
                var head=V(8.39f,4.69f,60.11f+s*2.58f);
                a.Beam(head,head+4.22f*R,.26f,.5f,sand);
                a.Beam(head+.24f*U,head+.24f*U+4.22f*R,.36f,.112f,cane);
            }
            for(int i=0;i<9;i++)
            {
                var q=V(10.03f+.525f*i,4.04f,57.33f);
                Vine(a,q,F,8+(i*7)%9,i);
            }
            for(int i=0;i<4;i++)
                Vine(a,V(14.61f,4.05f,57.36f+.4f*i),-R,10+i,i*3);
            for(int i=0;i<5;i++)
                Vine(a,V(5.81f,3.99f,57.68f+i*1.21f),R,4+i%3,i*7);
            for(int i=0;i<6;i++)
            {
                var p=V(9.94f+.85f*i,.172f,57.357f);
                a.Box(p,V(.72f,.175f,.13f),cobalt);
                a.CityTrim(p+.061f*F-.25f*R,p+.061f*F+.25f*R,F,.049f,.036f,warm);
                a.Glow(p+.14f*F,.31f,gold);
            }
        }

        // The side of the gallery facing the pond has three recessed lights.
        // Leaded bars sit in front of the panes, inside the deep wooden jambs.
        static void Lattice(TideArt a)
        {
            Stonework(a,V(15.13f,0,56.797f),-F,5.65f);
            for(int i=0;i<3;i++)
            {
                var p=V(10.057f+1.69f*i,.804f,56.735f);
                a.Box(p+1.36f*U+.72f*R,V(1.56f,2.84f,.092f),cedar);
                for(int j=0;j<6;j++)
                {
                    var foot=p+.24f*j*R-.055f*F;
                    a.CityGlass(foot,.24f*R,2.72f,-F,dusk,sand,i==0?warm:salt);
                    if(j>0)a.CityTrim(foot,foot+2.72f*U,-F,.039f,.038f,cedar);
                }
                for(int j=0;j<4;j++)
                {
                    var rail=p+U*(j<2?.27f*j:2.45f+.27f*(j-2))-.106f*F;
                    a.Beam(rail,rail+1.44f*R,.054f,j==1||j==2?.059f:.104f,cedar);
                }
                for(int j=0;j<2;j++)
                {
                    var edge=p+j*1.44f*R-.079f*F;
                    a.Beam(edge-.087f*U,edge+2.81f*U,.113f,.126f,cedar);
                    var sill=p-.092f*R-.092f*F+(j==0?-.09f:2.81f)*U;
                    a.Beam(sill,sill+1.624f*R,.154f,.11f,bronze);
                    a.CityTrim(sill-.082f*F,sill+1.624f*R-.082f*F,-F,.059f,.026f,cane);
                }
            }
            var last=V(5.11f,4.54f,56.62f);
            for(int i=1;i<=18;i++)
            {
                var next=V(5.11f+10.18f*i/18,4.54f-.35f*Mathf.Sin(i*Mathf.PI/18),56.62f);
                a.Beam(last,next,.2f,.208f,cobalt);
                a.Beam(last-.108f*U,next-.108f*U,.17f,.055f,cane);
                a.Rod(next-.119f*F,next+.44f*F+.276f*U,.061f,.069f,cobalt,6);
                last=next;
            }
        }

        static void Stonework(TideArt a,Vector3 p,Vector3 normal,float extent)
        {
            var across=Vector3.Cross(U,normal);
            for(int row=0;row<8;row++)
            {
                var root=p+(.019f+.505f*row)*U;
                for(float x=0;x<extent;)
                {
                    float end=x+(x==0&&row%2==1?.54f:1.07f+.14f*Mathf.Sin(x*2.7f+row));
                    if(end>extent-.39f)end=extent;
                    var left=root+across*(x+.009f);
                    var right=root+across*(end-.009f);
                    var c=Color.Lerp(ash,sand,.5f+.39f*Mathf.Sin(x*3.12f+row));
                    a.CityTrim(left+.244f*U,right+.244f*U,normal,.49f,.039f,c);
                    x=end;
                }
            }
            a.Beam(p+.183f*U,p+.183f*U+extent*across,.144f,.36f,dusk);
            a.Beam(p+.36f*U,p+.36f*U+extent*across,.16f,.078f,sand);
        }

        static void Pier(TideArt a,float x,float z)
        {
            var p=V(x,0,z);
            a.Block(p+2*U,V(.72f,4,.72f));
            a.Rod(p,p+.24f*U,.415f,.397f,dusk,8);
            a.Rod(p+.24f*U,p+.43f*U,.395f,.286f,sand,8);
            a.Rod(p+.43f*U,p+3.29f*U,.284f,.249f,ash,10);
            a.Rod(p+3.29f*U,p+3.47f*U,.256f,.387f,sand,8);
            a.Rod(p+3.47f*U,p+3.565f*U,.388f,.388f,cane,8);
            a.Joinery(p+3.61f*U,V(.82f,.176f,.82f),.079f,sand,Quaternion.identity);
            for(int i=0;i<8;i++)
            {
                var d=Ray(i*Mathf.PI*.25f);
                a.CityTrim(p+.49f*U+.277f*d,p+3.24f*U+.245f*d,d,.052f,.023f,salt);
            }
        }

        static void Roof(TideArt a,Vector3 center,float width,float depth)
        {
            a.Box(center,V(width,.45f,depth),ash);
            a.Box(center+.252f*U,V(width,.083f,depth),dusk);
        }

        static void Header(TideArt a,Vector3 p,Vector3 axis,float length)
        {
            var face=Vector3.Cross(U,axis);
            var basePoint=p+3.89f*U;
            a.Beam(basePoint,basePoint+axis*length,.53f,.451f,sand);
            for(int s=-1;s<=1;s+=2)
            {
                var n=face*s;
                var strip=basePoint+.266f*n;
                for(int k=-1;k<=1;k+=2)
                {
                    var edge=strip+k*.181f*U;
                    a.CityTrim(edge,edge+length*axis,n,.078f,.051f,bronze);
                }
                int steps=Mathf.RoundToInt(length/.42f);
                for(int i=0;i<steps;i++)
                {
                    var center=strip+axis*((i+.5f)*length/steps);
                    var rise=.132f*U;
                    var run=.189f*axis;
                    for(int k=-1;k<=1;k+=2)
                    {
                        a.CityTrim(center-run,center+k*rise,n,.035f,.021f,cane);
                        a.CityTrim(center+k*rise,center+run,n,.035f,.021f,cane);
                    }
                    if(i%2==1)a.CityBloom(center+.014f*n,n,.082f,cobalt,.37f,false);
                }
            }
        }

        static void Vine(TideArt a,Vector3 p,Vector3 face,int count,int seed)
        {
            var side=Vector3.Cross(U,face);
            var prev=p;
            for(int i=0;i<count;i++)
            {
                float t=seed+i*.74f;
                float size=1-i*.47f/count;
                var q=p-.193f*(i+1)*U+.154f*Mathf.Sin(t)*side+(.105f+.054f*Mathf.Cos(t))*face;
                a.CityTrim(prev,q,face,.036f,.018f,moss);
                for(int s=-1;s<=1;s+=2)
                {
                    var tip=q+size*(s*(.197f+.074f*Mathf.Cos(t+s))*side-.204f*U+.065f*face);
                    var width=Vector3.Cross(face,tip-q).normalized*(.113f*size);
                    a.CityLeaf(q,tip,width,.055f*face,s<0?moss:i%3==1?spring:jade,i%2==0);
                }
                if((i+seed)%3==0)
                {
                    a.CityBloom(q+.112f*face,face,.118f*size,lilac,t,true);
                    a.CityBloom(q+.106f*face+.088f*side-.087f*U,face,.088f*size,lavender,t+.74f,false);
                }
                prev=q;
            }
        }

        static void Shelves(TideArt a)
        {
            Stop(a,5.64f,6.49f,57.92f,62.53f,0,3.53f);
            for(int k=0;k<3;k++)
            {
                var pillar=V(6.06f,0,58.05f+2.16f*k);
                a.Box(pillar+1.73f*U,V(.75f,3.46f,.19f),ash);
                for(int s=0;s<=1;s++)
                    a.Box(pillar+(.25f+s*3.04f)*U,V(.8f,.202f,.276f),sand);
                a.CityTrim(pillar+.392f*R+.35f*U,pillar+.392f*R+3.18f*U,R,.089f,.028f,cane);
            }
            for(int row=0;row<5;row++)
            {
                float y=.258f+.781f*row;
                a.Joinery(V(6.04f,y,60.21f),V(.79f,.13f,4.54f),.054f,sand,Quaternion.identity);
                if(row==4)break;
                for(int j=0;j<6;j++)
                {
                    int id=j+row*6;
                    float z=58.48f+(j%3)*.65f+(j/3)*2.16f;
                    var p=V(6.078f+.031f*Mathf.Sin(id),y+.065f,z);
                    var clay=id%5==1?celadon:id%3==1?cedar:bronze;
                    float height=.477f+.136f*Mathf.Sin(id*2.71f);
                    Urn(a,p,height,clay,id);
                }
            }
        }

        // A single revolved profile includes the turned foot, shoulder,
        // patterned glaze, flared mouth and interior wall. Handles face out.
        static void Urn(TideArt a,Vector3 p,float h,Color clay,int id)
        {
            float r=.217f+.036f*Mathf.Sin(id*4.13f);
            float neck=id%3==0?.56f:.34f;
            for(int j=0;j<10;j++)
            {
                var d=Ray(j*Mathf.PI*.2f)*r;
                var e=Ray((j+1)*Mathf.PI*.2f)*r;
                var left=p+.54f*d;
                var right=p+.54f*e;
                void Band(float y,float w,Color color)
                {
                    var l=p+y*h*U+w*d;
                    var b=p+y*h*U+w*e;
                    a.Quad(left,right,b,l,color);
                    left=l;right=b;
                }
                Band(.087f,.56f,deep);
                Band(.38f,.96f,clay);
                Band(.5f,1,clay);
                Band(.57f,1,j%2==0?cane:cobalt);
                Band(.706f,.91f,clay);
                Band(.84f,neck,clay);
                Band(.94f,neck,clay);
                Band(.97f,neck+.11f,gold);
                Band(1,neck+.11f,clay);
                Band(1,neck-.067f,ash);
                Band(.76f,neck-.074f,deep);
                a.Tri(p+.76f*h*U,left,right,deep);
            }
            if(id%3!=0)return;
            for(int s=-1;s<=1;s+=2)
            {
                var axis=(s*F+.27f*R).normalized*r;
                var heel=p+.54f*h*U+.98f*axis;
                var elbow=p+.79f*h*U+1.14f*axis;
                a.Rod(heel,elbow,.027f,.032f,clay,5);
                a.Rod(elbow,p+.9f*h*U+.52f*axis,.032f,.026f,cane,5);
            }
        }

        static void Basin(TideArt a)
        {
            var p=V(10.5f,.016f,60.1f);
            Stop(a,9.54f,11.46f,59.14f,61.06f,0,.89f);
            a.Rod(p,p+.103f*U,.93f,.93f,dusk,20);
            a.Rod(p+.103f*U,p+.196f*U,.9f,.62f,sand,20);
            for(int i=0;i<24;i++)
            {
                var d=Ray(i*Mathf.PI/12);
                var e=Ray((i+1)*Mathf.PI/12);
                var left=p+.196f*U+.57f*d;
                var right=p+.196f*U+.57f*e;
                void Band(float y,float radius,Color tint)
                {
                    var l=p+y*U+radius*d;
                    var r=p+y*U+radius*e;
                    a.Quad(left,right,r,l,tint);
                    left=l;right=r;
                }
                Band(.26f,.66f,dusk);
                Band(.41f,.82f,ash);
                Band(.667f,.921f,sand);
                Band(.707f,.939f,cobalt);
                Band(.784f,.957f,ash);
                Band(.837f,.926f,salt);
                Band(.837f,.782f,sand);
                Band(.64f,.745f,dusk);
                a.WashQuad(p+.69f*U+.76f*d,p+.69f*U+.76f*e,p+.69f*U+.45f*e,p+.69f*U+.45f*d,
                           moss,moss,celadon,celadon);
                a.Tri(p+.69f*U,p+.69f*U+.45f*d,p+.69f*U+.45f*e,celadon);
                var n=(d+e).normalized;
                var mid=p+U*.531f+.875f*n;
                a.CityBloom(mid,(n-.32f*U).normalized,.106f,i%2==0?gold:ash,.27f,false);
            }
            a.CityBloom(p+.702f*U-.228f*R,U,.203f,rose,.58f,true);
            for(int i=0;i<18;i++)
            {
                var q=p+.01f*U+Ray(i*2.4f)*(1.05f+.27f*(i%5));
                var d=Ray(i*.55f);
                a.CityLeaf(q,q+.139f*d,.035f*Vector3.Cross(U,d),.018f*U,i%2==1?lavender:lilac,false);
            }
        }
    }
}
