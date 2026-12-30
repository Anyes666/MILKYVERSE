using UnityEngine;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public static partial class SeaGarden
    {
        sealed partial class Bay
        {
            readonly Color walnut=C("643636"), honey=C("c47b47"), brass=C("ce8740"), enamel=C("257975"),
                patina=C("12535b"), midnight=C("182d3c"), lilac=C("bc669f"), blush=C("ffc7ae");

            // 018: through-hull windows and a continuous dry working side. All
            // new fittings sit on the existing counter, walls or overhead beams.
            void Workshop(Vector3 p)
            {
                var floor=p+P(2.14f,.029f,0);
                a.Floor(floor,new Vector2(5.46f,8.04f),.45f,dark);
                InlaidDeck(p);
                var back=p+P(4.51f,2.22f,0);
                a.Box(back-Up(1.55f),P(.21f,1.37f,7.42f),dark);
                a.Box(back+Up(1.66f),P(.21f,1.59f,7.42f),patina);
                a.Block(p+P(4.51f,2.32f,0),P(.21f,4.66f,7.42f));
                Counter(p);
                a.Block(p+P(3.96f,.58f,0),P(1.16f,1.16f,7.28f));
                for(int j=0;j<4;j++)
                {
                    var centre=back+P(0,0,(j-1.5f)*1.84f);
                    OpenPort(centre);
                    var fixture=centre+P(-.82f,1.44f,0);
                    a.Rod(fixture,fixture+Up(.61f),.044f,.046f,brass,6);
                    a.TrialTurn(fixture,12,(-.26f,.083f,light),(-.214f,.189f,white),
                        (-.197f,.242f,gold),(-.157f,.25f,brass),(-.128f,.206f,teal),
                        (-.04f,.093f,dark),(.014f,.077f,gold),(.06f,.076f,bronze));
                    a.Glow(fixture-Up(.24f),.84f,gold);
                    var leg=centre+P(-.41f,-4.63f,0);
                    a.Rod(leg,leg+Up(2.33f),.32f,.23f,wood,8);
                }
                for(int k=0;k<3;k++)
                {
                    var line=p+P(.77f+k*1.43f,4.26f,0);
                    a.Rod(line-P(0,0,3.62f),line+P(0,0,3.62f),.086f,.086f,bronze,8);
                    for(int j=-2;j<=2;j++)
                    {
                        var joint=line+P(0,0,j*1.45f);
                        a.Rod(joint-P(0,0,.057f),joint+P(0,0,.057f),.119f,.119f,brass,8);
                        a.Box(joint+Up(.19f),P(.088f,.31f,.086f),ink);
                    }
                }
                a.Rod(p+P(.52f,4.03f,-3.31f),p+P(4.39f,4.03f,-3.31f),.12f,.12f,bronze,8);
                a.Rod(p+P(.52f,.09f,-3.31f),p+P(.52f,4.05f,-3.31f),.13f,.13f,bronze,8);
                a.Block(p+P(.52f,2.02f,-3.31f),P(.27f,4.04f,.27f));
                Basins(p);
                GaugeBench(p+P(3.97f,1.144f,0));
                Pantry(p);
                SideWalls(p);
                for(int j=0;j<2;j++){
                    var strip=p+P(4.345f,3.106f+j*.637f,0);
                    a.Box(strip,P(.156f,.119f,7.318f),walnut);
                    a.Box(strip+P(-.082f,.022f,0),P(.034f,.031f,7.305f),brass);
                }
                for(int j=0;j<8;j++){
                    var crown=p+P(4.405f,3.413f,(j-3.5f)*.911f);
                    PanelFront(crown,.879f,.482f,.036f,j%2==0?dark:patina);
                    a.Box(crown+P(-.03f,0,0),P(.046f,.133f,.133f),brass);
                    a.Cube(crown+P(-.059f,0,0),P(.037f,.076f,.076f),Quaternion.Euler(45,0,0),gold);
                }
            }

            void InlaidDeck(Vector3 p)
            {
                // Narrow caulking gaps, staggered butt joints and brass banding
                // along the teal border. Keep the walking surface level.
                for(int j=0;j<18;j++)
                {
                    float z=(j-8.5f)*.4f;
                    float from=-.55f;
                    for(int k=0;k<3;k++)
                    {
                        float to=k==2?3.53f:.52f+.28f*(j*5%4)+1.63f*k;
                        var q=p+P((from+to)*.5f,.039f,z);
                        var x=P((to-from)*.5f-.006f,0,0);var side=P(0,0,.194f);
                        Color tint=Color.Lerp(wood,honey,((j*7+k*3)%11)*.055f+.12f);
                        if(j==0||j==17)tint=patina;
                        a.Quad(q-x-side,q-x+side,q+x+side,q+x-side,tint);
                        a.Quad(q-x-side+Up(.001f),q-x-side+P(0,.001f,.012f),
                            q+x-side+P(0,.001f,.012f),q+x-side+Up(.001f),Color.Lerp(tint,shell,.37f));
                        if(j>0&&j<17){
                            var g=q+P(.07f*(j%3-1),.002f,(k%2==0?.08f:-.09f));
                            Fleck(g,x.x*.67f,.012f,Color.Lerp(tint,walnut,.37f));
                            Fleck(g+P(.04f,0,.04f),x.x*.42f,.008f,Color.Lerp(tint,shell,.37f));
                        }
                        from=to;
                    }
                }
                for(int s=-1;s<=1;s+=2)
                    for(int i=0;i<2;i++)
                        a.Box(p+P(1.49f,.043f,s*(3.19f+.047f*i)),P(4.06f,.006f,.024f),i==0?brass:light);
                var hub=p+P(1.37f,.047f,0);
                Band(hub,1.62f,.031f,brass,40);
                Band(hub,1.54f,.017f,shell,40);
                Band(hub,1.32f,.061f,dark,40);
                for(int i=0;i<32;i++){
                    var d=Ray(i*Turn/32);var r=Ray(i*Turn/32+Turn*.25f);
                    var tip=hub+d*1.51f;
                    a.Tri(tip,hub+d*1.36f+r*.03f,hub+d*1.36f-r*.03f,i%4==0?white:gold);
                    if(i%4!=0)continue;
                    var end=hub+d*(i%8==0?1.23f:.81f);
                    var left=hub+Ray((i-2)*Turn/32)*.36f;
                    var right=hub+Ray((i+2)*Turn/32)*.36f;
                    a.Tri(hub,left,end,shell);a.Tri(hub,end,right,patina);
                }
            }

            // Chamfered drawer front with a narrow inside return. Only the
            // exposed face and shoulders are needed against a solid cabinet.
            void PanelFront(Vector3 p,float w,float h,float r,Color color)
            {
                var v=Up(h*.5f);var side=P(0,0,w*.5f);
                var t=v-Up(r);var x=side-P(0,0,r);
                var q=p-P(.018f,0,0);
                var lit=Color.Lerp(color,shell,.37f);
                var shade=Color.Lerp(color,midnight,.37f);
                a.Quad(q-t-x,q-t+x,q+t+x,q+t-x,color);
                a.Quad(p-v-side,p-v+side,q-t+x,q-t-x,shade);
                a.Quad(p+v+side,p+v-side,q+t-x,q+t+x,lit);
                a.Quad(p-v+side,p+v+side,q+t+x,q-t+x,shade);
                a.Quad(p+v-side,p-v-side,q-t-x,q+t-x,Color.Lerp(color,jade,.29f));
            }

            void Counter(Vector3 p)
            {
                a.Box(p+P(3.98f,.51f,0),P(.94f,1,7.25f),midnight);
                // Five planks frame two real holes. Keep the dark recessed
                // bowls below the top instead of stacking a slab on the wood.
                void Plank(float x1,float x2,float z1,float z2)
                    => a.Box(p+P((x1+x2)*.5f,1.067f,(z1+z2)*.5f),P(x2-x1,.153f,z2-z1),honey);
                Plank(3.39f,3.569f,-3.635f,3.635f);
                Plank(4.211f,4.49f,-3.635f,3.635f);
                Plank(3.569f,4.211f,-3.635f,-3.062f);
                Plank(3.569f,4.211f,-2.478f,-2.297f);
                Plank(3.569f,4.211f,-1.713f,3.635f);
                a.Joinery(p+P(3.416f,1.04f,0),P(.102f,.134f,7.27f),.043f,walnut,Quaternion.identity);
                a.Box(p+P(3.39f,1.054f,0),P(.061f,.025f,7.21f),gold);
                a.Box(p+P(4.405f,1.177f,0),P(.044f,.082f,7.26f),patina);
                a.Box(p+P(4.405f,1.228f,0),P(.055f,.027f,7.26f),brass);
                a.Box(p+P(3.47f,.099f,0),P(.17f,.122f,7.22f),walnut);
                a.Box(p+P(3.41f,.176f,0),P(.07f,.033f,7.22f),brass);
                for(int i=0;i<10;i++)
                {
                    var q=p+P(3.51f,.537f,(i-4.5f)*.708f);
                    bool woodwork=i>=3&&i<=6;
                    var baseTint=woodwork?walnut:patina;
                    var face=woodwork?Color.Lerp(honey,wood,.49f):enamel;
                    a.Box(q-P(.036f,0,0),P(.08f,.83f,.684f),baseTint);
                    PanelFront(q+P(-.075f,.264f,0),.632f,.239f,.031f,face);
                    PanelFront(q+P(-.075f,-.105f,0),.615f,.439f,.038f,face);
                    PanelFront(q+P(-.093f,-.105f,0),.491f,.328f,.017f,Color.Lerp(baseTint,face,.54f));
                    var handle=q+P(-.137f,.262f,0);
                    a.Rod(handle-P(0,0,.135f),handle+P(0,0,.135f),.023f,.023f,gold,6);
                    for(int s=-1;s<=1;s+=2){
                        var end=handle+P(0,0,.12f*s);
                        a.Box(end+P(.029f,0,0),P(.076f,.069f,.048f),brass);
                        a.Box(q+P(-.101f,-.097f+.155f*s,.282f*(i%2==0?-1:1)),P(.047f,.062f,.068f),brass);
                    }
                    if(i==1||i==8)
                        for(int j=-2;j<=2;j++)
                            a.Box(q+P(-.122f,-.11f+j*.055f,0),P(.032f,.023f,.41f),dark);
                }
            }

            void OpenPort(Vector3 p)
            {
                // One continuous profile replaces the hidden walls of three
                // overlapping cylinders. The .631 m clear opening is unchanged.
                const int n=32;
                Vector3 Direction(int j) => P(0,Mathf.Sin(Turn*j/n),Mathf.Cos(Turn*j/n));
                Vector3 Edge(Vector3 d) => p+d*(.92f/Mathf.Max(Mathf.Abs(d.y),Mathf.Abs(d.z)));
                for(int j=0;j<n;j++)
                {
                    var d=Direction(j);var next=Direction(j+1);
                    Vector3 A(float x,float r)=>p+P(x,0,0)+d*r;
                    Vector3 B(float x,float r)=>p+P(x,0,0)+next*r;
                    void Turned(float x0,float r0,float x1,float r1,Color tint)
                        => a.Quad(A(x0,r0),A(x1,r1),B(x1,r1),B(x0,r0),tint);
                    var face=Color.Lerp(bronze,gold,.23f+.21f*Mathf.Sin(j*.393f+.6f));
                    a.Quad(A(0,.84f),Edge(d),Edge(next),B(0,.84f),patina);
                    a.Quad(A(0,.84f),B(0,.84f),Edge(next),Edge(d),dark);
                    Turned(.116f,.631f,-.13f,.631f,walnut);
                    Turned(-.13f,.631f,-.174f,.658f,light);
                    Turned(-.174f,.658f,-.174f,.691f,gold);
                    Turned(-.174f,.691f,-.118f,.712f,walnut);
                    Turned(-.118f,.712f,-.118f,.817f,face);
                    Turned(-.118f,.817f,-.09f,.85f,brass);
                    Turned(-.09f,.85f,.116f,.85f,walnut);
                    Turned(.116f,.85f,.116f,.631f,brass);
                    if(j%4==0)a.Rod(A(-.112f,.76f),A(-.157f,.76f),.045f,.033f,light,6);
                }
                for(int s=-1;s<=1;s+=2){
                    var q=p+P(-.138f,0,s*.806f);
                    a.Box(q,P(.106f,.183f,.174f),walnut);
                    a.Rod(q-Up(.125f),q+Up(.125f),.051f,.051f,brass,6);
                    a.Box(q+P(-.072f,0,0),P(.05f,.064f,.198f),gold);
                }
            }

            // 080: brass pressure case, ceramic dial and hand, copper still
            // and sample columns. The bent tube feeds a vessel on the same plinth.
            void GaugeBench(Vector3 p)
            {
                a.Joinery(p,P(.88f,.112f,2.08f),.079f,walnut,Quaternion.identity);
                a.Box(p+P(-.428f,.019f,0),P(.042f,.029f,1.89f),gold);
                // Keep the tall equipment in the rear 30 cm, behind the eye
                // when the player turns from the sill to face the bay.
                var meter=p+P(.243f,.492f,-.084f);
                a.TrialTurn(meter+P(.036f,-.44f,0),8,(0,.163f,brass),(.06f,.132f,bronze),(.091f,.065f,gold),(.33f,.061f,bronze));
                Dial(meter,Vector3.forward,.323f,.77f);
                var boiler=p+P(.27f,.053f,.497f);
                a.TrialTurn(boiler,12,(0,.137f,walnut),(.06f,.143f,brass),(.12f,.106f,gold),(.22f,.134f,bronze),
                    (.38f,.129f,brass),(.47f,.106f,gold),(.55f,.056f,honey),(.61f,.051f,bronze),
                    (.625f,.079f,gold),(.664f,.074f,brass));
                a.TrialTurn(boiler+P(-.044f,0,.139f),8,(0,.056f,brass),(.18f,.058f,gold),
                    (.216f,.043f,lilac),(.36f,.043f,blush),(.41f,.063f,brass));
                a.TrialCord(boiler+Up(.65f),boiler+P(0,1.14f,-.08f),meter+Up(.309f),.035f,.027f,gold,9);
                var rack=p+P(.257f,.055f,-.716f);
                for(int i=-1;i<=1;i++){
                    var root=rack+P(0,0,i*.169f);
                    float h=.43f+.059f*(i+1);
                    a.TrialTurn(root,8,(0,.082f,bronze),(.081f,.074f,gold),(.107f,.06f,lilac),
                        (h-.132f,.057f,blush),(h-.093f,.057f,white),(h-.077f,.071f,bronze),(h,.06f,gold));
                    a.Glow(root+Up(.25f),.29f,pink);
                }
                a.TrialCord(rack+Up(.46f),rack+P(.04f,.82f,.08f),meter-P(0,0,.271f),.022f,.024f,brass,7);
                a.Box(rack+P(-.063f,.147f,0),P(.044f,.053f,.512f),brass);
                for(int i=-2;i<=2;i++){
                    var cap=p+P(-.313f,.055f,i*.172f);
                    a.TrialTurn(cap,6,(0,.065f,midnight),(.049f,.053f,brass),(.059f,.034f,i==0?terra:light));
                }
            }

            // Local horizontal and up span the face. Its normal points into
            // the room on both the workbench and the instrument wall.
            void Dial(Vector3 p,Vector3 x,float r,float angle)
            {
                var n=Vector3.Cross(x,Vector3.up);
                Vector3 D(float t) => x*Mathf.Sin(t)+Up(Mathf.Cos(t));
                a.Rod(p-n*r*.36f,p,r,r,walnut,24);
                a.Rod(p,p+n*r*.113f,r,r*.904f,gold,24);
                var face=p+n*r*.132f;
                a.Rod(p+n*r*.11f,face,r*.835f,r*.812f,white,24);
                var axis=face+n*.006f;
                for(int i=-8;i<=8;i++){
                    float t=i*.283f;var d=D(t);var tangent=D(t+Turn*.25f);
                    var edge=axis+d*r*.772f;
                    float w=(i%4==0?.043f:.024f)*r;
                    a.Tri(edge+tangent*w,edge-tangent*w,edge-d*r*(i%4==0?.236f:.118f),i>5?terra:midnight);
                }
                for(int i=-8;i<8;i++){
                    var d=D(i*.283f);var next=D((i+1)*.283f);
                    a.Quad(axis+d*r*.775f,axis+next*r*.775f,axis+next*r*.8f,axis+d*r*.8f,
                        i>=5?terra:i<=-4?jade:brass);
                }
                var centre=axis-Up(r*.425f);
                a.Tri(centre-x*r*.147f,centre+x*r*.147f,centre+Up(r*.094f),patina);
                a.Tri(centre+x*r*.147f,centre-x*r*.147f,centre-Up(r*.094f),gold);
                var hub=axis+n*.008f;
                var pointer=D(angle);var normal=D(angle+Turn*.25f);
                a.Tri(hub+normal*r*.089f-pointer*r*.2f,hub+pointer*r*.69f,hub-normal*r*.089f-pointer*r*.2f,terra);
                a.Rod(hub-n*.024f,hub+n*.03f,r*.101f,r*.078f,brass,8);
            }

            void Basins(Vector3 p)
            {
                for(int k=0;k<2;k++)
                {
                    var basin=p+P(3.89f,1.048f,-2.77f+.765f*k);
                    Vector3 Corner(int i,float x,float z,float h)
                    {
                        float t=(i/3+i%3*.5f)*Turn*.25f;
                        float mid=(i/3+.5f)*Turn*.25f;
                        return basin+P(Mathf.Sign(Mathf.Sin(mid))*(x-.076f),h,
                            Mathf.Sign(Mathf.Cos(mid))*(z-.076f))+Ray(t)*.076f;
                    }
                    for(int i=0;i<12;i++){
                        int next=(i+1)%12;
                        void Lip(float x0,float z0,float h0,float x1,float z1,float h1,Color tint)
                            => a.Quad(Corner(i,x0,z0,h0),Corner(i,x1,z1,h1),
                                Corner(next,x1,z1,h1),Corner(next,x0,z0,h0),tint);
                        a.Tri(basin,Corner(i,.256f,.227f,0),Corner(next,.256f,.227f,0),jade);
                        Lip(.256f,.227f,0,.287f,.255f,.057f,patina);
                        Lip(.287f,.255f,.057f,.297f,.271f,.118f,midnight);
                        Lip(.297f,.271f,.118f,.315f,.288f,.132f,bronze);
                        Lip(.315f,.288f,.132f,.36f,.333f,.132f,gold);
                        Lip(.36f,.333f,.132f,.379f,.349f,.091f,brass);
                    }
                    Band(basin+Up(.002f),.128f,.011f,foam,14,.65f,k*.9f);
                    Band(basin+Up(.002f),.16f,.009f,foam,11,.42f,k*.8f+.64f);
                    var tap=basin+P(.337f,.127f,-.116f);
                    a.TrialTurn(tap,8,(0,.082f,bronze),(.101f,.069f,gold),(.14f,.045f,bronze),(.32f,.042f,brass));
                    var spout=tap+P(-.079f,.504f,.271f);
                    var bend=Vector3.Lerp(tap+Up(.504f),spout,.5f);
                    a.TrialCord(tap+Up(.31f),tap+Up(.504f),bend,.043f,.038f,gold,4);
                    a.TrialCord(bend,spout,spout-Up(.175f),.038f,.031f,gold,4);
                    a.TrialTurn(spout-Up(.218f),8,(0,.046f,walnut),(.024f,.052f,gold),(.067f,.043f,bronze));
                    a.Rod(tap+Up(.229f),tap+P(-.067f,.229f,0),.034f,.029f,bronze,6);
                    var valve=tap+P(-.076f,.229f,0);
                    a.Beam(valve-P(0,0,.109f),valve+P(0,0,.109f),.039f,.038f,brass);
                    a.Ball(valve,P(.047f,.046f,.046f),k==0?terra:teal,6);
                }
            }

            void Pantry(Vector3 p)
            {
                a.Joinery(p+P(3.88f,1.175f,1.86f),P(.79f,.064f,1.22f),.076f,walnut,Quaternion.identity);
                var tray=p+P(4.213f,1.179f,1.851f);
                a.Joinery(tray,P(.318f,.079f,1.086f),.058f,patina,Quaternion.identity);
                a.Box(tray+P(-.144f,.071f,0),P(.035f,.094f,1.023f),brass);
                // Ribbed fan shells laid out for grading at the front of the board.
                for(int j=0;j<3;j++)
                {
                    var foot=p+P(3.713f,1.211f,1.492f+j*.349f);
                    Vector3 FanRib(float t) => foot+Ray(1.46f+t*.791f)*(.279f-.04f*t*t)+Up(.04f*(1-t*t));
                    var back=FanRib(-1);
                    for(int k=1;k<=8;k++){
                        var edge=FanRib(k*.25f-1);
                        var peak=(back+edge)*.5f+Up(.021f);
                        a.Tri(foot,back,peak,j==1?pink:warm);
                        a.Tri(foot,peak,edge,j==1?blush:shell);
                        a.Tri(peak,back,edge,walnut);
                        back=edge;
                    }
                }
                for(int j=0;j<5;j++)
                {
                    var fruit=tray+P(.013f,.145f,(j-2)*.203f);
                    a.Ball(fruit,P(.109f,.106f,.103f),j%2==0?terra:gold,8);
                    a.Rod(fruit,fruit+P(.03f,.145f,0),.014f,.011f,walnut,5);
                    a.TrialPetal(fruit+Up(.101f),fruit+Up(.14f)+Ray(j*2.4f)*.096f,
                        Ray(j*2.4f+1.57f)*.041f,Up(.037f),patina,jade);
                }
                Succulent(p+P(4.237f,1.144f,2.933f),1.05f,.49f);
            }

            void Succulent(Vector3 p,float size,float depth=1)
            {
                float width=size*depth;
                a.TrialTurn(p,10,(0,.157f*width,walnut),(.069f*size,.188f*width,terra),
                    (.291f*size,.242f*width,warm),(.317f*size,.268f*width,brass),
                    (.38f*size,.254f*width,gold),(.38f*size,.229f*width,wood),(.33f*size,.204f*width,walnut));
                var root=p+Up(.338f*size);
                for(int i=0;i<13;i++){
                    float t=i*2.4f;
                    var d=Ray(t);d.x*=depth*depth;
                    float h=i*.043f;
                    a.TrialPetal(root,root+(d*(.373f-h*.48f)+Up(.064f+h))*size,
                        Ray(t+1.571f)*.098f*width,Up(.16f*size),patina,i%3==0?C("bfdb72"):jade);
                }
                var stem=root+P(.078f*depth,.662f,-.058f)*size;
                a.TrialCord(root,stem+P(-.133f,-.203f,0),stem,.019f,.014f,teal,5);
                for(int j=0;j<5;j++){
                    float t=j*Turn/5;
                    a.TrialPetal(stem,stem+Ray(t)*(.145f*depth)+Up(.074f),Ray(t+1.571f)*(.062f*depth),-Up(.026f),terra,blush);
                }
                a.Ball(stem+Up(.043f),P(.058f,.044f,.057f),gold,6);
            }

            void SideWalls(Vector3 p)
            {
                // 015 storage wall. The toe moulding and panel seams stay flush
                // with the existing side-wall collision plane.
                for(int s=-1;s<=1;s+=2)
                {
                    var side=p+P(2.18f,0,3.63f*s);
                    for(int i=-6;i<=6;i++){
                        var seam=side+P(i*.326f,2.26f,-s*.007f);
                        a.Box(seam,P(.305f,4.49f,.022f),Color.Lerp(dark,enamel,.37f+.05f*(i*i%6)));
                        a.Box(seam+P(0,-1.73f,-s*.014f),P(.308f,.82f,.034f),i%2==0?wood:walnut);
                    }
                    a.Box(side+P(0,.124f,-s*.027f),P(4.48f,.148f,.08f),walnut);
                    a.Box(side+P(0,.976f,-s*.026f),P(4.48f,.106f,.081f),brass);
                    a.Box(side+P(0,3.57f,-s*.067f),P(4.48f,.23f,.157f),walnut);
                    a.Box(side+P(0,3.458f,-s*.076f),P(4.48f,.034f,.17f),gold);
                    // 060 curved metal ribs and an inset wooden fascia at the eaves.
                    for(int j=0;j<3;j++){
                        var foot=side+P(-1.41f+j*1.43f,3.51f,-s*.076f);
                        a.TrialCord(foot,foot+Up(.75f),foot+P(0,.75f,-s*.654f),
                            .081f,.083f,brass,6);
                    }
                    var brace=side+P(1.09f,2.24f,-s*.027f);
                    a.Box(brace,P(.128f,4.52f,.14f),walnut);
                    a.Box(brace+P(0,0,-s*.067f),P(.035f,4.54f,.037f),brass);
                }
                var shelf=p+P(1.92f,2.65f,3.32f);
                a.Joinery(shelf,P(2.52f,.106f,.57f),.042f,wood,Quaternion.identity);
                a.Box(shelf+P(0,.046f,-.281f),P(2.49f,.039f,.038f),gold);
                for(int s=-1;s<=1;s+=2)
                {
                    var cleat=shelf+P(s*.94f,0,0);
                    a.Beam(cleat+P(0,-.44f,.292f),cleat+P(0,-.049f,-.24f),.076f,.072f,brass);
                    a.Box(cleat+P(0,-.261f,.233f),P(.136f,.473f,.083f),walnut);
                }
                for(int i=-2;i<=1;i++)
                {
                    var jar=shelf+P(.47f*i,.055f,0);
                    float h=.327f+.092f*(i&1);
                    var glaze=i%2==0?patina:terra;
                    a.TrialTurn(jar,10,(0,.142f,bronze),(.071f,.18f,glaze),(h-.05f,.179f,glaze),
                        (h,.135f,brass),(h+.035f,.159f,gold),(h+.071f,.051f,walnut),(h+.129f,.039f,gold));
                    a.Box(jar+P(0,.175f,-.171f),P(.148f,.107f,.027f),shell);
                    a.Box(jar+P(0,.175f,-.187f),P(.099f,.026f,.016f),glaze);
                }
                Succulent(shelf+P(.948f,.055f,0),.81f);
                for(int j=0;j<2;j++)
                {
                    var t=shelf+P(.84f+j*.186f,.353f,-.178f);
                    var end=t+P(-.16f,-.62f+j*.159f,-.202f);
                    var mid=t+P(.084f,.095f,-.318f);
                    a.TrialCord(t,mid,end,.015f,.008f,teal,7);
                    for(int k=1;k<6;k++){
                        float v=k/6f,u=1-v;
                        var root=t*(u*u)+mid*(2*u*v)+end*(v*v);
                        a.TrialPetal(root,root+P(.116f*(k%2==0?-1:1),-.145f,-.054f),P(.072f,.034f,0),-Vector3.forward*.056f,teal,jade);
                    }
                }
                ToolRail(p+P(1.64f,2.12f,3.55f));
                var panel=p+P(1.973f,2.26f,-3.587f);
                a.Box(panel,P(2.17f,1.686f,.084f),walnut);
                a.Box(panel+P(0,0,.048f),P(1.99f,1.48f,.042f),midnight);
                Dial(panel+P(-.251f,0,.241f),Vector3.right,.566f,-.821f);
                for(int j=0;j<2;j++){
                    var item=panel+P(.607f,.28f-j*.57f,.149f);
                    Dial(item,Vector3.right,.226f,j*1.67f-.24f);
                }
                for(int s=-1;s<=1;s+=2){
                    var pipe=panel+P(1.062f*s,-.923f,.112f);
                    a.TrialCord(pipe+Up(.363f),pipe+P(0,-.178f,0),pipe+P(-s*.462f,-.179f,0),
                        .044f,.044f,brass,5);
                    a.Rod(pipe+Up(.358f),pipe+Up(1.887f),.056f,.055f,gold,8);
                    a.TrialCord(pipe+Up(1.88f),pipe+Up(2.08f),pipe+P(-s*.34f,2.081f,0),
                        .057f,.053f,brass,4);
                    a.Box(pipe+P(0,1.069f,0),P(.161f,.112f,.142f),brass);
                    a.Box(pipe+P(0,.456f,0),P(.162f,.106f,.146f),walnut);
                }
                a.Box(panel+P(0,1.156f,.112f),P(1.52f,.101f,.103f),brass);
                a.Box(panel+P(0,-1.102f,.112f),P(1.23f,.083f,.083f),brass);
            }

            void ToolRail(Vector3 p)
            {
                a.Box(p,P(1.403f,.176f,.088f),walnut);
                a.Rod(p+P(-.729f,0,-.061f),p+P(.731f,0,-.061f),.029f,.031f,brass,6);
                for(int j=-1;j<=1;j++)
                {
                    var hook=p+P(j*.444f,0,-.105f);
                    var foot=hook+P(j*.05f,-.67f+.067f*j,0);
                    a.Beam(hook,foot,.046f,.034f,brass);
                    a.Beam(hook-Up(.089f),Vector3.Lerp(hook,foot,.516f),.083f,.068f,wood);
                    a.Rod(hook+P(0,0,.14f),hook-P(0,0,.042f),.042f,.041f,gold,6);
                    var grip=Vector3.Lerp(hook,foot,.519f);
                    a.Rod(grip-Up(.028f),grip+Up(.028f),.052f,.05f,gold,6);
                    if(j==0)
                    {
                        a.Box(foot,P(.244f,.149f,.094f),brass);
                        a.Rod(foot-P(.086f,0,0),foot-P(.154f,0,0),.093f,.062f,bronze,8);
                        a.Rod(foot-P(.153f,0,0),foot-P(.211f,0,0),.091f,.092f,gold,8);
                        a.Rod(foot+P(.107f,0,0),foot+P(.234f,.021f,0),.076f,.027f,gold,5);
                    }
                    else if(j<0)
                    {
                        a.TrialHoop(foot-Up(.108f),Vector3.right*.105f,Up(.116f),.042f,brass,12);
                        a.Rod(foot-Up(.031f),foot+Up(.056f),.051f,.032f,gold,6);
                    }
                    else
                    {
                        for(int s=-1;s<=1;s+=2){
                            var jaw=foot+P(.106f*s,-.112f,0);
                            a.TrialCord(foot,foot+P(.103f*s,-.008f,0),jaw,.052f,.046f,brass,4);
                            a.Rod(jaw+Up(.017f),jaw+P(-.029f*s,-.115f,0),.051f,.031f,gold,6);
                        }
                    }
                }
            }
        }
    }
}
