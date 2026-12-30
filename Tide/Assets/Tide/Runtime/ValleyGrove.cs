using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    // Journey lane 19 at 卷水街. The large Tree3 (-39.08, 2.55), the
    // vermilion ward and the trail are all original. Only dress the banks.
    internal static class ValleyGrove
    {
        internal const string Label="卷水街 · 树下花径";
        static readonly Color Stem=C("3a6944"),Shade=C("2e6446"),Leaf=C("619345"),Sun=C("a9c75a"),
            Ruby=C("d4313e"),Coral=C("ff7960"),Ivory=C("fff3cc"),Milk=C("fffdf0"),Gold=C("f9b836"),
            Moss=C("76835e"),Slate=C("778482"),Sand=C("cfad7e"),Earth=C("8f704f");
        static Vector3 U(float y)=>Vector3.up*y;
        static Vector3 Ray(float a)=>new Vector3(Cos(a),0,Sin(a));
        static Vector3 Foot(Vector3 p)=>HomeValley.Point(p.x,p.z);

        internal static void Build(TideLayout w,TideArt shared)
        {
            var patch=new GameObject(Label);
            patch.transform.SetParent(w.root,false);
            var a=new TideArt(new TideLayout(w.zone,patch.transform),shared);
            // Keep a gap on the house diagonal. High red clusters alternate
            // with lower cream sprays. Do not plant around the story marker.
            Bush(a,-36.62f,1.14f,1.08f,17,1.3f,true);
            Bush(a,-36.02f,2.26f,.75f,11,4.6f,false);
            Bush(a,-37.09f,4.58f,.87f,13,2.1f,true);
            Bush(a,-31.73f,3.94f,.95f,15,.5f,true);
            Bush(a,-31.96f,2.93f,.68f,10,4.2f,false);
            Bush(a,-32.12f,-.41f,.55f,7,2.6f,false);
            Fern(a,-36.11f,.25f,.85f,1.4f);
            Fern(a,-35.68f,1.61f,.56f,2.7f);
            Fern(a,-36.66f,2.74f,.83f,3.1f);
            Fern(a,-36.51f,4.79f,.62f,.9f);
            Fern(a,-37.89f,4.90f,.91f,2.1f);
            Fern(a,-31.70f,2.24f,.65f,1.7f);
            Fern(a,-31.32f,4.69f,.73f,3.8f);
            Fern(a,-31.85f,.29f,.52f,.8f);
            Stone(a,-37.28f,.91f,.44f,.28f,1.4f,Slate);
            Stone(a,-37.05f,.59f,.26f,.13f,2.2f,Moss);
            Stone(a,-36.97f,3.29f,.38f,.17f,2.9f,Slate);
            Stone(a,-36.51f,3.26f,.21f,.10f,.3f,Moss);
            Stone(a,-31.85f,4.77f,.35f,.14f,3.2f,Slate);
            Stone(a,-31.89f,5.08f,.21f,.09f,.9f,Moss);
            // Broken groups of inset sandstone at the margins only.
            Chips(a,-34.85f,-.72f,5,1.1f);
            Chips(a,-33.11f,1.26f,4,.4f);
            Chips(a,-34.62f,2.84f,3,3.2f);
            Chips(a,-32.43f,4.11f,4,1.7f);
            Chips(a,-34.06f,5.01f,4,2.2f);
            a.Finish();
            patch.GetComponentInChildren<MeshRenderer>().shadowCastingMode=UnityEngine.Rendering.ShadowCastingMode.Off;
        }

        static void Bush(TideArt a,float x,float z,float size,int heads,float phase,bool red)
        {
            var center=new Vector3(x,0,z);
            for(int i=0;i<11;i++){
                float t=phase+i*2.4f;
                var axis=Ray(t);
                var start=Foot(center+axis*(size*.23f))-U(.038f);
                var end=start+(axis*(.24f+.08f*Sin(13*t))+U(.40f+.12f*Cos(7*t)))*size;
                a.Rod(start,end,.018f*size,.008f*size,Stem,3);
                for(int j=0;j<6;j++){
                    var basePoint=Vector3.Lerp(start,end,.25f+.15f*j);
                    var growth=Ray(t+(j%2==0?1:-1)*(.53f+.17f*j));
                    Blade(a,basePoint,(growth*.245f+U(.18f-.017f*j))*size,
                        size*.102f,Color.Lerp(Shade,Leaf,.14f*j));
                }
            }
            for(int i=0;i<heads;i++){
                float t=phase+2.39996f*i,r=Sqrt((i+.45f)/heads);
                var axis=Ray(t);
                var root=Foot(center+axis*(.385f*size*r))-U(.026f);
                float h=.86f-.37f*r*r+.081f*Sin(t*7.1f);
                var top=root+(axis*(.18f*r)+U(h))*size;
                a.Rod(root,top,.013f*size,.007f*size,Stem,3);
                for(int j=0;j<3;j++)
                    Blade(a,Vector3.Lerp(root,top,.34f+.22f*j),
                        (Ray(t+2.4f*j)*.18f+U(.094f))*size,.075f*size,j==2?Leaf:Shade);
                Bloom(a,top,(Vector3.up+axis*(.34f+.72f*r)).normalized,t,
                    size*(.125f+.023f*Sin(5.7f*t)),red);
            }
        }

        // Split, arched leaves with a painted midrib. No alpha cards.
        static void Blade(TideArt a,Vector3 root,Vector3 growth,float width,Color color)
        {
            var tip=root+growth;
            var mid=root+growth*.49f+U(.46f*width);
            var side=Vector3.Cross(Vector3.up,growth).normalized*width;
            var ridge=mid+U(.32f*width);
            var vein=Color.Lerp(color,Sun,.37f);
            a.WashQuad(mid-side,tip,ridge,root,color,vein,vein,Shade);
            a.WashQuad(mid+side,root,ridge,tip,Color.Lerp(color,Shade,.31f),Shade,vein,vein);
        }

        static void Bloom(TideArt a,Vector3 at,Vector3 normal,float phase,float radius,bool red)
        {
            var front=Vector3.Cross(normal,Vector3.right).normalized*radius;
            var across=Vector3.Cross(normal,front);
            var up=normal*radius;
            Vector3 Dir(float angle)=>front*Cos(angle)+across*Sin(angle);
            for(int i=0;i<5;i++){
                float t=phase+i*(2*PI/5);
                var arm=Dir(t);
                var side=Vector3.Cross(normal,arm);
                var lip=at+arm*(.93f+.08f*Cos(t*4))+up*.31f;
                var edge=at+arm*.62f+up*.17f;
                var baseColor=red?Ruby:Ivory;
                var tint=red?Color.Lerp(Ruby,Coral,.44f+.31f*Sin(3*t)):Milk;
                a.WashQuad(at,edge-side*.405f,lip,edge+side*.405f,baseColor,tint,tint,tint);
                a.Quad(at,edge+side*.405f,lip,edge-side*.405f,baseColor);
                a.Tri(at+up*.26f,at+up*.08f+arm*.27f,at+up*.08f+Dir(t+2*PI/5)*.27f,Gold);
            }
        }

        static void Fern(TideArt a,float x,float z,float scale,float phase)
        {
            var root=HomeValley.Point(x,z)-U(.034f);
            for(int j=0;j<5;j++){
                float t=phase+2.4f*j;
                var f=Ray(t)*scale;
                var side=Vector3.Cross(Vector3.up,f);
                var bend=root+f*.25f+U(scale*(.32f+.05f*Cos(t*4)));
                var tip=bend+f*.37f-U(scale*.09f);
                a.Rod(root,bend,.014f*scale,.009f*scale,Stem,3);
                a.Rod(bend,tip,.009f*scale,.004f*scale,Leaf,3);
                for(int k=0;k<7;k++){
                    float u=k/6f;
                    var bud=k<2?Vector3.Lerp(root,bend,.47f+.26f*k):Vector3.Lerp(bend,tip,(k-2)*.19f);
                    var green=Color.Lerp(Leaf,Sun,.12f*k);
                    for(int sign=-1;sign<=1;sign+=2){
                        var axis=side*(sign*(.16f-.10f*u))+f*.079f+U(.037f*scale);
                        var w=Vector3.Cross(Vector3.up,axis).normalized*(scale*(.034f-.016f*u));
                        var m=bud+axis*.49f+U(.012f*scale);
                        a.WashQuad(bud,m-w,bud+axis,m+w,Shade,green,green,Leaf);
                    }
                }
                Blade(a,tip,f*.117f-U(scale*.048f),.033f*scale,Leaf);
            }
        }

        static void Chips(TideArt a,float x,float z,int count,float phase)
        {
            for(int j=0;j<count;j++){
                float t=phase+2.4f*j;
                Stone(a,x+.149f*Cos(t),z+.283f*j,.139f+.048f*Sin(3*t),.024f,t,
                    Color.Lerp(Sand,Ivory,.18f+.12f*Cos(t)));
            }
        }

        static void Stone(TideArt a,float x,float z,float radius,float height,float phase,Color paint)
        {
            var crown=HomeValley.Point(x,z)+U(height);
            var side=height<.04f?Earth:Color.Lerp(paint,Shade,.29f);
            Vector3 Rim(int i,float fraction,float h){
                float t=phase+(i%6)*(PI/3);
                float r=fraction*radius*(1+.14f*Sin(3*t));
                return HomeValley.Point(x+r*Cos(t),z+.78f*r*Sin(t))+U(h);
            }
            for(int i=0;i<6;i++){
                var l=Rim(i,.73f,height*.69f);
                var r=Rim(i+1,.73f,height*.69f);
                a.Tri(crown,r,l,paint);
                a.WashQuad(l,r,Rim(i+1,1,-.019f),Rim(i,1,-.019f),paint,paint,side,side);
            }
        }
    }
}
