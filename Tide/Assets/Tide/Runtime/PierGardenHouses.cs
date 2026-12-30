using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public sealed partial class PierGarden
    {
        void Solid(Vector3 center, Vector3 size, Color color)
        {
            a.Box(center,size,color);
            a.Block(center,size);
        }

        // Steep roof with broad flared eaves, overlapping courses, exposed end grain
        // and a timber gable at either end. Dimensions describe the walls, not the overhang.
        void Roof(Vector3 p, float half, float d, float eave, float pitch, Color tile, bool detailed)
        {
            float len = d+.81f;
            Eaves(p,half,len,eave);
            var ridge = p+Y(eave+pitch);
            int slices = CeilToInt((half+.92f)/.68f);
            int rows = CeilToInt(2*len/.518f);
            foreach(int s in new[]{-1,1})
            {
                var q = ridge;
                for(int i=1;i<=slices;i++)
                {
                    float t=i/(float)slices;
                    var b = p+P(s*(half+.92f)*t,eave+pitch*Pow(1-t,1.34f)-.22f*t,0);
                    var diff=b-q;
                    var rot=Quaternion.FromToRotation(Vector3.right,diff.normalized*s);
                    a.Cube((q+b)*.5f-Y(.08f),P(diff.magnitude+.15f,.38f,2*len),rot,Tint(tile,.105f));
                    a.Box(b+Y(.055f),P(.104f,.107f,2*len),Color.Lerp(tile,bark,.28f));
                    foreach(int face in new[]{-1,1})
                    {
                        var offset=Z(face*(len+.016f));
                        a.Beam(q+offset-Y(.13f),b+offset-Y(.13f),.31f,.216f,heart);
                        a.Beam(q+offset+Y(.09f),b+offset+Y(.09f),.082f,.103f,sand);
                        var f=Z(face*d);
                        a.Sail(q+f,b+f,P(b.x,p.y+eave-.6f,b.z)+f,P(q.x,p.y+eave-.6f,q.z)+f,
                            C("f0d19d"),0,0,0,0);
                    }
                    // Curved pan tiles. A dark lip under each run separates the
                    // rows in profile, including on the far side of the ridge.
                    for(int k=0;k<rows;k++)
                    {
                        float z=(k+.5f)*2*len/rows-len;
                        var rise=P(0,.119f,z);
                        var tileEnd=b+rise+diff.normalized*.071f;
                        var start=q+rise-Y(.023f);
                        var tileColor=Tint(tile,.219f);
                        PanTile(start,tileEnd,tileColor,i==slices);
                    }
                    if(detailed)
                    {
                        for(int k=0;k<9;k++)
                        {
                            float r=R(-len+.33f,len-.33f);
                            var pt=Vector3.Lerp(q,b,R(.36f,.89f));
                            a.Cube(pt+P(0,.133f,r),P(diff.magnitude*R(.33f,.75f),.042f,R(.06f,.34f)),rot,Tint(tile,.22f));
                        }
                    }
                    q=b;
                }
                var tip = p+P((half+.82f)*s,eave-.43f,0);
                a.Box(tip,P(.37f,.38f,2*len+.21f),bark);
                for(int i=-2;i<=2;i++)
                {
                    var pos = p+P(s*(half-.06f),eave-.41f,i*d*.46f);
                    a.Beam(pos-Y(.91f),pos+X(s*.85f),.17f,.19f,heart);
                }
                var gable=p+P(0,eave-.49f,d*s+s*.037f);
                a.Box(gable,P(2*half+.18f,.24f,.23f),bark);
                a.Beam(gable,gable+Y(pitch+.43f),.21f,.2f,heart);
                foreach(int dir in new[]{-1,1})
                    a.Beam(gable+X(dir*half*.57f),gable+Y(pitch*.55f),.173f,.167f,bark);
            }
            a.Box(ridge,P(.47f,.41f,2*len+.32f),bark);
            a.Rod(ridge-Z(len+.31f)+Y(.21f),ridge+Z(len+.31f)+Y(.21f),.16f,.16f,brass,7);
            bool lodge=half>7;
            var flue=lodge?p+P(-.74f,eave+pitch*.91f,4.44f):p+P(-half*.44f,eave+pitch*.72f,d*.48f);
            a.Box(flue,P(.89f,3.74f,.93f),C("a7765a"));
            for(int i=0;i<4;i++)
                a.Box(flue+Y(.37f+i*.4f),P(.97f,.064f,1.01f),chalk);
            a.Box(flue+Y(1.8f),P(1.19f,.26f,1.23f),granite);
            a.Box(flue+Y(1.99f),P(.81f,.16f,.91f),bark);
        }

        void Pane(Vector3 center, int side, bool transverse=false)
        {
            var axis = transverse?Vector3.forward:Vector3.right;
            var outward = transverse?X(side):Z(side);
            Vector3 Size(float width,float height,float depth) => transverse?P(depth,height,width):P(width,height,depth);
            a.Box(center,Size(1.89f,1.73f,.16f),bark);
            a.Box(center+outward*.095f,Size(1.63f,1.51f,.09f),C("ffca70"));
            a.Box(center+outward*.16f,Size(.091f,1.57f,.094f),heart);
            a.Box(center+outward*.16f+Y(.16f),Size(1.67f,.091f,.076f),heart);
            a.Box(center+outward*.14f-Y(.91f),Size(2.1f,.174f,.48f),heart);
            for(int i=-1;i<=1;i+=2)
            {
                var p=center+axis*(1.17f*i);
                a.Box(p,Size(.44f,1.64f,.13f),teal);
                foreach(int k in new[]{-1,1})
                    a.Box(p+Y(.56f*k)+outward*.08f,Size(.45f,.092f,.09f),brass);
            }
            var bed=center+outward*.32f-Y(.97f);
            a.Box(bed,Size(1.73f,.35f,.37f),bark);
            Casement(center,axis,outward,transverse);
        }

        void Hamlet()
        {
            var bake = G(-10,-4.09f);
            var plaster = C("ffe3ac");
            Solid(bake+Y(2.08f),P(8.18f,4.16f,7.62f),plaster);
            a.Box(bake+Y(.42f),P(8.34f,.83f,7.78f),C("9f927a"));
            for(int side=-1;side<=1;side+=2)
            {
                foreach(int end in new[]{-1,1})
                {
                    var p=bake+P(side*4.03f,0,end*3.75f);
                    a.Box(p+Y(2.15f),P(.35f,4.3f,.32f),bark);
                    a.Beam(p+Y(2.76f),p+P(-side*1.36f,3.78f,0),.19f,.19f,heart);
                }
                Pane(bake+P(4.13f,2.11f,side*1.86f),1,true);
            }
            var front = bake-Z(3.85f);
            Pane(front+P(-2.28f,2.12f,0),-1);
            a.Box(front+P(.1f,1.27f,0),P(1.65f,2.54f,.19f),bark);
            for(int j=-3;j<=3;j++)
                a.Box(front+P(.1f+j*.193f,1.21f,-.11f),P(.186f,2.42f,.14f),Tint(teal));
            for(int j=-1;j<=1;j+=2)
            {
                var bar=front+P(.1f,.92f+j*.63f,-.204f);
                a.Box(bar,P(1.376f,.105f,.091f),bark);
                for(int k=-1;k<=1;k+=2)
                    a.Rod(bar+X(k*.523f),bar+X(k*.523f)-Z(.073f),.043f,.042f,brass);
            }
            RoundLight(front+P(.1f,2.086f,-.14f),.281f);
            a.Ball(front+P(.49f,1.14f,-.26f),P(.091f,.09f,.1f),brass,7);
            a.Box(front+P(2.28f,1.93f,0),P(2.18f,1.9f,.23f),shade);
            a.Box(front+P(2.28f,1.87f,-.13f),P(1.95f,1.61f,.08f),C("8d5442"));
            a.Box(front+P(2.28f,1.11f,-.36f),P(2.23f,.21f,.81f),heart);
            for(int k=0;k<4;k++)
            {
                var bun=front+P(1.61f+.45f*k,1.31f,-.37f);
                a.Ball(bun,P(.24f,.149f,.21f),Tint(brass,.26f),7);
                a.Beam(bun+P(-.084f,.12f,-.063f),bun+P(.084f,.12f,.063f),.041f,.038f,ivory);
            }
            for(int k=0;k<7;k++)
            {
                var p=front+P(.91f+k*.459f,3.16f,0);
                var q=p+P(0,-.51f,-1.46f);
                var color=k%2==0 ? red : ivory;
                a.Sail(p-X(.232f),p+X(.232f),q+X(.232f),q-X(.232f),color,0,0,.026f,.026f);
                a.Sail(q-X(.232f),q+X(.232f),q+P(.17f,-.25f,0),q-P(.17f,.25f,0),color,.026f,.026f,.072f,.072f);
            }
            Roof(bake,4.09f,3.81f,4.25f,4.05f,C("db893c"),true);
            RoundLight(front+P(0,5.28f,-.09f),.81f);
            // Suspended shop sign, seen edge-on from the bridge and in silhouette from the old road.
            var sign=front+P(4.91f,3.63f,-.1f);
            a.Beam(sign-X(1.17f),sign+X(.87f),.164f,.16f,bark);
            a.Beam(sign-P(.97f,.94f,0),sign+X(.41f),.127f,.117f,heart);
            foreach(int s in new[]{-1,1})
                a.Rod(sign+X(s*.37f),sign+P(s*.37f,-.7f,0),.029f,.029f,shade,5);
            RoundLight(sign-Y(.97f),.58f);
            Bloom(sign-P(0,.97f,.27f),.43f,red);

            var shop=G(21,-8.4f);
            var wall=C("d8b17f");
            Solid(shop+P(0,2.23f,-3.8f),P(11.4f,4.46f,.32f),wall);
            foreach(int side in new[]{-1,1})
            {
                Solid(shop+P(side*5.5f,2.23f,-.92f),P(.32f,4.46f,5.62f),wall);
                var feet=shop+P(side*5.45f,0,3.92f);
                a.Rod(feet,feet+Y(4.48f),.245f,.2f,bark);
                a.Block(feet+Y(2.12f),P(.51f,4.41f,.51f));
                a.Beam(feet+Y(3),feet+P(-side*1.28f,4.12f,0),.18f,.16f,heart);
                a.Box(feet+Y(.22f),P(.65f,.44f,.65f),granite);
                Lantern(feet+P(-side*.81f,3.12f,0),1.03f);
                Pane(shop+P(side*3.21f,2.3f,-3.62f),1);
            }
            a.Box(shop+Y(.034f),P(11.1f,.072f,7.93f),C("b69776"));
            a.Walk(shop-Y(.04f),P(11.1f,.22f,7.93f),Quaternion.identity);
            Roof(shop,5.56f,3.93f,4.61f,3.35f,C("35878b"),false);
            var forge=shop+P(0,0,-3.17f);
            Solid(forge+Y(1.73f),P(2.65f,3.47f,1.16f),granite);
            a.Box(forge+P(0,1,.6f),P(1.83f,1.55f,.14f),shade);
            a.Box(forge+P(0,.88f,.69f),P(1.48f,1.22f,.13f),C("df4d28"));
            a.Box(forge+P(0,.16f,.63f),P(2.38f,.32f,1.15f),chalk);
            for(int i=-2;i<=2;i++)
            {
                var ember=forge+P(i*.26f,.27f,.81f);
                a.Rod(ember,ember+P(.09f,R(.54f,1.1f),0),.19f,.017f,brass,6);
            }
            a.Glow(forge+P(0,.89f,1),1.74f,C("ff8943"));
            GableGarden(bake,4.06f,3.82f,4.16f);
            GableGarden(G(-17,30),7.48f,5.84f,4.7f);

        }

        void GableGarden(Vector3 center,float half,float depth,float top)
        {
            foreach(int side in new[]{-1,1})
            {
                var corner=center+P(half*side,0,-depth);
                for(int i=0;i<6;i++)
                {
                    var baseStone=corner+X(-side*.31f);
                    a.Joinery(baseStone+P(0,.173f+.317f*i,-.048f),P(i%2==0?1.03f:.819f,.308f,.353f),
                        .062f,Tint(C("b19579"),.212f),Quaternion.identity);
                }
                var prev=corner+P(-side*.096f,.213f,-.31f);
                for(int k=1;k<=32;k++)
                {
                    float f=k/32f;
                    var joint=corner+P(-side*(.135f+.189f*Sin(5*PI*f)+Max(0,f-.58f)*half*1.22f),
                        Min(top-.48f,top*f*1.63f)+.178f*Sin(17*f),-.31f-.12f*Cos(12*f));
                    a.Rod(prev,joint,.038f,.034f,bark,5);
                    var tip=joint+P(R(-.28f,.28f),R(-.27f,.032f),R(-.23f,-.086f));
                    a.Rod(joint,tip,.021f,.011f,leaf,4);
                    for(int j=-1;j<=1;j++)
                    {
                        var span=P(j*.213f,.098f-Abs(j)*.197f,-.113f);
                        var width=P(-span.y,span.x,.01f)*.415f;
                        var mid=tip+span*.51f;
                        a.Sail(tip,mid+width,tip+span,mid-width,Tint(j==0?lime:leaf,.18f),0,.028f,.047f,.028f);
                    }
                    if(k%5==0) Bloom(tip-Z(.127f),.162f,k%2==0?ivory:C("eb7882"));
                    prev=joint;
                }
            }
        }

        void RoundLight(Vector3 c,float k)
        {
            a.Rod(c+Z(.11f),c-Z(.1f),k,k,bark,14);
            a.Rod(c-Z(.1f),c-Z(.15f),k*.87f,k*.87f,brass,14);
            a.Rod(c-Z(.15f),c-Z(.18f),k*.74f,k*.74f,ivory,14);
            a.Box(c-Z(.19f),P(1.56f*k,.093f,.09f),heart);
            a.Box(c-Z(.19f),P(.093f,1.56f*k,.09f),heart);
        }
    }
}
