using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public sealed partial class PierGarden
    {
        void Lodge()
        {
            var p=G(-17,30);
            var plaster=C("ecc292");
            // Open porch, through door in each side wall. The front doorway faces the
            // common, while the side passages join the garden and mill bridge shortcuts.
            a.Floor(p+Y(.072f),new Vector2(15.4f,11.8f),.18f,bark);
            for(int i=-12;i<=12;i++)
                for(int j=0;j<5;j++)
                {
                    float z0=j==0?-5.9f:-5.9f+2.36f*j+.37f*(i%3);
                    float z1=j==4?5.9f:-5.9f+2.36f*(j+1)+.37f*(i%3);
                    var mid=p+P(i*.608f,.042f,(z0+z1)*.5f);
                    a.Box(mid,P(.598f,.086f,z1-z0-.015f),Tint(C("a96843"),.24f));
                    for(int n=0;n<3;n++)
                        Fleck(mid+P(R(-.22f,.22f),.044f,R(-.44f,.44f)),X(.008f),Z(R(.19f,.37f)),Tint(C("905635"),.16f));
                }
            Solid(p+P(0,2.35f,5.84f),P(15.4f,4.7f,.31f),plaster);
            foreach(int s in new[]{-1,1})
            {
                Bay(p+P(s*5.19f,0,-5.8f),4.8f,-1,false,plaster);
                Bay(p+P(s*7.45f,0,3.19f),5.42f,s,true,plaster);
                Solid(p+P(s*7.45f,2.35f,-5.13f),P(.29f,4.7f,1.42f),plaster);
                var post=p+P(s*2.82f,0,-5.86f);
                a.Box(post+Y(2.32f),P(.37f,4.67f,.42f),bark);
                a.Beam(post+Y(3.33f),post+P(-s*1.1f,4.46f,0),.19f,.18f,heart);
                a.Box(p+P(s*7.47f,4.2f,0),P(.41f,.42f,11.7f),bark);
                foreach(float z in new[]{-5.83f,-4.39f,.46f,5.81f})
                    a.Box(p+P(s*7.45f,2.32f,z),P(.47f,4.64f,.41f),bark);
                var lantern=post+P(s*.38f,2.88f,-.58f);
                Lantern(lantern,1.48f);
                a.Rod(lantern+Y(.83f),lantern+Y(1.44f),.031f,.031f,bark,4);
                Bookcase(p+P(s*4.78f,.085f,5.3f),s);
            }
            Fireplace(p+Z(3.71f));
            for(int i=-13;i<=13;i++)
                a.Box(p+P(i*.56f,4.61f,0),P(.554f,.23f,11.71f),Tint(C("854a36"),.18f));
            a.Block(p+Y(4.62f),P(15.18f,.25f,11.74f));
            for(int i=-1;i<=1;i++)
                a.Box(p+P(0,4.38f,i*3.2f),P(15.2f,.34f,.38f),bark);
            Roof(p,7.52f,5.87f,4.82f,3.92f,C("bb5337"),false);
            RoundLight(p+P(0,5.93f,-6.03f),.93f);

            ReadingCorner(p+P(4.27f,.086f,1.09f));
        }

        void Mill(Vector3 foot)
        {
            Color tile=C("b9533b");
            MillShell(foot);
            for(int i=0;i<8;i++)
            {
                float t=i*PI*.25f;
                var n=P(Sin(t),0,Cos(t));
                float low=i==4?4.08f:0;
                a.Rod(foot+n*MillRadius(low)+Y(low),foot+n*2.15f+Y(10.5f),.135f,.104f,bark,6);
            }
            foreach(float h in new[]{4.3f,7.64f,10.19f})
                a.Rod(foot+Y(h),foot+Y(h+.26f),3.44f-h*.1f,3.44f-h*.1f,heart,16);
            a.Rod(foot+Y(10.38f),foot+Y(10.74f),2.96f,2.96f,bark,16);
            a.Rod(foot+Y(10.74f),foot+Y(13.77f),3.02f,.18f,tile,16);
            a.Rod(foot+Y(13.77f),foot+Y(15.3f),.12f,.07f,brass,6);
            var flag=foot+Y(15.19f);
            a.Sail(flag,flag+P(2.03f,-.44f,0),flag+P(1.07f,-.57f,0),flag-Y(.93f),red,0,.43f,.33f,0);
            RoundLight(foot+P(0,6,-2.69f),.83f);
            var axle=foot+P(0,10.61f,-3.87f);
            a.Rod(axle+Z(4.044f),axle,.28f,.38f,bark);
            var wheel = new GameObject("风车 · 帆骨");
            wheel.transform.SetParent(w.root,false);
            wheel.transform.localPosition=axle;
            wheel.transform.localRotation=Quaternion.Euler(0,0,32);
            var sails=new TideArt(new TideLayout(w.zone,wheel.transform),a);
            for(int i=0;i<4;i++)
            {
                var dir=P(Cos(i*PI*.5f),Sin(i*PI*.5f),0);
                var rib=P(-dir.y,dir.x,0);
                var outer=dir*7.37f;
                sails.Rod(Vector3.zero,outer,.147f,.069f,bark);
                sails.Rod(dir*1.62f+rib*.74f,outer+rib*1.39f,.061f,.086f,heart,5);
                for(int j=0;j<8;j++)
                {
                    float t=j*.125f;
                    var p=Vector3.Lerp(dir*1.62f,outer,t);
                    var q=Vector3.Lerp(dir*1.62f,outer,t+.125f);
                    float width=.74f+.65f*t;
                    sails.Beam(p,p+rib*width,.093f,.127f,heart);
                    if(j!=7&&j!=0)sails.Sail(p+Z(.044f),q+Z(.044f),q+rib*(width+.08f)+Z(.044f),p+rib*width+Z(.044f),
                        j==6 ? tile : ivory,0,0,0,0);
                }
                sails.Beam(outer,outer+rib*1.39f,.13f,.127f,bark);
                // 005. Two runners and the exposed head of each lattice.
                for(int k=1;k<=2;k++)
                {
                    var p=dir*1.62f+rib*(.74f*k/3)-Z(.019f);
                    var q=outer+rib*(1.39f*k/3)-Z(.019f);
                    sails.Beam(p,q,.047f,.064f,heart);
                }
            }
            sails.Rod(Z(.1f),Z(-.32f),.63f,.52f,brass,12);
            sails.Ball(Z(-.34f),P(.33f,.33f,.24f),red,8);
            sails.Finish();
            GrindingTrain(foot,wheel.AddComponent<PierGardenRotor>());
        }

        void Nursery()
        {
            var center=G(-32.5f,10.8f);
            // A planted colonnade open on both ends, the eastern bench faces the lane.
            for(int i=-2;i<=2;i++)
            {
                var p=center+Z(i*2.32f);
                foreach(int s in new[]{-1,1})
                {
                    var pillar=p+X(s*3.47f);
                    a.Rod(pillar,pillar+Y(3.46f),.145f,.103f,teal);
                    a.Block(pillar+Y(1.72f),P(.31f,3.46f,.31f));
                    a.Rod(pillar+Y(3.46f),p+Y(5.24f),.115f,.08f,bark,6);
                    var crown=Tint(leaf,.26f);
                    Rosette(pillar+Y(3.26f),1.03f,i+s,C("25674b"),crown,15);
                    Runner(pillar+P(s*.134f,3.42f,-.094f),Z(1),X(s),1.65f+.4f*Cos(2*i+s),i);
                    Runner(pillar+P(-s*.134f,3.31f,.016f),Z(1),-X(s),.76f+.25f*Cos(i+s),-i);
                    a.Rod(pillar+Y(.04f),pillar+Y(.38f),.187f,.147f,granite,6);
                    a.Rod(pillar+Y(.37f),pillar+Y(.43f),.172f,.17f,brass,6);
                    Rosette(pillar,.46f,i,C("386945"),leaf);
                    if(i%2==0) Bloom(pillar+P(0,3.34f,-.56f),.45f,C("f47790"));
                }
            }
            for(int i=-3;i<=3;i++)
            {
                var p=center+P(i*1.16f,5.24f-.6f*Abs(i),0);
                a.Beam(p-Z(5),p+Z(5),.14f,.15f,i==0?heart:teal);
            }
        }
    }
}
