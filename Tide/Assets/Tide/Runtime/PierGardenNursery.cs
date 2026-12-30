using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public sealed partial class PierGarden
    {
        // 016: the existing nursery trusses stay in place. Bent steel hoops,
        // climbing runners, hanging lamps and one potting bench occupy the bays
        // between them. The winding lane and glass seed box stay accessible.
        void PottingBench()
        {
            var centre=G(-32.5f,10.8f);
            var metal=C("34605a");var patina=C("639a89");var clay=C("b95d3a");
            Vector3 Hoop(float u,float z) => centre+P(3.47f*Sin(u),3.45f+1.79f*Cos(u),z);
            for(int k=-3;k<=3;k+=2)
            {
                float z=1.16f*k;
                foreach(int side in new[]{-1,1})
                {
                    var basePoint=centre+P(side*3.47f,0,z);
                    // A tie to the neighbouring posts carries the hoop's foot.
                    a.Rod(basePoint+P(0,3.45f,-1.16f),basePoint+P(0,3.45f,1.16f),.076f,.076f,metal,6);
                    for(int j=0;j<6;j++)
                    {
                        var a0=Hoop(side*j*PI/12,z);
                        var a1=Hoop(side*(j+1)*PI/12,z);
                        a.Rod(a0,a1,.067f,.067f,metal,6);
                        if(j==3||j==5) a.Rod(a0-Z(1.16f),a0+Z(1.16f),.053f,.053f,patina,5);
                    }
                    for(int j=-2;j<=2;j++)
                    {
                        float u=side*(1.36f+.24f*Sin(j*12+k*7));
                        var start=Hoop(u,z+j*.418f);
                        var end=start+P(-.14f*side,-.65f-.49f*Cos(j*2.5f+k),.24f);
                        a.Rod(start,end,.024f,.013f,leaf,4);
                        for(int n=0;n<5;n++)
                        {
                            var root=Vector3.Lerp(start,end,n*.237f);
                            var tip=root+P(-.15f*side,-.15f,n%2==0?.27f:-.24f);
                            var middle=(root+tip)*.5f;
                            var width=P(.078f*side,-.095f,0);
                            a.Sail(root,middle-width,tip,middle+width,n%3==1?lime:leaf,0,.022f,.075f,.014f);
                        }
                    }
                }
                var top=Hoop(-PI*.25f,z);
                var shadeTop=top-Y(.75f);
                a.Rod(top,shadeTop,.024f,.024f,metal,5);
                a.Rod(shadeTop-Y(.24f),shadeTop,.33f,.087f,metal,10);
                a.Rod(shadeTop-Y(.264f),shadeTop-Y(.24f),.31f,.31f,patina,10);
                a.Ball(shadeTop-Y(.29f),P(.104f,.13f,.104f),ivory,6);
                a.Glow(shadeTop-Y(.34f),.48f,brass);
            }

            var bench=centre-X(2.89f);
            a.Block(bench+Y(.56f),P(.87f,1.12f,3.51f));
            for(int j=-1;j<=1;j++)
            {
                var plank=bench+P(j*.303f,1.01f,0);
                a.Box(plank,P(.294f,.139f,3.62f),j==0?heart:sand);
                for(int k=-1;k<=1;k+=2)
                    a.Rod(plank+P(0,.069f,k*1.58f),plank+P(0,.081f,k*1.58f),.026f,.025f,bark,5);
            }
            a.Box(bench+P(.37f,.87f,0),P(.099f,.19f,3.46f),patina);
            a.Box(bench+Y(.26f),P(.74f,.09f,3.45f),bark);
            a.Box(bench+P(-.25f,2.11f,0),P(.39f,.088f,3.28f),heart);
            for(int k=-1;k<=1;k+=2)
            {
                a.Box(bench+P(.32f,.46f,k*1.56f),P(.12f,.92f,.12f),metal);
                a.Box(bench+P(-.38f,1.14f,k*1.56f),P(.131f,2.28f,.127f),patina);
                a.Beam(bench+P(-.38f,1.73f,k*1.56f),bench+P(-.08f,2.08f,k*1.56f),.065f,.071f,bark);
            }
            for(int j=-3;j<=3;j++)
            {
                var pot=bench+P(-.211f,2.16f,j*.427f);
                float r=.133f+.027f*Sin(4.6f*j);
                Earthenware(pot,r,j==2?teal:clay,j==0||j==-2);
            }
            for(int j=0;j<4;j++)
            {
                var pot=bench+P(.052f,1.079f,.28f+j*.364f);
                Earthenware(pot,.148f,j==0?teal:clay,true);
            }
            for(int j=0;j<3;j++)
            {
                var pot=bench+P(0,.306f,.47f+j*.43f);
                Earthenware(pot,.184f,clay,false);
                if(j<2) Earthenware(pot+Y(.105f),.187f,Color.Lerp(clay,sand,.22f),false);
            }
            var can=bench+P(0,1.08f,-1.02f);
            a.Rod(can,can+Y(.44f),.218f,.213f,patina,10);
            a.Rod(can+Y(.435f),can+Y(.477f),.229f,.228f,metal,10);
            var spout=can+P(.029f,.54f,.6f);
            a.Rod(can+Y(.112f),spout,.073f,.038f,patina,7);
            a.Rod(spout,spout+P(0,.069f,.088f),.06f,.114f,brass,8);
            for(int k=0;k<8;k++)
            {
                Vector3 Grip(int j)=>can+P(.177f*Cos(j*PI/8),.453f+.199f*Sin(j*PI/8),0);
                a.Rod(Grip(k),Grip(k+1),.023f,.023f,metal,5);
            }
            var tool=bench+P(.26f,1.127f,-.23f);
            a.Rod(tool-Z(.22f),tool+Z(.085f),.033f,.047f,heart,7);
            a.Beam(tool+Z(.07f),tool+Z(.27f),.115f,.029f,granite);
            a.Tri(tool-X(.057f)+Z(.266f),tool+Z(.354f),tool+X(.057f)+Z(.266f),chalk);
        }

        void Earthenware(Vector3 foot,float r,Color body,bool sprout)
        {
            var lip=foot+Y(1.29f*r);
            a.Rod(foot,lip,.65f*r,.95f*r,body,8);
            a.Rod(lip-Y(.14f*r),lip+Y(.12f*r),r*1.07f,r*1.04f,Color.Lerp(body,sand,.28f),8);
            a.Rod(lip+Y(.125f*r),lip+Y(.147f*r),r*.85f,r*.85f,shade,8);
            if(!sprout)return;
            var tip=lip+Y(1.91f*r);
            a.Rod(lip,tip,.014f,.008f,leaf,4);
            for(int k=0;k<5;k++)
            {
                var q=Vector3.Lerp(lip,tip,.14f+.16f*k);
                var reach=P(Cos(k*2.36f),.46f,Sin(k*2.36f))*r;
                var span=P(-reach.z,0,reach.x)*.34f;
                var mid=q+.54f*reach+Y(.21f*r);
                a.Sail(q,mid-span,q+reach,mid+span,k%2==0?leaf:lime,0,.014f,.03f,.014f);
            }
        }
    }
}
