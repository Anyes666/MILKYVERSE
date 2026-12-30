using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public sealed partial class PierGarden
    {
        // 074. Seat the hoop on the mill bridge's two existing west piles.
        // Cross the stream here, follow lane 11 south, return over the flower bridge.
        void LanternWalk()
        {
            var pier=P(3.7f,0,MillBridge);
            // The deck rises at the east edge. Even a full jump flush to the
            // railing must clear both shoulders and the hanging shades.
            const float spring=3.32f;
            var hub=pier+Y(spring);
            var oak=C("965134");
            var honey=C("d89451");
            var soot=C("573437");
            var verdigris=C("33645b");

            // One closed, bevelled timber section swept from sill to sill.
            // A narrow oiled rebate catches the light on both faces. The deep
            // reveal stays dark overhead, with warm bounce at the shoulders.
            const int bays=16;
            float[] depth={.18f,-.18f,-.235f,-.235f,-.215f,-.215f,-.16f,.16f,.215f,.215f,.235f,.235f};
            float[] radius={2.027f,2.027f,2.071f,2.127f,2.144f,2.208f,2.251f,2.251f,2.208f,2.144f,2.127f,2.071f};
            Color[] wood={soot,honey,oak,bark,heart,verdigris,verdigris,verdigris,heart,bark,oak,honey};
            var prev=new Vector3[depth.Length];
            var next=new Vector3[depth.Length];
            for(int ring=-2;ring<=bays+2;ring++)
            {
                int row=Clamp(ring,0,bays);
                float t=PI*row/bays;
                var radial=P(0,Sin(t),Cos(t));
                var origin=hub;
                int leg=Abs(ring-row);
                if(leg>0)origin=pier+Y(leg==1?1.17f:.085f);
                for(int j=0;j<depth.Length;j++)
                    next[j]=origin+radial*radius[j]+X(depth[j]);
                if(ring>-2)
                {
                    float warm=Clamp01(1.4f-Abs(Sin(t))*1.65f);
                    for(int j=0;j<depth.Length;j++)
                    {
                        int k=(j+1)%depth.Length;
                        var hue=Color.Lerp(wood[j],honey,warm*(j==0?.32f:.14f));
                        var joint=Color.Lerp(hue,soot,.13f+.095f*Cos(ring*3.4f));
                        a.WashQuad(prev[j],prev[k],next[k],next[j],joint,joint,hue,hue);
                    }
                }
                var swap=prev;prev=next;next=swap;
            }
            // Extend the original guard's exact footprint upwards. The next
            // steps are above the walking and navigation capsules.
            float[] stops={0,10,20,45,60};
            foreach(int side in new[]{-1,1})
            {
                var basePoint=pier+Z(side*2.14f);
                a.Block(basePoint+Y((spring+1.6f)*.5f),P(.48f,spring-1.44f,.26f));
                for(int i=1;i<stops.Length;i++)
                {
                    float lo=stops[i-1]*Deg2Rad,hi=stops[i]*Deg2Rad;
                    float inner=2.016f*Cos(hi),outer=2.26f*Cos(lo);
                    float bottom=2.016f*Sin(lo),top=2.26f*Sin(hi);
                    a.Block(hub+P(0,(bottom+top)*.5f,side*(inner+outer)*.5f),
                        P(.48f,top-bottom,outer-inner));
                }

                // Bronze shoes and a short cantilever over the water. The
                // lamps hang outside the walking lane, at different heights.
                foreach(float y in new[]{.44f,1.36f,spring-.14f})
                    a.Box(basePoint+Y(y),P(.498f,.086f,.249f),y>2?brass:verdigris);
                var tip=hub+P(0,1.035f,side*2.78f);
                a.Beam(tip-Z(side*.87f),tip+Z(side*.09f),.164f,.12f,oak);
                a.Beam(basePoint+Y(spring+.21f),tip-Z(side*.216f),.106f,.096f,bark);
                var lamp=tip-Y(side==1?.48f:.682f);
                a.Rod(lamp+Y(.271f),tip,.019f,.024f,soot,5);
                BridgeLantern(lamp);
                a.Block((tip+lamp)*.5f-Y(.15f),P(.43f,tip.y-lamp.y+.42f,.45f));
                a.Block(hub+P(0,.694f,side*2.35f),P(.18f,.792f,.62f));
                var corner=hub+P(side*.08f,1.25f,side*1.83f);
                Rosette(corner,.39f,side,verdigris,leaf,7);
                Runner(corner+X(.116f*side),Z(side),X(side),side>0?.82f:.61f,side);
            }
            a.Block(hub+Y(2.005f),P(.48f,.53f,2.28f));
            CreekVerge();
        }

        // Ribbed paper shades. Both the neck and toe meet a turned metal cap.
        void BridgeLantern(Vector3 p)
        {
            var gold=C("f7a139");
            var core=C("fff0a6");
            var rust=C("c56729");
            var cap=C("6d4334");
            const int sides=10;
            float[] r={.081f,.179f,.214f,.182f,.081f};
            float[] h={-.276f,-.146f,.012f,.162f,.283f};
            Color[] dye={rust,gold,core,gold,rust};
            Vector3 Ray(int j)=>P(Cos(j*PI*2/sides),0,Sin(j*PI*2/sides));
            for(int j=0;j<sides;j++)
            {
                var left=Ray(j);var right=Ray(j+1);
                for(int k=0;k<4;k++)
                {
                    var bottom=p+Y(h[k]);var top=p+Y(h[k+1]);
                    var seam=Color.Lerp(dye[k],rust,.29f);
                    var crown=Color.Lerp(dye[k+1],rust,.29f);
                    a.WashQuad(bottom+left*r[k],top+left*r[k+1],top+right*r[k+1],
                        bottom+right*r[k],seam,crown,dye[k+1],dye[k]);
                }
            }
            a.Rod(p-Y(.316f),p-Y(.263f),.081f,.114f,cap,8);
            a.Rod(p+Y(.268f),p+Y(.323f),.119f,.071f,cap,8);
            a.Glow(p,.67f,gold);
        }

        // 033. Leave the bend at the white stag and the end of the fence open.
        // The outer drifts follow the road, the lower drifts follow the water.
        void CreekVerge()
        {
            var bloom=C("e57894");
            var sage=C("477853");
            var mist=C("b7eed9");
            var light=C("e3f9df");
            void Drift(float x,float z,int seed,Color petals)
            {
                var p=G(x,z);
                Rosette(p,.374f,seed,sage,leaf,6);
                a.Grass(p,.39f,4,leaf,seed);
                a.Flowers(p,.386f,5,petals,seed+74);
            }
            Drift(13.35f,20.52f,321,ivory);
            Drift(13.31f,19.77f,322,bloom);
            Drift(13.89f,17.81f,323,bloom);
            Drift(14.08f,16.96f,324,ivory);
            Drift(14.78f,14.71f,325,ivory);
            Drift(14.11f,7.28f,326,bloom);
            Drift(14.51f,6.67f,327,ivory);
            for(int i=0;i<3;i++)
            {
                float z=19.35f-i*2.44f;
                Drift(Bank(z,1)+.82f,z,328+i,i==1?bloom:ivory);
                // Broken fans of water downstream of the existing shoals.
                var toe=P(Bank(z,1)-1.89f,Waterline+.051f,z);
                for(int j=0;j<3;j++)
                {
                    var head=toe+P(-.18f*j,.002f*j,-.065f*j);
                    var knee=head+P(-.16f,0,-.25f);
                    var tail=knee+P(-.064f,0,-.25f-.129f*j);
                    var width=X(.042f-.007f*j);
                    a.Quad(knee-width,head,knee+width,tail,j==0?light:mist);
                }
            }
        }
    }
}
