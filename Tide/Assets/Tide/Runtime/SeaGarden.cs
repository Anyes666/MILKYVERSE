using System;
using UnityEngine;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    /// <summary>The sea has a dry perimeter. Nothing on the water is a prerequisite.</summary>
    public static partial class SeaGarden
    {
        static Vector3 P(float x, float y, float z) => new Vector3(x,y,z);
        static Vector3 Up(float y) => Vector3.up * y;
        const float Turn = 2f * Mathf.PI;

        // Leave the platform broadside. Position and tangent are continuous at the mooring.
        public static Vector3 WhalePosition(float t)
        {
            float angle = Turn * t;
            return P(13.6f * Mathf.Sin(angle), -1.8f, 34.5f - 12f * Mathf.Cos(angle));
        }

        public static Vector3 BoatLanding(int id, bool end) =>
            P(id == 1875 ? -33.5f : 33.5f, 1.15f, end ? 20 : 0);

        public static void Build(TideLayout w,TideArt a){foreach(var step in Steps(w,a)){}}
        internal static System.Collections.IEnumerable Steps(TideLayout w,TideArt a)=>new Bay(w,a).Draw();

        // The apothem, not the circumradius, is also the distance to the foot of a ramp.
        readonly struct Cape
        {
            public readonly Vector3 p;
            public readonly float r;
            public Cape(float x, float y, float z, float radius) { p=P(x,y,z); r=radius; }
        }

        // Shoreline's top polygon contains this inscribed circle.
        internal const float HeadY=5, HeadRadius=6.5f;
        enum Road { Cliff, Planks, Stone }
        sealed partial class Bay
        {
            readonly TideLayout w;
            readonly TideArt a;
            readonly System.Random random;
            readonly Color ink=C("233450"), dark=C("203f4e"), teal=C("217579"), jade=C("61b7a4"),
                white=C("fff3cf"), gold=C("f6b760"), bronze=C("b46839"), light=C("ffe4a1"),
                shell=C("e7c092"), terra=C("c05139"), wood=C("925445"), plum=C("6d4451"),
                stone=C("aa7f77"), warm=C("d99373"), foam=C("cbffff"), pink=C("ff7390");

            readonly Cape head=new Cape(0,HeadY,0,HeadRadius), slip=new Cape(0,.95f,15.75f,3.45f),
                west=new Cape(-24,1.15f,0,7), gear=new Cape(-24,1.15f,20,6.5f),
                high=new Cape(-43,7,39,7), bell=new Cape(-43,5,57,6.5f),
                reef=new Cape(-24,1.15f,38,4.5f), fork=new Cape(-21,2.25f,57,7),
                arena=new Cape(-21,2.25f,84,17), watch=new Cape(10,4,79,5.5f),
                arch=new Cape(0,1.35f,60,4.2f), cove=new Cape(14,2.25f,55,6.5f),
                lamp=new Cape(35,6.75f,55,8), cabin=new Cape(35,2.35f,31,5.5f),
                ferry=new Cape(24,1.15f,20,7), east=new Cape(24,1.15f,0,7);

            public Bay(TideLayout w,TideArt a)
            {
                this.w=w;
                this.a=a;
                random=new System.Random(w.seed);
            }
            float R(float lo,float hi) => Mathf.Lerp(lo,hi,(float)random.NextDouble());
            static Vector3 Ray(float angle) => P(Mathf.Sin(angle),0,Mathf.Cos(angle));
            static Vector3 Radial(float angle) => P(Mathf.Cos(angle),Mathf.Sin(angle),0);

            public System.Collections.IEnumerable Draw()
            {
                w.spawn=head.p;
                w.yaw=0;
                w.voidY=-.62f;
                w.sky=C("485a96");
                w.mist=C("ffb57e");
                w.ambient=C("e3d3ee");
                w.sun=C("ffe1a5");
                w.fogStart=43;
                w.fogEnd=172;

                Waterline();yield return null;
                foreach(var cape in new[]{head,slip,west,gear,high,bell,reef,fork,arena,
                    watch,arch,cove,lamp,cabin,ferry,east}){Shoreline(cape);yield return null;}

                // Follow the sunlit high path out and the lee of the lighthouse back.
                w.Trail(head.p);
                Link(head,west,6.4f,Road.Cliff);
                Link(west,gear,5.6f,Road.Stone);
                Link(gear,high,6.1f,Road.Cliff);
                Link(high,bell,5.4f,Road.Cliff);
                Link(bell,fork,4.8f,Road.Planks);
                Link(fork,arch,5.1f,Road.Planks);
                Link(arch,cove,4.7f,Road.Planks);
                Link(cove,lamp,5.6f,Road.Stone);
                yield return null;
                Link(lamp,cabin,6.8f,Road.Cliff);
                Link(cabin,ferry,4.8f,Road.Planks);
                Link(ferry,east,6,Road.Stone);
                Link(east,head,6.4f,Road.Cliff);

                // A flat way around the headland, a second exit from the arena and a
                // short ramp reaching the whale below the high observation terrace.
                Link(gear,reef,4.7f,Road.Planks,false);
                Link(reef,fork,5,Road.Stone,false);
                Link(fork,arena,6,Road.Stone,false);
                Link(arena,watch,5.4f,Road.Stone,false);
                Link(watch,cove,4.6f,Road.Planks,false);
                Link(head,slip,5.1f,Road.Planks,false);
                foreach(int id in new[]{1875,1922})
                    for(int end=0;end<2;end++) Jetty(id,end==1);

                yield return null;
                Outlook();yield return null;
                CliffRoad();yield return null;
                foreach(var item in Harbour())yield return null;
                yield return null;
                Beacon();yield return null;
                Lock();yield return null;
                foreach(var item in CoastDetails())yield return null;
                yield return null;
                SunsetOutcrop();yield return null;
                Registers();yield return null;
                KeelWalk.Build(a);yield return null;
                w.keel=new KeelGauge(w,a);yield return null;
            }

            void Registers()
            {
                w.At(1896,Site.Whale,"驮星湾",WhalePosition(0),90,1,"向鲸招手",P(0,.95f,18.5f),19);
                w.At(1875,Site.Boat,"高帆木船",P(-36.6f,-.72f,0),0,1,"扬帆",P(-36.6f,-.72f,20),6);
                w.At(1922,Site.Boat,"青翼泊舟",P(36.6f,-.65f,0),0,1,"乘舟",P(36.6f,-.65f,20),5);
                w.At(1930,Site.Boss,"留岸七号",arena.p,168,1,"挑战");
                w.At(1928,Site.Resident,"乔描岸",P(-4.2f,5,-1.75f),48,1,"看海图");
                w.At(2005,Site.Resident,"豆钳鹅",P(-20.1f,1.15f,3.1f),205,1,"听钳声");
                w.At(2008,Site.Resident,"铃甲七",P(-26.7f,1.15f,16.6f),57,1,"试绞盘");
                w.At(1895,Site.Resident,"孟寻汊",P(-17.5f,2.25f,53.9f),225,1,"放浮叶");
                w.At(1938,Site.Resident,"戚铜扣",P(27.2f,1.15f,-3.7f),312,1,"试铜扣");
                w.At(1864,Site.Resident,"阮潜钟",P(32,2.35f,32.7f),128,1,"听潮管");
                w.At(1883,Site.Wildlife,"暖岩蜥",P(-40.3f,7,40),198,1,"",default,1.9f);
                w.At(1884,Site.Gadget,"旧吊臂",P(-20.32f,1.15f,17.2f),295,1,"收臂");
                w.At(1902,Site.Scenic,"抄潮小潜钟",P(-16.25f,-.23f,-3.7f),273,1,"观潮");
                w.At(1869,Site.Gadget,"听潮螺",P(3.75f,5,2.6f),224,1,"听海");
                w.At(1903,Site.Gadget,"扇贝潮盘",P(-2,.95f,15.1f),127,1,"翻开潮盘");
                w.At(1931,Site.Gadget,"回位潮环",P(21,1.15f,24),157,1,"转环渡湾",P(16.5f,2.25f,50.75f),4.8f);
                w.At(1894,Site.Gadget,"落舱灯亭",P(-46.45f,5,58.1f),114,1,"点灯");
                w.At(1904,Site.Gadget,"鱼尾浮舱",P(28.4f,1.15f,16.7f),304,1,"拨鱼尾");

                w.Label("望鲸岩",head.p);
                w.Label("观鲸栈道",slip.p);
                w.Label("晴日花崖",high.p);
                w.Label("回湾",fork.p);
                w.Label("青铜外闸",arena.p);
                w.Label("触潮灯塔",lamp.p);
                w.Label("舷窗工坊",cabin.p);
                w.Label("回位潮环",P(21,1.15f,24));
                w.Vista(72,P(39,-5.95f,114),79,16);
                w.Vista(95,P(0,-4.93f,-69),94,180);
                w.Vista(78,P(-93,-5.15f,48),46,-90);
            }
        }
    }
}
