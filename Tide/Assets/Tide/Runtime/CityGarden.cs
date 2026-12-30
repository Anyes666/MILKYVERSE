using UnityEngine;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    // The upper promenade is a continuous belvedere. Its arcades shelter a
    // second walk at canal level. Both itineraries work in either direction.
    public static partial class CityGarden
    {
        public static void Build(TideLayout w,TideArt a){foreach(var step in Steps(w,a)){}}
        internal static System.Collections.IEnumerable Steps(TideLayout w,TideArt a)=>new Garden(w,a).Build();

        // Also used to test the sightline to actors on the lower canal.
        internal const float PromenadeY=7, PromenadeHalfWidth=39, PromenadeStart=-10, PromenadeEnd=9;

        sealed partial class Garden
        {
            readonly TideLayout w;
            readonly TideArt a;
            readonly System.Random random;
            const float High=PromenadeY, Pool=-.5f, Bridge=45, Iris=30, Court=87;
            static readonly Vector3 U=Vector3.up, R=Vector3.right, F=Vector3.forward;
            static Vector3 V(float x,float y,float z) => new Vector3(x,y,z);
            static Vector3 Ray(float radians) => V(Mathf.Sin(radians),0,Mathf.Cos(radians));
            static readonly Color
                chalk=C("fff1cf"), plaster=C("fff5e8"), stone=C("dfc7b2"), honey=C("ffcb78"),
                gold=C("d99554"), shade=C("ad91a0"), ink=C("45395d"), shadow=C("72668a"),
                tile=C("285380"), blue=C("368da7"), glass=C("64ded6"), mint=C("a4efda"),
                wood=C("824c58"), orange=C("e87d5e"), ruby=C("bd356a"), pink=C("ff6f98"),
                peach=C("ffa89f"), light=C("fff2ac"), leaf=C("317772"), jade=C("67ab7d"),
                slate=C("8596aa"), pearl=C("efdbc5"), poolTile=C("aabaca");
            float Pick(float lo,float hi) => Mathf.Lerp(lo,hi,(float)random.NextDouble());
            public Garden(TideLayout world,TideArt art)
            {
                w=world; a=art; random=new System.Random(w.seed);
            }

            public System.Collections.IEnumerable Build()
            {
                w.spawn=V(0,High,0);
                w.sky=C("7787d6"); w.mist=C("ffd5cb"); w.sun=C("ffe0ba");
                w.ambient=C("c8cff4"); w.fogStart=38; w.fogEnd=134; w.voidY=-2.8f;
                a.Water(V(0,Pool,40),new Vector2(290,290),C("36a6b9"));
                Streets();yield return null;
                Pavilion();yield return null;
                foreach(var item in Facades())yield return null;
                yield return null;
                LightAndFlowers();yield return null;
                Skyline();yield return null;
                FlowerLane();yield return null;
                LanternBank();yield return null;
                Underpass();yield return null;
                KilnStair();yield return null;
                FlowerGallery.Build(a);yield return null;
                SpirePlaza.Build(a);yield return null;
                PorchBay.Build(a);yield return null;
                w.petals=new CityPetals(w,a);yield return null;
                foreach(var piece in RoseDistrict.Steps(w))yield return null;
                Places();yield return null;
            }

            void Places()
            {
                w.At(1923,Site.Resident,"洛潮纱",V(-4.2f,High,5.4f),145);
                w.At(1871,Site.Resident,"尹奉旗",V(-18.5f,High,40.8f),210);
                w.At(1900,Site.Resident,"蓝逐沫",V(18.4f,0,21),-118);
                w.At(2007,Site.Resident,"盏底漪",V(4.6f,0,27),-118);
                w.At(1888,Site.Wildlife,"映灯鹿",V(20,0,13),-55,span:1.45f);
                w.At(1873,Site.Scenic,"执戟门像",V(-34.6f,High,6),125,1.4f);
                w.At(1889,Site.Practice,"白瓷步偶",V(29,High,-1),-78,action:"练习破势");
                w.At(1941,Site.Gadget,"水纹立镜",V(4.3f,High,6),205,action:"转动立镜",target:V(-16.7f,0,30));
                w.At(1932,Site.Gadget,"蝶翼折舱",V(18.3f,High,28),-105,action:"翻开彩窗",target:V(14,0,30));
                w.At(1926,Site.Gadget,"花影测深杆",V(-16.9f,0,40),80,action:"探测水深",target:V(-13,Pool,42));
                w.At(1862,Site.Gadget,"双轮升降座",V(27.5f,0,45),-90,action:"乘升降座",target:V(24.7f,High,45),span:3);
                w.At(1937,Site.Boat,"泡窗小艇",V(16.25f,0,18.5f),-90,action:"横渡花池",target:V(-16.25f,0,18.5f),span:6.8f);
                w.At(1942,Site.Boat,"蓬顶摆渡舟",V(0,0,38),0,action:"穿过桥洞",target:V(0,0,56.5f),span:5.2f);
                w.At(1924,Site.Enemy,"墨岸豹",V(-37,0,50),150);
                w.At(1929,Site.Enemy,"云灯鳐",V(38,0,51),202);
                // A staggered pack on the west compass. Leave the ramp and the east solo fight clear.
                w.At(1897,Site.Enemy,"锈钟匠",V(-34,0,52),155);
                w.At(1911,Site.Enemy,"八脚巡架",V(-36,0,57),165);
                w.At(1910,Site.Boss,"吞标獠",V(0,0,Court));

                w.Label("白墙花街",w.spawn);
                w.Label("花巷",V(-15,High,-19));
                w.Label("沉水环亭",V(0,0,24));
                w.Label("清峡水桥",V(0,9,Bridge));
                w.Label("浅水灯径",V(0,0,12.5f));
                w.Label("双轮升降座",V(27.5f,0,45));
                w.Label("露天拱殿",V(0,0,Court));
                w.Trail(w.spawn, V(-20,High,1),V(-30,High,5),V(-30,High,9),V(-30,0,37),
                    V(-30,0,40),V(-20,0,40),V(-20,0,30),V(-6,0,30),V(-4,0,34),V(0,0,36),
                    V(4,0,34),V(6,0,30),V(20,0,30),V(20,0,40),V(30,0,40),V(30,0,37),
                    V(30,High,9),V(30,High,5),V(20,High,5),V(20,High,Bridge));
                for(int i=4;i>=-4;i--) w.Trail(V(4*i,Crest(i),Bridge));
                w.Trail(V(-20,High,Bridge),V(-20,High,4),V(0,High,4),w.spawn);
            }

            void Terrace(float left,float right,float south,float north,float y,Color color)
            {
                Vector3 p=V((left+right)*.5f,y,(south+north)*.5f);
                a.Floor(p,new Vector2(right-left,north-south),y==0?1.5f:.62f,color);
            }

            void Inlay(Vector3 p,float width,float depth,Color color)
            {
                var h=R*(width*.5f);
                var v=F*(depth*.5f);
                a.Quad(p-h-v,p-h+v,p+h+v,p+h-v,color);
            }

            void Streets()
            {
                Terrace(-PromenadeHalfWidth,PromenadeHalfWidth,PromenadeStart,PromenadeEnd,High,pearl);
                UnderpassShell();
                for(int side=-1;side<=1;side+=2)
                {
                    float x=side*20, outer=side*30;
                    Terrace(x-4,x+4,9,48,High,pearl);
                    Terrace(x-4,x+4,9,65,0,poolTile);
                    Terrace(side<0?-47:24,side<0?-24:47,37,86,0,side<0?stone:poolTile);
                    Terrace(x-4,x+4,65,86,0,slate);
                    a.Path(V(outer,High,9),V(outer,0,37),7,.5f,side<0?stone:pearl);
                    Ramp(V(outer,High,9),V(outer,0,37),side>0);
                    Arcade(side);
                    // Island and shore have level, accessible crossings on both sides.
                    a.Path(V(side*7.8f,0,Iris),V(side*16,0,Iris),4.8f,.48f,pearl);
                    SmallBridge(side);
                }
                a.Path(V(-20,High,48),V(-20,0,72),7,.56f,stone);
                Ramp(V(-20,High,48),V(-20,0,72),true);
                // Stepped footings end below the underside of the return stair.
                // A single tall blocker here would protrude through its lower run.
                for(int i=0;i<5;i++)
                {
                    float top=High*(10-i*2)/24f-.58f;
                    var center=V(-20,top*.5f-.3f,61+i*2);
                    var size=V(6.9f,top+.6f,2);
                    a.Box(center,size,shadow);
                    a.Block(center,size);
                }
                Terrace(24,26,42,48,High,pearl);
                Terrace(-16,16,56,65,0,pearl);
                a.Path(V(0,0,65),V(0,0,74),8,.64f,stone);
                for(int side=-1;side<=1;side+=2)
                    a.Path(V(side*13f,0,82),V(side*16f,0,82),6,.64f,stone);
                Arena();
                ArchBridge();
                LampsWalk();
            }

            static float Crest(int i) => 9-i*i*.125f;

            // Keep the centre of the canal clear for the covered boat.
            static float Deck(float x)
            {
                int i=Mathf.FloorToInt(x*.25f);
                return Mathf.Lerp(Crest(i),Crest(i+1),x*.25f-i);
            }

            void ArchBridge()
            {
                for(int i=-4;i<4;i++)
                {
                    var from=V(i*4,Crest(i),Bridge);
                    var to=V(i*4+4,Crest(i+1),Bridge);
                    a.Path(from,to,6,.55f,chalk);
                    for(int side=-1;side<=1;side+=2)
                    {
                        var p=from+side*F*2.84f;
                        var q=to+side*F*2.84f;
                        Railing(p,q,true);
                        a.Beam(p-.4f*U,q-.4f*U,.4f,.3f,gold);
                        a.Beam(p+U*.018f-side*F*.55f,q+U*.018f-side*F*.55f,.15f,.03f,blue);
                    }
                }
                for(int i=-16;i<16;i++)
                {
                    Vector3 p=V(i,6.95f-.032f*i*i,Bridge);
                    Vector3 q=V(i+1,6.95f-.032f*(i+1)*(i+1),Bridge);
                    var top1=V(i,Deck(i)-.32f,Bridge);
                    var top2=V(i+1,Deck(i+1)-.32f,Bridge);
                    a.Beam(top1+.33f*U-F*2.16f,top1+.33f*U+F*2.16f,.033f,.017f,stone);
                    if(i%4==0)
                    {
                        var g=top1+U*.347f;
                        var e=V(i+.6f,Deck(i+.6f)+.027f,Bridge);
                        a.Tri(g-F*.26f,g+F*.26f,e,blue);
                        a.Tri(e-F*.26f,e+F*.26f,V(i+1.2f,Deck(i+1.2f)+.027f,Bridge),honey);
                    }
                    a.Quad(p-F*2.92f,q-F*2.92f,q+F*2.92f,p+F*2.92f,ink);
                    for(int side=-1;side<=1;side+=2)
                    {
                        Vector3 offset=side*F*2.92f;
                        Panel(p+offset,top1+offset,top2+offset,q+offset,side<0,shade);
                        a.Beam(p+offset,q+offset,.34f,.47f,i%2==0?stone:pearl);
                        a.Beam(p+offset+.35f*U,q+offset+.35f*U,.24f,.13f,honey);
                        if(i%4==0) Pendant(p+offset*1.08f,1);
                    }
                }
                for(int side=-1;side<=1;side+=2)
                    a.Block(V(side*14.7f,1.2f,Bridge),V(2.6f,4,6));
            }

            void Panel(Vector3 p,Vector3 q,Vector3 r,Vector3 s,bool front,Color c)
            {
                if(front) a.Quad(p,q,r,s,c);
                else a.Quad(s,r,q,p,c);
            }

            void Ramp(Vector3 from,Vector3 to,bool steps)
            {
                for(int side=-1;side<=1;side+=2)
                {
                    var offset=side*3.36f*R;
                    Railing(from+offset,to+offset,false);
                    a.Beam(from+offset-.31f*U,to+offset-.31f*U,.46f,.48f,blue);
                    a.Beam(from+.8f*offset+.012f*U,to+.8f*offset+.012f*U,.14f,.024f,gold);
                }
                // The character follows the continuous ramp behind these shallow nosings.
                int n=steps?48:21;
                for(int i=0;i<n;i++)
                {
                    Vector3 p=Vector3.Lerp(from,to,(i+.5f)/n);
                    if(steps)
                        a.Box(p-.04f*U,V(6.3f,.16f,(to.z-from.z)/n),i%4==0?orange:stone);
                    else a.Beam(p-2.5f*R,p+2.5f*R,.045f,.035f,pearl);
                }
            }

            void LampsWalk()
            {
                // An unbroken, slightly recessed foundation carries the separated
                // slabs, so the lit stepping stones are also safe on touch.
                a.Path(V(-16,-.06f,12.5f),V(16,-.06f,12.5f),3.8f,.45f,slate);
                for(int i=0;i<16;i++)
                {
                    Vector3 p=V(-15+i*2,0,12.5f+.23f*Mathf.Sin(i*1.5f));
                    a.Floor(p,new Vector2(1.9f,3.6f),.36f,i%2==0?poolTile:pearl,2*Mathf.Cos(i));
                    if(i%3==0)
                    {
                        var foot=p+(i%2==0?-2.3f:2.3f)*F;
                        a.Rod(foot-U,foot+.22f*U,.33f,.26f,tile,6);
                        Lamp(foot+.55f*U,.44f);
                    }
                }
            }
        }
    }
}
