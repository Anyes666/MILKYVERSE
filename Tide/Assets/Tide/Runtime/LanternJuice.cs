using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    internal static class LanternJuice
    {
        static readonly Color Ink = C("25253e"), Indigo = C("283651"), Slate = C("39516a"),
            Night = C("171f38"), Blue = C("356681"), Aqua = C("58b6b9"), Ice = C("acf7e0"),
            Copper = C("ae594e"), Bronze = C("764540"), Gold = C("e2a06b"), Amber = C("ffb652"),
            Wick = C("fff0ac"), Wood = C("583841"), PaleWood = C("80504d"), Plaster = C("e0b9a8"),
            Seam = C("654957"), Brick = C("98515b"), Soot = C("331f31"), Cloth = C("a66358"),
            Braid = C("d49a79"), Carpet = C("4c4559"), Leaf = C("487479"), Red = C("d65865");
        static readonly Color[] Juice = {C("4a9c9f"), C("da7e59"), C("a04b68"), C("d5ad64"), C("646da1")};
        static readonly Vector3 X = Vector3.right, Y = Vector3.up, Z = Vector3.forward;
        const float Side = 7.22f, Rear = 6.06f, Eave = 4.90f, Door = 1.93f, Spring = 3.55f;
        static Vector3 P(float x, float y, float z) => new Vector3(x,y,z);

        internal static void Build(TideArt a, Vector3 o)
        {
            StoneFloor(a,o);
            Shell(a,o);
            Roof(a,o);
            TapCounter(a,o + P(-.55f,0,3.05f));
            Hearth(a,o + P(-.55f,0,5.54f));
            FruitShelves(a,o + P(-4.27f,0,5.46f),0);
            FruitShelves(a,o + P(3.50f,0,5.46f),2);
            for (int row=0; row<4; row++)
            for (int side=-1; side<=1; side+=2)
                BluePendant(a,o + P(side*2.05f,4.61f,-4.36f+row*2.16f),row);
            Lounge(a,o);
        }

        static void Rounded(TideArt a, Vector3 p, Vector3 size, float r, Color c, float yaw=0)
            => Chamfer(a,p,size,r,c,Quaternion.Euler(0,yaw,0));

        static void Chamfer(TideArt a, Vector3 p, Vector3 size, float radius, Color color, Quaternion turn)
        {
            Vector3 half=size*.5f;
            float r=Min(radius,Min(half.x,half.z)*.8f), bevel=Min(r*.42f,half.y*.7f);
            Vector3 Pt(int band, int corner)
            {
                bool cap=band==0 || band==3;
                float x=half.x-(cap?bevel:0), z=half.z-(cap?bevel:0);
                float y=(band<2?-1:1)*(half.y-(cap?0:bevel));
                int k=corner%8;
                float px=(k<2 || k>=6 ? 1 : -1)*(x-(k==1||k==2||k==5||k==6?r:0));
                float pz=(k<4?-1:1)*(z-(k==0||k==3||k==4||k==7?r:0));
                return p+turn*P(px,y,pz);
            }
            for (int k=0; k<8; k++)
            {
                a.Quad(Pt(0,k),Pt(0,k+1),Pt(1,k+1),Pt(1,k),Color.Lerp(color,Ink,.17f));
                a.Quad(Pt(1,k),Pt(1,k+1),Pt(2,k+1),Pt(2,k),color);
                a.Quad(Pt(2,k),Pt(2,k+1),Pt(3,k+1),Pt(3,k),Color.Lerp(color,Gold,.13f));
            }
            for (int k=1; k<7; k++)
            {
                a.Tri(Pt(0,0),Pt(0,k+1),Pt(0,k),color);
                a.Tri(Pt(3,0),Pt(3,k),Pt(3,k+1),color);
            }
        }

        static void Inlay(TideArt a, Vector3 p, Vector3 q, Vector3 normal, float width, Color color)
        {
            Vector3 side=Vector3.Cross(normal,q-p).normalized*(width*.5f);
            a.Quad(p-side,q-side,q+side,p+side,color);
        }

        static void Solid(TideArt a, Vector3 at, Vector3 size, Color c)
        {
            a.Box(at,size,c);
            a.Block(at,size);
        }

        static Color FloorColor(float x, float z, Color tile)
        {
            float spine = x+.55f+.21f*Sin(z*.45f);
            float heat = Exp(-spine*spine/(.53f+.048f*(z+6f)))*(.30f+.43f*InverseLerp(-5,4,z));
            float cool = Exp(-Pow((Abs(x)-2.1f)*.81f,2))*(.34f+.15f*Cos((z+4.36f)*2.91f));
            float nook = .43f*Exp(-.32f*((x-4.55f)*(x-4.55f)+(z+2.74f)*(z+2.74f)));
            return Color.Lerp(Color.Lerp(tile,Blue,cool),Color.Lerp(Copper,Amber,heat),Max(heat,nook));
        }

        static void FloorTile(TideArt a, Vector3 o, float x0, float x1, float z0, float z1, int i, int j)
        {
            float y = .017f+(i*9+j*17)%5*.001f;
            float m = (x0+x1)*.5f;
            var tile = Color.Lerp(C("514653"),C("7b6571"),.46f+.34f*Sin(i*7.19f+j*3.23f));
            Vector3 v0=P(x0,.006f,z0), v1=P(x0,.006f,z1), v2=P(x1,.006f,z1), v3=P(x1,.006f,z0);
            float lip=.027f;
            Vector3 q0=P(x0+lip,y,z0+lip), q1=P(x0+lip,y,z1-lip), q2=P(x1-lip,y,z1-lip), q3=P(x1-lip,y,z0+lip);
            Vector3 l=P(m,y,z0+lip), r=P(m,y,z1-lip);
            void Face(Vector3 p, Vector3 q, Vector3 u, Vector3 v, Color baseColor)
                => a.WashQuad(o+p,o+q,o+u,o+v,FloorColor(p.x,p.z,baseColor),FloorColor(q.x,q.z,baseColor),
                    FloorColor(u.x,u.z,baseColor),FloorColor(v.x,v.z,baseColor));
            Face(v0,v1,q1,q0,Seam);
            Face(v1,v2,q2,q1,Seam);
            Face(v2,v3,q3,q2,Seam);
            Face(v3,v0,q0,q3,Seam);
            Face(q0,q1,r,l,tile);
            Face(l,r,q2,q3,tile);
            if ((i+j)%3 != 0) return;
            float sz=Lerp(z0,z1,.24f), sx=Lerp(x0,x1,.24f), ex=Lerp(x0,x1,.74f);
            var streak = FloorColor(sx,sz,tile);
            streak = Color.Lerp(streak,Abs(m+.55f)<1.05f?Amber:Aqua,.15f);
            a.Quad(o+P(sx,y+.002f,sz),o+P(sx+.11f*(ex-sx),y+.002f,sz+.027f),
                o+P(ex,y+.002f,sz+.014f),o+P(ex-.12f*(ex-sx),y+.002f,sz),streak);
        }

        static void StoneFloor(TideArt a, Vector3 o)
        {
            Solid(a,o-Y*.058f,P(14.82f,.11f,12.38f),Ink);
            for (int j=0; j<23; j++)
            {
                float z=-6.15f+j*.534f;
                float x=-7.29f;
                for (int i=0; i<13 && x<7.25f; i++)
                {
                    float next = i==0 && j%2==1 ? -6.61f : x+1.195f+.17f*Sin(i*1.9f+j*2.64f);
                    next = i==12 || next>7.08f ? 7.29f : next;
                    FloorTile(a,o,x+.009f,next-.009f,z+.012f,z+.521f,i,j);
                    x = next;
                }
            }
            Rounded(a,o+P(0,.011f,-6.19f),P(3.83f,.036f,.24f),.055f,Bronze);
            a.Box(o+P(0,.029f,-6.23f),P(3.74f,.014f,.023f),Gold);
        }

        static Vector3 Bow(float angle, float radius, float spring, float z)
            => P(radius*Cos(angle),spring+.47f*radius*Sin(angle),z);

        static void Doorway(TideArt a, Vector3 o)
        {
            float south=-6.24f, north=-5.88f;
            for (int k=0; k<12; k++)
            {
                float t=k*PI/12, u=(k+1)*PI/12;
                Vector3 b=Bow(t,Door,Spring,south), c=Bow(u,Door,Spring,south);
                Vector3 h0=P(b.x,Eave,south), h1=P(c.x,Eave,south);
                a.Quad(o+b,o+c,o+h1,o+h0,Indigo);
                a.Quad(o+b+Z*.36f,o+h0+Z*.36f,o+h1+Z*.36f,o+c+Z*.36f,Ink);
                a.Quad(o+b,o+b+Z*.36f,o+c+Z*.36f,o+c,Bronze);
                for (int side=-1; side<=1; side+=2)
                {
                    float z = side<0 ? south-.075f : north+.045f;
                    Vector3 lo=Bow(t,Door-.016f,Spring,z), hi=Bow(u,Door-.016f,Spring,z);
                    Vector3 ro=Bow(t,2.18f,Spring+.06f,z), ri=Bow(u,2.18f,Spring+.06f,z);
                    if (side<0) a.Quad(o+lo,o+hi,o+ri,o+ro,k%3==0?Slate:Blue);
                    else a.Quad(o+lo,o+ro,o+ri,o+hi,k%3==0?Slate:Blue);
                    a.Beam(o+ro,o+ri,.062f,.06f,k%3==1?Gold:Copper);
                }
            }
            // Three stepped boxes follow the solid above the arch.
            a.Block(o+P(0,4.68f,-6.06f),P(3.86f,.44f,.36f));
            for (int s=-1; s<=1; s+=2)
            {
                a.Block(o+P(s*1.54f,4.36f,-6.06f),P(.78f,.52f,.36f));
                a.Block(o+P(s*1.78f,3.96f,-6.06f),P(.30f,.38f,.36f));
                a.Block(o+P(s*2.086f,.165f,-6.08f),P(.43f,.33f,.59f));
                Rounded(a,o+P(s*2.04f,1.79f,-6.07f),P(.25f,3.58f,.51f),.07f,Blue);
                a.Box(o+P(s*1.985f,1.90f,-6.324f),P(.034f,3.24f,.026f),Gold);
                Rounded(a,o+P(s*2.086f,.165f,-6.08f),P(.43f,.33f,.59f),.07f,Slate);
                Rounded(a,o+P(s*2.10f,3.55f,-6.08f),P(.36f,.14f,.62f),.049f,Copper);
            }
        }

        // Window glazing is colored solid glass with a real edge and two finished faces.
        static void Window(TideArt a, Vector3 p, float width, float height, float yaw)
        {
            var turn = Quaternion.Euler(0,yaw,0);
            Vector3 At(float x,float y,float z) => p+turn*P(x,y,z);
            Chamfer(a,p,P(width+.22f,.43f,height+.24f),.16f,Indigo,
                turn*Quaternion.Euler(90,0,0));
            Chamfer(a,p,P(width,.474f,height),.128f,Blue,turn*Quaternion.Euler(90,0,0));
            for (int front=-1; front<=1; front+=2)
            {
                float z=front*.249f;
                Vector3 bl=At(-width*.455f,-height*.437f,z), br=At(width*.455f,-height*.437f,z);
                Vector3 tl=At(-width*.455f,height*.437f,z), tr=At(width*.455f,height*.437f,z);
                Color low = front<0?Aqua:Blue;
                if (front<0) a.WashQuad(br,bl,tl,tr,low,Blue,Slate,Aqua);
                else a.WashQuad(bl,br,tr,tl,Blue,low,Aqua,Slate);
                Vector3 facing=turn*Z*front;
                float face=z+front*.009f;
                for (int k=-1; k<=1; k+=2)
                {
                    Inlay(a,At(k*width*.467f,-height*.423f,face),At(k*width*.467f,height*.423f,face),
                        facing,.071f,Gold);
                    Inlay(a,At(-width*.448f,k*height*.441f,face),At(width*.448f,k*height*.441f,face),
                        facing,.071f,Copper);
                    Inlay(a,At(k*width*.175f,-height*.432f,face),At(k*width*.175f,height*.432f,face),
                        facing,.046f,Indigo);
                    Inlay(a,At(-width*.443f,k*height*.23f,face),At(width*.443f,k*height*.23f,face),
                        facing,.045f,Indigo);
                    float x=k*width*.303f, d=front*.012f;
                    Inlay(a,At(x-.055f,height*.03f,z+d),At(x+.135f,height*.17f,z+d),facing,.022f,Ice);
                    Inlay(a,At(x-.055f,-height*.25f,z+d),At(x+.095f,-height*.14f,z+d),facing,.016f,Aqua);
                }
                Vector3 heart=At(0,0,z);
                for (int k=0; k<6; k++)
                {
                    float alpha=k*PI/3, beta=(k+1)*PI/3;
                    Inlay(a,heart+turn*P(.22f*Cos(alpha),.32f*Sin(alpha),front*.018f),
                        heart+turn*P(.22f*Cos(beta),.32f*Sin(beta),front*.018f),facing,.038f,Gold);
                }
                a.Ball(heart+turn*Z*front*.024f,P(.032f,.10f,.032f),Ice,6);
            }
        }

        static void Shell(TideArt a, Vector3 o)
        {
            Doorway(a,o);
            for (int s=-1; s<=1; s+=2)
            {
                float x=s*4.63f, w=5.40f;
                a.Block(o+P(x,Eave*.5f,-Rear),P(w,Eave,.37f));
                a.Box(o+P(x,.678f,-Rear),P(w,1.36f,.37f),Slate);
                a.Box(o+P(x,4.45f,-Rear),P(w,.90f,.37f),Plaster);
                for (int k=-1; k<=1; k+=2)
                    a.Box(o+P(x+k*2.31f,2.68f,-Rear),P(.78f,2.64f,.37f),Plaster);
                Window(a,o+P(x,2.68f,-Rear),3.70f,2.63f,0);
                Rounded(a,o+P(x,1.31f,-6.17f),P(4.02f,.16f,.53f),.069f,Indigo);
                Solid(a,o+P(s*Side,2.45f,0),P(.34f,4.90f,11.78f),s>0?Plaster:Slate);
                a.Box(o+P(s*7.019f,2.32f,0),P(.074f,4.64f,11.76f),s>0?C("966b68"):Indigo);
                a.Box(o+P(s*7.007f,.59f,0),P(.11f,1.16f,11.75f),Wood);
                a.Box(o+P(s*6.951f,1.17f,0),P(.041f,.055f,11.75f),Gold);
                a.Box(o+P(s*7.402f,.42f,0),P(.058f,.83f,11.77f),Blue);
                // Exterior bays and paired interior recess moldings.
                for (int i=0; i<3; i++)
                {
                    float z=-4.14f+i*4.12f;
                    a.Box(o+P(s*7.411f,2.91f,z),P(.076f,3.62f,3.88f),Plaster);
                    Window(a,o+P(s*7.48f,2.71f,z),2.76f,2.11f,90);
                    if (s<0 || i==2) Window(a,o+P(s*6.998f,2.70f,z),2.65f,2.00f,90);
                }
                for (int i=0; i<4; i++)
                {
                    float z=-5.86f+i*3.90f;
                    Rounded(a,o+P(s*7.43f,2.42f,z),P(.42f,4.83f,.30f),.08f,Indigo);
                    Rounded(a,o+P(s*7.44f,.22f,z),P(.61f,.43f,.47f),.07f,Slate);
                    a.Beam(o+P(s*7.67f,.57f,z),o+P(s*7.67f,4.66f,z),.037f,.042f,Copper);
                    Rounded(a,o+P(s*6.97f,2.34f,z),P(.22f,4.69f,.23f),.05f,Wood);
                }
            }
            Solid(a,o+P(0,2.45f,Rear),P(14.45f,4.90f,.36f),Wood);
            a.Box(o+P(0,.55f,6.255f),P(14.62f,1.10f,.07f),Slate);
            a.Box(o+P(0,3.08f,6.255f),P(14.38f,3.94f,.075f),Plaster);
            for (int i=-2; i<=2; i++)
            {
                Window(a,o+P(i*2.70f,3.14f,6.18f),1.86f,1.71f,0);
                a.Box(o+P(i*2.70f,1.12f,6.31f),P(2.05f,.16f,.19f),Gold);
            }
            Solid(a,o+Y*4.84f,P(14.70f,.17f,12.36f),Ink);
            for (int j=0; j<15; j++)
                a.Box(o+P(0,4.727f,-5.70f+j*.82f),P(14.03f,.081f,.776f),
                    Color.Lerp(Night,Wood,.19f+.13f*Sin(j*3.2f)));
            for (int i=0; i<6; i++)
            {
                float z=-5.19f+i*2.075f;
                Rounded(a,o+P(0,4.62f,z),P(14.25f,.28f,.33f),.056f,Ink);
                a.Box(o+P(0,4.475f,z),P(13.91f,.034f,.26f),i%2==0?Blue:Slate);
                for (int side=-1; side<=1; side+=2)
                    a.Beam(o+P(side*6.88f,3.70f,z),o+P(side*6.01f,4.62f,z),.15f,.19f,Indigo);
            }
            for (int s=-1; s<=1; s+=2)
                a.Box(o+P(s*3.75f,4.52f,0),P(.24f,.24f,12.12f),Indigo);
        }

        static float RoofY(float x) => 4.98f+1.75f*(1-Pow(Abs(x)/7.76f,1.43f));

        static void Roof(TideArt a, Vector3 o)
        {
            const float eave=7.76f;
            const float run=6.38f;
            const int courses=14;
            for (int k=0; k<24; k++)
            {
                float x0=-eave+k*(eave/12), x1=-eave+(k+1)*(eave/12);
                Vector3 p=P(x0,RoofY(x0),-run), q=P(x0,RoofY(x0),run);
                Vector3 r=P(x1,RoofY(x1),run), s=P(x1,RoofY(x1),-run);
                a.Quad(o+p,o+q,o+r,o+s,Indigo);
                a.Quad(o+p,o+s,o+P(x1,Eave,-6.20f),o+P(x0,Eave,-6.20f),Slate);
                a.Quad(o+r,o+q,o+P(x0,Eave,6.20f),o+P(x1,Eave,6.20f),Slate);
                for (int edge=-1; edge<=1; edge+=2)
                {
                    float z=edge*6.381f;
                    a.Beam(o+P(x0,RoofY(x0),z),o+P(x1,RoofY(x1),z),.092f,.15f,Ink);
                    a.Beam(o+P(x0,RoofY(x0)-.057f,z+edge*.058f),o+P(x1,RoofY(x1)-.057f,z+edge*.058f),
                        .058f,.051f,k%3==0?Gold:Bronze);
                }
                for (int j=0; j<courses; j++)
                {
                    float z0=-6.30f+j*(12.60f/courses)+(k%2==0 || j==0?0:.21f);
                    float z1=-6.30f+(j+1)*(12.60f/courses)+(k%2==0 || j==courses-1?0:.21f);
                    float u=x0+.020f, v=x1-.020f, m=(u+v)*.5f;
                    Color body=Color.Lerp(Slate,Indigo,.51f+.35f*Sin(k*2.24f+j*3.81f));
                    var a0=o+P(u,RoofY(u)+.023f,z0);
                    var a1=o+P(u,RoofY(u)+.027f,z1-.024f);
                    var mid0=o+P(m,RoofY(m)+.071f,z0+.004f);
                    var mid1=o+P(m,RoofY(m)+.082f,z1-.026f);
                    var a2=o+P(v,RoofY(v)+.025f,z1-.024f);
                    var a3=o+P(v,RoofY(v)+.029f,z0);
                    a.WashQuad(a0,a1,mid1,mid0,Indigo,body,Slate,body);
                    a.WashQuad(mid0,mid1,a2,a3,body,Slate,body,Indigo);
                    a.Tri(mid1,a1,mid1-Y*.043f,Ink);
                    a.Tri(a2,mid1,mid1-Y*.043f,Ink);
                }
            }
            CitrusMedallion(a,o+P(0,5.14f,-6.259f));
            a.Rod(o+P(0,6.77f,-6.41f),o+P(0,6.77f,6.41f),.102f,.102f,Blue,10);
            for (int side=-1; side<=1; side+=2)
            {
                a.Rod(o+P(side*7.71f,4.965f,-6.41f),o+P(side*7.71f,4.965f,6.41f),.077f,.077f,Bronze,8);
                a.Ball(o+P(0,6.80f,side*6.34f),P(.21f,.16f,.125f),Copper,8);
                a.Rod(o+P(0,6.78f,side*6.34f),o+P(0,7.06f,side*6.34f),.082f,.012f,Gold,7);
            }
            a.Rod(o+P(-.60f,6.46f,5.39f),o+P(-.60f,7.52f,5.39f),.24f,.198f,Copper,8);
            a.Rod(o+P(-.60f,7.51f,5.39f),o+P(-.60f,7.56f,5.39f),.29f,.27f,Slate,8);
            a.Rod(o+P(-.60f,7.55f,5.39f),o+P(-.60f,7.65f,5.39f),.22f,.24f,Soot,8);
        }

        static void CitrusMedallion(TideArt a, Vector3 p)
        {
            a.Rod(p+Z*.031f,p-Z*.047f,.345f,.307f,Copper,12);
            a.Rod(p-Z*.046f,p-Z*.061f,.273f,.273f,Blue,12);
            Vector3 face=p-Z*.065f;
            for (int j=0; j<8; j++)
            {
                float t=j*PI*.25f;
                var tip=face+P(.224f*Cos(t),.224f*Sin(t),0);
                var left=face+P(.109f*Cos(t-.29f),.109f*Sin(t-.29f),0);
                var right=face+P(.109f*Cos(t+.29f),.109f*Sin(t+.29f),0);
                a.Tri(face,tip,left,Gold);
                a.Tri(face,right,tip,j%2==0?Amber:Ice);
            }
        }

        // Lathed silhouettes use one continuous skin, with the shoulder and lip
        // shaded by their actual profile. The two short caps close solid fruit glass.
        static void Vessel(TideArt a, Vector3 p, float height, float radius, Color tint, bool flask)
        {
            int sides=flask && radius>=.15f?8:6;
            Vector2[] profile=flask
                ? new[]{new Vector2(.69f,0),new Vector2(.93f,.085f),new Vector2(1,.48f),
                    new Vector2(.33f,.72f),new Vector2(.29f,.92f),new Vector2(.376f,.95f)}
                : new[]{new Vector2(.63f,0),new Vector2(.75f,.07f),new Vector2(1,.88f),
                    new Vector2(1,.97f)};
            Vector3 Point(int k,int j)
            {
                float angle=2*PI*j/sides;
                return p+P(radius*profile[k].x*Cos(angle),height*profile[k].y,-radius*profile[k].x*Sin(angle));
            }
            for (int j=0; j<sides; j++)
            {
                float facet=j==1?.51f:j==4?.12f:.31f;
                Color high=Color.Lerp(tint,Ice,facet);
                Color low=Color.Lerp(tint,Ink,.44f);
                for (int k=0; k<profile.Length-1; k++)
                    a.WashQuad(Point(k,j),Point(k,j+1),Point(k+1,j+1),Point(k+1,j),
                        k<2?low:tint,k<2?low:tint,k==1||k>=3?high:tint,k==1||k>=3?high:tint);
                a.Tri(p,Point(0,j+1),Point(0,j),low);
                int lip=profile.Length-1;
                a.Tri(p+Y*height*profile[lip].y,Point(lip,j),Point(lip,j+1),flask?Wood:tint);
            }
            if (flask)
            {
                a.Rod(p+Y*(height*.914f),p+Y*height,radius*.31f,radius*.29f,Gold,6);
                return;
            }
            a.Rod(p+Y*(height*.915f),p+Y*height,radius*1.008f,radius*1.011f,Color.Lerp(tint,Ice,.57f),8);
        }

        static void Fruit(TideArt a, Vector3 p, float r, Color color)
        {
            a.Ball(p+Y*r,P(r,r*.89f,r*.96f),color,7);
            a.Rod(p+Y*(r*1.76f),p+P(r*.22f,r*2.19f,0),r*.13f,r*.087f,Wood,5);
            a.Ball(p+P(r*.46f,r*1.89f,r*.24f),P(r*.41f,r*.12f,r*.26f),Leaf,5);
        }

        static void TapCounter(TideArt a, Vector3 p)
        {
            a.Block(p+Y*.60f,P(9.52f,1.20f,1.37f));
            Rounded(a,p+Y*.128f,P(9.24f,.248f,1.12f),.15f,Ink);
            Rounded(a,p+Y*.603f,P(9.28f,.97f,1.19f),.23f,Bronze);
            Rounded(a,p+Y*1.083f,P(9.55f,.179f,1.39f),.17f,Copper);
            Rounded(a,p+Y*1.181f,P(9.51f,.055f,1.34f),.15f,Blue);
            for (int s=-1; s<=1; s+=2)
            {
                a.Rod(p+P(-4.61f,1.141f,s*.663f),p+P(4.61f,1.141f,s*.663f),.026f,.026f,Gold,8);
                a.Rod(p+P(-4.49f,.259f,s*.568f),p+P(4.49f,.259f,s*.568f),.035f,.035f,Copper,8);
                for (int i=-3; i<=3; i++)
                {
                    float x=i*1.29f;
                    Vector3 c=p+P(x,.65f,s*.581f);
                    Quaternion orient=Quaternion.Euler(90,0,0);
                    Chamfer(a,c,P(1.18f,.11f,.696f),.114f,Gold,orient);
                    Chamfer(a,c+Z*(s*.063f),P(1.115f,.079f,.631f),.106f,
                        Color.Lerp(Blue,Aqua,.28f+.19f*Cos(i*1.8f)),orient);
                    for (int k=-1; k<=1; k+=2)
                    {
                        Inlay(a,c+P(k*.336f,-.207f,s*.107f),c+P(k*.24f,.030f,s*.107f),Z*s,.018f,Ice);
                        Inlay(a,c+P(k*.24f,.030f,s*.107f),c+P(k*.035f,.176f,s*.107f),Z*s,.019f,Aqua);
                    }
                    a.Ball(c+P(0,.195f,s*.108f),P(.036f,.052f,.019f),Ice,6);
                }
            }
            for (int s=-1; s<=1; s+=2)
            {
                Rounded(a,p+P(s*4.57f,.595f,0),P(.15f,.77f,1.014f),.067f,Wood);
                a.Beam(p+P(s*4.656f,.31f,-.32f),p+P(s*4.656f,.85f,.32f),.045f,.044f,Gold);
            }
            float[] stools={-3.80f,-2.37f,2.02f,3.47f};
            foreach (float x in stools) Stool(a,p+P(x,0,-1.01f));

            // The central flight of fruit drinks is visible and reachable from the aisle.
            Vector3 flight=p+P(0,1.211f,-.46f);
            Rounded(a,flight,P(1.04f,.041f,.363f),.075f,Slate);
            for (int i=-1; i<=1; i++)
            {
                Vector3 glass=flight+P(i*.293f,.022f,0);
                Vessel(a,glass,.265f,.086f,Juice[i+1],false);
                a.Rod(glass+P(.024f,.181f,0),glass+P(.051f,.344f,-.021f),.013f,.011f,Ice,5);
                a.Ball(glass+P(-.071f,.230f,-.054f),P(.051f,.042f,.024f),i==1?Red:Amber,6);
            }
            for (int side=-1; side<=1; side+=2)
            {
                Vector3 tray=p+P(side*3.63f,1.216f,.10f);
                Rounded(a,tray,P(.98f,.059f,.77f),.16f,Wood);
                a.Rod(tray+Y*.037f,tray+Y*.126f,.348f,.378f,Copper,12);
                for (int j=0; j<5; j++)
                {
                    float theta=2*PI*j/5;
                    Fruit(a,tray+P(.206f*Cos(theta),.12f,.183f*Sin(theta)),.094f,j%2==0?Amber:Red);
                }
                Vessel(a,p+P(side*2.62f,1.22f,.287f),.58f,.166f,side<0?Aqua:Red,true);
            }
            Vector3 stand=p+P(1.44f,1.217f,.08f);
            a.Rod(stand,stand+Y*.08f,.24f,.20f,Gold,10);
            a.Rod(stand+Y*.08f,stand+Y*.59f,.105f,.075f,Copper,10);
            for (int i=-1; i<=1; i++)
            {
                Vector3 hook=stand+P(i*.22f,.52f,0);
                a.Rod(stand+Y*.51f,hook-Z*.21f,.036f,.031f,Gold,6);
                a.Rod(hook-Z*.21f,hook+P(0,-.12f,-.24f),.034f,.034f,Bronze,6);
                a.Ball(hook+P(0,.064f,0),P(.07f,.103f,.069f),Blue,7);
            }
        }

        static void Stool(TideArt a, Vector3 p)
        {
            a.Block(p+Y*.475f,P(.65f,.95f,.65f));
            a.Rod(p+Y*.789f,p+Y*.886f,.302f,.323f,Wood,12);
            a.Rod(p+Y*.875f,p+Y*.925f,.323f,.295f,Copper,12);
            a.Rod(p+Y*.925f,p+Y*.947f,.273f,.256f,Cloth,12);
            for (int side=-1; side<=1; side+=2)
            for (int direction=-1; direction<=1; direction+=2)
            {
                Vector3 foot=p+P(side*.222f,.032f,direction*.233f);
                Vector3 stem=p+P(side*.157f,.809f,direction*.157f);
                a.Rod(foot,stem,.054f,.064f,Wood,6);
                a.Rod(foot-Y*.015f,foot+Y*.045f,.061f,.055f,Gold,6);
            }
            for (int side=-1; side<=1; side+=2)
            {
                a.Rod(p+P(side*.199f,.297f,-.199f),p+P(side*.199f,.297f,.199f),.023f,.023f,Bronze,6);
                a.Rod(p+P(-.199f,.319f,side*.199f),p+P(.199f,.319f,side*.199f),.022f,.022f,Copper,6);
            }
        }

        static void FruitShelves(TideArt a, Vector3 p, int offset)
        {
            a.Block(p+Y*1.92f,P(3.43f,3.84f,.87f));
            Rounded(a,p+Y*.48f,P(3.42f,.93f,.84f),.11f,Wood);
            a.Box(p+P(0,2.18f,.32f),P(3.37f,3.33f,.17f),Soot);
            for (int s=-1; s<=1; s+=2)
            {
                Rounded(a,p+P(s*1.62f,1.98f,0),P(.19f,3.82f,.84f),.066f,PaleWood);
                a.Rod(p+P(s*1.61f,1.07f,-.423f),p+P(s*1.61f,3.71f,-.423f),.023f,.023f,Gold,6);
            }
            for (int row=0; row<4; row++)
            {
                float y=.96f+row*.72f;
                Rounded(a,p+Y*y,P(3.39f,.102f,.80f),.086f,PaleWood);
                a.Box(p+P(0,y-.024f,-.403f),P(3.15f,.025f,.026f),Gold);
                for (int j=0; j<7; j++)
                {
                    int k=(j+row*2+offset)%Juice.Length;
                    float x=(j-3f)*.428f+.027f*Sin(j*4.4f+row);
                    float z=.052f*Cos(row*3.2f+j*2.11f);
                    var foot=p+P(x,y+.053f,z);
                    Vessel(a,foot,.35f+.056f*((j*7+row+offset)%5),.098f+.014f*((j+row)%4),Juice[k],true);
                    if ((j+row)%3==0)
                        a.Ball(foot+P(.017f,.151f,-.094f),P(.034f,.051f,.019f),Gold,5);
                }
            }
            Rounded(a,p+Y*3.78f,P(3.61f,.179f,.89f),.087f,Wood);
            for (int j=-1; j<=1; j++)
            {
                Vector3 q=p+P(j*1.038f,.49f,-.421f);
                a.Joinery(q,P(.93f,.123f,.588f),.089f,Copper,Quaternion.Euler(90,0,0));
                a.Rod(q+P(-.12f,.089f,-.075f),q+P(.12f,.089f,-.075f),.027f,.027f,Gold,7);
            }
        }

        static void Hearth(TideArt a, Vector3 p)
        {
            a.Block(p+P(0,.95f,-.09f),P(2.74f,1.90f,1.47f));
            a.Block(p+P(0,2.44f,.09f),P(2.50f,1.12f,1.08f));
            a.Block(p+P(0,3.49f,.13f),P(1.47f,1.01f,.95f));
            Rounded(a,p+P(0,.26f,-.06f),P(2.66f,.49f,1.42f),.14f,Soot);
            Rounded(a,p+P(0,.524f,-.22f),P(2.78f,.145f,1.25f),.124f,Copper);
            a.Box(p+P(0,1.14f,-.14f),P(1.82f,1.31f,.16f),Soot);
            a.Box(p+P(0,1.63f,.31f),P(2.53f,2.21f,.42f),Soot);
            for (int side=-1; side<=1; side+=2)
            for (int row=0; row<6; row++)
            {
                float x=side*(1.008f+.056f*Cos(row*2.71f));
                var stone=p+P(x,.647f+row*.207f,-.387f);
                Rounded(a,stone,P(.57f+.07f*(row%2),.197f,.88f),.061f,row%3==0?Copper:Brick);
                a.Box(stone+P(0,.076f,-.444f),P(.43f,.022f,.024f),Bronze);
            }
            for (int i=0; i<10; i++)
            {
                float theta0=i*PI/10, theta1=(i+1)*PI/10;
                Vector3 Arc(float ang,float r,float z)
                    => p+P(r*Cos(ang),1.62f+r*.62f*Sin(ang),z);
                Vector3 l=Arc(theta0,.75f,-.856f), r=Arc(theta1,.75f,-.856f);
                Vector3 u=Arc(theta1,1.08f,-.824f), v=Arc(theta0,1.08f,-.824f);
                a.Quad(l,r,u,v,i%3==0?Gold:Copper);
                a.Quad(l,l+Z*.638f,r+Z*.638f,r,Brick);
                a.Beam(v,u,.046f,.046f,i%3==0?Gold:Bronze);
            }
            Rounded(a,p+P(0,2.355f,-.184f),P(2.70f,.22f,1.28f),.13f,Wood);
            a.Beam(p+P(-1.26f,2.329f,-.825f),p+P(1.26f,2.329f,-.825f),.038f,.029f,Gold);
            a.Rod(p+P(0,2.45f,.065f),p+P(0,3.22f,.065f),.69f,.40f,Brick,10);
            a.Rod(p+P(0,3.20f,.065f),p+P(0,4.68f,.065f),.40f,.38f,Soot,10);
            for (int i=0; i<3; i++)
                a.Rod(p+P(0,3.22f+i*.46f,.065f),p+P(0,3.27f+i*.46f,.065f),.418f,.421f,Copper,10);

            a.Rod(p+P(-.62f,.65f,-.51f),p+P(.61f,.69f,-.39f),.102f,.082f,Bronze,7);
            a.Rod(p+P(.53f,.65f,-.62f),p+P(-.43f,.73f,-.34f),.072f,.091f,Wood,7);
            a.HearthFire(p+P(0,.78f,-.523f),Vector3.back,P(1.25f,1.20f,.42f));
            a.Glow(p+P(0,1.06f,-.89f),.53f,C("ff883366"));
            a.Glow(p+P(0,.95f,-.82f),.294f,C("ffd177ba"));
        }

        static void BluePendant(TideArt a, Vector3 p, int row)
        {
            float drop=.37f+.079f*(row%2);
            Vector3 top=p-Y*drop, basePin=top-Y*.467f;
            a.Rod(p,p+Y*.089f,.102f,.074f,Ink,8);
            a.Rod(top,p,.039f,.022f,Copper,6);
            a.Rod(top,top+Y*.095f,.113f,.064f,Gold,8);
            a.Rod(basePin,basePin+Y*.091f,.056f,.102f,Bronze,8);
            a.Ball(top-Y*.224f,P(.143f,.215f,.143f),Blue,10);
            a.Ball(top+P(0,-.227f,-.093f),P(.071f,.156f,.058f),Ice,8);
            for (int i=0; i<6; i++)
            {
                float angle=2*PI*i/6;
                Vector3 ray=P(Cos(angle),0,Sin(angle));
                Vector3 edge=top-Y*.194f+ray*.168f;
                a.Beam(top+ray*.088f,edge,.029f,.028f,Copper);
                a.Beam(edge,basePin+Y*.05f+ray*.073f,.031f,.03f,i%2==0?Gold:Bronze);
            }
            a.Glow(top-Y*.231f,.237f,C("51cdef51"));
        }

        static void Rug(TideArt a, Vector3 p)
        {
            Rounded(a,p,P(4.80f,.038f,4.54f),.24f,Carpet);
            for (int s=-1; s<=1; s+=2)
            {
                a.Box(p+P(s*2.24f,.023f,0),P(.06f,.009f,4.18f),Braid);
                a.Box(p+P(0,.023f,s*2.10f),P(4.49f,.009f,.061f),Braid);
                for (int j=-12; j<=12; j++)
                {
                    Vector3 tuck=p+P(j*.172f,.024f,s*2.279f);
                    a.Quad(tuck+P(-.019f,0,-.056f),tuck+P(-.019f,0,.056f),
                        tuck+P(.019f,0,.056f),tuck+P(.019f,0,-.056f),j%3==0?Amber:Braid);
                }
            }
            for (int i=-3; i<=3; i++)
            for (int j=-3; j<=3; j++)
            {
                var q=p+P(i*.58f,.026f,j*.568f);
                a.Quad(q-X*.225f,q+Z*.135f,q+X*.225f,q-Z*.135f,(i+j)%2==0?Slate:Wood);
                a.Quad(q-X*.112f+Y*.002f,q+Z*.066f+Y*.002f,q+X*.112f+Y*.002f,
                    q-Z*.066f+Y*.002f,(i+j)%2==0?Copper:Braid);
            }
        }

        static void Sofa(TideArt a, Vector3 p)
        {
            a.Block(p+P(.008f,.315f,0),P(1.46f,.63f,3.03f));
            a.Block(p+P(.48f,1.08f,0),P(.47f,.90f,2.99f));
            for (int s=-1; s<=1; s+=2)
            {
                a.Block(p+P(-.02f,.72f,s*1.32f),P(1.35f,.41f,.40f));
                for (int d=-1; d<=1; d+=2)
                    a.Rod(p+P(d*.47f,.057f,s*1.24f),p+P(d*.44f,.227f,s*1.22f),.052f,.075f,Wood,6);
            }
            Rounded(a,p+P(0,.331f,0),P(1.46f,.40f,3.02f),.201f,Wood);
            a.Joinery(p+P(.473f,.92f,0),P(.471f,1.23f,2.99f),.221f,Cloth,Quaternion.identity);
            Rounded(a,p+P(.498f,1.485f,0),P(.401f,.093f,2.77f),.055f,Braid);
            for (int s=-1; s<=1; s+=2)
            {
                float z=s*1.312f;
                a.Joinery(p+P(-.065f,.703f,z),P(1.35f,.485f,.413f),.173f,Cloth,Quaternion.identity);
                Rounded(a,p+P(-.078f,.910f,z),P(1.24f,.082f,.297f),.087f,Braid);
                a.Joinery(p+P(.251f,1.02f,s*.613f),P(.364f,.776f,1.17f),.175f,
                    s<0?C("b97767"):Cloth,Quaternion.Euler(0,0,-10));
                a.Joinery(p+P(-.216f,.588f,s*.614f),P(.923f,.234f,1.15f),.124f,C("ba7867"),Quaternion.identity);
                a.Beam(p+P(-.645f,.578f,s*.18f),p+P(-.645f,.578f,s*1.055f),.024f,.024f,Braid);
                a.Joinery(p+P(.071f,.902f,s*.82f),P(.21f,.532f,.548f),.10f,s<0?Blue:Carpet,
                    Quaternion.Euler(s*13,0,-17));
                Vector3 flower=p+P(-.035f,.922f,s*.82f);
                for (int j=0; j<4; j++)
                {
                    float t=j*PI*.5f;
                    a.Ball(flower+P(0,.079f*Cos(t),.079f*Sin(t)),P(.019f,.042f,.042f),Braid,5);
                }
                a.Ball(flower-X*.015f,P(.025f,.033f,.036f),Gold,5);
            }
        }

        static void LampShade(TideArt a, Vector3 p, float scale)
        {
            Vector2[] shape={new Vector2(.308f,0),new Vector2(.29f,.06f),new Vector2(.173f,.23f),
                new Vector2(.095f,.274f),new Vector2(.069f,.306f)};
            Vector3 Pt(int j,int k)
            {
                float theta=k*PI/5;
                return p+scale*P(shape[j].x*Cos(theta),shape[j].y,-shape[j].x*Sin(theta));
            }
            for (int k=0; k<10; k++)
            {
                for (int j=0; j<shape.Length-1; j++)
                    a.WashQuad(Pt(j,k),Pt(j,k+1),Pt(j+1,k+1),Pt(j+1,k),
                        j==0?Gold:Copper,j==0?Gold:Copper,Bronze,j==1?Copper:Bronze);
                Vector3 lp=Pt(0,k), lq=Pt(0,k+1);
                a.Tri(p+Y*(scale*.073f),lq,lp,Wick);
            }
            a.Rod(p-Y*(scale*.015f),p+Y*(scale*.032f),.313f*scale,.316f*scale,Gold,12);
            a.Ball(p-Y*(scale*.037f),scale*P(.119f,.063f,.119f),Wick,8);
            a.Rod(p+Y*(scale*.28f),p+Y*(scale*.347f),.079f*scale,.064f*scale,Gold,8);
            a.Glow(p-Y*(.051f*scale),.305f*scale,C("ffd18478"));
        }

        static void WallPrint(TideArt a, Vector3 p, int kind)
        {
            var rot=Quaternion.Euler(0,-90,0)*Quaternion.Euler(90,0,0);
            a.Joinery(p,P(1.22f,.087f,1.49f),.066f,Wood,rot);
            a.Joinery(p-X*.052f,P(1.125f,.045f,1.397f),.055f,Gold,rot);
            a.Joinery(p-X*.077f,P(1.037f,.029f,1.306f),.049f,
                kind==0?Blue:kind==1?Carpet:Brick,rot);
            Vector3 q=p-X*.096f;
            for (int i=0; i<7; i++)
            {
                float angle=(i+kind*.24f)*2*PI/7;
                Vector3 tip=q+P(0,.53f*Cos(angle),.43f*Sin(angle));
                Vector3 left=q+P(0,.25f*Cos(angle-.53f),.23f*Sin(angle-.53f));
                Vector3 right=q+P(0,.25f*Cos(angle+.53f),.23f*Sin(angle+.53f));
                a.Tri(q,tip,left,i%2==0?Copper:Gold);
                a.Tri(q,right,tip,i%2==0?Braid:Amber);
                a.Rod(tip+X*.004f,tip-X*.027f,.024f,.025f,Ice,5);
            }
            a.Rod(q,q-X*.034f,.118f,.097f,kind==1?Aqua:Amber,9);
        }

        static void Cabinet(TideArt a,Vector3 p)
        {
            a.Block(p+Y*.48f,P(.88f,.96f,1.69f));
            Rounded(a,p+Y*.15f,P(.80f,.23f,1.57f),.083f,Ink);
            Rounded(a,p+Y*.51f,P(.82f,.74f,1.65f),.10f,Wood);
            Rounded(a,p+Y*.925f,P(.92f,.105f,1.74f),.077f,PaleWood);
            for (int i=-1; i<=1; i++)
            {
                Vector3 panel=p+P(-.422f,.516f,i*.521f);
                a.Joinery(panel,P(.465f,.078f,.592f),.079f,Blue,Quaternion.Euler(0,90,0)*Quaternion.Euler(90,0,0));
                a.Rod(panel+P(-.053f,.105f,-.126f),panel+P(-.053f,.105f,.126f),.032f,.032f,Gold,7);
            }
            for (int i=0; i<5; i++)
                Rounded(a,p+P(.041f,.999f+i*.044f,.309f),P(.43f,.043f,.462f-i*.022f),.048f,
                    Juice[(i+2)%Juice.Length],i%2==0?10:-4);
            Vessel(a,p+P(0,.981f,-.432f),.406f,.128f,Leaf,true);
        }

        static void Lounge(TideArt a, Vector3 o)
        {
            Color WallLight(float y,float z)
            {
                float pool = Exp(-.96f*(Pow(y-2.30f,2)+Pow(z+4.18f,2)));
                float spill = .28f*Exp(-.49f*(Pow(y-1.63f,2)+Pow(z+2.24f,2)));
                float edge = InverseLerp(1.19f,1.53f,y)*InverseLerp(4.63f,4.12f,y)
                    *InverseLerp(-5.72f,-5.47f,z)*InverseLerp(.18f,-.08f,z);
                return Color.Lerp(C("966b68"),Amber,edge*(.49f*pool+spill));
            }
            for (int i=0; i<12; i++)
            for (int j=0; j<12; j++)
            {
                float y=1.19f+i*(3.44f/12), h=y+3.44f/12;
                float z=-5.72f+j*(5.90f/12), k=z+5.90f/12;
                a.WashQuad(o+P(6.979f,y,z),o+P(6.979f,y,k),o+P(6.979f,h,k),o+P(6.979f,h,z),
                    WallLight(y,z),WallLight(y,k),WallLight(h,k),WallLight(h,z));
            }
            Rug(a,o+P(4.561f,.038f,-2.81f));
            Sofa(a,o+P(5.49f,0,-2.68f));
            for (int i=0; i<3; i++)
                WallPrint(a,o+P(6.912f,2.63f,-4.23f+i*1.38f),i);
            Cabinet(a,o+P(6.46f,0,.41f));

            Vector3 table=o+P(3.25f,0,-2.23f);
            a.Block(table+Y*.415f,P(1.13f,.83f,1.34f));
            Rounded(a,table+Y*.745f,P(1.13f,.13f,1.34f),.195f,Wood,0);
            Rounded(a,table+Y*.807f,P(1.105f,.046f,1.305f),.172f,PaleWood);
            for (int s=-1; s<=1; s+=2)
            for (int d=-1; d<=1; d+=2)
                a.Rod(table+P(s*.423f,.068f,d*.48f),table+P(s*.372f,.724f,d*.43f),
                    .053f,.070f,Wood,7);
            a.Rod(table+Y*.823f,table+Y*.878f,.134f,.112f,Copper,9);
            a.Rod(table+Y*.876f,table+Y*1.297f,.038f,.021f,Gold,7);
            LampShade(a,table+Y*1.27f,.73f);
            Vessel(a,table+P(-.26f,.831f,.312f),.194f,.071f,Aqua,false);
            Vessel(a,table+P(.28f,.831f,-.321f),.156f,.067f,Juice[1],false);
            Rounded(a,table+P(.197f,.852f,.314f),P(.307f,.041f,.26f),.036f,Gold,12);
            a.Beam(table+P(.108f,.879f,.214f),table+P(.223f,.879f,.396f),.026f,.023f,Red);

            Vector3 pedestal=o+P(5.91f,0,-4.67f);
            Vector3 lamp=o+P(6.47f,2.46f,-4.18f);
            a.Block(pedestal+Y*.31f,P(.45f,.62f,.45f));
            a.Rod(pedestal+Y*.039f,pedestal+Y*.142f,.226f,.186f,Copper,12);
            a.Rod(pedestal+Y*.142f,pedestal+Y*.35f,.117f,.052f,Gold,10);
            a.Rod(pedestal+Y*.35f,pedestal+Y*2.78f,.05f,.039f,Bronze,8);
            a.Rod(pedestal+Y*2.78f,pedestal+P(.30f,2.87f,.255f),.045f,.038f,Gold,8);
            a.Rod(pedestal+P(.30f,2.87f,.255f),lamp+Y*.316f,.037f,.033f,Copper,8);
            LampShade(a,lamp,1.02f);
        }
    }
}
