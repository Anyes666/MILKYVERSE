using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public sealed partial class PierGarden
    {
        void Arbor(float x, float z, float h, Color foliage, bool lights=false)
        {
            var foot=G(x,z);
            int seed=rng.Next(1,32767);
            // Keep the broad crown outside the north library wall and
            // pull the old cellar tree's roots up to the turf itself.
            var basePoint=foot;
            if(x==-15.48f)basePoint+=Y(3.54f);
            int variant=x==-26.83f?2:seed%6;
            // The standalone survey builds a pier without loading the old valley.
            if(w.root.GetComponent<ValleyProps>()) ValleyProps.Tree(w,basePoint,variant,h/8f,seed%360,false);
            else a.Tree(basePoint,h,foliage,seed);
            float size=h*.115f;
            a.Block(foot+Y(.24f*h),P(size,.48f*h,size));
            if(!lights) return;
            var limb=basePoint+Y(h*.6f);
            for(int i=-1;i<=1;i++)
            {
                var top=limb+P(i*h*.224f,-.58f,-h*(.21f-.107f*Abs(i)));
                var bottom=top-Y(1.73f-.41f*Abs(i));
                a.Rod(limb-Y(.91f),top,.13f,.059f,bark,6);
                a.Rod(top,bottom+Y(.4f),.023f,.024f,heart,4);
                Lantern(bottom,.97f);
            }
        }

        void FlowersAt(float x,float z,float r,Color petal,int count=8)
        {
            var p=G(x,z);
            int s=rng.Next(1,9000);
            a.Grass(p,r*1.1f,count+3,Tint(leaf),s);
            a.Flowers(p,r,count,petal,s+51);
            if(count>=7)
            {
                a.Ball(p+P(r*.39f,-.03f,r*.27f),P(r*.52f,.3f,r*.36f),Tint(leaf,.18f),6);
                a.Ball(p+P(-r*.44f,-.08f,-r*.12f),P(r*.47f,.31f,r*.45f),Tint(lime,.16f),6);
            }
        }

        void Rail(Vector3 p,Vector3 q,int count)
        {
            for(int k=0;k<=count;k++)
            {
                var foot=Vector3.Lerp(p,q,k/(float)count);
                a.Rod(foot-Y(.094f),foot+Y(.93f),.103f,.089f,bark,5);
                a.Rod(foot+Y(.91f),foot+Y(1.01f),.11f,.085f,sand,5);
            }
            a.Beam(p+Y(.38f),q+Y(.38f),.076f,.13f,heart);
            a.Beam(p+Y(.78f),q+Y(.78f),.098f,.14f,heart);
            var dir=q-p;
            a.Block((p+q)*.5f+Y(.46f),P(.21f,.91f,dir.magnitude+.17f),Atan2(dir.x,dir.z)*Rad2Deg);
        }

        void RoundCellar(Vector3 p,Color paint)
        {
            TurfRoof(p);
            a.Block(p+Y(1.8f),P(9.63f,4.13f,6.27f));
            var door=p+P(0,1.62f,-3.83f);
            a.Rod(door+Z(1.45f),door-Z(.17f),2.02f,2.02f,granite,16);
            a.Rod(door-Z(.17f),door-Z(.36f),1.68f,1.68f,bark,16);
            a.Rod(door-Z(.36f),door-Z(.42f),1.49f,1.48f,paint,16);
            for(int i=0;i<=12;i++)
            {
                float t=(i-6)*.31f;
                var stone=door+P(Sin(t)*1.84f,Cos(t)*1.84f,-.25f);
                a.Cube(stone,P(.527f,.35f,.36f),Quaternion.Euler(0,0,-t*Rad2Deg),Tint(chalk,.3f));
            }
            RoundLight(door+P(0,.5f,-.48f),.54f);
            a.Ball(door+P(.78f,-.25f,-.53f),P(.17f,.17f,.17f),brass,7);
            a.Block(door+Z(.29f),P(4,3.5f,1.5f));
            foreach(int s in new[]{-1,1})
            {
                var post=p+P(s*2.23f,0,-3.8f);
                a.Rod(post,post+Y(.94f),.137f,.12f,bark);
                Lantern(post+Y(.94f),1.23f);
                a.Block(post+Y(.73f),P(.41f,1.54f,.41f));
                FlowersAt(post.x+s*.81f,post.z,.94f,s<0?red:ivory);
            }
        }

        void Groves()
        {
            var dark=C("347752");
            var gold=C("ddad3d");
            var apricot=C("ef9771");
            var peach=C("f8798b");
            var blue=C("a6a5ff");
            // Only foliage above the sightline frames the initial view. The bridge
            // and the paper arch keep an empty centre at both low and high pitch.
            Arbor(-5.3f,-14.32f,9.35f,olive,true);
            Arbor(15.74f,-24.7f,8.3f,lime);
            Arbor(-6.2f,8.33f,7.7f,leaf,true);
            Arbor(-14.77f,19.24f,9.1f,dark);
            Arbor(-7.5f,16.84f,6.21f,apricot);
            Arbor(-8.1f,-22.4f,6.5f,lime);
            Arbor(-15.48f,-5.01f,9.62f,dark,true);
            Arbor(-31,29.53f,10.52f,olive,true);
            Arbor(-39.4f,22.4f,8.41f,gold);
            Arbor(-33.4f,33.9f,6.24f,leaf);
            Arbor(-28.13f,32.2f,6.73f,apricot);
            Arbor(-27.96f,18.6f,7.52f,peach);
            Arbor(-20.1f,-22.6f,8.96f,dark);
            Arbor(-30.52f,-18.14f,7.4f,olive);
            Arbor(-6.72f,31.7f,8.4f,olive);
            Arbor(-12.2f,40,7.1f,leaf);
            Arbor(27.52f,8.72f,8.65f,leaf,true);
            Arbor(32.17f,-7.84f,8.22f,gold);
            Arbor(30.89f,29.72f,7.26f,apricot);
            Arbor(31.9f,19,6.62f,dark);
            Arbor(26.21f,-23.08f,7.82f,leaf);
            Arbor(27.3f,35.2f,9.2f,dark);
            Arbor(38,35,7.9f,lime);
            Arbor(13.76f,30.9f,6.18f,olive);
            Arbor(40,-21.9f,8.25f,lime);
            Arbor(18.91f,50.4f,8.37f,dark);
            Arbor(-26.83f,-3.42f,6.89f,gold);
            Arbor(-18.85f,48.4f,6.2f,lime);
            RoundCellar(G(-17,-4.23f),teal);
            RoundCellar(G(38,7.62f),red);
            GardenEdges();
            Rail(G(3.35f,-15.4f),G(3.56f,-10.2f),3);
            Rail(G(3.72f,-7.82f),G(3.26f,-2.75f),3);
            Rail(G(-20,-21.59f),G(-9.25f,-19.93f),5);
            Rail(G(-5.92f,10.71f),G(-6.43f,14.96f),2);
            Rail(G(-31.2f,22.8f),G(-26.7f,24.64f),3);
            Rail(G(25.67f,29),G(25.5f,34.4f),3);
            Rail(G(13.22f,5.97f),G(12.8f,9.1f),2);
            Rail(G(-5.1f,54.3f),G(5.97f,54.3f),6);

            for(int i=0;i<8;i++)
            {
                float z=-17.33f+i*1.85f;
                FlowersAt(R(2.64f,3.5f),z,R(.58f,1.06f),i%2==0?ivory:blue,7);
                FlowersAt(-4.93f+R(-.45f,.44f),z,R(.72f,1.11f),i%2==0?red:ivory,8);
            }
            for(int i=0;i<11;i++)
            {
                float x=R(-21,-8);
                FlowersAt(x,R(5.8f,7.6f),.85f,i%2==0?peach:ivory,6);
            }
            foreach(var foot in new[]{G(-4,8),G(-27,5),G(-28,14),G(27,12),G(29,17),G(-27,24),
                    G(-31,31),G(2.82f,29),G(26,22),G(24,31),G(17,-23),G(32,25),G(-11,-18)})
                for(int j=-1;j<=1;j++)
                    FlowersAt(foot.x+j,foot.z+R(-.7f,.7f),1.16f,j==0?blue:j<0?ivory:peach,6);

            // The overlook's binocular rail casts a long line across the return panorama.
            for(int i=0;i<11;i++)
                a.Box(G(-.18f,50.1f+i*.4f)+Y(.032f),P(8.5f,.098f,.39f),Tint(sand,.28f));
            a.Walk(G(-.18f,52.1f)-Y(.04f),P(8.5f,.24f,4.4f),Quaternion.identity);
        }

        readonly Color olive=C("82a63c");

        void Horizon()
        {
            // The folded ridges share vertices along the horizon. No summit cones.
            a.RidgeBelt(81,16,C("467f74"),C("83a186"),571);
            a.RidgeBelt(107,32,C("577b92"),C("aac3cf"),873);
            a.RidgeBelt(129,48,C("7993aa"),C("eaf1df"),191);
            // Broken shoulders in front of the longer ridges. Leave the
            // westward boardwalk and the southern view along it unobstructed.
            Escarpment(P(-70,0,70),28,27,-.13f,2);
            Escarpment(P(-25,0,108),31,38,.17f,9);
            Escarpment(P(53,0,83),22,29,-.25f,4);
            Escarpment(P(94,0,-12),26,31,.21f,11);
            for(int side=-1;side<=1;side+=2)
            {
                for(int k=0;k<15;k++)
                {
                    float z=-33+k*6.6f;
                    var p=G(side*R(46,49),z);
                    var size=P(R(6.7f,11.4f),R(4.3f,9.82f),R(7,12));
                    a.Rock(p-Y(.64f),size,Tint(granite,.2f),k+73);
                    a.Block(p+Y(size.y*.34f),P(size.x*.82f,size.y*.83f,size.z*.8f));
                    // Nest each low shelf in the existing rock barrier.
                    if(z<35)
                    {
                        var toe=p-X(side*size.x*.349f);
                        a.Rock(toe-Y(.16f),P(size.x*.142f,1.76f+.54f*Sin(k*2.7f),size.z*.487f),C("627b72"),k+427);
                        Rosette(toe-X(side*size.x*.072f),1.52f,k,C("2a6858"),leaf,14);
                    }
                    a.Copse(p+Y(size.y*.65f),size.x*.48f,Tint(leaf,.27f),k+33*side);
                }
                for(int k=-5;k<=5;k++)
                {
                    var p=G(9*k,side>0?59:-35);
                    if(k==0) continue;
                    float y=R(5.1f,9.25f);
                    if(Abs(k)==1 && side>0) y*=.6f;
                    a.Rock(p-Y(.6f),P(9.76f,y,8.83f),Tint(C("778877"),.24f),k+33*side);
                    a.Copse(p+Y(y*.76f),5.3f,Tint(leaf,.3f),k+97*side);
                    a.Block(p+Y(y*.41f),P(8.4f,y,8.1f));
                }
            }
            for(int i=0;i<80;i++)
            {
                float t=2*PI*i/80;
                var p=P(0,3,12)+P(53*Sin(t),0,56*Cos(t));
                if(p.z>55 && Abs(p.x)<11) continue;
                if(p.z<-29 && Abs(p.x)<7) continue;
                float h=R(5,13);
                var green=Tint(C("307961"),.27f);
                a.Rod(p-Y(5),p+Y(h*.5f),.41f,.22f,bark,5);
                a.Copse(p+Y(h*.58f),h*.46f,green,i+142);
            }
        }

        void Escarpment(Vector3 centre,float span,float height,float tilt,int seed)
        {
            var back=(centre-Z(12)).normalized;
            var across=Vector3.Cross(Vector3.up,back);
            var baseTone=C("486e77");var rock=C("82959a");var cap=C("c1c8bd");var ledge=C("9caa9c");
            var last=new Vector3[7];var next=new Vector3[7];
            // Fractures continue across layers. The crest has one broad,
            // sloping shelf, an eroded notch, and a shorter secondary spur.
            for(int i=0;i<=15;i++)
            {
                float t=i/15f;
                float u=2*t-1;
                float notch=Max(0,1-Abs(u-.32f)*5.6f);
                float ridge=1-.68f*Pow(Abs(u),1.63f)-notch*.29f+tilt*u;
                float breakage=Sin(seed+i*2.14f)*.76f+.24f*Cos(i*4.57f);
                var p=centre+across*(u*span)+back*(3.41f*breakage);
                float top=Max(4,height*(ridge+.041f*breakage));
                var crest=p+Y(top)+across*(tilt*5);
                next[0]=p-Y(4)-back*16;
                next[1]=p+Y(.34f*top)-back*10;
                next[2]=p+Y(.54f*top+tilt*u)-back*4;
                next[3]=next[2]+Y(.82f+breakage*.24f)+back*.95f;
                next[4]=crest-Y(Min(top*.16f,1.4f+Abs(breakage)*2.38f))-back*.88f;
                next[5]=crest;
                next[6]=p+back*8-Y(5);
                if(i>0)
                {
                    for(int j=0;j<6;j++)
                    {
                        Color tone=j==0||j==5?baseTone:j==2?ledge:j==4?cap:rock;
                        tone=Color.Lerp(tone,baseTone,.17f+.15f*breakage);
                        a.Tri(last[j],last[j+1],next[j+1],tone);
                        a.Tri(last[j],next[j+1],next[j],Color.Lerp(tone,rock,.22f));
                    }
                }
                var swap=last;last=next;next=swap;
            }
        }
    }
}
