using UnityEngine;

namespace Milk.Tide
{
    public static partial class CityGarden
    {
        sealed partial class Garden
        {
            // 063. The small western compass is off the fighting court and
            // clear of the two approach ramps. Keep the original spokes in
            // the paving legible around all four sides of the survey cart.
            void CrystalCart()
            {
                const float angle=-17;
                var p=V(-35,0,74);
                var z=Ray(angle*Mathf.Deg2Rad);
                var x=Vector3.Cross(U,z);
                Vector3 Point(float u,float h,float d)=>p+x*u+U*h+z*d;
                void Plank(float u,float h,float d,float w,float y,float t,Color paint)
                    =>a.Box(Point(u,h,d),V(w,y,t),paint,angle);
                var iron=Color.Lerp(ink,tile,.33f);
                var oak=Color.Lerp(wood,gold,.31f);
                var brass=Color.Lerp(gold,stone,.22f);
                var cord=Color.Lerp(ruby,wood,.51f);
                a.Block(p+U*1.336f,V(3.44f,2.672f,1.96f),angle);
                for(int s=-1;s<=1;s+=2)
                {
                    a.Rod(Point(s*1.043f,.605f,-.97f),Point(s*1.043f,.605f,.97f),.092f,.092f,iron,8);
                    Plank(0,.708f,s*.525f,3.25f,.249f,.163f,wood);
                    for(int d=-1;d<=1;d+=2)
                        CartWheel(Point(s*1.043f,.605f,d*.829f),z*d,iron,oak,brass);
                }
                for(int i=-2;i<=2;i++)
                    Plank(0,.877f,i*.26f,3.164f,.11f,.253f,i%2==0?oak:wood);
                for(int s=-1;s<=1;s+=2)
                {
                    Plank(s*1.573f,1.078f,0,.113f,.45f,1.329f,iron);
                    Plank(s*1.573f,1.28f,0,.149f,.069f,1.398f,brass);
                    Plank(0,.995f,s*.663f,3.07f,.186f,.091f,iron);
                    Plank(0,1.11f,s*.663f,3.08f,.053f,.108f,brass);
                    Plank(-.57f,2.512f,s*.57f,1.77f,.086f,.105f,oak);
                    for(int j=-1;j<=1;j+=2)
                    {
                        float edge=-.57f+.781f*j;
                        Plank(edge,1.743f,s*.57f,.099f,1.623f,.096f,iron);
                        Plank(edge,2.45f,s*.57f,.136f,.117f,.137f,brass);
                        Plank(edge,2.54f,0,.092f,.067f,1.27f,iron);
                        a.Rod(Point(edge,2.3f,s*.57f),Point(edge-.393f*j,2.52f,s*.57f),
                             .037f,.034f,brass,5);
                        for(int k=0;k<3;k++)
                            Plank(edge,1.225f+k*.066f,s*.57f,.118f,.048f,.122f,cord);
                    }
                    Plank(-.57f,1.825f,s*.569f,1.56f,.05f,.052f,oak);
                    // The far rack carries several small crates. Its open
                    // upper half preserves a clear line through the frame.
                    Plank(-.93f,1.174f,s*.268f,.694f,.498f,.503f,oak);
                    Plank(-.93f,1.276f,s*.268f,.72f,.052f,.548f,gold);
                    Plank(-.93f,1.416f,s*.268f,.75f,.048f,.545f,wood);
                    Plank(-.93f,1.178f,s*.536f,.117f,.483f,.058f,iron);
                }
                for(int i=0;i<9;i++)
                {
                    float t=i*2.39996f;
                    float size=i==0?1.285f:i%2==0?.897f:.64f;
                    var dir=x*Mathf.Sin(t)+z*Mathf.Cos(t);
                    var foot=Point(.734f,.914f,0)+(i==0?0:.417f)*dir;
                    CartShard(foot,(U+dir*(i==0?.118f:.451f)).normalized,size,i*.77f,i%3==0);
                }
                for(int i=0;i<5;i++)
                {
                    var start=Point(-.77f-i*.117f,2.539f,-.58f);
                    var drop=U*(.31f+.113f*(i%3));
                    var end=start-drop-z*.093f;
                    var ribbon=.022f*x;
                    a.Sail(start-ribbon,start+ribbon,end+ribbon,end-ribbon,leaf,0,0,.009f,.009f);
                    a.CityLeaf(start,end+.17f*x,.079f*x,-.11f*z,jade,true);
                    a.CityLeaf(end+.15f*U,end-.147f*x-.116f*U,.075f*x,-.084f*z,leaf,true);
                    if(i%2==1)a.CityBloom(end-z*.028f,-z,.093f,peach,i,false);
                }
            }

            void CartWheel(Vector3 p,Vector3 n,Color iron,Color oak,Color brass)
            {
                var h=Vector3.Cross(U,n);
                Vector3 Spoke(int i)
                {
                    float t=Turn*i/14;
                    return U*Mathf.Cos(t)+h*Mathf.Sin(t);
                }
                var depth=n*.084f;
                for(int i=0;i<14;i++)
                {
                    Vector3 s=Spoke(i),t=Spoke(i+1);
                    var c=p+s*.605f;
                    var d=p+t*.605f;
                    var e=p+s*.464f;
                    var f=p+t*.464f;
                    a.Quad(c-depth,c+depth,d+depth,d-depth,i%2==0?iron:shadow);
                    a.Quad(e-depth,f-depth,f+depth,e+depth,wood);
                    a.WashQuad(e+depth,f+depth,d+depth,c+depth,oak,oak,brass,brass);
                    a.Quad(e-depth,c-depth,d-depth,f-depth,wood);
                    if(i%2==0)
                    {
                        a.Beam(p+s*.049f,p+s*.5f,.063f,.064f,oak);
                        a.Rod(p+s*.537f+.083f*n,p+s*.537f+.105f*n,.029f,.021f,honey,5);
                    }
                }
                a.Rod(p-.088f*n,p+.122f*n,.159f,.15f,brass,8);
                a.Rod(p+.12f*n,p+.151f*n,.098f,.082f,blue,6);
            }

            void CartShard(Vector3 p,Vector3 axis,float size,float phase,bool pale)
            {
                var u=Vector3.Cross(axis,F).normalized;
                var v=Vector3.Cross(axis,u);
                var tip=p+axis*size;
                var shoulder=p+axis*(size*.748f);
                Vector3 Offset(int i)
                {
                    float angle=i*Turn/5+phase;
                    return size*.206f*(u*Mathf.Cos(angle)+v*Mathf.Sin(angle));
                }
                for(int i=0;i<5;i++)
                {
                    var d=Offset(i);
                    var e=Offset(i+1);
                    var low=i%2==0?blue:tile;
                    var bright=pale||i==1?mint:glass;
                    a.WashQuad(p+.68f*d,p+.68f*e,shoulder+e,shoulder+d,low,blue,bright,i==3?plaster:bright);
                    a.Tri(shoulder+d,shoulder+e,tip,i==1?chalk:i%2==0?mint:bright);
                }
            }
        }
    }
}