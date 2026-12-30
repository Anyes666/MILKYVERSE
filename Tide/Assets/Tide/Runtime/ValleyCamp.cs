using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    // Camp coordinates stay in the same rule space as valley.json. ValleyProps
    // owns the fire, fifth bowl, tent, stove and stall. ValleyCraft now
    // furnishes the first round house and positions its own lamps.
    internal static class ValleyCamp
    {
        static Vector3 P(float x,float y,float z)=>new Vector3(x,y,z);
        static Vector3 U(float h)=>Vector3.up*h;
        static Vector3 Ground(float x,float z)=>P(x,ValleyGround.Height(x,z),z);
        static Vector3 Radial(float t)=>P(Cos(t),0,Sin(t));
        static readonly Color Pine=C("176669"), Copper=C("c47937"), Gold=C("f4bf5d"),
            Amber=C("ffbc53"), Cream=C("ffedbe"), Wood=C("774336"), Dark=C("583846"),
            Leaf=C("468d53"), Bud=C("bdd86d"), Red=C("df5d48");

        internal static void Build(Transform root)
        {
            var node=new GameObject("溪边营地 · 炊烟与花径");
            node.transform.SetParent(root,false);
            node.transform.localPosition=HomeValley.Offset;
            var layout=new TideLayout(Shore.Pier,node.transform)
            {
                mist=C("e0f2eb"),sky=C("56b2ea"),ambient=C("b9cde6"),
                fogStart=22,fogEnd=57
            };
            var art=new TideArt(layout){LightStudy="Camp",AtlasOffset=.745f};
            Lamps(art,root.GetComponent<HomeValley>());
            Supper(art);
            Verge(art);
            TrailEdges(art);
            art.Finish();
        }

        static void TrailEdges(TideArt a)
        {
            // Flat chips follow the original triangle samples, including on
            // the broken shoulder. Their crowns are below a centimetre.
            var loam=C("927257");var biscuit=C("b98c65");var linen=C("d4b98a");
            for(int k=0;k<43;k++){
                float u=k/42f;
                float edge=k%2==0?1:-1;
                var axis=u<.51f?P(0,0,1):P(.7f,0,.714f);
                var cross=Vector3.Cross(Vector3.up,axis);
                var t=u<.51f?P(3.03f,0,-47.58f+u*15.8f):P(3.03f,0,-39.52f)+axis*(15.1f*(u-.51f));
                t+=cross*(edge*(.47f+.389f*Sin(8.29f*k)))+axis*(.158f*Cos(k*4.379f));
                float width=.19f+.098f*Sin(k*3.944f),length=.18f+.064f*Cos(k*3.761f);
                var p=Ground(t.x,t.z);
                Vector3 Chip(int j,float scale){
                    float angle=(j%7)*PI*2/7+.84f*k;
                    var s=p+(cross*(width*Cos(angle))+axis*(length*Sin(angle)))*
                        (scale*(1+.19f*Cos(angle*3+k)));
                    return Ground(s.x,s.z);
                }
                var color=Color.Lerp(biscuit,linen,.48f+.41f*Cos(k*13.7f));
                for(int j=0;j<7;j++){
                    var x=Chip(j,.854f)+U(.007f);var y=Chip(j+1,.854f)+U(.007f);
                    a.Tri(p+U(.009f),y,x,color);
                    a.Quad(x,y,Chip(j+1,1),Chip(j,1),loam);
                }
            }
            // Tufts in small groups, with shorter blades beside the track.
            for(int row=0;row<4;row++){
                for(int j=0;j<15;j++){
                    float t=j/14f;
                    float x=row==0?1.22f:row==1?6.847f:row==2?4.73f:10.3f;
                    float z=(row<2?-48.7f:row==2?-37.6f:-44.8f)+t*(row==3?6.68f:5.91f);
                    x+=.33f*Sin(j*2.318f)+.19f*Cos(j*5.35f);
                    if(row==2)x+=t*1.04f;
                    var foot=Ground(x,z);
                    float size=.123f+.09f*Cos(j*8.4f+row);
                    a.Grass(foot,size+.054f,6,j%3==0?C("628c45"):Leaf,2109+row*31+j);
                    if((row+j)%5==0)a.Flowers(foot,.124f,4,j%2==0?Gold:Cream,5311+j+row*431);
                }
            }
        }

        // The glass centres, window directions and stove height are taken
        // from lamplight.ts and campcraft/camp.py, including the GLB yaw.
        static void Lamps(TideArt a,HomeValley home)
        {
            a.Glow(P(0,2.675f,-39),.86f,C("ffb95cad"));
            a.Glow(P(-2.5f,2.345f,-41),.86f,C("ffb95cad"));
            var stall=P(10.3f,1.136f,-36.1f);
            var stallTurn=Quaternion.Euler(0,.86f*Rad2Deg,0);
            foreach(int s in new[]{-1,1})
                a.Glow(stall+stallTurn*(.95f*P(s*.83f,2.214f,.46f)),.57f,C("ffc5678a"));

            void Cottage(Vector3 basePt,float scale,float yaw)
            {
                var rot=Quaternion.Euler(0,yaw*Rad2Deg,0);
                for(int i=1;i<12;i+=2)
                {
                    float angle=PI*i/6;
                    var glass=basePt+rot*(P(2.586f*Sin(angle),1.51f,-2.586f*Cos(angle))*scale);
                    a.Glow(glass,.769f*scale,C("ffb65058"));
                }
                for(int i=2;i<=10;i+=4)
                {
                    float angle=PI*i/6;
                    var lamp=basePt+rot*(P(2.67f*Sin(angle),2.25f,-2.67f*Cos(angle))*scale);
                    a.Glow(lamp,.583f*scale,C("ffc06290"));
                }
            }
            Cottage(P(9,Ground(9,-21).y,-21),.88f,.48f);
            var gate=Quaternion.Euler(0,-.05f*Rad2Deg,0);
            foreach(int s in new[]{-1,1})
                a.Glow(P(1.8f,1.1f,-27)+gate*(.99f*P(2.46f*s,2.54f,0)),.69f,C("ffb4508f"));

            // field/posts.ts displays one enamel chime at each nearby
            // bond address. A paired mist encounter uses the same post.
            if(home && home.data!=null)
                foreach(var site in home.distinct)
                {
                    if(site.kind!="bond" || (P(site.x-3,site.y-1.03f,site.z+44)).sqrMagnitude>400)
                        continue;
                    Waylight(a,P(site.x,site.y+.017f,site.z),.79f);
                }
        }

        static void Waylight(TideArt a,Vector3 p,float scale)
        {
            Vector3 At(float h)=>p+U(h*scale);
            void Turn(float lo,float hi,float r,float end,Color tint)
                =>a.Rod(At(lo),At(hi),r*scale,end*scale,tint,8);
            Turn(-.036f,.043f,.25f,.16f,Pine);
            Turn(.043f,.12f,.16f,.122f,Wood);
            Turn(.12f,.82f,.122f,.044f,Pine);
            Turn(.68f,.74f,.082f,.049f,Copper);
            Turn(.78f,.87f,.052f,.18f,Pine);
            Turn(.87f,.915f,.186f,.186f,Gold);
            Turn(.915f,1.021f,.132f,.16f,C("91e6e2"));
            Turn(1.021f,1.18f,.16f,.13f,C("d5fff9"));
            Turn(1.18f,1.213f,.205f,.205f,Gold);
            Turn(1.213f,1.309f,.21f,.068f,Pine);
            Turn(1.309f,1.422f,.07f,.003f,Cream);
            a.Glow(At(1.021f),.61f*scale,C("91e6e28f"));
            for(int i=0;i<48;i++)
            {
                if(i%3==2)continue;
                Vector3 Mark(int j,float r)
                {
                    var q=p+Radial(j*PI/24)*(scale*r);
                    return Ground(q.x,q.z)+U(.039f);
                }
                a.Quad(Mark(i,.77f),Mark(i,.726f),Mark(i+1,.726f),Mark(i+1,.77f),C("b2ece2"));
            }
        }

        static void Supper(TideArt a)
        {
            var fire=P(1,1.025f,-40);
            a.Glow(fire+U(.61f),1.57f,C("ff843684"));
            a.Glow(fire+U(.46f),.747f,C("ffd357b6"));
            // Sixteen flecks as in valleyArtLights. A folded wind-weighted
            // surface keeps each spark legible from both sides of the fire.
            for(int i=0;i<16;i++)
            {
                float age=(i+.5f)/16;
                var offset=Radial(2.4f*i)*(.19f+.11f*Sin(i*7.16f));
                var spark=fire+offset+P(.443f*age*age,.817f+1.33f*age,0);
                var radius=.025f*(1-.47f*age);
                var tip=spark+P(radius*.61f,radius*2.14f,0);
                var wind=.086f+.17f*age;
                foreach(var axis in new[]{Vector3.right,Vector3.forward})
                    a.Sail(spark-U(radius),spark+axis*radius,tip,spark-axis*radius,
                        i%3==0?Gold:Amber,wind,wind,wind+.012f,wind);
                if(i<11)a.Glow(spark,.087f,C("ffbb4a8a"));
            }
            var stove=P(-1.7f,.935f,-38.3f);
            a.Glow(stove+U(.48f),.76f,C("ff823484"));
            Steam(a,stove+U(1.028f),.862f);
            // The fifth bowl's rim is 1.21 m above the feet of SupperTable.
            var bowl=P(6.1f,1.067f+1.249f,-38.95f);
            Steam(a,bowl,.661f);
            a.Glow(bowl+U(.015f),.433f,C("ffd18730"));
            Firewood(a,Ground(-2.694f,-39.416f));
        }

        static void Steam(TideArt a,Vector3 basePt,float height)
        {
            // Pale, low-energy overlapping halos follow the curl above the
            // soup. Tint is premultiplied by the lantern shader's vertex alpha.
            for(int i=0;i<3;i++)
            {
                var origin=basePt+Radial(2.19f*i)*.157f;
                for(int j=0;j<9;j++)
                {
                    float t=(j+.47f)/9f;
                    var p=origin+P(.067f*Sin(7*t+i)+.132f*t*t,height*t,.071f*Cos(t*6+i*2));
                    var col=C("fff1ce");
                    col.a=.107f*(1-t);
                    a.Glow(p,.116f+t*.184f,col);
                }
            }
        }

        static void Firewood(TideArt a,Vector3 p)
        {
            // The bundled kindling leans against the original crate, leaving
            // the aisle between the fire and the table unobstructed.
            var axis=Radial(-.37f);
            Vector3 OnSlope(Vector3 d)
            {
                var lo=Ground(p.x-d.x*.31f,p.z-d.z*.31f);
                var hi=Ground(p.x+d.x*.31f,p.z+d.z*.31f);
                return (hi-lo).normalized;
            }
            var along=OnSlope(axis);
            var across=OnSlope(Vector3.Cross(Vector3.up,axis));
            for(int row=0;row<3;row++)
                for(int j=0;j<3-row;j++)
                {
                    var q=p+across*((j-1+row*.5f)*.122f)+U(.055f+.106f*row);
                    var cut=q+along*(.336f+.061f*Sin(7.7f*(row+j)));
                    var tail=q-along*(.316f+.047f*Cos(5.81f*(row-j)));
                    a.Rod(tail,cut,.062f,.063f,(j+row)%2==0?Dark:Wood,8);
                    a.Rod(cut,cut+along*.009f,.049f,.049f,Copper,9);
                    a.Rod(tail,tail-along*.009f,.048f,.048f,Gold,9);
                    a.Rod(cut+along*.009f,cut+along*.015f,.022f,.019f,Wood,6);
                }
            foreach(float sign in new[]{-1f,1f})
            {
                var center=p+along*(.181f*sign)+U(.153f);
                Vector3 Loop(float t)=>center+across*(.197f*Cos(t))+U(.166f*Sin(t));
                for(int i=0;i<12;i++) a.Rod(Loop(i*PI/6),Loop((i+1)*PI/6),.011f,.011f,Gold,5);
            }
        }

        static void Verge(TideArt a)
        {
            // Wildflower clusters follow the camp beds in festival_layout.py.
            // The dense GLB bouquets already exist. Add the shorter, scattered
            // stems and the meadow blade layer absent from the prop archive.
            var beds=new[]{
                Ground(8.5f,-34),Ground(14,-34),Ground(13.6f,-30),Ground(6.6f,-22),
                Ground(-.8f,-26),Ground(9.8f,-39.3f),Ground(-2,-40),Ground(8.8f,-44.6f),
                Ground(.62f,-45.86f),Ground(5.11f,-33.33f),Ground(.25f,-37.34f),
                Ground(7.63f,-40.21f),Ground(-1.28f,-32.82f),Ground(3.88f,-36.74f)
            };
            var palette=new[]{Cream,C("fe9372"),C("ffbc49"),C("9f9cfa"),C("f59cba")};
            for(int k=0;k<beds.Length;k++)
            {
                var center=beds[k];
                for(int j=0;j<7;j++)
                {
                    var seed=center+Radial(j*2.4f+k)*(.331f+.106f*j);
                    if(ValleyCraft.ClearApron(HomeValley.Offset+seed))continue;
                    var foot=Ground(seed.x,seed.z);
                    int id=1741+93*k+j;
                    a.Grass(foot,.29f,7,j%3==0?C("859c4a"):Leaf,id);
                    if(j==1 || j==4)a.Flowers(foot,.171f,5,palette[(k+j)%palette.Length],id+2);
                    if(j==3) Sprig(a,foot,palette[k%palette.Length],k);
                }
            }
            // A scuffed path round the hearth. The stones follow the exact
            // surface sample rather than forming a second raised walk plane.
            for(int i=0;i<69;i++)
            {
                float t=i/68f;
                float x=3.049f+.863f*Sin(t*6)+.644f*Sin(i*21.43f);
                float z=-46.92f+t*11.17f;
                var foot=Ground(x,z);
                if(i%3==0) a.Grass(foot,.12f,3,Leaf,i+931);
                else
                {
                    float r=.043f+.047f*(1+Sin(i*13.11f));
                    a.Ball(foot+U(.004f),P(r,.016f,r*.607f),i%3==1?C("c8aa7e"):C("b69671"),7);
                }
            }
        }

        static void Sprig(TideArt a,Vector3 foot,Color petal,int seed)
        {
            // A pair of creased leaves beneath each broad petalled daisy.
            for(int stem=0;stem<3;stem++)
            {
                var dir=Radial(stem*2.094f+seed);
                var cross=Vector3.Cross(Vector3.up,dir);
                var basePt=foot+dir*.069f;
                var head=basePt+U(.318f+.127f*stem)+dir*.165f;
                a.Sail(basePt-cross*.009f,basePt+cross*.009f,head+cross*.006f,head-cross*.006f,
                    Leaf,0,0,.052f,.052f);
                foreach(int sign in new[]{-1,1})
                {
                    var joint=Vector3.Lerp(basePt,head,.31f+sign*.11f);
                    var tip=joint+dir*.086f+cross*(.121f*sign)+U(.113f);
                    var mid=Vector3.Lerp(joint,tip,.51f)+U(.044f);
                    a.Sail(joint,mid+dir*.046f,tip,mid-dir*.046f,sign<0?Bud:Leaf,.012f,.03f,.041f,.03f);
                }
                var normal=(U(1)+dir*.68f).normalized;
                var up=Vector3.Cross(normal,cross);
                for(int j=0;j<8;j++)
                {
                    float t=PI*j*.25f;
                    var ray=(cross*Cos(t)+up*Sin(t))*.118f;
                    var width=Vector3.Cross(normal,ray)*.29f;
                    var mid=head+ray*.679f+normal*.013f;
                    a.Sail(head,mid-width,head+ray+normal*.023f,mid+width,petal,.052f,.062f,.072f,.062f);
                }
                a.Sail(head-cross*.034f+normal*.016f,head-up*.034f+normal*.016f,
                    head+cross*.034f+normal*.016f,head+up*.034f+normal*.016f,
                    stem%2==0?Gold:Red,.052f,.052f,.052f,.052f);
            }
        }
    }
}
