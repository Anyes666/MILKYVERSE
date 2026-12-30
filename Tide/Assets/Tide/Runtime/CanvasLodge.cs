using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    // Local +Z is the rear. The two family rooms open onto the same front path.
    internal static class CanvasLodge
    {
        const float Side=7.41f, End=4.66f, Plate=4.65f, Deck=.014f;
        const float Door=3.75f, DoorHalf=1.79f, DoorTop=3.60f;
        const float LinkHalf=1.83f, LinkTop=3.55f;
        static readonly Color Ink=C("3c3037"), Bark=C("594039"), Oak=C("926445"),
            Honey=C("be8b58"), PaleOak=C("dcb682"), Lime=C("e4d6bb"), Chalk=C("f0e4c7"),
            Stone=C("aeaaa6"), Slate=C("4b6474"), SlateDark=C("354856"),
            Bronze=C("b4894d"), Garnet=C("a4483c"), Coral=C("dd7256"),
            Lake=C("6598bc"), Blue=C("375c80"), Pine=C("457567"), Moss=C("6a9b7e"),
            Flax=C("f7ead1"), Snow=C("d7e0dc"), Paper=C("fff0d0");
        static readonly Color[] Paint=
        {
            C("d46446"),C("f0bb57"),C("477aa4"),C("648269"),
            C("8b5d8f"),C("e5d7b5"),C("d37c96"),C("526b91"),C("745541")
        };

        static Vector3 P(float x,float y,float z)=>new Vector3(x,y,z);
        static Vector3 X(float x)=>Vector3.right*x;
        static Vector3 Y(float y)=>Vector3.up*y;
        static Vector3 Z(float z)=>Vector3.forward*z;
        static Color Mix(Color a,Color b,float t)=>Color.Lerp(a,b,t);
        static float Noise(int a,int b)=>.5f+.5f*Sin(a*2.71f+b*5.173f+a*b*.061f);
        static void Round(TideArt a,Vector3 p,Vector3 size,float radius,Color color,float yaw=0)
        {
            var rotation=Quaternion.Euler(0,yaw,0);
            if(radius>=.040f)
            {
                a.Joinery(p,size,radius,color,rotation);
                return;
            }
            var h=size*.5f;
            float r=Min(radius,Min(h.x,h.z)*.74f),lip=Min(r*.42f,h.y*.71f);
            Vector3 Rim(int i,int row)
            {
                bool cap=row==0||row==3;
                float x=h.x-(cap?lip:0),z=h.z-(cap?lip:0);
                float y=(row<2?-1:1)*(h.y-(cap?0:lip));
                int corner=(i%8)/2;
                float sx=corner<2?1:-1,sz=corner==0||corner==3?1:-1;
                bool acrossX=i%2==corner%2;
                return p+rotation*P(sx*(x-(acrossX?r:0)),y,sz*(z-(acrossX?0:r)));
            }
            for(int i=0;i<8;i++)
            {
                var normal=(Rim(i,1)+Rim(i+1,1))*.5f-p;
                normal.y=0;
                for(int j=0;j<3;j++)
                    Face(a,normal,Rim(i,j),Rim(i+1,j),Rim(i+1,j+1),Rim(i,j+1),
                        j==0?Mix(color,Bark,.18f):color);
                Face(a,Vector3.up,p+Y(h.y),Rim(i,3),Rim(i+1,3),color);
                Face(a,Vector3.down,p-Y(h.y),Rim(i,0),Rim(i+1,0),Mix(color,Bark,.23f));
            }
        }

        static void Groove(TideArt a,Vector3 p,Vector3 axis,Vector3 n,float w,float h,Color color)
        {
            var x=axis*(w*.5f);
            var y=Y(h*.5f);
            Face(a,n,p-x-y,p+x-y,p+x+y,p-x+y,color);
        }

        static void Face(TideArt a,Vector3 n,Vector3 p,Vector3 q,Vector3 r,Vector3 s,Color color)
        {
            if(Vector3.Dot(Vector3.Cross(q-p,r-p),n)>=0)a.Quad(p,q,r,s,color);
            else a.Quad(s,r,q,p,color);
        }

        static void Face(TideArt a,Vector3 n,Vector3 p,Vector3 q,Vector3 r,Color color)
        {
            if(Vector3.Dot(Vector3.Cross(q-p,r-p),n)>=0)a.Tri(p,q,r,color);
            else a.Tri(r,q,p,color);
        }

        internal static void Build(TideArt a,Vector3 o)
        {
            Floor(a,o);
            Shell(a,o);
            Roof(a,o);
            Studio(a,o);
            ChildRoom(a,o);
        }

        static Color FloorColor(float x,float z,Color grain)
        {
            float source=Max(0,Side-x);
            float beamZ=2.58f-source*.59f;
            float warm=InverseLerp(1.55f,1.31f,Abs(z-beamZ))*InverseLerp(4.65f,2.1f,source);
            float rails=1-.24f*InverseLerp(.054f,.021f,Abs((z-beamZ)*2.74f-RoundToInt((z-beamZ)*2.74f)));
            float cool=InverseLerp(2.25f,.91f,Abs(x+4.70f+(4.65f-z)*.39f))*InverseLerp(.8f,4.5f,z);
            return Mix(Mix(grain,Chalk,.24f*cool),C("f8bd77"),.67f*warm*rails);
        }

        static void Floor(TideArt a,Vector3 o)
        {
            a.Floor(o+Y(Deck),new Vector2(15.07f,9.71f),.11f,Bark);
            const int count=47;
            for(int i=0;i<count;i++)
            {
                float xl=-7.42f+i*14.84f/count,xr=xl+14.84f/count-.008f;
                float left=-4.81f;
                for(int j=0;left<4.81f;j++)
                {
                    float right=Min(4.81f,left+(j==0?.8f+2.35f*Noise(i,4):2.98f));
                    Color hue=i<count/2
                        ?Mix(C("a26f51"),C("d3a779"),Noise(i,j))
                        :Mix(C("a8614e"),C("cc895f"),Noise(i,j));
                    void Strip(float l,float r,float y,Color color)
                    {
                        a.WashQuad(o+P(l,y,left),o+P(l,y,right-.011f),o+P(r,y,right-.011f),o+P(r,y,left),
                            FloorColor(l,left,color),FloorColor(l,right,color),
                            FloorColor(r,right,color),FloorColor(r,left,color));
                    }
                    Strip(xl,xr,.018f,hue);
                    Strip(Lerp(xl,xr,.69f),Lerp(xl,xr,.71f),.019f,Mix(hue,Bark,.26f));
                    left=right;
                }
            }
            for(int s=-1;s<=1;s+=2)
            {
                a.Box(o+P(Door*s,.005f,-4.847f),P(3.55f,.028f,.30f),Oak);
                for(int i=-1;i<=1;i++)
                    a.Box(o+P(Door*s,.022f,-4.87f+i*.071f),P(3.54f,.009f,.012f),i==0?Bronze:Bark);
            }
            a.Box(o+Y(.019f),P(.37f,.014f,3.57f),Honey);
        }

        static void WallPiece(TideArt a,Vector3 p,Vector3 n,float left,float right,float bottom,float top,
            Color inside,bool collision)
        {
            if(right-left<.01f || top-bottom<.01f)return;
            Vector3 axis=Vector3.Cross(Vector3.up,n);
            Vector3 size(float w,float h,float d)=>Abs(n.x)>.5f?P(d,h,w):P(w,h,d);
            var center=p+axis*((left+right)*.5f)+Y((bottom+top)*.5f);
            a.Box(center+n*.052f,size(right-left,top-bottom,.24f),Lime);
            a.Box(center-n*.086f,size(right-left,top-bottom,.055f),inside);
            if(collision)a.Block(center,size(right-left,top-bottom,.38f));
            float h=Min(top,1.04f);
            if(bottom<1.04f && h-bottom>.04f)
            {
                Color panel=inside==Lake?Pine:Oak;
                a.Box(p+axis*((left+right)*.5f)+Y((bottom+h)*.5f)-n*.123f,
                    size(right-left,h-bottom,.06f),panel);
                for(float x=left+.17f;x<right-.07f;x+=.224f)
                    Groove(a,p+axis*x+Y((bottom+h)*.5f)-n*.161f,axis,-n,.014f,h-bottom,
                        Mix(panel,Bark,.49f));
                a.Box(p+axis*((left+right)*.5f)+Y(h)-n*.145f,size(right-left,.064f,.105f),
                    Mix(panel,Honey,.5f));
            }
            if(bottom<=.03f)
            {
                var sill=p+axis*((left+right)*.5f);
                a.Box(sill+Y(.183f)+n*.171f,size(right-left,.348f,.14f),Stone);
                a.Box(sill+Y(.368f)+n*.173f,size(right-left,.062f,.15f),Chalk);
                for(float x=left+.39f;x<right-.11f;x+=.58f)
                    Groove(a,p+axis*x+Y(.18f)+n*.251f,axis,n,.014f,.309f,Mix(Stone,Slate,.45f));
            }
        }

        static void WindowWall(TideArt a,Vector3 p,Vector3 n,float half,float center,float radius,
            float sill,float head,Color interior,bool red,int columns)
        {
            float l=center-radius,r=center+radius;
            WallPiece(a,p,n,-half,l,0,Plate,interior,true);
            WallPiece(a,p,n,r,half,0,Plate,interior,true);
            WallPiece(a,p,n,l,r,0,sill,interior,false);
            WallPiece(a,p,n,l,r,head,Plate,interior,false);
            Vector3 axis=Vector3.Cross(Vector3.up,n);
            var window=p+axis*center;
            Vector3 size(float w,float h,float d)=>Abs(n.x)>.5f?P(d,h,w):P(w,h,d);
            a.Block(window+Y(Plate*.5f),size(radius*2,Plate,.36f));
            Sash(a,window,n,radius,sill,head,red,columns,3);
        }

        static void Sash(TideArt a,Vector3 p,Vector3 n,float r,float sill,float head,bool red,int cols,int rows)
        {
            Color frame=red?Garnet:Oak,rail=red?Coral:PaleOak,shade=red?C("713733"):Bark;
            Vector3 axis=Vector3.Cross(Vector3.up,n);
            float y=(sill+head)*.5f,w=(2*r-.15f)/cols,h=(head-sill-.16f)/rows;
            Vector3 At(float x,float height,float d=0)=>p+axis*x+Y(height)+n*d;
            Vector3 Size(float width,float height,float depth)=>Abs(n.x)>.5f?P(depth,height,width):P(width,height,depth);

            for(int s=-1;s<=1;s+=2)
            {
                Round(a,At(r*s,y,.027f),Size(.174f,head-sill+.185f,.435f),.038f,shade);
                a.Box(At(r*s,y,.251f),Size(.092f,head-sill+.22f,.025f),rail);
                a.Box(At(r*s,y,-.211f),Size(.117f,head-sill+.18f,.038f),frame);
                a.Box(At(r*s,sill-.143f,.200f),Size(.073f,.225f,.218f),shade);
                for(int k=0;k<3;k++)
                {
                    float yy=Lerp(sill+.14f,head-.14f,k*.5f);
                    a.Rod(At(r*s,yy,.252f),At(r*s,yy,.265f),.027f,.024f,Bronze,6);
                }
            }
            Round(a,At(0,sill-.070f,.025f),Size(2*r+.35f,.145f,.68f),.047f,frame);
            Round(a,At(0,head+.025f,.038f),Size(2*r+.24f,.171f,.453f),.039f,frame);
            a.Box(At(0,sill+.024f,.028f),Size(2*r+.31f,.035f,.666f),rail);
            a.Box(At(0,head+.072f,.272f),Size(2*r+.28f,.037f,.075f),rail);
            for(int i=0;i<=cols;i++)
            {
                float x=-r+.075f+i*w;
                if(i>0&&i<cols)
                    a.Box(At(x,y,.025f),Size(i*2==cols?.113f:.071f,head-sill,.165f),frame);
                else
                    a.Box(At(x,y,.027f),Size(.042f,head-sill,.174f),rail);
            }
            for(int j=1;j<rows;j++)
            {
                float yy=sill+.08f+j*h;
                a.Box(At(0,yy,.022f),Size(2*r,.082f,.172f),frame);
                a.Box(At(0,yy+.025f,.111f),Size(2*r,.023f,.018f),rail);
            }
            for(int i=0;i<cols;i++)
            for(int j=0;j<rows;j++)
            {
                float l=-r+.075f+i*w,b=sill+.08f+j*h;
                Color tint=red?C("ffdbad21"):C("b2d9e126");
                a.LodgePane(At(l,b,.015f),At(l+w,b,.015f),At(l+w,b+h,.015f),At(l,b+h,.015f),tint);
                // Narrow slivers on the two faces suggest rolled glass.
                Color glint=red?C("f2c38f"):C("c9d9d8");
                for(int s=-1;s<=1;s+=2)
                {
                    float d=.015f+s*.003f;
                    var edge=At(l+.08f,b+.11f,d);
                    Face(a,n*s,edge,At(l+.115f,b+.11f,d),At(l+w*.39f,b+h*.80f,d),
                        At(l+w*.37f,b+h*.81f,d),Mix(glint,tint,.18f));
                }
            }
        }

        static void Shell(TideArt a,Vector3 o)
        {
            var back=o+Z(End);
            WindowWall(a,back,Vector3.forward,Side,-4.52f,2.09f,1.19f,4.05f,Chalk,false,5);
            // Replace the child's interior wash on the shared rear span.
            a.Box(back+P(3.69f,2.84f,-.123f),P(7.38f,3.61f,.05f),Lake);
            a.Box(back+P(3.69f,.54f,-.164f),P(7.38f,1.07f,.031f),Pine);
            a.Box(back+P(3.69f,1.075f,-.188f),P(7.39f,.081f,.055f),Moss);
            for(int j=0;j<32;j++)
                Groove(a,back+P(.122f+j*.229f,.53f,-.192f),Vector3.right,Vector3.back,
                    .014f,1.06f,Mix(Pine,Ink,.32f));
            WindowWall(a,o-X(Side),Vector3.left,End,1.87f,1.76f,1.28f,4.04f,Chalk,false,4);
            WindowWall(a,o+X(Side),Vector3.right,End,-2.15f,1.72f,1.49f,4.01f,Lake,true,3);
            var front=o-Z(End);
            var forward=Vector3.back;
            WallPiece(a,front,forward,-Side,-Door-DoorHalf,0,Plate,Lake,true);
            WallPiece(a,front,forward,-Door+DoorHalf,Door-DoorHalf,0,Plate,Chalk,true);
            WallPiece(a,front,forward,Door+DoorHalf,Side,0,Plate,Chalk,true);
            float cheek=Door-DoorHalf;
            a.Box(front+P(cheek*.5f,2.85f,.123f),P(cheek,3.59f,.051f),Lake);
            a.Box(front+P(cheek*.5f,.538f,.165f),P(cheek,1.065f,.029f),Pine);
            a.Box(front+P(cheek*.5f,1.070f,.193f),P(cheek,.074f,.061f),Moss);
            for(int i=0;i<8;i++)
                Groove(a,front+P(.147f+i*.232f,.540f,.1955f),Vector3.right,Vector3.forward,
                    .015f,1.026f,Mix(Pine,Ink,.37f));
            for(int s=-1;s<=1;s+=2)
            {
                var portal=front+X(s*Door);
                a.Box(portal+Y((Plate+DoorTop)*.5f),P(2*DoorHalf,Plate-DoorTop,.315f),s<0?Chalk:Lake);
                a.Block(portal+Y((Plate+DoorTop)*.5f),P(2*DoorHalf,Plate-DoorTop,.39f));
                Portal(a,portal,s<0?Oak:Pine);
                Corner(a,front+X(s*(Side-.091f)),forward);
                Corner(a,back+X(s*(Side-.091f)),Vector3.forward);
                Corner(a,back+X(s*1.93f),Vector3.forward);
                a.Box(o+P(s*Side,4.559f,0),P(.39f,.252f,9.76f),Bark);
                a.Box(o+P(0,4.559f,s*End),P(15.08f,.252f,.39f),Bark);
                a.Box(o+P(0,4.431f,s*(End+.171f)),P(15.03f,.048f,.12f),Honey);
                for(int j=-4;j<=4;j++)
                {
                    float z=j*.978f;
                    a.Box(o+P(s*(Side+.184f),4.39f,z),P(.172f,.253f,.14f),Oak);
                    a.Beam(o+P(s*(Side+.125f),4.235f,z),o+P(s*(Side+.265f),4.53f,z),
                        .09f,.09f,Honey);
                }
            }
            for(int s=-1;s<=1;s+=2)
            {
                float z=s*(LinkHalf+End)*.5f,len=End-LinkHalf;
                a.Box(o+P(0,Plate*.5f,z),P(.229f,Plate,len),Chalk);
                a.Box(o+P(.132f,Plate*.5f,z),P(.05f,Plate,len),Lake);
                a.Block(o+P(0,Plate*.5f,z),P(.38f,Plate,len));
                for(int side=-1;side<=1;side+=2)
                {
                    var color=side<0?Oak:Pine;
                    a.Box(o+P(side*.161f,.525f,z),P(.055f,1.046f,len),color);
                    a.Box(o+P(side*.194f,1.069f,z),P(.089f,.076f,len),Mix(color,Honey,.42f));
                    for(int i=0;i<11;i++)
                        Groove(a,o+P(side*.201f,.55f,z+(i-5)*.249f),Vector3.forward,X(side),
                            .013f,.971f,Mix(color,Ink,.37f));
                }
                Round(a,o+P(0,1.78f,s*(LinkHalf+.075f)),P(.44f,3.55f,.21f),.037f,Oak);
                a.Box(o+P(0,2.94f,s*(LinkHalf+.058f)),P(.46f,.088f,.19f),Honey);
            }
            a.Box(o+Y((Plate+LinkTop)/2),P(.26f,Plate-LinkTop,2*LinkHalf),Chalk);
            a.Block(o+Y((Plate+LinkTop)/2),P(.38f,Plate-LinkTop,2*LinkHalf));
            Round(a,o+Y(LinkTop+.116f),P(.49f,.232f,2*LinkHalf+.28f),.038f,Bark);
            a.Box(o+Y(4.741f),P(14.70f,.16f,9.18f),Lime);
            a.Block(o+Y(4.739f),P(14.70f,.165f,9.18f));
            for(int j=-4;j<=4;j++)
                a.Box(o+P(j*1.64f,4.621f,0),P(.161f,.171f,9.31f),j%2==0?Oak:Bark);
            for(int s=-1;s<=1;s+=2)
            {
                var lantern=o+P(s*3.75f,4.355f,-.63f);
                a.Rod(lantern+Y(.20f),lantern+Y(.33f),.059f,.085f,Bronze);
                a.Rod(lantern-Y(.109f),lantern+Y(.205f),.324f,.123f,s<0?PaleOak:Pine,14);
                a.Rod(lantern-Y(.122f),lantern-Y(.109f),.291f,.315f,Flax,14);
            }
        }

        static void Corner(TideArt a,Vector3 p,Vector3 n)
        {
            Round(a,p+n*.126f+Y(2.48f),P(.238f,4.42f,.243f),.032f,Bark);
            a.Box(p+n*.214f+Y(.335f),P(.30f,.416f,.221f),Stone);
            a.Box(p+n*.282f+Y(4.25f),P(.245f,.102f,.051f),Honey);
            for(int j=0;j<2;j++)
                a.Rod(p+n*.245f+Y(3.85f+.2f*j),p+n*.28f+Y(3.85f+.2f*j),.036f,.028f,Bronze);
        }

        static void Portal(TideArt a,Vector3 p,Color frame)
        {
            for(int s=-1;s<=1;s+=2)
            {
                float x=s*(DoorHalf+.114f);
                Round(a,p+P(x,1.80f,-.037f),P(.218f,3.58f,.47f),.044f,Bark);
                a.Box(p+P(x,1.90f,-.285f),P(.112f,3.37f,.031f),frame);
                a.Box(p+P(x,.239f,-.053f),P(.216f,.247f,.494f),Stone);
                a.Box(p+P(x,3.405f,-.067f),P(.219f,.116f,.501f),Honey);
                for(int i=0;i<4;i++)
                    a.Rod(p+P(x,.57f+i*.82f,-.296f),p+P(x,.57f+i*.82f,-.321f),
                        .033f,.030f,Bronze,6);
                a.Beam(p+P(x,3.762f,-.25f),p+P(x+.44f*s,4.414f,-.22f),.148f,.133f,frame);
            }
            Round(a,p+P(0,DoorTop+.101f,-.053f),P(4.125f,.199f,.495f),.048f,Bark);
            a.Box(p+P(0,DoorTop+.219f,-.19f),P(4.21f,.055f,.32f),Honey);
            // Carved ovals in the two lintels use the timber of the room behind.
            var badge=p+P(0,4.102f,-.217f);
            a.Ball(badge,P(.47f,.238f,.102f),frame,12);
            for(int k=0;k<5;k++)
            {
                float t=(k-2)*.43f;
                var end=badge+P(.32f*Sin(t),.112f*Cos(t),-.092f);
                a.Rod(badge+P(0,-.095f,-.11f),end,.013f,.008f,PaleOak,5);
                a.Ball(end,P(.037f,.031f,.014f),Paper,6);
            }
        }

        static float RoofHeight(float z)=>6.83f-.385f*Abs(z);

        static void Roof(TideArt a,Vector3 o)
        {
            const float edge=5.36f, half=7.815f, row=.596f;
            for(int s=-1;s<=1;s+=2)
            {
                var axis=Quaternion.Euler(s*Atan(.385f)*Rad2Deg,0,0);
                var surface=o+P(0,RoofHeight(edge*.5f)-.105f,s*edge*.5f);
                var size=P(2*half,.191f,new Vector2(edge,edge*.385f).magnitude);
                a.Cube(surface,size,axis,SlateDark);
                a.Walk(surface,size,axis);
                a.Box(o+P(0,RoofHeight(edge)-.17f,s*(edge-.115f)),P(15.60f,.163f,.177f),Bark);
                a.Box(o+P(0,RoofHeight(edge)-.092f,s*(edge-.045f)),P(15.63f,.054f,.079f),Honey);
                for(int i=0;i<9;i++)
                {
                    float high=i*row,low=Min(edge-.019f,(i+1)*row+.097f);
                    const float width=.443f;
                    for(int j=-1;j<=35;j++)
                    {
                        float left=Max(-half,-half+(j+(i%2)*.5f)*width+.012f);
                        float right=Min(half,-half+(j+1+(i%2)*.5f)*width-.011f);
                        if(right-left<.046f)continue;
                        float mid=(left+right)*.5f;
                        Color tile=Mix(SlateDark,Slate,.27f+.68f*Noise(i+s,j));
                        float flurry=InverseLerp(.43f,.83f,.58f*Noise(i+s,7)+.42f*Noise(j/4,i));
                        Color frost=Mix(tile,Snow,(s>0?.59f:.37f)*flurry);
                        Vector3 At(float x,float z,float y)=>o+P(x,RoofHeight(z)+y,s*z);
                        var p=At(left,high,.024f);
                        var q=At(left,low,.044f);
                        var r=At(mid,low,.084f);
                        var t=At(mid,high,.045f);
                        var u=At(right,low,.042f);
                        var v=At(right,high,.024f);
                        Face(a,Vector3.up,p,q,r,t,frost);
                        Face(a,Vector3.up,t,r,u,v,Mix(frost,Slate,.24f));
                        var foot=Z(s*.012f)-Y(.053f);
                        Face(a,Z(s),q,q+foot,r+foot,r,SlateDark);
                        Face(a,Z(s),r,r+foot,u+foot,u,SlateDark);
                        if(flurry>.68f)
                        {
                            var a0=At(Lerp(left,right,.18f),low-.13f,.058f);
                            var a1=At(mid,low-.02f,.092f);
                            var a2=At(Lerp(left,right,.84f),low-.11f,.057f);
                            Face(a,Vector3.up,a0,a1,a2,Mix(Snow,Slate,.36f));
                        }
                    }
                }
                for(int i=-8;i<=8;i++)
                {
                    var p=o+P(i*.89f,4.512f,s*4.83f);
                    a.Beam(p,p+P(0,.224f,s*.403f),.104f,.121f,Oak);
                    a.Rod(p+P(0,.03f,s*.134f),p+P(0,.06f,s*.189f),.024f,.022f,Bronze,6);
                }
                Gable(a,o+X(s*(Side+.006f)),X(s));
            }
            for(int i=0;i<31;i++)
            {
                float l=-7.79f+i*.503f,r=Min(7.808f,l+.526f);
                a.Rod(o+P(l,6.885f,0),o+P(r,6.885f,0),.121f,.112f,
                    Mix(SlateDark,Snow,.17f+.25f*Noise(i,3)),6);
            }
            for(int s=-1;s<=1;s+=2)
            {
                var p=o+P(s*3.73f,5.658f,-3.13f);
                Eyebrow(a,p,s<0?Oak:Garnet);
            }
        }

        static void Gable(TideArt a,Vector3 p,Vector3 n)
        {
            Vector3 a0=p+P(0,Plate,-End),b=p+P(0,Plate,End),c=p+Y(6.82f);
            Face(a,n,a0,b,c,Stone);
            Face(a,-n,a0-.20f*n,c-.20f*n,b-.20f*n,Lime);
            for(int j=-18;j<=18;j++)
            {
                float z=j*.239f,top=RoofHeight(z)-.113f;
                Groove(a,p+n*.039f+P(0,(top+Plate)*.5f,z),Vector3.forward,n,
                    .022f,top-Plate,Mix(Oak,Stone,.54f));
            }
            a.Beam(a0,a0+Z(2*End),.202f,.214f,Bark);
            a.Beam(p+Y(Plate),p+Y(6.74f),.194f,.200f,Bark);
            for(int s=-1;s<=1;s+=2)
            {
                a.Beam(p+P(0,4.77f,s*3.91f),p+P(0,6.29f,s*.14f),.154f,.161f,Oak);
                var eave=p+P(0,RoofHeight(5.33f)-.042f,s*5.33f);
                a.Beam(p+Y(6.82f)+n*.314f,eave+n*.314f,.17f,.205f,Bark);
                a.Beam(p+Y(6.853f)+n*.380f,eave+n*.380f+Y(.034f),.068f,.064f,Honey);
                a.Beam(p+Y(6.72f)+n*.226f,eave+n*.226f-Y(.079f),.086f,.096f,Oak);
                for(int i=1;i<=4;i++)
                {
                    var joint=p+Y(RoofHeight(.98f*i)-.184f)+Z(s*.98f*i)+n*.119f;
                    a.Rod(joint,joint+n*.029f,.037f,.027f,Bronze,6);
                }
            }
            var center=p+n*.135f+Y(5.42f);
            a.Rod(center-n*.015f,center+n*.091f,.299f,.285f,Oak,12);
            a.Rod(center+n*.09f,center+n*.129f,.236f,.219f,SlateDark,12);
            a.Rod(center+n*.126f,center+n*.145f,.177f,.172f,Mix(Lake,Snow,.4f),12);
            for(int s=-1;s<=1;s+=2)
                a.Beam(center+n*.151f+P(0,-.157f,s*.115f),center+n*.151f+P(0,.157f,-s*.115f),
                    .033f,.044f,PaleOak);
        }

        static void Eyebrow(TideArt a,Vector3 o,Color wood)
        {
            a.Box(o+Y(.38f)+Z(.31f),P(1.87f,.79f,.69f),Lime);
            a.Block(o+Y(.416f)+Z(.31f),P(1.88f,.866f,.70f));
            a.Block(o+Y(.937f)+Z(.27f),P(.91f,.181f,.83f));
            a.Box(o+Y(.36f)-Z(.044f),P(1.22f,.54f,.032f),SlateDark);
            a.Box(o+Y(.36f)-Z(.063f),P(1.09f,.44f,.033f),Mix(Lake,Snow,.51f));
            for(int i=-2;i<=2;i++)
                a.Box(o+P(i*.23f,.36f,-.086f),P(.054f,.53f,.077f),wood);
            a.Box(o+P(0,.36f,-.091f),P(1.29f,.053f,.076f),wood);
            a.Box(o+P(0,.085f,-.092f),P(1.58f,.081f,.208f),Honey);
            var n=Vector3.back;
            Face(a,n,o+P(-.94f,.75f,-.021f),o+P(0,1.22f,-.021f),o+P(.94f,.75f,-.021f),Stone);
            for(int s=-1;s<=1;s+=2)
            {
                var ridge=o+P(0,1.23f,-.19f);
                var eave=o+P(s*1.13f,.706f,-.19f);
                var back=Z(.94f);
                Face(a,Vector3.up,ridge,eave,eave+back,ridge+back,SlateDark);
                a.Beam(ridge,eave,.127f,.148f,wood);
                a.Beam(eave+Y(.039f),eave+back+Y(.039f),.092f,.076f,Slate);
                for(int i=1;i<8;i++)
                {
                    var p=Vector3.Lerp(ridge,eave,i/8f)+Y(.021f);
                    a.Beam(p,p+back,.027f,.044f,Mix(Slate,Snow,.29f+.21f*Noise(i,5)));
                }
            }
        }

        static void Studio(TideArt a,Vector3 o)
        {
            var work=o+P(-5.88f,0,2.62f);
            Table(a,work,2.06f,1.28f,1.13f,Oak);
            Palette(a,work+P(-.32f,1.167f,-.10f),1);
            BrushCup(a,work+P(.49f,1.15f,.27f),C("537c85"),0);
            BrushCup(a,work+P(.77f,1.15f,.37f),C("a8784e"),2);
            for(int i=0;i<7;i++)
            {
                var tube=work+P(.32f+.55f*Noise(i,7),1.182f,-.13f-.36f*Noise(i,4));
                Tube(a,tube,-.42f+i*.44f,Paint[i],.96f+.18f*Noise(i,4));
            }
            for(int i=0;i<4;i++)
            {
                var p=work+P(-.74f+.17f*i,1.155f,.38f-.044f*i);
                a.Rod(p,p+P(.17f,.005f,.16f),.018f,.013f,Oak,6);
                a.Rod(p+P(.17f,.005f,.16f),p+P(.209f,.007f,.205f),.023f,.009f,Paint[i],6);
            }
            var rag=work+P(.63f,1.156f,-.42f);
            for(int k=0;k<6;k++)
            {
                float l=k*.056f;
                var p=rag+P(l-.15f,.02f*Sin(2.42f*k),.045f);
                var q=rag+P(l-.15f,-.21f+.019f*Cos(2.45f*k),-.254f);
                var r=q+P(.056f,.015f*Sin(k*2.47f),.012f);
                a.Quad(p,q,r,p+X(.056f),Mix(Paper,Slate,.13f+.09f*Noise(k,3)));
                a.Quad(p+X(.056f),r,q,p,Mix(Paper,Slate,.20f+.07f*Noise(k,5)));
            }
            Easel(a,o+P(-3.55f,0,3.42f));
            var side=o+P(-6.79f,0,-2.77f);
            Table(a,side,.91f,1.88f,1.04f,Oak);
            var books=side+P(.16f,1.066f,.004f);
            Books(a,books,90,4,1.02f);
            BrushCup(a,side+P(-.16f,1.07f,.49f),C("777797"),1);
            Picture(a,o+P(-7.191f,2.56f,-2.74f),Vector3.right,1.97f,1.45f,1);
            Picture(a,o+P(-.264f,2.54f,3.29f),Vector3.left,1.41f,1.04f,1);
            Picture(a,o+P(-1.51f,2.79f,4.471f),Vector3.back,.84f,.74f,2);
            Picture(a,o+P(-.55f,3.24f,4.470f),Vector3.back,.69f,.81f,1);
            Picture(a,o+P(-2.83f,1.01f,4.21f),Vector3.back,1.24f,1.44f,1);
            a.Block(o+P(-2.83f,.65f,4.22f),P(1.40f,1.30f,.37f));
            PotPlant(a,o+P(-5.62f,1.23f,4.39f),.68f,9);
            PotPlant(a,o+P(-7.111f,1.33f,2.96f),.56f,4);
            Rug(a,o+P(-3.53f,.028f,.46f),1.21f,1.37f,C("536c7e"),C("b06a5d"),false);
        }

        static void Table(TideArt a,Vector3 p,float width,float depth,float height,Color wood)
        {
            Round(a,p+Y(height-.07f),P(width,.146f,depth),.082f,wood);
            float x=width*.5f-.14f,z=depth*.5f-.13f;
            for(int s=-1;s<=1;s+=2)
            {
                for(int t=-1;t<=1;t+=2)
                {
                    var foot=p+P(s*x,.025f,t*z);
                    a.Beam(foot,foot+P(-s*.037f,height-.083f,-t*.027f),.146f,.153f,Bark);
                    a.Box(foot+Y(.114f),P(.159f,.116f,.174f),wood);
                    a.Box(foot+P(-s*.036f,height-.201f,-t*.026f),P(.178f,.19f,.183f),wood);
                    a.Rod(foot+P(0,height-.193f,.092f*t),foot+P(0,height-.193f,.122f*t),
                        .027f,.023f,Bronze,6);
                }
                a.Box(p+P(s*x,height-.205f,0),P(.112f,.243f,2*z),wood);
                a.Box(p+P(0,height-.223f,s*z),P(2*x,.248f,.106f),wood);
            }
            for(int i=-2;i<=2;i++)
                a.Box(p+P(0,height+.004f,i*depth*.172f),P(width-.164f,.006f,.008f),Mix(wood,Bark,.52f));
            a.Box(p+Y(.261f),P(2*x,.068f,2*z),Mix(wood,Bark,.29f));
            a.Block(p+Y(height*.50f),P(width,height+.027f,depth));
        }

        static void Palette(TideArt a,Vector3 p,float scale)
        {
            Vector3 Rim(int i)
            {
                float t=(2*PI*i)/20;
                float bite=1-.27f*Pow(Max(0,Sin(t)),7);
                return p+P(.49f*Cos(t)*bite,.011f,.32f*Sin(t))*scale;
            }
            for(int i=0;i<20;i++)
            {
                var l=Rim(i);var r=Rim(i+1);
                Face(a,Vector3.up,l,r,p+P(-.035f,.011f,0),PaleOak);
                Face(a,l-p,l,l-Y(.036f*scale),r-Y(.036f*scale),r,Oak);
            }
            for(int i=0;i<9;i++)
            {
                float t=(i*.47f-2.94f);
                var k=p+P(.377f*Cos(t),.022f,.230f*Sin(t))*scale;
                a.Ball(k,P(.058f,.022f,.071f)*scale,Paint[i],6);
                a.Ball(k+P(.018f,.01f,-.019f)*scale,P(.03f,.010f,.043f)*scale,
                    Mix(Paint[i],Flax,.25f),5);
            }
            a.Ball(p+P(.270f,.012f,.077f)*scale,P(.055f,.006f,.072f)*scale,Bark,8);
            for(int i=0;i<5;i++)
            {
                var smear=p+P((i-2)*.091f,.016f,-.06f+.12f*Noise(i,9))*scale;
                a.Ball(smear,P(.104f,.007f,.030f)*scale,Mix(Paint[i],Flax,.53f),6);
            }
        }

        static void Tube(TideArt a,Vector3 p,float angle,Color paint,float scale)
        {
            var v=P(Sin(angle),0,Cos(angle))*scale;
            a.Rod(p+v*.017f,p+v*.153f,.023f*scale,.037f*scale,Chalk,6);
            a.Rod(p+v*.078f,p+v*.142f,.034f*scale,.038f*scale,paint,6);
            a.Rod(p+v*.147f,p+v*.225f,.037f*scale,.023f*scale,Stone,6);
            a.Beam(p+v*.015f,p+v*.034f,.068f*scale,.018f*scale,Slate);
            a.Rod(p+v*.224f,p+v*.267f,.024f*scale,.024f*scale,Bark,6);
        }

        static void BrushCup(TideArt a,Vector3 p,Color pot,int variant)
        {
            a.Rod(p,p+Y(.224f),.099f,.129f,pot,12);
            a.Rod(p+Y(.223f),p+Y(.247f),.134f,.128f,Mix(pot,Flax,.27f),12);
            a.Rod(p+Y(.247f),p+Y(.249f),.103f,.103f,Mix(pot,Ink,.62f),12);
            for(int k=0;k<9;k++)
            {
                float t=k*2.39996f+variant;
                var side=P(Sin(t),0,Cos(t));
                var stem=p+side*.043f+Y(.166f);
                var tip=p+side*(.095f+k*.009f)+Y(.422f+.147f*Noise(k,variant));
                var axis=(tip-stem).normalized;
                a.Rod(stem,tip,.011f,.014f,k%3==0?Garnet:Oak,6);
                a.Rod(tip-axis*.033f,tip+axis*.027f,.018f,.017f,Bronze,6);
                a.Rod(tip+axis*.023f,tip+axis*.082f,.022f,.005f,k%3==0?Paint[(k+variant)%9]:Bark,6);
            }
        }

        static void Easel(TideArt a,Vector3 p)
        {
            var top=p+P(0,3.70f,.094f);
            for(int s=-1;s<=1;s+=2)
            {
                a.Beam(p+P(s*.748f,.025f,-.267f),top+X(s*.108f),.128f,.116f,Oak);
                a.Rod(p+P(s*.747f,.075f,-.325f),p+P(s*.747f,.075f,-.364f),
                    .055f,.046f,Ink,7);
            }
            a.Beam(p+P(0,.028f,1.007f),top,.126f,.136f,Bark);
            a.Beam(p+P(-.617f,1.18f,-.083f),p+P(.617f,1.18f,-.083f),.147f,.124f,Oak);
            a.Box(p+P(0,1.52f,.026f),P(1.91f,.119f,.324f),Honey);
            a.Box(p+P(0,1.556f,-.13f),P(1.91f,.046f,.048f),PaleOak);
            a.Box(p+P(0,3.399f,.065f),P(.47f,.118f,.194f),Oak);
            a.Rod(p+P(0,3.50f,-.065f),p+P(0,3.50f,-.131f),.055f,.048f,Bronze,8);
            Picture(a,p+Y(2.48f),Vector3.back,1.62f,1.78f,0);
            a.Block(p+P(0,1.356f,.24f),P(1.90f,2.70f,1.04f));
        }

        static void Picture(TideArt a,Vector3 center,Vector3 n,float w,float h,int motif)
        {
            Vector3 axis=Vector3.Cross(Vector3.up,n);
            Vector3 S(float x,float y,float depth)=>center+axis*(x*w)+Y(y*h)+n*depth;
            Vector3 size=Abs(n.x)>.5f?P(.086f,h+.105f,w+.110f):P(w+.110f,h+.105f,.086f);
            Round(a,center-n*.040f,size,.028f,motif==0?PaleOak:Oak);
            for(int s=-1;s<=1;s+=2)
            {
                a.Beam(S(s*.513f,-.513f,.008f),S(s*.513f,.513f,.008f),.032f,.031f,Honey);
                a.Beam(S(-.518f,s*.508f,.008f),S(.518f,s*.508f,.008f),.032f,.031f,Honey);
            }
            Color sky=motif==0?C("aebac2"):motif==1?C("a1c8dd"):C("a3b7bc");
            Color shade=motif==0?C("788b9c"):motif==1?C("729abd"):C("657f98");
            for(int j=0;j<5;j++)
            for(int i=0;i<6;i++)
            {
                float x=i/6f-.5f,y=j/5f-.5f;
                Color tint=Mix(shade,sky,.42f+.52f*Noise(i,j));
                Face(a,n,S(x,y,.010f),S(x+1f/6,y,.010f),S(x+1f/6,y+.2f,.010f),S(x,y+.2f,.010f),tint);
            }
            void Daub(float x,float y,float rx,float ry,float depth,Color color,int sides=6)
            {
                var p=S(x,y,depth);
                for(int i=0;i<sides;i++)
                {
                    float t=2*PI*i/sides,next=2*PI*(i+1)/sides;
                    Face(a,n,p,S(x+rx*Cos(t),y+ry*Sin(t),depth),
                        S(x+rx*Cos(next),y+ry*Sin(next),depth),color);
                }
            }

            if(motif==0)
            {
                Face(a,n,S(-.5f,-.5f,.011f),S(.5f,-.5f,.011f),S(.5f,-.28f,.011f),S(-.5f,-.28f,.011f),
                    C("c7aa92"));
                Daub(.038f,-.358f,.246f,.057f,.012f,C("8e8e88"),12);
                Daub(.012f,-.222f,.129f,.150f,.014f,C("4a6f79"),12);
                Daub(-.03f,-.217f,.061f,.111f,.015f,C("769fa1"),8);
                Daub(.016f,-.089f,.082f,.032f,.016f,C("2f545b"),8);
                for(int i=0;i<12;i++)
                {
                    float x=(i-5.5f)*.058f,y=.093f+.282f*Noise(i,2);
                    Face(a,n,S(.007f,-.115f,.017f),S(.012f,-.115f,.017f),S(x+.011f,y,.017f),
                        S(x,y,.017f),Mix(Pine,Moss,Noise(i,3)));
                    for(int k=0;k<2;k++)
                    {
                        float t=.26f+.29f*k;
                        Daub(x*t+.024f*((i%2)*2-1),Lerp(-.10f,y,t),.063f,.025f,.018f,
                            Mix(Pine,Moss,Noise(i,k)),5);
                    }
                    for(int k=0;k<5;k++)
                    {
                        float t=k*2*PI/5;
                        Color petal=i%4==0?Paint[0]:i%4==1?Paint[6]:i%4==2?Paper:Paint[1];
                        Daub(x+.033f*Cos(t),y+.033f*Sin(t),.033f,.039f,.020f,Mix(petal,Flax,.23f*Noise(i,k)),6);
                    }
                    Daub(x,y,.023f,.022f,.021f,i%3==0?Garnet:Bronze);
                }
            }
            else
            {
                // Layered ridge planes, broken cloud strokes and a small river.
                for(int i=0;i<7;i++)
                {
                    float x=-.5f+i/7f;
                    float right=x+1f/7;
                    float y0=.17f*Sin(i*.93f)-.08f,y1=.17f*Sin((i+1)*.93f)-.08f;
                    Face(a,n,S(x,-.5f,.013f),S(right,-.5f,.013f),S(right,y1,.013f),S(x,y0,.013f),
                        Mix(Slate,Lake,.41f+.23f*Noise(i,4)));
                    y0=.082f*Sin(i*1.73f)-.18f;
                    y1=.082f*Sin((i+1)*1.73f)-.18f;
                    Face(a,n,S(x,-.5f,.017f),S(right,-.5f,.017f),S(right,y1,.017f),S(x,y0,.017f),
                        Mix(Pine,Moss,.29f+.39f*Noise(i,2)));
                }
                for(int i=0;i<12;i++)
                {
                    float x=-.34f+i*.059f;
                    Daub(x,.224f+.065f*Sin(i*.95f),.072f,.041f+.031f*Noise(i,8),.018f,
                        Mix(Chalk,Snow,.35f),8);
                }
                Face(a,n,S(-.32f,-.49f,.019f),S(.13f,-.49f,.019f),S(.13f,-.343f,.019f),S(-.175f,-.372f,.019f),
                    Mix(Lake,Snow,.33f));
                Face(a,n,S(-.175f,-.372f,.019f),S(.13f,-.343f,.019f),S(.22f,-.239f,.019f),S(.17f,-.254f,.019f),
                    Mix(Lake,Snow,.33f));
                for(int i=0;i<9;i++)
                {
                    float x=-.44f+.10f*i,y=-.382f+.041f*Sin(i*3f);
                    if(Abs(x)<.166f)continue;
                    Face(a,n,S(x-.029f,y,.020f),S(x+.03f,y,.020f),S(x,y+.128f,.020f),Mix(Pine,Ink,.27f));
                }
            }
        }

        static void ChildRoom(TideArt a,Vector3 o)
        {
            var bed=o+P(3.18f,0,3.29f);
            Bed(a,bed);
            var desk=o+P(6.39f,0,2.51f);
            Desk(a,desk);
            Curtain(a,o+P(7.13f,0,.31f),-1);
            Curtain(a,o+P(7.13f,0,4.03f),1);
            a.Rod(o+P(7.106f,4.109f,.19f),o+P(7.106f,4.109f,4.16f),.036f,.036f,Bronze);
            var night=o+P(1.27f,0,3.83f);
            Table(a,night,.719f,.77f,.79f,Honey);
            Lamp(a,night+P(.014f,.80f,.114f),.75f,false);
            for(int i=0;i<3;i++)
                Round(a,night+P(-.037f,.308f+i*.033f,.01f),P(.37f,.033f,.249f),
                    .009f,Paint[2+i],i*4);
            Picture(a,o+P(3.21f,3.01f,4.452f),Vector3.back,1.31f,1.55f,1);
            Picture(a,o+P(1.04f,2.13f,4.449f),Vector3.back,.66f,.79f,2);
            Picture(a,o+P(6.86f,2.40f,4.447f),Vector3.back,.54f,.80f,1);
            Shelf(a,o+P(5.32f,2.945f,4.18f),2.11f);
            Books(a,o+P(5.85f,2.996f,4.178f),0,3,.77f);
            // The miniature on the shelf turns independently.
            PotPlant(a,o+P(6.18f,3.019f,4.13f),.62f,3);
            Shelf(a,o+P(1.10f,3.24f,4.20f),1.26f);
            Books(a,o+P(1.27f,3.288f,4.16f),0,3,.64f);
            PotPlant(a,o+P(.73f,3.312f,4.15f),.54f,10);
            Rug(a,o+P(3.34f,.027f,.89f),1.44f,1.16f,C("466b98"),C("84a3bb"),true);
            Picture(a,o+P(.256f,2.675f,-3.29f),Vector3.right,.89f,1.18f,2);
        }

        static void Bed(TideArt a,Vector3 p)
        {
            for(int s=-1;s<=1;s+=2)
            for(int t=-1;t<=1;t+=2)
            {
                float h=t>0?1.62f:1.079f;
                var post=p+P(s*1.09f,h*.51f,t*1.125f);
                Round(a,post,P(.179f,h,.198f),.042f,Oak);
                Round(a,post+Y(h*.48f),P(.246f,.119f,.237f),.058f,Honey);
                a.Rod(post+Y(h*.48f+.062f),post+Y(h*.48f+.083f),.056f,.043f,PaleOak,8);
                a.Rod(p+P(s*1.09f,.582f,t*1.223f),p+P(s*1.09f,.582f,t*1.248f),
                    .033f,.026f,Bronze,8);
            }
            for(int s=-1;s<=1;s+=2)
            {
                Round(a,p+P(s*1.021f,.525f,0),P(.170f,.316f,2.21f),.045f,Oak);
                a.Box(p+P(s*1.112f,.550f,0),P(.022f,.058f,2.22f),Honey);
            }
            for(int j=0;j<8;j++)
            {
                float xl=-1.075f+j*2.15f/8,xr=xl+2.15f/8;
                Vector3 Arch(float x)=>p+P(x,1.445f+.163f*(1-x*x),1.115f);
                var l=Arch(xl);var r=Arch(xr);
                a.Beam(l,r,.141f,.169f,Oak);
                if(j<7)a.Beam(r-Y(.74f),r-Y(.082f),.118f,.131f,Honey);
            }
            Round(a,p+P(0,.75f,1.116f),P(2.11f,.144f,.162f),.031f,Bark);
            Round(a,p+P(0,.569f,-1.123f),P(2.22f,.421f,.197f),.047f,Honey);
            a.Box(p+P(0,.579f,-1.222f),P(1.92f,.175f,.025f),Oak);
            Round(a,p+Y(.755f),P(2.103f,.294f,2.185f),.156f,C("ded4c1"));
            // Tucked duvet and two stuffed pillow shells. The skirt has its own
            // folds, so the highlight follows the rounded mattress edge.
            Fabric(a,p+P(0,.859f,-.230f),1.091f,.887f,.225f,.310f,Flax,18,15,true);
            Fabric(a,p+P(-.477f,1.003f,.666f),.464f,.369f,.207f,.077f,Paper,12,9,false);
            Fabric(a,p+P(.487f,1.016f,.658f),.465f,.358f,.214f,.077f,C("efdbbd"),12,9,false);
            for(int j=0;j<6;j++)
            {
                float z=-.37f+j*.108f;
                a.Rod(p+P(-.884f,.768f,z),p+P(-.774f,.768f,z),.011f,.011f,Blue,5);
            }
            a.Block(p+Y(.718f),P(2.42f,1.41f,2.48f));
            a.Block(p+P(0,1.279f,1.126f),P(2.28f,.605f,.24f));
        }

        static void Fabric(TideArt a,Vector3 p,float halfX,float halfZ,float loft,float drape,
            Color cloth,int nx,int nz,bool duvet)
        {
            Vector3 Surface(float u,float v)
            {
                float edge=Pow(Max(0,1-Pow(Abs(u),5)-Pow(Abs(v),5)),.45f);
                float wave=Sin(u*11.3f+v*3.7f)*.028f+Sin(v*13.2f-u*8.7f)*.020f;
                float sag=duvet?.038f*Sin(u*7.1f+v*9)*Sin(v*PI):0;
                return p+P(halfX*u,loft*edge+(wave+sag)*(.4f+.6f*edge),halfZ*v);
            }
            Color Fibre(float u,float v)
            {
                float sun=InverseLerp(-.26f,.95f,u+.53f*v);
                Color light=Mix(cloth,Paper,.42f*sun);
                return Mix(light,Slate,.056f+.085f*Noise((int)(u*13),(int)(v*16)));
            }
            for(int j=0;j<nz;j++)
            for(int i=0;i<nx;i++)
            {
                float u=i*2f/nx-1,v=j*2f/nz-1,r=(i+1)*2f/nx-1,t=(j+1)*2f/nz-1;
                a.WashQuad(Surface(u,v),Surface(u,t),Surface(r,t),Surface(r,v),
                    Fibre(u,v),Fibre(u,t),Fibre(r,t),Fibre(r,v));
            }
            for(int s=-1;s<=1;s+=2)
            {
                for(int j=0;j<nz;j++)
                {
                    float v=j*2f/nz-1,t=(j+1)*2f/nz-1;
                    var tl=Surface(s,v);var tr=Surface(s,t);
                    var bl=tl-Y(drape*(.83f+.17f*Sin(j*2.31f)))+X(s*.034f);
                    var br=tr-Y(drape*(.83f+.17f*Sin((j+1)*2.31f)))+X(s*.034f);
                    Face(a,X(s),tl,bl,br,tr,Mix(Fibre(s,v),Slate,.11f));
                    if(j%2==0)
                        a.Rod(tl-Y(.007f)+X(s*.003f),tr-Y(.007f)+X(s*.003f),.011f,.011f,
                            duvet?C("9b9e97"):C("b7a485"),5);
                }
                for(int i=0;i<nx;i++)
                {
                    float u=i*2f/nx-1,r=(i+1)*2f/nx-1;
                    var tl=Surface(u,s);var tr=Surface(r,s);
                    var bl=tl-Y(drape*(.83f+.17f*Sin(i*2.13f)))+Z(s*.039f);
                    var br=tr-Y(drape*(.83f+.17f*Sin((i+1)*2.13f)))+Z(s*.039f);
                    Face(a,Z(s),tl,bl,br,tr,Mix(Fibre(u,s),Slate,.14f));
                    if(i%2==0)a.Rod(tl-Y(.013f)+Z(s*.008f),tr-Y(.013f)+Z(s*.008f),
                        .012f,.012f,C("c7af91"),5);
                }
            }
        }

        static void Desk(TideArt a,Vector3 p)
        {
            Round(a,p+Y(.992f),P(1.17f,.151f,1.99f),.074f,Honey);
            for(int s=-1;s<=1;s+=2)
            {
                var leg=p+P(.456f,.059f,s*.817f);
                a.Beam(leg,leg+P(-.032f,.89f,-s*.043f),.132f,.149f,Oak);
                a.Box(p+P(.017f,.882f,s*.811f),P(.95f,.165f,.133f),Oak);
            }
            Round(a,p+P(0,.482f,.594f),P(1.047f,.886f,.607f),.041f,Oak);
            for(int j=0;j<3;j++)
            {
                var drawer=p+P(-.54f,.208f+j*.263f,.595f);
                Round(a,drawer,P(.086f,.198f,.52f),.032f,Honey);
                a.Rod(drawer-X(.043f),drawer-X(.077f),.04f,.036f,Bronze,8);
                a.Ball(drawer-X(.085f),P(.027f,.038f,.036f),Bronze,8);
            }
            a.Box(p+P(.443f,.749f,-.235f),P(.111f,.343f,1.31f),Oak);
            a.Block(p+Y(.545f),P(1.172f,1.085f,1.991f));
            Lamp(a,p+P(.232f,1.085f,.59f),1.02f,true);
            var slate=p+P(-.14f,1.089f,-.11f);
            Round(a,slate,P(.55f,.061f,.462f),.018f,Oak,12);
            Round(a,slate+Y(.053f),P(.516f,.033f,.431f),.011f,Paper,12);
            for(int i=0;i<5;i++)
                a.Beam(slate+P(-.17f,.074f,-.12f+i*.054f),slate+P(.165f-.03f*i,.074f,-.175f+i*.054f),
                    .013f,.005f,i%2==0?Lake:Stone);
            BrushCup(a,p+P(.319f,1.079f,-.67f),Pine,3);
            Chair(a,p+P(-1.18f,0,-.091f));
        }

        static void Chair(TideArt a,Vector3 p)
        {
            Round(a,p+Y(.508f),P(.544f,.14f,.581f),.102f,Honey);
            for(int s=-1;s<=1;s+=2)
            {
                var b=p+P(-.241f,.035f,s*.25f);
                a.Beam(b,b+P(-.066f,1.13f,-s*.012f),.088f,.082f,Oak);
                var f=p+P(.225f,.035f,s*.247f);
                a.Beam(f,f+P(-.028f,.429f,-s*.020f),.079f,.076f,Oak);
                a.Beam(f+Y(.201f),b+Y(.201f),.058f,.051f,Honey);
            }
            for(int i=-1;i<=1;i++)
                a.Beam(p+P(-.269f,.537f,i*.126f),p+P(-.306f,1.03f,i*.126f),.045f,.051f,Honey);
            Round(a,p+P(-.305f,1.071f,0),P(.124f,.127f,.61f),.048f,Honey);
            a.Block(p+P(-.014f,.534f,0),P(.63f,1.075f,.616f));
        }

        static void Lamp(TideArt a,Vector3 p,float scale,bool angle)
        {
            Vector3 At(float x,float y,float z)=>p+P(x,y,z)*scale;
            a.Rod(p,At(0,.063f,0),.145f*scale,.125f*scale,angle?Pine:Blue,12);
            if(angle)
            {
                a.Rod(At(0,.064f,0),At(.065f,.447f,.043f),.024f*scale,.020f*scale,Bronze);
                a.Rod(At(.065f,.447f,.043f),At(-.129f,.693f,0),.020f*scale,.021f*scale,Bronze);
                a.Rod(At(-.242f,.517f,0),At(-.131f,.711f,0),.175f*scale,.075f*scale,Pine,12);
                a.Rod(At(-.246f,.506f,0),At(-.237f,.522f,0),.144f*scale,.145f*scale,Paper,12);
            }
            else
            {
                a.Ball(At(0,.198f,0),P(.119f,.166f,.119f)*scale,Blue,12);
                a.Rod(At(0,.304f,0),At(0,.428f,0),.063f*scale,.041f*scale,Bronze);
                a.Rod(At(0,.398f,0),At(0,.694f,0),.238f*scale,.135f*scale,Flax,15);
                a.Rod(At(0,.405f,0),At(0,.418f,0),.248f*scale,.24f*scale,PaleOak,15);
            }
        }

        static void Curtain(TideArt a,Vector3 p,int side)
        {
            const int count=12;
            for(int j=0;j<count;j++)
            {
                Vector3 At(int k,float t)
                {
                    float u=k/(float)count-.5f;
                    float width=.47f*(1-.28f*Exp(-46*(t-.37f)*(t-.37f)));
                    return p+P(.027f+.065f*Cos(u*26+t*2),1.47f+2.62f*t+.04f*Sin(u*24)*(1-t),
                        u*width+.025f*side*Sin(t*PI));
                }
                for(int row=0;row<7;row++)
                {
                    var l=At(j,row/7f);var r=At(j+1,row/7f);
                    var rr=At(j+1,(row+1)/7f);var ll=At(j,(row+1)/7f);
                    Face(a,Vector3.left,l,r,rr,ll,Mix(Flax,Honey,.08f+.23f*Noise(j,2)));
                    Face(a,Vector3.right,l,r,rr,ll,Mix(Flax,Honey,.12f+.25f*Noise(j,2)));
                }
                a.Rod(At(j,1),At(j,1)+Y(.063f),.017f,.021f,Bronze,6);
            }
            a.Rod(p+P(-.047f,2.404f,-.171f),p+P(-.048f,2.404f,.171f),
                .032f,.031f,Bronze,8);
            a.Ball(p+P(-.075f,2.341f,side*.065f),P(.031f,.076f,.032f),Honey,8);
        }

        static void Shelf(TideArt a,Vector3 p,float width)
        {
            Round(a,p,P(width,.094f,.58f),.048f,Honey);
            for(int s=-1;s<=1;s+=2)
            {
                float x=s*width*.365f;
                a.Beam(p+P(x,-.34f,.242f),p+P(x,-.056f,-.189f),.108f,.113f,Oak);
                a.Rod(p+P(x,-.177f,-.065f),p+P(x,-.177f,-.088f),.028f,.024f,Bronze,6);
            }
        }

        static void Books(TideArt a,Vector3 center,float yaw,int count,float scale)
        {
            var rotation=Quaternion.Euler(0,yaw,0);
            for(int j=0;j<count;j++)
            {
                float w=(.139f+.033f*Noise(j,2))*scale;
                float h=(.339f+.214f*Noise(j,4))*scale;
                var p=center+rotation*P((j-(count-1)*.5f)*.166f*scale,h*.5f,-.018f);
                var color=Paint[(j*3+2)%Paint.Length];
                var tilt=rotation*Quaternion.Euler(0,0,4*Sin(j*2.1f));
                a.Cube(p,P(w,h,.239f*scale),tilt,color);
                a.Cube(p+rotation*Z(.043f*scale),P(w*.73f,h*.87f,.171f*scale),tilt,Flax);
                for(int k=0;k<2;k++)
                    a.Cube(p+rotation*P(0,(-.34f+.63f*k)*h,-.124f*scale),
                        P(w*.87f,.016f*scale,.014f*scale),tilt,Bronze);
            }
        }

        internal static void Ship(TideArt a,Vector3 p)
        {
            Vector3 bow=p+X(.509f)+Y(.238f),stern=p+X(-.475f)+Y(.181f);
            var keel=p+P(-.025f,.071f,0);
            for(int s=-1;s<=1;s+=2)
            {
                var side=p+P(-.176f,.202f,.147f*s);
                var side2=p+P(.221f,.219f,.137f*s);
                Face(a,Z(s),stern,side,keel,Blue);
                Face(a,Z(s),side,side2,keel,Blue);
                Face(a,Z(s),side2,bow,keel,Blue);
                a.Beam(stern,side,.032f,.036f,Coral);
                a.Beam(side,side2,.036f,.036f,Coral);
                a.Beam(side2,bow,.032f,.036f,Coral);
            }
            Face(a,Vector3.up,stern,p+P(-.176f,.202f,.13f),bow,p+P(-.176f,.202f,-.13f),Oak);
            var mast=p+P(.022f,.846f,0);
            var foot=p+P(.018f,.178f,0);
            a.Rod(foot,mast,.021f,.015f,Oak,7);
            a.Rod(mast-Y(.035f),bow,.008f,.007f,Flax,5);
            a.Rod(mast-Y(.057f),stern,.008f,.007f,Flax,5);
            for(int s=-1;s<=1;s+=2)
            {
                var clew=p+P(-.382f,.265f,.021f*s);
                var head=mast+P(-.051f,-.059f,.014f*s);
                var tack=foot+P(-.036f,.086f,.014f*s);
                var belly=p+P(-.126f,.411f,.076f*s);
                Face(a,Z(s),clew,belly,head,Mix(Flax,Paper,.35f));
                Face(a,Z(s),clew,tack,belly,Mix(Flax,Oak,.17f));
                Face(a,Z(s),tack,head,belly,Flax);
                Face(a,Z(s),mast-Y(.13f)+Z(.02f*s),p+P(.411f,.271f,.021f*s),
                    p+P(.101f,.284f,.045f*s),C("e4c99a"));
            }
            a.Tri(mast,mast+P(.208f,-.029f,.006f),mast+P(0,-.082f,0),Coral);
            a.Tri(mast+P(0,-.082f,.001f),mast+P(.208f,-.029f,.007f),mast+Z(.001f),Coral);
            a.Rod(p+P(-.24f,0,0),p+P(-.24f,.094f,0),.039f,.031f,Bark,6);
            a.Rod(p+P(.223f,0,0),p+P(.223f,.097f,0),.039f,.031f,Bark,6);
        }

        static void PotPlant(TideArt a,Vector3 p,float scale,int variant)
        {
            Vector3 At(float x,float y,float z)=>p+P(x,y,z)*scale;
            a.Rod(p,At(0,.284f,0),.108f*scale,.171f*scale,Garnet,11);
            a.Rod(At(0,.268f,0),At(0,.313f,0),.177f*scale,.174f*scale,Coral,11);
            a.Rod(At(0,.309f,0),At(0,.318f,0),.141f*scale,.137f*scale,Bark,10);
            for(int i=0;i<8;i++)
            {
                float t=i*2.39f+variant;
                var root=At(.052f*Cos(t),.296f,.052f*Sin(t));
                var tip=At(.312f*Cos(t),.48f+.30f*Noise(i,variant),.308f*Sin(t));
                var mid=Vector3.Lerp(root,tip,.58f);
                a.Rod(root,mid,.014f*scale,.009f*scale,Pine,5);
                var width=P(-Sin(t),0,Cos(t))*(.071f*scale);
                var ridge=Y(.052f*scale);
                Face(a,Vector3.up,mid,tip-width,tip+ridge,tip+width,Mix(Pine,Moss,.61f*Noise(i,4)));
                Face(a,Vector3.down,mid,tip-width,tip+ridge,tip+width,Mix(Pine,Ink,.24f));
            }
        }

        static void Rug(TideArt a,Vector3 p,float rx,float rz,Color field,Color border,bool sun)
        {
            const int sides=52;
            Vector3 At(int i,float r,float h)
            {
                float t=2*PI*i/sides;
                float ripple=1+.012f*Sin(13*t);
                return p+P(r*rx*Cos(t)*ripple,h,r*rz*Sin(t)*ripple);
            }
            for(int i=0;i<sides;i++)
            {
                float left=0;
                for(int j=1;j<=6;j++)
                {
                    float right=j==1?.24f:j==2?.61f:j==3?.76f:j==4?.89f:j==5?.952f:1;
                    Color color=j==1?Mix(field,border,.51f):j==3?border:j==5?Mix(border,Paper,.23f):field;
                    color=Mix(color,sun?Chalk:Ink,(sun?.16f:.08f)*Noise(i,j));
                    float height=j==6?0:.004f;
                    if(left==0)Face(a,Vector3.up,p+Y(height),At(i,right,height),At(i+1,right,height),color);
                    else Face(a,Vector3.up,At(i,left,.004f),At(i,right,height),At(i+1,right,height),
                        At(i+1,left,.004f),color);
                    left=right;
                }
                if(i%4!=0)
                    Face(a,Vector3.up,At(i,.82f,.006f),At(i+1,.84f,.006f),At(i+1,.80f,.006f),
                        Mix(border,Paper,.27f));
            }
        }
    }

    public sealed partial class TideArt
    {
        // Use the existing low-alpha translucent batch for glazing. Panes
        // never stamp shoreline data. The solid sash provides the window shadow.
        internal void LodgePane(Vector3 p,Vector3 q,Vector3 r,Vector3 s,Color color)
        {
            var batch=At((p+q+r+s)*.25f,Kind.Water);
            var n=Vector3.Cross(q-p,s-p).normalized;
            int i=batch.Add(p,n,color);
            batch.Add(q,n,color);
            batch.Add(r,n,color);
            batch.Add(s,n,color);
            batch.Panel(i,i+1,i+2,i+3);
        }
    }
}
