using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public sealed partial class PierGarden
    {
        void Lantern(Vector3 p, float k)
        {
            a.Rod(p,p+Y(.09f*k),.22f*k,.18f*k,shade,6);
            a.Rod(p+Y(.09f*k),p+Y(.45f*k),.18f*k,.22f*k,C("ffce61"),6);
            a.Rod(p+Y(.45f*k),p+Y(.61f*k),.29f*k,.08f*k,teal,6);
            for(int i=0;i<3;i++)
            {
                float u=(i*2+.5f)*PI/3;
                var v=P(Cos(u),0,Sin(u));
                a.Rod(p+Y(.09f*k)+v*(.18f*k),p+Y(.45f*k)+v*(.22f*k),.016f*k,.02f*k,bark,4);
            }
            a.Glow(p+Y(.27f*k),.68f*k,C("ffb14a"));
        }

        void Bloom(Vector3 p,float size,Color c,int petals=5)
        {
            for(int i=0;i<petals;i++)
            {
                float ang=(i+.25f)*PI*2/petals;
                var v=P(Cos(ang),Sin(ang),0)*size;
                var cross=P(-v.y,v.x,0);
                var tip=p+v-Z(.13f*size);
                var knee=p+v*.6f-Z(.35f*size);
                a.Sail(p,knee+.344f*cross,tip,knee-.344f*cross,Tint(c,.18f),0,.015f,.035f,.015f);
                a.Sail(p,knee+.249f*cross,knee-Z(size*.02f),knee-.249f*cross,C("f09870"),0,.01f,.02f,.01f);
            }
            a.Ball(p-Z(size*.2f),P(.23f,.23f,.2f)*size,brass,6);
        }

        void Gateways()
        {
            for(int i=0;i<3;i++)
            {
                var g = TideLayout.Gates[i];
                var baseColor = i==0?red:i==1?C("39956d"):C("2a6090");
                foreach(int s in new[]{-1,1})
                {
                    var p = g+X(s*2.82f);
                    a.Block(p+Y(2.53f),P(1.19f,5.08f,1.34f));
                    a.Rod(p,p+Y(.27f),.72f,.69f,granite,8);
                    a.Rod(p+Y(.27f),p+Y(.79f),.6f,.48f,chalk,8);
                    a.Rod(p+Y(.71f),p+Y(.89f),.54f,.5f,brass,8);
                    a.Rod(p+Y(.86f),p+Y(4.88f),.392f,.33f,baseColor,8);
                    a.Rod(p+Y(4.66f),p+Y(4.94f),.49f,.54f,brass,8);
                    a.Rod(p+P(0,.83f,-.375f),p+P(0,4.71f,-.323f),.046f,.056f,ivory,5);
                    foreach(float z in new[]{-2.6f,2.3f})
                    {
                        var plinth=p+P(s*.79f,0,z);
                        a.Rod(plinth,plinth+Y(.52f),.44f,.26f,granite,6);
                        Lantern(plinth+Y(.52f),1.15f);
                        a.Block(plinth+Y(.53f),P(.66f,1.13f,.66f));
                        a.Flowers(plinth+X(s*.48f),.82f,7, i==1?C("eb4673"):ivory, (int)(11+z*3+s));
                    }
                }
                a.Block(g+Y(5.57f),P(6.25f,1.43f,1.19f));
                if (i==0) PaperGate(g);
                if (i==1) BlossomGate(g);
                if (i==2) WhaleGate(g);
            }

            // Long sightline through the old road's gateway when returning south.
            var old = G(0,-25.25f);
            foreach(int s in new[]{-1,1})
            {
                var foot = old+X(s*3.6f);
                a.Block(foot+Y(2.2f),P(.62f,4.4f,.62f));
                a.Rod(foot,foot+Y(4.6f),.3f,.231f,bark,8);
                a.Rod(foot,foot+Y(.72f),.44f,.33f,granite,7);
                a.Beam(foot+Y(2.86f),foot+P(s*1.07f,4.1f,0),.21f,.24f,heart);
                Lantern(foot+P(-s*.65f,3.01f,.1f),1.44f);
                a.Rod(foot+P(-s*.65f,3.82f,.1f),foot+P(-s*.65f,4.15f,.1f),.043f,.043f,bark);
                a.Beam(old+P(-5.1f,4.1f,s*.9f),old+P(5.1f,4.1f,s*.9f),.23f,.24f,heart);
                a.Beam(old+P(-5,4.12f,s*1.03f),old+P(5,4.12f,s*1.03f),.16f,.44f,bark);
                a.Cube(old+P(0,4.5f,s*.55f),P(10.24f,.24f,1.46f),Quaternion.Euler(s*31,0,0),C("475c65"));
            }
            a.Beam(old+P(-5.25f,4.93f,0),old+P(5.25f,4.93f,0),.26f,.24f,brass);
            a.Box(old+Y(4.07f),P(9,.27f,.3f),bark);
            // Arrow in the paving points to the west trail connection, even viewed from above.
            for(int i=0;i<3;i++)
            {
                var pt = old + P(0,.042f,1.54f+i*.82f);
                foreach(int s in new[]{-1,1})
                    a.Beam(pt,pt+P(s*.68f,0,.38f),.047f,.084f,teal);
            }
        }

        void PaperGate(Vector3 g)
        {
            a.Box(g+Y(5.12f),P(6.94f,.46f,.78f),bark);
            a.Box(g+Y(4.9f),P(6.43f,.074f,.89f),brass);
            foreach(int s in new[]{-1,1})
            {
                // Pleated paper wings. Folding the panels in depth keeps their shape in profile.
                var root = g+P(0,5.26f,-.46f);
                var high = root+P(s*1.64f,1.49f,.24f);
                var tip = root+P(s*4.53f,1.65f,.6f);
                var fold = root+P(s*2.42f,.32f,-.27f);
                var low = root+P(s*3.34f,-.22f,.12f);
                a.Sail(root,high,tip,fold,ivory,0,.03f,.07f,.02f);
                a.Sail(root,fold,tip,low,C("f2884b"),0,.02f,.07f,0);
                a.Sail(root,high,fold,fold-Z(.06f),C("f8c95b"),0,.03f,.02f,.02f);
                a.Rod(root,tip,.086f,.022f,sand,5);
                a.Rod(fold,tip,.094f,.026f,red,5);
                a.Rod(root,high,.068f,.043f,brass,6);
                var fin = g+P(s*2.82f,1,-.41f);
                for(int k=0;k<4;k++)
                {
                    var p = fin+Y(k*.87f);
                    a.Rod(p-X(.23f),p+Y(.86f)+X(.23f),.031f,.031f,brass,4);
                    a.Rod(p+X(.23f),p+Y(.86f)-X(.23f),.031f,.031f,brass,4);
                }
                for(int i=0;i<3;i++)
                {
                    var p = g+P(s*(3.31f+i*.37f),5.03f+i*.43f,-.17f);
                    float length = 1.65f+i*.34f;
                    a.Rod(p,p-Y(.39f),.021f,.021f,sand,4);
                    a.Sail(p-X(.115f)-Y(.39f),p+X(.115f)-Y(.39f),p+P(.115f,-length,0),p-P(.115f,length,0),
                        i==1?red:ivory,0,0,.36f,.36f);
                }
            }
            var knot = g+P(0,5.57f,-.59f);
            a.Cube(knot,P(1.11f,1.11f,.31f),Quaternion.Euler(0,0,45),red);
            a.Cube(knot-Z(.18f),P(.74f,.74f,.08f),Quaternion.Euler(0,0,45),brass);
            a.Cube(knot-Z(.23f),P(.37f,.37f,.07f),Quaternion.Euler(0,0,45),ivory);
        }

        void BlossomGate(Vector3 g)
        {
            foreach(int s in new[]{-1,1})
            {
                var prev=g+P(s*3.3f,.31f,0);
                var front=prev;
                for(int i=1;i<=16;i++)
                {
                    float t=i/16f;
                    var p=g+P(s*(3.23f-.35f*Sin(t*2*PI))*Min(1,1.88f*Cos(t*PI*.5f)),
                        6.18f*Sin(t*PI*.5f),.19f*Sin(t*3*PI));
                    var cord=p+P(.32f*Cos(25*t),0,-.31f-.23f*Sin(25*t));
                    a.Rod(prev,p,.255f,.26f,leaf,7);
                    a.Rod(front,cord,.073f,.071f,lime,5);
                    if(i%2==0 && i<=14)
                    {
                        Bloom(cord-Z(.13f),R(.41f,.69f),i%4==0?C("fa6388"):C("ffacc2"));
                        a.Ball(cord+X(s*.37f),P(.5f,.24f,.24f),Tint(lime),6);
                    }
                    prev=p;front=cord;
                }
                for(int i=0;i<3;i++)
                {
                    var p = g+P(s*(3.24f+i*.31f),5+i*.11f,.13f);
                    var low = p-Y(1.12f+i*.5f);
                    a.Rod(p,low,.049f,.028f,leaf,5);
                    for(int j=0;j<5;j++)
                        a.Ball(low+Y(.2f*j),P(.09f+j*.023f,.19f,.11f),Tint(C("db6baa")),5);
                }
            }
            Bloom(g+P(0,6.1f,-.54f),1.12f,C("f64f79"),8);
        }

        void WhaleGate(Vector3 g)
        {
            foreach(int s in new[]{-1,1})
            {
                var prev=g+P(0,5.12f,0);
                for(int i=1;i<=9;i++)
                {
                    float t=i/9f;
                    var p=g+P(s*(3.3f*Sin(1.58f*t)),5.12f+.66f*Sin(3.19f*t)-.7f*Pow(t,4),0);
                    a.Rod(prev,p,.32f,.34f,teal,8);
                    a.Rod(prev-Z(.32f),p-Z(.32f),.082f,.082f,brass,6);
                    prev=p;
                }
                var stem=g+P(0,5.02f,-.46f);
                var notch=stem+P(0,1.26f,.03f);
                var fin=stem+P(s*1.1f,2.35f,.13f);
                var tip=stem+P(s*2.63f,2.5f,.18f);
                var mid=stem+P(s*1.63f,.77f,-.23f);
                a.Sail(stem,notch,fin,mid,C("33bbbf"),0,0,0,0);
                a.Sail(mid,fin,tip,tip-Y(.08f),C("327fa8"),0,0,0,0);
                a.Rod(stem,mid,.095f,.073f,ivory,6);
                a.Rod(mid,tip,.073f,.014f,ivory,6);
                a.Rod(notch,fin,.084f,.021f,teal);
                var pylon=g+P(s*2.83f,.92f,0);
                a.Sail(pylon,pylon+P(0,1.68f,0),pylon+P(s*1.57f,2.97f,.13f),pylon+P(s*1.31f,1.01f,.09f),
                    C("3e96ae"),0,0,.03f,0);
                for(int j=0;j<3;j++)
                {
                    var p=pylon+P(0,.69f+j*1.21f,-.39f);
                    a.Rod(p,p-Z(.15f),.36f,.34f,brass,10);
                    a.Rod(p-Z(.16f),p-Z(.21f),.24f,.24f,C("86e6e3"),10);
                }
            }
        }
    }
}
