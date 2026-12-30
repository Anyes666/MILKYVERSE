using UnityEngine;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public static partial class SeaGarden
    {
        sealed partial class Bay
        {
            void Waterline()
            {
                a.Water(P(0,0,36),new Vector2(478,476),C("218e9c"));
                // Low sun. Break the path of light into tapered shards, keeping
                // the broadest pieces at the horizon and the gaps in the foreground.
                for(int i=0;i<370;i++)
                {
                    float z=R(12,147);
                    float spread=1.7f+z*.083f;
                    float offset=(R(-1,1)+R(-1,1))*.5f;
                    Color fleck=Color.Lerp(white,C("ffa765"),Mathf.Abs(offset));
                    Fleck(P(-z*.06f+offset*spread,R(.015f,.049f),z),
                        R(.055f,.19f)*spread,R(.026f,.088f),fleck);
                }
                for(int i=0;i<190;i++)
                {
                    float x=R(-70,70), z=R(-37,114);
                    Fleck(P(x,.035f,z),R(.24f,1.3f),R(.015f,.06f),i%4==0 ? foam : jade);
                }

                // The only surf inside the bay is small enough to see over from
                // the jetty. Tall breakers sit outside both ferry routes.
                for(int i=0;i<24;i++)
                    Breaker(P(R(-26,26),0,R(8,61)),R(2.8f,6),R(.09f,.27f),R(-.5f,.6f));
                for(int s=-1;s<=1;s+=2)
                {
                    for(int i=0;i<14;i++)
                        Breaker(P(s*R(42,61),0,R(-15,86)),R(5,14),R(.4f,1.25f),s*R(.56f,1.15f));
                    for(int i=0;i<9;i++)
                        Breaker(P(R(-38,38),0,R(-26,-9)),R(4,9),R(.25f,.64f),s*R(.08f,.46f));
                }

                // Sunset gap is deliberately empty. The torn ridges converge
                // on it, framing the lighthouse on one side and the lock on the other.
                for(int i=0;i<26;i++)
                {
                    float angle=Turn*i/26;
                    if(Mathf.Cos(angle)>.883f || Mathf.Cos(angle)<-.91f) continue;
                    var q=P(0,0,35)+Ray(angle)*R(85,138);
                    float height=R(12,37);
                    Stack(q,R(10,21),height,R(9,19),R(-8,8),C("785b81"));
                    Stack(q+Ray(angle+.46f)*12,R(7,16),height*.72f,R(8,17),-3,C("795582"));
                }
                Stack(P(55,0,19),7,20,9,-3,stone);
                Stack(P(60,0,11),9,15,7,-2,warm);
                // Keep the original foot and the same number of random draws.
                // The old overhang hid the whole horizon from three ports.
                Stack(P(50,0,28),3.22f,8.7f,3.36f,.3f,stone);
                WindowSpring(P(50,0,28));
                Stack(P(-55,0,12),11,16,9,1,warm);
                Stack(P(-53,0,2),7,10,5,3,stone);
                Stack(P(-51,0,78),9,14,9,4,plum);
                Stack(P(-62,0,71),8,23,9,1,stone);
                Stack(P(40,0,81),8,10,7,1,stone);
                Stack(P(45,0,72),5,6,7,2,plum);
                // A small sea arch beyond the eastern mooring.
                Stack(P(45,0,-14),4.4f,9,5,3,stone);
                Stack(P(60,0,-15),5.8f,14,5,-2,plum);
                Stack(P(52,6.5f,-15),8,4,3.8f,1,stone);
                for(int i=0;i<42;i++)
                {
                    float angle=Turn*i/42;
                    var q=P(0,0,41)+Ray(angle)*R(73,86);
                    Stack(q,R(1.3f,4),R(1,5),R(1.2f,4),R(-1,1),plum);
                }
                for(int i=0;i<29;i++)
                {
                    var q=i<12 ? P(-12,9,45) : i<21 ? P(14,12,70) : P(0,10,-28);
                    Gull(q+P(R(-13,13),R(-2.8f,3.2f),R(-7,6)),R(.4f,1.08f),R(-1,1));
                }
            }

            // 046. The workshop looks along +X. Keep the spring between the
            // original two banks and the foreground clear of the other ports.
            void WindowSpring(Vector3 p)
            {
                const float fallZ=1.45f;
                Color moss=C("578865"),fern=C("90b56b"),reed=C("3f846a");
                Color spray=C("99e5df"),stream=C("338ea8"),poolBlue=C("317d94");

                // The overhanging seam and its bevel share corners. Plant roots
                // on that seam, so they follow the fractured silhouette.
                void Shelf(Vector3 q,int s,int k)
                {
                    if(k<2){
                        a.Rock(q,P(2.41f,1.93f,1.87f),k==0 ? Color.Lerp(stone,plum,.24f) : stone,50+7*k+s);
                        return;
                    }
                    bool green=k%2==0;
                    float phase=1.67f*k+1.16f*s;
                    Color face=green ? warm : stone;
                    Color foot=Color.Lerp(face,k==0 ? ink : plum,k==0 ? .66f : .49f);
                    Color rim=Color.Lerp(face,shell,.29f);
                    Vector3 Corner(int i,int tier)
                    {
                        i%=6;
                        float angle=(i-2)*Turn/6+.108f*Mathf.Sin(phase+2.55f*i);
                        float split=Mathf.Sin(phase+.87f+1.81f*i);
                        float scale=1+.074f*split;
                        float y=tier==0 ? 0 : tier==1 ? .82f+.2f*split :
                            tier==2 ? 1.19f : tier==3 ? 1.34f : 1.81f+.07f*split;
                        if(tier==2||tier==3)y+=.096f*Mathf.Cos(angle+phase)+.045f*split;
                        float r=tier==0 ? .87f : tier==1 ? 1 : tier==2 ? .91f : tier==3 ? 1.04f : .71f;
                        Vector3 ray=Ray(angle)*(scale*r);
                        return q+P(1.29f*ray.x,y,.91f*ray.z);
                    }
                    var lo=Corner(0,0);var mid=Corner(0,1);var seam=Corner(0,2);
                    var ledge=Corner(0,3);var top=Corner(0,4);
                    for(int i=0;i<6;i++){
                        var b=Corner(i+1,0);var m=Corner(i+1,1);var cut=Corner(i+1,2);
                        var edge=Corner(i+1,3);var cap=Corner(i+1,4);
                        Color grain=Color.Lerp(face,plum,.13f+.085f*Mathf.Sin(phase+i*2.31f));
                        Color shade=Color.Lerp(grain,plum,.41f);
                        bool turf=green&&(i==0||i==(s<0 ? 1 : 5));
                        Color trim=turf ? reed : rim, crown=turf ? moss : rim;
                        a.Tri(q,b,lo,foot);
                        a.WashQuad(lo,b,m,mid,foot,foot,face,grain);
                        a.WashQuad(mid,m,cut,seam,grain,face,shade,shade);
                        a.WashQuad(seam,cut,edge,ledge,shade,shade,trim,trim);
                        a.WashQuad(ledge,edge,cap,top,trim,trim,crown,crown);
                        a.Tri(top,cap,q+Up(1.82f),crown);
                        lo=b;mid=m;seam=cut;ledge=edge;top=cap;
                    }
                    if(!green)return;

                    // A fan of folded shore leaves. The outer blades hang over
                    // the stone, the younger leaves turn up beside the grass.
                    var left=Corner(0,3);var right=Corner(1,3);
                    var root=Vector3.Lerp(left,right,.5f+.15f*Mathf.Sin(phase));
                    float size=k==2 ? 1 : .79f;
                    for(int j=0;j<(k==2 ? 8 : 6);j++){
                        float turn=phase+2.4f*j;
                        float rise=.31f+.14f*Mathf.Sin(turn*1.71f);
                        var dir=Ray(turn);
                        var basePoint=root+dir*.042f+P(.053f,.012f,0);
                        var elbow=basePoint+(dir*.195f+Up(rise*.78f))*size;
                        var tip=basePoint+(dir*(.55f-rise*.62f)+Up(1.67f*rise-.27f))*size;
                        var w=Ray(turn+Turn*.25f)*(.076f*size);
                        var spine=elbow+Up(.047f*size);
                        Color blade=Color.Lerp(jade,fern,.5f+.42f*Mathf.Cos(turn*2));
                        a.Sail(elbow-w,tip,spine,basePoint,Color.Lerp(reed,blade,.48f),.013f,.034f,.013f,0);
                        a.Sail(spine,tip,elbow+w,basePoint,blade,.013f,.034f,.013f,0);
                    }
                    var clump=Vector3.Lerp(left,right,s<0 ? .83f : .17f)+P(.083f,.074f,0);
                    a.Grass(clump,.099f,3,jade,62+k+s);
                    if(k==2)a.Flowers(clump,.069f,2,Color.Lerp(shell,white,.38f),87+s);

                    // A trailing sprig breaks the lower edge of the two near ledges.
                    if(k!=2)return;
                    var stem=Vector3.Lerp(left,right,s<0 ? .14f : .81f);
                    for(int j=0;j<5;j++){
                        var end=stem+P(j==0 ? -.095f : -.018f,-.105f,s*.056f*Mathf.Sin(j+phase));
                        var w=P(0,0,.012f);
                        a.Sail(stem-w,stem+w,end+w,end-w,reed,0,0,0,0);
                        float side=j%2==0 ? .125f : -.102f;
                        var bud=end+P(-.04f,-.045f,side*.67f);
                        var tip=end+P(-.051f,-.14f,side);
                        a.Sail(end,bud+Up(.051f),tip,bud-Up(.074f),j%2==0 ? moss : fern,0,.008f,.02f,.008f);
                        stem=end;
                    }
                }
                for(int s=-1;s<=1;s+=2)
                    for(int k=0;k<5;k++)
                        Shelf(p+P(-3.13f+k*.36f,1.26f*k-.16f,s*(1.61f+.28f*Mathf.Cos(2*k))+fallZ),s,k);

                // A continuous vertex wash gives the body broad pools of colour.
                // Curl both margins back into the shaded underside so that the
                // side view through the inlet still reads as a volume.
                var lip=p+P(-3.22f,6.35f,fallZ);
                var pool=lip+P(-1.82f,-6.25f,0);
                const int lanes=11,rows=11;
                Vector3 Flow(float i,float j)
                {
                    float u=i*2/lanes-1,t=j/rows;
                    float swash=Mathf.Sin(3.2f*u+2.1f*t);
                    float reach=1.82f*(1.29f*t-.29f*t*t)+(.035f+.123f*t)*swash+.038f*(1-u*u);
                    float h=(.068f*swash+.08f*t)*(1-t)-6.40f*t*t;
                    float side=u*(.715f-.17f*t+.46f*t*t)+.066f*swash+.034f*Mathf.Sin(5.7f*t);
                    return lip+P(-reach,h,side);
                }
                Color Wash(float i,float j)
                {
                    float u=i*2/lanes-1,t=j/rows;
                    float lightness=.42f+.17f*Mathf.Sin(4*u+3.5f*t)+.12f*Mathf.Cos(7*u-2.6f*t)
                        +.095f*Mathf.Cos(10*t+u*2)+.33f*Mathf.Pow(1-t,7)+.38f*Mathf.Pow(t,6);
                    return Color.Lerp(stream,spray,lightness);
                }
                for(int i=0;i<lanes;i++){
                    var l=Flow(i,0);var r=Flow(i+1,0);
                    Color cl=Wash(i,0),cr=Wash(i+1,0);
                    var back=P(1.79f,0,0);
                    a.WashQuad(l+back,l,r,r+back,poolBlue,cl,cr,poolBlue);
                    for(int j=1;j<=rows;j++){
                        var bl=Flow(i,j);var br=Flow(i+1,j);
                        Color dl=Wash(i,j),dr=Wash(i+1,j);
                        a.WashQuad(l,bl,br,r,cl,dl,dr,cr);
                        l=bl;r=br;cl=dl;cr=dr;
                    }
                }
                for(int j=0;j<rows;j++){
                    var depth=P(.17f,-.145f,0);
                    var l=Flow(0,j);var bl=Flow(0,j+1);
                    var r=Flow(lanes,j);var br=Flow(lanes,j+1);
                    for(int side=-1;side<=1;side+=2){
                        var top=side<0 ? l : br;
                        var bottom=side<0 ? bl : r;
                        var curl=depth*.36f+P(0,0,.056f*side);
                        a.WashQuad(top,top+curl,bottom+curl,bottom,spray,stream,stream,spray);
                        a.WashQuad(top+curl,top+depth,bottom+depth,bottom+curl,stream,poolBlue,poolBlue,stream);
                    }
                    a.Quad(bl+depth,l+depth,r+depth,br+depth,poolBlue);
                }

                // Return the top shelf into the cliff. Its side faces meet the
                // curled margins exactly, leaving no open lip at grazing angles.
                var rear=P(1.79f,0,0);
                var underside=P(.17f,-.145f,0);
                for(int side=-1;side<=1;side+=2){
                    var edge=Flow(side<0 ? 0 : lanes,0);
                    var tuck=edge+underside;
                    var curl=edge+underside*.36f+P(0,0,.056f*side);
                    var far=edge+rear;
                    if(side<0){
                        a.Tri(edge,far,curl,stream);
                        a.Quad(curl,far,far+underside,tuck,poolBlue);
                    } else {
                        a.Tri(edge,curl,far,stream);
                        a.Quad(curl,tuck,far+underside,far,poolBlue);
                    }
                }
                var lowL=Flow(0,0)+underside;var lowR=Flow(lanes,0)+underside;
                a.Quad(lowL,lowL+rear,lowR+rear,lowR,poolBlue);

                // Short tapering threads run on the convex face. Only the thin
                // filaments and plant tips catch the existing breeze.
                void Thread(float lane,float start,float length,float width,float drift,Color tint)
                {
                    Vector3 Point(float t)
                    {
                        float j=start+length*t;
                        return Flow(lane+drift*t+.18f*Mathf.Sin(4*t+lane),j)+P(-.048f,.044f,0);
                    }
                    var at=Point(0);
                    var w=P(0,0,.003f);
                    for(int k=1;k<=4;k++){
                        float t=k*.25f;
                        var next=Point(t);
                        var span=P(0,0,.002f+width*(1-t)*Mathf.Sin(2.75f*t));
                        a.Sail(at-w,next-span,next+span,at+w,tint,.008f,.008f,.008f,.008f);
                        at=next;w=span;
                    }
                }
                Thread(.72f,.18f,4.53f,.064f,.31f,foam);
                Thread(1.46f,3.27f,3.23f,.034f,-.37f,spray);
                Thread(2.94f,.09f,2.32f,.087f,-.56f,foam);
                Thread(3.35f,5.12f,3.38f,.045f,.64f,spray);
                Thread(4.06f,1.64f,3.57f,.066f,.38f,spray);
                Thread(5.56f,.13f,1.66f,.118f,.84f,foam);
                Thread(6.22f,3.29f,1.87f,.043f,-.42f,foam);
                Thread(7.27f,6.68f,2.96f,.048f,.52f,foam);
                Thread(8.73f,.44f,4.31f,.077f,-.64f,spray);
                Thread(9.78f,2.9f,3.26f,.04f,.55f,foam);
                Thread(10.55f,6.8f,3.3f,.042f,-.47f,spray);

                for(int i=0;i<7;i++){
                    float u=(i+.26f)*lanes/6.5f;
                    float swell=Mathf.Sin(2.41f*i);
                    var q=Flow(u,rows)+P(-.045f,.164f,0);
                    a.Ball(q,P(.41f,.31f+.11f*swell,.36f),i%3==0 ? foam : spray,5);
                    a.Ball(q+P(-.39f,.28f+.24f*swell,.13f*Mathf.Cos(i)),P(.082f,.096f,.08f),foam,4);
                    var bead=Flow(u,2.55f+i*.94f+.6f*swell)+P(-.128f,.04f,-.051f);
                    a.Ball(bead,P(.022f,.046f+.021f*swell,.025f),foam,4);
                }
                Band(pool,1.33f,.062f,spray,15,.42f,3.36f);
                Band(pool+Up(.014f),1.72f,.035f,foam,11,.29f,4.16f);
            }

            // Rounded, slightly hooked crests. A paired strip keeps the back of
            // the wave blue and the thin lip ivory when looking back from the boat.
            void Breaker(Vector3 p,float length,float height,float yaw)
            {
                Vector3 along=Ray(yaw+Turn*.25f);
                Vector3 outwards=Ray(yaw);
                Vector3 Knot(int i,int k)
                {
                    float u=i/10f*2-1;
                    float curl=1-u*u;
                    float v=height*curl;
                    var mid=p+along*(length*.5f*u)+outwards*(u*u*length*.09f);
                    switch(k)
                    {
                        case 0: return mid-outwards*v*1.1f-Up(.035f);
                        case 1: return mid-outwards*v*.34f+Up(.66f*v);
                        case 2: return mid-outwards*v*.42f+Up(.91f*v);
                        case 3: return mid+Up(v);
                        default: return mid+outwards*2.3f*v-Up(.04f);
                    }
                }
                for(int i=0;i<10;i++)
                {
                    for(int k=0;k<4;k++)
                    {
                        var tint=k==0?C("399ea2"):k==3?C("348e9c"):k==1?jade:foam;
                        float lo=k==0 ? 0 : .15f*height;
                        float hi=k==3 ? 0 : .15f*height;
                        a.Sail(Knot(i,k),Knot(i,k+1),Knot(i+1,k+1),Knot(i+1,k),
                            tint,lo,hi,hi,lo);
                    }
                    if(i>2 && i<8 && height>.48f)
                    {
                        var bead=Knot(i,2)+Up(R(.12f,.47f)*height)-outwards*R(.15f,.35f);
                        a.Ball(bead,P(.065f,.042f,.054f),foam,5);
                    }
                }
            }

            // Vertical basalt striations, dark tide band and a sun-facing lip.
            // These stacks are outside the navigable routes.
            void Stack(Vector3 p,float rx,float height,float rz,float lean,Color stoneColor)
            {
                int n=9;
                float phase=R(0,Turn);
                Vector3 Row(int i,int j)
                {
                    i%=n;
                    float angle=Turn*i/n+phase;
                    float s=.9f+.14f*Mathf.Sin(i*4.21f+phase);
                    float y=j==0?-.35f:j==1?height*.14f:j==2?height*.66f:
                        height*(.87f+Mathf.Sin(angle)*.1f+.03f*Mathf.Cos(3*angle));
                    float taper=(j==0?1.18f:j==1?1:j==2?.92f:.78f)*s;
                    return p+P(rx*Mathf.Sin(angle)*taper+lean*y/height,y,rz*Mathf.Cos(angle)*taper);
                }
                var cap=p+P(lean,height*.91f,0);
                for(int i=0;i<n;i++)
                {
                    var rock=Color.Lerp(stoneColor,plum,R(.06f,.51f));
                    for(int j=0;j<3;j++)
                    {
                        Color col=j==0 ? Color.Lerp(ink,plum,.51f) :
                            j==1 ? rock : Color.Lerp(rock,warm,R(.03f,.56f));
                        a.Tri(Row(i,j),Row(i+1,j),Row(i,j+1),col);
                        a.Tri(Row(i,j+1),Row(i+1,j),Row(i+1,j+1),Color.Lerp(col,plum,.18f));
                    }
                    a.Tri(cap,Row(i,3),Row(i+1,3),Color.Lerp(stoneColor,shell,.46f));
                    if(p.y>0) a.Tri(p-Up(.35f),Row(i+1,0),Row(i,0),plum);
                }
            }

            void Gull(Vector3 p,float span,float dir)
            {
                var x=Ray(dir+Turn*.25f)*span;
                var z=Ray(dir)*span;
                for(int s=-1;s<=1;s+=2)
                {
                    var elbow=p+x*(s*.45f)+Up(.22f*span);
                    var tip=p+x*s-z*.23f+Up(span*R(-.04f,.36f));
                    a.Sail(p-z*.15f,p+z*.09f,elbow+z*.06f,elbow-z*.09f,white,0,0,.08f,.08f);
                    a.Sail(elbow-z*.09f,elbow+z*.06f,tip,tip-z*.02f,white,.08f,.08f,.24f,.24f);
                }
            }
        }
    }
}
