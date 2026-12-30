using System.Collections.Generic;
using UnityEngine;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public static class IslesGarden
    {
        public static void Build(TideLayout layout,TideArt art){foreach(var step in Steps(layout,art)){}}
        internal static System.Collections.IEnumerable Steps(TideLayout layout,TideArt art)=>new Isles(layout,art).Compose();
    }

    // The route and its geometry share the same bridge mouths and landing heights.
    // No art, random state or colliders survive a return through the paper gate.
    internal sealed partial class Isles
    {
        readonly TideLayout w;
        readonly TideArt a;
        readonly System.Random random;
        static readonly Vector3 U=Vector3.up, X=Vector3.right, Z=Vector3.forward;
        static Vector3 V(float x,float y,float z) => new Vector3(x,y,z);
        static Vector3 D(float degrees) => Quaternion.AngleAxis(degrees,U)*Z;
        static float Yaw(Vector3 dir) => Mathf.Atan2(dir.x,dir.z)*Mathf.Rad2Deg;
        static Vector3 Flat(Vector3 d) => V(d.x,0,d.z);
        float Rand(float min,float max) => Mathf.Lerp(min,max,(float)random.NextDouble());
        static Color Dye(Color c,float t) => Color.Lerp(c,t>0?Color.white:Color.black,Mathf.Abs(t));

        readonly Color pine=C("317d71"), jade=C("1c6470"), dark=C("263957"), brass=C("efa649"),
            gold=C("ffda76"), red=C("e5533e"), rose=C("f78775"), paint=C("fff0c7"), milk=C("fff9e6"),
            timber=C("874634"), beam=C("533447"), blue=C("4479a4"), sea=C("4ac4ca"),
            grass=C("9fcc68"), straw=C("eaba69"), chalk=C("f4dfbb"), stone=C("8ba7ae");

        sealed class Cay
        {
            public readonly Vector3 p;
            public readonly float r;
            public readonly Color turf;
            public readonly List<Vector3> exits=new List<Vector3>();
            public Cay(float x,float y,float z,float radius,string hex)
            { p=V(x,y,z);r=radius;turf=C(hex); }
            public Vector3 At(float x,float z) => p+V(x,0,z);
            public Vector3 Mouth(Cay to) => p+Flat(to.p-p).normalized*(.89f*r);
        }

        readonly Cay quay=new Cay(0,0,0,11.5f,"abc95e"), mill=new Cay(0,2,27,11,"a6cc64"),
            haven=new Cay(-27,6,39,10,"e3ba61"), arch=new Cay(-17,10,66,10,"8bc875"),
            peak=new Cay(14,13,68,13,"99cf77"), ledge=new Cay(40,8,42,11,"78ba73"),
            dairy=new Cay(30,5,11,10,"cad360"), web=new Cay(-53,4.5f,21,11,"a5bb78"),
            guard=new Cay(47,12,75,11,"b0c784");

        internal Isles(TideLayout layout,TideArt art)
        { w=layout;a=art;random=new System.Random(w.seed); }

        internal System.Collections.IEnumerable Compose()
        {
            w.sky=C("358ee3");w.mist=C("d6f1ff");w.sun=C("fff2cd");w.ambient=C("bdcee9");
            w.voidY=-6.5f;w.fogStart=43;w.fogEnd=180;w.spawn=quay.p;w.yaw=0;
            Cay[] circuit={quay,mill,haven,arch,peak,ledge,dairy,quay};
            w.Trail(quay.p);
            for(int i=1;i<circuit.Length;i++)
            {
                var from=circuit[i-1];var to=circuit[i];
                Connect(from,to,i==3||i==6,i==1?5.6f:4.9f);
                w.Trail(from.Mouth(to),to.Mouth(from),to.p);
            }
            Connect(haven,web,false,4.4f);
            Connect(peak,guard,false,4.6f);
            Cay[] all={quay,mill,haven,arch,peak,ledge,dairy,web,guard};
            yield return null;
            foreach(var island in all){Island(island);yield return null;}
            Ground();yield return null;
            Stops();yield return null;
            foreach(var item in Landmarks())yield return null;
            yield return null;
            Horizon();yield return null;
            foreach(var island in all){Meadow(island);yield return null;}
            foreach(var step in WindPress.Assemble(w,a))yield return null;
        }

        void Stops()
        {
            w.Label("初风渡",quay.p);
            w.Label("折翼风磨",mill.p);
            w.Label("暖穗坡",haven.p);
            w.Label("望云台",peak.p);
            w.Label("听松崖",ledge.p);
            w.Label("云乳驿",dairy.p);
            w.Label("蛛网台",web.p);
            w.Label("试甲场",guard.p);

            var launch=mill.At(2,6);
            var stop=peak.At(-3,-6);
            var up=mill.At(6.3f,-1);
            var upEnd=ledge.At(-5,-2);
            var down=peak.At(2,-8);
            var downEnd=dairy.At(-3,4);
            w.At(-11,Site.Current,"云上风眼",launch,Yaw(stop-launch),1,"借风上望云台",stop,4.4f);
            w.At(-12,Site.Ride,"东崖风道",up,Yaw(upEnd-up),1,"飞向听松崖",upEnd,3.7f);
            w.At(1908,Site.Ride,"白纸滑翼",down,Yaw(downEnd-down),1,"乘翼回云乳驿",downEnd,5.2f);
            Flight(launch,stop,4.5f,sea);
            Flight(up,upEnd,2.8f,gold);
            Flight(down,downEnd,2.8f,rose);

            w.At(1935,Site.Gadget,"问路灯偶",quay.At(-3.4f,4),136,1,"照亮近桥",mill.p);
            w.At(1905,Site.Gadget,"双袋鼓风器",quay.At(3.4f,5),218,1,"试风",launch);
            w.At(1857,Site.Gadget,"双筒观风镜",mill.At(-2.6f,5.6f),24,1,"远望落台",stop);
            w.At(1898,Site.Gadget,"铜环地仪",arch.At(3.2f,3),209,1,"对准风路",peak.p);
            w.At(2004,Site.Resident,"邮粒冰",dairy.At(2.8f,-1.1f),294,1,"招手");
            w.At(2003,Site.Resident,"蓝叠句",haven.At(-1.6f,3.4f),151,1,"招手");
            w.At(1892,Site.Resident,"邵测晴",peak.At(-5.7f,3),140,1,"看风向",downEnd);
            w.At(1899,Site.Wildlife,"橘角幼龙",mill.At(3.7f,-4.7f),320,1,span:1.35f);
            w.At(1934,Site.Wildlife,"藏签雀",quay.At(-5.8f,-1),93,1,span:1.65f);
            w.At(1939,Site.Wildlife,"翼耳风狐",ledge.At(-4,3),223,1,span:1.7f);
            // The dragon circles nine metres above the cliff. Route to a
            // lookout, keeping the flight centre and radius for its motion.
            w.At(1855,Site.Wildlife,"碧翅巡龙",peak.p+V(-7,9,-10),224,1.5f,target:peak.At(6.25f,2.9f),span:8.5f);
            w.At(1878,Site.Practice,"铜蓝镇桥甲",guard.p,260,1,"切磋");
            w.At(1865,Site.Enemy,"缚票蛛",web.p,57);
            w.At(1913,Site.Scenic,"玄羽风牌",quay.p+V(-5.8f,3.3f,6.5f),140);
            w.At(1891,Site.Scenic,"白梭试翼",V(12,12.5f,23),72,1.2f,"",V(38,16,36),9);
            w.At(1919,Site.Scenic,"夜帆空船",V(-36,21,62),90,2.3f,"",V(-9,22,79),24);
            w.At(1927,Site.Scenic,"鳐形巡空艇",V(29,24,56),327,1.7f,"",V(18,26,76),15);
        }

        System.Collections.IEnumerable Landmarks()
        {
            // At the landing the first bridge frames the city. The dark vane is hung
            // clear of the two-way path, directly over the copper pin.
            Mast(quay.At(-7.1f,6.5f),4.3f,red);
            a.Beam(quay.p+V(-7.1f,3.95f,6.5f),quay.p+V(-5.2f,3.95f,6.5f),.085f,.09f,beam);
            Mast(quay.At(6.3f,7.2f),3.45f,jade);
            Kite(quay.At(6.3f,7.2f)+U*2,V(10,8.1f,13),1.08f,red);
            yield return null;
            Pines(quay,(-8,-4,5.8f),(-8.8f,-1,3.6f),(4,-8.3f,4.5f));
            yield return null;
            Mill(mill.At(-6.5f,-2.8f),1,-18,true);
            Pines(mill,(-6.3f,-6.4f,4),(-5.8f,7.2f,3.1f));
            Mast(mill.At(5,6),3.6f,jade);
            Kite(mill.p+V(5,2,6),V(13,11,37),1.55f,jade);
            Kite(mill.p+V(5,2,6),V(16,9.8f,35),.83f,red);
            yield return null;
            Lodge(haven.At(-6,1.9f),-69,red);
            Mast(haven.At(-4.5f,5.9f),3.3f,red);
            Mast(haven.At(.6f,6.8f),3.9f,red);
            yield return null;
            Pines(haven,(5.9f,4.2f,4.8f),(7.7f,2.3f,3.9f),(-1.8f,-7.4f,5.2f));
            yield return null;
            Alcove(arch.At(-2,5.6f),-28);
            yield return null;
            Pines(arch,(-7,-.5f,6.5f),(-6.8f,3.5f,4.9f),(1,7.7f,3.4f));
            RoseTree(arch.At(6,5),5.1f);
            yield return null;
            Tower(peak.At(2,7.6f),1,true);
            yield return null;
            Mast(peak.At(-8,5.3f),5.2f,red);
            Mast(peak.At(7.6f,5.5f),4.5f,red);
            yield return null;
            Pines(peak,(-8,7.6f,4),(-5.6f,9.6f,5.3f),(6.5f,8.8f,4.8f));
            RoseTree(peak.At(-9.6f,-5),5.5f);
            Kite(peak.p+V(7.6f,2,5.5f),V(30,24,74),1.4f,jade);
            yield return null;
            Pines(ledge,(5.6f,4.8f,7.4f),(8.3f,1.8f,5.2f),(7.5f,-1,4),(-2,8.6f,4.8f));
            Mast(ledge.At(-7.5f,2.6f),3.6f,jade);
            yield return null;
            Lodge(dairy.At(6.7f,1.1f),90,jade);
            Pines(dairy,(.5f,-7.8f,5.3f),(6.4f,-4.8f,4.6f));
            Mast(dairy.At(-4,-6.6f),3.9f,red);
            yield return null;
            Arena(web,rose);
            yield return null;
            Arena(guard,sea);
        }
    }
}
