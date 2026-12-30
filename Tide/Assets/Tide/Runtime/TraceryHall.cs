using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    // The caller provides a level walk surface through both portals.
    internal static class TraceryHall
    {
        static readonly Color ivory=C("fff0cf"), ashlar=C("e4c9ad"), grout=C("ac8790"),
            white=C("fff6e4"), brass=C("d38a46"), gold=C("ffcf75"), rose=C("ea577d"),
            wine=C("782d57"), silk=C("b34768"), duck=C("86c9c6"), blue=C("398495"),
            ink=C("3c3658"), jade=C("29746c"), celadon=C("8bc97f"), navy=C("294f78"),
            tile=C("38779b"), oak=C("a16347"), dark=C("573644"), walnut=C("774642"),
            vaultA=C("e9d1b8"), vaultB=C("f1dbc2"), amber=C("bc7051"),
            flame=C("fff1a4");
        static readonly Vector3 R=Vector3.right, U=Vector3.up, F=Vector3.forward;
        static Vector3 V(float x,float y,float z) => new Vector3(x,y,z);
        static Vector3 Y(float y) => U*y;
        static Vector3 Rad(float t) => V(Cos(t),0,Sin(t));

        internal static void Build(TideArt a,Vector3 o)
        {
            Paving(a,o);
            for(int s=-1;s<=1;s+=2)
            {
                Front(a,o,s);
                Side(a,o,s);
                Vault(a,o+V(-2.7f,0,s*3.825f));
            }
            Roof(a,o);
            Rooms(a,o);
            StoneLounge(a,o);
            DrawingRoom(a,o);
            Herbarium(a,o);
        }

        static void Paving(TideArt a,Vector3 o)
        {
            a.Box(o+Y(.002f),V(15.4f,.016f,15.4f),grout);
            void Tile(float x,float z,float w,float d,float y,Color c)
            {
                var p=o+V(x,y,z); var l=R*(w*.5f); var r=F*(d*.5f);
                a.Quad(p-l-r,p-l+r,p+l+r,p+l-r,c);
            }
            for(int i=0;i<9;i++)
                for(int j=0;j<14;j++)
                    Tile(-7.1f+i*1.1f,-7.1f+j*1.093f,1.09f,1.081f,.014f,
                        Color.Lerp(ashlar,white,((13*i+j*7)%17)*.042f));
            for(int i=0;i<18;i++)
                for(int j=0;j<8;j++)
                    Tile(2.4f+i*.3f,(j-3.5f)*1.9125f,.295f,1.906f,.014f,
                        Color.Lerp(j<4?oak:walnut,ashlar,((11*i+j*13)%23)*.019f));
            for(int s=-1;s<=1;s+=2)
            {
                a.Box(o+V(0,.009f,s*7.995f),V(4.08f,.018f,.72f),ivory);
                Tile(0,s*8.23f,4.05f,.049f,.022f,brass);
                Tile(s*1.3f,0,.15f,15.3f,.019f,blue);
                Tile(s*1.415f,0,.051f,15.3f,.019f,brass);
                for(int j=-7;j<=7;j++)
                {
                    var p=o+V(1.3f*s,.023f,j);
                    a.Quad(p-R*.12f,p+F*.18f,p+R*.12f,p-F*.18f,gold);
                }
            }
        }

        // Face normal points out of the room. The jamb, soffit and keystone
        // wrap around a genuine opening. No transparent pane or sorting pass.
        enum Style { Portal, Lancet, Salon, Leaf, Passage }
        static void Bay(TideArt a,Vector3 p,Vector3 n,float half,Style style)
        {
            bool door=style==Style.Portal, passage=style==Style.Passage;
            bool pointed=door || style==Style.Lancet;
            float r=door?2.04f:passage?1.54f:pointed?1.43f:1.12f;
            float sill=door || passage?0:.82f;
            float spring=door?4.12f:passage?3.8f:pointed?3.97f:3.94f;
            float rise=door?2.12f:pointed?1.91f:1.27f;
            float rim=door?.36f:.202f, outer=r+rim, top=passage?6.2f:8.2f;
            var wall=passage?duck:ivory;
            var trim=door || pointed?ashlar:style==Style.Leaf?jade:blue;
            var axis=Vector3.Cross(U,n);
            Vector3 At(float x,float y,float d=0) => p+axis*x+Y(y)+n*d;
            void Box(float x,float lo,float hi,float w,float d,Color c,float offset=0)
            {
                a.Box(At(x,(hi+lo)*.5f,offset),n.x==0?V(w,hi-lo,d):V(d,hi-lo,w),c);
            }
            if(sill>0) Box(0,0,sill,outer*2,.4f,wall);
            for(int s=-1;s<=1;s+=2)
            {
                Box(s*(half+outer)*.5f,0,top,half-outer,.4f,wall);
                Box(s*(r+rim*.5f),sill,spring,rim,.59f,trim);
                Box(s*(r+.052f),sill,spring,.051f,.625f,pointed?ivory:gold);
                Box(s*(r+rim*.5f),spring-.124f,spring,rim+.14f,.666f,pointed?white:brass);
                if(door || passage)
                    Box(s*(r+rim*.5f),0,.49f,rim+.112f,.71f,ashlar);
            }
            const int count=12;
            Vector3 Arc(int i,float extra)
            {
                float t=(i-count*.5f)*(PI/count);
                float h=Cos(t)*(pointed?1-.24f*Abs(Sin(t)):1);
                return At((r+extra)*Sin(t),spring+(rise+extra)*h);
            }
            void Band(Vector3 l,Vector3 r1,Vector3 u,Vector3 v,float depth,Color color)
            {
                var d=n*depth;
                a.Quad(l+d,r1+d,u+d,v+d,color);
                a.Quad(v-d,u-d,r1-d,l-d,color);
                a.Quad(l-d,r1-d,r1+d,l+d,color);
                a.Quad(v+d,u+d,u-d,v-d,color);
            }
            for(int i=0;i<count;i++)
            {
                var v=Arc(i,rim); var u=Arc(i+1,rim);
                var highL=v+Y(top-v.y+p.y); var highR=u+Y(top-u.y+p.y);
                var d=n*.2f;
                a.Quad(v+d,u+d,highR+d,highL+d,wall);
                a.Quad(highL-d,highR-d,u-d,v-d,wall);
                Band(Arc(i,0),Arc(i+1,0),u,v,.295f,pointed && i%3==0?ivory:trim);
                Band(Arc(i,.026f),Arc(i+1,.026f),Arc(i+1,.078f),Arc(i,.078f),.316f,pointed?white:gold);
            }
            Box(0,spring+rise-.05f,spring+rise+rim+.092f,rim+.056f,.666f,pointed?gold:brass);
            if(door || passage) return;
            Box(0,sill-.162f,sill,2*outer+.33f,.77f,trim);
            Box(0,sill-.068f,sill+.012f,2*outer+.39f,.81f,pointed?white:gold);
            Box(0,spring-.063f,spring+.05f,2*r,.154f,trim);
            Box(0,2.19f,2.25f,2*r,.116f,trim);
            for(int i=-1;i<=1;i++) Box(i*r*.5f,sill,spring,i==0?.082f:.049f,.108f,trim);
            for(int j=-1;j<=1;j+=2)
            {
                var foot=At(r*.5f*j,spring);
                var bud=At(0,spring+rise*.62f);
                a.Beam(foot,bud,.072f,.078f,trim);
                a.Beam(foot,Arc(6+3*j,0),.061f,.075f,trim);
                a.Beam(At(0,spring+.035f),Arc(6+2*j,0),.056f,.063f,brass);
            }
            a.Ball(At(0,spring+.61f*rise),V(.118f,.16f,.118f),gold,6);
        }

        static void Front(TideArt a,Vector3 o,int s)
        {
            var n=F*s; var p=o+n*7.85f;
            Bay(a,p,n,2.55f,Style.Portal);
            Bay(a,p-R*5.3f,n,2.75f,Style.Lancet);
            if(s<0) Bay(a,p+R*5.3f,n,2.75f,Style.Salon);
            else
            {
                // Backing wall behind the specimen drawers.
                a.Box(p+V(5.3f,4.1f,0),V(5.5f,8.2f,.4f),ivory);
                a.Box(p+V(5.24f,3.57f,.224f),V(3.9f,4.66f,.099f),duck);
                for(int j=-1;j<=1;j+=2)
                    a.Box(p+V(5.24f+1.83f*j,3.58f,.288f),V(.054f,4.41f,.046f),gold);
                Rosette(a,p+V(5.24f,3.6f,.32f),n,1.41f);
            }
            for(int j=-1;j<=1;j+=2)
            {
                var b=p+R*(5.04f*j);
                a.Box(b+Y(.28f),V(6.02f,.56f,.54f),ashlar);
                a.Box(b+Y(.57f),V(6.02f,.075f,.61f),white);
                var post=p+R*(2.52f*j)+n*.25f;
                Buttress(a,post);
                // Climbing roses grow around the outer shoulders of the gate.
                var prev=post+n*.276f+Y(3.548f);
                for(int i=1;i<=9;i++)
                {
                    float u=i/9f;
                    var vine=p+n*.53f+R*j*(2.52f+.127f*Sin(i*1.626f)-1.54f*u*u*u)+Y(3.548f+2.93f*u);
                    a.Beam(prev,vine,.041f,.041f,jade);
                    Leaf(a,vine,R*j*.298f+n*.039f+Y(.219f),.12f,celadon);
                    Leaf(a,vine-R*j*.012f,-R*j*.249f+n*.036f+Y(.137f),.089f,jade);
                    if(i%2==1)
                    {
                        a.Ball(vine+n*.058f,V(.133f,.146f,.113f),i%3==0?white:rose,6);
                        a.Ball(vine+n*.152f,V(.063f,.073f,.044f),gold,4);
                    }
                    prev=vine;
                }
                a.Block(b+n*.041f+Y(4.1f),V(6.16f,8.2f,.95f));
            }
            a.Block(p+Y(6.07f),V(3.92f,4.26f,.75f));
            Rosette(a,p+n*.235f+Y(7.235f),n,.655f);
            for(int j=-1;j<=1;j+=2)
            {
                var lamp=p+V(2.52f*j,2.79f,0)+n*.539f;
                a.Rod(lamp, lamp+Y(.43f),.13f,.155f,flame,6);
                a.Rod(lamp+Y(.43f),lamp+Y(.65f),.187f,.032f,navy,6);
                a.Rod(lamp-Y(.163f),lamp,.052f,.177f,brass,6);
            }
        }

        static void Side(TideArt a,Vector3 o,int s)
        {
            var n=R*s; var p=o+n*7.85f;
            for(int j=-1;j<=1;j+=2)
            {
                var bay=p+F*(3.825f*j);
                if(s<0)
                {
                    Bay(a,bay,n,3.825f,Style.Lancet);
                    Curtains(a,bay+R*.56f);
                }
                else for(int h=-1;h<=1;h+=2)
                    Bay(a,bay+F*(1.9125f*h),n,1.9125f,j>0?Style.Leaf:Style.Salon);
                Buttress(a,p+n*.232f+F*j*7.785f);
            }
            Buttress(a,p+n*.242f);
            a.Box(p+Y(.28f),V(.54f,.56f,15.6f),ashlar);
            a.Box(p+Y(.57f),V(.61f,.075f,15.63f),white);
            a.Block(p+Y(4.1f),V(1.02f,8.2f,16.36f));
        }

        static void Buttress(TideArt a,Vector3 p)
        {
            a.Box(p+Y(3.81f),V(.53f,7.62f,.53f),ashlar);
            a.Box(p+Y(.55f),V(.749f,1.1f,.749f),grout);
            a.Box(p+Y(1.15f),V(.805f,.16f,.805f),white);
            a.Box(p+Y(6.47f),V(.62f,.16f,.62f),brass);
            a.Rod(p+Y(7.34f),p+Y(7.83f),.344f,.49f,ivory,8);
            a.Box(p+Y(7.855f),V(.831f,.121f,.831f),gold);
        }

        static void Rosette(TideArt a,Vector3 p,Vector3 normal,float r)
        {
            var x=Vector3.Cross(U,normal);
            a.Rod(p-normal*.044f,p+normal*.032f,r,r,brass,20);
            a.Rod(p+normal*.03f,p+normal*.058f,r*.912f,r*.877f,navy,20);
            Vector3 Ray(float t) => (x*Cos(t)+U*Sin(t))*r;
            var q=p+normal*.062f;
            for(int i=0;i<10;i++)
            {
                float t=i*PI/5;
                var bud=q+Ray(t)*.814f;
                var tail=q+Ray(t)*.156f;
                var left=q+Ray(t-.268f)*.525f+normal*.022f;
                var right=q+Ray(t+.268f)*.525f+normal*.022f;
                var spine=q+Ray(t)*.5f+normal*.11f;
                a.Quad(tail,left,bud,spine,i%2==0?rose:duck);
                a.Quad(tail,spine,bud,right,i%2==0?gold:white);
                a.Ball(q+Ray(t+.314f)*.722f,V(.045f,.045f,.045f)*r,gold,4);
            }
            a.Rod(q,q+normal*.131f,r*.226f,r*.137f,gold,10);
        }

        // A groin vault is the envelope of two intersecting barrel vaults.
        // Each web runs from its wall to a diagonal with the same sample
        // points as the neighbouring web. At the spring it ends in a triangle.
        static void Vault(TideArt a,Vector3 p)
        {
            const float x=4.95f,z=3.825f;
            const int steps=10;
            float H(float t) => 5.47f+2.52f*Sqrt(Max(0,1-.56f*t-.44f*t*t));
            void Web(Vector3 along,Vector3 across)
            {
                bool flip=Vector3.Cross(along,across).y>0;
                for(int i=0;i<steps;i++)
                {
                    float t=Sin(PI*.5f*i/steps),v=Sin(PI*.5f*(i+1)/steps);
                    var l=p+along*t+Y(H(t)); var r=p+along*v+Y(H(v));
                    var c=i%3==1?vaultA:vaultB;
                    if(i==steps-1)
                    {
                        if(flip) a.Tri(l+across,r+across,l+across*t,c);
                        else a.Tri(l+across*t,r+across,l+across,c);
                    }
                    else if(flip) a.Quad(l+across,r+across,r+across*v,l+across*t,c);
                    else a.Quad(l+across*t,r+across*v,r+across,l+across,c);
                }
            }
            for(int i=-1;i<=1;i+=2)
                for(int j=-1;j<=1;j+=2)
                {
                    var dx=R*(x*i); var dz=F*(z*j);
                    Web(dx,dz);
                    Web(dz,dx);
                    var ray=dx+dz;
                    var normal=Vector3.Cross(ray,U).normalized;
                    // Continuous bevelled rib. The broad back sits above the
                    // vault skin and the narrow bead projects into the room.
                    Vector3 Rib(int k,float offset,float drop)
                    {
                        float t=Sin(PI*.5f*k/steps);
                        var tangent=(ray*Cos(PI*.5f*k/steps)-Y(1.75f*t)).normalized;
                        var down=Vector3.Cross(tangent,normal);
                        return p+ray*t+Y(H(t))+normal*offset+down*drop;
                    }
                    void Mould(float w1,float d1,float w2,float d2,Color c)
                    {
                        for(int k=0;k<steps;k++)
                            a.Quad(Rib(k,w1,d1),Rib(k+1,w1,d1),Rib(k+1,w2,d2),Rib(k,w2,d2),c);
                    }
                    Mould(-.188f,-.16f,-.188f,.1f,grout);
                    Mould(-.188f,.1f,-.083f,.227f,ashlar);
                    Mould(-.083f,.227f,.083f,.227f,ivory);
                    Mould(.083f,.227f,.188f,.1f,ashlar);
                    Mould(.188f,.1f,.188f,-.16f,grout);
                }
            a.Rod(p+Y(7.58f),p+Y(8.01f),.26f,.47f,ashlar,10);
            a.Rod(p+Y(7.55f),p+Y(7.64f),.21f,.31f,gold,10);
            a.Ball(p+Y(7.54f),V(.126f,.155f,.126f),rose,8);
        }

        static void Curtains(TideArt a,Vector3 p)
        {
            a.Rod(p+V(0,6.24f,-2.49f),p+V(0,6.24f,2.49f),.046f,.046f,dark,6);
            for(int j=-1;j<=1;j+=2)
            {
                // The folds gather at the tassel and pool again at the floor.
                Vector3 Fold(int i,int k)
                {
                    float t=i/12f;
                    float hem=k==0?.068f+.042f*Cos(t*17):k==1?1.43f:k==2?3.16f:6.24f;
                    float w=k==0?.91f:k==1?.31f:k==2?.75f:1.125f;
                    float z=(k==1?2.06f:1.87f)+w*(t-.5f);
                    float bulge=(i%2==0?.076f:-.076f)+(k==0?.14f:k==2?.22f:0);
                    return p+V(bulge,hem,j*z);
                }
                for(int i=0;i<12;i++)
                    for(int k=0;k<3;k++)
                    {
                        var l=Fold(i,k); var r=Fold(i+1,k);
                        var t=Fold(i,k+1); var u=Fold(i+1,k+1);
                        var c=i%2==0?C("d38a49"):C("efb562");
                        a.Quad(l,r,u,t,c); a.Quad(t,u,r,l,c);
                    }
                var knot=p+V(.062f,1.43f,2.06f*j);
                a.Ball(knot,V(.157f,.111f,.257f),brass,8);
                a.Rod(knot+R*.12f,knot+V(.193f,-.42f,-.101f*j),.04f,.078f,gold,6);
            }
        }

        // Four hipped roof slopes share exact corner positions at each
        // course. Rolled leading edges cast a small shadow on the next one.
        static void Roof(TideArt a,Vector3 o)
        {
            a.Box(o+Y(8.104f),V(16.76f,.272f,16.76f),navy);
            a.Box(o+Y(7.961f),V(16.85f,.072f,16.85f),gold);
            a.Box(o+Y(8.254f),V(17.07f,.102f,17.07f),tile);
            float H(float t) => 8.29f+1.16f*t*(.57f+.43f*t);
            float D(float t) => 8.46f-7.32f*t;
            for(int side=0;side<4;side++)
            {
                var n=side==0?F:side==1?R:side==2?-F:-R;
                var ax=Vector3.Cross(U,n);
                for(int i=0;i<9;i++)
                {
                    float t=i/9f,k=(i+1)/9f;
                    Vector3 P(float a1,float f) => o+Y(H(a1))+(n+ax*f)*D(a1);
                    for(int j=0;j<18;j++)
                    {
                        float l=j/9f-1,r=(j+1)/9f-1;
                        var b=P(t,l); var c=P(t,r);
                        var d=P(k,r); var e=P(k,l);
                        var lip=Y(.082f);
                        var paint=Color.Lerp(navy,tile,((i*7+j*13+side*5)%23)/22f);
                        a.Quad(b,c,c+lip,b+lip,navy);
                        a.WashQuad(b+lip,c+lip,d,e,paint,paint,navy,navy);
                    }
                    a.Rod(P(t,1),P(k,1),.093f,.091f,brass,6);
                }
            }
            a.Block(o+Y(8.073f),V(17.12f,.45f,17.12f));
            for(int i=0;i<6;i++)
            {
                float t=i/6f,k=(i+1)/6f;
                float d=D(t)*2+.21f;
                a.Block(o+Y((H(t)+H(k))*.5f),V(d,H(k)-H(t)+.32f,d));
            }

        }

        static void Rooms(TideArt a,Vector3 o)
        {
            // The east gallery has a lower ceiling. Close the change in
            // height above the open salon and over the herbarium portal.
            a.Box(o+V(2.25f,7.01f,0),V(.32f,2.28f,15.32f),ashlar);
            a.Box(o+V(4.97f,6.063f,0),V(5.72f,.27f,15.42f),ivory);
            a.Box(o+V(5.025f,2.97f,0),V(5.55f,5.94f,.35f),duck);
            a.Block(o+V(5.025f,2.97f,0),V(5.55f,5.94f,.43f));
            a.Block(o+V(4.98f,6.72f,0),V(5.88f,2.91f,15.38f));
            var partition=o+V(2.25f,0,3.825f);
            Bay(a,partition,-R,3.825f,Style.Passage);
            for(int s=-1;s<=1;s+=2)
                a.Block(partition+V(0,3,2.632f*s),V(.672f,6,2.386f));
            a.Block(partition+Y(4.82f),V(.668f,2.36f,2.91f));
            for(int j=-1;j<=1;j++)
                for(int i=0;i<2;i++)
                {
                    var pier=o+V(i==0?-7.48f:2.25f,0,j*7.46f);
                    a.Box(pier+Y(.264f),V(.725f,.528f,.725f),ashlar);
                    a.Rod(pier+Y(.522f),pier+Y(.724f),.389f,.293f,ivory,10);
                    a.Rod(pier+Y(.711f),pier+Y(5.016f),.291f,.235f,ashlar,10);
                    for(int k=0;k<5;k++)
                    {
                        var v=pier+Rad(2*PI*k/5)*.222f;
                        a.Rod(v+Y(.706f),v+Y(5.062f),.087f,.069f,ivory,6);
                    }
                    a.Rod(pier+Y(4.945f),pier+Y(5.376f),.271f,.44f,ivory,10);
                    a.Box(pier+Y(5.419f),V(.89f,.157f,.89f),ashlar);
                    a.Box(pier+Y(5.269f),V(.747f,.079f,.747f),gold);
                    a.Block(pier+Y(2.78f),V(.758f,5.56f,.758f));
                }
            // Conservative ceiling barrier under both groin vaults. The
            // doorway lintels have their own lower, narrower barriers.
            a.Block(o+V(-2.73f,6.56f,0),V(9.96f,2.91f,15.49f));
        }

        static void Rug(TideArt a,Vector3 p,float w,float d,Color ground,Color border)
        {
            void Inset(float b,float y,Color c)
            {
                var x=R*(w*.5f-b); var z=F*(d*.5f-b);
                var q=p+Y(y);
                a.Quad(q-x-z,q-x+z,q+x+z,q+x-z,c);
            }
            Inset(0,.026f,border); Inset(.082f,.031f,ground);
            Inset(.192f,.036f,ivory); Inset(.223f,.041f,ground);
            for(int i=-5;i<=5;i++)
                for(int s=-1;s<=1;s+=2)
                {
                    var q=p+V((w-.53f)*i/11,.046f,s*(d*.5f-.14f));
                    a.Quad(q-R*.127f,q+F*.047f,q+R*.127f,q-F*.047f,border);
                }
        }

        static void StoneLounge(TideArt a,Vector3 o)
        {
            Rug(a,o+V(-4.78f,0,-3.8f),4.95f,5.43f,C("c7825a"),gold);
            var sofa=o+V(-6.104f,0,-3.8f);
            a.Joinery(sofa+Y(.3f),V(1.43f,.386f,4.22f),.172f,wine,Quaternion.identity);
            a.Joinery(sofa+V(-.55f,.911f,0),V(.46f,1.283f,4.12f),.174f,wine,Quaternion.Euler(0,0,7));
            for(int j=-1;j<=1;j++)
            {
                var q=sofa+F*(j*1.172f);
                a.Joinery(q+V(.174f,.594f,0),V(1.109f,.352f,1.16f),.209f,silk,Quaternion.identity);
                a.Joinery(q+V(-.209f,1.136f,0),V(.391f,.919f,1.162f),.182f,silk,Quaternion.Euler(j*4,0,12));
                for(int s=-1;s<=1;s+=2)
                    a.Ball(q+V(-.007f,1.149f,.291f*s),V(.04f,.051f,.051f),wine,6);
            }
            for(int j=-1;j<=1;j+=2)
            {
                var q=sofa+F*(j*1.935f);
                a.Joinery(q+Y(.651f),V(1.434f,.676f,.392f),.139f,wine,Quaternion.identity);
                a.Rod(q+V(-.69f,.964f,0),q+V(.749f,.964f,0),.27f,.24f,silk,12);
                a.Rod(q+V(.741f,.964f,0),q+V(.78f,.964f,0),.186f,.166f,wine,12);
                a.Rod(q+V(.775f,.964f,0),q+V(.813f,.964f,0),.082f,.042f,gold,8);
                a.Joinery(sofa+V(.235f,1.034f,j*1.228f),V(.294f,.652f,.663f),.141f,
                    j<0?rose:C("ffc58a"),Quaternion.Euler(19*j,-13*j,15));
                for(int k=-1;k<=1;k+=2)
                {
                    var leg=q+R*(.541f*k);
                    a.Rod(leg+Y(.038f),leg+Y(.254f),.076f,.102f,dark,6);
                }
            }
            a.Block(sofa+Y(.775f),V(1.58f,1.55f,4.416f));

            var chest=o+V(-3.7f,0,-3.8f);
            a.Joinery(chest+Y(.348f),V(1.09f,.565f,2.1f),.089f,oak,Quaternion.identity);
            a.Joinery(chest+Y(.645f),V(1.147f,.14f,2.135f),.06f,walnut,Quaternion.identity);
            for(int j=-1;j<=1;j+=2)
            {
                var band=chest+F*(.848f*j);
                a.Box(band+Y(.705f),V(1.15f,.053f,.123f),ink);
                for(int k=-1;k<=1;k+=2)
                {
                    var q=band+R*(k*.553f);
                    a.Box(q+Y(.409f),V(.063f,.593f,.117f),ink);
                    a.Ball(q+Y(.328f),V(.059f,.046f,.046f),gold,5);
                }
            }
            a.Box(chest+V(.578f,.531f,0),V(.068f,.288f,.202f),brass);
            a.Ball(chest+V(.621f,.476f,0),V(.043f,.057f,.045f),dark,6);
            Book(a,chest+V(.016f,.718f,-.447f),16,blue);
            a.Rod(chest+V(.044f,.719f,.439f),chest+V(.044f,.902f,.439f),.091f,.204f,brass,10);
            a.Block(chest+Y(.402f),V(1.22f,.805f,2.15f));

            // A smaller reading alcove occupies the second bay.
            var desk=o+V(-5.09f,0,4.04f);
            Rug(a,desk,4.26f,4.68f,C("b77d76"),ivory);
            a.Joinery(desk+Y(.926f),V(1.287f,.161f,2.79f),.105f,walnut,Quaternion.identity);
            for(int s=-1;s<=1;s+=2)
            {
                var pair=desk+F*(1.112f*s);
                for(int j=-1;j<=1;j+=2)
                {
                    var foot=pair+R*(.467f*j);
                    a.Rod(foot+Y(.028f),foot+Y(.892f),.066f,.118f,dark,8);
                    a.Rod(foot+Y(.587f),foot+Y(.746f),.134f,.104f,brass,6);
                }
                a.Box(pair+Y(.376f),V(.971f,.109f,.084f),oak);
            }
            a.Box(desk+Y(.762f),V(1.044f,.189f,2.397f),oak);
            for(int i=-1;i<=1;i++)
            {
                a.Box(desk+V(.522f,.753f,i*.732f),V(.069f,.155f,.702f),walnut);
                a.Ball(desk+V(.585f,.748f,i*.732f),V(.05f,.05f,.05f),gold,6);
            }
            Book(a,desk+V(.177f,1.012f,.005f),-15,wine);
            Book(a,desk+V(-.22f,1.012f,.772f),8,jade);
            Lamp(a,desk+V(-.182f,1.006f,-.89f));
            a.Block(desk+Y(.541f),V(1.314f,1.082f,2.813f));
            var stool=desk+R*1.879f;
            a.Rod(stool+Y(.047f),stool+Y(.472f),.298f,.176f,walnut,10);
            a.Rod(stool+Y(.428f),stool+Y(.587f),.432f,.435f,wine,12);
            a.Rod(stool+Y(.576f),stool+Y(.607f),.428f,.423f,brass,12);
            a.Ball(stool+Y(.61f),V(.445f,.141f,.445f),silk,12);
            a.Block(stool+Y(.369f),V(.849f,.738f,.849f));
            Plant(a,o+V(-6.41f,0,1.027f),2.21f);
            Plant(a,o+V(-6.26f,0,6.49f),2.69f);
        }

        static void Book(TideArt a,Vector3 p,float yaw,Color binding)
        {
            a.Box(p+Y(.016f),V(.508f,.032f,.373f),binding,yaw);
            a.Box(p+Y(.072f),V(.485f,.082f,.351f),ivory,yaw);
            a.Box(p+Y(.128f),V(.508f,.032f,.373f),binding,yaw);
            a.Box(p+Y(.146f),V(.223f,.009f,.079f),gold,yaw);
        }

        static void Lamp(TideArt a,Vector3 p)
        {
            a.Rod(p,p+Y(.081f),.185f,.14f,brass,8);
            a.Rod(p+Y(.072f),p+Y(.573f),.053f,.032f,brass,6);
            a.Ball(p+Y(.247f),V(.129f,.187f,.129f),duck,8);
            a.Rod(p+Y(.5f),p+Y(.889f),.303f,.181f,flame,10);
            a.Rod(p+Y(.491f),p+Y(.522f),.311f,.3f,brass,10);
            a.Glow(p+Y(.667f),.548f,C("ffbc5938"));
        }

        static void DrawingRoom(TideArt a,Vector3 o)
        {
            var p=o+V(4.35f,0,-3.8f);
            Rug(a,p+R*.382f,4.85f,5.48f,C("76aeb4"),gold);
            // Continuous circular upholstery, including underside, piping,
            // back return and end cheeks. Arc centre is the tea table.
            const float angle=.995f;
            const int slices=16;
            Vector3 Arc(int i,float r,float y)
                => p+Rad(angle*(2f*i/slices-1))*(r+.074f)+Y(y);
            void Seam(float r1,float y1,float r2,float y2,Color c)
            {
                for(int i=0;i<slices;i++)
                {
                    var l=Arc(i,r1,y1); var b=Arc(i+1,r1,y1);
                    var h=Arc(i+1,r2,y2); var t=Arc(i,r2,y2);
                    a.Quad(l,b,h,t,c);
                }
            }
            Seam(1.57f,.23f,1.57f,.408f,dark);
            Seam(1.57f,.408f,1.539f,.479f,gold);
            Seam(1.539f,.479f,1.521f,.589f,blue);
            Seam(1.521f,.589f,1.612f,.721f,duck);
            Seam(1.612f,.721f,2.34f,.721f,duck);
            Seam(2.34f,.721f,2.548f,1.431f,blue);
            Seam(2.548f,1.431f,2.61f,1.509f,duck);
            Seam(2.61f,1.509f,2.719f,1.509f,brass);
            Seam(2.719f,1.509f,2.801f,1.431f,walnut);
            Seam(2.801f,1.431f,2.637f,.23f,blue);
            Seam(2.637f,.23f,1.57f,.23f,dark);
            for(int j=-2;j<=2;j++)
            {
                float t=angle*j*.4f, yaw=-t*Rad2Deg;
                var ray=Rad(t);
                var foot=p+ray*2.455f;
                a.Rod(foot+Y(.046f),foot+Y(.26f),.078f,.11f,walnut,6);
                a.Ball(foot+Y(1.024f),V(.071f,.057f,.071f),gold,6);
                if(j!=0)
                    a.Joinery(p+ray*2.23f+Y(.977f),V(.266f,.616f,.593f),.128f,
                        Abs(j)==1?ivory:rose,Quaternion.Euler(0,yaw,-17));
                a.Block(p+ray*2.21f+Y(.759f),V(1.257f,1.518f,1.098f),yaw);
            }
            for(int s=-1;s<=1;s+=2)
            {
                int k=s<0?0:slices;
                void Cap(float r1,float y1,float r2,float y2,float r3,float y3,float r4,float y4)
                {
                    var l=Arc(k,r1,y1); var b=Arc(k,r2,y2); var h=Arc(k,r3,y3); var t=Arc(k,r4,y4);
                    if(s>0) a.Quad(l,b,h,t,blue);
                    else a.Quad(t,h,b,l,blue);
                }
                Cap(1.57f,.23f,2.637f,.23f,2.704f,.721f,1.612f,.721f);
                Cap(2.34f,.721f,2.704f,.721f,2.801f,1.431f,2.548f,1.431f);
                Cap(2.548f,1.431f,2.801f,1.431f,2.719f,1.509f,2.61f,1.509f);
                var ray=Rad(angle*s); var end=p+ray*2.173f;
                var q=Quaternion.Euler(0,-s*angle*Rad2Deg,0);
                a.Joinery(end+Y(.61f),V(1.29f,.857f,.282f),.122f,blue,q);
                a.Joinery(end+ray*.51f+Y(1.07f),V(.39f,.83f,.268f),.116f,blue,q);
                a.Rod(end-ray*.632f+Y(.989f),end+ray*.59f+Y(1.407f),.108f,.127f,brass,8);
            }
            TeaTable(a,p,.72f,.674f);
            Bouquet(a,p+V(.201f,.674f,.03f));
            Book(a,p+V(-.17f,.674f,.319f),-7,wine);
            var cup=p+V(-.247f,.674f,-.31f);
            a.Rod(cup,cup+Y(.031f),.181f,.19f,ivory,10);
            a.Rod(cup+Y(.033f),cup+Y(.186f),.081f,.124f,white,10);
            a.Rod(cup+Y(.182f),cup+Y(.194f),.117f,.107f,oak,10);
            a.Ball(cup+V(.126f,.119f,0),V(.049f,.063f,.029f),gold,6);
            Chandelier(a,p+R*.423f);
            SalonWall(a,o+V(4.994f,0,-.175f));
        }

        static void TeaTable(TideArt a,Vector3 p,float r,float h)
        {
            a.Rod(p+Y(.041f),p+Y(.148f),r*.61f,r*.571f,dark,14);
            a.Rod(p+Y(.134f),p+Y(h-.23f),r*.411f,r*.227f,oak,12);
            a.Rod(p+Y(h-.268f),p+Y(h-.159f),r*.45f,r*.669f,brass,14);
            a.Rod(p+Y(h-.175f),p+Y(h-.019f),r*.953f,r,walnut,20);
            a.Rod(p+Y(h-.027f),p+Y(h),r,r*.985f,oak,20);
            // Four overlapping diameters approximate the tabletop without
            // square corners pinching the aisle against the curved divan.
            for(int i=0;i<4;i++)
                a.Block(p+Y(h*.57f),V(1.958f*r,1.14f*h,.815f*r),45f*i);
        }

        static void Chandelier(TideArt a,Vector3 p)
        {
            // Stepped plaster ceiling rose and six swept lamp arms.
            a.Rod(p+Y(5.82f),p+Y(5.96f),1.836f,1.931f,white,24);
            a.Rod(p+Y(5.793f),p+Y(5.834f),1.698f,1.728f,brass,24);
            a.Rod(p+Y(5.762f),p+Y(5.812f),1.619f,1.665f,ivory,24);
            a.Rod(p+Y(5.56f),p+Y(5.783f),.379f,.637f,gold,16);
            a.Rod(p+Y(3.828f),p+Y(5.614f),.059f,.039f,brass,8);
            a.Ball(p+Y(4.102f),V(.213f,.303f,.213f),gold,10);
            a.Rod(p+Y(3.584f),p+Y(3.943f),0,.185f,brass,8);
            for(int i=0;i<6;i++)
            {
                var ray=Rad(PI*i/3);
                var basePoint=p+ray*.958f+Y(4.157f);
                Vector3 Scroll(float t) => p+ray*(.117f+.841f*t)+Y(4.037f+.12f*t-.288f*Sin(t*PI));
                for(int j=0;j<5;j++)
                    a.Rod(Scroll(j/5f),Scroll((j+1)/5f),.042f,.041f,brass,5);
                a.Rod(basePoint-Y(.091f),basePoint+Y(.052f),.051f,.192f,gold,8);
                a.Rod(basePoint+Y(.052f),basePoint+Y(.443f),.164f,.135f,flame,10);
                a.Rod(basePoint+Y(.434f),basePoint+Y(.465f),.144f,.137f,brass,8);
                a.Glow(basePoint+Y(.202f),.438f,C("ffbf6345"));
                a.Rod(p+ray*.417f+Y(5.65f),p+ray*1.165f+Y(5.778f),.116f,.008f,brass,6);
                var crystal=Scroll(.6f);
                a.Rod(crystal-Y(.26f),crystal,.006f,.077f,duck,6);
            }
            a.Block(p+Y(4.575f),V(2.184f,2.05f,2.184f));
        }

        static void SalonWall(TideArt a,Vector3 p)
        {
            void Frame(float x,float y,float w,float h,float depth,Color c)
            {
                for(int s=-1;s<=1;s+=2)
                {
                    a.Box(p+V(x+s*w*.5f,y,-depth),V(.048f,h,.053f),c);
                    a.Box(p+V(x,y+s*h*.5f,-depth),V(w+.05f,.048f,.053f),c);
                }
            }
            for(int i=-1;i<=1;i++)
            {
                float x=i*1.93f;
                Frame(x,3.316f,i==0?2.508f:.925f,3.955f,.024f,brass);
                Frame(x,.616f,i==0?2.508f:.925f,.656f,.024f,gold);
                if(i!=0)
                {
                    var lamp=p+V(x,2.48f,-.335f);
                    a.Beam(lamp,lamp+F*.338f,.098f,.098f,brass);
                    Lamp(a,lamp);
                }
            }
            a.Box(p+V(0,1.157f,-.036f),V(5.1f,.094f,.105f),ivory);
            a.Box(p+V(0,5.497f,-.07f),V(5.155f,.135f,.191f),gold);
            a.Box(p+V(0,5.697f,-.125f),V(5.167f,.275f,.28f),white);
            for(int s=-1;s<=1;s+=2)
            {
                a.Box(p+V(2.497f*s,5.7f,-3.69f),V(.215f,.313f,7.414f),ivory);
                a.Box(p+V(2.497f*s,5.52f,-3.69f),V(.231f,.061f,7.426f),brass);
            }
            // A miniature relief of the canal bridge against a peach sky.
            var art=p+V(0,3.116f,-.059f);
            a.Box(art,V(2.082f,1.631f,.065f),C("ffceb7"));
            a.Box(art+V(0,-.553f,-.038f),V(2.03f,.469f,.034f),blue);
            a.Rod(art+V(.511f,.43f,-.032f),art+V(.511f,.43f,-.067f),.196f,.196f,flame,16);
            for(int i=-4;i<=4;i++)
            {
                float h=.239f+((i+5)*7%9)*.061f;
                a.Box(art+V(i*.218f,h*.5f-.318f,-.06f),V(.206f,h,.044f),i%2==0?ivory:ashlar);
                a.Box(art+V(i*.218f,h-.316f,-.06f),V(.216f,.056f,.048f),tile);
                a.Box(art+V(i*.218f,h-.455f,-.085f),V(.058f,.121f,.015f),ink);
            }
            Vector3 Pier(float x) => art+V(x,-.149f-.256f*x*x,-.117f);
            for(int j=-5;j<5;j++)
                a.Beam(Pier(j*.196f),Pier((j+1)*.196f),.057f,.119f,walnut);
            Frame(0,3.116f,2.134f,1.702f,.137f,gold);
            Rosette(a,p+V(0,4.559f,-.08f),-F,.315f);
        }

        static void Herbarium(TideArt a,Vector3 o)
        {
            var p=o+V(4.9f,0,3.8f);
            for(int i=0;i<16;i++)
                a.Box(o+V(2.601f+.326f*i,5.864f,3.845f),V(.321f,.138f,7.64f),
                    i%3==1?walnut:oak);
            for(int i=-2;i<=2;i++)
                a.Box(p+V(.114f,5.628f,i*1.693f),V(5.381f,.373f,.211f),dark);
            a.Rod(p+Y(3.872f),p+Y(5.535f),.032f,.032f,brass,6);
            a.Rod(p+Y(3.677f),p+Y(3.991f),.433f,.129f,walnut,12);
            a.Rod(p+Y(3.63f),p+Y(3.695f),.444f,.442f,gold,12);
            a.Ball(p+Y(3.644f),V(.171f,.18f,.171f),flame,8);
            a.Glow(p+Y(3.485f),.835f,C("ffc25543"));
            a.Block(p+Y(4.472f),V(.851f,2.111f,.851f));
            TeaTable(a,p,1.076f,.942f);
            Book(a,p+V(-.318f,.945f,-.382f),-21,wine);
            Book(a,p+V(-.272f,1.092f,-.351f),-7,blue);
            Bouquet(a,p+V(.365f,.942f,.207f));
            for(int k=0;k<3;k++)
                Specimen(a,p+V(-.449f+.304f*k,.942f,.329f+.132f*(k%2)),.403f+k*.087f,k);
            var shelf=o+V(4.977f,0,7.151f);
            a.Box(shelf+Y(2.35f),V(4.695f,4.658f,.709f),dark);
            a.Box(shelf+V(0,.606f,-.287f),V(4.688f,1.171f,.623f),walnut);
            a.Box(shelf+V(0,1.228f,-.299f),V(4.759f,.124f,.799f),oak);
            a.Box(shelf+V(0,4.693f,-.137f),V(4.839f,.214f,1.005f),oak);
            for(int j=0;j<4;j++)
            {
                float x=1.515f*(j-1.5f);
                a.Box(shelf+V(x,2.919f,-.462f),V(.104f,3.416f,.225f),oak);
            }
            for(int i=0;i<4;i++)
            {
                var plank=shelf+V(0,1.328f+i*.81f,-.505f);
                a.Box(plank,V(4.71f,.082f,.377f),walnut);
                for(int j=-5;j<=5;j++)
                {
                    if((j+2*i+11)%7==0) continue;
                    float x=1.515f*Round(j/4f)+.314f*(j-4*Round(j/4f));
                    // Shift away from the stiles, including the half-way positions.
                    if(Abs(j)==2) x=j*.488f;
                    Specimen(a,plank+V(x,.041f,0),.32f+.051f*((i*11+5*j+29)%7),i+j+6);
                }
            }
            for(int i=-2;i<=2;i++)
                for(int j=0;j<3;j++)
                {
                    var q=shelf+V(.905f*i,.271f+.35f*j,-.615f);
                    a.Box(q,V(.875f,.324f,.077f),oak);
                    a.Box(q-F*.051f,V(.221f,.108f,.026f),brass);
                    a.Ball(q-F*.092f,V(.051f,.051f,.051f),dark,5);
                }
            a.Block(shelf+V(0,2.415f,-.132f),V(4.836f,4.83f,1.248f));
            var ledge=o+V(4.99f,0,.607f);
            a.Box(ledge+Y(.52f),V(4.647f,1.019f,.738f),walnut);
            a.Box(ledge+Y(1.068f),V(4.747f,.137f,.841f),oak);
            for(int i=-2;i<=2;i++)
            {
                a.Box(ledge+V(i*.907f,.546f,.381f),V(.821f,.811f,.066f),oak);
                a.Ball(ledge+V(i*.907f+.282f,.619f,.446f),V(.059f,.054f,.06f),gold,5);
                Specimen(a,ledge+V(i*.819f,1.139f,.041f),.456f+.109f*(i%2),i+3);
            }
            a.Block(ledge+Y(.617f),V(4.765f,1.234f,.932f));
            Plant(a,ledge+V(-1.226f,1.133f,.018f),1.34f);
            Plant(a,ledge+V(1.267f,1.133f,.018f),1.631f);
            Plant(a,shelf+V(1.42f,4.797f,-.123f),.728f);
            for(int i=0;i<5;i++)
            {
                float z=1.036f+i*1.362f;
                var head=o+V(7.198f,5.546f,z);
                var last=head;
                for(int j=1;j<=7+i%3;j++)
                {
                    var next=head+V(.081f*Sin(j),-.41f*j,.226f*Sin(i+j*1.083f));
                    a.Beam(last,next,.034f,.034f,jade);
                    for(int s=-1;s<=1;s+=2)
                        Leaf(a,next,V(-.164f,-.26f,.331f*s),.116f,j%2==0?celadon:jade);
                    last=next;
                }
            }
        }

        static void Specimen(TideArt a,Vector3 p,float h,int k)
        {
            var tint=k%4==0?blue:k%4==1?jade:k%4==2?amber:duck;
            float r=.086f+.014f*(k%3);
            a.Rod(p,p+Y(h*.668f),r,r,tint,6);
            a.Rod(p+Y(h*.668f),p+Y(h*.817f),r,.046f,tint,6);
            a.Rod(p+Y(h*.817f),p+Y(h),.046f,.053f,brass,5);
            a.Rod(p+Y(h*.228f),p+Y(h*.524f),r+.006f,r+.006f,ivory,6);
        }

        static void Bouquet(TideArt a,Vector3 p)
        {
            a.Rod(p,p+Y(.233f),.105f,.168f,white,10);
            a.Rod(p+Y(.232f),p+Y(.354f),.168f,.087f,duck,10);
            a.Rod(p+Y(.35f),p+Y(.383f),.092f,.102f,gold,10);
            for(int i=0;i<7;i++)
            {
                var ray=Rad(i*PI/3);
                var flower=p+Y(i==6?.677f:.566f+.046f*(i%2))+ray*(i==6?0:.183f);
                a.Beam(p+Y(.37f),flower,.018f,.018f,jade);
                Leaf(a,p+Y(.406f),ray*.289f+Y(.091f),.065f,jade);
                a.Ball(flower,V(.111f,.081f,.116f),i%3==1?white:rose,6);
                a.Ball(flower+Y(.061f),V(.054f,.04f,.054f),gold,4);
            }
        }

        static void Leaf(TideArt a,Vector3 root,Vector3 dir,float width,Color c)
        {
            var axis=Vector3.Cross(U,dir).normalized*width;
            var mid=root+dir*.441f;
            var ridge=mid+Y(width*.51f);
            var tip=root+dir;
            for(int s=-1;s<=1;s+=2)
            {
                var wing=mid+s*axis;
                var color=s>0?c:Color.Lerp(c,celadon,.372f);
                a.Tri(root,wing,ridge,color); a.Tri(ridge,wing,tip,color);
                a.Tri(ridge,wing,root,color); a.Tri(tip,wing,ridge,color);
            }
        }

        static void Plant(TideArt a,Vector3 p,float h)
        {
            float r=h*.148f;
            a.Rod(p+Y(.016f),p+Y(h*.239f),r*.752f,r,walnut,10);
            a.Rod(p+Y(h*.208f),p+Y(h*.26f),r*1.073f,r*1.073f,brass,10);
            a.Rod(p+Y(h*.258f),p+Y(h*.263f),r*.915f,r*.915f,dark,10);
            a.Rod(p+Y(h*.26f),p+Y(.912f*h),.049f*h,.013f*h,jade,6);
            for(int j=0;j<9;j++)
            {
                var ray=Rad(j*2.398f);
                var start=p+Y((.282f+j*.066f)*h);
                var end=start+(ray*(.211f-j*.012f)+Y(.156f))*h;
                a.Rod(start,end,.019f*h,.006f*h,jade,4);
                for(int i=-1;i<=1;i++)
                {
                    var dir=Rad(j*2.398f+i*1.25f)*.142f+Y(i==0?.105f:-.044f);
                    Leaf(a,end,dir*h,.066f*h,(j+i)%3==0?celadon:jade);
                }
            }
            if(h>2) a.Block(p+Y(.459f*h),V(r*2.28f,.918f*h,r*2.28f));
        }
    }
}
