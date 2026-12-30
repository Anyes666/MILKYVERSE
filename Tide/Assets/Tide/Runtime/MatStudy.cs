using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    // The court owns the walk surface, both landings and the surrounding planting.
    // +Z faces the garden gate. Everything here is in unrotated metres from the floor.
    internal static class MatStudy
    {
        static readonly Color Ink=C("372f36"),Bark=C("533a36"),Cedar=C("794e3c"),Honey=C("b4784b"),
            Chalk=C("e4d7b9"),Paper=C("ffeac1"),Gold=C("dcaf69"),Tile=C("405365"),
            Blue=C("345974"),Green=C("397262"),Rose=C("a65148"),Silk=C("6ca5a1");
        static readonly Color[] Cloth={Blue,C("7d4650"),Green,C("546479"),Rose,C("ae783e"),
            C("638689"),C("48506c"),C("b4916b"),C("4b6453"),C("775978")};
        static Vector3 P(float x,float y,float z)=>new Vector3(x,y,z);
        static Vector3 X(float x)=>Vector3.right*x;
        static Vector3 Y(float y)=>Vector3.up*y;
        static Vector3 Z(float z)=>Vector3.forward*z;

        internal static void Build(TideArt a,Vector3 origin)
        {
            Mats(a,origin);
            Frame(a,origin);
            Roof(a,origin);
            Cabinet(a,origin+P(-3.43f,0,-4.19f),0);
            Cabinet(a,origin+P( 3.43f,0,-4.19f),1);
            Fern(a,origin+P(-4.34f,3.02f,-4.165f));
            Desk(a,origin+P(1.93f,0,.06f));
        }

        // Keep the light on the actual rush fibres instead of floating a second
        // polygon over the mat. The two door reveals tint even the low-effects view.
        static Color Straw(float x,float z,Color straw)
        {
            float front=InverseLerp(2.24f,1.73f,Abs(x+.24f*(4.65f-z)))*InverseLerp(.72f,3.53f,z);
            float west=InverseLerp(1.97f,1.54f,Abs(z-.42f*(x+5.88f)))*InverseLerp(-2.91f,-5.15f,x);
            float shade=InverseLerp(-2.89f,-4.15f,z)*.41f+
                .32f*InverseLerp(1.85f,.86f,Abs(x-1.93f))*InverseLerp(1.04f,.44f,Abs(z-.06f));
            return Color.Lerp(Color.Lerp(straw,Bark,shade),Paper,.65f*Max(front,west));
        }

        static void Mats(TideArt a,Vector3 o)
        {
            // A flush dark timber skirt runs under the 8 by 6 square grid. The
            // door tracks are inlaid, with the highest rail at +14 mm.
            a.Box(o-Y(.107f),P(12.30f,.206f,9.8f),Bark);
            for(int s=-1;s<=1;s+=2){
                a.Box(o+Z(s*4.40f),P(11.76f,.019f,.381f),Cedar);
                a.Box(o+X(s*5.74f),P(.262f,.019f,8.4f),Cedar);
                for(int i=0;i<2;i++){
                    float offset=.044f*i;
                    a.Box(o+P(0,.009f,s*(4.25f+offset)),P(11.50f,.008f,.015f),Honey);
                    a.Box(o+P(s*(5.65f+offset),.009f,0),P(.012f,.008f,8.4f),Honey);
                }
            }
            for(int k=0;k<2;k++){
                a.Box(o+P(0,.005f,4.66f+k*.134f),P(4.0f,.018f,.049f),Honey);
                a.Box(o+P(-5.91f-k*.134f,.005f,0),P(.049f,.018f,3.60f),Honey);
            }
            // Staggered groups share their short edges. Each coloured selvage and
            // every alternating strand is part of the same up-facing mesh.
            Color dark=C("a78a5d"),light=C("cdb077"),edge=C("34574d"),trim=C("708461");
            void Mat(float x,float z,bool turned)
            {
                var longAxis=turned?Vector3.forward:Vector3.right;
                var shortAxis=turned?Vector3.left:Vector3.forward;
                var center=P(x,.016f,z);
                var colour=Color.Lerp(dark,light,.5f+.34f*Sin(x*2.17f+z*3.47f));
                Vector3 At(float along,float across)=>center+longAxis*along+shortAxis*across;
                void Strip(float l,float r,float b,float t,Color hue)
                {
                    var p=At(l,b);var q=At(l,t);var u=At(r,t);var v=At(r,b);
                    a.WashQuad(o+p,o+q,o+u,o+v,Straw(p.x,p.z,hue),Straw(q.x,q.z,hue),
                        Straw(u.x,u.z,hue),Straw(v.x,v.z,hue));
                }
                for(int j=0;j<36;j++){
                    float l=(j-18)*(2.788f/36),r=(j-17)*(2.788f/36);
                    Color strand=Color.Lerp(colour,Chalk,j%2==0?.13f:.02f);
                    for(int i=0;i<3;i++)Strip(l,r,-.643f+i*(1.286f/3),-.643f+(i+1)*(1.286f/3),strand);
                }
                for(int s=-1;s<=1;s+=2){
                    float b=s==1?.643f:-.696f;
                    for(int i=-3;i<3;i++){
                        float l=i*1.394f/3,r=(i+1)*1.394f/3;
                        Strip(l,r,b,b+.022f,edge);
                        Strip(l,r,b+.022f,b+.031f,trim);
                        Strip(l,r,b+.031f,b+.053f,edge);
                    }
                }
            }
            for(int k=0;k<2;k++){
                float x=k==0?-2.8f:2.8f;
                for(int s=-1;s<=1;s+=2){
                    Mat(x,2.1f*s,false);
                    Mat(x+2.1f*s,1.4f,true);
                    Mat(x+2.1f*s,-1.4f,true);
                    Mat(x-.7f*s,0,true);
                    Mat(x+1.4f*s,3.5f*s,false);
                    Mat(x-1.4f*s,3.5f*s,false);
                }
            }
        }

        static void Frame(TideArt a,Vector3 o)
        {
            const float head=3.84f,eave=4.73f;
            // Six wall runs plus two lintels. All four reveals end at the
            // inner edge of their post, including its collar and foot.
            a.Block(o+P(0,eave/2,-4.75f),P(12.3f,eave,.30f));
            a.Block(o+P(6,eave/2,0),P(.30f,eave,9.2f));
            a.Block(o+P(0,(head+eave)/2,4.75f),P(4,eave-head,.30f));
            a.Block(o+P(-6,(head+eave)/2,0),P(.30f,eave-head,3.6f));
            for(int s=-1;s<=1;s+=2){
                a.Block(o+P(s*4.075f,eave/2,4.75f),P(4.15f,eave,.30f));
                a.Block(o+P(-6,eave/2,s*3.2f),P(.30f,eave,2.8f));
            }
            void Post(float x,float z)
            {
                var foot=o+P(x,0,z);
                a.Box(foot+Y(2.335f),P(.273f,4.67f,.273f),Cedar);
                a.Box(foot+Y(.113f),P(.30f,.226f,.30f),Ink);
                a.Box(foot+Y(.243f),P(.292f,.034f,.292f),Honey);
                a.Box(foot+Y(3.71f),P(.292f,.118f,.292f),Bark);
                a.Box(foot+Y(3.777f),P(.298f,.016f,.298f),Gold);
                a.Box(foot+Y(4.37f),P(.30f,.18f,.30f),Bark);
                for(int i=-1;i<=1;i+=2){
                    a.Box(foot+P(.112f*i,2,.137f*i),P(.014f,3.31f,.005f),Honey);
                    a.Box(foot+P(.137f*i,2,-.112f*i),P(.005f,3.31f,.014f),Bark);
                }
            }
            for(int s=-1;s<=1;s+=2){
                Post(6*s,4.75f);
                Post(6*s,-4.75f);
                Post(2.15f*s,4.75f);
                Post(1.68f*s,-4.75f);
                Post(-6,1.95f*s);
                Post( 6,1.95f*s);
                // Outer post faces enclose the plaster by 4 cm. The thin
                // slotted retainers sit on both faces of each long beam.
                for(int side=0;side<2;side++){
                    var run=side==0?Vector3.right:Vector3.forward;
                    var outwards=(side==0?Vector3.forward:Vector3.right)*s;
                    float half=side==0?6:4.75f;
                    var c=o+outwards*(side==0?4.75f:6);
                    Vector3 Size(float w,float h,float d)=>side==0?P(w,h,d):P(d,h,w);
                    a.Box(c+Y(3.95f),Size(2*half,.22f,.289f),Bark);
                    a.Box(c+Y(4.209f),Size(2*half,.302f,.151f),Chalk);
                    a.Box(c+Y(4.507f),Size(2*half,.294f,.295f),Cedar);
                    a.Box(c+Y(4.657f),Size(2*half,.081f,.30f),Ink);
                    for(int f=-1;f<=1;f+=2){
                        a.Box(c+Y(3.906f)+outwards*(.146f*f),Size(2*half,.024f,.008f),Honey);
                        for(int j=-4;j<=4;j++){
                            var p=c+run*(j*half/5)+outwards*(.092f*f);
                            a.Box(p+Y(4.20f),Size(.061f,.31f,.047f),Cedar);
                        }
                    }
                }
                // Leave a tall clear bay for a view of the gate through the
                // west leaf. The paper panel parks nearest the open door.
                Sash(a,o+P(4.075f*s,0,4.75f),Vector3.right*s,3.59f,true,false);
                Sash(a,o+P(-6,0,3.35f*s),Vector3.forward*s,2.53f,true,true);
                Sash(a,o+P(6,0,3.35f*s),Vector3.forward*s,2.53f,false,true);
                var rear=o+P(3.84f*s,0,-4.75f);
                a.Box(rear+Y(1.927f),P(4.071f,3.854f,.18f),Chalk);
                a.Box(rear+Y(.42f),P(4.066f,.84f,.221f),Cedar);
                a.Box(rear+Y(.862f),P(4.10f,.074f,.266f),Bark);
                a.Box(rear+Y(2.87f),P(4.10f,.084f,.248f),Bark);
                for(int j=-4;j<=4;j++){
                    var stile=rear+X(j*.44f);
                    a.Box(stile+P(0,.414f,-.118f),P(.034f,.78f,.019f),Bark);
                    a.Box(stile+Y(3.37f),P(.047f,.93f,.218f),Honey);
                }
            }
            Sash(a,o+X(6),Vector3.forward,3.64f,false,false);
            Moon(a,o-Z(4.75f));
            // Dark boarded soffit with exposed crossing beams, bottom +4.38.
            a.Box(o+Y(4.774f),P(13.22f,.19f,10.72f),Bark);
            for(int i=-9;i<=9;i++){
                a.Box(o+P(i*.621f,4.667f,0),P(.608f,.065f,9.31f),
                    Color.Lerp(Cedar,Bark,.43f+.15f*Sin(i*2.61f)));
            }
            for(int s=-1;s<=1;s+=2){
                a.Box(o+P(2.15f*s,4.526f,0),P(.241f,.292f,9.29f),Bark);
                a.Box(o+P(0,4.566f,1.95f*s),P(11.91f,.227f,.25f),Cedar);
                a.Block(o+P(2.15f*s,4.533f,0),P(.241f,.306f,9.29f));
                a.Block(o+P(0,4.566f,1.95f*s),P(11.91f,.227f,.25f));
            }
        }

        // Narrow paper leaves, open lattice, thick sill and a recessed bronze
        // pull. The opening between the laths contains no backing polygon.
        static void Sash(TideArt a,Vector3 c,Vector3 axis,float width,bool paper,bool narrow)
        {
            bool side=axis.x==0;
            var normal=side?Vector3.right:Vector3.forward;
            Vector3 Size(float w,float h,float d)=>side?P(d,h,w):P(w,h,d);
            float half=width*.5f,start=paper?-half+(narrow?.922f:1.09f):-half;
            a.Box(c+Y(.313f),Size(width,.626f,.191f),Cedar);
            a.Box(c+Y(.152f),Size(width,.249f,.235f),Bark);
            a.Box(c+Y(.642f),Size(width,.11f,.293f),Bark);
            a.Box(c+Y(.711f),Size(width,.034f,.258f),Honey);
            a.Box(c+Y(3.774f),Size(width,.132f,.20f),Cedar);
            for(int j=-2;j<=2;j++)
                a.Box(c+axis*(width*j*.192f)+Y(.426f),Size(.035f,.32f,.206f),Honey);
            if(paper){
                var leaf=c+axis*((start-half)*.5f);
                float span=start+half;
                for(int k=0;k<5;k++){
                    float y=.719f+.60f*k;
                    Color tint=Color.Lerp(C("dfb77e"),Paper,.91f-.17f*Abs(k-2));
                    a.Box(leaf+Y(y+.30f),Size(span,.60f,.037f),tint);
                }
                for(int j=-1;j<=1;j+=2){
                    a.Box(leaf+axis*(span*.167f*j)+Y(2.214f),Size(.032f,3.01f,.078f),Honey);
                    var grip=c+axis*(start-.088f)+Y(1.48f)+normal*(j*.042f);
                    a.Box(grip,Size(.113f,.306f,.036f),Cedar);
                    a.Box(grip+normal*(j*.021f),Size(.071f,.225f,.016f),Ink);
                    a.Box(grip+normal*(j*.031f),Size(.032f,.184f,.012f),Gold);
                }
                a.Box(c+axis*start+Y(2.222f),Size(.115f,3.038f,.169f),Bark);
            }
            int bays=narrow?(paper?2:3):(paper?3:5);
            for(int j=1;j<bays;j++){
                float x=Lerp(start,half,j/(float)bays);
                a.Box(c+axis*x+Y(2.222f),Size(.046f,3.03f,.088f),Cedar);
            }
            for(int j=1;j<=4;j++)
                a.Box(c+Y(.719f+j*.6f),Size(width,.042f,.104f),Cedar);
            a.Box(c+Y(3.55f),Size(width,.03f,.113f),Honey);
        }

        // True circular opening. Fill the four spandrels from a common ring,
        // then turn a dark inner reveal and a narrow bright bead on both faces.
        static void Moon(TideArt a,Vector3 c)
        {
            var m=c+Y(2.07f);
            for(int k=0;k<32;k++){
                Vector3 Ring(int j)=>P(Cos(j*PI/16),Sin(j*PI/16),0);
                Vector3 Edge(Vector3 r){
                    return P(1.55f*r.x,(r.y<0?2.07f:1.79f)*r.y,0)/Max(Abs(r.x),Abs(r.y));
                }
                var l=Ring(k);var r=Ring(k+1);
                var p=m+1.29f*l;var q=m+1.29f*r;
                var z=Z(.126f);
                a.Quad(p-z,p+z,q+z,q-z,Bark);
                for(int s=-1;s<=1;s+=2){
                    var u=s==1?l:r;var v=s==1?r:l;
                    var plane=m+Z(.09f*s);
                    a.Quad(plane+1.34f*u,plane+Edge(u),plane+Edge(v),plane+1.34f*v,Chalk);
                    plane=m+z*s;
                    a.Quad(plane+1.29f*u,plane+1.421f*u,plane+1.421f*v,plane+1.29f*v,Cedar);
                    a.Quad(plane+1.421f*v,plane+1.421f*u,plane+1.421f*u-Z(.04f*s),
                        plane+1.421f*v-Z(.04f*s),Bark);
                    a.Quad(plane+1.308f*u+Z(.003f*s),plane+1.334f*u+Z(.003f*s),
                        plane+1.334f*v+Z(.003f*s),plane+1.308f*v+Z(.003f*s),Gold);
                }
            }
            for(int s=-1;s<=1;s+=2){
                a.Box(m+X(.993f*s),P(.05f,1.70f,.11f),Bark);
                a.Box(m+Y(.76f*s),P(2.14f,.049f,.08f),Cedar);
                a.Box(m+Y(.91f*s),P(1.92f,.038f,.096f),Honey);
            }
            a.Box(m-Y(1.39f),P(2.1f,.123f,.292f),Bark);
        }

        static void Roof(TideArt a,Vector3 o)
        {
            // The eaves are continuous across the hips. A single run of pan
            // tiles ends wherever it meets the diagonal, never beyond it.
            const float hx=6.8f,hz=5.55f,rise=1.96f,low=5.08f;
            Color slate=C("677e88"),lip=C("96a49e");
            a.Block(o+Y(5.015f),P(13.60f,.76f,11.10f));
            a.Block(o+Y(5.768f),P(9.77f,.75f,7.27f));
            a.Block(o+Y(6.67f),P(5.45f,1.06f,2.95f));
            a.Box(o+Y(4.94f),P(hx*2,.274f,hz*2),Tile);
            var ridge=o+Y(low+rise+.038f);
            a.Rod(ridge-X(1.62f),ridge+X(1.62f),.161f,.161f,Tile,10);
            for(int s=-1;s<=1;s+=2){
                var top=ridge+X(1.25f*s);
                var fin=ridge+X(1.62f*s);
                a.Rod(fin,fin+X(.07f*s),.18f,.18f,slate,10);
                a.Rod(fin+X(.07f*s),fin+X(.093f*s),.105f,.09f,Gold,8);
                for(int t=-1;t<=1;t+=2){
                    var tip=o+P(hx*s,low+.034f,hz*t);
                    a.Rod(top,tip,.109f,.112f,slate,7);
                    a.Rod(tip,tip+P(.035f*s,.067f,.035f*t),.089f,.067f,Tile,7);
                }
                for(int side=0;side<2;side++){
                    Vector3 outwards=(side==0?Vector3.forward:Vector3.right)*s;
                    var right=Vector3.Cross(Vector3.up,outwards);
                    float extent=side==0?hz:hx,span=side==0?hx:hz;
                    var root=o+outwards*extent+Y(low);
                    var pitch=Y(rise/hz)-outwards;
                    var crown=Vector3.Cross(right,pitch).normalized;
                    Vector3 On(float x,float y)=>root+right*x+pitch*y;
                    for(int k=0;k<11;k++){
                        float d=hz*k/11,h=hz*(k+1)/11;
                        var u=On(d-span,d);var v=On(span-d,d);
                        var w=On(span-h,h);var p=On(h-span,h);
                        Color wash=Color.Lerp(Tile,slate,.29f+.11f*Sin(k*3.507f));
                        if(k==10&&side==1)a.Tri(u,v,w,Tile);
                        else a.WashQuad(u,v,w,p,wash,wash,Tile,Tile);
                    }
                    int count=side==0?20:16;
                    for(int i=-count;i<=count;i++){
                        float x=i*(span-.193f)/count;
                        float depth=Min(hz,span-Abs(x));
                        var foot=On(x,0)+outwards*.025f;
                        var peak=On(x,depth);
                        var hue=Color.Lerp(Tile,slate,.54f+.34f*Sin(i*27.46f));
                        var end=foot+outwards*.032f;
                        Vector3 Arc(int j)=>right*Cos(j*PI/4)+crown*Sin(j*PI/4);
                        for(int j=0;j<4;j++){
                            var l=Arc(j);var r=Arc(j+1);
                            var p=foot+l*.088f;var q=foot+r*.088f;
                            a.WashQuad(p,peak+l*.074f,peak+r*.074f,q,hue,Tile,hue,slate);
                            a.Tri(end,p,q,Tile);
                            if(i%3==0)a.Tri(end+outwards*.005f,Vector3.Lerp(end,p,.55f)+outwards*.005f,
                                Vector3.Lerp(end,q,.55f)+outwards*.005f,lip);
                        }
                        if(i%2==0){
                            var tail=foot-Y(.337f);
                            a.Beam(tail-outwards*.81f,tail-outwards*.069f,.134f,.152f,Cedar);
                            a.Beam(tail-outwards*.092f,tail-outwards*.052f,.132f,.148f,Honey);
                        }
                    }
                    var fascia=root-Y(.232f);
                    a.Beam(fascia-right*span,fascia+right*span,.076f,.126f,Bark);
                    a.Beam(fascia-right*span+Y(.088f),fascia+right*span+Y(.088f),.085f,.029f,slate);
                }
            }
        }

        static void Cabinet(TideArt a,Vector3 c,int id)
        {
            // Two deep bays. The top crown, front pulls and deliberately
            // pulled-out books all fit within the same collision footprint.
            a.Block(c+Y(1.51f),P(3.32f,3.02f,.806f));
            a.Box(c+P(0,1.49f,-.304f),P(3.125f,2.94f,.087f),Ink);
            a.Box(c+Y(.099f),P(3.18f,.165f,.702f),Bark);
            a.Box(c+Y(2.926f),P(3.29f,.122f,.756f),Cedar);
            a.Box(c+Y(3.003f),P(3.32f,.034f,.795f),Honey);
            a.Box(c+Y(2.854f),P(3.18f,.033f,.731f),Bark);
            for(int j=-1;j<=1;j++){
                var p=c+X(1.554f*j);
                a.Box(p+Y(1.499f),P(.105f,2.75f,.693f),Cedar);
                a.Box(p+P(0,1.51f,.349f),P(.045f,2.65f,.012f),Honey);
                a.Box(p+P(0,.234f,.334f),P(.12f,.183f,.074f),Bark);
            }
            for(int k=0;k<4;k++){
                var p=c+P(0,.611f+.57f*k,0);
                a.Box(p-Y(.044f),P(3.06f,.088f,.654f),Bark);
                a.Box(p+P(0,-.026f,.332f),P(3.065f,.022f,.018f),Honey);
                for(int b=0;b<2;b++){
                    int key=id*8+k*2+b;
                    var foot=p+X(b==0?-.777f:.777f);
                    if(key==3||key==12){
                        Tea(a,foot,key==3);
                    }else if(key==4||key==9||key==15){
                        for(int h=0;h<4;h++){
                            var stack=foot+P(-.22f+.03f*Sin(h*3.51f),h*.092f,.061f);
                            var cloth=Cloth[(key+h)%Cloth.Length];
                            a.Box(stack+Y(.046f),P(.61f,.072f,.383f),Chalk);
                            for(int t=0;t<2;t++){
                                a.Box(stack+Y(.005f+.082f*t),P(.65f,.010f,.417f),cloth);
                                a.Box(stack+P(0,.037f+.014f*t,.193f),P(.61f,.003f,.004f),Honey);
                            }
                            a.Box(stack+X(-.31f),P(.018f,.083f,.395f),cloth);
                        }
                        for(int n=0;n<3;n++){
                            var roll=foot+P(.29f+.128f*n,.067f,.023f);
                            a.Rod(roll-Z(.216f),roll+Z(.247f),.063f,.063f,Chalk,8);
                            a.Rod(roll+Z(.053f),roll+Z(.089f),.068f,.068f,Rose,8);
                            a.Rod(roll+Z(.247f),roll+Z(.256f),.029f,.029f,Bark,7);
                        }
                    }else{
                        int count=key%3==0?9:11;
                        float step=1.425f/count;
                        for(int i=0;i<count;i++){
                            int n=key*13+i;
                            bool outlier=(i==4||i==7)&&key%3==1;
                            var basePoint=foot+P((i-(count-1)*.5f)*step,0,outlier?.323f:.227f+.028f*Sin(n*4.18f));
                            Binding(a,basePoint,step*(.896f+.072f*Cos(n*7.2f)),.356f+.081f*Sin(n*2.1f),n);
                        }
                    }
                }
            }
            // Recessed sliding drawers below the open shelves.
            for(int j=0;j<4;j++){
                var drawer=c+P((j-1.5f)*.756f,.339f,.274f);
                a.Box(drawer-Z(.091f),P(.714f,.346f,.226f),Cedar);
                a.Box(drawer+Z(.025f),P(.659f,.278f,.021f),Bark);
                a.Box(drawer+Z(.039f),P(.615f,.231f,.016f),Cedar);
                a.Box(drawer+Z(.051f),P(.216f,.084f,.016f),Ink);
                a.Rod(drawer+P(-.087f,.006f,.081f),drawer+P(.087f,.006f,.081f),.018f,.018f,Gold,6);
                for(int s=-1;s<=1;s+=2){
                    var stub=drawer+P(.074f*s,.006f,.054f);
                    a.Rod(stub,stub+Z(.031f),.014f,.014f,Gold,5);
                }
            }
        }

        // Three folded spine faces, boards, a recessed paper block and warm
        // reflected light along the top edge. No text or glyph placeholders.
        static void Binding(TideArt a,Vector3 p,float width,float h,int n)
        {
            var cloth=Cloth[(n*7+n/4)%Cloth.Length];
            var side=Color.Lerp(cloth,Ink,.41f);
            var sheen=Color.Lerp(cloth,Paper,.22f);
            var edge=X(width*.5f);var fold=edge*.67f;
            var back=p-Z(.382f);
            var face=p+Z(.022f);
            var up=Y(h);
            a.WashQuad(back-edge,p-edge,p-edge+up,back-edge+up,Ink,side,side,Ink);
            a.WashQuad(p+edge,back+edge,back+edge+up,p+edge+up,side,Ink,Ink,side);
            a.Quad(back+edge,back-edge,back-edge+up,back+edge+up,Chalk);
            a.Quad(back-edge+up,p-edge+up,p+edge+up,back+edge+up,cloth);
            a.Quad(p-edge+up,face-fold+up,face+fold+up,p+edge+up,cloth);
            void Fold(Vector3 l,Vector3 r,Color left,Color right)
            {
                var foot=up*.22f;
                a.WashQuad(l,r,r+foot,l+foot,side,side,right,left);
                a.WashQuad(l+foot,r+foot,r+up,l+up,left,right,right,left);
            }
            Fold(p-edge,face-fold,side,sheen);
            Fold(face-fold,face+fold,cloth,side);
            Fold(face+fold,p+edge,side,cloth);
            var head=back+up+Y(.002f)+Z(.012f);var page=edge*.823f;
            a.WashQuad(head-page,head-page+Z(.357f),head+page+Z(.357f),head+page,
                Honey,Paper,Chalk,Honey);
            var crease=head+Y(.001f)+page*(.29f*Sin(n*.91f));
            a.Quad(crease,crease+Z(.356f),crease+Z(.356f)+X(.004f),crease+X(.004f),Honey);
            void Band(float height,float thickness,Color hue)
            {
                var m=face+Y(h*height)+Z(.002f);var r=Y(thickness);
                a.Quad(m-fold,m+fold,m+fold+r,m-fold+r,hue);
            }
            Band(.118f,n%2==0?.012f:.023f,n%3==0?Paper:Gold);
            Band(.815f,.009f,n%3==0?Gold:sheen);
            if(n%4!=0){
                var mid=face+Y(h*.58f)+Z(.004f);
                var u=fold*.72f;var v=Y(.042f);
                a.WashQuad(mid-u,mid-v,mid+u,mid+v,Gold,Honey,Gold,Paper);
                if(n%4==1)Band(.751f,.007f,Gold);
            }else Band(.556f,.048f,Ink);
        }

        static void Tea(TideArt a,Vector3 p,bool pale)
        {
            var glaze=pale?Silk:Blue;
            a.Box(p+P(0,.02f,.063f),P(1.26f,.04f,.413f),Cedar);
            a.Box(p+P(0,.043f,.264f),P(1.26f,.022f,.025f),Honey);
            var pot=p+P(-.224f,.04f,.071f);
            a.Rod(pot,pot+Y(.059f),.129f,.175f,glaze,11);
            a.Rod(pot+Y(.059f),pot+Y(.16f),.175f,.169f,glaze,11);
            a.Rod(pot+Y(.16f),pot+Y(.228f),.169f,.087f,glaze,11);
            a.Rod(pot+Y(.222f),pot+Y(.239f),.105f,.105f,Gold,11);
            a.Rod(pot+Y(.239f),pot+Y(.263f),.105f,.033f,glaze,11);
            a.Ball(pot+Y(.274f),P(.029f,.027f,.029f),Bark,6);
            var spout=pot+P(.218f,.14f,0);
            a.Rod(pot+P(.10f,.08f,0),spout,.068f,.042f,glaze,7);
            a.Rod(spout,pot+P(.279f,.232f,0),.043f,.029f,glaze,7);
            a.Rod(pot+P(.274f,.225f,0),pot+P(.281f,.235f,0),.031f,.031f,Gold,7);
            Vector3 Grip(int j)=>pot+P(.144f*Cos(j*PI/8),.16f+.229f*Sin(j*PI/8),0);
            for(int j=0;j<8;j++)a.Rod(Grip(j),Grip(j+1),.015f,.015f,j<2||j>5?Bark:Honey,6);
            for(int j=0;j<2;j++){
                var cup=p+P(.22f+j*.264f,.04f,.141f-.112f*j);
                a.Rod(cup,cup+Y(.016f),.091f,.114f,glaze,9);
                a.Rod(cup+Y(.016f),cup+Y(.136f),.057f,.086f,pale?Paper:Silk,9);
                a.Rod(cup+Y(.136f),cup+Y(.145f),.087f,.087f,Gold,9);
                a.Rod(cup+Y(.145f),cup+Y(.147f),.079f,.079f,Bark,9);
            }
        }

        // A single celadon pot breaks the straight upper edge of the western
        // cabinet. Keep the fronds clear of the central opening and ceiling.
        static void Fern(TideArt a,Vector3 p)
        {
            a.Block(p+Y(.204f),P(.427f,.408f,.427f));
            a.Rod(p,p+Y(.065f),.14f,.132f,Blue,10);
            a.Rod(p+Y(.065f),p+Y(.351f),.132f,.208f,Silk,10);
            a.Rod(p+Y(.351f),p+Y(.396f),.224f,.224f,Green,10);
            a.Rod(p+Y(.396f),p+Y(.408f),.191f,.191f,Bark,10);
            var young=C("92b451");
            for(int i=0;i<10;i++){
                float theta=2.4f*i;
                var d=P(Cos(theta),0,Sin(theta));
                var w=Vector3.Cross(Vector3.up,d);
                float reach=.34f+.23f*Sin(theta+.5f);
                Vector3 Stem(float t)=>p+Y(.408f+.253f*Sin(t*2.87f)+(.58f-reach)*t)+d*(reach*t);
                for(int j=0;j<4;j++){
                    float t=.25f*j;
                    var root=Stem(t);var tip=Stem(t+.25f);
                    a.Rod(root,tip,.009f,.007f,Green,4);
                    if(j==0)continue;
                    for(int s=-1;s<=1;s+=2){
                        var v=Vector3.Lerp(root,tip,.44f);
                        var end=tip+w*(s*(.20f-.029f*j))-Y(.047f);
                        var mid=(v+end)*.5f+Y(.045f);
                        var rim=Vector3.Cross(Vector3.up,end-v).normalized*.046f;
                        a.WashQuad(v,mid-rim,end,mid+rim,Green,Green,young,Silk);
                        a.Quad(v,mid+rim,end,mid-rim,Green);
                    }
                }
            }
        }

        static void Desk(TideArt a,Vector3 c)
        {
            var surface=c+Y(.66f);
            a.Block(c+Y(.316f),P(2.68f,.632f,1.52f));
            a.Walk(surface-Y(.017f),P(2.68f,.034f,1.52f),Quaternion.identity);
            a.Box(c+Y(.566f),P(2.58f,.11f,1.44f),Ink);
            a.Box(c+Y(.602f),P(2.68f,.058f,1.52f),Bark);
            for(int j=-2;j<=2;j++){
                a.Box(c+P(0,.642f,.296f*j),P(2.63f,.036f,.294f),
                    Color.Lerp(Bark,Cedar,.45f+.19f*Sin(j*4.897f)));
                for(int k=-1;k<=1;k++){
                    var p=surface+P(.84f*k,.001f,.296f*j+.071f*Sin(k*5+j));
                    float l=.17f+.124f*Cos(k*1.61f+j);
                    a.WashQuad(p-X(l),p-X(l)+Z(.009f),p+X(l)+Z(.014f),p+X(l)+Z(.009f),
                        Bark,Cedar,Cedar,Bark);
                }
            }
            for(int s=-1;s<=1;s+=2){
                a.Box(c+P(0,.637f,.748f*s),P(2.68f,.023f,.024f),Honey);
                a.Box(c+P(1.328f*s,.637f,0),P(.024f,.023f,1.47f),Honey);
                a.Box(c+P(0,.469f,.588f*s),P(2.28f,.134f,.102f),Cedar);
                a.Box(c+P(1.16f*s,.469f,0),P(.094f,.134f,1.187f),Cedar);
                for(int t=-1;t<=1;t+=2){
                    var foot=c+P(1.155f*s,0,.59f*t);
                    a.Box(foot+Y(.275f),P(.154f,.514f,.151f),Bark);
                    a.Box(foot+Y(.087f),P(.185f,.135f,.178f),Cedar);
                    a.Box(foot+Y(.16f),P(.174f,.022f,.174f),Honey);
                    a.Box(foot+Y(.455f),P(.204f,.123f,.212f),Bark);
                    a.Beam(foot+Y(.301f),foot+P(-s*.242f,.495f,0),.079f,.082f,Cedar);
                    var stud=foot+P(0,.451f,.108f*t);
                    a.Rod(stud,stud+Z(.014f*t),.024f,.024f,Gold,7);
                }
                Cushion(a,c+P(-.26f*s,.016f,1.265f*s),s>0?Blue:Rose,s*9);
            }
            Album(a,surface+P(-.275f,0,.149f));
            // Shallow lacquer pen rest and a reed brush; hot ceramics are
            // kept off the jumpable surface, in two recessed shelf bays.
            var ink=surface+P(.845f,0,-.028f);
            a.Box(ink+Y(.014f),P(.364f,.028f,.508f),Green);
            a.Box(ink+Y(.03f),P(.327f,.005f,.469f),Ink);
            for(int j=-1;j<=1;j+=2)
                a.Box(ink+P(0,.034f,.14f*j),P(.314f,.021f,.038f),Gold);
            var pen=ink+P(.042f,.053f,.214f);
            a.Rod(pen,pen-Z(.468f),.011f,.014f,Honey,7);
            a.Rod(pen-Z(.444f),pen-Z(.479f),.018f,.018f,Bark,7);
            a.Rod(pen-Z(.479f),pen-Z(.55f),.017f,.001f,Ink,7);
        }

        static void Cushion(TideArt a,Vector3 p,Color baseColor,float angle)
        {
            // A low quilt with tucked corners. Only 5 cm above the rushes,
            // below the capsule, so the reader can freely step across it.
            var turn=Quaternion.Euler(0,angle,0);
            Vector3 Rim(int k,float s,float y){
                float theta=k*PI/8;
                float Shape(float t)=>Sign(t)*Pow(Abs(t),.43f);
                return p+turn*P(.538f*s*Shape(Cos(theta)),y,.397f*s*Shape(Sin(theta)));
            }
            var trim=Color.Lerp(baseColor,Paper,.46f);
            for(int i=0;i<16;i++){
                void Belt(float r,float y,float t,float z,Color hue,Color edge)
                {
                    a.WashQuad(Rim(i,r,y),Rim(i,t,z),Rim(i+1,t,z),Rim(i+1,r,y),hue,edge,edge,hue);
                }
                Belt(.914f,.001f,1,.024f,Ink,baseColor);
                Belt(1,.024f,.964f,.035f,trim,trim);
                Belt(.964f,.035f,.78f,.043f,baseColor,baseColor);
                Belt(.78f,.043f,.74f,.045f,trim,trim);
                Belt(.74f,.045f,.5f,.05f,baseColor,Color.Lerp(baseColor,Paper,.14f));
                a.Tri(p+Y(.043f),Rim(i+1,.50f,.05f),Rim(i,.5f,.05f),baseColor);
            }
        }

        // A stitched herbarium with a pressed flowering stem. Each leaf and
        // every stroke follows the camber of its page, including at the fold.
        static void Album(TideArt a,Vector3 p)
        {
            a.Rod(p+P(0,.021f,-.36f),p+P(0,.021f,.36f),.021f,.021f,Blue,8);
            for(int s=-1;s<=1;s+=2){
                a.Box(p+P(s*.249f,.007f,0),P(.49f,.014f,.714f),Blue);
                Vector3 Page(float u,float z,float lift=0)=>
                    p+P(s*(.009f+u*.458f),.028f+.022f*Sin(u*PI*.91f)+lift,z);
                Vector3 Low(float u,float z)=>p+P(s*(.009f+u*.458f),.014f,z);
                for(int k=0;k<12;k++){
                    float u=k/12f,v=(k+1)/12f;
                    Color left=Color.Lerp(Chalk,Paper,Clamp01(u*3.2f));
                    Color right=Color.Lerp(Chalk,Paper,Clamp01(v*3.2f));
                    a.WashQuad(Page(u,-s*.336f),Page(u,s*.336f),Page(v,s*.336f),Page(v,-s*.336f),
                        left,left,right,right);
                    for(int t=-1;t<=1;t+=2){
                        float z=t*.336f;
                        float l=s*t==1?u:v,r=s*t==1?v:u;
                        var m=Low(l,z);var n=Low(r,z);var h=Page(r,z);var g=Page(l,z);
                        a.Quad(m,n,h,g,Chalk);
                        for(int j=1;j<3;j++){
                            var b=Vector3.Lerp(m,g,j*.33f)+Z(t*.0015f);
                            var e=Vector3.Lerp(n,h,j*.33f)+Z(t*.0015f);
                            a.Quad(b,e,e+Y(.0017f),b+Y(.0017f),Honey);
                        }
                    }
                }
                var start=Low(1,s*.336f);var end=Low(1,-s*.336f);
                a.Quad(start,end,Page(1,-s*.336f),Page(1,s*.336f),Chalk);
                for(int k=0;k<2;k++)
                    a.Box(p+P(s*.468f,.019f+k*.006f,0),P(.002f,.002f,.67f),Honey);
                // The rust-red and blue-green stems are botanical illustrations,
                // not title lines. The spread has a thread tucked into its gutter.
                for(int j=0;j<7;j++){
                    float u=.265f+j*.058f,z=-.25f+j*.067f;
                    var x=Page(u,z,.003f);var y=Page(u+.058f,z+.067f,.003f);
                    a.Beam(x,y,.006f,.002f,Bark);
                    int turn=(j%2==0?1:-1)*s;
                    var tip=Page(u+turn*.199f,z+.112f,.005f);
                    var mid=Page(u+turn*.119f,z+.067f,.005f);
                    var w=P(-.023f,0,.019f*turn*s);
                    var shade=s==1?Green:Rose;
                    a.WashQuad(x,mid+w,tip,mid-w,shade,Silk,Green,shade);
                    a.Beam(x+Y(.003f),tip+Y(.003f),.003f,.002f,Honey);
                }
                var flower=Page(.671f,.226f,.005f);
                for(int k=0;k<5;k++){
                    float theta=k*2*PI/5;
                    var dir=P(Cos(theta),0,Sin(theta));
                    var w=Vector3.Cross(Vector3.up,dir)*.019f;
                    var mid=flower+dir*.031f;
                    a.Quad(flower,mid-w,flower+dir*.054f,mid+w,s==1?Rose:Blue);
                }
                a.Ball(flower+Y(.003f),P(.012f,.005f,.012f),Gold,6);
            }
            a.Box(p+P(0,.044f,.039f),P(.023f,.004f,.736f),Rose);
            a.Beam(p+P(0,.044f,.403f),p+P(.028f,.005f,.514f),.023f,.004f,Rose);
        }
    }
}
