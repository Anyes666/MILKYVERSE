using UnityEngine;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    // 075. A tea terrace on the two upper flower walks. Local heights in
    // the drawings below start at the coping of the old seven-metre quay.
    internal static class SpirePlaza
    {
        const float Turn=2*Mathf.PI;
        static readonly Vector3 U=Vector3.up, F=Vector3.forward, R=Vector3.right;
        static Vector3 V(float x,float y,float z)=>new Vector3(x,y,z);
        static Vector3 P(float x,float z)=>V(x,7,z);
        static Vector3 Dir(float t)=>V(Mathf.Sin(t),0,Mathf.Cos(t));
        static readonly Color
            night=C("383452"), iron=C("533e50"), oak=C("87494a"), russet=C("b26851"),
            copper=C("c67c50"), brass=C("eda55d"), lemon=C("ffdc83"), wick=C("fff7bb"),
            indigo=C("37466c"), slate=C("59648b"), mist=C("8992b2"), mauve=C("927c92"),
            clay=C("c59585"), rose=C("ff8694"), cream=C("ffdfbd"), chalk=C("fff1da"),
            green=C("25716b"), sage=C("6faa78"), blue=C("347995"), aqua=C("6cdedc"),
            foam=C("defef2");
        static readonly Vector3 Basin=P(50,30.95f);

        internal static void Build(TideArt a)
        {
            a.Floor(P(50,31),new Vector2(11,10),.52f,Color.Lerp(night,slate,.5f));
            // The entire exposed north edge is backed by a solid cellar.
            var cellar=V(50,2.72f,31.46f);
            var size=V(11,7.52f,10.92f);
            a.Box(cellar,size,slate);
            a.Block(cellar,size);
            a.Box(V(50,6.31f,31.46f),V(11.04f,.23f,10.92f),mauve);
            a.Box(V(50,6.55f,31.46f),V(11.08f,.11f,10.92f),copper);
            a.Box(V(50,6.79f,36.46f),V(11,.42f,.92f),clay);
            Cobbles(a);
            for(int s=-1;s<=1;s+=2) Edge(a,s);
            Spring(a);
            Tea(a,P(50,27.12f));
            Shop(a,P(46.34f,34.92f),-1,3.68f,4.88f,2.83f);
            Shop(a,P(50,35.91f),0,3.64f,5.6f,3.3f);
            Shop(a,P(53.66f,35.21f),1,3.68f,4.55f,3.12f);
            SandwichBoard(a,P(45.57f,33.94f));
            Roses(a,P(54.41f,34.19f));
        }

        static void Cobbles(TideArt a)
        {
            // An offset bond with clipped corners. Short streaks pick up
            // the actual positions of the sconces without any local lights.
            for(int row=0;row<22;row++)
            {
                float z=26+(row+.5f)*10/22;
                for(int i=0;i<14+(row&1);i++)
                {
                    float phase=(i*73+row*37+i*row*11)%31/31f;
                    float x=44.5f+(i+.5f-.5f*(row&1))*11/14;
                    float l=Mathf.Max(44.51f,x-.384f),r=Mathf.Min(55.49f,x+.384f);
                    var p=P((l+r)*.5f,z)+(.009f+.006f*phase)*U;
                    float lamp=Mathf.Clamp01(1-Mathf.Abs(Mathf.Abs(x-50)-3.66f)*.88f);
                    float heat=lamp*Mathf.Clamp01((z-30)*.21f);
                    var stone=Color.Lerp(slate,mist,.19f+.61f*phase);
                    stone=Color.Lerp(stone,clay,heat*.91f);
                    var edge=Color.Lerp(stone,lemon,heat*(.23f+.75f*phase));
                    var dx=R*((r-l)*.5f);
                    var dz=.219f*F;
                    var clip=R*(.045f+.052f*phase);
                    var end=(.126f+.043f*phase)*F;
                    var b=dx-clip;
                    a.WashQuad(p-b-dz,p-b+dz,p+b+dz,p+b-dz,stone,edge,edge,stone);
                    a.WashQuad(p-dx-end,p-dx+end,p-b+dz,p-b-dz,stone,stone,edge,stone);
                    a.Quad(p+b-dz,p+b+dz,p+dx+end,p+dx-end,stone);
                    if(heat>.13f && phase>.48f)
                        a.Quad(p-b-dz+.004f*U,p-b-.164f*F+.004f*U,
                            p+b-.187f*F+.004f*U,p+b-dz+.004f*U,edge);
                }
            }
            for(int i=0;i<40;i++)
            {
                var u=Dir(Turn*(i+.028f)/40);
                var v=Dir(Turn*(i+.972f)/40);
                var p=Basin+.023f*U;
                a.Quad(p+u*1.36f,p+u*1.68f,p+v*1.68f,p+v*1.36f,i%2==0?mauve:clay);
                a.Quad(p+u*1.69f,p+u*1.73f,p+v*1.73f,p+v*1.69f,lemon);
                if(i%5==0)
                    a.Quad(p+u*1.78f,p+(u+v)*.99f,p+v*1.78f,p+(u+v)*.88f,brass);
            }
        }

        static void Edge(TideArt a,int s)
        {
            var start=P(50+s*5.32f,26);
            var mid=start+4.5f*F;
            a.Block(mid+.51f*U,V(.36f,1.02f,9));
            a.Box(mid+.12f*U,V(.347f,.24f,9),clay);
            a.Box(mid+.89f*U,V(.132f,.106f,9),iron);
            a.CityTrim(start+.94f*U,start+9*F+.94f*U,U,.168f,.05f,brass);
            for(int i=0;i<5;i++)
            {
                var post=start+(.16f+i*2.16f)*F;
                a.Box(post+.56f*U,V(.207f,.94f,.207f),indigo);
                a.Box(post+.97f*U,V(.29f,.13f,.29f),copper);
                a.Rod(post+1.035f*U,post+1.14f*U,.151f,.083f,cream,6);
                var pier=post-4.09f*U;
                a.Box(pier,V(.43f,6.86f,.5f),mauve);
                a.Box(pier+3.02f*U,V(.49f,.43f,.64f),clay);
                if(i==4)continue;
                for(int j=0;j<3;j++)
                {
                    var foot=post+(.36f+j*.72f)*F+.24f*U;
                    var top=foot+.625f*U;
                    a.Beam(foot,top,.033f,.038f,iron);
                    for(int k=-1;k<=1;k+=2)
                    {
                        var bend=foot+.34f*U+.22f*k*F;
                        a.Beam(foot,bend,.038f,.042f,copper);
                        a.Beam(bend,top,.038f,.042f,iron);
                    }
                    a.Ball(foot+.35f*U,V(.051f,.089f,.051f),lemon,4);
                }
            }
        }

        // An open turned profile. The inner faces return down into the
        // water, so looking down into the bowl never reveals a solid cap.
        static void Spring(TideArt a)
        {
            Vector3 p=Basin;
            a.Block(p+.245f*U,V(2.76f,.49f,1.36f));
            a.Block(p+.245f*U,V(1.36f,.49f,2.76f));
            a.Block(p+.245f*U,V(2.24f,.49f,2.24f));
            a.Block(p+1.08f*U,V(.84f,1.42f,.84f));
            float h=0,r=1.37f;
            void Band(float y,float radius,Color tone,int count=32,bool cut=false)
            {
                for(int i=0;i<count;i++)
                {
                    var d=Dir(Turn*i/count);
                    var e=Dir(Turn*(i+1)/count);
                    var c=cut?Color.Lerp(tone,mauve,.088f*((7*i)%5)):tone;
                    var high=Color.Lerp(c,cream,.17f);
                    a.WashQuad(p+h*U+r*d,p+h*U+r*e,p+y*U+radius*e,p+y*U+radius*d,c,c,high,high);
                }
                h=y;
                r=radius;
            }
            Band(.092f,1.38f,iron);
            Band(.155f,1.299f,mauve,32,true);
            Band(.18f,1.267f,cream);
            Band(.376f,1.267f,clay,32,true);
            Band(.421f,1.318f,iron);
            Band(.478f,1.318f,copper);
            Band(.512f,1.282f,cream);
            Band(.512f,1.108f,clay,32,true);
            Band(.479f,1.071f,cream);
            Band(.363f,1.071f,indigo);
            // The pool is round. A rectangular water patch would extend
            // through its stone lip and trigger an extra city coastline pass.
            Band(.363f,.94f,blue);
            Band(.363f,.73f,aqua);
            Band(.363f,.38f,blue);
            Band(.363f,.289f,indigo);
            r=.304f; // The 16-sided plinth overlaps the 32-sided water.
            Band(.44f,.304f,iron,16);
            Band(.55f,.208f,copper,16);
            Band(.588f,.244f,lemon,16);
            Band(.71f,.17f,iron,16);
            Band(.898f,.154f,oak,16);
            Band(1.018f,.226f,copper,16);
            Band(1.071f,.232f,night,16);
            Band(1.176f,.465f,green,16);
            Band(1.245f,.531f,copper,16);
            Band(1.286f,.538f,lemon,16);
            Band(1.286f,.457f,aqua,16);
            Band(1.264f,.101f,blue,16);
            Band(1.372f,.126f,brass,16);
            Band(1.46f,.074f,iron,16);
            a.Ball(p+1.528f*U,V(.105f,.124f,.105f),lemon,8);
            a.Rod(p+1.625f*U,p+1.755f*U,.048f,0,copper,8);
            for(int i=0;i<32;i++)
            {
                var d=Dir(Turn*i/32);
                var tangent=Vector3.Cross(U,d);
                var seam=p+1.269f*d;
                a.Quad(seam+.18f*U-.01f*tangent,seam+.18f*U+.01f*tangent,
                    seam+.376f*U+.008f*tangent,seam+.376f*U-.008f*tangent,mauve);
                if(i%4!=0)continue;
                // Paired, folded ribbons follow a gravity arc. The root
                // and impact positions are pinned even with wind enabled.
                Vector3 Jet(float t)=>p+(.496f+.354f*t)*d+(1.292f+.06f*t-.99f*t*t)*U;
                float Wind(float t)=>.046f*t*(1-t);
                for(int j=0;j<6;j++)
                {
                    float t=j/6f,k=(j+1)/6f;
                    var q=Jet(t);
                    var b=Jet(k);
                    var wing=tangent+.6f*d;
                    var fold=tangent-.6f*d;
                    float w=.042f-.027f*t, v=.042f-.027f*k;
                    a.Sail(q-wing*w,q,b,b-wing*v,aqua,Wind(t),Wind(t),Wind(k),Wind(k));
                    a.Sail(q,q+fold*w,b+fold*v,b,foam,Wind(t),Wind(t),Wind(k),Wind(k));
                }
                var hit=Jet(1)+.008f*U;
                for(int j=0;j<9;j++)
                {
                    var l=Dir(Turn*j/10);
                    var b=Dir(Turn*(j+.9f)/10);
                    a.Quad(hit+.094f*l,hit+.116f*l,hit+.116f*b,hit+.094f*b,j%3==0?lemon:foam);
                }
                a.Ball(hit+.034f*U,V(.058f,.059f,.061f),foam,5);
                a.Ball(hit+.12f*U+.071f*tangent,V(.018f,.039f,.018f),aqua,4);
                a.Glow(hit,.19f,aqua);
            }
        }

        static void Cup(TideArt a,Vector3 p,int sign)
        {
            a.Rod(p,p+.018f*U,.085f,.114f,cream,10);
            a.Rod(p+.018f*U,p+.122f*U,.048f,.077f,chalk,10);
            a.Rod(p+.122f*U,p+.13f*U,.077f,.079f,brass,10);
            a.Rod(p+.13f*U,p+.133f*U,.066f,.066f,iron,10);
            for(int i=0;i<5;i++)
            {
                Vector3 Loop(int j)=>p+.082f*U+sign*(.058f+.05f*Mathf.Sin(j*Mathf.PI/5))*R+
                    .034f*Mathf.Cos(j*Mathf.PI/5)*U;
                a.Rod(Loop(i),Loop(i+1),.011f,.011f,cream,4);
            }
        }

        static void Tea(TideArt a,Vector3 p)
        {
            a.Block(p+.5f*U,V(2.26f,1,.94f));
            a.Rod(p,p+.095f*U,.297f,.225f,iron,10);
            a.Rod(p+.095f*U,p+.211f*U,.225f,.075f,copper,10);
            a.Rod(p+.211f*U,p+.6f*U,.072f,.051f,indigo,8);
            a.Rod(p+.6f*U,p+.717f*U,.062f,.335f,iron,10);
            a.Rod(p+.717f*U,p+.765f*U,.448f,.453f,oak,16);
            a.Rod(p+.765f*U,p+.782f*U,.453f,.446f,brass,16);
            a.Rod(p+.782f*U,p+.808f*U,.446f,.421f,cream,16);
            var top=p+.808f*U;
            var vase=top+.19f*F;
            a.Rod(vase,vase+.166f*U,.071f,.048f,green,8);
            a.Rod(vase+.166f*U,vase+.184f*U,.048f,.06f,lemon,8);
            for(int i=-1;i<=1;i++)
            {
                var bloom=vase+(.38f-.061f*Mathf.Abs(i))*U+i*.102f*R;
                a.Rod(vase+.167f*U,bloom,.008f,.006f,green,4);
                a.CityBloom(bloom,(.58f*U-F+i*.56f*R).normalized,.091f,i==0?lemon:rose,i,true);
            }
            for(int s=-1;s<=1;s+=2)
            {
                Cup(a,top+s*.229f*R-.082f*F,s);
                // Fan the chairs towards the fountain and splay all four feet.
                float yaw=-s*74;
                var z=Dir(yaw*Mathf.Deg2Rad);
                var x=Vector3.Cross(U,z);
                var seat=p+s*.785f*R-.083f*F;
                Vector3 Point(float u,float h,float d)=>seat+u*x+h*U+d*z;
                for(int i=-1;i<=1;i+=2)
                {
                    for(int j=-1;j<=1;j+=2)
                        a.Beam(Point(i*.219f,.01f,j*.214f),Point(i*.179f,.465f,j*.176f),.053f,.049f,iron);
                    a.Beam(Point(i*.196f,.238f,-.195f),Point(i*.196f,.238f,.195f),.037f,.042f,russet);
                    a.Beam(Point(i*.193f,.44f,-.171f),Point(i*.214f,1.021f,-.284f),.055f,.061f,oak);
                    a.Beam(Point(i*.217f,.462f,.123f),Point(i*.217f,.674f,.105f),.038f,.041f,iron);
                    a.Box(Point(i*.217f,.68f,-.048f),V(.057f,.044f,.413f),russet,yaw);
                }
                a.Box(Point(0,.442f,0),V(.467f,.077f,.428f),oak,yaw);
                a.Box(Point(0,.495f,.016f),V(.402f,.051f,.371f),s<0?green:rose,yaw);
                for(int i=-2;i<=2;i++)
                    a.Beam(Point(i*.065f,.46f,-.173f),Point(i*.073f,.95f,-.266f),.047f,.035f,russet);
                a.Box(Point(0,.962f,-.269f),V(.486f,.109f,.058f),oak,yaw);
                a.Box(Point(0,1.016f,-.282f),V(.472f,.019f,.071f),brass,yaw);
            }
        }

        static void Shop(TideArt a,Vector3 p,int s,float width,float eave,float pitch)
        {
            bool tea=s==0;
            float depth=36.92f-p.z,half=width*.5f;
            var plaster=tea?Color.Lerp(cream,mauve,.5f):s<0?Color.Lerp(cream,clay,.52f):cream;
            var body=p+.5f*depth*F;
            // The upper jetties shelter recessed shop bays. The counter is
            // closed to movement while the recess behind it remains open.
            a.Block(body-.2f*F+eave*.5f*U,V(width,eave,depth+.4f));
            a.Block(body+U*(eave+.46f),V(width*.71f,1.02f,depth+.36f));
            a.Box(p+F*(depth-.072f)+1.46f*U,V(width,2.92f,.144f),indigo);
            a.Box(body+U*(1.46f+eave*.5f)-.071f*F,V(width,eave-2.92f,depth+.142f),plaster);
            a.Box(body+.37f*U,V(width,.74f,depth),mauve);
            a.Box(body+.117f*U-.091f*F,V(width,.234f,depth+.182f),clay);
            for(int i=-1;i<=1;i+=2)
            {
                var b=body+i*(half-.09f)*R;
                a.Box(b+1.83f*U,V(.18f,2.18f,depth),plaster);
                var post=p+i*(half-.109f)*R;
                a.Box(post+1.47f*U-.076f*F,V(.223f,2.94f,.246f),oak);
                a.Box(post+.309f*U-.086f*F,V(.327f,.598f,.362f),clay);
                a.Box(post+U*(eave*.5f+1.46f)-.184f*F,V(.156f,eave-2.92f,.137f),iron);
                a.Beam(post+2.37f*U-.19f*F,post-i*.474f*R+2.83f*U-.19f*F,.105f,.137f,oak);
                a.Beam(post+U*(eave-.13f)-.171f*F,post-i*.929f*R+3.04f*U-.171f*F,.113f,.094f,oak);
            }
            a.Box(p+2.91f*U-.146f*F,V(width,.203f,.268f),iron);
            a.Box(p+2.794f*U-.142f*F,V(width,.052f,.248f),brass);
            a.Box(p+U*(eave-.077f)-.154f*F,V(width,.157f,.205f),oak);
            if(tea)
            {
                Counter(a,p,depth);
                Window(a,p+3.32f*U-.145f*F,1.57f,1.66f);
                WindowGarden(a,p+3.14f*U-.36f*F,1.76f);
            }
            else
            {
                var door=p-.831f*s*R;
                a.Box(door+1.823f*U+.5f*depth*F,V(1.653f,2.19f,depth),plaster);
                a.Box(p+1.806f*U-.048f*F,V(.114f,2.124f,.219f),iron);
                OakDoor(a,door);
                var bay=p+.799f*s*R;
                a.Box(bay+1.816f*U+(.24f+.5f*depth)*F,V(1.63f,2.199f,depth-.48f),russet);
                Window(a,bay+.859f*U+.474f*F,1.376f,1.832f);
                a.Box(bay+.786f*U+.113f*F,V(1.598f,.115f,.719f),oak);
                a.Box(bay+1.825f*U+.24f*F,V(.061f,2.037f,.508f),iron);
                WindowGarden(a,bay+.742f*U-.156f*F,1.332f);
                Window(a,p+.623f*s*R+3.149f*U-.145f*F,1.003f,eave-3.445f);
                Sign(a,door+3.693f*U-.392f*F);
            }
            Lamp(a,p+(tea?-1.431f:0)*R+2.237f*U-.357f*F);
            if(tea)Lamp(a,p+1.431f*R+2.237f*U-.357f*F);
            Roof(a,p,width,depth,eave,pitch,s,plaster);
        }

        static void Window(TideArt a,Vector3 p,float w,float h)
        {
            // Amber bullions sit between a glazed backing and a projecting
            // sill. Fronts face -Z. Shared mullions carry both diamond rows.
            a.Box(p+h*.5f*U-.024f*F,V(w+.151f,h+.142f,.062f),iron);
            for(int i=-1;i<=1;i+=2)
            {
                var lo=p+.25f*i*w*R-.067f*F;
                var dx=(w*.25f-.034f)*R;
                a.CityGlass(lo-dx,dx*2,h,-F,copper,lemon,wick);
                for(int j=0;j<2;j++)
                {
                    var q=lo+U*((j+.5f)*h*.5f)-.013f*F;
                    var up=h*.248f*U;
                    a.Beam(q-up,q-dx,.024f,.022f,oak);
                    a.Beam(q-dx,q+up,.024f,.022f,oak);
                    a.Beam(q+up,q+dx,.024f,.022f,oak);
                    a.Beam(q+dx,q-up,.024f,.022f,oak);
                    a.Ball(q,V(.044f,.077f,.028f),lemon,4);
                }
            }
            for(int j=-1;j<=1;j++)
            {
                a.Box(p+j*.5f*w*R+h*.5f*U-.089f*F,V(.069f,h+.086f,.091f),oak);
                a.Box(p+(j+1)*.5f*h*U-.091f*F,V(w+.105f,.064f,.083f),oak);
            }
            a.Box(p-.085f*U-.113f*F,V(w+.247f,.085f,.257f),copper);
            a.Glow(p+.651f*h*U-.176f*F,w*.65f,brass);
        }

        static void OakDoor(TideArt a,Vector3 p)
        {
            a.Box(p-.119f*F+.082f*U,V(1.375f,.164f,.527f),cream);
            a.Box(p-.081f*F+1.042f*U,V(1.122f,1.82f,.18f),iron);
            for(int j=-3;j<=3;j++)
            {
                float x=j*.151f;
                float h=1.75f+Mathf.Sqrt(.53f*.53f-x*x);
                a.Box(p+x*R+(.17f+h*.5f)*U-.176f*F,V(.144f,h,.053f),j%2==0?oak:russet);
            }
            for(int i=-1;i<=1;i+=2)
                for(int j=0;j<6;j++)
                    a.Box(p+.624f*i*R+(.308f+.292f*j)*U-.083f*F,
                        V(.208f,.279f,.36f),j%2==0?clay:cream);
            var crown=p+1.914f*U-.128f*F;
            for(int j=0;j<13;j++)
            {
                float t=(j+.5f)*180/13;
                var rotation=Quaternion.AngleAxis(t, F);
                a.Cube(crown+rotation*R*.633f,V(j==6?.316f:.23f,.145f,.323f),rotation,
                    j==6?brass:j%2==0?cream:clay);
            }
            for(int j=0;j<2;j++)
            {
                float y=j==0?.418f:1.275f;
                a.Box(p+y*U-.218f*F,V(1.069f,.083f,.05f),iron);
                for(int i=-1;i<=1;i+=2)
                    a.Ball(p+y*U-.248f*F+i*.441f*R,V(.026f,.026f,.017f),brass,5);
            }
            var pane=p+1.847f*U-.214f*F;
            a.Rod(pane,pane-.07f*F,.277f,.257f,copper,16);
            a.Rod(pane-.07f*F,pane-.078f*F,.21f,.21f,lemon,16);
            for(int i=-1;i<=1;i+=2)
                a.Beam(pane-.147f*R+i*.147f*U-.092f*F,pane+.147f*R-i*.147f*U-.092f*F,.031f,.032f,oak);
            a.Ball(p+1.011f*U-.258f*F+.343f*R,V(.072f,.072f,.089f),lemon,8);
        }

        static void WindowGarden(TideArt a,Vector3 p,float width)
        {
            a.Box(p,V(width,.234f,.293f),green);
            a.Box(p+.097f*U,V(width+.054f,.055f,.337f),brass);
            for(int i=-4;i<=4;i++)
            {
                float t=i*2.39996f;
                var q=p+.112f*i*width*R+.15f*U;
                var stem=.081f*Mathf.Sin(t)*R+.144f*U-.116f*F;
                a.CityLeaf(q,q+stem+.152f*R,.093f*(U-F),.086f*U,green,true);
                a.CityLeaf(q,q+stem-.168f*R,.072f*(U+F),.133f*U,sage,false);
                var end=q-.199f*F-U*(.147f+.13f*Mathf.Cos(t));
                a.CityLeaf(q,end,.095f*R,-.101f*F,green,true);
                a.CityBloom(q+stem,(U-F).normalized,.122f,i%3==0?lemon:rose,t,true);
                if(i%2==0)a.CityBloom(end,-F,.082f,cream,-t,false);
            }
        }

        static void Lamp(TideArt a,Vector3 p)
        {
            a.Beam(p+.43f*U,p+.43f*U+.395f*F,.067f,.069f,iron);
            a.Beam(p+.422f*U,p+.18f*U+.32f*F,.039f,.047f,copper);
            a.Rod(p+.227f*U,p+.438f*U,.029f,.029f,iron,5);
            a.Rod(p-.23f*U,p-.175f*U,.058f,.154f,copper,6);
            a.Rod(p-.175f*U,p+.161f*U,.123f,.174f,wick,6);
            a.Rod(p+.161f*U,p+.278f*U,.205f,.055f,iron,6);
            for(int j=0;j<6;j++)
            {
                var d=Dir(Turn*j/6+Mathf.PI*.5f);
                a.Beam(p-.174f*U+d*.123f,p+.163f*U+d*.174f,.021f,.023f,copper);
            }
            a.Glow(p-.128f*F,.634f,lemon);
        }

        static void Counter(TideArt a,Vector3 p,float depth)
        {
            var wall=p+(depth-.145f)*F;
            Window(a,wall+1.131f*U,1.08f,1.46f);
            a.Box(p+.838f*U+.089f*F,V(3.39f,.211f,.545f),oak);
            a.Box(p+.976f*U+.089f*F,V(3.427f,.069f,.59f),cream);
            for(int j=-2;j<=2;j++)
            {
                var q=p+j*.621f*R+.463f*U;
                a.Box(q-.039f*F,V(.589f,.463f,.108f),green);
                a.Box(q-.102f*F,V(.493f,.372f,.034f),indigo);
                a.Cube(q-.135f*F,V(.157f,.157f,.044f),Quaternion.AngleAxis(45,F),brass);
            }
            for(int i=-1;i<=1;i+=2)
            {
                var post=p+1.428f*i*R;
                a.Box(post+1.897f*U-.088f*F,V(.142f,1.874f,.216f),oak);
                var column=wall+1.027f*i*R;
                for(int j=0;j<3;j++)
                {
                    var board=column+(.918f+.586f*j)*U-.175f*F;
                    a.Box(board,V(.779f,.073f,.365f),russet);
                    for(int k=-1;k<=1;k++)
                    {
                        var foot=board+.038f*U+.221f*k*R;
                        float h=(j+k)%2==0?.198f:.287f;
                        var tint=k==0?clay:j==1?green:blue;
                        a.Rod(foot,foot+h*U,.079f,.093f,tint,6);
                        a.Rod(foot+h*U,foot+(h+.061f)*U,.098f,.054f,brass,6);
                        a.Box(foot+h*.5f*U-.081f*F,V(.083f,.082f,.019f),cream);
                    }
                }
                Cup(a,p+.624f*i*R+1.011f*U,i);
            }
            var pot=p+1.151f*U;
            a.Ball(pot,V(.169f,.164f,.139f),blue,10);
            a.Rod(pot+.143f*U,pot+.207f*U,.106f,.052f,cream,8);
            a.Ball(pot+.22f*U,V(.044f,.032f,.044f),brass,6);
            a.Rod(pot-.034f*U-.117f*R,pot+.132f*U-.301f*R,.067f,.029f,blue,8);
            Vector3 Handle(int i)=>pot+.111f*R+.146f*Mathf.Sin(i*Mathf.PI/7)*R+.111f*Mathf.Cos(i*Mathf.PI/7)*U;
            for(int i=0;i<7;i++)a.Rod(Handle(i),Handle(i+1),.02f,.02f,brass,5);
        }

        static void Sign(TideArt a,Vector3 p)
        {
            // A brass bezel and five embossed leaves on a convex enamel face.
            a.Beam(p+.704f*U+.293f*F,p+.704f*U-.055f*F,.074f,.072f,iron);
            a.Rod(p+.486f*U,p+.718f*U,.035f,.035f,copper,6);
            a.Rod(p+.125f*F,p-.069f*F,.579f,.58f,oak,24);
            a.Rod(p-.069f*F,p-.111f*F,.579f,.537f,brass,24);
            a.Rod(p-.111f*F,p-.124f*F,.499f,.482f,iron,24);
            a.Rod(p-.124f*F,p-.141f*F,.437f,.42f,copper,24);
            var root=p-.15f*F-.353f*U;
            a.Beam(root,root+.613f*U,.029f,.024f,wick);
            for(int j=-2;j<=2;j++)
            {
                var tail=root+(j==0?.383f:.391f-.123f*Mathf.Abs(j))*U;
                var tip=tail+.152f*j*R+(j==0?.328f:.363f-.111f*Mathf.Abs(j))*U;
                var rib=(tip+tail)*.5f-.043f*F;
                var wing=Vector3.Cross(F,(tip-tail).normalized)*.072f;
                a.Tri(tail,rib+wing,tip,wick);
                a.Tri(tail,tip,rib-wing,lemon);
                a.Beam(tail-.018f*F,tip-.018f*F,.013f,.018f,cream);
            }
            a.Glow(p-.224f*F,.787f,lemon);
            a.Block(p-.043f*F,V(1.127f,1.307f,.289f));
        }

        static void SandwichBoard(TideArt a,Vector3 p)
        {
            // A hinged menu angled towards the approach. A drawn cup and
            // rising curls replace illegible lettering on the small panel.
            var tilt=Quaternion.AngleAxis(12,R);
            var up=tilt*U;
            var outwards=tilt*(-F);
            var face=p+.693f*U-.127f*F;
            a.Block(p+.658f*U,V(.85f,1.316f,.65f));
            a.Cube(face,V(.732f,1.088f,.069f),tilt,night);
            for(int i=-1;i<=1;i+=2)
            {
                var side=face+i*.365f*R;
                a.Beam(side-.701f*up,side+.612f*up,.063f,.083f,oak);
                a.Beam(side+.593f*up,side+.403f*F-.687f*U,.067f,.062f,russet);
                a.Cube(face+i*.543f*up,V(.787f,.068f,.096f),tilt,brass);
                a.Ball(side+.531f*up+.057f*outwards,V(.023f,.023f,.023f),lemon,5);
            }
            var icon=face+.067f*outwards+.051f*up;
            Vector3 Ink(float x,float y)=>icon+x*R+y*up;
            void Stroke(float x,float y,float u,float v,Color tint)
                =>a.Beam(Ink(x,y),Ink(u,v),.022f,.022f,tint);
            Stroke(-.189f,-.075f,.173f,-.075f,lemon);
            Stroke(-.184f,.136f,.128f,.136f,cream);
            Stroke(-.184f,.136f,-.11f,-.039f,cream);
            Stroke(-.11f,-.039f,.071f,-.039f,cream);
            Stroke(.071f,-.039f,.128f,.136f,cream);
            Stroke(.119f,.105f,.202f,.087f,cream);
            Stroke(.202f,.087f,.195f,.031f,cream);
            Stroke(.195f,.031f,.091f,.018f,cream);
            for(int i=-1;i<=1;i++)
            {
                float x=.086f*i-.032f;
                Stroke(x,.186f,x-.027f,.247f,lemon);
                Stroke(x-.027f,.247f,x+.022f,.338f,lemon);
                Stroke(-.213f,-.318f+i*.079f,.119f+i*.049f,-.318f+i*.079f,clay);
                Stroke(.204f,-.318f+i*.079f,.238f,-.318f+i*.079f,lemon);
            }
        }

        static void Roses(TideArt a,Vector3 p)
        {
            a.CityPot(p,.541f,russet,iron,green,brass,night);
            a.Block(p+.62f*U,V(.89f,1.24f,.89f));
            for(int i=0;i<17;i++)
            {
                float t=i*2.39996f;
                var d=Dir(t);
                var across=Vector3.Cross(U,d);
                var q=p+.943f*U+.173f*d;
                var end=q+(.173f+.153f*Mathf.Sin(t*3))*U+.193f*d;
                a.Rod(q,end,.023f,.012f,green,4);
                a.CityLeaf(q,end+.182f*across,.093f*(d+across),.093f*U,green,true);
                a.CityLeaf(q,end-.17f*across,.117f*(d-across),.167f*U,sage,true);
                a.CityBloom(end,(d+.53f*U).normalized,.143f,i%4==0?lemon:rose,t,true);
            }
        }

        static void Roof(TideArt a,Vector3 p,float width,float depth,float eave,float pitch,int s,Color plaster)
        {
            float half=width*.5f;
            var baseLine=p+eave*U-.139f*F;
            var apex=baseLine+pitch*U;
            var back=(depth+.139f)*F;
            a.Tri(baseLine-half*R,apex,baseLine+half*R,plaster);
            a.Tri(baseLine+back+half*R,apex+back,baseLine+back-half*R,clay);
            a.Box(baseLine-.083f*F+pitch*.469f*U,V(.141f,pitch*.968f,.154f),iron);
            a.Box(baseLine-.076f*F+pitch*.423f*U,V(width*.586f,.105f,.121f),oak);
            var slateBlue=s==1?indigo:Color.Lerp(indigo,green,.24f);
            for(int i=-1;i<=1;i+=2)
            {
                var sill=baseLine+i*half*R;
                a.Beam(sill-.093f*F,apex-.093f*F,.156f,.14f,iron);
                a.Beam(baseLine+i*.837f*R-.091f*F,baseLine+pitch*.417f*U-.091f*F,.087f,.095f,oak);
                a.Beam(baseLine+pitch*.432f*U-.094f*F,baseLine+.644f*pitch*U+i*.601f*R-.094f*F,
                    .079f,.089f,oak);
                // Courses overlap the timber verge. Alternate half slates
                // break the joints from ridge to gutter on both slopes.
                var ridge=apex+.087f*U-.308f*F;
                var gutter=sill-.308f*F-.019f*U;
                var span=back+.439f*F;
                var normal=(U*half+i*(pitch+.106f)*R).normalized;
                a.Beam(gutter,gutter+span,.147f,.162f,copper);
                a.Beam(gutter,ridge,.171f,.158f,oak);
                a.Beam(gutter+span,ridge+span,.159f,.139f,iron);
                // Underside of the projecting eave.
                var rise=ridge-gutter;
                var along=i>0?span:-span;
                var from=i>0?gutter:gutter+span;
                a.Quad(from,from+along,from+along+rise,from+rise,iron);
                for(int j=0;j<11;j++)
                {
                    var row=from+rise*(j/11f)+.048f*normal;
                    var lift=rise/11-.031f*normal;
                    for(int k=0;k<5+(j&1);k++)
                    {
                        float t=(k-(j&1)*.5f)*.2f;
                        var l=row+Mathf.Max(0,t)*along;
                        var r=row+Mathf.Min(1,t+.2f)*along;
                        var tint=Color.Lerp(slateBlue,slate,((j*17+k*3)%11)*.065f);
                        a.WashQuad(l,l+lift,r+lift,r,tint,slateBlue,slateBlue,tint);
                        a.Quad(l-.031f*normal,l,r,r-.031f*normal,slate);
                    }
                }
            }
            a.Beam(apex+.087f*U-.368f*F,apex+.087f*U+back+.126f*F,.194f,.197f,slate);
            if(s==0)
            {
                var peak=apex+.584f*F;
                a.Rod(peak-.41f*U,peak+.161f*U,.325f,.326f,iron,8);
                a.Rod(peak+.161f*U,peak+.619f*U,.213f,.246f,lemon,8);
                for(int i=0;i<6;i++)
                {
                    var post=peak+Dir(Turn*i/6)*.236f;
                    a.Beam(post+.124f*U,post+.642f*U,.048f,.044f,oak);
                }
                a.Rod(peak+.619f*U,peak+.749f*U,.396f,.248f,copper,8);
                a.Rod(peak+.749f*U,peak+1.426f*U,.249f,.032f,indigo,8);
                a.Ball(peak+1.438f*U,V(.078f,.104f,.078f),lemon,6);
                a.Glow(peak+.38f*U,.683f,lemon);
            }
            else
            {
                var chimney=apex+.942f*s*R+depth*.682f*F;
                a.Box(chimney-.76f*U,V(.392f,2.84f,.443f),mauve);
                for(int i=0;i<3;i++)
                    a.Box(chimney+(.387f+i*.129f)*U,V(.489f,.089f,.493f),i==1?oak:clay);
                a.Box(chimney+.694f*U,V(.317f,.024f,.335f),night);
            }
        }
    }
}
