using UnityEngine;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public static partial class SeaGarden
    {
        sealed partial class Bay
        {
            void Outlook()
            {
                Compass(head.p,1.85f);
                for(int s=-1;s<=1;s+=2)
                {
                    // Raised fins either side of the view, with nothing over the
                    // player's head. The sun and whale share the centre sightline.
                    var q=head.p+P(s*4.48f,0,4.05f);
                    var tip=q+P(s*1.06f,2.54f,.25f);
                    a.Block(q+Up(.97f),P(1,2,1));
                    a.Rod(q,q+Up(.36f),.71f,.62f,bronze,12);
                    a.Rod(q+Up(.35f),q+Up(.47f),.66f,.63f,gold,12);
                    var mid=q+P(s*.3f,1.48f,.1f);
                    a.Rod(q+Up(.43f),mid,.49f,.3f,teal,10);
                    a.Rod(mid,tip,.3f,.065f,jade,10);
                    a.Rod(mid-P(0,0,.23f),tip,.12f,.04f,gold,8);
                    a.Ball(tip,P(.12f,.18f,.12f),light,8);
                    a.Glow(tip,.74f,gold);
                    var line=q+P(-s*.27f,1.46f,-.21f);
                    a.Beam(mid,line,.09f,.08f,bronze);
                    a.Rod(line,line-Up(.58f),.018f,.02f,bronze,5);
                    a.Ball(line-Up(.63f),P(.12f,.21f,.12f),light,8);
                    a.Glow(line-Up(.63f),.51f,light);
                    Flowers(q+P(-s*.72f,0,.45f),s+1);
                    Flowers(head.p+P(s*3.35f,0,-4.18f),s+2);
                    Flowers(head.p+P(s*2,0,-5.23f),s+3);
                    var ridge=P(s*10,-.27f,-6.3f);
                    Stack(ridge,4.5f,8+s*1.55f,3.6f,-s,warm);
                    Stack(ridge+P(s*5,0,1.5f),3.2f,6.25f,2.68f,-s,stone);
                    Stack(P(s*10,0,5.75f),4.9f,5.35f+s*1.65f,3.66f,s,plum);
                    Stack(P(s*8,0,9.4f),3.05f,2.7f,2.03f,s,stone);
                }
                // Etch the approaching whale's own two flukes into the timber.
                var tail=slip.p+P(.22f,.023f,.42f);
                for(int s=-1;s<=1;s+=2)
                {
                    var lobe=tail+P(.72f*s,0,.43f);
                    var end=tail+P(1.18f*s,0,.83f);
                    var d=tail+P(s*.49f,0,.46f);
                    a.Beam(tail,lobe,.19f,.023f,teal);
                    a.Beam(lobe,end,.12f,.023f,teal);
                    a.Beam(d,end+P(0,0,-.04f),.068f,.024f,gold);
                    a.Beam(d,tail,.086f,.025f,gold);
                    Lantern(slip.p+P(s*2.64f,0,1.48f),.72f);
                }
                Band(tail,1.67f,.047f,white,21,.54f,-1.71f);
            }

            void CliffRoad()
            {
                var c=high.p;
                // A pocket of sheltered wildflowers in the cleft. The higher path
                // opens onto a vista across the return bridge and lower reef.
                Stack(P(-50,0,34),5,13,5,-1,warm);
                Stack(P(-54,0,39),4.5f,9.5f,5,1,stone);
                Stack(P(-48.8f,0,46),3.85f,11,3.85f,0,warm);
                Stack(P(-33,0,42),3.7f,5.4f,4,-.55f,stone);
                Stack(P(-32,0,34),2.14f,6.35f,3,-.15f,stone);
                for(int i=0;i<11;i++)
                {
                    var q=c+Ray((i*.081f+.38f)*Turn)*R(4.84f,5.84f);
                    if(q.x>c.x-2.5f) continue;
                    Flowers(q,i);
                }
                for(int s=-1;s<=1;s+=2)
                {
                    var q=c+P(-4.98f,0,3.65f*s);
                    a.Rock(q,P(2.65f,3.1f,2.44f),warm,random.Next());
                    a.Block(q+Up(1.51f),P(2.1f,3.03f,2.2f));
                    Flowers(q+P(1.67f,0,.24f),2+s);
                    Flowers(c+P(3.6f+s,0,3.6f),5+s);
                    Flowers(reef.p+P(s*3.34f,0,-.16f),4+s);
                    Flowers(bell.p+P(s*2.1f,0,4.9f),5+s);
                }
                Pennant(c+P(-4.4f,0,.52f),3.78f,terra);
                a.Block(c+P(-4.4f,1,.52f),P(.3f,2,.3f));
                Lantern(bell.p+P(-2.45f,0,4.4f),1.94f);
                Lantern(reef.p+P(3.27f,0,1.42f),1.23f);
                Lantern(fork.p+P(-3.57f,0,3.7f),1.78f);
                Flowers(fork.p+P(-4.49f,0,3.4f),4);
                Flowers(fork.p+P(3.5f,0,4.64f),3);
                // Windward bollards and two rows of pale, floating leaves in the
                // lee. The latter are intentionally well below the walking plane.
                for(int i=0;i<14;i++)
                {
                    float j=i*.54f;
                    Fleck(P(-16+j,.05f,50+Mathf.Sin(j)*.53f),.25f,.16f,i%3==0?gold:jade);
                }
                for(int i=0;i<5;i++)
                {
                    var q=west.p+P(-4.55f+2.22f*i,0,-4.17f);
                    Flowers(q,i);
                }
                // Tide staff aligns with the moored sounding machine.
                var mark=P(-17.6f,0,-3.42f);
                a.Rod(mark-Up(.22f),mark+Up(2.44f),.11f,.084f,dark,6);
                for(int i=0;i<10;i++) a.Box(mark+Up(.24f*i),P(.16f+i%2*.22f,.051f,.17f),white);
                Lantern(west.p+P(3.55f,0,-3.27f),1.53f);
                Lantern(gear.p+P(3.79f,0,3.83f),1.78f);
                Winch(gear.p+P(-4.52f,0,-3.86f));
            }

            System.Collections.IEnumerable Harbour()
            {
                // Three warmly lit windows by the ferry and a second face on the
                // opposite side. Keep the east-west quay and both boats clear.
                Shed(east.p+P(-2.34f,0,-4.81f));
                yield return null;
                Winch(east.p+P(4.96f,0,-3.42f));
                Flowers(east.p+P(-4.34f,0,3.5f),7);
                Lantern(east.p+P(3.52f,0,3.42f),1.61f);
                Flowers(ferry.p+P(-3.53f,0,-4.01f),4);
                Lantern(ferry.p+P(-3.75f,0,-3.65f),1.85f);
                // The two ends of the pulling line have matching white notches.
                Vector3 ring=P(21,1.15f,24), target=P(16.5f,2.25f,50.75f);
                foreach(var end in new[]{ring,target})
                {
                    Band(end+Up(.021f),1.36f,.14f,teal);
                    Band(end+Up(.026f),1.54f,.036f,gold);
                    for(int i=0;i<8;i++)
                    {
                        var d=Ray(Turn*i/8);
                        a.Beam(end+d*1.22f+Up(.03f),end+d*1.44f+Up(.03f),.09f,.023f,white);
                    }
                }
                for(int i=0;i<5;i++)
                {
                    var mark=Vector3.Lerp(ring,target,(i+1)/6f);
                    var q=P(mark.x+2.54f,0,mark.z);
                    a.Rod(q-Up(.18f),q+Up(.27f),.43f,.32f,terra,8);
                    a.Rod(q+Up(.27f),q+Up(.36f),.32f,.28f,white,8);
                    a.Rod(q+Up(.36f),q+Up(.92f),.06f,.043f,bronze,6);
                    a.Glow(q+Up(.92f),.52f,gold);
                    Band(q+Up(.042f),.93f,.042f,foam,19,.82f,i);
                }
                yield return null;
                Lantern(cove.p+P(-3.18f,0,-3.95f),1.2f);
                Flowers(cove.p+P(-3.56f,0,-3.8f),3);
                // The workshop shares the cape's level. A clear centre aisle
                // leads off the coastal walk between the two hanging lamps.
                var basePoint=P(38.65f,2.35f,31);
                yield return null;
                Workshop(basePoint);
                yield return null;
                CabinFittings(basePoint);
                foreach(int s in new[]{-1,1})
                {
                    yield return null;
                    var q=basePoint+P(-.11f,0,3.71f*s);
                    a.Rod(q-Up(2.6f),q+Up(4.71f),.28f,.21f,dark);
                    a.Rod(q+Up(.88f),q+Up(1.16f),.3f,.31f,gold);
                    a.Rod(q+Up(3.17f),q+Up(3.83f),.26f,.25f,bronze);
                    a.Block(q+Up(1.8f),P(.5f,4,.51f));
                    a.Beam(q+Up(3.21f),q+P(-1.36f,4.47f,0),.21f,.21f,bronze);
                    var lampPoint=q+P(-.98f,3.27f,0);
                    a.Rod(lampPoint,lampPoint+Up(1.27f),.025f,.03f,bronze,5);
                    CageLamp(lampPoint);
                    a.Glow(lampPoint,.94f,gold);
                    // The springing of the arch is buried in the existing
                    // post. Its inner edge clears both the lamps and the aisle.
                    var heel=q+P(-.081f,3.31f,0);
                    a.TrialCord(heel,heel+Up(1.057f),heel+P(0,1.054f,-1.18f*s),
                        .139f,.114f,wood,9);
                    a.TrialCord(heel+P(-.122f,0,-.057f*s),heel+P(-.135f,.94f,0),
                        heel+P(-.129f,1.034f,-1.19f*s),.035f,.028f,brass,9);
                    for(int j=0;j<4;j++){
                        var wrap=q+Up(.687f+j*.059f);
                        a.Rod(wrap,wrap+Up(.054f),.274f,.274f,j%2==0?bronze:shell,10);
                    }
                    a.Rod(q+Up(.039f),q+Up(.27f),.293f,.28f,walnut,10);
                    a.Rod(q+Up(.258f),q+Up(.309f),.293f,.29f,gold,10);
                    var wall=q+P(2.34f,2.33f,0);
                    a.Box(wall,P(4.76f,4.65f,.16f),teal);
                    a.Block(wall,P(4.76f,4.65f,.16f));
                    Porthole(q+P(1.57f,2.22f,s*.12f),s>0?0:180,.92f,light);
                }
                a.Box(basePoint+P(1.61f,4.7f,0),P(6.55f,.24f,8.54f),dark);
                a.Block(basePoint+P(1.61f,4.7f,0),P(6.55f,.24f,8.54f));
                a.Box(basePoint+P(1.61f,4.82f,0),P(6.64f,.13f,8.71f),gold);
                for(int i=0;i<7;i++)
                    a.Beam(basePoint+P(-1.78f,4.84f,i*1.37f-4.1f),
                        basePoint+P(4.96f,5.45f,i*1.37f-4.1f),.18f,.18f,teal);
                a.Beam(basePoint+P(-1.62f,4.81f,0),basePoint+P(4.96f,5.37f,0),8.39f,.11f,teal);
                a.Rod(basePoint+P(-.23f,4.36f,-3.8f),basePoint+P(-.23f,4.36f,3.8f),.12f,.12f,bronze);
                var gutter=basePoint+P(-1.732f,4.649f,0);
                a.Box(gutter,P(.158f,.196f,8.72f),walnut);
                a.Box(gutter-P(.061f,.11f,0),P(.102f,.064f,8.76f),brass);
                for(int j=-8;j<=8;j++){
                    var lower=gutter+P(.075f,-.098f,.502f*j);
                    var tip=lower+P(-.059f,-.16f,0);
                    var s=P(0,0,.246f);
                    a.Tri(lower-s,lower+s,tip,j%2==0?teal:patina);
                    a.Tri(lower+s,lower-s,tip,dark);
                    a.Rod(lower-P(.153f,.006f,0),lower-P(.197f,.006f,0),.055f,.039f,gold,5);
                }
                var pipe=P(31.08f,2.35f,33.56f);
                a.Rod(pipe-Up(2.55f),pipe+Up(.99f),.25f,.24f,bronze,10);
                a.Rod(pipe+Up(.93f),pipe+P(.36f,1.38f,0),.24f,.23f,bronze,10);
                a.Rod(pipe+P(.36f,1.38f,0),pipe+P(.65f,1.39f,0),.22f,.32f,gold,10);
                a.Block(pipe+Up(.65f),P(.5f,1.3f,.56f));
                // A flared rolled lip, bore, support collar and side studs
                // on the old listening tube facing the workshop.
                var mouth=pipe+P(.642f,1.39f,0);
                a.Rod(mouth,mouth+P(.076f,0,0),.326f,.32f,brass,16);
                a.Rod(mouth+P(.075f,0,0),mouth+P(.084f,0,0),.256f,.231f,midnight,16);
                a.Rod(pipe+Up(.21f),pipe+Up(.31f),.267f,.263f,gold,10);
                a.Rod(pipe+Up(.73f),pipe+Up(.86f),.264f,.261f,walnut,10);
                for(int j=0;j<8;j++){
                    var pin=pipe+Up(.79f);
                    var d=Ray(j*Turn/8);
                    a.Rod(pin+d*.232f,pin+d*.29f,.038f,.037f,gold,5);
                }
            }

            void CageLamp(Vector3 p)
            {
                a.TrialTurn(p,10,(-.39f,.04f,brass),(-.33f,.057f,gold),
                    (-.273f,.187f,teal),(-.222f,.196f,brass),(-.193f,.161f,light),
                    (.06f,.188f,white),(.181f,.174f,light),(.194f,.253f,gold),
                    (.228f,.243f,teal),(.34f,.086f,patina),(.395f,.047f,brass));
                for(int j=0;j<5;j++){
                    var d=Ray(j*Turn/5);
                    a.TrialCord(p+d*.158f-Up(.226f),p+d*.241f,p+d*.176f+Up(.194f),
                        .014f,.018f,bronze,4);
                }
            }
        }
    }
}
