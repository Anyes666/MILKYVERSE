using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public sealed partial class PierGarden
    {
        void Dress()
        {
            Workshop();
            Hearth();
            Footpaths();
            Falls();
        }

        void Gear(Vector3 center,float radius)
        {
            a.Rod(center,center+Z(.13f),radius*.86f,radius*.86f,C("535360"),12);
            a.Rod(center+Z(.14f),center+Z(.16f),radius*.66f,radius*.66f,brass,12);
            a.Rod(center+Z(.17f),center+Z(.21f),radius*.51f,radius*.51f,bark,12);
            a.Rod(center+Z(.22f),center+Z(.26f),radius*.24f,radius*.24f,sand,8);
            for(int i=0;i<10;i++)
            {
                float angle=i*PI*.2f;
                var p=center+P(Cos(angle)*radius*.89f,Sin(angle)*radius*.89f,.06f);
                a.Cube(p,P(radius*.24f,radius*.26f,.14f),Quaternion.Euler(0,0,36*i),C("646474"));
            }
        }

        void Workshop()
        {
            var workshop=G(21,-8.4f);
            var oven=workshop-Z(3.17f);
            // Bluestone cheeks, wooden mantle and an arched hearth mouth.
            for(int i=0;i<7;i++)
            {
                float angle=(i-3)*.435f;
                var stone=oven+P(Sin(angle)*1.01f,1.2f+Cos(angle)*.87f,.72f);
                a.Cube(stone,P(.414f,.337f,.53f),Quaternion.Euler(0,0,-angle*Rad2Deg),Tint(C("967c72"),.28f));
            }
            a.Box(oven+P(0,2.44f,.78f),P(3.07f,.24f,.72f),heart);
            a.Box(oven+P(0,2.68f,.3f),P(2.4f,.31f,.64f),C("685666"));
            a.Box(oven+P(0,3.47f,.06f),P(1.21f,2.25f,.69f),C("75606a"));
            Gear(oven+P(0,3.16f,.67f),.49f);
            for(int i=0;i<6;i++)
                a.Ball(oven+P((i-2.5f)*.26f,.37f,1.03f),P(.179f,.145f,.17f),i%2==0?red:shade,5);

            for(int i=-4;i<=4;i++)
                a.Box(workshop+P(i*1.14f,.071f,0),P(.026f,.008f,7.91f),C("896648"));
            for(int i=-2;i<=2;i++)
                a.Box(workshop+P(0,4.34f,i*1.78f),P(11.31f,.29f,.26f),bark);
            foreach(int s in new[]{-1,1})
            {
                for(int j=0;j<3;j++)
                {
                    var foot=workshop+P(s*5.34f,0,-3.55f+j*2.63f);
                    a.Box(foot+Y(2.19f),P(.21f,4.38f,.24f),heart);
                    a.Beam(foot+Y(3.05f),foot+P(-s*1.24f,4.25f,0),.18f,.17f,heart);
                }
                var rack=workshop+P(s*5.31f,2.34f,-.8f);
                a.Box(rack,P(.14f,2.56f,4.42f),C("805444"));
                for(int j=-2;j<=2;j++)
                    a.Box(rack+Y(.51f*j),P(.2f,.064f,4.47f),heart);
                for(int k=0;k<5;k++)
                {
                    var top=rack+P(-s*.15f,1.01f,(k-2)*.75f);
                    var bottom=top-Y(R(.57f,1.57f));
                    a.Rod(top,bottom,.052f,.068f,sand,5);
                    if(k%2==0) a.Box(top,P(.22f,.24f,.51f),granite);
                    else a.Rod(bottom,bottom-Y(.44f),.14f,.04f,granite,6);
                }
                var table=workshop+P(s*3.49f,0,-2.99f);
                a.Block(table+Y(.52f),P(3.1f,1.15f,1.28f));
                a.Box(table+Y(.95f),P(3.15f,.21f,1.28f),heart);
                a.Box(table+Y(.36f),P(3.08f,.131f,1.17f),bark);
                foreach(int j in new[]{-1,1})
                {
                    a.Box(table+P(j*1.31f,.5f,.38f),P(.18f,.98f,.19f),bark);
                    for(int k=0;k<3;k++)
                    {
                        var bottle=table+P((k*.35f+.57f)*j,1.05f,.23f);
                        a.Rod(bottle,bottle+Y(.28f),.127f,.17f,k%2==0?teal:red,6);
                        a.Rod(bottle+Y(.28f),bottle+Y(.41f),.166f,.054f,brass,6);
                        a.Rod(bottle+Y(.41f),bottle+Y(.48f),.052f,.048f,bark,5);
                    }
                }
                for(int j=0;j<3;j++)
                    a.Box(oven+P(s*1.03f,.41f+j*.36f,.7f),P(.35f,.325f,.38f),Tint(C("987d71")));
                var hook=workshop+P(s*3.51f,4.23f,3.43f);
                a.Rod(hook,hook-Y(.58f),.028f,.029f,bark,5);
                Lantern(hook-Y(1.13f),.97f);
            }
            // A narrow, trampled path between the work apron and the east fork.
            Lane(3.1f,18,G(20.34f,-4.43f),G(20.49f,-1.14f),G(21.75f,4));
        }

        void Hearth()
        {
            var p=G(-17,30);
            var rug=p+P(-1.46f,.093f,-2.63f);
            foreach(var edge in new[]{0,.077f,.14f,.31f})
            {
                var color=edge==0?red:edge<.1f?brass:edge<.2f?ivory:C("ba5740");
                a.Box(rug+Y(edge*.039f),P(5.35f-edge*2,.007f,3.93f-edge*2),color);
            }
            for(int k=-3;k<=3;k++)
            {
                var place=rug+P(k*.61f,.023f,0);
                a.Cube(place,P(.36f,.006f,.36f),Quaternion.Euler(0,45,0),brass);
                a.Cube(place+Y(.0035f),P(.24f,.006f,.24f),Quaternion.Euler(0,45,0),red);
            }
            foreach(int s in new[]{-1,1})
            {
                var pot=p+P(s*6.49f,.087f,s>0?3.53f:3.66f);
                BroadLeaves(pot,s>0?1f:.84f);
                var light=p+P(4.57f*s,3.34f,-3.49f);
                Lantern(light,1.28f);
                a.Rod(light+Y(.68f),light+Y(1.13f),.032f,.032f,bark,5);
                var curt=p+P(s*2.93f,3.03f,-5.61f);
                for(int i=0;i<4;i++)
                {
                    var top=curt+P((i-1.5f)*.23f,1.34f,R(0,.11f));
                    var bottom=curt+P((i-1.5f)*.18f,-2.41f,.11f);
                    a.Sail(top-X(.126f),top+X(.126f),bottom+X(.106f),bottom-X(.106f),i%2==0?teal:C("26636d"),0,0,.074f,.074f);
                }
            }
            var desk=p+P(-5.62f,0,.45f);
            a.Block(desk+Y(.54f),P(2.66f,1.05f,1.14f));
            a.Box(desk+Y(.91f),P(2.76f,.16f,1.16f),heart);
            foreach(int s in new[]{-1,1})
                a.Box(desk+P(s*1.09f,.47f,0),P(.26f,.91f,.85f),bark);
            for(int k=0;k<3;k++)
                FlatBook(desk+P(.61f,.99f+k*.135f,.01f),k%2==0?teal:red,7*k-4,k==2);
            OpenBook(desk+P(-.38f,.99f,-.1f));
            Lantern(desk+P(-1.12f,.98f,.13f),.77f);
        }

        void Footpaths()
        {
            // Small patches of long herbs with irregular height and clustered colour.
            var rose=C("ff5f7d");
            var lilac=C("9583e8");
            var cream=C("fff1ae");
            foreach(var foot in new[]{G(-5,-16),G(-5,-13.6f),G(-3.66f,-12.79f),G(-6.28f,-8.9f),G(-5.24f,-4.1f),
                G(-5.19f,-1.42f),G(-4.3f,8.46f),G(3.01f,-14.5f),G(3.06f,-10.43f),G(3.38f,-5.83f),G(3.93f,-3.81f),
                G(3.48f,7.44f),G(-8.14f,-21.26f),G(-4.95f,-21.63f),G(2.91f,-23),G(15.21f,8.72f),G(24.7f,-1.85f),
                G(23.1f,-2.39f),G(17.93f,-.9f),G(-19.74f,23.16f),G(-14.3f,23.35f),G(15.61f,27.51f),G(21.14f,27.49f),
                G(-28,9.52f),G(-36.98f,7.27f),G(-29.13f,14.19f),G(-36.1f,14.55f),G(-7.01f,33.26f),G(1.64f,31.53f)})
            {
                var tint=rng.Next(3)==0?cream:rng.Next(2)==0?rose:lilac;
                a.Grass(foot,1.17f,14,Tint(lime),rng.Next());
                for(int j=0;j<9;j++)
                {
                    var p=foot+P(R(-.77f,.77f),0,R(-.74f,.74f));
                    float size=R(.088f,.166f);
                    var tip=p+P(R(-.09f,.09f),R(.28f,.62f),R(-.12f,.12f));
                    a.Sail(p-X(.016f),p+X(.016f),tip+X(.014f),tip-X(.014f),leaf,0,0,.066f,.066f);
                    var mid=Vector3.Lerp(p,tip,.53f);
                    var edge=X((j%2==0?1:-1)*.16f);
                    a.Sail(p,mid-Y(.07f),mid+edge+Y(.09f),mid+edge*.61f-Y(.054f),Tint(leaf),0,.033f,.057f,.043f);
                    for(int k=0;k<5;k++)
                    {
                        float u=k*PI*.4f+j;
                        var petal=P(Cos(u),Sin(u),.38f*Sin(u))*size;
                        var w=P(-petal.y,petal.x,0)*.41f;
                        a.Sail(tip,tip+petal*.56f+w,tip+petal,tip+petal*.56f-w,j%4==0?ivory:tint,
                            .066f,.07f,.074f,.07f);
                    }
                    var center=tip-Z(.021f);
                    a.Sail(center-X(.043f),center+Y(.044f),center+X(.043f),center-Y(.044f),brass,.066f,.066f,.066f,.066f);
                }
            }

            var mill=G(18.7f,28.14f);
            foreach(int s in new[]{-1,1})
            {
                var support=mill+X(1.14f*s);
                a.Rod(support+Y(.38f),support+Y(3.06f),.101f,.12f,heart);
                a.Rod(support+P(0,2.38f,-.27f),support+P(0,2.74f,.12f),.062f,.051f,bark);
                Lantern(support+P(0,1.86f,-.27f),.94f);
            }
            for(int j=0;j<4;j++) Fleck(mill+P(R(-.12f,.18f),.026f,-.38f-j*.53f),X(1.02f),Z(.29f),Tint(chalk));

            // The north deck and the path down to the workshop are edged with low lights.
            foreach(float z in new[]{36,39,42,45,48})
            {
                float center=z<40?-3.2f:Min(-.95f,-3.2f+(z-40)*.32f);
                foreach(int s in new[]{-1,1})
                {
                    var p=G(center+s*2.69f,z);
                    a.Rock(p-Y(.25f),P(.79f,.69f,.84f),Tint(granite),rng.Next());
                    if(z==36 || z==42 || z==48) Lantern(p+Y(.37f),.73f);
                    a.Block(p+Y(.32f),P(.55f,.87f,.61f));
                }
            }
            foreach(int s in new[]{-1,1})
            {
                var light=G(s*3.78f,53.96f);
                a.Rod(light,light+Y(1.13f),.16f,.13f,heart);
                Lantern(light+Y(1.12f),1.15f);
            }
            // Soften the square end of the side lane without narrowing the sparring field.
            for(int k=0;k<16;k++)
            {
                var p=G(-37+R(-1.45f,1.43f),-10+R(-2.21f,2.17f));
                Fleck(p+Y(.032f),X(R(.14f,.54f)),Z(R(.17f,.48f)),Tint(granite,.44f));
            }
        }

        void Falls()
        {
            // A broken ledge at the source and a continuous sheet down the front of the
            // rocks. Thin streaks are offset towards the viewer so they never flicker.
            var mint=C("7ddad3");
            var foam=C("dbffec");
            for(int j=-3;j<=3;j++)
            {
                var top=P(8+j*1.14f,R(3.64f,4.61f),35.63f);
                a.Ball(top+P(0,.27f,.83f),P(1.25f,.78f,1.52f),Tint(leaf,.34f),7);
                if(Abs(j)>2)continue;
                var low=P(top.x-.63f,Waterline+.024f,34.11f);
                top+=P(-.45f,-.24f,-.76f);
                a.Quad(low,top,top+X(.95f),low+X(1.14f),Tint(mint,.14f));
                var streak=top+P(.21f,0,-.032f);
                var pool=low+P(.13f,0,-.032f);
                a.Quad(pool,streak,streak+X(.119f),pool+X(.17f),foam);
                a.Ball(low+X(.43f),P(.73f,.28f,.63f),foam,7);
                a.Rock(low+P(.08f,-.32f,-.87f),P(.86f,.55f,.72f),Tint(granite),j+33);
            }
        }
    }
}
