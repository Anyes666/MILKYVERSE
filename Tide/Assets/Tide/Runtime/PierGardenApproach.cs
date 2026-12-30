using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public sealed partial class PierGarden
    {
        // Finish the approach after the original village has consumed its
        // seeded draws. Dressing the path must not move a tree or a rock.
        void Approach()
        {
            // 002: the gateway on the south road already spans this path.
            // A sagging braided hawser and stone lamps mark the transition
            // from the wooden coast walk to the first houses.
            var gate=G(0,-25.25f);
            Vector3 Knot(float t) => gate+P(3.57f*t,3.51f+.52f*t*t,.23f);
            for(int strand=0;strand<2;strand++)
            {
                Vector3 Twist(int i)
                {
                    float phase=i*PI*.38f+strand*PI;
                    return Knot(i/20f)+P(0,.05f*Sin(phase),.05f*Cos(phase));
                }
                for(int i=-20;i<20;i++)
                    a.Rod(Twist(i),Twist(i+1),.061f,.061f,strand==0?sand:heart,5);
            }
            for(int k=-3;k<=3;k++)
            {
                var end=Knot(k*.216f)-Y(.29f+.06f*Cos(k*PI));
                a.Rod(end,end+Y(.31f),.032f,.025f,brass,5);
                if(k%2==0)
                {
                    a.Rod(end-Y(.16f),end,.125f,.046f,brass,7);
                    a.Rod(end-Y(.225f),end-Y(.16f),.038f,.033f,bark,5);
                }
                else
                {
                    var fold=end-P(.068f,.16f,.03f);
                    a.Sail(end-X(.086f),end+X(.086f),fold+X(.086f),fold-X(.086f),ivory,0,0,.03f,.03f);
                    a.Sail(fold-X(.086f),fold+X(.086f),end+P(.12f,-.36f,.01f),end+P(-.052f,-.36f,.01f),
                        chalk,.03f,.03f,.095f,.095f);
                }
            }
            foreach(int side in new[]{-1,1})
            {
                StoneLamp(G(3.04f*side,-29.72f),side);
                StoneLamp(G(3.18f*side,-22.51f),side);
                var basePoint=gate+X(side*3.6f);
                for(int j=0;j<5;j++)
                    a.Rod(basePoint+Y(3.65f+j*.078f),basePoint+Y(3.72f+j*.078f),.285f,.285f,sand,8);
            }
            // Only this level stretch is paved. Match the existing ground,
            // keeping the original directional inlays and walk collider.
            Paving(G(0,-27.63f),3.98f,16.14f,5,19,Color.Lerp(chalk,sand,.32f));
            Paving(G(-34,10.81f),1.57f,9.34f,2,13,Color.Lerp(chalk,granite,.41f));
        }

        void Paving(Vector3 centre,float width,float length,int columns,int rows,Color color)
        {
            float dz=length/rows, dx=width/columns;
            var p=centre+Y(.021f);
            var x=X(width*.5f);var z=Z(length*.5f);
            a.Quad(p-x-z,p-x+z,p+x+z,p+x-z,Color.Lerp(granite,heart,.23f));
            for(int j=0;j<rows;j++)
            {
                bool split=j%2==1;
                int pieces=columns+(split?1:0);
                float left=-width*.5f;
                for(int k=0;k<pieces;k++)
                {
                    float right=k==pieces-1?width*.5f:
                        dx*(k+1-(split?.47f:0)-columns*.5f+.067f*Sin(j*37+k*16));
                    var q=p+P((left+right)*.5f,.006f+.002f*Cos(j*3+k*2),(j+.5f-rows*.5f)*dz);
                    var u=X((right-left)*.5f-.023f);var v=Z(dz*.5f-.023f);
                    var tile=Color.Lerp(color,(j+k)%3==0?granite:ivory,.12f+.09f*Sin(j*7+k*3));
                    var low=q-u-v;var high=q+u+v;
                    a.Quad(low,q-u+v,high,q+u-v,tile);
                    a.Quad(low-Y(.005f)-Z(.016f),low,q+u-v,q+u-v-Y(.005f)-Z(.016f),Color.Lerp(tile,shade,.37f));
                    if((k+j)%3==0)
                    {
                        var chip=high-u*.35f+Y(.002f);
                        a.Tri(chip,chip+u*.21f,chip-v*.34f,Color.Lerp(tile,granite,.41f));
                    }
                    left=right;
                }
            }
        }

        void StoneLamp(Vector3 foot,int side)
        {
            var moss=C("61864c");
            a.Block(foot+Y(.92f),P(.82f,1.86f,.82f));
            a.Box(foot+Y(.14f),P(.97f,.28f,.97f),granite);
            a.Rod(foot+Y(.28f),foot+Y(.49f),.49f,.29f,chalk,8);
            a.Rod(foot+Y(.48f),foot+Y(1.08f),.245f,.184f,granite,8);
            a.Rod(foot+Y(1.06f),foot+Y(1.26f),.24f,.47f,chalk,8);
            a.Box(foot+Y(1.29f),P(.81f,.13f,.81f),granite);
            a.Box(foot+Y(1.56f),P(.47f,.41f,.47f),C("ffce6f"));
            for(int i=0;i<4;i++)
            {
                var post=foot+P((i%2-.5f)*.55f,1.55f,(i/2-.5f)*.55f);
                a.Box(post,P(.084f,.47f,.084f),shade);
            }
            a.Rod(foot+Y(1.78f),foot+Y(1.88f),.58f,.61f,granite,8);
            a.Rod(foot+Y(1.88f),foot+Y(2.13f),.62f,.17f,moss,8);
            a.Ball(foot+Y(2.18f),P(.134f,.16f,.134f),moss,6);
            a.Glow(foot+Y(1.55f),.81f,brass);
            for(int k=0;k<5;k++)
            {
                var tuft=foot+P((.43f+.09f*Sin(k))*side,.28f,k*.187f-.38f);
                a.Ball(tuft,P(.154f,.077f,.115f),Color.Lerp(moss,leaf,k*.18f),5);
            }
        }
    }
}
