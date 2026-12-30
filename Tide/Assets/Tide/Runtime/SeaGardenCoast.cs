using UnityEngine;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public static partial class SeaGarden
    {
        sealed partial class Bay
        {
            System.Collections.IEnumerable CoastDetails()
            {
                // Fractured outcrops hide the square cut of each distant view.
                // All of the trees are planted off the usable deck, backed by rock.
                Headland(-53,45,7.6f,10.6f,1);
                Headland(-55,29,6.2f,8.5f,2);
                Headland(-62,69,9,14,3);
                yield return null;
                Headland(-46,76,6.2f,8.6f,2);
                Headland(-34,46,5.1f,5.8f,2);
                Headland(-50,10,6.55f,12.1f,3);
                yield return null;
                Headland(51,13,6.13f,7.53f,2);
                Headland(46,41,6.4f,7.83f,1);
                Headland(44,65,7.9f,5.34f,3);
                yield return null;
                Headland(45,98,10.7f,5.71f,1);
                Headland(-13,-10,6.8f,6,2);
                Headland(16,-9,6.4f,5,2);
                yield return null;
                for(int i=0;i<28;i++)
                {
                    var p=Ray(i*Turn/28)*R(66,76)+P(0,0,42);
                    if(Mathf.Abs(p.x)<26) continue;
                    float size=R(4,8);
                    a.Rock(p-Up(.18f),P(size,size*.75f,size*.69f),Color.Lerp(stone,plum,R(.12f,.87f)),random.Next());
                }

                // Broken layers of sand-filled joins, tide marks and scattered shells
                // avoid a single unbroken colour over an entire landing.
                foreach(var cape in new[]{head,west,gear,high,bell,reef,fork,watch,cove,lamp,cabin,ferry,east})
                {
                    yield return null;
                    var p=cape.p;
                    for(int i=0;i<13;i++)
                    {
                        float angle=R(0,Turn);
                        var d=Ray(angle);
                        var edge=p+d*(cape.r-.56f);
                        var rockColor=i%2==0?stone:Color.Lerp(warm,plum,.23f);
                        for(int j=0;j<4;j++)
                        {
                            var q=edge+P(R(-.23f,.23f),0,R(-.23f,.23f));
                            float r=R(.048f,.19f);
                            a.SeaShingle(q,r,angle+j*2.4f,Color.Lerp(rockColor,shell,R(.3f,.8f)));
                        }
                        var mid=Vector3.Lerp(p,edge,R(.31f,.79f))+Up(.009f);
                        float radius=R(.84f,1.6f);
                        var ctr=mid-d*radius;
                        for(int j=0;j<3;j++)
                            Band(ctr+Up(.002f*j),radius+.12f*j,R(.017f,.053f),
                                j==0 ? C("d3a176") : C("f8d8ac"),7,R(.051f,.124f),angle-.31f);
                    }
                }
                yield return null;
                foreach(var q in new[]{
                    P(-4.98f,5,3.21f), P(4.98f,5,3.21f),P(-3.13f,5,4.85f),P(3.27f,5,4.88f),
                    P(-5.04f,5,-3.31f),P(4.97f,5,-3.54f),
                    P(-28.65f,1.15f,4.56f),P(-20.17f,1.15f,-4.65f),P(-19.95f,1.15f,23.86f),
                    P(-47.55f,7,39),P(-45.13f,7,33.94f),P(-39.56f,7,43.62f),
                    P(-38.44f,5,60.42f),P(-46.54f,5,53.62f),P(-24.95f,2.25f,52.12f),
                    P(-16.1f,2.25f,61.24f),P(-25.7f,2.25f,61.13f),P(-20.42f,1.15f,38.67f),
                    P(18.97f,2.25f,58.6f),P(9.92f,2.25f,51.42f),P(31.3f,6.75f,60.48f),
                    P(29.6f,6.75f,51.14f),P(39.67f,6.75f,50.6f),P(31.5f,2.35f,33.74f),
                    P(19.61f,1.15f,16.16f),P(27.56f,1.15f,14.83f),P(20.12f,1.15f,4.76f)})
                    Garden(q);
                for(int s=-1;s<=1;s+=2)
                {
                    // Battered ledges on the two sides of the high paths.
                    for(int i=0;i<7;i++)
                    {
                        var t=i/6f;
                        var q=Vector3.Lerp(P(35,2.35f,36.6f),P(35,6.75f,46.98f),t);
                        var x=q+P(s*3.07f,0,0);
                        a.Grass(x,.45f,13,jade,random.Next());
                        a.Flowers(x,.42f,6,i%2==0 ? pink : white,random.Next());
                        a.Rock(x+P(s*.81f,-.7f,.12f),P(1.74f,.87f,2.14f),stone,random.Next());
                    }
                    // Faceted lamp sleeves along the outer arc of the lock.
                    for(int i=0;i<5;i++)
                    {
                        float angle=s*(1.03f+i*.38f);
                        if(s==1 && i==1) continue;
                        var q=arena.p+Ray(angle)*16.47f;
                        a.Rod(q-Up(.4f),q+Up(.39f),.34f,.24f,dark);
                        a.Rod(q+Up(.35f),q+Up(.56f),.23f,.15f,gold);
                        a.Glow(q+Up(.59f),.86f,light);
                    }
                    var horn=head.p+P(s*4.48f,0,4.05f);
                    for(int i=0;i<4;i++)
                    {
                        var t=.2f*i;
                        var q=horn+P(s*.3f*t,.54f+t,.1f*t);
                        var d=P(s*.23f,.9f,.06f);
                        a.Rod(q,q+d*.063f,.51f-.19f*t,.5f-.19f*t,gold,12);
                    }
                    var stoneLip=head.p+P(s*3.66f,0,3.51f);
                    a.Rock(stoneLip,P(.89f,.32f,.64f),warm,random.Next());
                    var post=head.p+P(3.15f*s,0,5.27f);
                    a.Rod(post,post+Up(1.1f),.12f,.078f,wood,7);
                    a.Rod(post+Up(.92f),post+Up(1.06f),.126f,.127f,gold,7);
                    var lantern=post+Up(1.17f);
                    a.Ball(lantern,P(.15f,.2f,.15f),light,7);
                    a.Glow(lantern,.71f,gold);
                    a.Block(post+Up(.6f),P(.23f,1.22f,.23f));
                    var prev=post+Up(.87f);
                    for(int j=1;j<=7;j++)
                    {
                        float t=j/7f;
                        var q=Vector3.Lerp(post+Up(.87f),horn+Up(1.1f),t)-Up(.3f*Mathf.Sin(t*Mathf.PI));
                        a.Beam(prev,q,.045f,.05f,bronze);
                        prev=q;
                    }
                }
                // The fork is visible even when the whale and the launch are away.
                for(int i=0;i<3;i++)
                {
                    var p=head.p+P(0,.026f,2.24f+i*.48f);
                    for(int s=-1;s<=1;s+=2)
                    {
                        a.Beam(p+P(s*.36f,0,0),p+P(0,0,.17f),.06f,.028f,bronze);
                        a.Beam(p+P(s*.51f,0,-.13f),p+P(s*1.94f,0,-.13f),.023f,.023f,light);
                    }
                }
            }

            void Garden(Vector3 p)
            {
                for(int k=0;k<4;k++)
                {
                    var q=p+Ray(k*1.56f)*R(.14f,.43f);
                    float r=R(.36f,.78f);
                    a.Ball(q+Up(.036f),P(r,.3f*r,.79f*r),k%2==0?C("819d59"):C("80aa6a"),7);
                    a.Grass(q+Up(.09f),.45f,11,k%2==0?jade:C("b6b950"),random.Next());
                    a.Flowers(q+Up(.087f),.43f,6,k==1?white:k==2?C("ff8c7e"):pink,random.Next());
                }
            }

            void Headland(float x,float z,float r,float height,int count)
            {
                var p=P(x,-.25f,z);
                Stack(p,r,height,r*.94f,-.24f*r,stone);
                var crest=p+P(-.22f*r,height*.91f,0);
                for(int i=0;i<9;i++)
                {
                    var d=Ray(i*Turn/9);
                    var shelf=p+d*(r*.82f);
                    float h=R(.29f,.83f)*height;
                    a.Rock(shelf,P(.72f*r,h,.7f*r),Color.Lerp(warm,plum,R(.25f,.83f)),random.Next());
                    var pillow=shelf+Up(h*.92f);
                    a.Ball(pillow,P(.27f*r,.22f+.04f*r,.21f*r),i%2==0 ? C("648069") : C("8c9760"),8);
                    if(i%2==0)
                        a.Ball(pillow+P(.35f,.12f,.36f),P(.15f*r,.48f,.17f*r),C("be776a"),7);
                }
                for(int j=0;j<count;j++)
                {
                    var root=crest+Ray(Turn*j/count)*r*.32f-Up(.6f);
                    // Wind-bent coastal pines. Flat, offset boughs rather than
                    // spherical crowns preserve the silhouette against the sunset.
                    float size=R(.72f,1.22f);
                    var knee=root+P(-.81f,2.46f,.16f)*size;
                    var top=knee+P(-1.06f,2.03f,.24f)*size;
                    a.Rod(root-Up(.58f),knee,.3f,.16f,plum,7);
                    a.Rod(knee,top,.19f,.07f,wood,7);
                    for(int i=0;i<6;i++)
                    {
                        var basePoint=Vector3.Lerp(knee,top,i*.18f);
                        var end=basePoint+(Ray(i*2.1f)*R(1,1.6f)+P(-.5f,.49f,0))*size;
                        a.Rod(basePoint,end,.11f,.046f,plum,5);
                        a.Ball(end,P(1.61f,.56f,1.59f)*size,i%2==1?C("367474"):C("305361"),8);
                        a.Ball(end+Up(.27f*size),P(1.52f,.44f,1.46f)*size,i%2==1?C("729567"):C("438877"),8);
                    }
                }
            }
        }
    }

    public sealed partial class TideArt
    {
        // Seven indexed facets replace a complete sphere. Even at maximum
        // scatter the footprint lies on surveyed ground (.23*sqrt(2)+.19<.56).
        internal void SeaShingle(Vector3 p,float r,float yaw,Color tint)
        {
            var b=At(p);
            var u=Radial(yaw);var v=Radial(yaw-Tau*.25f);
            var x=u*r;var z=v*(.76f*r);
            var foot=p-Vector3.up*.002f;
            var low=FootShade(tint);
            var up=Vector3.up;
            int i=b.Add(foot-.938f*x,(up-u*.76f).normalized,low);
            b.Add(foot-.46f*x+.83f*z,(up-u*.35f+v*.75f).normalized,low);
            b.Add(foot+.71f*x+.652f*z,(up+u*.65f+v*.61f).normalized,low);
            b.Add(foot+.89f*x-.42f*z,(up+u*.73f-v*.41f).normalized,low);
            b.Add(foot-.28f*x-.954f*z,(up-u*.23f-v*.78f).normalized,low);
            b.Add(p-.274f*x+up*(.41f*r),up,Dye(tint,1.11f));
            b.Add(p+.436f*x+up*(.291f*r),up,tint);
            b.Face(i+5,i+4,i);
            b.Face(i+5,i,i+1);
            b.Panel(i+5,i+1,i+2,i+6);
            b.Face(i+6,i+2,i+3);
            b.Panel(i+6,i+3,i+4,i+5);
        }
    }
}
