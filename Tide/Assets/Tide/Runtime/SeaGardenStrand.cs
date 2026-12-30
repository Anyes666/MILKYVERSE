using UnityEngine;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public static partial class SeaGarden
    {
        sealed partial class Bay
        {
            // 078. Worn flags between the two working docks. These follow the
            // surveyed path, including its two sloping landing seams. The
            // existing path is still the continuous support under the joints.
            void QuayFlag(Vector3 lo,Vector3 hi,Vector3 right,float w,Color tint,int row,int col)
            {
                Vector3 d=hi-lo, center=lo+d*.5f+right* (w*.5f);
                var high=Color.Lerp(tint,white,.23f);
                var cold=Color.Lerp(tint,ink,.24f);
                var wet=Color.Lerp(tint,teal,.24f);
                float v=.5f+.5f*Mathf.Sin(31*row+18*col);
                float left=.046f+.128f*v, edge=.184f-.113f*v;
                // Short diagonal chips retain a rounded silhouette from above.
                Vector3 q0=lo+d*left;
                Vector3 q1=hi-d*(.17f-.093f*v);
                Vector3 q2=hi+right*(.122f-.058f*v);
                Vector3 q3=hi+right*(w-.16f+v*.074f);
                Vector3 q4=hi+right*w-d*edge;
                Vector3 q5=lo+right*w+d*(.057f+.105f*v);
                Vector3 q6=lo+right*(w-.146f+.071f*v);
                Vector3 q7=lo+right*(.062f+.11f*v);
                var ochre=Color.Lerp(tint,bronze,.46f);
                void Joint(Vector3 l,Vector3 h,float reflection)
                {
                    var p=l+(l-center).normalized*.019f-Up(.019f);
                    var q=h+(h-center).normalized*.019f-Up(.019f);
                    Color shine=Color.Lerp(ochre,high,reflection);
                    a.WashQuad(p,q,h,l,ochre,ochre,shine,shine);
                }
                Joint(q0,q1,.49f);Joint(q1,q2,.88f);
                Joint(q2,q3,.96f);Joint(q3,q4,.85f);
                Joint(q4,q5,.44f);Joint(q5,q6,.29f);
                Joint(q6,q7,.09f);Joint(q7,q0,.33f);
                var shaded=col==1 || col==4 ? wet : Color.Lerp(tint,cold,.43f);
                a.WashQuad(q0,q1,q2,q7,shaded,high,high,tint);
                a.WashQuad(q7,q2,q3,q6,tint,high,tint,shaded);
                a.WashQuad(q6,q3,q4,q5,shaded,tint,tint,cold);
                if((row+col)%3==0)
                {
                    var p=Vector3.Lerp(q0,q1,.46f)+Up(.004f);
                    var q=p+right*(w*.26f)+d*.042f;
                    var t=q+right*(w*.097f)-d*.045f;
                    a.Tri(p,p+.021f*d,q,cold);
                    a.Tri(q,p+right*(w*.39f),t,cold);
                }
            }

            // Seeded separately. No draw from the island generation sequence.
            void SaltLavender(Vector3 root,Vector3 line,Vector3 outwards,int seed)
            {
                var noise=new System.Random(seed);
                float Pick(float lo,float hi)=>Mathf.Lerp(lo,hi,(float)noise.NextDouble());
                var deep=C("315951");
                var silver=C("83b997");
                var lower=C("755ba6");
                var open=C("ad89d7");
                var tip=C("e2bded");
                var run=line*.76f;
                var across=outwards*.126f;
                // A strip of wet stone at the base, folded over the outer rim.
                Vector3 mid=root+Up(.088f);
                a.WashQuad(root-run-across,mid-across,mid+across,root-run+across,stone,deep,teal,stone);
                a.WashQuad(mid-across,root+run-across,root+run+across,mid+across,deep,stone,stone,teal);
                a.Grass(mid-Up(.057f),.204f,9,silver,seed+3);
                for(int i=0;i<8;i++)
                {
                    float t=(i+.24f)/8;
                    Vector3 p=Vector3.Lerp(root-run,root+run,t)+across*Pick(-.53f,.66f);
                    float h=Pick(.29f,.54f)+(.5f-Mathf.Abs(.5f-t))*.28f;
                    Vector3 toward=line*Pick(-.1f,.1f)+outwards*Pick(-.11f,.11f);
                    Vector3 stem=Up(h)+toward;
                    var head=stem*.63f+p;
                    var narrow=line*.0095f;
                    a.Sail(p-narrow,p+narrow,head+narrow,head-narrow,deep,0,0,.022f,.022f);
                    for(int s=-1;s<=1;s+=2)
                    {
                        var foot=p+stem*.13f;
                        var reach=outwards*(s*.152f)+line*Pick(-.08f,.08f)+Up(Pick(.077f,.152f));
                        var fold=foot+reach*.61f+Up(.037f);
                        var half=line*.052f;
                        a.Sail(foot,fold-half,foot+reach,fold+half,s==1?silver:jade,.004f,.015f,.037f,.015f);
                    }
                    // Alternating calyx pairs, increasingly pale at the tip.
                    for(int j=0;j<5;j++)
                    {
                        var stalk=head+stem*(j*.081f);
                        var wing=Ray(j*2.39996f+i)*(.045f-j*.0038f);
                        var blade=Vector3.Cross(wing,Vector3.up)*.76f;
                        var end=stalk+wing+Up(.044f);
                        float weight=.022f+j*.005f;
                        a.Sail(stalk-blade*.43f,stalk+blade*.43f,end+blade*.75f,end-blade*.75f,
                            j==4 ? tip : (j<2 ? lower : open),weight,weight,weight+.005f,weight+.005f);
                    }
                }
            }

            void PlantQuay(Vector3 l,Vector3 h,Vector3 half)
            {
                // Avoid the posts at 4.5%, 50%, 95.5% and the two boarding pads.
                var along=(h-l).normalized;
                for(int i=0;i<4;i++)
                {
                    int side=i%2==0?1:-1;
                    var offset=half*(side*.88f);
                    var p=Vector3.Lerp(l,h,(i<2?.266f:.737f)+side*.022f)+offset+Up(.022f);
                    SaltLavender(p,along*side,offset.normalized,3761+23*i);
                }
            }

            // The rail and shutter returns are part of the existing harbour
            // building, below its circular windows. Keep their collision face.
            void SaltHouse(Vector3 at)
            {
                var face=at+P(0,0,1.439f);
                var right=Vector3.right;
                var front=Vector3.forward;
                var seam=Color.Lerp(dark,bronze,.55f);
                var bright=Color.Lerp(shell,white,.23f);
                for(int row=0;row<3;row++)
                {
                    float x=-2.576f;
                    for(int n=0;n<9&&x<2.55f;n++)
                    {
                        float next=Mathf.Min(2.576f,x+((n==0&&row==1)?.37f:(.755f+.13f*Mathf.Cos(n*11+row*3))));
                        if(next>2.42f)next=2.576f;
                        float ext=.033f+.01f*Mathf.Sin(n*23+row);
                        Color rock=Color.Lerp(stone,shell,.56f+.32f*Mathf.Sin(n*8+row*9));
                        Vector3 left=face+right*(x+.009f)+front*ext+Up(.017f+.282f*row);
                        Vector3 finish=left+right*(next-x-.018f);
                        var lift=Up(.236f);
                        a.WashQuad(left,finish,finish+lift,left+lift,seam,rock,rock,bright);
                        a.WashQuad(left+lift,finish+lift,finish+lift-front*ext+Up(.019f),left+lift-front*ext+Up(.019f),rock,rock,bright,bright);
                        a.Quad(left, left+lift,left+lift-front*ext,left-front*ext,stone);
                        a.Quad(finish-front*ext,finish+lift-front*ext,finish+lift,finish,stone);
                        x=next;
                    }
                }
                // Exposed knees and joinery, with an alternating lifted fascia.
                for(int k=-3;k<=3;k++)
                {
                    var p=face+right*(k*.865f)+Up(2.952f);
                    var knee=p+front*.664f;
                    a.Beam(p-Up(.062f),knee,.115f,.147f,wood);
                    a.Beam(p-Up(.39f),p+front*.469f-Up(.039f),.079f,.118f,bronze);
                    a.Box(knee,P(.112f,.095f,.035f),shell);
                    a.Rod(p-Up(.193f)+front*.279f,p-Up(.193f)+front*.324f,.024f,.03f,gold,5);
                }
                for(int side=-1;side<=1;side+=2)
                {
                    var p=face+right*(side*2.344f);
                    a.Box(p+Up(2.35f)+front*.04f,P(.132f,1.067f,.134f),wood);
                    var rim=p+front*.11f+Up(2.144f);
                    for(int i=0;i<6;i++)
                    {
                        var l=rim+Up(.12f*i)-right*.112f;
                        a.Beam(l,l+right*.224f,.069f,.042f,Color.Lerp(wood,warm,i*.13f));
                    }
                }
            }

            // 072. From the last sea bridge the tilted outer strata catch the
            // sunset edge-on. Keep the gap in front of the sun clear. No new
            // playable rock is implied on the far side of the white water.
            void SplitReef(Vector3 at,float length,float height,float width,float yaw,int seed)
            {
                var along=Ray(yaw);
                var inward=Vector3.Cross(Vector3.up,along);
                var deep=C("323352"); var tide=C("604864");
                var red=C("ac5145"); var sun=C("fb9146"); var straw=C("ffc560");
                var dusk=C("653958");
                float Pulse(int k)=>Mathf.Sin(k*4.13f+seed);
                Vector3 Layer(int k,int j)
                {
                    float t=k/7f;
                    float s=Mathf.Min(1,Mathf.Min(.17f+t*3,.22f+(1-t)*2.3f));
                    float ridge=height*s*(.92f+.14f*Pulse(k+7));
                    float y=j==0?-.41f:j==1?.16f:j==2?.16f+ridge*.34f:
                        j==3?.16f+ridge*.396f:j==4?.16f+ridge*.79f:j==5?.16f+ridge:
                        j==6?.16f+ridge*.89f:-.41f;
                    float cut=j==0?-.08f:j==1?.02f:j==2?.21f:j==3?.19f:j==4?.44f:
                        j==5?.63f:j==6?.86f:1.2f;
                    float drift=Pulse(k+21)*.112f;
                    float rake=j==0||j==7?0:j==1?.035f:j==2||j==3?.071f:.115f;
                    return at+along*(length*(t-.5f-rake)+Pulse(k)*.091f)
                        +inward*((cut+drift)*width)+Up(y);
                }
                // Each weathering seam is real geometry. Panels share corner
                // positions exactly, even where shale breaks over a fault.
                for(int i=0;i<7;i++)
                {
                    float back=.5f+.5f*Pulse(i+13);
                    var copper=Color.Lerp(red,sun,back*.83f);
                    var side=Color.Lerp(dusk,tide,back*.8f);
                    var goldEdge=Color.Lerp(sun,straw,back*.6f);
                    for(int j=0;j<7;j++)
                    {
                        var lo=Layer(i,j);
                        var hi=Layer(i+1,j);
                        var u=Layer(i+1,j+1);
                        var v=Layer(i,j+1);
                        Color c1=j==0?deep:j==1?tide:j==2?red:j==3?side:j==4?copper:j==5?goldEdge:side;
                        Color c2=j==0?tide:j==1?side:j==2?copper:j==3?copper:j==4?goldEdge:j==5?copper:deep;
                        a.WashQuad(lo,hi,u,v,c1,Color.Lerp(c1,deep,.14f),c2,Color.Lerp(c2,c1,.36f));
                    }
                }
                // End caps close against the blind side below the surface.
                for(int k=0;k<=7;k+=7)
                {
                    var center=Vector3.Lerp(Layer(k,3),Layer(k,6),.68f);
                    center.y=Layer(k,3).y;
                    for(int j=0;j<8;j++)
                    {
                        var s=Layer(k,j);
                        var t=Layer(k,(j+1)%8);
                        var c=j==2?sun:j==4?red:j==5?warm:dusk;
                        if(k==0)a.Tri(center,s,t,c);else a.Tri(center,t,s,c);
                    }
                }

                // A broken foamy lip against the foot of the rock. Silk
                // weights stay below the step of the surface wave.
                for(int k=1;k<7;k++)
                {
                    var l=Layer(k-1,1)-inward*.08f;
                    var h=Layer(k,1)-inward*.08f;
                    var m=Vector3.Lerp(l,h,.57f)+Up(.066f+.097f*Pulse(k+12));
                    var spill=inward*(.44f+Pulse(k)*.116f)+Up(.232f);
                    var crest=Up(.082f-Pulse(k+1)*.049f);
                    a.Sail(l-spill,m-spill,m,l,jade,.042f,.067f,.045f,.026f);
                    a.Sail(m-spill,h-spill,h,m,C("70cec7"),.067f,.042f,.026f,.045f);
                    a.Sail(l,m,m+crest,l+crest*.18f,foam,.026f,.045f,.073f,.038f);
                    a.Sail(m,h,h+crest*.3f,m+crest,white,.045f,.026f,.038f,.073f);
                    if(k%2==0)
                    {
                        var q=m+crest*.94f+Up(.067f)+along*.09f;
                        a.Sail(q-along*.043f,q+Up(.077f),q+along*.037f,q-Up(.052f),light,.081f,.094f,.081f,.073f);
                    }
                }
            }

            void SunsetOutcrop()
            {
                SplitReef(P(19.64f,0,85.9f),9.1f,4.46f,4.32f,.16f,71);
                SplitReef(P(21.5f,0,91.2f),10.3f,7.28f,6.7f,-.54f,718);
                SplitReef(P(16.4f,0,88.8f),5.4f,1.37f,2.71f,-.56f,21);
                SplitReef(P(14.6f,0,94.7f),7.6f,2.88f,3.12f,-.95f,34);
                SplitReef(P(30.1f,0,80.3f),14.3f,9.72f,6.9f,-.27f,102);
                SplitReef(P(13.74f,0,87.1f),3.64f,.82f,1.27f,-.91f,2);
            }
        }
    }
}
