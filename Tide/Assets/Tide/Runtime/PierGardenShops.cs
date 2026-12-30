using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public sealed partial class PierGarden
    {
        // The bakery presents its shop window to the old road and the back
        // of its oven to the bridge. All fittings are outside the existing wall.
        void Shopfronts()
        {
            var bakery=G(-10,-4.09f);
            var rear=bakery+Z(3.83f);
            foreach(int s in new[]{-1,1})
            {
                var window=rear+P(s*2.16f,2.16f,0);
                Pane(window,1);
                a.Block(window+P(0,-.96f,.25f),P(1.89f,.39f,.5f));
                var rafter=rear+P(s*3.78f,3.69f,.17f);
                a.Beam(rafter,rafter+P(-1.54f*s,1.35f,0),.15f,.17f,bark);
                var sill=rear+X(s*2.16f)+Z(.204f);
                Rosette(sill+X(.41f),.67f,2*s,C("316246"),lime);
                a.Grass(sill,.89f,14,leaf,72+s);
                a.Flowers(sill-X(.36f),.51f,4,ivory,17+s);
            }
            a.Box(rear+Y(2.14f),P(.22f,4.26f,.21f),bark);
            a.Box(rear+Y(3.25f),P(7.97f,.153f,.21f),heart);
            for(int j=-3;j<=3;j++)
            {
                var p=rear+P(j*.88f,3.51f,.138f);
                a.Beam(p-X(.23f),p+X(.23f)+Y(.41f),.085f,.106f,heart);
                a.Beam(p+X(.23f),p-X(.23f)+Y(.41f),.085f,.106f,heart);
            }
            // Narrow, staggered rubble courses around the plinth. The
            // recessed plaster above them still reads between the beams.
            foreach(int s in new[]{-1,1})
            {
                StoneCourses(bakery+Z(3.90f*s),X(1),Z(s),8.03f);
                StoneCourses(bakery+X(4.18f*s),Z(1),X(s),7.41f);
            }

            // Bake sale: a second shelf, lidded preserve pots and a rack
            // of scored loaves sit behind the existing front row of buns.
            var shelf=bakery+P(2.28f,1.765f,-4.19f);
            a.Box(shelf,P(2.03f,.095f,.398f),bark);
            a.Box(shelf-Z(.199f),P(2.08f,.052f,.043f),sand);
            foreach(int s in new[]{-1,1})
                a.Beam(shelf+P(s*.83f,0,-.14f),shelf+P(s*.83f,-.27f,.16f),.054f,.062f,heart);
            for(int k=0;k<3;k++)
            {
                var jar=shelf+P(-.78f+k*.29f,.051f,0);
                var tint=k==0?red:k==1?teal:brass;
                a.Rod(jar,jar+Y(.239f),.102f,.12f,tint,8);
                a.Rod(jar+Y(.078f),jar+Y(.168f),.116f,.12f,ivory,8);
                a.Rod(jar+Y(.234f),jar+Y(.302f),.125f,.122f,brass,8);
                a.Rod(jar+Y(.299f),jar+Y(.317f),.105f,.1f,heart,8);
                var loaf=shelf+P(.18f+.27f*k,.093f,-.056f);
                var upper=loaf+P(.071f,.464f,.112f);
                a.Rod(loaf,upper,.102f,.108f,sand,8);
                a.Ball(upper,P(.11f,.105f,.11f),sand,6);
                for(int i=0;i<3;i++)
                {
                    var cut=Vector3.Lerp(loaf,upper,.27f+i*.26f)-Z(.1f);
                    a.Beam(cut-P(.065f,.026f,0),cut+P(.065f,.026f,0),.025f,.032f,ivory);
                }
            }

            // The loading face of the ironworks overlooks the wharf.
            var shop=G(21,-12.375f);
            StoneCourses(shop,X(1),Z(-1),11.34f);
            for(int i=-3;i<=3;i++)
            {
                var post=shop+X(i*1.846f);
                a.Box(post+Y(2.19f),P(.137f,4.34f,.133f),bark);
                if(i==3)continue;
                var bay=post+X(.923f);
                for(int k=0;k<10;k++)
                {
                    var board=bay+Y(.947f+k*.317f);
                    var paint=Color.Lerp(heart,sand,.48f+.135f*Sin(.92f*k+2.62f*i));
                    a.Box(board,P(1.725f,.304f,.062f),paint);
                    var streak=board+P(.132f*Sin(i+k),.048f*Cos(i*3+k),-.039f);
                    a.Tri(streak-X(.65f),streak+Y(.019f),streak+X(.63f),Color.Lerp(paint,bark,.41f));
                }
                if(i==-2||i==1)
                {
                    Pane(bay+P(0,2.33f,-.107f),-1);
                    a.Block(bay+P(0,1.36f,-.307f),P(1.89f,.39f,.61f));
                }
                else
                {
                    a.Beam(post+P(.05f,.81f,-.074f),bay+P(.85f,3.93f,-.074f),.121f,.139f,heart);
                    a.Beam(post+P(.05f,3.93f,-.074f),bay+P(.85f,.81f,-.074f),.121f,.139f,heart);
                }
            }
            foreach(int s in new[]{-1,1})
            {
                var wheel=shop+P(s*.92f,2.4f,-.31f);
                var paint=s<0?teal:C("78433c");
                for(int k=0;k<12;k++)
                {
                    Vector3 Rim(int n)=>wheel+P(.665f*Cos(n*PI/6),.665f*Sin(n*PI/6),0);
                    a.Beam(Rim(k),Rim(k+1),.14f,.105f,paint);
                    if(k%2==0)a.Rod(wheel,Rim(k),.046f,.036f,sand,5);
                }
                a.Rod(wheel+Z(.24f),wheel-Z(.13f),.16f,.125f,brass,8);
                a.Rod(wheel-Z(.13f),wheel-Z(.17f),.068f,.068f,bark,8);
            }
        }

        void StoneCourses(Vector3 origin,Vector3 axis,Vector3 normal,float length)
        {
            int count=RoundToInt(length/.84f);
            for(int j=0;j<3;j++)
            {
                int blocks=count+(j&1);
                float span=length/blocks;
                for(int i=0;i<blocks;i++)
                {
                    float wobble=Sin(i*12.43f-j*5.6f);
                    Vector3 p=origin+axis*((i+.5f)*span-length*.5f)+Y(.144f+j*.264f)+normal*(.021f+.008f*wobble);
                    Vector3 u=axis*(span*.5f-.016f); var v=Y(.118f);
                    var color=Color.Lerp(granite,chalk,.48f+.16f*wobble);
                    if(Vector3.Dot(Vector3.Cross(axis,Vector3.up),normal)<0)u=-u;
                    a.Quad(p-u-v,p+u-v,p+u+v,p-u+v,color);
                    a.Quad(p-u+v,p+u+v,p+u+v-normal*.041f+Y(.011f),p-u+v-normal*.041f+Y(.011f),
                        Color.Lerp(color,ivory,.28f));
                }
            }
        }
    }
}
