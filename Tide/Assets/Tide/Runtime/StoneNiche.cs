using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    // World 026. Local +X opens onto the terrace, +Y is the spring of the vault.
    internal static class StoneNiche
    {
        const float Tau = 2 * PI, Spring = 3.10f;
        static readonly Vector3 X = Vector3.right, Y = Vector3.up, Z = Vector3.forward;
        static readonly Color deep = C("233750"), lapis = C("344d66"), stone = C("517086"),
            ash = C("7592a2"), pewter = C("a9c4c9"), bronze = C("9b6642"), gilt = C("e5ae64"),
            light = C("ffe2a2"), teal = C("477e8a"), silk = C("b6dadd"), pearl = C("e5f5ef"),
            indigo = C("28485f"), shadow = C("18283f"), wax = C("ffe3b4"), fire = C("fff3cc"),
            ember = C("ffac59e0"), gleam = C("ffdf98c8");
        static Vector3 V(float x,float y,float z) => new Vector3(x,y,z);
        static Color Mix(Color a,Color b,float t) => Color.Lerp(a,b,t);

        internal static void Build(TideArt a,Vector3 o)
        {
            Vault(a,o);
            Crown(a,o + V(-.69f,0,0));
            Couch(a,o);
            for (int s = -1; s <= 1; s += 2)
            {
                Drape(a,o,s);
                Candles(a,o,s);
                Stardust(a,o,s);
            }

            // Layer 9 only. The terrace owns the walk surface. Keep x > .60,
            // |z| < 1.31 free up to 3.55, including on the approach to the bed.
            a.Block(o + V(-.61f,1.79f,0),V(2.42f,3.58f,4.78f));
            for (int s = -1; s <= 1; s += 2)
            {
                a.Block(o + V(1.17f,1.79f,2.095f*s),V(1.34f,3.58f,1.03f));
                a.Block(o + V(.67f,.84f,1.60f*s),V(.50f,1.68f,.58f));
            }
            a.Block(o + V(0,4.48f,0),V(3.64f,1.86f,4.62f));
        }

        static Vector3 Arc(Vector3 o,float x,float t,float r)
            => o + V(x,Spring + (2.04f+r)*Sin(t),(2.00f+r)*Cos(t));

        // A continuous shell, individual tapered stones and an inset gold fillet
        // use the same spring line. The lip has its own chamfer and cut ends.
        static void Band(TideArt a,Vector3 o,float back,float front,float ri,float ro,
            int count,Color paint,bool cut = false)
        {
            for (int i = 0; i < count; ++i)
            {
                float t0 = PI*i/count, t1 = PI*(i+1)/count;
                bool key = cut && i == count/2;
                float x = front + (key ? .054f : 0);
                float l = ri - (key ? .13f : 0), r = ro + (key ? .038f : 0);
                Color c = cut ? (key ? pewter : Mix(paint,ash,.12f*((7*i)%5))) : paint;
                Vector3 p = Arc(o,x,t0,l), q = Arc(o,x,t1,l), u = Arc(o,x,t1,r), v = Arc(o,x,t0,r);
                Vector3 d = X*(back-x);
                a.Quad(p,p+d,q+d,q,Mix(c,deep,.31f));
                a.Quad(v,u,u+d,v+d,c);
                a.Quad(p+d,v+d,u+d,q+d,Mix(c,lapis,.18f));
                if (!cut) { a.Quad(p,q,u,v,c); continue; }
                a.Quad(p,v,v+d,p+d,lapis);
                a.Quad(q,q+d,u+d,u,lapis);
                Vector3 b0 = Arc(o,x+.049f,t0+.009f,l+.038f), b1 = Arc(o,x+.049f,t1-.009f,l+.038f);
                Vector3 b2 = Arc(o,x+.049f,t1-.009f,r-.038f), b3 = Arc(o,x+.049f,t0+.009f,r-.038f);
                a.Quad(p,q,b1,b0,stone);
                a.Quad(q,u,b2,b1,ash);
                a.Quad(u,v,b3,b2,pewter);
                a.Quad(v,p,b0,b3,stone);
                a.WashQuad(b0,b1,b2,b3,c,c,Mix(c,pewter,.21f),Mix(c,pewter,.21f));
            }
        }

        static void Vault(TideArt a,Vector3 o)
        {
            Band(a,o,-1.82f,1.47f,.165f,.47f,24,lapis);
            Band(a,o,1.32f,1.69f,-.12f,.54f,21,stone,true);
            Band(a,o,1.38f,1.74f,-.164f,-.112f,24,gilt);
            Band(a,o,1.64f,1.75f,.43f,.462f,24,bronze);
            Band(a,o,-1.63f,-1.32f,-.09f,.19f,21,stone,true);
            Band(a,o,-.10f,.06f,.045f,.20f,24,stone);
            Band(a,o,-.045f,.01f,.017f,.059f,24,bronze);
            a.Box(o+V(-1.725f,Spring/2,0),V(.19f,Spring,4.77f),deep);
            for (int i = 0; i < 24; ++i)
            {
                float t = i*PI/24, u = (i+1)*PI/24;
                a.Tri(o+V(-1.63f,Spring,0),Arc(o,-1.63f,u,.24f),Arc(o,-1.63f,t,.24f),deep);
                a.Tri(o+V(-1.82f,Spring,0),Arc(o,-1.82f,t,.165f),Arc(o,-1.82f,u,.165f),lapis);
            }
            for (int s = -1; s <= 1; s += 2)
            {
                a.Box(o+V(-.16f,Spring/2,2.315f*s),V(3.28f,Spring,.38f),lapis);
                for (int j = 0; j < 5; ++j)
                for (int k = 0; k < 3; ++k)
                {
                    float x = -1.59f + k*.98f, offset = (j%2)*.21f;
                    float lo = x + (k == 0 ? 0 : offset), hi = x+.98f + (k == 2 ? 0 : offset);
                    a.Box(o+V((lo+hi)/2,.31f+j*.62f,2.15f*s),V(hi-lo-.014f,.605f,.11f),
                        Mix(lapis,stone,.11f*((j*7+k)%5)));
                }
                a.Box(o+V(-.10f,.21f,2.12f*s),V(3.15f,.42f,.34f),stone);
                a.Box(o+V(-.10f,.44f,2.12f*s),V(3.15f,.055f,.40f),ash);
                a.Box(o+V(-.10f,3.035f,2.12f*s),V(3.15f,.13f,.39f),ash);
                Pier(a,o+V(1.40f,0,2.17f*s),s,true);
                Pier(a,o+V(-1.33f,0,2.14f*s),s,false);
                a.Box(o+V(-.02f,1.74f,2.11f*s),V(.23f,2.70f,.28f),stone);
                a.Box(o+V(-.02f,1.74f,1.966f*s),V(.045f,2.70f,.025f),bronze);
            }
            Star(a,o+V(1.818f,5.28f,0),.191f,.038f);
        }

        static void Pier(TideArt a,Vector3 p,int s,bool front)
        {
            a.Box(p+Y*.115f,V(.82f,.23f,.84f),stone);
            void Ring(float y,float h,float r,float q,Color c)
                => a.Rod(p+Y*y,p+Y*(y+h),r,q,c,10);
            Ring(.23f,.18f,.411f,.324f,ash);
            Ring(.41f,.07f,.337f,.337f,gilt);
            Ring(.48f,.20f,.321f,.251f,stone);
            Ring(.68f,1.96f,.251f,.215f,ash);
            Ring(2.64f,.072f,.25f,.25f,gilt);
            Ring(2.712f,.223f,.242f,.391f,stone);
            a.Box(p+Y*3.0175f,V(.83f,.165f,.84f),ash);
            for (int k = -2; k <= 2; ++k)
            {
                float t = k*Tau/10;
                var dir = V(Cos(t),0,Sin(t));
                a.Rod(p+Y*.62f+dir*.249f,p+Y*2.66f+dir*.214f,.035f,.024f,pewter,5);
            }
            if (!front) return;
            var jewel = p+V(.261f,1.83f,-s*.055f);
            Star(a,jewel,.15f,.047f);
            a.Rod(jewel+Y*.14f,jewel+Y*.79f-X*.018f,.012f,.011f,gilt,5);
            a.Rod(jewel-Y*.14f,jewel-Y*.46f,.011f,.002f,bronze,5);
        }

        static Vector3 Radial(float t) => V(Cos(t),0,Sin(t));

        static void Crown(TideArt a,Vector3 p)
        {
            // Turned bronze canopy, with a scalloped openwork skirt below the rim.
            a.Rod(p+Y*4.81f,p+Y*5.38f,.046f,.046f,bronze,8);
            a.Rod(p+Y*4.78f,p+Y*4.99f,.15f,.037f,gilt,10);
            a.Rod(p+Y*4.21f,p+Y*4.25f,.835f,.835f,bronze,24);
            void Turn(float h,float r,float k,float q,Color c,Color f)
            {
                for (int i = 0; i < 24; ++i)
                {
                    Vector3 l = Radial(Tau*i/24), b = Radial(Tau*(i+1)/24);
                    a.WashQuad(p+Y*h+l*r,p+Y*k+l*q,p+Y*k+b*q,p+Y*h+b*r,c,f,f,c);
                }
            }
            Turn(4.24f,.835f,4.31f,.889f,gilt,light);
            Turn(4.31f,.889f,4.46f,.836f,bronze,teal);
            Turn(4.46f,.836f,4.50f,.855f,gilt,light);
            Turn(4.50f,.855f,4.67f,.59f,stone,teal);
            Turn(4.67f,.59f,4.85f,.106f,teal,pewter);
            for (int i = 0; i < 12; ++i)
            {
                var d = Radial(i*Tau/12);
                a.Rod(p+d*.856f+Y*4.50f,p+d*.59f+Y*4.68f,.018f,.023f,gilt,5);
                a.Rod(p+d*.59f+Y*4.68f,p+d*.08f+Y*4.86f,.023f,.012f,gilt,5);
                for (int k = 0; k < 4; ++k)
                {
                    Vector3 Lace(int j) => p + Radial((i+j*.25f)*Tau/12)*.847f
                        + Y*(4.03f+.226f*Sin(j*PI/4));
                    a.Rod(Lace(k),Lace(k+1),.018f,.018f,gilt,5);
                }
                a.Rod(p+d*.847f+Y*4.03f,p+d*.847f+Y*4.28f,.019f,.026f,bronze,5);
                a.Rod(p+d*.847f+Y*4.05f,p+d*.847f+Y*3.925f,.044f,0,light,5);
            }
        }

        // A single continuous sweep per leaf, from a gathered semicircle to
        // a pooled hem. Each pleat shifts along the fall rather than repeating
        // vertically. The inner face is independently shaded and has no wind.
        static void Drape(TideArt a,Vector3 o,int s)
        {
            const int columns = 28, rows = 15;
            var top = new Vector3[columns+1];
            var shade = new Color[columns+1];
            for (int j = 0; j <= rows; ++j)
            {
                float t = j/(float)rows, spread = t*t*(1.4f-.4f*t), pool = t*t*t*t*t*t;
                Vector3 prev = default, above = default;
                Color prevC = default, aboveC = default;
                for (int k = 0; k <= columns; ++k)
                {
                    float u = k/(float)columns, theta = Lerp(.095f,PI,u);
                    float f = Cos(Tau*7*u + .87f*Sin(4*t + u*5) + s*.18f*(1-u));
                    float r = (.748f+.021f*f);
                    float x = Lerp(-.69f+r*Cos(theta),.284f-1.805f*u,spread);
                    float z = Lerp(r*Sin(theta),1.384f+.182f*Sin(PI*u)-1.384f*Pow(u,8),spread);
                    x += (.014f+.050f*t)*f*Cos(theta) + .035f*pool*Sin(13*u);
                    z += (.022f+.066f*t)*f*Sin(theta);
                    float y = Lerp(4.235f,.048f,t) - .158f*Sin(PI*t)*pool*5 + pool*.032f*f;
                    var point = o + V(x,y,z*s);
                    var col = Mix(Mix(teal,silk,.55f+.38f*f),pearl,.22f*Sin(t*PI));
                    col = Mix(col,indigo,.20f*u+.18f*pool);
                    col = Mix(col,light,.53f*Clamp01(1-Abs(y-1.01f))*Clamp01(1-3*u));
                    if (k > 0 && j > 0)
                    {
                        var l = above; var b = top[k];
                        var lc = aboveC; var bc = shade[k];
                        if (s > 0)
                        {
                            a.WashQuad(l,b,point,prev,lc,bc,col,prevC);
                            a.Quad(l,prev,point,b,Mix(indigo,teal,.39f+.26f*f));
                        }
                        else
                        {
                            a.WashQuad(l,prev,point,b,lc,prevC,col,bc);
                            a.Quad(l,b,point,prev,Mix(indigo,teal,.39f+.26f*f));
                        }
                    }
                    if (k == 0 && j > 0) a.Rod(top[k],point,.014f,.014f,light,5);
                    above = top[k]; aboveC = shade[k];
                    top[k] = prev = point; shade[k] = prevC = col;
                }
            }
        }

        static float Soft(float v) => Sign(v)*Pow(Abs(v),.58f);
        static void Cushion(TideArt a,Vector3 p,Vector3 size,float pitch,Color c)
        {
            var turn = Quaternion.AngleAxis(pitch,Z);
            Vector3 Point(int k,int j)
            {
                float t = Tau*k/16, angle = PI*(j/6f-.5f), r = Soft(Cos(angle));
                return p + turn*V(size.x*r*Soft(Cos(t)),size.y*Soft(Sin(angle)),size.z*r*Soft(Sin(t)));
            }
            for (int k = 0; k < 16; ++k)
            {
                a.Tri(p-turn*Y*size.y,Point(k,1),Point(k+1,1),c);
                for (int j = 1; j < 5; ++j)
                {
                    Color tone = Mix(indigo,c,j == 2 ? .68f : .97f);
                    a.Quad(Point(k,j),Point(k,j+1),Point(k+1,j+1),Point(k+1,j),tone);
                }
                a.Tri(p+turn*Y*size.y,Point(k+1,5),Point(k,5),c);
            }
        }

        static void Couch(TideArt a,Vector3 o)
        {
            // Carved base, arched headboard, piping, mattress and four pillows.
            a.Box(o+V(-.50f,.18f,0),V(1.76f,.36f,1.47f),shadow);
            a.Box(o+V(-.50f,.38f,0),V(1.82f,.12f,1.55f),bronze);
            a.Box(o+V(-.50f,.44f,0),V(1.86f,.064f,1.61f),gilt);
            for (int k = 0; k < 14; ++k)
            {
                Vector3 Head(int j) => o + V(-1.385f,1.10f+.325f*Sin(PI*j/14),1.68f*(j/14f-.5f));
                Vector3 p = Head(k), q = Head(k+1), l = p-Y*(p.y-o.y-.27f), b = q-Y*(q.y-o.y-.27f);
                Vector3 d = -.103f*X;
                a.WashQuad(l,p,q,b,deep,teal,teal,deep);
                a.Quad(l+d,b+d,q+d,p+d,indigo);
                a.Quad(p,p+d,q+d,q,bronze);
                a.Rod(p,q,.029f,.029f,gilt,6);
                if (k == 0) a.Quad(l,l+d,p+d,p,bronze);
                if (k == 13) a.Quad(b,q,q+d,b+d,bronze);
            }
            Star(a,o+V(-1.36f,1.26f,0),.116f,.025f);
            Cushion(a,o+V(-.518f,.542f,0),V(.945f,.129f,.817f),0,silk);
            for (int s = -1; s <= 1; s += 2)
            {
                Cushion(a,o+V(-1.125f,.887f,.392f*s),V(.25f,.128f,.383f),-27,pearl);
                Cushion(a,o+V(-.917f,.821f,.429f*s),V(.214f,.107f,.326f),-9,silk);
            }
            // The top and all three skirts sample one continuous grid. The
            // outer rows pool on the floor and flare around the two corners.
            const int length = 18, width = 24;
            var row = new Vector3[width+1];
            var tone = new Color[width+1];
            for (int i = 0; i <= length; ++i)
            {
                Vector3 prev = default, last = default;
                Color prevC = default, lastC = default;
                float u = Min(1,i/13f), f = Max(0,(i-13)/5f);
                for (int j = 0; j <= width; ++j)
                {
                    float z = Clamp((j-12)/8f,-1,1), w = Max(0,(Abs(j-12)-8)*.25f);
                    float drop = f+w-f*w;
                    float fold = Sin(j*1.76f+.6f*f)+.54f*Sin(.78f*j+.35f*f);
                    float tuck = Sin(PI*3*u)*Cos(PI*2*z);
                    float x = Lerp(-.686f,.395f,u)+.078f*Sqrt(f)+.042f*f*f+.029f*fold*f+.023f*Sin(6*z)*(1-u);
                    float y = .793f-.054f*z*z+.019f*tuck-.014f*fold+.031f*Cos(19*u+z);
                    y = Lerp(y,.069f+.024f*fold+.013f*Sin(i),drop);
                    float side = z*(.806f+.083f*Sqrt(w)+.065f*w*w+.033f*w*Sin(i*1.64f));
                    var pt = o+V(x,y,side);
                    var c = Mix(teal,silk,.69f+.22f*tuck+.085f*fold-.34f*drop);
                    if (i <= 1) c = pearl;
                    if (i == 2 || i == length-1 || j == 1 || j == width-1) c = gilt;
                    if (i > 0 && j > 0) a.WashQuad(last,row[j],pt,prev,lastC,tone[j],c,prevC);
                    last = row[j]; lastC = tone[j];
                    row[j] = prev = pt; tone[j] = prevC = c;
                }
            }
            // A rolled-back seam and the embroidered star at the foot.
            for (int i = 0; i < 16; ++i)
            {
                Vector3 Roll(int k) => o+V(-.68f+.025f*Sin(.75f*k),.779f+.032f*Sin(k*.88f),.102f*(k-8));
                a.Rod(Roll(i),Roll(i+1),.051f,.051f,pearl,7);
            }
            Star(a,o+V(.522f,.34f,0),.119f,.036f);
        }

        static void Candles(TideArt a,Vector3 o,int s)
        {
            var p = o + V(.53f,0,1.695f*s);
            void Tier(float y,float rise,float r,float q,Color c)
                => a.Rod(p+Y*y,p+Y*(y+rise),r,q,c,10);
            Tier(0,.11f,.295f,.295f,stone);
            Tier(.11f,.13f,.295f,.156f,ash);
            Tier(.24f,.39f,.151f,.13f,lapis);
            Tier(.63f,.08f,.13f,.195f,gilt);
            Tier(.71f,.112f,.195f,.292f,stone);
            Tier(.822f,.056f,.303f,.32f,bronze);
            Tier(.878f,.022f,.32f,.313f,light);
            for (int i = 0; i < 8; ++i)
            {
                var d = Radial(Tau*i/8);
                a.Rod(p+d*.149f+Y*.23f,p+d*.13f+Y*.65f,.022f,.015f,ash,5);
            }
            for (int i = 0; i < 3; ++i)
            {
                var d = Radial((2*i+.25f*s)*PI/3);
                Candle(a,p+d*.145f+Y*.897f,.19f+.068f*((i+s+2)%3),.063f,i+s);
            }

            // A smaller, separate sconce on the inner face of the front pier.
            var h = o+V(1.326f,2.28f,1.667f*s);
            a.Rod(h+Z*(.34f*s)-Y*.31f,h-Y*.095f,.038f,.022f,bronze,7);
            a.Rod(h+Z*(.31f*s),h-Y*.074f,.028f,.029f,gilt,7);
            a.Rod(h-Y*.123f,h,.036f,.146f,bronze,10);
            a.Rod(h,h+Y*.023f,.154f,.149f,gilt,10);
            Candle(a,h+Y*.02f,.207f,.065f,s+2);
            a.Glow(h+Y*.293f,.199f,ember);
        }

        static void Candle(TideArt a,Vector3 p,float h,float r,int seed)
        {
            var q = p+Y*h;
            a.Rod(p,q,r,r*.97f,wax,9);
            a.Rod(q-Y*.016f,q+Y*.008f,r*1.035f,r*.955f,fire,9);
            for (int k = 0; k < 3; ++k)
            {
                var d = Radial(k*Tau/3+seed*.72f);
                var bead = q+d*r-Y*(.036f+.019f*((k+seed+3)%3));
                a.Rod(bead,q+d*r,.009f,.014f,wax,5);
                a.Ball(bead,V(.011f,.015f,.011f),wax,5);
            }
            a.Rod(q,q+Y*.046f,.007f,.005f,shadow,5);
            var flame = q+Y*.063f;
            a.Rod(q+Y*.028f,flame,.008f,.031f,gilt,7);
            a.Rod(flame,flame+V(.016f,.073f,.012f*Sin(seed)),.031f,0,fire,7);
            a.Glow(flame,.148f,gleam);
            a.Glow(flame,.209f,ember);
        }

        // Gem-cut four-point star. Eight facets on each face, no billboard.
        static void Star(TideArt a,Vector3 p,float r,float relief)
        {
            Vector3 Tip(int i)
            {
                float angle = i*PI/4, size = (i%2 == 0 ? 1 : .335f)*r;
                return p + V(0,size*Cos(angle),.75f*size*Sin(angle));
            }
            for (int i = 0; i < 8; ++i)
            {
                var l = Tip(i); var b = Tip(i+1);
                a.Tri(p+X*relief,l,b,i%2 == 0 ? light : gilt);
                a.Tri(p-X*relief,b,l,i%2 == 0 ? bronze : gilt);
            }
        }

        static void Stardust(TideArt a,Vector3 o,int s)
        {
            // Thread each pendant into the actual vault. All low pendants are
            // behind the couch barrier. High ones frame the approach.
            for (int k = 0; k < 7; ++k)
            {
                float z = s*(1.055f+(k%4)*.226f);
                float y = Spring+2.205f*Sqrt(1-z*z/(2.165f*2.165f));
                float x = -.998f+k*.34f;
                float length = (k <= 4 ? .89f+.353f*((k*3+s+4)%5) : .41f+.118f*(k%3));
                var p = o+V(x,y+.022f,z); var q = p-Y*length;
                var r = .066f+.013f*((k+s+3)%4);
                a.Rod(p,q+Y*(r*.84f),.007f,.006f,bronze,4);
                a.Ball(q+Y*(r+.092f),V(.019f,.034f,.019f),light,6);
                Star(a,q,r,.025f);
                a.Glow(q,.128f,gleam);
            }
            for (int k = 0; k < 17; ++k)
            {
                var p = o + V(-1.014f+.085f*((k*11+3)%17),.63f+.202f*k,
                    s*(1.075f+.144f*((k*5+s+7)%6)));
                float r = k%4 == 0 ? .022f : .012f;
                a.Ball(p,V(r,r*1.31f,r),light,4);
                a.Glow(p,.084f+.027f*(k%3),gleam);
            }
        }
    }
}
