using UnityEngine;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    // 056, 059 and 067. All stations are in the same space as the promenade.
    internal static class FlowerGallery
    {
        internal static void Build(TideArt a) => new Street(a).Build();

        sealed class Street
        {
            const float Y=CityGarden.PromenadeY, Turn=2*Mathf.PI;
            static readonly Vector3 R=Vector3.right,U=Vector3.up,F=Vector3.forward;
            static readonly Color
                milk=C("fff5e8"), shell=C("f5dfbf"), ash=C("b6a2a4"), dusk=C("75688a"),
                brick=C("d87355"), clay=C("a85650"), sand=C("ebad63"), amber=C("ffdb82"),
                bark=C("623948"), tea=C("985556"), ink=C("403658"), tile=C("365578"),
                glass=C("71cace"), pine=C("22645f"), moss=C("76a961"), jade=C("48946f"),
                petal=C("ffadbd"), rose=C("ef6289"), berry=C("bb416d"), lemon=C("ffbd36");
            static Vector3 V(float x,float y,float z)=>new Vector3(x,y,z);
            static Vector3 P(float x,float z)=>V(x,Y,z);
            static Vector3 Ray(float t)=>V(Mathf.Sin(t),0,Mathf.Cos(t));
            readonly TideArt a;
            readonly System.Random rng=new System.Random(56059067);
            float Pick(float lo,float hi)=>Mathf.Lerp(lo,hi,(float)rng.NextDouble());
            internal Street(TideArt art){a=art;}

            internal void Build()
            {
                // Path's small collision overlap closes the threshold at x=39
                // and both ends of the long run. All paving is cosmetic.
                a.Path(P(39,5),P(49,5),4,.62f,ash);
                a.Path(P(46.75f,7),P(46.75f,10),4.5f,.62f,ash);
                a.Path(P(50,10),P(50,26),11,.62f,ash);
                a.Path(P(55.5f,21.25f),P(56.65f,21.25f),3.5f,.62f,ash);
                Pier(39,49,3,7);
                Pier(44.5f,49,7,10);
                Pier(44.5f,55.5f,10,26);
                Pier(55.5f,56.65f,19.5f,23);
                Pier(55.5f,56.65f,17.3f,19.5f);
                Pier(55.5f,56.65f,23,24.4f);
                Pier(56.65f,57.57f,17.3f,24.4f);
                a.Box(P(56.53f,18.4f)-.31f*U,V(2.07f,.62f,2.2f),ash);
                a.Box(P(56.53f,23.7f)-.31f*U,V(2.07f,.62f,1.4f),ash);
                a.Box(P(57.11f,21.25f)-.31f*U,V(.92f,.62f,3.5f),ash);
                a.Box(P(55.64f,15.35f)-3.85f*U,V(.32f,7.7f,3.9f),ash);
                Rail(P(38.77f,3),P(48.86f,3),5);
                Rail(P(38.77f,7),P(44.65f,7),3);
                Rail(P(44.65f,7),P(44.65f,10),2,true);
                Rail(P(48.86f,3),P(48.86f,10.16f),4,true);
                Rail(P(48.86f,10.16f),P(55.34f,10.16f),3,true);
                Rail(P(55.34f,10.16f),P(55.34f,13.75f),2,true);
                Rail(P(55.34f,24.4f),P(55.34f,26),1);
                Rail(P(44.65f,24.4f),P(44.65f,26),1);
                Pave(39,49,3,7,7,false);
                Pave(44.5f,49,7,10,5,false);
                Pave(44.5f,55.5f,10,13.4f,6,false);
                Pave(44.5f,49.5f,13.4f,24.4f,21,false);
                Pave(51,55.5f,17.3f,24.4f,23,true);
                Pave(55.5f,56.65f,19.5f,23,10,true);
                Pave(44.5f,55.5f,24.4f,26,3,false);
                Avenue();
                Cloister();
                Lane();
            }

            void Pier(float left,float right,float start,float end)
            {
                var p=P((left+right)*.5f,(start+end)*.5f);
                float w=right-left-.04f,d=end-start-.04f;
                a.Box(p-4.35f*U,V(w,7.48f,d),dusk);
                a.Box(p-.58f*U,V(w+.08f,.27f,d+.08f),tile);
                a.Box(p-.36f*U,V(w+.12f,.12f,d+.12f),sand);
                a.Box(p-7.15f*U,V(w+.17f,.85f,d+.17f),ash);
            }

            void Rail(Vector3 start,Vector3 end,int count,bool sharedPost=false)
            {
                var along=end-start;
                var size=V(Mathf.Abs(along.x)+.18f,.93f,Mathf.Abs(along.z)+.18f);
                a.Block((start+end)*.5f+.46f*U,size);
                a.Beam(start+.12f*U,end+.12f*U,.23f,.24f,shell);
                a.Beam(start+.78f*U,end+.78f*U,.14f,.11f,sand);
                a.Beam(start+.47f*U,end+.47f*U,.07f,.056f,tea);
                for(int i=0;i<=count;i++)
                {
                    var p=start+along*(i/(float)count);
                    if(i!=0||!sharedPost)
                    {
                        a.Box(p+.53f*U,V(.19f,.83f,.19f),milk);
                        a.Box(p+.94f*U,V(.24f,.09f,.24f),tile);
                    }
                    if(i==count)continue;
                    var q=p+along/count;
                    var mid=(p+q)*.5f+.24f*U;
                    a.Beam(p+.76f*U,mid,.053f,.06f,tile);
                    a.Beam(q+.76f*U,mid,.053f,.06f,tile);
                }
            }

            // Staggered flagstones on the walk out, smaller chipped cobbles on return.
            void Pave(float x0,float x1,float z0,float z1,int rows,bool cobble)
            {
                float pitch=(z1-z0)/rows;
                for(int j=0;j<rows;j++)
                {
                    float x=x0;
                    while(x<x1)
                    {
                        float width=cobble?Pick(.31f,.54f):Pick(.81f,1.39f);
                        float next=x+((x==x0&&j%2==1)?.55f:1)*width;
                        if(next>x1-(cobble?.23f:.44f))next=x1;
                        var p=P(x+.018f,z0+j*pitch+.014f)+U*Pick(.008f,.015f);
                        var f=F*(pitch-.028f);var r=R*(next-x-.036f);
                        var c=cobble?Color.Lerp(dusk,shell,Pick(.38f,.87f)):Color.Lerp(shell,milk,Pick(.02f,.8f));
                        var l=p+f*Pick(.74f,.96f);
                        var b=p+f+r*Pick(.06f,.24f);
                        var d=p+r+f*Pick(.06f,.22f);
                        var e=p+r*Pick(.74f,.96f);
                        a.WashQuad(p,l,b,e,Color.Lerp(c,ash,.26f),c,c,c);
                        a.WashQuad(e,b,p+r+f,d,c,c,c,Color.Lerp(c,ash,.18f));
                        x=next;
                    }
                }
            }

            void Avenue()
            {
                for(int i=0;i<4;i++)
                {
                    var box=i<2?P(40.97f+i*3.74f,3.19f):P(50.07f+(i-2)*3.75f,10.25f);
                    a.Box(box+.66f*U,V(1.74f,.26f,.37f),tea);
                    a.Box(box+.781f*U,V(1.83f,.067f,.44f),amber);
                    a.Block(box+.572f*U,V(1.84f,1.15f,.6f));
                    for(int j=-1;j<=1;j++)
                        Flowers(box+.92f*U+j*.556f*R,F,.34f,i%2==0?petal:rose);
                }
                Bed(44.84f,10,24.4f,.34f,1,20);
                Bed(49.06f,13.4f,24.4f,.52f,-1,15);
                Tree(P(44.83f,11.7f),1,1,false);
                Tree(P(49.03f,15.3f),-1,.95f,false);
                Tree(P(44.83f,18.75f),1,1.1f,false);
                Tree(P(49.03f,22.2f),-1,1.04f,false);
                Beacon(P(48.46f,4.08f),2.53f);
                Beacon(P(44.84f,14.62f),2.2f);
                Beacon(P(49.03f,18.24f),2.57f);
                Beacon(P(44.84f,23.72f),2.09f);
                for(int i=0;i<245;i++)
                {
                    float s=i%2==0?-1:1;
                    var p=P(46.85f+s*Pick(i%7==0?-.47f:1.23f,1.58f),Pick(10.2f,25.86f))+.024f*U;
                    var d=Ray(Pick(0,Turn))*Pick(.036f,.104f);
                    var side=.55f*Vector3.Cross(U,d);
                    a.Quad(p-d,p-side,p+d,p+side,i%4==0?rose:petal);
                }
            }

            void Bed(float x,float start,float end,float half,int sign,int count)
            {
                var p=P(x,(start+end)*.5f);
                a.Box(p+.125f*U,V(half*2,.25f,end-start),ash);
                a.Box(p+.258f*U,V(half*2-.04f,.025f,end-start-.05f),pine);
                a.Block(p+.49f*U,V(half*2+.14f,.99f,end-start));
                var first=P(x+sign*half,start+.07f);
                float run=end-start-.14f;
                int n=Mathf.CeilToInt(run/1.95f);
                for(int i=0;i<=n;i++)
                {
                    var post=first+F*(run*i/n);
                    a.Box(post+.48f*U,V(.125f,.95f,.125f),tea);
                    a.Box(post+.88f*U,V(.153f,.06f,.153f),amber);
                    a.Ball(post+.98f*U,V(.101f,.125f,.101f),sand,5);
                }
                a.Beam(first+.52f*U,first+.52f*U+run*F,.079f,.068f,tea);
                a.Beam(first+.8f*U,first+.8f*U+run*F,.09f,.085f,sand);
                for(int i=0;i<count;i++)
                {
                    var root=P(x,Mathf.Lerp(start,end,(i+.5f)/count));
                    Flowers(root+U*Pick(.45f,.67f),sign*R,Pick(.35f,.46f),
                        i%5==0?amber:i%3==0?berry:i%3==1?petal:rose);
                }
            }

            void Beacon(Vector3 p,float height)
            {
                var c=p+height*U;
                a.Block(p+U*(height*.5f+.23f),V(.38f,height+.51f,.38f));
                a.Rod(p,p+.47f*U,.182f,.121f,tile,6);
                a.Rod(p+.45f*U,c,.092f,.07f,bark,6);
                a.Box(c-.24f*U,V(.47f,.1f,.47f),tea);
                a.Box(c,V(.37f,.44f,.37f),amber);
                for(int i=0;i<4;i++)
                {
                    var d=Ray((i+.5f)*Turn/4);
                    a.Box(c+.251f*d,V(.042f,.46f,.042f),bark);
                }
                a.Rod(c+.2f*U,c+.29f*U,.5f,.33f,tile,4);
                a.Rod(c+.29f*U,c+.47f*U,.33f,.056f,ink,4);
                a.Glow(c,.72f,amber);
            }

            void Flowers(Vector3 p,Vector3 n,float r,Color color)
            {
                var side=Vector3.Cross(n,U);
                a.Ball(p,V(.91f,.66f,1.04f)*r,pine,6);
                for(int k=0;k<8;k++)
                {
                    var d=Ray(k*2.4f);
                    var q=p+r*(1.27f*d+U*Pick(-.48f,.97f));
                    a.CityLeaf(p,q,.34f*r*Vector3.Cross(U,d),U*r*.32f,k%3==1?jade:moss,k%4==0);
                }
                for(int k=-1;k<=1;k++)
                {
                    var axis=(n+side*k*.78f+U*Pick(.45f,1.52f)).normalized;
                    a.CityBloom(p+.86f*r*axis,axis,r*Pick(.34f,.57f),k==0?color:Color.Lerp(color,milk,.32f),k,k==0);
                }
            }

            // A crooked trunk splits into five scaffold limbs. Shorter side
            // sprays and a long leader break up the silhouette across the path.
            void Tree(Vector3 p,int sign,float scale,bool citrus)
            {
                var n=sign*R;
                var elbow=p+scale*(1.53f*U-.08f*n+.12f*F);
                var fork=p+scale*(2.87f*U+.21f*n-.15f*F);
                var leader=p+scale*(4.21f*U+.12f*n+.23f*F);
                a.TreeShade(p,scale*6.1f);
                a.Rod(p,elbow,.31f*scale,.193f*scale,bark,9);
                a.Rod(elbow-.075f*U,fork,.204f*scale,.142f*scale,bark,8);
                a.Rod(fork-.07f*U,leader,.148f*scale,.075f*scale,bark,7);
                for(int i=0;i<6;i++)
                {
                    var d=Ray(i*Turn/6);
                    a.Rod(p+scale*(.04f*U+.45f*d),p+scale*(.75f*U+.138f*d),.114f*scale,.036f*scale,tea,5);
                    var rib=p+.278f*scale*d;
                    a.Rod(rib,elbow+.18f*scale*d,.049f*scale,.023f*scale,i%2==1?tea:bark,4);
                }
                a.Block(p+1.94f*scale*U,V(.82f,3.88f,.78f)*scale);
                a.Block(p+scale*(1.04f*n+5.26f*U),V(3.75f,2.97f,5.18f)*scale);
                for(int i=0;i<5;i++)
                {
                    float angle=(i-2)*.736f+Pick(-.12f,.12f);
                    var d=n*Mathf.Cos(angle)+F*Mathf.Sin(angle);
                    var side=Vector3.Cross(U,d);
                    var start=i%2==0?fork:leader;
                    var joint=start+scale*(d*Pick(.78f,1.25f)+U*Pick(.6f,.92f));
                    var tip=joint+scale*(d*Pick(.41f,.99f)+U*Pick(.74f,1.18f));
                    a.Rod(start,joint,.116f*scale,.071f*scale,bark,6);
                    a.Rod(joint,tip,.077f*scale,.037f*scale,bark,5);
                    for(int k=-1;k<=1;k++)
                    {
                        var end=k==0?tip:Vector3.Lerp(joint,tip,.71f)+scale*(side*k*.64f+U*Pick(-.03f,.63f));
                        if(k!=0)a.Rod(joint,end,.048f*scale,.019f*scale,tea,4);
                        float r=scale*(k==0?1.18f:Pick(.62f,.79f));
                        var c=citrus?Color.Lerp(pine,moss,Pick(.19f,.69f)):Color.Lerp(rose,petal,Pick(.07f,.97f));
                        Spray(end,r,c,citrus);
                    }
                }
            }

            // Scalloped skirts with a shadowed underside, a band of loose
            // leaves at the edge and scattered downward-facing blossoms.
            void Spray(Vector3 p,float r,Color c,bool citrus)
            {
                var low=Color.Lerp(c,citrus?pine:berry,.55f);
                var hi=Color.Lerp(c,citrus?amber:milk,.4f);
                float theta=Pick(0,Turn);
                var toe=p-.43f*r*U;
                var top=p+.83f*r*U;
                Vector3 Rim(int k)
                {
                    float t=theta+(k%8)*Turn/8;
                    float wave=Mathf.Sin(3*t);
                    return p+r*((1+.134f*wave)*Ray(t)+(.134f*wave-.04f)*U);
                }
                Vector3 Shoulder(int k)=>Vector3.Lerp(Rim(k),p,.31f)+.54f*r*U;
                for(int k=0;k<8;k++)
                {
                    var b=Rim(k);var e=Rim(k+1);
                    var h=Shoulder(k);var j=Shoulder(k+1);
                    a.Tri(toe,e,b,low);
                    a.WashQuad(b,e,j,h,low,c,hi,c);
                    a.Tri(h,j,top,hi);
                    var d=Ray(theta+Turn*k/8);
                    a.CityLeaf(Vector3.Lerp(p,b,.76f),b+r*(d*.3f-.31f*U),
                        r*.19f*Vector3.Cross(U,d),.15f*r*U,k%2==0?hi:c,false);
                    if(k%2==0||(citrus&&k%4!=1))continue;
                    var q=Vector3.Lerp(b,toe,.21f);
                    if(citrus)
                    {
                        a.Rod(q,q-.16f*U,.014f,.009f,pine,3);
                        a.Ball(q-.213f*U,V(.093f,.123f,.093f),k==1?lemon:amber,5);
                    }
                    else a.CityBloom(q,(d-U).normalized,.24f*r,k%4==1?petal:rose,theta,false);
                }
            }

            void Cloister()
            {
                // The two strips of stepping stones ride the same flat deck
                // as the grass and leave a clear turn south of the first arch.
                var origin=P(53.2f,13.4f)+.009f*U;
                a.Quad(origin-2.2f*R,origin-2.2f*R+3.9f*F,
                    origin+2.3f*R+3.9f*F,origin+2.3f*R,Color.Lerp(moss,ash,.39f));
                for(int i=0;i<11;i++)
                {
                    float t=(i+.5f)/11;
                    var mid=origin+3.9f*t*F+.18f*Mathf.Sin(Turn*t)*R+.012f*U;
                    for(int s=-1;s<=1;s+=2)
                    {
                        var p=mid+s*.53f*R;
                        var h=R*Pick(.388f,.456f);var d=F*Pick(.134f,.163f);
                        a.WashQuad(p-h-d,p-h+d,p+h+.91f*d,p+h-d,ash,shell,milk,shell);
                        a.Grass(mid+s*1.41f*R,.22f,4,jade,6700+3*i+s);
                    }
                }
                Wall(49.52f,51.18f,13.4f,17.3f,5.05f,milk);
                Wall(55.22f,55.8f,13.4f,17.3f,5.05f,milk);
                Arch(13.75f);
                Arch(16.9f);
                for(int s=-1;s<=1;s+=2)
                {
                    var n=-s*R;
                    var basePoint=P(53.2f+s*2.02f,15.33f);
                    Window(basePoint+.026f*n+1.09f*U,n,.51f,.98f,true);
                    var pot=basePoint+.38f*n+.56f*s*F;
                    a.CityPot(pot,.48f,brick,tea,tile,sand,bark);
                    Flowers(pot+1.13f*U,n,.436f,s>0?milk:berry);
                    a.Block(pot+.74f*U,V(.83f,1.48f,.87f));
                }
            }

            void Wall(float left,float right,float start,float end,float height,Color paint)
            {
                var center=P((left+right)*.5f,(start+end)*.5f)+height*.5f*U;
                var size=V(right-left,height,end-start);
                a.Box(center,size,paint);
                a.Block(center,size);
                var cornice=center+height*.5f*U;
                a.Box(cornice,size.x*R+.184f*U+size.z*F+.22f*R+.11f*F,shell);
                a.Box(cornice+.17f*U,V(size.x+.38f,.19f,size.z+.16f),brick);
                a.Block(cornice+.07f*U,V(size.x+.38f,.46f,size.z+.16f));
            }

            void Arch(float z)
            {
                var p=P(53.2f,z);
                var depth=.33f*F;
                const float spring=3.52f;
                for(int s=-1;s<=1;s+=2)
                {
                    var post=p+s*1.9f*R;
                    var size=V(.34f,5.06f,.66f);
                    a.Box(post+2.53f*U,size,milk);
                    a.Block(post+2.53f*U,size);
                    a.Box(post+.16f*U,V(.41f,.32f,.7f),ash);
                    a.Box(post+spring*U,V(.418f,.148f,.743f),shell);
                    for(int f=-1;f<=1;f+=2)
                    {
                        var v=post+f*depth;
                        a.CityTrim(v,v+spring*U,f*F,.184f,.043f,shell);
                    }
                }
                for(int i=0;i<16;i++)
                {
                    Vector3 Point(int j)=>p-1.73f*Mathf.Cos(Mathf.PI*j/16)*R
                        +(spring+1.054f*Mathf.Sin(Mathf.PI*j/16))*U;
                    var b=Point(i);var e=Point(i+1);
                    var h=b+(Y+5.06f-b.y)*U;var k=e+(Y+5.06f-e.y)*U;
                    a.Quad(b-depth,e-depth,e+depth,b+depth,i%2==0?ash:shell);
                    a.Quad(b-depth,h-depth,k-depth,e-depth,milk);
                    a.Quad(e+depth,k+depth,h+depth,b+depth,milk);
                    for(int s=-1;s<=1;s+=2)
                    {
                        var offset=s*depth+.103f*U;
                        a.CityTrim(b+offset,e+offset,s*F,.2f,i==7||i==8?.092f:.057f,
                            i==7||i==8?amber:i%2==0?shell:milk);
                    }
                }
                a.Box(p+5.119f*U,V(4.18f,.158f,.81f),brick);
                a.Box(p+5.246f*U,V(4.23f,.114f,.85f),clay);
                // Three short stops approximate the curved soffit without
                // reducing the clear height through the middle of the gate.
                a.Block(p+4.72f*U,V(3.53f,1.22f,.79f));
                for(int s=-1;s<=1;s+=2)
                {
                    a.Block(p+4.27f*U+s*1.54f*R,V(.43f,1.56f,.79f));
                    Ivy(p+4.97f*U+s*.36f*F,s*F,s*R,2.44f);
                }
            }

            void Ivy(Vector3 p,Vector3 n,Vector3 side,float length)
            {
                var prev=p;
                for(int i=1;i<=16;i++)
                {
                    float t=i/16f;
                    var q=p+side*(1.78f*Mathf.Sin(1.62f*t))+n*.042f-U*(length*t*t+.087f*Mathf.Sin(16*t));
                    a.Beam(prev,q,.038f,.038f,pine);
                    for(int k=-1;k<=1;k+=2)
                    {
                        var d=k*side*.3f-U*Pick(.12f,.38f)+n*.135f;
                        a.CityLeaf(q,q+d,Vector3.Cross(d,n)*.39f,.093f*n,i%3==0?moss:jade,i%2==1);
                    }
                    if(i%4==1)a.CityBloom(q+n*.14f,n,.161f,petal,i,false);
                    prev=q;
                }
            }

            void Lane()
            {
                // Set the cafe back by 1.26 m. Both cheeks are solid returns.
                Wall(49.52f,51.09f,17.3f,24.4f,6.62f,sand);
                Wall(55.39f,57.57f,17.3f,19.5f,6.17f,ash);
                Wall(56.65f,57.57f,19.5f,23,6.91f,ash);
                Wall(55.39f,57.57f,23,24.4f,6.46f,ash);
                Front(P(51.09f,19.04f),R,3.48f,6.62f,false,true);
                Front(P(51.09f,22.59f),R,3.62f,6.62f,false,true);
                Front(P(55.39f,18.4f),-R,2.2f,6.17f,true,true);
                Front(P(56.65f,21.25f),-R,3.5f,6.91f,true,false);
                Front(P(55.39f,23.7f),-R,1.4f,6.46f,true,false);
                for(int s=-1;s<=1;s+=2)
                {
                    var normal=-s*F;
                    var p=P(56.02f,21.25f+s*1.75f);
                    Window(p+.017f*normal+1.19f*U,normal,.374f,1.13f,true);
                    for(int k=0;k<11;k++)
                    {
                        var b=p-.604f*R+(.28f+k*.537f)*U;
                        a.CityTrim(b,b+R*(k%2==0?.35f:.197f),normal,.51f,.061f,k%2==0?shell:milk);
                    }
                }
                // From the tree walk both upper storeys also have finished backs.
                for(int i=0;i<3;i++)
                {
                    var p=P(49.52f,15.35f+i*3.61f);
                    Window(p+U*1.27f-.014f*R,-R,.72f,1.27f,false);
                    for(int s=-1;s<=1;s+=2)
                    {
                        var edge=p+s*1.51f*F;
                        a.CityTrim(edge,edge+4.13f*U,-R,.136f,.113f,tea);
                    }
                    a.CityTrim(p+3.84f*U-1.53f*F,p+3.84f*U+1.53f*F,-R,.143f,.132f,tile);
                }
                Window(P(50.31f,24.411f)+1.08f*U,F,.439f,1.26f,true);
                Window(P(50.34f,13.388f)+1.24f*U,-F,.48f,1.18f,true);
                Window(P(56.47f,24.414f)+1.11f*U,F,.594f,1.19f,false);
                Ivy(P(51.1f,20.76f)+6.38f*U,R,F,2.81f);
                Tree(P(55.15f,20.09f),-1,.93f,true);
                Cafe(P(55.51f,21.83f));
                var pot=P(51.53f,20.84f);
                a.CityPot(pot,.51f,brick,bark,tile,amber,ink);
                Flowers(pot+1.14f*U,R,.47f,rose);
                a.Block(pot+.74f*U,V(.93f,1.48f,.92f));
            }

            void Front(Vector3 p,Vector3 n,float width,float height,bool stone,bool door)
            {
                var side=Vector3.Cross(n,U);
                float r=Mathf.Min(width*.278f,.704f);
                // Stone courses run behind the joinery. Each exposed stone
                // has a projecting top edge and a shaded bed.
                int rows=stone?17:3;
                float pitch=stone?height/rows:.274f;
                for(int row=0;row<rows;row++)
                {
                    float x=-width*.5f;
                    while(x<width*.5f)
                    {
                        float end=x+Pick(.44f,.86f);
                        if(end>width*.5f-.23f)end=width*.5f;
                        float y=row*pitch;
                        if(x< -r||end>r||y>2.98f||!door)
                        {
                            var root=p+side*(x+.015f)+U*(y+.014f)+n*.004f;
                            var run=side*(end-x-.03f);var up=U*(pitch-.028f);
                            var push=n*Pick(.021f,.069f);
                            var toe=root+.025f*side+push;
                            var edge=root+run-.026f*side+push;
                            var high=toe+up-.027f*U;
                            var top=edge+up-.018f*U;
                            var c=Color.Lerp(ash,shell,Pick(.24f,.91f));
                            a.WashQuad(toe,high,top,edge,Color.Lerp(c,dusk,.17f),c,c,c);
                            a.Quad(high,root+up,root+up+run,top,shell);
                            a.Quad(root, toe,edge,root+run,ash);
                            a.Quad(root,root+up,high,toe,c);
                            a.Quad(edge,top,root+up+run,root+run,c);
                        }
                        x=end;
                    }
                }
                // Missing plaster on the corners reveals warm undercoat.
                if(!stone)
                {
                    for(int i=0;i<13;i++)
                    {
                        int s=i%2==0?1:-1;
                        var q=p+side*s*Pick(r+.38f,width*.5f-.23f)+U*Pick(1.08f,height-.4f)+.009f*n;
                        float size=Pick(.073f,.22f);
                        for(int j=0;j<6;j++)
                        {
                            Vector3 Chip(int k)
                            {
                                float t=Turn*(k%6)/6;
                                return q+size*(U*Mathf.Cos(t)+side*Mathf.Sin(t))*(1+.3f*Mathf.Sin(2*t+i));
                            }
                            a.Tri(q,Chip(j),Chip(j+1),Color.Lerp(sand,shell,.42f));
                        }
                    }
                }
                var bottom=p+.081f*n;
                Window(bottom+(door?.03f:1.12f)*U,n,r,door?2.01f:1.07f,!door);
                Window(bottom+3.88f*U,n,r*.883f,1.18f,true);
                var eave=p+U*(height-.23f);
                var span=side*width*.5f;
                a.CityTrim(eave-span,eave+span,n,.17f,.138f,tea);
                for(int i=0;i<6;i++)
                {
                    var rib=eave+span*((i-2.5f)/3);
                    a.Beam(rib-.11f*U,rib+.24f*n+.18f*U,.093f,.1f,bark);
                }
                var shelf=p+U*3.65f+n*.238f;
                a.Box(shelf,V(.56f,.23f,r*2.36f),tea);
                a.Box(shelf+.12f*U,V(.61f,.076f,r*2.41f),sand);
                a.Block(shelf+.21f*U,V(.71f,1.03f,r*2.57f));
                for(int i=-1;i<=1;i++)
                {
                    var foot=shelf+side*i*r*.78f;
                    Flowers(foot+.24f*U+n*.17f,n,Mathf.Min(.398f,r*.6f),i==0?rose:petal);
                    if(i==0)continue;
                    a.Beam(foot-.245f*n-.46f*U,foot+.174f*n-.111f*U,.081f,.075f,ink);
                }
                a.Block(p+.5f*height*U+n*.097f,V(.21f,height,width));
            }

            void Window(Vector3 p,Vector3 n,float radius,float jamb,bool glazed)
            {
                var side=Vector3.Cross(n,U);
                var w=side*radius;
                var head=p+jamb*U;
                var frame=glazed?tile:bark;
                var h=.032f*n;
                a.Quad(p-w,head-w,head+w,p+w,frame);
                // The frame returns to the actual wall on both sides, even
                // where the stonework steps back at the edge of the recess.
                var back=-.087f*n;
                a.Quad(p-w+back,head-w+back,head-w,p-w,tea);
                a.Quad(p+w,head+w,head+w+back,p+w+back,tea);
                a.Quad(p-w+back,p-w,p+w,p+w+back,bark);
                for(int i=0;i<10;i++)
                {
                    Vector3 Arc(int k)=>head+radius*(Mathf.Sin(k*Mathf.PI/10)*U-Mathf.Cos(k*Mathf.PI/10)*side);
                    var b=Arc(i);var c=Arc(i+1);
                    a.Tri(head,b,c,i%2==0?tea:bark);
                    a.Quad(b+back,c+back,c,b,frame);
                    a.CityTrim(b,c,n,.175f,i==4||i==5?.116f:.089f,i%3==0?shell:milk);
                    if(i%2==1)a.CityTrim(head+h,b+h,n,.038f,.027f,sand);
                }
                for(int i=0;i<4;i++)
                {
                    var q=p-w+i*w*.5f+h;
                    if(glazed)
                        a.CityGlass(q,.5f*w,jamb,n,tile,i%2==0?glass:sand,amber);
                    else
                        a.WashQuad(q,q+jamb*U,q+jamb*U+.49f*w,q+.49f*w,bark,tea,tea,bark);
                    a.CityTrim(q,q+jamb*U,n,.055f,.046f,frame);
                }
                for(int i=0;i<=2;i++)
                {
                    var q=p+U*(i*.5f*jamb)+n*.071f;
                    a.CityTrim(q-w,q+w,n,.087f,.045f,glazed?tile:tea);
                }
                for(int s=-1;s<=1;s+=2)
                {
                    a.CityTrim(p+s*w,head+s*w,n,.186f,.11f,shell);
                    if(glazed)continue;
                    var knob=p+.86f*U+s*.149f*side+n*.104f;
                    a.Ball(knob,V(.067f,.067f,.067f),amber,6);
                    for(int k=0;k<2;k++)
                    {
                        var edge=p+s*.84f*w+U*(.23f+.99f*k)+n*.087f;
                        a.CityTrim(edge,edge-s*.47f*w,n,.084f,.041f,ink);
                    }
                }
            }

            void Cafe(Vector3 p)
            {
                a.Block(p+.565f*U,V(.98f,1.145f,2.29f));
                a.Rod(p,p+.086f*U,.332f,.229f,ink,8);
                a.Rod(p+.07f*U,p+.768f*U,.069f,.042f,tile,6);
                a.Rod(p+.739f*U,p+.811f*U,.454f,.493f,tea,12);
                a.Rod(p+.811f*U,p+.843f*U,.493f,.478f,sand,12);
                a.Rod(p+.843f*U,p+1.04f*U,.082f,.111f,tile,7);
                Flowers(p+1.084f*U,-R,.191f,amber);
                for(int s=-1;s<=1;s+=2)
                {
                    var seat=p+s*.783f*F;
                    var back=seat+s*.232f*F;
                    for(int k=-1;k<=1;k+=2)
                    {
                        var root=seat+k*.191f*R;
                        a.Beam(root+s*.212f*F,root-s*.217f*F+.459f*U,.036f,.031f,ink);
                        a.Beam(root-s*.212f*F,back+k*.191f*R+.47f*U,.034f,.031f,ink);
                        a.Beam(back+k*.191f*R+.45f*U,back+k*.191f*R+.95f*U+s*.071f*F,.04f,.04f,ink);
                    }
                    a.Box(seat+.46f*U,V(.48f,.082f,.465f),pine);
                    for(int k=0;k<3;k++)
                        a.Box(back+(.692f+k*.103f)*U+s*(.038f+.016f*k)*F,V(.48f,.079f,.044f),k==0?tea:sand);
                    var cup=p+s*.274f*F+.844f*U;
                    a.Rod(cup,cup+.022f*U,.119f,.14f,shell,8);
                    a.Rod(cup+.022f*U,cup+.127f*U,.054f,.081f,milk,8);
                    a.Rod(cup+.127f*U,cup+.13f*U,.069f,.069f,bark,8);
                }
            }
        }
    }
}

