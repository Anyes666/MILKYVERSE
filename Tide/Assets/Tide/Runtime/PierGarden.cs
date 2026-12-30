using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    /// <summary>晾潮埠. All dimensions and landmarks share the walk surface's metre scale.</summary>
    public sealed partial class PierGarden
    {
        readonly TideArt a;
        readonly TideLayout w;
        readonly System.Random rng;
        readonly Color bark = C("71402f"), heart = C("a65b39"), shade = C("4b3140"), sand = C("deb675");
        readonly Color brass = C("ecaa4a"), ivory = C("ffebba"), red = C("c44d3b"), teal = C("197c81");
        readonly Color granite = C("7c8180"), chalk = C("d4c9a5"), leaf = C("638d45"), lime = C("92b94c");
        const float NorthLimit = 60, SouthLimit = -36, EastLimit = 50;
        const float Waterline = -.4f;
        const float LowerBridge = -19, MillBridge = 24, VillageBridge = 3;

        PierGarden(TideLayout layout, TideArt art)
        {
            a = art;
            w = layout;
            rng = new System.Random(w.seed);
        }

        public static void Build(TideLayout w, TideArt a)
        {
            foreach(var step in BuildSteps(w,a)){}
        }

        internal static System.Collections.IEnumerable BuildSteps(TideLayout w, TideArt a)
        {
            var pier = new PierGarden(w, a);
            w.spawn = P(0, 0, -14);
            w.yaw = 0;
            w.voidY = -5;
            w.sky = C("56b2ea");
            w.mist = C("e0f2eb");
            w.sun = C("ffebbf");
            w.ambient = C("b9cde6");
            w.fogStart = 37;
            w.fogEnd = 145;
            pier.Surface();
            pier.Lanes();
            pier.Bridge(VillageBridge, 5.5f, true);
            pier.Bridge(MillBridge, 4.6f, false);
            pier.Bridge(LowerBridge, 4.6f, false);
            yield return "PierGarden.bridges";
            pier.Hamlet();
            yield return "PierGarden.hamlet";
            pier.Lodge();
            yield return "PierGarden.lodge";
            pier.Mill(G(18.7f,31.4f));
            pier.Nursery();
            pier.Gateways();
            yield return "PierGarden.gates";
            pier.Creek();
            pier.Groves();
            yield return "PierGarden.groves";
            pier.Horizon();
            pier.Dress();
            pier.Approach();
            pier.PottingBench();
            pier.Shopfronts();
            yield return "PierGarden.shops";
            pier.Places();
            a.HearthLight(G(-17,30));
            foreach(var step in pier.Library())yield return step;
            yield return "PierGarden.library";
            pier.LanternWalk();
            yield return "PierGarden.lanterns";
        }

        static Vector3 P(float x, float y, float z) => new Vector3(x, y, z);
        static Vector3 G(float x, float z) => P(x, Rise(z), z);
        static Vector3 Y(float h) => new Vector3(0, h, 0);
        static Vector3 X(float h) => new Vector3(h, 0, 0);
        static Vector3 Z(float h) => new Vector3(0, 0, h);
        static float Rise(float z) => Clamp(z - 36, 0, 14) * .3f;
        float R(float min, float max) => Lerp(min, max, (float)rng.NextDouble());
        Color Tint(Color c, float v = .09f) => Color.Lerp(c, rng.Next(2) == 0 ? shade : ivory, R(.01f, v));

        void Places()
        {
            // None of these people stand in the lane swept by a traveller arriving from a door.
            w.At(2001, Site.Resident, "余留白", G(-3.45f, -17.6f), 59, action:"看路标", target:G(0,-25));
            w.At(2002, Site.Resident, "竹添勺", P(-18, .072f, 30), 151, action:"接热奶");
            w.At(2009, Site.Resident, "舷灯零", P(14, .074f, -13.6f), 201, action:"看检修");
            w.At(2006, Site.Resident, "焦糖秤", G(-8.2f, -9.65f), 128, action:"看秤盘");
            w.At(1854, Site.Resident, "杜双屐", G(2.3f, .35f), 210, action:"听桥板");
            w.At(1920, Site.Resident, "姜一铆", P(16.35f, .07f, -5.6f), 318, action:"试窗闩");
            w.At(1933, Site.Resident, "蒲满盆", G(-27.7f, 6), 132, action:"看浇花");
            w.At(1943, Site.Resident, "顾听栈", G(13.6f, 26.9f), 240, action:"听木响");

            w.At(1860, Site.Enemy, "墨岩伏兽", G(-37, -10), 96);
            w.At(1872, Site.Wildlife, "白角引路兽", G(14.75f, 11.5f), 260, span:1.65f);
            w.At(1893, Site.Wildlife, "绒尾拾果兽", G(-31, 25), 115, span:2.55f);
            w.At(1925, Site.Scenic, "托盘小侍", P(-15.25f, .072f, 28.83f), 240, .86f);
            w.At(1945, Site.Scenic, "翻页小匠", P(-22.4f, .072f, 28), 114, .9f);

            w.At(1946, Site.Gadget, "折箱锤台", P(19.5f, .07f, -5), 0, action:"敲试桩");
            w.At(1852, Site.Gadget, "工坊扳手台", P(24.25f, .07f, -5.4f), 330, action:"试扳手");
            w.At(1880, Site.Gadget, "旧式照相机", P(-2.4f, 4.28f, 51), 150, action:"对焦", target:G(18, 30));
            w.At(1918, Site.Gadget, "玻璃育苗箱", G(-31, 10), 145, action:"开合苗窗");
            w.At(1921, Site.Gadget, "鞍带练习架", G(33, -17), 240, action:"试搭扣");
            w.At(1936, Site.Gadget, "手折路页", G(-3.15f, -6.4f), 127, action:"看三门");
            w.At(1874, Site.Practice, "挂穗试刃", G(39, -10), 270, action:"试刃");
            w.At(1947, Site.Scenic, "蓝翼货车", G(20.5f, -16), 243, action:"转车轮");

            w.Label("晾潮埠", w.spawn);
            w.Label("西去旧路", G(0, -25));
            w.Label("花溪桥", P(8, BridgeY(8), VillageBridge));
            w.Label("溪边工坊", G(21, -2.6f));
            w.Label("歇脚室", P(-17, .072f, 26));
            w.Label("风车", G(19, 26));
            w.Label("望溪台", P(0, 4.28f, 51));
            w.Label("墨岩滩", G(-34, -10));

            // Cross at the mill, enter the lodge from its east side and return by
            // the flower garden. The loading apron and lower bridge are a shortcut.
            w.Trail(w.spawn, G(-1,-9), G(-.3f,-4), G(0,3),
                G(3,3), P(5,BridgeY(5),3), P(8,BridgeY(8),3), P(11,BridgeY(11),3), G(13,3),
                G(16,3), G(18,8), G(17.5f,15), G(16,20), G(16,24),
                G(13,24), P(11,BridgeY(11),24), P(8,BridgeY(8),24), P(5,BridgeY(5),24), G(3,24),
                G(-3,24), G(-7,27.5f), P(-11,.072f,27.5f), P(-13,.072f,26.5f), P(-17,.072f,26.5f), G(-17,22),
                G(-12,20), G(-13,14), G(-18,8), G(-23,5), G(-14,3), G(-6,3.5f), G(-.3f,-4), w.spawn);

            // Keep distant vistas off the open south pass. The lodge is built in full 3D.
            w.Vista(5, P(-5, -.6f, 68), 42, -5);
            w.Vista(33, P(59, -2, 11), 44, 86);
            w.Vista(74, P(-58, -1.5f, 22), 38, -84);
            w.Vista(53, P(-36, 6.5f, -137), 39, 184);
        }
    }
}
