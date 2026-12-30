using UnityEngine;
using static Milk.Tide.TideArt;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    internal static class CedarAtlas
    {
        const float WallX = 5.18f, WallZ = 4.47f, Thickness = .30f;
        const float Eave = 4.59f, Ceiling = 4.39f;
        const float RoofX = 5.82f, RoofZ = 5.09f, Slope = .431f;
        const float Planks = .025f;
        internal const float GlobeRadius = .445f;
        internal static readonly Vector3 GlobeCenter = V(-4.28f, 1.48f, .12f);
        internal static readonly Vector3 ReadFoot = V(2.48f, .042f, -1.18f);
        internal static readonly Vector3 ReadFocus = V(2.48f, 1.06f, .16f);

        static readonly Color Ink = C("2f2226"), Walnut = C("4a2923"), Cedar = C("793e29"),
            Flute = C("a06040"), Maple = C("ba7b51"), Gold = C("cf9950"), Honey = C("edc47e"),
            Cream = C("efcf9b"), Parchment = C("cba170"), Brass = C("916237"),
            Wool = C("83382e"), Garnet = C("612d37"), Thread = C("d08456"),
            Lining = C("394851"), Snow = C("f0eddf"), Iced = C("b8cdd4"),
            Slate = C("41606a"), Shadow = C("35464b"), Stone = C("7b756d"),
            Leather = C("925036"), Moss = C("37634e"), Leaf = C("648456"),
            Ember = C("e26836");
        static readonly Color[] Bindings = { C("923d36"), C("b2603c"), C("58303a"),
            C("744736"), C("5d6650"), C("374854"), C("aa754c"), C("6c3c30"), C("985040") };

        static Vector3 V(float x, float y=0, float z=0) => new Vector3(x,y,z);
        static Vector3 X(float x) => Vector3.right*x;
        static Vector3 Y(float y) => Vector3.up*y;
        static Vector3 Z(float z) => Vector3.forward*z;
        static Color Mix(Color a, Color b,float t) => Color.Lerp(a,b,t);
        static float Grain(float i) => .5f+.49f*Sin(i*2.399963f+Sin(i*.113f));

        internal static void Build(TideArt a, Vector3 o)
        {
            Floorboards(a,o);
            Shell(a,o);
            Roof(a,o);
            Rug(a,o+V(-.05f,.036f,.40f));
            Hearth(a,o+Z(4.279f));
            Shelf(a,o+V(-3.25f,0,4.385f),Z(-1),3.44f,0,true);
            Shelf(a,o+V(3.25f,0,4.385f),Z(-1),3.44f,1,true);
            Shelf(a,o+V(5.095f,0,2.59f),X(-1),1.74f,2,false);
            Ladder(a,o+V(-3.80f,0,3.73f));
            Chair(a,o+V(-2.59f,.047f,1.83f));
            Ottoman(a,o+V(-2.51f,.043f,.36f));
            Desk(a,o+V(2.74f,Planks,.18f));
            AtlasRest(a,o+GlobeCenter);
        }

        static void Face(TideArt a, Vector3 p,Vector3 u,Vector3 v,Color color)
            => a.Quad(p-u-v,p+u-v,p+u+v,p-u+v,color);

        static void Fade(TideArt a,Vector3 p,Vector3 u,Vector3 v,Color low,Color high)
            => a.WashQuad(p-u-v,p+u-v,p+u+v,p-u+v,low,low,high,high);

        static Quaternion Turn(Vector3 face) => Quaternion.LookRotation(face);

        static void Trim(TideArt a,Vector3 p,Vector3 n,float w,float h,float d,Color col)
            => a.Cube(p,V(w,h,d),Turn(n),col);

        static void Floorboards(TideArt a,Vector3 o)
        {
            a.Floor(o+Y(.024f),new Vector2(10.68f,9.27f),.065f,Walnut);
            for(int i=0;i<24;i++)
            {
                float x=(i-11.5f)*.438f;
                float cut=-4.61f;
                for(int j=0;j<4;j++)
                {
                    float end=j==3?4.61f:-4.61f+(j+1)*2.305f+.58f*(Grain(i*7+j)-.5f);
                    var c=o+V(x,Planks+.001f,(cut+end)*.5f);
                    var color=Mix(Cedar,Flute,.19f+.50f*Grain(i*13+j));
                    Fade(a,c,X(.2155f),Z(-(end-cut-.008f)*.5f),Mix(color,Walnut,.09f),color);
                    for(int k=0;k<2;k++)
                    {
                        float z=Lerp(cut,end,.23f+k*.43f);
                        var knot=o+V(x+.117f*(Grain(i+j*9+k)-.5f),Planks+.003f,z);
                        Fade(a,knot,X(.012f),Z(-.26f*(end-cut)),Mix(Walnut,color,.57f),color);
                    }
                    cut=end;
                }
            }
            a.Joinery(o+V(0,.036f,-4.48f),V(3.64f,.024f,.59f),.065f,Walnut,Quaternion.identity);
            a.Box(o+V(0,.049f,-4.69f),V(3.64f,.009f,.039f),Brass);
        }

        static void Wall(TideArt a,Vector3 c,Vector3 n,float w,float lo,float hi,Color tone)
        {
            if(hi<=lo || w<=0)return;
            var p=c+Y((lo+hi)*.5f);
            Trim(a,p,n,w,hi-lo,Thickness,tone);
            var u=Vector3.Cross(Vector3.up,n);
            int boards=Max(1,CeilToInt(w/.36f));
            for(int k=0;k<boards;k++)
            {
                float step=w/boards;
                var pos=p+u*(-w*.5f+(k+.5f)*step)+n*(Thickness*.5f+.014f);
                var cedar=Mix(Cedar,Flute,.20f+.51f*Grain(k*3+w));
                Fade(a,pos,u*(step*.475f),Y((hi-lo)*.5f-.005f),Mix(cedar,Walnut,.22f),cedar);
                if(hi-lo>.38f && k%3==0)
                {
                    float grainHeight=Min(.37f,(hi-lo)*.30f);
                    var vein=pos+u*(step*.21f)+n*.001f+Y(grainHeight*.27f);
                    a.Quad(vein-Y(grainHeight),vein+u*.009f,vein+Y(grainHeight),vein-u*.005f,Mix(Walnut,cedar,.45f));
                }
            }
        }

        static void Plinth(TideArt a,Vector3 c,Vector3 n,float width)
        {
            var u=Vector3.Cross(Vector3.up,n);
            Trim(a,c+Y(.29f)+n*.099f,n,width,.56f,.16f,Shadow);
            for(int row=0;row<3;row++)
            {
                int count=CeilToInt(width/.66f)+(row%2);
                float step=width/count;
                for(int k=0;k<count;k++)
                {
                    float g=Grain(row*31+k*4);
                    var p=c+u*((k+.5f)*step-width*.5f)+Y(.107f+row*.176f)+n*(.178f+.018f*g);
                    var rock=Mix(Stone,Iced,.10f+.34f*g);
                    var l=p-u*(step*.475f);var r=p+u*(step*.475f);
                    a.WashQuad(l-Y(.075f),r-Y(.066f),r+Y(.073f),l+Y(.073f),
                        Mix(rock,Shadow,.43f),Mix(rock,Shadow,.33f),rock,rock);
                    a.Tri(l+Y(.073f),r+Y(.073f),p+Y(.082f)-n*.045f,Mix(rock,Iced,.27f));
                }
            }
            Trim(a,c+Y(.597f)+n*.10f,n,width,.08f,.24f,Stone);
        }

        static void PanelRun(TideArt a,Vector3 c,Vector3 n,float width)
        {
            var u=Vector3.Cross(Vector3.up,n);
            int num=CeilToInt(width/.96f);
            float step=width/num;
            for(int k=0;k<num;k++)
            {
                var p=c+u*((k+.5f)*step-width*.5f)+Y(.56f);
                Trim(a,p,n,step-.042f,.84f,.027f,Walnut);
                Trim(a,p+n*.021f,n,step-.147f,.707f,.028f,Cedar);
                var f=p+n*.037f;
                Fade(a,f,u*((step-.205f)*.5f),Y(.316f),Walnut,Flute);
                var q=f+n*.002f;
                a.Quad(q-u*.088f,q-Y(.184f),q+u*.088f,q+Y(.184f),Mix(Cedar,Flute,.42f));
            }
            Trim(a,c+Y(.117f),n,width,.16f,.118f,Walnut);
            Trim(a,c+Y(1.019f),n,width,.116f,.106f,Walnut);
            Trim(a,c+Y(1.081f)+n*.022f,n,width,.035f,.084f,Maple);
        }

        static void Shell(TideArt a,Vector3 o)
        {
            var south=Z(-1);var north=Z(1);
            const float door=1.86f;
            foreach(int s in new[]{-1,1})
            {
                var front=o+Z(-WallZ);
                var fc=front+X(s*3.55f);
                Windowed(a,fc,south,3.38f,1.48f,1.19f,3.62f);
                Plinth(a,fc,south,3.38f);
                PanelRun(a,fc-south*.179f,north,3.30f);
                var side=o+X(s*WallX);
                var outward=X(s);
                Windowed(a,side+Z(-2.17f),outward,4.60f,2.49f,1.19f,3.79f);
                if(s<0)Windowed(a,side+Z(2.25f),outward,4.24f,2.47f,1.19f,3.79f);
                else
                {
                    Wall(a,side+Z(2.31f),outward,4.36f,0,Eave,Cedar);
                    BandBrace(a,side+Z(2.24f),outward,3.92f,3.78f);
                }
                a.Block(side+Y(Eave*.5f),V(Thickness,Eave,2*WallZ+.30f));
                a.Block(fc+Y(Eave*.5f),V(3.38f,Eave,Thickness));
                Plinth(a,side,outward,2*WallZ+.31f);
                PanelRun(a,side-outward*.185f,-outward,8.85f);
                var cane=front+V(s*(door+.034f),1.73f,0);
                a.Joinery(cane,V(.20f,3.46f,.48f),.041f,Walnut,Quaternion.identity);
                a.Box(cane+X(s*.007f)+south*.242f,V(.098f,3.40f,.046f),Flute);
                a.Block(cane,V(.20f,3.46f,.48f));
                OpenLeaf(a,front+X(s*(door+.70f))+Z(.208f),s);
                Corner(a,o+X(s*WallX)+Z(-WallZ));
                Corner(a,o+X(s*WallX)+Z(WallZ));
                var lantern=front+V(s*2.45f,2.63f,-.27f);
                Sconce(a,lantern,Z(-1),.84f);
            }
            Wall(a,o+Z(WallZ),north,2*WallX+.28f,0,Eave,Cedar);
            Plinth(a,o+Z(WallZ),north,2*WallX+.28f);
            a.Block(o+V(0,Eave*.5f,WallZ),V(2*WallX+.28f,Eave,Thickness));
            BandBrace(a,o+X(-2.64f)+Z(WallZ),north,4.94f,3.82f);
            BandBrace(a,o+X(2.64f)+Z(WallZ),north,4.94f,3.82f);

            // Stepped chords close the wall above an open, segmental oak portal.
            var doorBase=o+Z(-WallZ);
            const float shoulder=3.47f, rise=.58f;
            Vector3 Rim(int i,float z,float pad=0)
            {
                float t=PI*i/12;
                return doorBase+V(Cos(t)*(door+pad),shoulder+Sin(t)*(rise+pad),z);
            }
            for(int i=0;i<12;i++)
            {
                var f=Rim(i,-.151f);var r=Rim(i+1,-.151f);
                var b=Rim(i,.151f);var q=Rim(i+1,.151f);
                Vector3 Top(Vector3 p)=>V(p.x,o.y+Eave,p.z);
                a.Quad(f,r,Top(r),Top(f),Cedar);
                a.Quad(q,b,Top(b),Top(q),Walnut);
                a.Quad(r,f,b,q,Walnut);
                var l=Rim(i,-.226f,.025f);var e=Rim(i+1,-.226f,.025f);
                a.Beam(l,e,.166f,.16f,i%3==0?Flute:Cedar);
                a.Beam(Rim(i,-.313f,.066f),Rim(i+1,-.313f,.066f),.032f,.029f,Maple);
            }
            a.Block(doorBase+Y((3.97f+Eave)*.5f),V(3.72f,Eave-3.97f,.34f));
            foreach(int s in new[]{-1,1})
                a.Block(doorBase+V(s*1.56f,4.085f,0),V(.61f,1.01f,.34f));

            a.Box(o+Y(Ceiling+.063f),V(10.32f,.126f,8.91f),C("d9ac74"));
            a.Block(o+Y(Ceiling+.063f),V(10.32f,.126f,8.91f));
            for(int i=-2;i<=2;i++)
            {
                var c=o+V(0,Ceiling-.053f,i*1.812f);
                a.Joinery(c,V(10.14f,.214f,.239f),.070f,Walnut,Quaternion.identity);
                a.Box(c+Y(-.052f),V(10.17f,.041f,.27f),Cedar);
            }
            foreach(int s in new[]{-1,1})
            {
                var b=o+V(s*2.57f,Ceiling-.067f,0);
                a.Joinery(b,V(.238f,.197f,8.84f),.067f,Walnut,Quaternion.identity);
                Trim(a,o+V(s*5.002f,4.24f,0),X(-s),8.83f,.224f,.12f,Walnut);
                Trim(a,o+V(0,4.24f,s*4.229f),Z(-s),9.92f,.224f,.12f,Walnut);
                Trim(a,o+V(s*5.341f,4.44f,0),X(s),9.12f,.242f,.198f,Walnut);
                for(int j=-4;j<=4;j++)
                    a.Beam(o+V(s*5.348f,4.13f,j*1.03f),o+V(s*5.71f,4.45f,j*1.03f),.119f,.14f,Cedar);
            }
            Firewood(a,o+V(5.56f,.043f,2.45f));
        }

        static void BandBrace(TideArt a,Vector3 c,Vector3 n,float width,float top)
        {
            var u=Vector3.Cross(Vector3.up,n);
            var p=c+n*.176f;
            Trim(a,p+Y(top),n,width,.164f,.108f,Walnut);
            foreach(int s in new[]{-1,1})
            {
                a.Beam(p+u*(s*(width*.5f-.08f))+Y(.64f),p+u*(s*(width*.5f-.08f))+Y(top),.137f,.155f,Walnut);
                a.Beam(p+u*(s*(width*.5f-.17f))+Y(top-.92f),p+u*(s*(width*.5f-.90f))+Y(top-.05f),.123f,.136f,Flute);
                var peg=p+u*(s*(width*.5f-.12f))+Y(top-.30f)+n*.073f;
                a.Rod(peg,peg+n*.024f,.035f,.028f,Maple,6);
            }
        }

        static void Corner(TideArt a,Vector3 p)
        {
            a.Joinery(p+Y(2.35f),V(.426f,4.56f,.425f),.047f,Walnut,Quaternion.identity);
            for(int i=0;i<5;i++)
                a.Box(p+Y(.73f+i*.865f),V(.453f,.107f,.451f),Cedar);
        }

        static void Windowed(TideArt a,Vector3 p,Vector3 n,float width,float window,float sill,float top)
        {
            var u=Vector3.Cross(Vector3.up,n);
            float wing=(width-window)*.5f;
            foreach(int s in new[]{-1,1})Wall(a,p+u*(s*(window+wing)*.5f),n,wing,0,Eave,Cedar);
            Wall(a,p,n,window,0,sill,Cedar);
            Wall(a,p,n,window,top,Eave,Cedar);
            var c=p+Y((sill+top)*.5f);
            float h=top-sill;
            Trim(a,p+Y(sill-.026f)+n*.011f,n,window+.23f,.116f,.576f,Walnut);
            Trim(a,p+Y(sill+.024f)-n*.134f,n,window+.25f,.051f,.414f,Flute);
            Trim(a,p+Y(top+.022f),n,window+.19f,.15f,.425f,Walnut);
            foreach(int s in new[]{-1,1})
            {
                var edge=c+u*(s*(window*.5f+.023f));
                Trim(a,edge,n,.164f,h+.16f,.42f,Walnut);
                Trim(a,edge+n*.22f,n,.075f,h+.133f,.038f,Flute);
                Trim(a,edge-n*.233f,n,.067f,h+.108f,.028f,Maple);
            }
            int lights=window<1.8f?2:3;
            for(int k=1;k<lights;k++)
            {
                var mullion=c+u*(window*((float)k/lights-.5f));
                Trim(a,mullion,n,.066f,h,.113f,Walnut);
                Trim(a,mullion-n*.066f,n,.027f,h,.025f,Maple);
            }
            for(int j=1;j<=2;j++)
            {
                Trim(a,p+Y(sill+h*j/3),n,window,.066f,.122f,Walnut);
                Trim(a,p+Y(sill+h*j/3)-n*.069f,n,window,.027f,.019f,Flute);
            }
            // Snow rests on the outer sill. Tiny blue reflections are confined
            // to the frame, leaving a real sightline through the openings.
            for(int k=0;k<12;k++)
            {
                float step=window/12;
                var f=p+u*(-window*.5f+k*step)+Y(sill+.026f)+n*.203f;
                var b=f-n*.052f+Y(.036f+.027f*Grain(k+window));
                a.Quad(f,f+u*step,b+u*step,b,Iced);
                a.Quad(b,b+u*step,b+u*step-n*.105f,b-n*.105f,Snow);
            }
            Curtain(a,p-n*.245f,-n,window,sill,top);
        }

        static void Curtain(TideArt a,Vector3 basePoint,Vector3 n,float w,float y0,float y1)
        {
            var u=Vector3.Cross(Vector3.up,n);
            var a0=basePoint+Y(y1+.152f)+n*.151f;
            float hoop=w*.5f+.148f;
            a.Rod(a0-u*hoop,a0+u*hoop,.026f,.026f,Brass,8);
            foreach(int s in new[]{-1,1})
            {
                a.Ball(a0+u*(s*hoop),V(.065f,.059f,.063f),Gold,8);
                float span=w<1.8f?.37f:.55f;
                const int folds=8, levels=7;
                Vector3 Fold(float t,float f)
                {
                    float tie=Exp(-18*Pow(t-.42f,2));
                    float edge=w*.5f+.14f+.022f*Sin(t*6);
                    float scallop=.020f*Cos(f*PI*6+t*.65f);
                    return basePoint+u*(s*(edge-f*span*(1-.68f*tie)))+
                        Y(Lerp(y0-.06f,y1+.072f,t)+scallop*(1-t))+
                        n*(.099f+(.046f-.025f*tie)*Cos(f*PI*6+t*.61f)+.037f*Sin(t*PI));
                }
                Color Paint(float t,float f)
                    => Mix(Garnet,Thread,.14f+.33f*(.5f+.5f*Cos(f*PI*6+t*.61f)));
                for(int j=0;j<levels;j++)
                for(int k=0;k<folds;k++)
                {
                    float t=(float)j/levels,tt=(float)(j+1)/levels;
                    float f=(float)k/folds,ff=(float)(k+1)/folds;
                    var p=Fold(t,f);var r=Fold(t,ff);var b=Fold(tt,ff);var q=Fold(tt,f);
                    if(s<0)a.WashQuad(p,r,b,q,Paint(t,f),Paint(t,ff),Paint(tt,ff),Paint(tt,f));
                    else a.WashQuad(r,p,q,b,Paint(t,ff),Paint(t,f),Paint(tt,f),Paint(tt,ff));
                    var back=n*.017f;
                    if(s<0)a.Quad(q-back,b-back,r-back,p-back,Garnet);
                    else a.Quad(p-back,r-back,b-back,q-back,Garnet);
                }
                for(int k=0;k<folds;k++)
                {
                    float f=(float)k/folds,ff=(float)(k+1)/folds;
                    var p=Fold(0,f);var r=Fold(0,ff);
                    if(s<0)a.Quad(p-n*.017f,r-n*.017f,r,p,Thread);
                    else a.Quad(r-n*.017f,p-n*.017f,p,r,Thread);
                    if(k%2==0)
                    {
                        var r0=Fold(1,f);var r1=r0+Y(.11f)+n*.017f;
                        a.Rod(r0,r1,.012f,.014f,Brass,5);
                    }
                    var lo=Fold(.416f,f)+n*.009f;
                    var hi=Fold(.416f,ff)+n*.009f;
                    if(s<0)a.Quad(lo,hi,hi+Y(.035f),lo+Y(.035f),Gold);
                    else a.Quad(hi,lo,lo+Y(.035f),hi+Y(.035f),Gold);
                }
                var tassel=Fold(.412f,.97f)+n*.037f;
                a.Rod(tassel,tassel-Y(.135f),.017f,.025f,Gold,6);
                a.Rod(tassel-Y(.128f),tassel-Y(.229f),.028f,.048f,Brass,7);
            }
        }

        static void OpenLeaf(TideArt a,Vector3 p,int s)
        {
            a.Joinery(p+Y(1.67f),V(1.29f,3.17f,.147f),.053f,Walnut,Quaternion.identity);
            a.Block(p+Y(1.67f),V(1.29f,3.17f,.31f));
            for(int j=0;j<2;j++)
            {
                var f=p+V(0,.82f+j*1.48f,.078f);
                a.Joinery(f,V(1.13f,1.36f,.064f),.031f,Cedar,Quaternion.identity);
                Fade(a,f+Z(.039f),X(.47f),Y(.575f),Walnut,Flute);
                var top=f+V(-s*.53f,.39f,.048f);
                a.Rod(top,top+Y(.19f),.029f,.028f,Brass,7);
            }
            var plate=p+V(s*.48f,1.413f,.139f);
            a.Box(plate,V(.109f,.27f,.018f),Brass);
            a.Rod(plate,plate+Z(.071f),.033f,.029f,Ink,8);
            a.Ball(plate+Z(.084f),V(.056f,.036f,.026f),Gold,8);
        }

        static void Firewood(TideArt a,Vector3 p)
        {
            a.Joinery(p+Y(.102f),V(.56f,.19f,1.76f),.056f,Walnut,Quaternion.identity);
            for(int j=0;j<3;j++)
            for(int k=0;k<7-j;k++)
            {
                var c=p+V(-.22f,.238f+.16f*j,((k+j*.5f)-3)*.232f);
                float r=.081f+.026f*Grain(k*7+j);
                var end=c+X(.41f+.085f*Grain(k+j));
                a.Rod(c,end,r,r*.91f,Walnut,7);
                a.Rod(end,end+X(.012f),r*.85f,r*.85f,Maple,7);
                Gem(a,end+X(.014f),-Z(r*.57f),Y(r*.55f),Flute,Maple);
            }
            a.Block(p+Y(.39f),V(.56f,.78f,1.78f));
        }

        static void Roof(TideArt a,Vector3 o)
        {
            Vector3 R(int s,float u,float z,float h=0)=>o+V(s*(RoofX-u),Eave+u*Slope+h,z);
            foreach(int s in new[]{-1,1})
            {
                void TileQuad(Vector3 l,Vector3 h,Vector3 k,Vector3 m,Color low,Color high)
                {
                    if(s>0)a.WashQuad(l,h,k,m,low,high,high,low);
                    else a.WashQuad(m,k,h,l,low,high,high,low);
                }
                var l=R(s,0,-RoofZ);var r=R(s,0,RoofZ);
                var u=R(s,RoofX,-RoofZ);var v=R(s,RoofX,RoofZ);
                TileQuad(l,u,v,r,Slate,Slate);
                TileQuad(r-Y(.133f),v-Y(.133f),u-Y(.133f),l-Y(.133f),Walnut,Walnut);
                a.Beam(l-Y(.056f),r-Y(.056f),.154f,.21f,Walnut);
                const int courses=10, columns=17;
                float step=2*RoofZ/columns;
                for(int i=0;i<courses;i++)
                for(int j=0;j<=columns;j++)
                {
                    float x=RoofX*i/courses+.004f;
                    float y=Min(RoofX-.019f,RoofX*(i+1)/courses+.068f);
                    float a0=Max(-RoofZ,-RoofZ+(j-(i%2)*.5f)*step);
                    float a1=Min(RoofZ,-RoofZ+(j+1-(i%2)*.5f)*step-.015f);
                    if(a1-a0<.027f)continue;
                    float lift=.064f+.025f*Grain(i*31+j*8);
                    var dark=Mix(Shadow,Slate,.26f+.63f*Grain(i*8+j*5));
                    var light=Mix(dark,Iced,.20f+.09f*Grain(j*30+i));
                    var p=R(s,x,a0+.012f,lift);var q=R(s,x,a1-.012f,lift);
                    var m=R(s,x+.101f,a0,lift-.025f);var n=R(s,x+.104f,a1,lift-.025f);
                    var h=R(s,y,a0,.026f);var k=R(s,y,a1,.026f);
                    TileQuad(p,m,n,q,light,dark);
                    TileQuad(m,h,k,n,dark,light);
                    TileQuad(q-Y(lift-.011f),q,p,p-Y(lift-.011f),Shadow,dark);
                    if(j==0)TileQuad(p-Y(lift-.009f),p,m,m-Y(.037f),Shadow,dark);
                    TileQuad(n-Y(.037f),n,q,q-Y(lift-.009f),Shadow,dark);
                }

                // The two slopes carry different wind-packed drifts. The blue
                // edges dip into the joints, exposing complete slate courses.
                for(int patch=0;patch<2;patch++)
                {
                    float lo=patch==0?-5.06f:(s>0?.72f:2.51f);
                    float hi=patch==0?(s>0?-.53f:.48f):5.06f;
                    const int cuts=20, bands=5;
                    Vector3 Drift(int i,int j)
                    {
                        float t=(float)i/cuts,z=Lerp(lo,hi,t),f=(float)j/bands;
                        float phase=patch*3+s*.8f;
                        float edge=.14f+.25f*(.5f+.5f*Sin(z*2.28f+phase));
                        float crown=edge+(.22f+.78f*Pow(Max(0,Sin(t*PI)),.57f))*(1.55f+.58f*Sin(z*1.34f+phase));
                        return R(s,Lerp(edge,crown,f),z,.13f+.056f*Sin(f*PI)+.024f*Sin(z*2+f*5));
                    }
                    for(int i=0;i<cuts;i++)
                    {
                        for(int j=0;j<bands;j++)
                        {
                            var near=j==0?Mix(Snow,Iced,.61f):Mix(Snow,Iced,.045f+.13f*Grain(i+j*12));
                            TileQuad(Drift(i,j),Drift(i,j+1),Drift(i+1,j+1),Drift(i+1,j),near,Snow);
                        }
                        var p=Drift(i,0);var q=Drift(i+1,0);
                        TileQuad(p-Y(.117f),p,q,q-Y(.117f),Iced,Snow);
                        p=Drift(i,bands);q=Drift(i+1,bands);
                        TileQuad(q-Y(.057f),q,p,p-Y(.057f),Iced,Snow);
                    }
                }
            }
            foreach(int end in new[]{-1,1})
            {
                var n=Z(end);var basePoint=o+V(0,Eave,end*WallZ);
                a.Tri(basePoint+X(end*WallX),basePoint+Y(WallX*Slope),basePoint-X(end*WallX),Cedar);
                for(int col=-14;col<=14;col++)
                {
                    float x0=col*.351f-.17f,x1=x0+.343f;
                    var plankLeft=basePoint+X(x0)+n*.013f;var q=basePoint+X(x1)+n*.013f;
                    float y0=(RoofX-Abs(x0))*Slope-.13f,y1=(RoofX-Abs(x1))*Slope-.13f;
                    if(end<0){var temp=plankLeft;plankLeft=q;q=temp;float t=y0;y0=y1;y1=t;}
                    var wood=Mix(Cedar,Flute,.19f+.47f*Grain(col*6+end));
                    a.WashQuad(plankLeft,q,q+Y(y1),plankLeft+Y(y0),Cedar,Cedar,wood,wood);
                }
                a.Beam(basePoint-X(5.08f)+n*.123f,basePoint+X(5.08f)+n*.123f,.203f,.224f,Walnut);
                foreach(int s in new[]{-1,1})
                {
                    a.Beam(R(s,0,end*RoofZ,-.072f),R(s,RoofX,end*RoofZ,-.072f),.188f,.202f,Walnut);
                    a.Beam(R(s,0,end*(RoofZ+.105f),-.06f),R(s,RoofX,end*(RoofZ+.105f),-.06f),.084f,.108f,Maple);
                    a.Beam(basePoint+V(s*2.91f,.04f,.132f*end),basePoint+V(0,1.82f,.132f*end),.144f,.147f,Walnut);
                    a.Beam(basePoint+V(s*1.82f,.042f,.138f*end),basePoint+V(s*.65f,.821f,.138f*end),.112f,.112f,Flute);
                }
                a.Beam(basePoint+n*.155f,basePoint+Y(2.45f)+n*.155f,.176f,.158f,Walnut);
                var seal=basePoint+Y(1.18f)+n*.23f;
                a.Rod(seal,seal+n*.069f,.372f,.344f,Walnut,20);
                a.Rod(seal+n*.068f,seal+n*.080f,.286f,.278f,Gold,16);
                a.Rod(seal+n*.080f,seal+n*.092f,.246f,.24f,Slate,16);
                var p=seal+n*.096f;var gableU=Vector3.Cross(Vector3.up,n);
                for(int j=0;j<8;j++)
                {
                    float t=j*PI*.25f;
                    var v0=gableU*Cos(t)+Y(Sin(t));var h=Vector3.Cross(n,v0);
                    a.Quad(p,p+v0*.095f-h*.027f,p+v0*.201f,p+v0*.095f+h*.027f,j%2==0?Honey:Iced);
                }
            }
            for(int k=0;k<12;k++)
            {
                float z=-RoofZ+k*(2*RoofZ/12);
                var p=o+V(0,Eave+RoofX*Slope+.014f,z);
                a.Rod(p,p+Z(2*RoofZ/12+.019f),.139f,.144f,k%3==0?Slate:Shadow,9);
            }
            for(int k=0;k<4;k++)
            {
                float x=RoofX-(k+1)*.61f/Slope;
                a.Block(o+Y(Eave+(k+.5f)*.61f),V(2*x,.61f,9.11f));
            }
            Chimney(a,o+Z(3.91f));
        }

        static void Chimney(TideArt a,Vector3 p)
        {
            a.Box(p+Y(6.281f),V(.989f,3.185f,.873f),Stone);
            for(int row=0;row<7;row++)
            {
                float y=6.55f+row*.198f;
                foreach(int s in new[]{-1,1})
                {
                    for(int k=-1;k<=1;k++)
                    {
                        float shift=(row%2==0?.014f:-.031f);
                        var tone=Mix(Stone,Cedar,.32f*Grain(row*51+k*5+s));
                        Face(a,p+V(k*.308f+shift,y,s*.438f),X(s*.146f),Y(.083f),tone);
                        Face(a,p+V(s*.496f,y,k*.277f+shift),Z(-s*.129f),Y(.083f),tone);
                    }
                }
            }
            a.Joinery(p+Y(7.935f),V(1.19f,.176f,1.04f),.077f,Shadow,Quaternion.identity);
            a.Joinery(p+Y(8.035f),V(1.206f,.071f,1.064f),.068f,Snow,Quaternion.identity);
            a.Rod(p+Y(7.99f),p+Y(8.29f),.265f,.252f,Stone,12);
            a.Rod(p+Y(8.291f),p+Y(8.304f),.252f,.252f,Ink,12);
            a.Block(p+Y(7.52f),V(1.21f,1.38f,1.07f));
        }

        static void Rug(TideArt a,Vector3 c)
        {
            var u=X(1);var v=Z(-1);
            a.Joinery(c,V(7.81f,.018f,5.83f),.127f,Walnut,Quaternion.identity);
            const float w=3.844f,h=2.855f;
            var colors=new[]{Garnet,Thread,Lining,Honey,Lining,Thread,Wool};
            for(int k=0;k<colors.Length;k++)
            {
                float bevel=k*.046f;
                Face(a,c+Y(.010f+k*.0007f),u*(w-bevel),v*(h-bevel),colors[k]);
            }
            var edge=c+Y(.016f);
            foreach(int s in new[]{-1,1})
            {
                for(int i=0;i<24;i++)
                {
                    float x=(i-11.5f)*.306f;
                    var p=edge+u*x+v*(s*2.662f);
                    Gem(a,p,u*.133f,v*.101f,i%3==1?Honey:Thread,Garnet);
                }
                for(int i=0;i<17;i++)
                {
                    var p=edge+u*(s*3.681f)+v*((i-8)*.30f);
                    Gem(a,p,u*.107f,v*.116f,i%3==1?Honey:Thread,Garnet);
                }
                for(int i=0;i<103;i++)
                {
                    var p=c+Y(.004f)+u*((i-51)*.074f)+v*(s*2.883f);
                    var q=p+v*(s*(.057f+.044f*Grain(i*11+s)))+u*(.029f*(Grain(i*3+s)-.5f))-Y(.007f);
                    if(s>0)a.Quad(p-u*.012f,p+u*.012f,q+u*.008f,q-u*.012f,i%6==2?Wool:Parchment);
                    else a.Quad(q-u*.012f,q+u*.008f,p+u*.012f,p-u*.012f,i%6==2?Wool:Parchment);
                }
            }
            Medallion(a,edge,u,v,.94f);
            for(int j=-2;j<=2;j++)
            for(int k=-3;k<=3;k++)
            {
                if(Abs(j)+Abs(k)<=1)continue;
                var p=edge+u*(k*.955f+.084f*j)+v*(j*.835f);
                Gem(a,p,u*.215f,v*.263f,Thread,Lining);
                for(int s=-1;s<=1;s+=2)
                {
                    Gem(a,p+u*(s*.19f)+v*(s*.158f),u*.103f,v*.083f,Brass,Honey);
                    Gem(a,p+u*(s*.29f)-v*(s*.221f),u*.069f,v*.066f,Garnet,Thread);
                }
            }
        }

        static void Medallion(TideArt a,Vector3 c,Vector3 u,Vector3 v,float r)
        {
            for(int i=0;i<32;i++)
            {
                Vector3 Rad(int j,float s)
                {
                    float t=PI*j/16;
                    float a0=r*s*(.81f+.15f*Cos(t*8));
                    return c+a0*(u*Cos(t)+v*Sin(t));
                }
                a.Tri(c,Rad(i,.71f),Rad(i+1,.71f),Lining);
                a.Quad(Rad(i,.71f),Rad(i,.87f),Rad(i+1,.87f),Rad(i+1,.71f),i%4<2?Thread:Garnet);
                a.Quad(Rad(i,.87f),Rad(i,1),Rad(i+1,1),Rad(i+1,.87f),Gold);
            }
            for(int i=0;i<8;i++)
            {
                float t=i*PI/4;var x=u*Cos(t)+v*Sin(t);var y=-u*Sin(t)+v*Cos(t);
                Gem(a,c+Y(.001f)+x*(r*.398f),x*.166f,y*.089f,Thread,Honey);
            }
            Gem(a,c+Y(.001f),u*.181f,v*.18f,Honey,Wool);
        }

        static void Gem(TideArt a,Vector3 c,Vector3 u,Vector3 v,Color edge,Color fill)
        {
            a.Quad(c-u,c-v,c+u,c+v,edge);
            var lift=Vector3.Cross(u,v).normalized*.0014f;
            c+=lift;
            a.Quad(c-u*.61f,c-v*.61f,c+u*.61f,c+v*.61f,fill);
        }

        static void Sconce(TideArt a,Vector3 p,Vector3 n,float s)
        {
            var u=Vector3.Cross(Vector3.up,n);
            var basePoint=p-n*.115f;
            Trim(a,basePoint,n,.191f*s,.408f*s,.054f,Walnut);
            a.Rod(basePoint,basePoint+n*(.251f*s),.031f*s,.023f*s,Brass,8);
            var l=basePoint+n*(.231f*s)-Y(.36f*s);
            a.Rod(l,l+Y(.031f*s),.176f*s,.160f*s,Brass,8);
            a.Rod(l+Y(.030f*s),l+Y(.351f*s),.113f*s,.10f*s,C("f4bb71"),8);
            for(int k=0;k<4;k++)
            {
                var d=(k%2==0?u:n)*(k<2?1:-1);
                a.Rod(l+d*(.145f*s),l+Y(.355f*s)+d*(.139f*s),.014f*s,.012f*s,Walnut,5);
            }
            a.Rod(l+Y(.352f*s),l+Y(.472f*s),.19f*s,.049f*s,Brass,8);
            a.Rod(l+Y(.469f*s),l+Y(.514f*s),.042f*s,.024f*s,Gold,7);
        }

        static void Shelf(TideArt a,Vector3 p,Vector3 n,float width,int id,bool rear)
        {
            var u=Vector3.Cross(Vector3.up,n);
            const float front=.79f;
            var size=V(width,4.12f,.80f);
            var center=p+Y(2.06f)+n*.396f;
            a.Block(center,rear?size:V(size.z,size.y,size.x));
            Trim(a,p+Y(2.13f)+n*.123f,n,width,3.86f,.405f,Walnut);
            Trim(a,p+Y(.161f)+n*.421f,n,width+.089f,.267f,.795f,Walnut);
            Trim(a,p+Y(.295f)+n*.425f,n,width+.104f,.069f,.818f,Flute);
            Trim(a,p+Y(3.991f)+n*.428f,n,width+.062f,.169f,.845f,Walnut);
            a.Joinery(p+Y(4.104f)+n*.402f,V(width+.12f,.142f,.912f),.058f,Cedar,Turn(n));
            Trim(a,p+Y(4.151f)+n*.842f,n,width+.098f,.025f,.024f,Maple);
            float bayWidth=width*.5f;
            for(int i=-1;i<=1;i++)
            {
                var c=p+u*(i*(bayWidth-.061f))+n*.421f;
                Trim(a,c+Y(2.13f),n,.127f,3.77f,.72f,Cedar);
                Trim(a,c+Y(2.13f)+n*.368f,n,.073f,3.56f,.049f,Flute);
                foreach(int s in new[]{-1,1})
                    Trim(a,c+Y(2.17f)+u*(s*.043f)+n*.39f,n,.012f,3.40f,.021f,Maple);
                foreach(float y in new[]{.362f,3.852f})
                {
                    var p0=c+Y(y)+n*.4f;
                    Trim(a,p0,n,.199f,.148f,.066f,Walnut);
                    Gem(a,p0+n*.035f,u*.064f,Y(.045f),Brass,Flute);
                }
            }
            for(int bay=0;bay<2;bay++)
            {
                var c=p+u*((bay-.5f)*(bayWidth-.025f));
                for(int row=0;row<=6;row++)
                {
                    float y=.431f+row*.568f;
                    var edge=c+Y(y)+n*front;
                    Trim(a,c+Y(y-.028f)+n*.447f,n,bayWidth-.103f,.065f,.686f,Cedar);
                    Trim(a,edge-Y(.014f),n,bayWidth-.115f,.025f,.025f,Maple);
                    if(row==6)break;
                    float start=-(bayWidth-.184f)*.5f;
                    float limit=-start;
                    for(int j=0;j<12 && start<limit-.084f;j++)
                    {
                        int k=id*137+row*23+bay*61+j;
                        float width0=Min(limit-start,.117f+.061f*Grain(k*7));
                        float height=.307f+.192f*Grain(k*3);
                        float proud=(row==2&&j==3)?.10f:.042f*Grain(k*5);
                        var binding=c+u*(start+width0*.51f)+Y(y+.003f)+n*(.702f+proud);
                        if(j==3 && (row+bay+id)%6==1)
                        {
                            var stack=binding+u*.084f-n*.16f;
                            FlatBook(a,stack,.31f,.288f,Bindings[(k+4)%Bindings.Length],Turn(n));
                            FlatBook(a,stack+Y(.072f),.258f,.263f,Bindings[(k+5)%Bindings.Length],Turn(n));
                            start+=.353f;
                        }
                        else
                        {
                            Color color=Bindings[(k+(k/7))%Bindings.Length];
                            if(j>=6&&j<=8){color=Bindings[(row+id*3+bay)%Bindings.Length];height=Lerp(height,.453f,.81f);}
                            Book(a,binding,u,n,width0,height,.297f+.034f*Grain(k+3),color,k);
                            start+=width0+.013f;
                        }
                    }
                }
                var plaque=c+Y(3.982f)+n*.869f;
                Face(a,plaque,u*.255f,Y(.047f),Cedar);
                Gem(a,plaque+n*.002f,u*.134f,Y(.033f),Maple,Gold);
            }
        }

        static void Book(TideArt a,Vector3 p,Vector3 u,Vector3 n,float w,float h,float depth,Color leather,int k)
        {
            var l=p-u*(w*.5f);var r=p+u*(w*.5f);
            var q=l-n*depth;var m=r-n*depth;
            var top=Y(h);var trim=Y(.008f);
            var side=Mix(leather,Ink,.33f);var shine=Mix(leather,Maple,.31f);
            a.WashQuad(q,l,l+top,q+top,side,side,leather,leather);
            a.WashQuad(r,m,m+top,r+top,side,side,leather,leather);
            var inner=u*.011f;
            a.WashQuad(m-inner,q+inner,q+inner+top-trim,m-inner+top-trim,Parchment,Parchment,Cream,Cream);
            a.Quad(q+top,l+top,l+top+inner,q+top+inner,leather);
            a.Quad(m+top-inner,r+top-inner,r+top,m+top,leather);
            var pageL=q+inner+top-trim;
            var pageR=m-inner+top-trim;
            a.WashQuad(pageL,pageL+n*(depth-.009f),pageR+n*(depth-.009f),pageR,Parchment,Cream,Cream,Parchment);
            void Spine(float f0,float f1,float d0,float d1,Color c0,Color c1)
            {
                var lo=l+u*(w*f0)+n*d0;var hi=l+u*(w*f1)+n*d1;
                a.WashQuad(lo,hi,hi+top,lo+top,side,side,c1,c0);
            }
            Spine(0,.22f,0,.016f,side,shine);
            Spine(.22f,.78f,.016f,.016f,shine,leather);
            Spine(.78f,1,.016f,0,leather,side);
            a.Quad(l+top,l+top+u*(w*.22f)+n*.016f,l+top+u*(w*.78f)+n*.016f,r+top,leather);
            for(int j=0;j<2;j++)
            {
                var c=p+Y(h*(j==0?.147f:.853f))+n*.018f;
                Face(a,c,u*(w*.288f),Y(j==0?.006f:.004f),k%3==1?Gold:shine);
            }
            var label=p+Y(h*.625f)+n*.019f;
            if(k%3==0)Gem(a,label,u*(w*.225f),Y(.022f),Gold,side);
            else
            {
                Face(a,label,u*(w*.237f),Y(.031f),side);
                Face(a,label+n*.002f,u*(w*.168f),Y(.004f),Parchment);
                if(k%4==1)Face(a,label+n*.002f-Y(.012f),u*(w*.141f),Y(.002f),Gold);
            }
            if(k%9==3)
                for(int j=-1;j<=1;j++)
                    Face(a,p+u*(j*w*.16f)+Y(h-.006f)-n*(depth*.51f),u*.0017f,-n*(depth*.45f),Parchment);
        }

        static void FlatBook(TideArt a,Vector3 p,float width,float depth,Color leather,Quaternion yaw)
        {
            var spine=yaw*Z(-depth*.45f);var side=yaw*X(width*.43f);
            a.Cube(p+Y(.033f),V(width-.018f,.043f,depth-.017f),yaw,Parchment);
            for(int j=0;j<2;j++)a.Cube(p+Y(.008f+j*.052f),V(width,.016f,depth),yaw,leather);
            a.Rod(p+Y(.033f)+spine-side,p+Y(.033f)+spine+side,.031f,.031f,leather,8);
            a.Cube(p+Y(.036f)-spine*.983f,V(width-.032f,.0025f,.009f),yaw,Cream);
            a.Cube(p+Y(.023f)-spine*.983f,V(width-.036f,.0025f,.009f),yaw,Honey);
        }

        static void Ladder(TideArt a,Vector3 p)
        {
            Vector3 R(float x,float y)=>p+V(x,y,-.791f+.243f*y);
            foreach(int s in new[]{-1,1})
            {
                var foot=R(s*.275f,.03f);var top=R(s*.247f,3.77f);
                a.Beam(foot,top,.097f,.117f,Cedar);
                a.Beam(foot-Z(.055f),top-Z(.055f),.032f,.028f,Maple);
                a.Rod(top-Y(.06f)+Z(.053f),top-Y(.047f)+Z(.147f),.032f,.03f,Brass,7);
                a.Rod(foot,foot+Y(.111f),.067f,.052f,Walnut,6);
            }
            for(int k=1;k<=10;k++)
            {
                float y=k*.331f;
                a.Beam(R(-.251f,y),R(.251f,y),.057f,.076f,Flute);
                foreach(int s in new[]{-1,1})
                {
                    var stud=R(s*.273f,y)-Z(.061f);
                    a.Rod(stud,stud-Z(.014f),.024f,.021f,Gold,6);
                }
            }
            a.Rod(p+V(-.643f,3.703f,.227f),p+V(.642f,3.703f,.227f),.033f,.034f,Brass,8);
            a.Block(R(0,.886f),V(.637f,1.77f,.538f));
            a.Block(R(0,2.718f),V(.613f,1.89f,.536f));
        }

        static void Hearth(TideArt a,Vector3 p)
        {
            const float arch=.764f, spring=.93f;
            a.Block(p+V(0,.91f,-.43f),V(2.53f,1.82f,.902f));
            a.Joinery(p+V(0,.111f,-.678f),V(2.66f,.182f,1.28f),.072f,Stone,Quaternion.identity);
            a.Joinery(p+V(0,.21f,-.68f),V(2.536f,.048f,1.23f),.052f,Parchment,Quaternion.identity);
            a.Box(p+V(0,1.148f,.003f),V(2.61f,2.20f,.151f),Ink);
            a.Box(p+V(0,1.792f,-.299f),V(2.51f,.456f,.694f),Walnut);
            for(int y=0;y<6;y++)
            for(int x=0;x<6;x++)
            {
                var mid=p+V((x-2.5f)*.232f,.312f+y*.171f,-.082f);
                Color low=Mix(Ink,Ember,.62f-.086f*y+.075f*Grain(y*9+x));
                Fade(a,mid,-X(.111f),Y(.079f),low,Mix(low,Walnut,.27f));
            }
            foreach(int s in new[]{-1,1})
            {
                for(int i=0;i<4;i++)
                {
                    float z=-.272f-.025f*Grain(i+s);
                    var c=p+V(s*.935f,.324f+i*.183f,z);
                    var rock=Mix(Stone,Maple,.39f+.23f*Grain(i*4+s));
                    if(i%2==0)a.Joinery(c,V(.327f,.172f,.64f),.049f,rock,Quaternion.identity);
                    else a.Box(c,V(.303f,.163f,.618f),rock);
                }
                var pilaster=p+V(s*1.115f,1.07f,-.666f);
                a.Joinery(pilaster,V(.238f,1.62f,.268f),.046f,Walnut,Quaternion.identity);
                for(int i=-1;i<=1;i++)
                {
                    var h=pilaster+V(i*.056f,-.63f,-.132f);
                    a.Rod(h,h+Y(1.278f),.021f,.020f,i==0?Flute:Cedar,7);
                }
                a.Joinery(pilaster+Y(.764f),V(.317f,.126f,.329f),.036f,Cedar,Quaternion.identity);
                a.Joinery(pilaster-Y(.721f),V(.316f,.109f,.327f),.041f,Cedar,Quaternion.identity);
                MantelSconce(a,p+V(s*1.10f,2.91f,-.16f));
            }
            for(int i=0;i<11;i++)
            {
                float t0=PI*(i+.065f)/11,t1=PI*(i+.935f)/11;
                Vector3 Arch(float t,float r,float z)=>p+V(Cos(t)*(arch+r),spring+Sin(t)*(.626f+r),z);
                var l=Arch(t0,0,-.596f);var r=Arch(t1,0,-.596f);
                var b=Arch(t1,.236f,-.569f);var q=Arch(t0,.236f,-.569f);
                var stone=Mix(Stone,Maple,.48f+.20f*Grain(i*9));
                a.Quad(l,r,b,q,stone);
                a.Quad(r,l,l+Z(.516f),r+Z(.516f),Mix(stone,Ember,.34f));
                a.Quad(b,q,q+Z(.507f),b+Z(.507f),Mix(stone,Walnut,.34f));
                a.Quad(l+Z(.516f),l,q,q+Z(.507f),Mix(stone,Walnut,.17f));
                a.Quad(r,r+Z(.516f),b+Z(.507f),b,Mix(stone,Walnut,.35f));
            }
            a.Joinery(p+V(0,1.931f,-.55f),V(2.67f,.241f,.514f),.068f,Cedar,Quaternion.identity);
            a.Joinery(p+V(0,2.085f,-.551f),V(2.807f,.115f,.59f),.072f,Walnut,Quaternion.identity);
            a.Joinery(p+V(0,2.154f,-.55f),V(2.836f,.048f,.612f),.06f,Flute,Quaternion.identity);
            for(int j=-5;j<=5;j++)
                Gem(a,p+V(j*.211f,1.917f,-.820f),-X(.073f),Y(.049f),Maple,Walnut);
            Fire(a,p+V(0,.26f,-.462f));
            Picture(a,p+V(0,3.06f,-.207f));
            var clock=p+V(.609f,2.187f,-.521f);
            a.Joinery(clock+Y(.076f),V(.397f,.149f,.147f),.046f,Walnut,Quaternion.identity);
            a.Rod(clock+Y(.24f),clock+Y(.24f)-Z(.088f),.157f,.149f,Brass,16);
            a.Rod(clock+Y(.24f)-Z(.087f),clock+Y(.24f)-Z(.098f),.128f,.126f,Cream,16);
            var dial=clock+V(0,.24f,-.101f);
            a.Beam(dial,dial+V(.045f,.067f,-.002f),.013f,.006f,Walnut);
            a.Beam(dial,dial+V(-.085f,.019f,-.002f),.010f,.005f,Walnut);
        }

        static void Fire(TideArt a,Vector3 p)
        {
            var coal=C("472b2a");
            for(int i=0;i<4;i++)
            {
                var l=p+V(-.54f+.043f*i,.067f+.034f*(i%2),.07f*i);
                var r=l+V(1.01f-.13f*i,.073f*Sin(i*4),-.19f*Cos(i*6));
                a.Rod(l,r,.079f,.065f,coal,8);
                a.Rod(l-X(.012f),l,.065f,.065f,Ember,7);
                a.Rod(r,r+X(.012f),.046f,.044f,Maple,7);
            }
            a.HearthFire(p+V(0,.091f,.091f),Vector3.back,V(1.03f,.80f,.43f));
            foreach(int s in new[]{-1,1})
            {
                var fin=p+V(s*.588f,.041f,-.174f);
                a.Rod(fin,fin+Y(.487f),.032f,.026f,Ink,8);
                a.Ball(fin+Y(.489f),V(.051f,.049f,.051f),Brass,8);
            }
            a.Rod(p+V(-.578f,.172f,-.171f),p+V(.578f,.172f,-.171f),.033f,.033f,Ink,8);
            a.Rod(p+V(-.578f,.263f,-.171f),p+V(.578f,.263f,-.171f),.023f,.023f,Brass,8);
            for(int i=-4;i<=4;i++)
                a.Rod(p+V(i*.121f,.083f,-.171f),p+V(i*.121f,.27f,-.171f),.014f,.014f,Ink,5);
            a.Glow(p+V(0,.38f,-.149f),.44f,C("ec8d4030"));
        }

        static void Picture(TideArt a,Vector3 p)
        {
            a.Joinery(p,V(1.631f,1.073f,.109f),.048f,Walnut,Quaternion.identity);
            foreach(int s in new[]{-1,1})
            {
                a.Beam(p+V(-.768f,s*.491f,-.074f),p+V(.768f,s*.491f,-.074f),.061f,.057f,Gold);
                a.Beam(p+V(s*.771f,-.469f,-.074f),p+V(s*.771f,.469f,-.074f),.058f,.052f,Gold);
                a.Beam(p+V(-.716f,s*.44f,-.089f),p+V(.716f,s*.44f,-.089f),.028f,.034f,Brass);
                a.Beam(p+V(s*.722f,-.455f,-.089f),p+V(s*.722f,.455f,-.089f),.027f,.033f,Brass);
            }
            var f=p-Z(.063f);
            Fade(a,f,-X(.707f),Y(.438f),C("cc9c6e"),C("d8b68a"));
            for(int j=0;j<3;j++)
            {
                var foot=f+V(0,-.275f+.063f*j,-.0028f*j-.003f);
                for(int i=0;i<18;i++)
                {
                    float x0=.70f-i*.0778f,x1=x0-.0778f;
                    float h0=.067f+.10f*(.5f+.5f*Sin(i*.855f+j*1.08f))+.100f*Grain(i*3+j);
                    float h1=.067f+.10f*(.5f+.5f*Sin((i+1)*.855f+j*1.08f))+.100f*Grain((i+1)*3+j);
                    var tone=Mix(Slate,Parchment,.46f+j*.15f);
                    a.WashQuad(foot+X(x0)-Y(.161f),foot+X(x1)-Y(.161f),foot+V(x1,h1),foot+V(x0,h0),tone,tone,Stone,Stone);
                }
            }
            var field=f+V(0,-.333f,-.014f);
            Fade(a,field,-X(.702f),Y(.103f),C("7d5440"),C("98745c"));
            a.Quad(field+V(.118f,-.096f,-.002f),field+V(-.361f,-.096f,-.002f),
                field+V(.324f,.102f,-.002f),field+V(.383f,.102f,-.002f),Iced);
            for(int i=0;i<34;i++)
            {
                float x=(i-16.5f)*.040f;
                var root=field+V(x,-.074f+.093f*Grain(i*3),-.004f);
                if(x>.11f&&x<.44f)continue;
                float h=.074f+.156f*Grain(i*9);
                var green=Mix(Walnut,Moss,.24f+.63f*Grain(i*5));
                for(int k=0;k<3;k++)
                {
                    var c=root+V(0,h*k*.20f,-.0007f*k);
                    float r=h*(.25f-.043f*k);
                    a.Tri(c+X(r),c-X(r),c+Y(h*.71f),green);
                }
            }
        }

        static void MantelSconce(TideArt a,Vector3 p)
        {
            a.Rod(p,p-Z(.028f),.139f,.125f,Brass,12);
            a.Rod(p,p+V(0,-.12f,-.227f),.029f,.024f,Brass,8);
            var bulb=p+V(0,-.08f,-.235f);
            a.Rod(bulb,bulb+Y(.044f),.088f,.096f,Gold,10);
            a.Rod(bulb+Y(.041f),bulb+Y(.26f),.154f,.079f,C("dea86e"),12);
            a.Rod(bulb+Y(.260f),bulb+Y(.278f),.082f,.078f,Honey,10);
        }

        static void Chair(TideArt a,Vector3 p)
        {
            const float yaw=-16f;
            var q=Quaternion.Euler(0,yaw,0);
            Vector3 R(float x,float y,float z)=>p+q*V(x,y,z);
            a.Block(R(0,.88f,.045f),V(1.56f,1.76f,1.64f),yaw);
            a.Joinery(R(0,.359f,0),V(1.478f,.384f,1.476f),.149f,Walnut,q);
            a.Joinery(R(0,.578f,-.057f),V(1.237f,.271f,1.28f),.143f,Leather,q);
            a.Joinery(R(0,.663f,-.057f),V(1.211f,.076f,1.236f),.134f,Mix(Leather,Flute,.30f),q);
            foreach(int s in new[]{-1,1})
            {
                foreach(int t in new[]{-1,1})
                {
                    var foot=R(s*.565f,.009f,t*.557f);
                    a.Rod(foot,foot+Y(.065f),.057f,.067f,Walnut,8);
                    a.Rod(foot+Y(.065f),foot+Y(.194f),.067f,.091f,Cedar,8);
                    a.Rod(foot+Y(.191f),foot+Y(.23f),.092f,.094f,Walnut,8);
                }
                a.Joinery(R(s*.624f,.619f,.007f),V(.288f,.699f,1.367f),.128f,Leather,q);
                a.Rod(R(s*.637f,.946f,-.624f),R(s*.637f,.936f,.535f),.178f,.147f,Leather,14);
                a.Rod(R(s*.637f,.946f,-.626f),R(s*.637f,.946f,-.661f),.179f,.167f,Flute,14);
                a.Rod(R(s*.637f,.946f,-.658f),R(s*.637f,.946f,-.683f),.150f,.117f,Walnut,12);
                a.Rod(R(s*.637f,.946f,-.682f),R(s*.637f,.946f,-.693f),.117f,.106f,Leather,12);
                for(int j=0;j<9;j++)
                {
                    float t=j*PI*.25f;
                    var f=R(s*.637f+.12f*Cos(t),.946f+.12f*Sin(t),-.685f);
                    a.Rod(f,f+q*Z(-.014f),.012f,.010f,Gold,5);
                }
                for(int j=0;j<13;j++)
                {
                    var stud=R(s*.755f,.312f,-.579f+j*.094f);
                    a.Rod(stud,stud+q*X(s*.012f),.011f,.009f,Brass,5);
                }
            }
            // Raised quadrants meet recessed buttons on the same leather skin.
            const int cols=16, rows=12;
            Vector3 Back(float u,float v,bool rear)
            {
                float x=2*u-1;
                float width=.711f-.052f*Pow(Abs(v-.55f)*1.75f,3)-.07f*Pow(v,8);
                float y=.62f+1.17f*v-.115f*Pow(Abs(x),8)*Pow(v,3);
                float crest=.55f+.168f*v+.054f*x*x;
                float pad=.052f*Abs(Sin(PI*u*5)*Sin(PI*v*3));
                return R(width*x,y,crest+(rear?.168f:-pad));
            }
            for(int j=0;j<rows;j++)
            for(int i=0;i<cols;i++)
            {
                float u=(float)i/cols,v=(float)j/rows,U=(float)(i+1)/cols,W=(float)(j+1)/rows;
                Color Tone(float x,float y)=>Mix(Walnut,Leather,.47f+.50f*Abs(Sin(PI*x*5)*Sin(PI*y*3)));
                a.WashQuad(Back(U,v,false),Back(u,v,false),Back(u,W,false),Back(U,W,false),Tone(U,v),Tone(u,v),Tone(u,W),Tone(U,W));
                a.Quad(Back(u,v,true),Back(U,v,true),Back(U,W,true),Back(u,W,true),Leather);
            }
            for(int i=0;i<cols;i++)
            {
                float u=(float)i/cols,v=(float)(i+1)/cols;
                a.Quad(Back(u,1,false),Back(u,1,true),Back(v,1,true),Back(v,1,false),Flute);
                a.Quad(Back(v,0,false),Back(v,0,true),Back(u,0,true),Back(u,0,false),Walnut);
                a.Rod(Back(u,1,false),Back(v,1,false),.017f,.017f,Maple,5);
            }
            for(int j=0;j<rows;j++)
            {
                float t=(float)j/rows,v=(float)(j+1)/rows;
                a.Quad(Back(0,t,false),Back(0,t,true),Back(0,v,true),Back(0,v,false),Leather);
                a.Quad(Back(1,t,true),Back(1,t,false),Back(1,v,false),Back(1,v,true),Leather);
                a.Rod(Back(0,t,false),Back(0,v,false),.018f,.018f,Flute,5);
                a.Rod(Back(1,t,false),Back(1,v,false),.018f,.018f,Flute,5);
            }
            for(int j=1;j<=2;j++)
            for(int i=1;i<5;i++)
            {
                var stud=Back(i/5f,j/3f,false);
                a.Rod(stud,stud+q*Z(-.016f),.027f,.021f,Walnut,7);
                a.Ball(stud+q*Z(-.022f),V(.014f,.016f,.012f),Brass,5);
            }
            var cushion=R(-.103f,.809f,.266f);
            a.Joinery(cushion,V(.632f,.184f,.445f),.149f,Moss,q*Quaternion.Euler(35,13,-13));
            a.Joinery(cushion+V(0,.021f,-.023f),V(.623f,.039f,.433f),.149f,Leaf,q*Quaternion.Euler(35,13,-13));
        }

        static void Ottoman(TideArt a,Vector3 p)
        {
            var q=Quaternion.Euler(0,-16,0);
            a.Block(p+Y(.212f),V(1.127f,.426f,.831f),-16);
            a.Joinery(p+Y(.217f),V(1.125f,.26f,.825f),.135f,Walnut,q);
            a.Joinery(p+Y(.344f),V(1.118f,.078f,.817f),.14f,Maple,q);
            a.Joinery(p+Y(.401f),V(1.087f,.116f,.781f),.142f,Leather,q);
            foreach(int s in new[]{-1,1})
            foreach(int t in new[]{-1,1})
            {
                var foot=p+q*V(s*.423f,.012f,t*.301f);
                a.Rod(foot,foot+Y(.14f),.051f,.066f,Cedar,8);
                var stud=p+q*V(s*.235f,.461f,t*.175f);
                Gem(a,stud,q*X(.074f),q*Z(-.057f),Walnut,Brass);
            }
        }

        static void Desk(TideArt a,Vector3 p)
        {
            const float height=.948f;
            a.Block(p+Y(.47f),V(2.40f,.95f,1.356f));
            a.Joinery(p+Y(height-.09f),V(2.32f,.098f,1.289f),.095f,Walnut,Quaternion.identity);
            a.Joinery(p+Y(height-.042f),V(2.40f,.086f,1.356f),.104f,Cedar,Quaternion.identity);
            a.Joinery(p+Y(height+.001f),V(2.337f,.024f,1.291f),.101f,Flute,Quaternion.identity);
            foreach(int s in new[]{-1,1})
            {
                a.Box(p+V(0,height+.015f,s*.596f),V(2.193f,.005f,.018f),Maple);
                a.Box(p+V(s*1.087f,height+.015f,0),V(.015f,.005f,1.174f),Maple);
                a.Joinery(p+V(0,.723f,s*.553f),V(2.11f,.183f,.141f),.035f,Walnut,Quaternion.identity);
                a.Joinery(p+V(s*.987f,.722f,0),V(.169f,.177f,1.201f),.046f,Walnut,Quaternion.identity);
                foreach(int t in new[]{-1,1})
                {
                    var foot=p+V(s*.988f,.01f,t*.546f);var top=foot+Y(.752f);
                    a.Rod(foot,foot+Y(.089f),.059f,.088f,Walnut,9);
                    a.Rod(foot+Y(.089f),foot+Y(.557f),.074f,.083f,Cedar,10);
                    a.Rod(foot+Y(.551f),foot+Y(.606f),.084f,.102f,Maple,10);
                    a.Rod(foot+Y(.604f),foot+Y(.684f),.108f,.089f,Cedar,10);
                    a.Rod(foot+Y(.68f),top,.090f,.117f,Walnut,10);
                    var brace=top-Y(.254f);
                    a.Beam(brace,top-X(s*.298f),.068f,.056f,Flute);
                }
            }
            for(int i=-1;i<=1;i++)
            {
                var drawer=p+V(i*.683f,.723f,-.634f);
                a.Joinery(drawer,V(.636f,.153f,.051f),.022f,Cedar,Quaternion.identity);
                Face(a,drawer-Z(.032f),-X(.269f),Y(.054f),Flute);
                foreach(int s in new[]{-1,1})
                {
                    var esc=drawer+V(s*.073f,0,-.038f);
                    a.Rod(esc,esc-Z(.017f),.029f,.026f,Brass,7);
                    a.Rod(esc-Z(.017f),esc-Z(.051f),.013f,.014f,Gold,7);
                }
                a.Rod(drawer+V(-.078f,-.02f,-.091f),drawer+V(.078f,-.02f,-.091f),.017f,.016f,Gold,8);
            }
            var surface=p+Y(height+.014f);
            BankersLamp(a,surface+V(.704f,0,.177f));
            OpenBook(a,surface+V(-.260f,0,-.02f));
            var stack=surface+V(-.765f,0,.388f);
            FlatBook(a,stack,.40f,.29f,Moss,Quaternion.Euler(0,7,0));
            FlatBook(a,stack+Y(.074f),.368f,.246f,Garnet,Quaternion.Euler(0,-7,0));
            var ink=surface+V(.823f,0,-.339f);
            a.Rod(ink,ink+Y(.124f),.077f,.067f,Slate,10);
            a.Rod(ink+Y(.119f),ink+Y(.153f),.069f,.034f,Brass,10);
            a.Rod(ink+Y(.152f),ink+Y(.157f),.034f,.031f,Ink,10);
            a.Rod(ink+Y(.153f),ink+V(-.148f,.394f,-.061f),.009f,.010f,Maple,6);
            var nib=ink+V(-.148f,.395f,-.06f);
            a.Tri(ink+V(-.052f,.234f,-.021f),nib+X(.054f)-Y(.121f),nib,Cream);
            a.Tri(nib,nib+X(.054f)-Y(.121f),ink+V(-.052f,.234f,-.021f),Parchment);
        }

        static void BankersLamp(TideArt a,Vector3 p)
        {
            a.Rod(p,p+Y(.04f),.194f,.185f,Brass,16);
            a.Rod(p+Y(.04f),p+Y(.079f),.173f,.121f,Gold,16);
            a.Rod(p+Y(.079f),p+Y(.144f),.087f,.052f,Brass,12);
            a.Rod(p+Y(.142f),p+Y(.408f),.048f,.032f,Brass,10);
            a.Rod(p+Y(.396f),p+Y(.452f),.066f,.052f,Gold,10);
            a.Rod(p+Y(.443f),p+V(0,.527f,-.087f),.039f,.032f,Brass,10);
            var c=p+V(0,.435f,-.089f);
            Vector3 S(float x,float t,float lift=0)=>c+V(x*(.95f-.17f*Sin(t)),.202f*Sin(t)+lift,.167f*Cos(t));
            for(int j=0;j<14;j++)
            {
                float t=PI*j/14,tt=PI*(j+1)/14;
                var l=S(-.322f,t);var r=S(.322f,t);var b=S(.322f,tt);var q=S(-.322f,tt);
                var dark=Mix(Moss,Slate,.34f*Abs(Cos(t)));var sheen=Mix(Moss,Leaf,.42f*Sin(tt));
                a.WashQuad(l,r,b,q,dark,dark,sheen,sheen);
                a.Quad(q-Y(.009f),b-Y(.009f),r-Y(.009f),l-Y(.009f),C("acb07c"));
                a.Quad(l,q,q+X(.049f)-Y(.054f),l+X(.049f)-Y(.054f),Moss);
                a.Quad(r,r-X(.049f)-Y(.054f),b-X(.049f)-Y(.054f),b,Moss);
                a.Rod(l,q,.011f,.011f,Brass,6);
                a.Rod(r,b,.011f,.011f,Brass,6);
            }
            foreach(int s in new[]{-1,1})
                a.Rod(c+V(-.326f,0,s*.168f),c+V(.326f,0,s*.168f),.012f,.012f,Gold,7);
            a.Rod(c-X(.218f)+Y(.026f),c+X(.218f)+Y(.026f),.052f,.056f,C("edcd90"),12);
            var chain=c+V(.271f,-.027f,.058f);
            a.Rod(chain,chain-Y(.216f),.010f,.009f,Brass,6);
            a.Ball(chain-Y(.228f),V(.021f,.021f,.021f),Gold,6);
        }

        static void OpenBook(TideArt a,Vector3 p)
        {
            const float half=.345f,z=.256f;
            foreach(int s in new[]{-1,1})
            {
                var turn=Quaternion.Euler(0,0,s*3);
                a.Cube(p+V(s*.187f,.013f,0),V(.377f,.025f,.551f),turn,Walnut);
                Vector3 Page(float u,float d,float lift=0)=>p+V(s*(.008f+u*half),.051f+.046f*Sin(PI*u*.96f)+lift,d);
                for(int i=0;i<12;i++)
                {
                    float u=i/12f,v=(i+1)/12f;
                    var l=Page(u,-s*z);var r=Page(u,s*z);var q=Page(v,s*z);var b=Page(v,-s*z);
                    var shade=Mix(Parchment,Cream,Clamp01(u*4.5f));
                    a.WashQuad(l,r,q,b,shade,shade,Cream,Cream);
                    foreach(int t in new[]{-1,1})
                    {
                        var near=Page(s*t>0?u:v,t*z);var far=Page(s*t>0?v:u,t*z);
                        var low=V(near.x,p.y+.023f,near.z);var floor=V(far.x,p.y+.023f,far.z);
                        a.Quad(low,floor,far,near,Parchment);
                        for(int k=1;k<=3;k++)
                        {
                            var v0=Vector3.Lerp(low,near,k*.22f)+Z(t*.001f);
                            var v1=Vector3.Lerp(floor,far,k*.22f)+Z(t*.001f);
                            a.Quad(v0,v1,v1+Y(.0015f),v0+Y(.0015f),Mix(Parchment,Walnut,.20f));
                        }
                    }
                }
                var edge=Page(1,-s*z);var farEdge=Page(1,s*z);
                a.Quad(edge,farEdge,V(farEdge.x,p.y+.023f,farEdge.z),V(edge.x,p.y+.023f,edge.z),Parchment);
                for(int line=0;line<11;line++)
                for(int j=0;j<4;j++)
                {
                    float u=.148f+j*.193f,v=u+.126f+.035f*Grain(line*5+j);
                    float d=.184f-line*.033f;
                    var l=Page(u,d-s*.003f,.0026f);var r=Page(u,d+s*.003f,.0026f);
                    var q=Page(v,d+s*.003f,.0026f);var b=Page(v,d-s*.003f,.0026f);
                    if((line+j*3+s)%9!=1)a.Quad(l,r,q,b,line==0?Garnet:Mix(Parchment,Walnut,.62f));
                }
            }
            var thread=p+V(-.011f,.055f,-.243f);
            a.Rod(p+V(0,.028f,-.272f),p+V(0,.028f,.279f),.019f,.019f,Cedar,8);
            a.Beam(thread+Z(.473f),thread,.017f,.006f,Garnet);
            a.Beam(thread,thread+V(.039f,-.041f,-.075f),.017f,.006f,Wool);
        }

        static void AtlasRest(TideArt a,Vector3 center)
        {
            var foot=center-Y(GlobeCenter.y-.025f);
            a.Block(foot+Y(.871f),V(1.096f,1.742f,1.075f));
            a.Rod(foot,foot+Y(.053f),.454f,.493f,Walnut,16);
            a.Rod(foot+Y(.053f),foot+Y(.115f),.491f,.395f,Cedar,16);
            a.Rod(foot+Y(.115f),foot+Y(.175f),.381f,.241f,Walnut,14);
            a.Rod(foot+Y(.175f),foot+Y(.247f),.228f,.177f,Flute,14);
            a.Rod(foot+Y(.243f),foot+Y(.689f),.169f,.099f,Cedar,12);
            a.Rod(foot+Y(.687f),foot+Y(.753f),.109f,.151f,Brass,12);
            a.Rod(foot+Y(.749f),foot+Y(.857f),.149f,.21f,Walnut,12);
            a.Rod(foot+Y(.854f),foot+Y(.942f),.209f,.266f,Brass,14);
            var q=Quaternion.Euler(0,19,-18);
            Vector3 Ring(int i,float r)=>center+q*V(r*Cos(i*PI/16),r*Sin(i*PI/16),0);
            for(int i=0;i<32;i++)
            {
                var p=Ring(i,.493f);var r=Ring(i+1,.493f);
                a.Rod(p,r,.017f,.017f,i%5==0?Gold:Brass,6);
                var p0=Ring(i,.518f);var r0=Ring(i+1,.518f);
                a.Rod(p0,r0,.011f,.011f,Walnut,5);
                if(i%2==0)a.Rod(p,p0,.008f,.008f,Gold,4);
            }
            foreach(int s in new[]{-1,1})
            {
                var n=q*Y(s);
                a.Rod(center+n*.438f,center+n*.524f,.025f,.027f,Brass,8);
                a.Ball(center+n*.53f,V(.051f,.049f,.051f),Gold,8);
            }
        }

        internal static void Globe(TideArt a,Vector3 center)
        {
            const int rows=23, columns=48;
            const float tau=2*PI;
            var sea=C("51777b");var glint=C("a1b298");var coastal=C("98a675");
            var land=C("c28650");var upland=C("d7b475");
            Vector3 Point(float x,float y)
            {
                float phi=x*tau,theta=(y-.5f)*PI;
                float r=GlobeRadius*Cos(theta);
                return center+V(r*Cos(phi),GlobeRadius*Sin(theta),-r*Sin(phi));
            }
            float Island(float x,float y,float cx,float cy,float rx,float ry)
            {
                float dx=Abs(x-cx);dx=Min(dx,1-dx);
                return 1-Pow(dx/rx,2)-Pow((y-cy)/ry,2);
            }
            Color Map(float x,float y)
            {
                float rough=.18f*Sin(x*tau*7+y*41)+.13f*Cos(x*tau*13-y*37)+.077f*Sin(x*tau*19+y*66);
                float mass=Max(Max(Island(x,y,.21f,.65f,.16f,.167f),Island(x,y,.33f,.44f,.069f,.152f)),
                    Max(Island(x,y,.662f,.554f,.118f,.207f),Island(x,y,.813f,.337f,.072f,.09f)));
                mass=Max(mass,Max(Island(x,y,.50f,.732f,.038f,.071f),Island(x,y,.97f,.55f,.056f,.087f)))+rough;
                var color=Mix(sea,glint,.13f+.11f*Sin(x*tau*5+y*27));
                color=Mix(color,coastal,SmoothStep(0,1,Clamp01((mass+.12f)*3.95f)));
                color=Mix(color,Mix(land,upland,.38f+.46f*Sin(x*tau*4+y*19)),SmoothStep(0,1,Clamp01(mass*4.7f)));
                return Mix(color,Snow,Clamp01((Abs(y-.5f)-.409f)*13));
            }
            for(int j=0;j<rows;j++)
            for(int i=0;i<columns;i++)
            {
                float x=(float)i/columns,X1=(float)(i+1)/columns;
                float y=(float)j/rows,Y1=(float)(j+1)/rows;
                var p=Point(x,y);var r=Point(X1,y);var q=Point(X1,Y1);var b=Point(x,Y1);
                if(j==0)a.Tri(p,q,b,Map(x,Y1));
                else if(j==rows-1)a.Tri(p,r,q,Map(x,y));
                else a.WashQuad(p,r,q,b,Map(x,y),Map(X1,y),Map(X1,Y1),Map(x,Y1));
            }
            Vector3 InkPoint(float x,float y)=>center+(Point(x,y)-center)*1.0038f;
            for(int j=1;j<=5;j++)
            for(int i=0;i<columns;i++)
            {
                float x=(float)i/columns,X1=(float)(i+1)/columns,y=j/6f;
                a.Quad(InkPoint(x,y-.0012f),InkPoint(X1,y-.0012f),InkPoint(X1,y+.0012f),InkPoint(x,y+.0012f),
                    Mix(Map(x,y),Brass,j==3?.44f:.28f));
            }
            for(int i=0;i<12;i++)
            for(int j=1;j<rows-1;j++)
            {
                float x=i/12f,y=(float)j/rows,Y1=(float)(j+1)/rows;
                a.Quad(InkPoint(x-.00095f,y),InkPoint(x+.00095f,y),InkPoint(x+.00095f,Y1),InkPoint(x-.00095f,Y1),
                    Mix(Map(x,y),Brass,.29f));
            }
        }
    }
}
