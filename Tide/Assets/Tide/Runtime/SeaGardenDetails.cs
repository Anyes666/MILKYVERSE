using UnityEngine;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public static partial class SeaGarden
    {
        sealed partial class Bay
        {
            void Lantern(Vector3 p,float h)
            {
                var top=p+Up(h);
                a.Rod(p,top,.111f,.071f,wood,6);
                a.Rod(p,p+Up(.24f),.196f,.161f,bronze,7);
                a.Rod(top-Up(.13f),top,.17f,.27f,teal,8);
                a.Rod(top,top+Up(.36f),.17f,.192f,light,8);
                a.Rod(top+Up(.36f),top+Up(.57f),.32f,.07f,teal,8);
                a.Ball(top+Up(.58f),P(.084f,.096f,.084f),gold,6);
                a.Glow(top+Up(.17f),.88f,gold);
                a.Block(p+Up(h*.5f),P(.29f,h+.25f,.29f));
            }

            void Flowers(Vector3 p,int i)
            {
                a.Grass(p,.78f,21,i%2==0 ? C("7cab69") : C("96ad60"),random.Next());
                a.Flowers(p,.73f,9,i%3==0 ? white : pink,random.Next());
                a.Flowers(p+P(.32f,0,.18f),.43f,4,i%2==0 ? gold : C("ed7dac"),random.Next());
                // Long folded sea-thrift leaves, tilted consistently with the flags.
                for(int j=0;j<8;j++)
                {
                    float angle=j*2.34f;
                    var along=Ray(angle);
                    var across=Ray(angle+Turn*.25f);
                    var root=p+along*R(.13f,.37f);
                    var end=root+along*R(.24f,.51f)+Up(R(.14f,.47f))-Vector3.right*.17f;
                    var middle=(root+end)*.5f+Up(.09f);
                    for(int s=-1;s<=1;s+=2)
                        a.Sail(root,middle,end,middle+across*(s*.107f)-Up(.045f),
                            s<0 ? C("4b927a") : C("7cc280"),0,.04f,.1f,.035f);
                }
            }

            void Winch(Vector3 q)
            {
                a.Block(q+Up(.53f),P(1.45f,1.06f,.86f));
                var h=q+Up(.69f);
                a.Rod(h-P(.71f,0,0),h+P(.71f,0,0),.27f,.27f,wood,12);
                for(int s=-1;s<=1;s+=2)
                {
                    var l=h+P(.64f*s,0,0);
                    a.Rod(l,l+P(s*.13f,0,0),.51f,.51f,teal,12);
                    a.Rod(l+P(s*.13f,0,0),l+P(s*.18f,0,0),.36f,.36f,bronze,12);
                    a.Rod(l-Up(.69f),l,.22f,.12f,dark);
                }
                for(int i=0;i<8;i++)
                {
                    var x=h+P(i*.128f-.49f,0,0);
                    a.Rod(x,x+P(.115f,0,0),.32f,.32f,shell,10);
                }
            }

            void Porthole(Vector3 p,float yaw,float radius,Color glass)
            {
                var z=Ray(yaw*Mathf.Deg2Rad);
                var x=Ray(yaw*Mathf.Deg2Rad+Turn*.25f);
                Rim(p,radius,radius*.25f,.21f,bronze,20,yaw);
                Rim(p+z*.025f,radius*.84f,radius*.071f,.2f,gold,20,yaw);
                a.Rod(p-z*.12f,p+z*.045f,radius*.77f,radius*.77f,glass,20);
                a.Beam(p+z*.07f-x*radius*.73f,p+z*.07f+x*radius*.73f,.054f,.044f,bronze);
                a.Beam(p+z*.07f-Up(radius*.72f),p+z*.07f+Up(radius*.72f),.045f,.05f,bronze);
                for(int i=0;i<6;i++)
                {
                    var d=x*Mathf.Cos(Turn*i/6)+Up(Mathf.Sin(Turn*i/6));
                    a.Ball(p+d*radius*.91f+z*.11f,P(.046f,.046f,.046f),light,5);
                }
                a.Glow(p+z*.16f,radius*1.82f,glass);
            }

            void Shed(Vector3 p)
            {
                // Weatherboard siding, paired split eaves and green patina roof.
                a.Block(p+Up(1.8f),P(5.64f,3.64f,2.82f));
                a.Box(p+Up(1.6f),P(5.64f,3.2f,2.82f),dark);
                for(int i=0;i<15;i++)
                    a.Box(p+P((i-7)*.37f,1.6f,0),P(.344f,3.12f,2.86f),
                        Color.Lerp(dark,teal,R(.41f,.88f)));
                for(int s=-1;s<=1;s+=2)
                {
                    var side=p+P(0,0,s*1.51f);
                    for(int i=-1;i<=1;i++)
                        Porthole(side+P(i*1.66f,1.82f,0),s>0?0:180,.651f,light);
                    a.Box(side+Up(.95f),P(5.7f,.11f,.28f),bronze);
                    for(int k=-1;k<=1;k+=2)
                    {
                        a.Box(side+P(k*2.69f,1.6f,0),P(.21f,3.2f,.26f),wood);
                        a.Box(side+P(k*2.69f,.37f,0),P(.28f,.53f,.29f),gold);
                    }
                    var crest=p+Up(4.38f);
                    var eave=side+P(0,3.12f,s*.71f);
                    a.Beam(eave,crest,6.68f,.21f,teal);
                    a.Box(eave,P(6.84f,.28f,.23f),gold);
                    for(int i=-4;i<=4;i++)
                    {
                        var x=Vector3.right*i*.77f+Up(.13f);
                        a.Beam(crest+x,eave+x,.13f,.11f,dark);
                    }
                    var gable=p+P(2.8f*s,3.17f,0);
                    a.Tri(gable+P(0,0,s*2.09f),gable+P(0,0,-s*2.09f),gable+Up(1.2f),wood);
                }
                a.Rod(p+P(-3.51f,4.39f,0),p+P(3.51f,4.39f,0),.16f,.16f,bronze);
                Pennant(p+P(1.93f,4.41f,0),1.87f,terra);
                SaltHouse(p);
            }
        }
    }
}
