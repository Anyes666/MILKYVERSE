using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public sealed partial class PierGarden
    {
        static float BridgeY(float x) => .85f * (1 - Pow((x-8)*.2f,2));
        // The side guards close the arch openings, so the stream bed is
        // not a through route. Only the deck is reachable from the banks.
        internal static bool OnDeckGrid(Vector3 p)=>p.x>=3&&p.x<=13&&
            (Abs(p.z-VillageBridge)<=2||Abs(p.z-MillBridge)<=2||Abs(p.z-LowerBridge)<=2);
        void Bridge(float z, float width, bool village)
        {
            int sections = 10;
            for(int k=0;k<sections;k++)
            {
                float x = k+3;
                var l = P(x,BridgeY(x),z);
                var r = P(x+1,BridgeY(x+1),z);
                a.Path(l,r,width,.22f,bark);
                // Two staggered wood slats sit on each of the continuous walk segments.
                for(int n=0;n<2;n++)
                {
                    var mid = Vector3.Lerp(l,r,.25f+.5f*n);
                    var ang = Quaternion.FromToRotation(Vector3.right,(r-l).normalized);
                    a.Cube(mid-Y(.035f),P((r-l).magnitude*.48f,.105f,width+.05f),ang,
                        Tint(n%2==0?C("cd8951"):C("d89b5e")));
                    foreach(int side in new[]{-1,1})
                    {
                        var nail = mid+P(0,.022f,side*(width*.5f-.54f));
                        a.Rod(nail,nail+Y(.018f),.04f,.036f,shade,5);
                    }
                }
                foreach(int side in new[]{-1,1})
                {
                    var e = Z(side*(width*.5f-.16f));
                    var p = l+e;
                    var q = r+e;
                    if (village)
                    {
                        float fillet = Pow((x-7.5f)/5, 2)*1.07f;
                        var bottom = Y(.27f+fillet);
                        // Cream voussoirs along the two faces of the arch.
                        var thickness = P((q-p).magnitude*.983f,.32f+fillet,.43f);
                        a.Cube((p+q-bottom)*.5f,thickness,Quaternion.FromToRotation(Vector3.right,(q-p).normalized),Tint(chalk,.21f));
                    }
                    if(k%2==0 || k==sections-1)
                    {
                        var post = k==sections-1?q:p;
                        bool end = k==0 || k==sections-1;
                        a.Rod(post-Y(.25f),post+Y(.95f),.126f,.102f,bark,6);
                        a.Rod(post+Y(.83f),post+Y(1.02f),.15f,.13f,brass,6);
                        if(end && village) Lantern(post+Y(1.03f),.66f);
                        if(!end) a.Ball(post+Y(1.03f),P(.144f,.11f,.144f),teal,6);
                    }
                    a.Rod(p+Y(.78f),q+Y(.78f),.074f,.074f,heart,6);
                    a.Rod(p+Y(.46f),q+Y(.46f),.035f,.035f,sand,5);
                    a.Beam(p+Y(.08f),q+Y(.08f),.17f,.19f,village?red:teal);
                }
            }
            foreach(int side in new[]{-1,1})
            {
                float face = z+side*(width*.5f-.16f);
                // Stop waders at the arch springing instead of letting the camera enter the deck.
                a.Block(P(8,.055f,face),P(9.98f,3.2f,.26f));
                foreach(float x in new[]{3.7f,12.3f})
                {
                    var p = P(x,-1,face);
                    a.Rod(p,p+Y(1.21f),.56f,.42f,village?granite:bark,7);
                }
                if(village)
                {
                    for(int i=0;i<9;i++)
                    {
                        float x=4.4f+i*.91f;
                        var pin = P(x,BridgeY(x)+.735f,face+.083f*side);
                        a.Sail(pin-X(.28f),pin+X(.28f),pin+P(.04f,-.45f,0),pin-P(.04f,.45f,0),
                            i%3==0 ? teal : i%3==1 ? red : brass, 0,0,.11f,.11f);
                    }
                }
            }
        }

        void Creek()
        {
            a.Water(P(8,Waterline,-1),new Vector2(12,74),C("41c4ce"));
            var ripple = C("d0f7e3");
            var mint = C("92dfd3");
            for(int i=0;i<134;i++)
            {
                float z=R(-36,35);
                float x=Stream(z)+R(-1.84f,1.84f);
                var p=P(x,Waterline+.036f,z);
                float half=R(.18f,.75f);
                Fleck(p,X(R(.017f,.066f)),P(R(-.23f,.23f),0,half),i%4==0 ? ripple : mint);
                if(i%4==0) Fleck(p+P(.15f,.005f,-.3f),X(.04f),Z(half*.54f),ripple);
            }
            for(int side=-1;side<=1;side+=2)
            {
                for(int k=-36;k<36;k++)
                {
                    float z=k+R(-.34f,.34f);
                    if(Abs(z-MillBridge)<2.7f || Abs(z-LowerBridge)<2.7f || Abs(z-VillageBridge)<3.2f) continue;
                    float x=Bank(z,side);
                    var rock = P(x-side*.64f,-.55f,z);
                    if(k%3!=0)
                    {
                        a.Rock(rock,P(R(.76f,1.38f),R(.44f,.79f),R(.84f,2.12f)),Tint(granite,.34f),k+101);
                        if(k%4==0)
                            a.Rock(rock-X(side*.72f)+Y(-.15f),P(.88f,.52f,1.2f),Tint(granite),k+58);
                    }
                    var verge = P(x+side*.27f,-.04f,z);
                    a.Grass(verge,.5f,6,Tint(leaf),k+123);
                    if(k%3==0) a.Flowers(verge,.49f,4,k%2==0?ivory:C("ed6792"),k+209);
                    if(k%7==0)
                    {
                        for(int j=0;j<4;j++)
                        {
                            var foot = rock+P(R(-.25f,.25f),0,R(-.43f,.43f));
                            var top = foot+P(side*.13f,R(.76f,1.23f),.07f);
                            a.Rod(foot,top,.028f,.018f,leaf,4);
                            a.Rod(top,top+Y(.19f),.054f,.038f,bark,5);
                        }
                    }
                }
            }
            // Source is a pool under the north shelf. Hide the upstream end of the sheet.
            for(int k=-3;k<=3;k++)
            {
                var top = P(8+k*1.14f, R(3.3f,5.1f),37.3f);
                a.Rock(P(top.x,-1,top.z),P(2.55f,top.y+1.64f,3.5f),Tint(granite,.35f),k+9);
            }
            a.Block(P(8,1.3f,36.7f),P(9,6,4.7f));

            // Unrailed loading apron beside the lower crossing, with a broad inland approach.
            var wharf = G(15.3f,-14.3f);
            a.Floor(wharf+Y(.074f),new Vector2(7.5f,4.5f),.3f,bark);
            for(int i=0;i<10;i++)
                a.Box(wharf+P(0,.065f,(i-4.5f)*.45f),P(7.5f,.065f,.432f),Tint(sand,.28f));
            foreach(int i in new[]{-1,1})
            {
                var p = wharf+P(-3.6f,0,i*2.08f);
                a.Rod(p-Y(.97f),p+Y(.69f),.21f,.164f,bark,7);
                a.Rod(p+Y(.37f),p+Y(.53f),.204f,.204f,sand);
                a.Block(p+Y(.33f),P(.38f,.72f,.38f));
            }
        }
    }
}
