using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    // Looking east (+X), the path is on the left (+Z). All colours, including
    // the lake's reflections, are opaque pigments in the existing solid pass.
    internal static class LakeRelief
    {
        const float R=1.398f, WaterY=.111f;
        const int Rows=56, Bank=17, Channel=10, End=Bank*2+Channel;
        static readonly Vector3 U=Vector3.up,X=Vector3.right,Z=Vector3.forward;
        static readonly Color walnut=C("593649"),cedar=C("994f33"),copper=C("db873e"),
            honey=C("ffd779"),ink=C("243451"),enamel=C("22727a"),cream=C("fff1bc");
        static Vector3 Ray(float t)=>new Vector3(Sin(t),0,Cos(t));
        static float Ease(float a,float b,float x)
        {
            float f=Clamp01((x-a)/(b-a));
            return f*f*(3-2*f);
        }

        // Turned moulding. Repeating a radius at a new height makes a lip.
        static void Turn(TideArt a,Vector3 o,int n,params (float r,float h,Color tint)[] profile)
        {
            for(int i=0;i<n;i++)
            {
                var s=Ray(i*2*PI/n);var t=Ray(((i+1)%n)*2*PI/n);
                for(int j=1;j<profile.Length;j++)
                {
                    var l=profile[j-1];var h=profile[j];
                    var lo=o+l.h*U;var hi=o+h.h*U;
                    a.WashQuad(lo+s*l.r,lo+t*l.r,hi+t*h.r,hi+s*h.r,l.tint,l.tint,h.tint,h.tint);
                }
                var cap=profile[profile.Length-1];var p=o+cap.h*U;
                a.Tri(p,p+s*cap.r,p+t*cap.r,cap.tint);
            }
        }

        internal static void Stand(TideArt a,Vector3 o)
        {
            Turn(a,o,48,(1.3f,0,walnut),(1.32f,.062f,cedar),(1.28f,.099f,honey),
                (1.19f,.144f,copper),(1.105f,.23f,walnut),(1.105f,.5f,cedar),
                (1.13f,.518f,honey),(1.145f,.57f,copper),(1.39f,.635f,walnut),
                (1.48f,.668f,copper),(1.48f,.694f,honey),(1.48f,.698f,ink),
                (1.48f,.78f,enamel),(1.49f,.79f,honey),(1.463f,.82f,copper),(1.436f,.82f,ink));
            for(int i=0;i<24;i++)
            {
                var d=Ray(i*PI/12);var side=Vector3.Cross(U,d);
                var p=o+d*1.482f+U*.739f;
                // Paired gold leaves with a turquoise or ivory lozenge.
                a.Quad(p-.043f*side,p-.033f*U,p+.043f*side,p+.033f*U,i%3==0?cream:honey);
                for(int k=-1;k<=1;k+=2)
                {
                    var tip=p+k*.163f*side-.009f*d;
                    var mid=p+k*.09f*side;
                    var root=p+k*.044f*side;
                    a.Quad(root,mid-k*.014f*U,tip,mid+k*.014f*U,copper);
                }
                var q=o+1.107f*d+.36f*U;
                a.Quad(q-.081f*side,q-.115f*U,q+.081f*side,q+.115f*U,walnut);
                a.Quad(q-.041f*side+.002f*d,q-.08f*U+.002f*d,
                    q+.041f*side+.002f*d,q+.08f*U+.002f*d,copper);
            }
            // An octagon of fixed barriers. No layer-8 walk surface on the exhibit.
            for(int i=0;i<4;i++) a.Block(o+.41f*U,new Vector3(2.74f,.82f,1.134f),45*i);
        }

        internal static void Model(TideArt a)
        {
            Turn(a,Vector3.zero,Rows*2,(1.409f,0,ink),(1.433f,.025f,copper),
                (1.433f,.044f,honey),(R,.057f,walnut));
            var ground=new Vector3[Rows+1,End+1];
            Valley(a,ground);
            Meadow(a,ground);
        }

        static readonly Color shoal=C("98ede2"),aqua=C("42bec3"),deep=C("316fa3"),
            sky=C("a9e4f7"),foam=C("e0fff4"),scree=C("85777a"),bark=C("4b3950"),
            flax=C("e5c575"),lime=C("c3d85c"),pasture=C("79b867"),spruce=C("3d8576"),
            shale=C("50688b"),blue=C("8ab1ce"),ice=C("badcf1"),snow=C("fff9e9");

        // Folded spurs slope toward the lake. Each summit has its own strike,
        // pitch and notch, while the outer silhouette falls inside the brass rim.
        static float Crest(float x,float z,float px,float pz,float height,float strike)
        {
            float u=x-px,v=z-pz-strike*u;
            return height-Abs(u)*.88f-Abs(v)*.82f-.052f*Abs(Sin(23*v+4*u));
        }

        static float Altitude(float x,float z,float bank)
        {
            float r=Sqrt(x*x+z*z);
            float fold=Sin(15*x+9*z)+.59f*Cos(27*z-9*x)+.31f*Sin(39*x+23*z);
            float foothill=.17f+.114f*bank+.024f*fold+.043f*Cos(5*x-3*z);
            float h=Max(Crest(x,z,.69f,.81f,.999f,.56f),Crest(x,z,.35f,.99f,.81f,-.39f));
            h=Max(h,Crest(x,z,.85f,-.60f,.932f,-.76f));
            h=Max(h,Crest(x,z,.44f,-.99f,.785f,.32f));
            h=Max(h,Crest(x,z,1.16f,.20f,.702f,.48f));
            h=Max(h,Crest(x,z,1.11f,-.22f,.66f,-.44f));
            h=Max(h,Crest(x,z,-.19f,-1.12f,.51f,.53f));
            h=Max(h,Crest(x,z,-.11f,1.1f,.426f,-.68f));
            float slope=Max(foothill,h+.018f*fold);
            slope=Lerp(.154f,slope,Ease(R,1.18f,r));
            float bluff=Max(Ease(0,.185f,bank),Ease(.81f,1.08f,x));
            return Min(.99f,Lerp(WaterY,slope,bluff));
        }

        static Color Land(float x,float z,float y,float bank)
        {
            float sun=.5f+.26f*Sin(9*z+5*x)+.17f*Cos(23*x-8*z)+.09f*Sin(33*z+11*x);
            var c=Color.Lerp(spruce,Color.Lerp(pasture,lime,sun),.58f+.41f*Cos(3*x+1));
            c=Color.Lerp(c,shale,Ease(.235f,.485f,y));
            c=Color.Lerp(c,blue,.62f*Ease(.21f,1.28f,x)+.18f*sun);
            if(bank<.06f && x<.85f)
                c=Color.Lerp(bank<.018f?cream:flax,c,Ease(.014f,.064f,bank));
            return c;
        }

        static Color Reflection(float x,float t)
        {
            float s=Abs(t), streak=.5f+.5f*Sin(41*x+5*t);
            var c=Color.Lerp(deep,sky,.12f+.54f*Ease(.8f,.01f,s)+.15f*streak+.21f*x);
            c=Color.Lerp(c,aqua,Ease(.58f,.94f,s));
            return Color.Lerp(c,shoal,Ease(.90f,1,s));
        }

        // The central ten strips are the water. The bank strips share their
        // boundary vertices with it, even at the switchbacks and the headwater.
        static void CrossSection(Vector3[,] g,Color[] colors,int i)
        {
            float theta=PI*(i/(float)Rows-.5f);
            float x=R*Sin(theta),w=i==0||i==Rows?0:R*Cos(theta);
            float bend=-.49f+.54f*Ease(-.90f,.16f,x)-.153f*Ease(.08f,.49f,x)
                +.13f*Ease(.51f,.94f,x)+.019f*Sin(15*x);
            float half=.282f+.139f*Ease(.59f,0,Abs(x+.50f))-.153f*Ease(-.14f,.34f,x)
                -.091f*Ease(.37f,.85f,x)+.016f*Sin(12*x);
            for(int j=0;j<=End;j++)
            {
                float t=Clamp((j-Bank)*(2f/Channel)-1,-1,1);
                float f=Max(0,Abs(j-End/2)-Channel/2)/(float)Bank;
                float bank=f*(.34f+.66f*f);
                float z=w*Lerp(bend+t*half,t,bank);
                float y=i==0 ? WaterY : Altitude(x,z,bank);
                g[i,j]=new Vector3(x,y,z);
                colors[j]=bank==0 && x<=.81f ? Reflection(x,t):Land(x,z,y,bank);
            }
        }

        // Snow forms broken wedges on individual facets. Their tips come down
        // farther in the gullies, leaving narrow seams of blue exposed rock.
        static void Peak(TideArt a,Vector3 p,Vector3 q,Vector3 r,Color c)
        {
            if(q.y>p.y && q.y>=r.y){var b=p;p=q;q=r;r=b;}
            else if(r.y>p.y){var b=p;p=r;r=q;q=b;}
            float tint=Clamp01(.5f+.47f*Vector3.Cross(q-p,r-p).normalized.z);
            float line=.64f+.074f*Sin(18*p.z-11*p.x)-.092f*Ease(.92f,1.26f,p.x);
            if(p.y<line){a.Tri(p,q,r,Color.Lerp(c,shale,tint*.42f));return;}
            var white=Color.Lerp(snow,ice,tint);
            float u=Clamp01((p.y-line)/Max(.001f,p.y-q.y));
            float v=Clamp01((p.y-line+.021f)/Max(.001f,p.y-r.y));
            if(u>=1 && v>=1){a.Tri(p,q,r,white);return;}
            var bq=Vector3.Lerp(p,q,u);var br=Vector3.Lerp(p,r,v);
            a.Tri(p,bq,br,white);
            if(u<1) a.Tri(bq,q,br,c);
            if(v<1) a.Tri(br,q,r,Color.Lerp(c,blue,.38f));
        }

        static void Valley(TideArt a,Vector3[,] g)
        {
            var prev=new Color[End+1];var next=new Color[End+1];
            CrossSection(g,prev,0);
            for(int i=1;i<=Rows;i++)
            {
                CrossSection(g,next,i);
                for(int j=0;j<End;j++)
                {
                    var p=g[i-1,j];var q=g[i-1,j+1];var r=g[i,j+1];var s=g[i,j];
                    if(i==1) a.Tri(p,r,s,next[j]);
                    else if(i==Rows) a.Tri(p,q,r,prev[j]);
                    else if(Max(Max(p.y,q.y),Max(r.y,s.y))>.47f)
                    {
                        var mid=Color.Lerp(prev[j],next[j+1],.5f);
                        Peak(a,p,q,r,Color.Lerp(mid,prev[j+1],.33f));
                        Peak(a,p,r,s,Color.Lerp(mid,next[j],.33f));
                    }
                    else a.WashQuad(p,q,r,s,prev[j],prev[j+1],next[j+1],next[j]);
                }
                Edge(a,g[i-1,End],g[i,End]);
                Edge(a,g[i,0],g[i-1,0]);
                var tmp=prev;prev=next;next=tmp;
            }
            // Small, tapered sun flecks are laid only over flat water.
            var rng=new System.Random(2531);
            for(int k=0;k<58;k++)
            {
                int row=rng.Next(6,38);
                float f=row+.16f+.65f*(float)rng.NextDouble();
                float j=Bank+1.45f+7.1f*(float)rng.NextDouble();
                float w=.21f+.68f*(float)rng.NextDouble();
                var p=At(g,f,j)+.003f*U;
                var l=At(g,f,j-w)+.003f*U;var r=At(g,f,j+w)+.003f*U;
                a.Quad(l,p-X*.004f,r,p+X*.007f,k%5==0?cream:k%2==0?foam:shoal);
            }
        }

        static void Edge(TideArt a,Vector3 p,Vector3 q)
        {
            var l=p+U*(.057f-p.y);var r=q+U*(.057f-q.y);
            var m=Vector3.Lerp(l,p,.67f);var n=Vector3.Lerp(r,q,.67f);
            a.WashQuad(l,r,n,m,bark,bark,scree,scree);
            a.WashQuad(m,n,q,p,flax,flax,pasture,pasture);
        }

        // Interpolate the exact two mesh triangles, not a bilinear height
        // approximation. Flower roots and path edges follow the same diagonal.
        static Vector3 At(Vector3[,] g,float x,float z)
        {
            int i=(int)x,j=(int)z;
            float u=x-i,v=z-j;
            var p=g[i,j];var q=g[i,j+1];var r=g[i+1,j+1];var s=g[i+1,j];
            return u<=v?p+(q-p)*v+(r-q)*u:p+(s-p)*u+(r-s)*v;
        }

        static float Track(float row)=>Bank+Channel+8.2f+1.9f*Sin(row*.55f)+.14f*(row-14);
        static void Meadow(TideArt a,Vector3[,] g)
        {
            var shade=C("c38445");var glow=C("ffe49b");
            Vector3 l=Vector3.zero,r=l,m=l;
            for(int k=0;k<=70;k++)
            {
                float f=8+.25f*k,j=Track(f),w=Lerp(.83f,.36f,k/70f);
                var ll=At(g,f,j+w)+U*.010f;
                var rr=At(g,f,j-w)+U*.010f;
                var mm=At(g,f,j+.54f*w)+U*.0105f;
                if(k>0)
                {
                    a.WashQuad(m,l,ll,mm,flax,shade,shade,flax);
                    a.WashQuad(r,m,mm,rr,cream,glow,glow,cream);
                    if(k%3==0) a.Tri(r+.001f*U,Vector3.Lerp(r,m,.75f)+.001f*U,
                        Vector3.Lerp(r,rr,.77f)+.001f*U,flax);
                }
                l=ll;r=rr;m=mm;
            }
            Cabin(a,At(g,26,39));
            var random=new System.Random(2525);
            for(int k=0;k<73;k++)
            {
                float row=random.Next(11,39)+.8f*(float)random.NextDouble();
                bool left=k%3==0;
                float col=left ? Bank+Channel+3+11*(float)random.NextDouble():
                    Bank-3-11*(float)random.NextDouble();
                if(left && row<28 && (Abs(col-Track(row))<1.6f || row>23 && col>36)) continue;
                float h=(.106f+.19f*(float)random.NextDouble())*Lerp(1,.49f,Ease(16,36,row));
                var root=At(g,row,col);
                if(root.y<.41f) Pine(a,root,h,k);
            }
            Pine(a,At(g,15,41),.331f,5);
            Pine(a,At(g,17,40),.268f,4);
            Pine(a,At(g,11,32),.224f,6);
            Pine(a,At(g,9,39),.266f,5);
            Pine(a,At(g,8,40),.172f,1);
            Pine(a,At(g,18,42),.247f,4);
            Pine(a,At(g,21,42),.163f,3);
            var petals=new[]{C("ff7476"),C("d84c4b"),C("ffbc55"),cream,C("c38ce4"),C("ff9bba")};
            for(int k=0;k<45;k++)
            {
                float row=random.Next(11,24)+.6f*(float)random.NextDouble();
                float col=Track(row)+(k%2==0?-1:1)*(1.64f+3.2f*(float)random.NextDouble());
                if(k>=35)
                {
                    row=8.6f+(k-35)*1.45f;
                    col=41.3f+.52f*Sin(k*1.46f);
                }
                if(col>42||col<30) continue;
                for(int j=0;j<7;j++)
                {
                    var p=At(g,row+(float)random.NextDouble()-.5f,col+(float)random.NextDouble()-.5f);
                    Bloom(a,p,.015f+.023f*(float)random.NextDouble(),petals[k%petals.Length],j);
                }
            }
        }

        static readonly Color fir=C("15515b"),leaf=C("278570"),tip=C("6cb674"),bud=C("ffdc69");
        static void Pine(TideArt a,Vector3 p,float h,int seed)
        {
            a.Rod(p-.07f*h*U,p+.43f*h*U,.044f*h,.027f*h,bark,4);
            // Stagger the three skirts, giving the branches an irregular
            // sawtooth edge and a lighter fold towards the sun.
            for(int tier=0;tier<3;tier++)
            {
                var b=p+h*(.17f+.21f*tier)*U;
                var peak=b+h*(.51f-.049f*tier)*U;
                float width=h*(.239f-.047f*tier);
                for(int j=0;j<8;j++)
                {
                    int k=(j+1)%8;
                    float phase=seed*1.23f+tier*.37f;
                    var l=b+width*(Ray(phase+j*PI/4)*(1-.33f*(j%2))+.34f*(j%2)*U);
                    var r=b+width*(Ray(phase+k*PI/4)*(1-.33f*(k%2))+.34f*(k%2)*U);
                    float lit=(j%2)*.25f+.21f*tier+.08f*Sin(phase+j);
                    a.Tri(l,r,peak,Color.Lerp(fir,seed%3==0?tip:leaf,lit));
                    a.Tri(r,l,b+.17f*width*U,fir);
                }
            }
        }

        static void Bloom(TideArt a,Vector3 root,float s,Color c,int seed)
        {
            var b=root+s*U;
            var p=b+.39f*s*U;
            for(int i=0;i<5;i++)
            {
                var l=b+s*Ray(seed+i*2*PI/5);var r=b+s*Ray(seed+((i+1)%5)*2*PI/5);
                a.Tri(l,r,p,i%3==0?Color.Lerp(c,cream,.38f):c);
                a.Tri(r,l,root-.13f*s*U,leaf);
            }
            a.Tri(p+.04f*s*U-.33f*s*Z,p+.04f*s*U+.33f*s*Z,p+.23f*s*U+.31f*s*X,bud);
        }

        static void Cabin(TideArt a,Vector3 o)
        {
            var plaster=C("fff0be");var slate=C("a9443c");var tiles=C("e66743");
            a.Box(o+.026f*U,new Vector3(.21f,.144f,.187f),plaster);
            a.Box(o+.095f*U,new Vector3(.222f,.021f,.202f),walnut);
            var ridge=o+.201f*U;
            for(int side=-1;side<=1;side+=2)
            {
                var eave=o+.098f*U+.129f*side*Z;
                var peak=ridge+.104f*side*X;
                a.Tri(peak,peak-.097f*U+.092f*side*Z,peak-.097f*U-.092f*side*Z,cedar);
                var d=X*(.136f*side);
                a.Quad(ridge-d,eave-d,eave+d,ridge+d,side==1?tiles:slate);
                a.Quad(eave-d,eave-.017f*U-d,eave-.017f*U+d,eave+d,walnut);
                for(int i=-1;i<=1;i++)
                    a.Box(o+.057f*U+.094f*side*Z+i*.064f*X,new Vector3(.034f,.042f,.007f),cedar);
            }
            var front=o-.106f*X;
            a.Box(front+.04f*U,new Vector3(.008f,.083f,.044f),walnut);
            for(int i=-1;i<=1;i+=2)
                a.Box(front+.066f*U+i*.059f*Z,new Vector3(.008f,.037f,.031f),copper);
            a.Box(ridge+.047f*X+.049f*Z-.011f*U,new Vector3(.042f,.106f,.033f),walnut);
            a.Box(ridge+.047f*X+.049f*Z+.041f*U,new Vector3(.052f,.012f,.043f),flax);
        }
    }
}

