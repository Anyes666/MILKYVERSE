using UnityEngine;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public static partial class SeaGarden
    {
        sealed partial class Bay
        {
            const int Sectors=16;

            // Eight rectangles, each spanning two opposite faces of the same
            // hexadecagon. Their union is the top polygon, right up to the corners.
            void Shoreline(Cape cape)
            {
                float r=cape.r;
                var p=cape.p;
                int n=Sectors;
                float half=Turn/(2*n), edge=r/Mathf.Cos(half), flat=r*Mathf.Tan(half);
                bool brass=p==arena.p || p==slip.p || p==arch.p || p==watch.p;
                bool low=p.y<2;
                Color rim=brass ? bronze : low ? C("ba8c70") : C("c9946f");
                Color path=brass ? C("bb9280") : low ? C("edcaa1") : C("efca90");
                if(p==arena.p) path=C("c7a997");
                for(int i=0;i<n/2;i++)
                    a.Walk(p-Up(.23f),P(2*flat,.46f,2*r),Quaternion.Euler(0,i*360f/n,0));

                // Avoid perfect concentric coastline bands. Rock strata flare near
                // their feet while the walkable top edge stays exactly surveyed.
                Vector3 Lip(int i) => p + Ray((2*i+1)*half)*edge;
                Vector3 Wall(int i,float depth,float bulge)
                {
                    i=(i+n)%n;
                    var d=Ray((2*i+1)*half);
                    float variation=brass ? .05f : .44f*Mathf.Sin(i*15.3f+r);
                    return p + d*(edge+bulge+variation*depth) - Up((p.y+.28f)*depth);
                }
                for(int i=0;i<n;i++)
                {
                    Vector3 l=Lip(i), h=Lip(i+1);
                    var il=Vector3.Lerp(l,p,.36f/r);
                    var ih=Vector3.Lerp(h,p,.36f/r);
                    a.Tri(p,il,ih,path);
                    a.Quad(il,l,h,ih,Color.Lerp(rim,path,R(.04f,.7f)));
                    a.Quad(l,Wall(i,.16f,.08f),Wall(i+1,.16f,.08f),h,brass?gold:rim);
                    Color body=brass ? (i%2==0?dark:teal) : Color.Lerp(stone,plum,R(.08f,.82f));
                    a.Quad(Wall(i,.16f,.08f),Wall(i,.73f,.23f),
                        Wall(i+1,.73f,.23f),Wall(i+1,.16f,.08f),body);
                    a.Quad(Wall(i,.73f,.23f),Wall(i,1,.6f),Wall(i+1,1,.6f),
                        Wall(i+1,.73f,.23f),Color.Lerp(ink,body,.42f));
                    if(brass)
                    {
                        var post=Vector3.Lerp(l,h,.5f);
                        var dir=(post-p).normalized;
                        a.Beam(post+dir*.05f-Up(.06f),post+dir*.46f-Up(p.y+.12f),.4f,.31f,bronze);
                    }
                    else if(i%3!=0)
                    {
                        var foot=Vector3.Lerp(l,h,R(.25f,.79f));
                        foot.y=-.23f;
                        a.Rock(foot,P(R(1.3f,3),R(.53f,.87f)*p.y,R(1.2f,2.9f)),body,random.Next());
                    }
                }

                if(brass) Band(p+Up(.014f),r-.52f,.07f,gold,48);
                if(p==arena.p) return;
                for(int i=0;i<r*3;i++)
                {
                    var q=p+Ray(R(0,Turn))*R(.38f*r,r-.83f)+Up(R(.006f,.012f));
                    Fleck(q,R(.06f,.42f),R(.05f,.23f),Color.Lerp(path,i%3==0 ? rim : white,.45f));
                }
            }

            void Link(Cape from,Cape to,float width,Road road,bool trail=true)
            {
                Vector3 direction=to.p-from.p;
                direction.y=0;
                direction.Normalize();
                Vector3 l=from.p+direction*(from.r-.16f),h=to.p-direction*(to.r-.16f);
                if(trail) w.Trail(l,h,to.p);
                Landing(from,l,direction,width,road);
                Landing(to,h,-direction,width,road);
                Bridge(l,h,width,road);
            }

            // A square ramp covered the centre of the round shore, but left
            // a crescent-shaped hole at each shoulder. Seat it on a level sill
            // reaching the inscribed disc even at the outermost corner.
            void Landing(Cape cape,Vector3 lip,Vector3 facing,float width,Road road)
            {
                float chord=Mathf.Sqrt(Mathf.Max(.001f,cape.r*cape.r-.25f*width*width));
                float depth=Mathf.Max(.18f,cape.r-.16f-chord+.075f);
                float angle=Mathf.Atan2(facing.x,facing.z)*Mathf.Rad2Deg;
                bool planks=road==Road.Planks;
                a.Floor(lip-facing*(depth*.5f-.021f)-Up(.014f),new Vector2(width,depth),
                    planks?.26f:.44f,planks?wood:road==Road.Cliff?C("ebc188"):C("c99266"),angle);
#if UNITY_EDITOR
                w.landings.Add((lip,facing,width));
#endif
            }

            void Jetty(int id,bool end)
            {
                Vector3 dry=BoatLanding(id,end);
                var outward=(id==1875 ? -1 : 1)*Vector3.right;
                Bridge(dry-outward*3.6f,dry+outward*.88f,4.2f,Road.Planks);
                Band(dry-outward*.48f+Up(.04f),.85f,.088f,white,24);
                for(int i=-1;i<=1;i+=2)
                {
                    var tip=dry+Vector3.forward*i*1.83f+outward*.59f;
                    a.Rod(tip-Up(1.36f),tip+Up(.45f),.13f,.17f,dark);
                    a.Rod(tip+Up(.28f),tip+Up(.37f),.18f,.18f,gold);
                    // Mooring line returns along the rail, away from the
                    // boarding pad. Keep the open end clear for both boats.
                    var stanchion=dry+Vector3.forward*i*1.69f-outward*2.83f;
                    a.Rod(stanchion-Up(1.54f),stanchion+Up(1.08f),.165f,.126f,wood,8);
                    a.Rod(stanchion+Up(.97f),stanchion+Up(1.09f),.177f,.147f,bronze,8);
                    a.Block(stanchion+Up(.53f),P(.34f,1.07f,.34f));
                    for(int j=0;j<4;j++)
                    {
                        var q=stanchion+Up(.57f+j*.069f);
                        a.Rod(q,q+Up(.058f),.175f,.175f,shell,9);
                    }
                    Vector3 start=tip+Up(.35f);
                    for(int j=1;j<=7;j++)
                    {
                        float t=j/7f;
                        Vector3 next=Vector3.Lerp(tip+Up(.35f),stanchion+Up(.72f),t)-Up(.23f*Mathf.Sin(Mathf.PI*t));
                        a.Rod(start,next,.035f,.035f,shell,5);
                        start=next;
                    }
                    if(i==(end?1:-1))
                    {
                        var marker=stanchion+Up(1.1f);
                        a.Rod(marker,marker+Up(.38f),.155f,.172f,light,8);
                        a.Rod(marker+Up(.38f),marker+Up(.55f),.25f,.05f,teal,8);
                        a.Glow(marker+Up(.19f),.75f,gold);
                    }
                    else
                    {
                        var post=stanchion+outward*.98f-Vector3.forward*i*.23f;
                        a.Box(post+Up(.31f),P(.78f,.58f,.64f),wood);
                        a.Block(post+Up(.32f),P(.82f,.63f,.68f));
                        for(int j=-1;j<=1;j++)
                        {
                            var lid=post+P(.25f*j,.61f,0);
                            a.Box(lid,P(.23f,.061f,.66f),warm);
                            if(j==0)continue;
                            a.Box(lid-Up(.28f),P(.06f,.64f,.68f),bronze);
                        }
                        var face=post-Vector3.forward*i*.34f;
                        a.Beam(face+P(-.35f,.07f,0),face+P(.35f,.54f,0),.047f,.09f,shell);
                    }
                }
            }

            void Bridge(Vector3 l,Vector3 h,float width,Road road)
            {
                bool timber=road==Road.Planks, cliff=road==Road.Cliff;
                bool quay=road==Road.Stone && Mathf.Abs(l.x-east.p.x)<.01f &&
                    Mathf.Abs(h.x-east.p.x)<.01f && l.z>h.z && Mathf.Abs(l.y-h.y)<.01f;
                var f=(h-l).normalized;
                var side=Vector3.Cross(Vector3.up,f).normalized;
                var half=side*(width*.5f);
                float length=(h-l).magnitude;
                // Very shallow overlap of the square end and the landing. Separate
                // levels are only in the paint, never individual step colliders.
                a.Path(l,h,width,timber?.24f:.44f,timber?plum:cliff?shell:stone);
                int parts=Mathf.CeilToInt(length/(timber?.44f:1.16f));
                for(int i=0;i<parts;i++)
                {
                    var b=Vector3.Lerp(l,h,(float)i/parts)+Up(.018f);
                    var t=Vector3.Lerp(l,h,(i+1f)/parts)+Up(.018f);
                    var gap=f*(timber?.012f:.022f);
                    if(timber)
                    {
                        var board=Color.Lerp(C("b67152"),C("edaf71"),R(.12f,.89f));
                        a.Quad(b-half+gap,t-half-gap,t+half-gap,b+half+gap,board);
                        var knot=Vector3.Lerp(b,t,R(.31f,.68f))+Up(.006f)+half*R(-.43f,.53f);
                        var grain=side*R(.16f,.71f);
                        a.Tri(knot-grain,knot+f*.027f,knot+grain,Color.Lerp(board,wood,.56f));
                    }
                    else
                    {
                        int count=cliff?2:4;
                        var bound=cliff?.76f:.97f;
                        float old=-bound;
                        for(int j=1;j<=count;j++)
                        {
                            float next=j==count ? bound : (2f*j/count-1)*bound + R(-.13f,.13f);
                            var x=half*old+side*.015f;
                            var y=half*next-side*.015f;
                            var tile=Color.Lerp(cliff ? shell : C("d39e7f"),C("ffdda3"),R(.05f,.68f));
                            if(quay)
                                QuayFlag(b+x+gap+side*.011f+Up(.004f),t+x-gap+side*.011f+Up(.004f),
                                    side,(y-x).magnitude-.022f,tile,i,j);
                            else a.Quad(b+x+gap,t+x-gap,t+y-gap,b+y+gap,tile);
                            old=next;
                        }
                    }
                }
                if(quay)PlantQuay(l,h,half);
                for(int sign=-1;sign<=1;sign+=2)
                {
                    var x=half*sign;
                    var b=l+x;
                    var t=h+x;
                    a.Beam(b-Up(.18f),t-Up(.18f),.21f,.33f,timber?wood:warm);
                    if(cliff)
                    {
                        int pieces=Mathf.CeilToInt(length/1.7f);
                        for(int i=0;i<pieces;i++)
                        {
                            var q=Vector3.Lerp(b,t,(i+.5f)/pieces);
                            a.Rock(P(q.x,-.4f,q.z),P(R(2.4f,3.7f),q.y+R(-.15f,.6f),R(2.7f,3.6f)),
                                Color.Lerp(plum,warm,R(.1f,.84f)),random.Next());
                            var root=q-x*.12f+Up(.021f);
                            a.Grass(root,.3f,6,i%3==0?jade:C("b1a049"),random.Next());
                            if(i%2==0) a.Flowers(root,.32f,3,pink,random.Next());
                        }
                        continue;
                    }
                    int count=Mathf.Max(1,Mathf.RoundToInt(length/3.6f));
                    var previous=Vector3.zero;
                    for(int i=0;i<=count;i++)
                    {
                        var q=Vector3.Lerp(b,t,Mathf.Lerp(.045f,.955f,(float)i/count));
                        var top=q+Up(timber?.68f:.49f);
                        a.Rod(P(q.x,-.16f,q.z),top,timber?.17f:.32f,timber?.106f:.18f,timber?wood:plum,6);
                        a.Rod(top-Up(.08f),top+Up(.035f),.15f,.13f,gold,6);
                        if(i==0 || i==count)
                        {
                            a.Rod(top+Up(.035f),top+Up(.26f),.083f,.12f,light,6);
                            a.Glow(top+Up(.15f),.53f,gold);
                        }
                        if(i>0)
                        {
                            var v=top-Up(.15f);
                            var mid=(previous+v)*.5f-Up(timber?.17f:0);
                            a.Beam(previous,mid,.068f,.063f,timber?bronze:gold);
                            a.Beam(mid,v,.068f,.063f,timber?bronze:gold);
                            if(!timber)
                            {
                                var k=Vector3.Lerp(previous,v,.5f)-Up(.54f);
                                a.Beam(previous-Up(.93f),k,.36f,.28f,stone);
                                a.Beam(k,v-Up(.93f),.36f,.28f,stone);
                            }
                        }
                        previous=top-Up(.15f);
                    }
                    // Physical edge follows the visible low parapet, leaving the
                    // ends open where the path widens onto the next terrace.
                    var d=t-b;
                    d.y=0;
                    float yaw=Mathf.Atan2(d.x,d.z)*Mathf.Rad2Deg;
                    for(int i=0;i<count;i++)
                        a.Block(Vector3.Lerp(b,t,(i+.5f)/count)+Up(.31f),
                            P(.19f,.77f+Mathf.Abs(t.y-b.y)/count,d.magnitude*.94f/count),yaw);
                }
            }

            void Band(Vector3 p,float radius,float width,Color col,int n=32,float part=1,float begin=0)
            {
                for(int i=0;i<n;i++)
                {
                    var b=Ray(begin+Turn*part*i/n);
                    var t=Ray(begin+Turn*part*(i+1)/n);
                    a.Quad(p+b*(radius-width),p+b*radius,p+t*radius,p+t*(radius-width),col);
                }
            }

            void Fleck(Vector3 p,float x,float z,Color color)
            {
                a.Quad(p-P(x,0,0),p+P(x*.31f,0,z),p+P(x,0,0),p-P(x*.26f,0,z),color);
            }
        }
    }
}
