using UnityEngine;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public static partial class SeaGarden
    {
        sealed partial class Bay
        {
            // A turned brass rim in a vertical plane, with a lit bevel and a
            // darker inner return. Only the exposed walls are drawn.
            void Rim(Vector3 p,float r,float width,float depth,Color tint,int n,
                     float yaw=0,float part=1,float begin=0)
            {
                var rot=Quaternion.Euler(0,yaw,0);
                var z=rot*Vector3.forward*(depth*.5f);
                for(int i=0;i<n;i++)
                {
                    var l=rot*Radial(begin+Turn*part*i/n);
                    var h=rot*Radial(begin+Turn*part*(i+1)/n);
                    var v=p+l*r;
                    var b=p+h*r;
                    var u=p+l*(r-width);
                    var c=p+h*(r-width);
                    a.Quad(v-z,u-z,c-z,b-z,tint);
                    a.Quad(v+z,b+z,c+z,u+z,tint);
                    a.Quad(v-z,b-z,b+z,v+z,Color.Lerp(tint,white,.27f));
                    a.Quad(u-z,u+z,c+z,c-z,Color.Lerp(tint,plum,.38f));
                    if(part<1)
                    {
                        if(i==0) a.Quad(v-z,v+z,u+z,u-z,tint);
                        if(i+1==n) a.Quad(b-z,c-z,c+z,b+z,tint);
                    }
                }
            }

            void Lock()
            {
                var p=arena.p;
                // Everything tall stays at the back or on the extreme perimeter.
                // The calm centre deliberately has no bright targeting circles.
                var inlay=Color.Lerp(stone,shell,.46f);
                Band(p+Up(.012f),13.55f,.065f,inlay,80);
                Band(p+Up(.012f),14.9f,.25f,bronze,80);
                Band(p+Up(.019f),14.78f,.056f,light,80);
                for(int i=0;i<48;i++)
                {
                    float angle=Turn*i/48;
                    var d=Ray(angle);
                    var x=Ray(angle+Turn*.25f);
                    float size=i%6==0?1.3f:.45f;
                    var q=p+Up(.024f)+d*14.24f;
                    a.Tri(q-x*(size*.27f),q+x*(size*.27f),q-d*size,i%6==0?teal:bronze);
                    if(i%6==0)
                    {
                        a.Tri(q-x*.36f,q+d*.32f,q+x*.36f,gold);
                        Band(p+Up(.017f),12.65f,.05f,inlay,7,.087f,angle+.1f);
                    }
                }
                // Tide wheel hung between two breakwaters. Seven split vanes
                // follow the rim and leave the shape of a breaking wave in the gap.
                Vector3 centre=p+P(0,9.55f,16);
                Rim(centre,11.85f,1.42f,1.42f,dark,72);
                Rim(centre,11.98f,.3f,1.63f,gold,72);
                Rim(centre,10.57f,.26f,1.64f,bronze,72);
                Rim(centre,9.86f,.23f,.56f,jade,72);
                for(int i=0;i<7;i++)
                {
                    float angle=Turn*i/7+.09f;
                    Rim(centre,11.49f,.65f,1.5f,teal,10,part:1f/7-.016f,begin:angle);
                    Rim(centre,11.31f,.06f,1.55f,light,9,part:1f/7-.057f,begin:angle+.08f);
                    var d=Radial(angle-.054f);
                    var q=centre+d*11.14f;
                    var tangent=Radial(angle+Turn*.25f);
                    a.Beam(q-d*1.61f,q+d*1.31f,1.02f,1.93f,bronze);
                    a.Ball(q-P(0,0,.86f),P(.54f,.54f,.34f),gold,9);
                    a.Ball(q-P(0,0,1.03f),P(.38f,.38f,.31f),teal,9);
                    a.Glow(q-P(0,0,1.34f),.92f,jade);
                    var tooth=q-d*1.36f;
                    a.Beam(tooth,tooth-d*.44f+tangent*1.54f,.35f,.45f,gold);
                    a.Beam(tooth-d*.44f+tangent*1.54f,tooth-d*.16f+tangent*2.8f,.18f,.25f,bronze);
                    // A line of suspended glass weights breaks the top silhouette
                    // but leaves the centre open to the sun and ocean beyond it.
                    var hook=centre+Radial(Turn*(.25f+(i-3)*.047f))*9.67f;
                    float scale=i==3 ? 1.25f : .62f;
                    var jewel=hook-Up(i==3 ? 4.3f : 1.31f+(i%2)*.92f);
                    a.Rod(hook,jewel+Up(scale),.056f,.041f,gold,6);
                    a.Rod(jewel-Up(scale*1.36f),jewel,.04f,scale*.56f,teal,7);
                    a.Rod(jewel,jewel+Up(scale),scale*.56f,.04f,jade,7);
                    a.Rod(jewel-Up(.067f),jewel+Up(.067f),scale*.58f,scale*.58f,gold,7);
                    a.Glow(jewel-P(0,0,.36f),1.58f*scale,jade);
                    if(i==3)
                    {
                        Rim(jewel,2.33f,.21f,.29f,gold,36);
                        Rim(jewel,2.06f,.11f,.18f,teal,36);
                    }
                }
                for(int s=-1;s<=1;s+=2)
                {
                    var basePoint=p+P(s*11,0,15.9f);
                    a.Rod(basePoint-Up(2.65f),basePoint+Up(1.8f),2.9f,2.15f,plum,10);
                    a.Rod(basePoint+Up(1.78f),basePoint+Up(2.18f),2.28f,2.36f,gold,10);
                    a.Rod(basePoint+Up(2.1f),basePoint+Up(8.55f),1.6f,.93f,teal,10);
                    for(int i=0;i<6;i++)
                    {
                        var q=basePoint+Up(2.56f+i*.96f);
                        a.Rod(q,q+Up(.16f),1.74f-i*.093f,1.72f-i*.093f,bronze,10);
                    }
                    var spur=p+P(s*13.2f,0,8.3f);
                    a.Beam(basePoint+Up(6.7f),spur,.64f,.74f,bronze);
                    a.Rod(spur-Up(2.6f),spur+Up(1.35f),1.3f,.96f,dark,10);
                    a.Block(spur+Up(.75f),P(1.7f,1.6f,1.7f));
                    Pennant(spur+Up(1),5.2f,terra);
                    for(int j=0;j<3;j++)
                    {
                        var q=p+P(s*(8-j*1.55f),0,14.17f+j*.54f);
                        a.Rod(q-Up(2.6f),q+Up(3.9f-j*.95f),.95f,.53f,teal,8);
                        a.Block(q+Up(1.2f),P(1.12f,2.7f,1.12f));
                    }
                }
                a.Block(p+P(0,1.35f,16.1f),P(14,3.6f,1.5f));
                var pivot=watch.p+P(1.15f,0,3.15f);
                a.Rod(pivot,pivot+Up(.85f),.49f,.18f,bronze);
                Vector3 axis=P(-.91f,.16f,.43f).normalized;
                a.Rod(pivot+Up(.97f)-axis*.66f,pivot+Up(.97f)+axis*.68f,.12f,.25f,dark,10);
                a.Rod(pivot+Up(.97f)+axis*.61f,pivot+Up(.97f)+axis*.76f,.26f,.26f,gold,12);
                a.Block(pivot+Up(.54f),P(.72f,1.06f,.68f));
            }

            void Beacon()
            {
                var p=lamp.p+P(3.95f,0,1.45f);
                void Section(float from,float to,float r,float r2,Color paint)
                    => a.Rod(p+Up(from),p+Up(to),r,r2,paint,20);
                Section(0,.4f,3,2.93f,plum);
                Section(.4f,.7f,2.94f,2.78f,gold);
                Section(.7f,1.1f,2.79f,2.43f,teal);
                Section(1.1f,3.65f,2.43f,2.24f,C("fff0c7"));
                Section(3.65f,6.2f,2.24f,2.04f,terra);
                Section(6.2f,9.1f,2.04f,1.81f,white);
                Section(9.1f,11.2f,1.81f,1.65f,terra);
                Section(11.2f,12,1.65f,2.68f,teal);
                Section(12,12.25f,2.72f,2.72f,gold);
                Section(12.25f,12.65f,1.78f,1.68f,dark);
                Section(12.65f,14.96f,1.4f,1.4f,C("ffed8e"));
                Section(14.96f,15.24f,1.93f,2.1f,bronze);
                Section(15.24f,16.15f,2.23f,.94f,teal);
                Section(16.15f,16.72f,.94f,.32f,jade);
                Section(16.72f,18.25f,.21f,.04f,gold);
                a.Glow(p+Up(13.8f),4.4f,light);
                a.Glow(p+Up(13.8f),6.75f,new Color(1,.47f,.26f,.5f));
                for(int i=0;i<12;i++)
                {
                    var q=Ray(Turn*i/12);
                    var n=Ray(Turn*(i+1)/12);
                    var stake=p+q*2.58f+Up(12.25f);
                    a.Rod(stake,stake+Up(.88f),.061f,.057f,dark,5);
                    a.Beam(stake+Up(.88f),stake+(n-q)*2.58f+Up(.88f),.065f,.081f,bronze);
                    a.Beam(p+Up(12.56f)+q*1.48f,p+Up(15)+q*1.48f,.11f,.13f,dark);
                    a.Beam(p+Up(15.28f)+q*2.25f,p+Up(16.14f)+q*.95f,.09f,.074f,gold);
                    if(i%2==0) a.Beam(p+Up(10.25f)+q*1.63f,p+Up(12)+q*2.45f,.22f,.29f,bronze);
                }
                for(int i=0;i<4;i++)
                {
                    float h=i*2.3f+2.12f;
                    float yaw=238-i*31;
                    var axis=Ray(yaw*Mathf.Deg2Rad);
                    Porthole(p+axis*(2.59f-h*.077f)+Up(h),yaw,.53f,i%2==0?light:jade);
                }
                for(int i=0;i<4;i++) a.Block(p+Up(5.5f),P(2.18f,11,4.87f),45*i);
                Pennant(p+Up(16.3f),1.83f,terra);
                for(int i=0;i<3;i++) Flowers(lamp.p+P(-3.3f+i*2,0,5.24f),i+1);
                var q0=lamp.p+P(-4.3f,0,-4.6f);
                Lantern(q0,1.65f);
                Compass(lamp.p-Vector3.right*.6f,1.39f);
                Compass(arch.p,2.21f);
            }

            void Compass(Vector3 p,float size)
            {
                Band(p+Up(.019f),size,.071f,bronze,40);
                Band(p+Up(.022f),size*.84f,.033f,white,40);
                var q=p+Up(.026f);
                for(int i=0;i<8;i++)
                {
                    var d=Ray(Turn*i/8);
                    var x=Ray(Turn*(i+.25f)/8);
                    var y=Ray(Turn*(i-.25f)/8);
                    var tip=q+d*size*(i%2==0 ? .94f : .6f);
                    a.Tri(q,tip,q+x*size*.34f,i%2==0?teal:bronze);
                    a.Tri(q,q+y*size*.34f,tip,i%2==0 ? jade : gold);
                }
            }

            void Pennant(Vector3 foot,float height,Color cloth)
            {
                Vector3 top=foot+Up(height);
                a.Rod(foot,top,.084f,.041f,bronze,6);
                a.Ball(top,P(.13f,.15f,.13f),gold,6);
                Vector3 Knot(int i,float y) => top+P(-i*.64f,-.21f+.12f*Mathf.Sin(i*1.7f)-
                    y*(.91f-i*.085f),i*.11f+.14f*Mathf.Cos(i*1.73f));
                for(int i=0;i<5;i++)
                {
                    float u=i*.099f,v=(i+1)*.099f;
                    a.Sail(Knot(i,0),Knot(i,1),Knot(i+1,1),Knot(i+1,0),i==1?light:cloth,u,u,v,v);
                }
            }
        }
    }
}
