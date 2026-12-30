using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public sealed partial class PierGarden
    {
        // Full-depth window openings let the garden show through from inside.
        void Bay(Vector3 foot,float length,int face,bool side,Color plaster)
        {
            var axis=side?Z(1):X(1);
            var normal=side?X(face):Z(face);
            Vector3 Size(float x,float y,float z)=>side?P(z,y,x):P(x,y,z);
            a.Block(foot+Y(2.35f),Size(length,4.7f,.29f));
            a.Box(foot+Y(.5f),Size(length,1,.29f),plaster);
            a.Box(foot+Y(4.25f),Size(length,.9f,.29f),plaster);
            float margin=(length-2.54f)*.5f;
            foreach(int s in new[]{-1,1})
            {
                var end=foot+axis*(s*(1.27f+margin*.5f));
                a.Box(end+Y(2.4f),Size(margin,2.8f,.29f),plaster);
                var post=foot+axis*(1.26f*s);
                a.Box(post+Y(2.36f),Size(.18f,2.89f,.41f),bark);
                a.Box(post+Y(2.33f)-axis*(s*.1f),Size(.055f,2.67f,.35f),sand);
                var shutter=post+axis*(s*.51f)+normal*.23f;
                for(int i=-2;i<=2;i++)
                    a.Box(shutter+axis*(i*.154f)+Y(2.02f),Size(.146f,1.89f,.11f),Tint(teal));
                foreach(int k in new[]{-1,1})
                    a.Box(shutter+Y(2.02f+.66f*k)+normal*.07f,Size(.8f,.115f,.083f),heart);
                a.Beam(shutter+axis*(s*.31f)+Y(1.37f)+normal*.09f,
                    shutter-axis*(s*.31f)+Y(2.67f)+normal*.09f,.091f,.102f,heart);
            }
            a.Box(foot+Y(1),Size(3.04f,.19f,.74f),heart);
            a.Box(foot+Y(.86f),Size(2.83f,.09f,.51f),bark);
            a.Box(foot+Y(3.8f),Size(2.91f,.16f,.42f),bark);
            a.Box(foot+Y(2.65f),Size(2.51f,.102f,.2f),heart);
            for(int i=-1;i<=1;i++)
                a.Box(foot+Y(1.85f)+axis*(i*.59f),Size(.063f,1.62f,.16f),heart);
            var center=foot+Y(2.65f);
            for(int i=0;i<12;i++)
            {
                Vector3 Ray(float angle)=>center+axis*(1.19f*Cos(angle))+Y(1.08f*Sin(angle));
                a.Rod(Ray(i*PI/12),Ray((i+1)*PI/12),.065f,.065f,heart,6);
                if(i%2==0 && i>0) a.Rod(center,Ray(i*PI/12),.028f,.028f,sand,5);
            }
            a.Rod(center-normal*.16f,center+normal*.16f,.18f,.18f,brass,12);
        }

        void ShelfEdge(Vector3 p,Vector3 across,Vector3 facing,float half,int row)
        {
            var reach=across*half;
            var rim=p+facing*.008f+Y(.046f);
            var dark=Color.Lerp(heart,shade,.41f);
            var glaze=Color.Lerp(heart,sand,.34f);
            // End grain on the moulding, the bevel below it and a narrow
            // shadow under the top bead. Both rooms keep their own joinery.
            a.WashQuad(rim-reach-Y(.023f),rim+reach-Y(.023f),rim+reach,rim-reach,heart,dark,glaze,glaze);
            var outer=rim+facing*.010f-Y(.057f);
            a.WashQuad(outer-reach,outer+reach,rim+reach-Y(.022f),rim-reach-Y(.022f),dark,dark,heart,glaze);
            var bead=outer+facing*.002f+Y(.005f);
            var tip=across*(half-.073f);
            var burnish=Color.Lerp(brass,heart,.48f);
            a.WashQuad(bead-tip,bead+tip,bead+tip+Y(.008f),bead-tip+Y(.008f),burnish,heart,sand,burnish);
            foreach(int side in new[]{-1,1}){
                var pin=bead+across*((half-.043f)*side)+Y(.005f);
                a.WashQuad(pin-across*.022f,pin-Y(.015f),pin+across*.022f,pin+Y(.015f),brass,heart,brass,ivory);
            }
            for(int k=0;k<3;k++){
                float span=.13f+.044f*((row+2*k)%4);
                var v=rim+across*((k-1)*half*.61f+.06f*Sin(row)) -Y(.006f+.004f*k)+facing*.002f;
                a.Tri(v-across*span,v+across*span,v+Y(.0029f)+across*.011f,heart);
            }
        }

        void FlatBook(Vector3 p,Color cover,float yaw,bool decorated=true)
        {
            var rot=Quaternion.Euler(0,yaw,0);
            var x=rot*X(1);var z=rot*Z(1);
            a.Cube(p+Y(.067f),P(.64f,.105f,.43f),rot,ivory);
            var spine=p-z*.209f+Y(.067f);
            var edgeTint=Color.Lerp(heart,ivory,.51f);
            var layers=Color.Lerp(edgeTint,ivory,.26f);
            foreach(int side in new[]{-1,1}){
                var q=p+x*(side*.321f);
                var strip=z*(side*.199f);
                foreach(float h in new[]{.039f,.057f,.091f}){
                    var at=q+Y(h);
                    a.WashQuad(at+strip,at-strip,at-strip+Y(.0036f),at+strip+Y(.0036f),edgeTint,layers,layers,edgeTint);
                }
            }
            var leather=Color.Lerp(cover,shade,.18f);
            for(int i=0;i<2;i++)
                a.Cube(p+Y(i*.116f+.009f),P(.69f,.018f,.48f),rot,cover);
            // Three facets let the tooling follow the convex spine. The closed
            // ends meet the board overhang without a projecting square slab.
            var last=spine-Y(.064f)-z*.022f;
            for(int i=0;i<3;i++)
            {
                var next=spine+Y(i==0?-.038f:i==1?.038f:.064f)-z*(i<2?.05f:.022f);
                a.Quad(last-x*.342f,next-x*.342f,next+x*.342f,last+x*.342f,i==2?cover:leather);
                foreach(int s in new[]{-1,1})
                {
                    var d=x*(.342f*s);
                    if(s<0)a.Tri(spine+d,next+d,last+d,cover);
                    else a.Tri(spine+d,last+d,next+d,cover);
                    var band=x*(s*.242f)-z*.002f;
                    var span=x*.013f;
                    a.Quad(last+band-span,next+band-span,next+band+span,last+band+span,brass);
                }
                last=next;
            }
            if(!decorated)return;
            var top=p+Y(.137f);
            foreach(int k in new[]{-1,1})
            {
                var u=top+z*(.196f*k);var v=top+x*(.304f*k);
                var w=x*.307f;var h=z*.196f;
                a.Quad(u-w,u-w+z*.008f,u+w+z*.008f,u+w,sand);
                a.Quad(v-h,v+h,v+h+x*.008f,v-h+x*.008f,sand);
                var side=p+x*(.321f*k)+Y(.067f);
                var reach=z*(.207f*k);
                a.Quad(side+reach,side+reach+Y(.007f),side-reach+Y(.007f),side-reach,sand);
            }
            RoseInlay(top,x*.169f,-z*.128f,brass,ivory);
        }

        void OpenBook(Vector3 p)=>Pages(p,false);

        void ShelfCrest(Vector3 foot,Vector3 front,float span,float high,bool library)
        {
            var side=Vector3.Cross(Vector3.up,front);
            var rot=Quaternion.LookRotation(front);
            var gold=Color.Lerp(sand,heart,.34f);
            var basePoint=foot+front*(library?.455f:.518f);
            foreach(int s in new[]{-1,1})
            {
                var post=basePoint+side*((span-.079f)*s);
                a.Cube(post+Y(high*.5f),P(.131f,high,.116f),rot,bark);
                var rib=post+front*.061f;
                var u=side*.017f;
                a.Quad(rib-u,rib+u,rib+u+Y(high),rib-u+Y(high),heart);
                if(library)
                {
                    var top=post+Y(high-.189f);
                    var at=top+front*.022f;
                    var d=side*(-s*.243f);
                    // The bracket is open on the shelf side, with a cutout step.
                    a.Cube(top,P(.173f,.086f,.149f),rot,heart);
                    a.Cube(top+Y(.055f),P(.187f,.023f,.153f),rot,gold);
                    a.Cube(post+Y(.167f),P(.174f,.166f,.162f),rot,heart);
                    a.Cube(post+Y(.249f),P(.165f,.048f,.151f),rot,gold);
                    a.Beam(at-Y(.205f),at+d+Y(.159f),.069f,.049f,heart);
                }
            }
            var center=basePoint+Y(high)+front*.044f;
            var w=side*span;
            a.Cube(center,P(2*span,.178f,.109f),rot,library?bark:heart);
            var atFace=center+front*.059f;
            foreach(float h in new[]{-.074f,.053f})
            {
                var mid=atFace+Y(h);
                a.Quad(mid-w,mid+w,mid+w+Y(.018f),mid-w+Y(.018f),gold);
            }
            if(library)
            {
                a.Rod(center+front*.051f,center+front*.102f,.196f,.179f,bark,12);
                a.Rod(center+front*.104f,center+front*.126f,.162f,.154f,teal,12);
                RoseInlay(center+front*.128f,side*.138f,Y(.138f),brass,ivory);
                foreach(int s in new[]{-1,1})
                    for(int j=0;j<3;j++)
                    {
                        var mark=atFace+side*(s*(.262f+.119f*j));
                        var h=Y(.057f-j*.009f);var u=side*.044f;
                        a.Quad(mark-u,mark-h,mark+u,mark+h,sand);
                    }
            }
        }

        void Bookcase(Vector3 p,int side)
        {
            var covers=new[]{C("255e64"),C("993b2f"),C("b6873d"),C("645578"),C("3b7458"),C("34455f"),C("a44b3d")};
            a.Block(p+P(0,1.97f,-.16f),P(4.02f,3.94f,.83f));
            for(int k=-6;k<=6;k++)
                a.Box(p+P(.306f*k,1.96f,.21f),P(.302f,3.88f,.125f),Tint(C("4d302b")));
            for(int i=-1;i<=1;i++)
            {
                var post=p+X(i*1.91f);
                a.Box(post+Y(1.95f),P(.15f,3.91f,.76f),bark);
                a.Rod(post-Z(.397f),post+P(0,3.84f,-.397f),.071f,.065f,heart,8);
                foreach(float y in new[]{.29f,3.68f})
                    a.Rod(post+P(0,y,-.397f),post+P(0,y+.082f,-.397f),.084f,.086f,brass);
            }
            for(int row=0;row<=5;row++)
            {
                var plank=p+P(0,.23f+.716f*row,-.115f);
                a.Box(plank,P(3.99f,.103f,.813f),heart);
                a.Box(plank-Z(.392f)-Y(.045f),P(4,.064f,.073f),bark);
                ShelfEdge(plank-Z(.5215f),-X(1),-Z(1),1.98f,row);
                if(row==5) break;
                foreach(int bay in new[]{-1,1})
                {
                    var start=plank+P(.951f*bay,.052f,-.096f);
                    int pattern=(row+bay*side+3)%5;
                    if(pattern==2 || pattern==4)
                    {
                        for(int k=0;k<3;k++) FlatBook(start+P(.452f,k*.135f,0),covers[k+row],R(-7,7),k==2);
                    }
                    if(pattern==1)
                    {
                        var jar=start+X(.51f);
                        a.Ball(jar+Y(.206f),P(.229f,.207f,.229f),teal,10);
                        a.Rod(jar+Y(.33f),jar+Y(.48f),.117f,.089f,teal);
                        a.Rod(jar+Y(.46f),jar+Y(.51f),.12f,.12f,brass);
                        var ring=jar+Y(.21f);
                        a.Rod(ring-Y(.024f),ring+Y(.024f),.231f,.231f,sand,10);
                        a.Rod(ring-Y(.012f),ring+Y(.012f),.233f,.233f,heart,10);
                        if(side==bay)
                            Rosette(jar+Y(.50f),.197f,row,teal,leaf,8);
                        else
                        {
                            for(int j=0;j<7;j++)
                            {
                                Vector3 Handle(float t)=>jar+P(.134f+.138f*Sin(t),.312f+.113f*Cos(t),0);
                                a.Rod(Handle(j*PI/7),Handle((j+1)*PI/7),.019f,.019f,teal,5);
                            }
                        }
                    }
                    float stop=pattern==1?.22f:pattern%2==0 && pattern!=0?.05f:.849f;
                    int serial=0;
                    float lean=0;
                    for(float x=-.852f; x<stop-.116f;)
                    {
                        float wid=Min(stop-x,R(.103f,.201f)), h=R(.377f,.608f);
                        var book=start+P(x+wid*.5f,0,R(-.076f,.051f));
                        Color cover=Tint(covers[rng.Next(covers.Length)],.13f);
                        var label=rng.Next(3)==0?brass:chalk;
                        bool pulled=row==2&&bay==side&&x<-.751f;
                        if(serial==1+pattern%2)lean=wid+.021f;
                        else
                        {
                            int motif=serial*5+pattern+row+side+2;
                            if(lean!=0)h=Min(h,.446f);
                            Binding(book-Z(pulled?.102f:0),Z(-1),.36f,wid,h,cover,label,pulled,motif,lean);
                            lean=0;
                        }
                        serial++;
                        x+=wid+.011f;
                    }
                }
            }
            ShelfCrest(p,Z(-1),1.985f,3.942f,false);
            a.Joinery(p+Y(3.94f),P(4.19f,.21f,1.09f),.112f,heart,Quaternion.identity);
            a.Joinery(p+Y(.095f),P(4.12f,.19f,1.02f),.08f,bark,Quaternion.identity);
        }

        // The firebox has only one exposed side. A clipped front, bevel and
        // deep return replace the fully rounded joinery used for furniture.
        void Ashlar(Vector3 p,Vector3 size,float cut,Color tone,Quaternion rot)
        {
            var x=rot*X(1);var y=rot*Y(1);var z=rot*Z(1);
            float l=size.x*.5f,h=size.y*.5f,d=size.z*.5f,b=cut*.36f;
            Vector3 Rim(int index,float inset)
            {
                int sx=index<4?-1:1,sy=index<2||index>5?-1:1;
                bool vertical=index==1||index==2||index==5||index==6;
                return p+x*(sx*(l-(vertical?inset:cut)))+y*(sy*(h-(vertical?cut:inset)));
            }
            var soft=Color.Lerp(tone,shade,.15f);
            var cap=Color.Lerp(tone,ivory,.13f);
            var first=Rim(0,b)-z*d;
            var r=Rim(0,0)-z*(d-b);var face=first;
            for(int j=1;j<=8;j++)
            {
                var edge=Rim(j%8,0)-z*(d-b);
                var top=Rim(j%8,b)-z*d;
                var back=z*(size.z-b);
                a.Quad(r+back,edge+back,edge,r,soft);
                a.Quad(r,edge,top,face,j>=2&&j<=4?cap:soft);
                if(j>=2&&j<8)a.Tri(first,face,top,tone);
                face=top;r=edge;
            }
        }

        // Adjacent bricks close the bed and side joints. Only the bevel,
        // front and mortar line are visible through the firebox opening.
        void Firebrick(Vector3 center,Color tone)
        {
            var c=center-Z(.107f);
            var x=X(.281f);var y=Y(.133f);var back=Z(.038f);
            var u=x*.94f;var v=y*.87f;
            var low=Color.Lerp(tone,shade,.19f);
            a.Quad(c-u-v,c-u+v,c+u+v,c+u-v,tone);
            a.Quad(c+back-x-y,c+back-x+y,c-u+v,c-u-v,low);
            a.Quad(c+back+x+y,c+back+x-y,c+u-v,c+u+v,low);
            a.Quad(c+back-x+y,c+back+x+y,c+u+v,c-u+v,Color.Lerp(tone,brass,.13f));
            a.Quad(c+back+x-y,c+back-x-y,c-u-v,c+u-v,low);
        }

        // The circular brass instruments in the library echo the arched window.
        // The lodge has a framed sunrise over the hills and a pair of candle ends.
        void Mantel(Vector3 p,bool library)
        {
            var frame=p+P(0,3.72f,-.272f);
            var dark=C("263654");
            if(library)
            {
                var center=frame+Y(.045f);
                a.Rod(center+Z(.19f),center-Z(.041f),.611f,.601f,bark,32);
                a.Rod(center-Z(.041f),center-Z(.09f),.559f,.578f,brass,32);
                a.Rod(center-Z(.09f),center-Z(.116f),.526f,.514f,dark,32);
                var dial=center-Z(.121f);
                for(int i=0;i<32;i++)
                {
                    float t=i*PI/16;
                    var dir=P(Cos(t),Sin(t),0);var w=P(-Sin(t),Cos(t),0)*(i%4==0?.027f:.009f);
                    var basePoint=dial+dir*.49f;
                    a.Tri(basePoint+w,basePoint-w,dial+dir*(i%4==0?.402f:.452f),i%4==0?ivory:brass);
                    if(i%4==2)
                    {
                        var mark=dial+dir*.352f;
                        a.Quad(mark+w*2,mark+dir*.031f,mark-w*2,mark-dir*.032f,sand);
                    }
                }
                RoseInlay(dial-Z(.018f),X(.418f),-Y(.418f),ivory,brass);
                a.Rod(dial-Z(.017f),dial-Z(.043f),.126f,.103f,teal,16);
                a.Rod(dial-Z(.043f),dial-Z(.061f),.057f,.042f,brass,12);
                foreach(int s in new[]{-1,1})
                {
                    var foot=p+P(.418f*s,3.093f,-.286f);
                    a.Rod(foot,foot+Y(.081f),.137f,.099f,heart,8);
                    a.Beam(foot+Y(.078f),foot+P(-.135f*s,.244f,0),.127f,.1f,brass);
                }
                for(int j=0;j<4;j++)FlatBook(p+P(-1.39f,3.094f+.135f*j,-.28f),
                    j==0?teal:j==1?red:j==2?bark:dark,5*j-8,j==3);
                Lantern(p+P(1.428f,3.093f,-.319f),1.21f);
                return;
            }
            Ashlar(frame,P(1.24f,1.25f,.139f),.063f,heart,Quaternion.identity);
            Ashlar(frame-Z(.082f),P(1.154f,1.164f,.055f),.053f,sand,Quaternion.identity);
            var art=frame-Z(.114f);
            a.Box(art,P(1.051f,1.063f,.031f),C("ffe4a1"));
            var sun=art+P(.131f,.126f,-.014f);
            a.Rod(sun,sun-Z(.027f),.25f,.25f,C("d34525"),24);
            for(int k=0;k<3;k++)
            {
                Vector3 Wave(int i)
                {
                    float t=i/12f;
                    return art+P(t-.5f,-.082f-.11f*k+.078f*Cos(t*6+k*2),-.052f-.007f*k);
                }
                for(int i=0;i<12;i++)
                {
                    var lo=Wave(i);var hi=Wave(i+1);
                    a.Quad(lo-Y(.49f+lo.y-art.y),lo,hi,hi-Y(.49f+hi.y-art.y),k==0?leaf:k==1?teal:dark);
                }
            }
            for(int i=0;i<3;i++)
            {
                var q=art+P(-.333f+.092f*i,.244f+.068f*Sin(i*2),-.052f);
                foreach(int s in new[]{-1,1})
                {
                    var end=q+P(.067f*s,.032f,0);var mid=q+P(.024f*s,.032f,0);
                    if(s>0)a.Tri(q,mid,end,dark);
                    else a.Tri(q,end,mid,dark);
                }
            }
            Lantern(p+P(1.72f,3.093f,-.318f),1.21f);
            var pot=p+P(-1.237f,3.093f,-.407f);
            Earthenware(pot,.23f,teal,true);
            Rosette(pot+Y(.337f),.489f,1.61f,C("315d46"),leaf);
            Runner(pot+P(.019f,.317f,-.37f),X(1),Z(-1),.975f,.28f);
            for(int j=0;j<2;j++)
            {
                var foot=p+P(.877f+.276f*j,3.093f,-.402f);
                var tip=foot+Y(.283f+.175f*j);
                a.Rod(foot,tip,.133f,.125f,ivory,10);
                a.Rod(tip,tip+Y(.048f),.015f,.009f,bark,4);
                a.Ball(tip+Y(.089f),P(.036f,.079f,.036f),C("ffd05a"),6);
                a.Glow(tip+Y(.09f),.257f,C("ff9a34"));
            }
        }

        void Fender(Vector3 p,bool library)
        {
            var iron=C("37252e");
            foreach(int s in new[]{-1,1})
            {
                var basePoint=p+P(s*.817f,.459f,-.496f);
                a.Rod(basePoint,basePoint+Y(.083f),.124f,.082f,iron,8);
                a.Rod(basePoint+Y(.083f),basePoint+Y(.521f),.048f,.037f,iron,8);
                a.Rod(basePoint+Y(.401f),basePoint+Y(.449f),.068f,.071f,brass,8);
                a.Ball(basePoint+Y(.528f),P(.074f,.084f,.074f),brass,8);
                if(library)
                {
                    var post=p+P(s*1.721f,1.49f,-.333f);
                    a.Box(post,P(.483f,1.64f,.196f),C("493b42"));
                    a.Box(post-Z(.112f),P(.317f,1.57f,.055f),C("3f595b"));
                    foreach(float y in new[]{-.77f,.77f})
                    {
                        a.Box(post+Y(y),P(.594f,.129f,.339f),C("a47246"));
                        a.Box(post+Y(y-.069f),P(.603f,.039f,.348f),brass);
                    }
                    foreach(int edge in new[]{-1,1})
                    {
                        var line=post+P(edge*.114f,0,-.143f);
                        a.Quad(line-Y(.694f),line+Y(.694f),line+Y(.694f)+X(.021f),line-Y(.694f)+X(.021f),sand);
                    }
                    RoseInlay(post-Z(.16f),X(.174f),-Y(.317f),ivory,brass);
                }
            }
            for(int j=0;j<2;j++)
            {
                var center=p+P(0,.562f+j*.148f,-.499f);
                a.Rod(center-X(.821f),center+X(.821f),.025f,.025f,iron,7);
            }
            for(int i=-3;i<=3;i++)
            {
                var q=p+P(i*.217f,.547f,-.505f);
                a.Rod(q,q+Y(.242f),.019f,.018f,iron,5);
                a.Rod(q+Y(.23f),q+Y(.303f),.032f,0,brass,5);
            }
        }

        void Fireplace(Vector3 p,bool library=false)
        {
            var sandstone=library?C("74696a"):C("d6ab7d");
            var trim=library?C("ac9682"):chalk;
            var mortar=library?C("4d4148"):C("945d46");
            var soot=C("382032");
            a.Block(p+P(0,2.21f,.89f),P(4.39f,4.42f,2.09f));
            a.Block(p+P(0,.185f,-.248f),P(4.78f,.37f,1.16f));
            a.Joinery(p+P(0,.199f,.11f),P(4.84f,.26f,1.96f),.18f,mortar,Quaternion.identity);
            for(int i=-3;i<=3;i++)
                a.Joinery(p+P(i*.682f,.375f,.11f),P(.68f,.164f,1.93f),.069f,Tint(chalk,.29f),Quaternion.identity);
            a.Box(p+P(0,1.43f,1.18f),P(4.22f,2.34f,.45f),soot);
            for(int i=0;i<7;i++)
            {
                for(int j=-2;j<=2;j++)
                {
                    var brick=p+P(.573f*j+(i%2)*.234f,.579f+i*.279f,.925f);
                    Firebrick(brick,Tint(C("70322c"),.15f));
                }
            }
            foreach(int s in new[]{-1,1})
            {
                var side=p+X(1.71f*s);
                a.Box(side+P(0,1.43f,.76f),P(.97f,2.24f,1.47f),mortar);
                for(int j=0;j<5;j++)
                {
                    var stone=side+P(0,.67f+j*.412f,.046f);
                    Ashlar(stone,P(1.02f,.414f,R(.46f,.58f)),library?.046f:.113f,Tint(sandstone,.23f),Quaternion.Euler(0,R(-4,4),0));
                }
                for(int j=0;j<3;j++)
                    Ashlar(p+P(1.193f*s,.627f+j*.343f,-.205f),P(.438f,.341f,.53f),.058f,Tint(trim,.28f),Quaternion.identity);
            }
            // The firebox remains open under the keystone. The surround is
            // built from voussoirs and has a deep reveal when viewed obliquely.
            a.Box(p+P(0,2.52f,.61f),P(3.97f,.43f,1.41f),mortar);
            for(int i=-6;i<=6;i++)
            {
                float ang=i*PI/13;
                var v=p+P(1.192f*Sin(ang),1.46f+1.06f*Cos(ang),-.204f);
                var material=i==0?ivory:Tint(trim,.24f);
                if(library)
                {
                    // Corbelled shoulders close into a horizontal lintel.
                    int k=Abs(i);
                    float x=k==6?1.193f:k==5?1.151f:k==4?1.012f:k==3?.808f:.274f*k;
                    float y=k==6?1.612f:k==5?1.858f:k==4?2.104f:k==3?2.31f:2.443f;
                    float angle=k>=5?90:k==4?56:k==3?26:0;
                    var at=p+P(Sign(i)*x,y,-.235f);
                    Ashlar(at,P(.288f,i==0?.601f:.482f,i==0?.788f:.591f),.038f,
                        material,Quaternion.Euler(0,0,-Sign(i)*angle));
                    if(i==0)RoseInlay(at-Z(.397f),X(.109f),-Y(.191f),heart,brass);
                }
                else a.Joinery(v,P(.304f,i==0?.54f:.473f,i==0?.71f:.59f),.043f,
                    material,Quaternion.Euler(0,0,-ang*Rad2Deg));
            }
            a.Joinery(p+P(0,2.873f,.25f),P(4.83f,.263f,1.85f),.137f,bark,Quaternion.identity);
            a.Joinery(p+P(0,3.03f,.25f),P(4.91f,.123f,1.93f),.067f,heart,Quaternion.identity);
            a.Box(p+P(0,3.826f,.967f),P(3.54f,1.49f,1.92f),mortar);
            for(int j=0;j<4;j++)
                for(int k=-2;k<=2;k++)
                {
                    var position=p+P(k*.706f,3.267f+j*.37f,.097f);
                    Ashlar(position,P(.71f,.371f,R(.455f,.558f)),library?.054f:.127f,Tint(sandstone,.23f),
                        Quaternion.Euler(0,R(-4,4),R(-3,3)));
                }
            Mantel(p,library);
            Fender(p,library);
            for(int j=0;j<8;j++)
            {
                var coal=p+P((j-3.5f)*.241f,.501f,R(-.19f,.16f));
                a.Ball(coal,P(.178f,.109f,.175f),j%2==0?C("fc5925"):shade,7);
            }
            for(int j=-1;j<=1;j++)
            {
                var log=p+P(0,.619f+.092f*Abs(j),.149f*j);
                var end=log+P(.83f,.15f*j,-.28f*j);
                var start=log-P(.83f,.15f*j,-.28f*j);
                a.Rod(start,end,.127f,.118f,soot,9);
                a.Rod(end,end+X(.012f),.1f,.092f,heart,9);
                a.Rod(start,start-X(.012f),.107f,.104f,heart,9);
            }
            for(int j=0;j<11;j++)
            {
                var basePoint=p+P((j-5)*.139f,.652f,R(-.17f,.31f));
                float h=R(.79f,1.48f)*(1-.088f*Abs(j-5));
                for(int k=0;k<3;k++)
                {
                    var foot=basePoint-Z(.054f*k);
                    var mid=foot+Y(.27f*h);
                    var edge=P(.194f-.032f*k,0,.079f*Cos(j));
                    var tip=foot+P(.132f*Sin(j),h*(1-.24f*k),.035f);
                    var flame=k==0?C("fa591b"):k==1?C("ffa72b"):C("fff295");
                    var bend=Vector3.Lerp(mid,tip,.51f)+X(.077f*Cos(2.41f*j+.53f*k));
                    var pinch=edge*(.36f+.089f*Sin(j));
                    a.Sail(foot,mid-edge,bend-pinch,bend,flame,0,.041f,.119f,.119f);
                    a.Sail(foot,bend,bend+pinch,mid+edge,flame,0,.119f,.119f,.039f);
                    a.Sail(bend-pinch,tip,bend+pinch,bend-Y(.031f),flame,.119f,.162f,.119f,.119f);
                }
                if(j%3==0) a.Glow(basePoint+P(0,.426f,-.25f),.749f,C("ff8433"));
            }
            a.Glow(p+P(0,1.28f,-.37f),2.18f,C("ff8e3c"));
        }

        // Pleated round cushion. Its edge, gathered centre and radial seams
        // are one continuous surface, closed on the hidden side as well.
        void Cushion(Vector3 center,Quaternion rot)
        {
            var green=C("227d78");
            var hue=C("328987");var seam=C("185e63");
            Vector3 Petal(int i,int k)
            {
                float t=(i%24)*PI/12;
                float r=k==0?.041f:k==1?.219f:k==2?.348f:.263f;
                float h=k==0?.125f:k==1?.229f:k==2?.019f:-.135f;
                if(i%3==0){r*=.91f;h-=k==1?.043f:.014f;}
                return center+rot*P(Cos(t)*r,h,Sin(t)*r);
            }
            var back=center+rot*Y(-.182f);
            var front=center+rot*Y(.124f);
            for(int i=0;i<24;i++)
            {
                var c=i%3==0?green:i%3==1?hue:C("23736b");
                for(int k=0;k<3;k++)
                {
                    var u=Petal(i,k);var v=Petal(i+1,k);
                    var w=Petal(i,k+1);var z=Petal(i+1,k+1);
                    a.Quad(u,v,z,w,k==2?seam:c);
                }
                a.Tri(front,Petal(i+1,0),Petal(i,0),seam);
                a.Tri(back,Petal(i,3),Petal(i+1,3),seam);
            }
            a.Ball(front+rot*Y(.028f),P(.051f,.051f,.049f),brass,8);
        }

        void QuiltedPillow(Vector3 center,Quaternion rot)
        {
            a.Joinery(center,P(.686f,.377f,.684f),.149f,brass,rot);
            var face=center+rot*Y(.191f);
            var u=rot*X(.052f);var v=rot*Z(.052f);
            for(int j=-2;j<=2;j++)
                for(int k=-2;k<=2;k++)
                {
                    if((k+j)%2!=0||(Abs(k)+Abs(j)==4))continue;
                    var c=face+u*(k*2)+v*(j*2);
                    a.Quad(c-u-v,c-u+v,c+u+v,c+u-v,j==0||k==0?ivory:red);
                }
            a.Ball(face+rot*Y(.014f),P(.042f,.039f,.031f),red,8);
        }

        void CouchPiping(Vector3 p)
        {
            var cord=C("ffb051");var shadeRed=C("a83b30");
            for(int i=-1;i<=1;i++)
            {
                var c=p+X(i*.903f);
                var stitch=c+P(0,.583f,-.752f);
                var reach=X(.317f);
                a.Quad(stitch-reach,stitch-reach+Y(.017f),stitch+reach+Y(.017f),stitch+reach,cord);
                var rot=Quaternion.Euler(79,0,0);
                var face=c+P(0,1.025f,.57f)-rot*Y(.269f);
                var top=face+rot*Z(-.337f);
                var left=rot*X(-.206f);
                a.Quad(top+left,top+left+Y(.021f),top-left+Y(.021f),top-left,cord);
                var tack=face-rot*Z(.144f);
                foreach(int s in new[]{-1,1})
                {
                    var v=rot*P(.102f*s,0,-.119f);
                    a.Quad(tack-X(.009f),tack+v-X(.009f),tack+v+X(.009f),tack+X(.009f),shadeRed);
                }
                a.Ball(tack,P(.047f,.043f,.033f),brass,6);
            }
            foreach(int s in new[]{-1,1})
            {
                var arm=p+P(1.572f*s,.981f,-.797f);
                a.Rod(arm+Z(.117f),arm+Z(.008f),.196f,.171f,shadeRed,16);
                for(int i=0;i<16;i++)
                {
                    Vector3 Loop(int j,float r)
                    {
                        float t=j*PI/8;
                        float z=.011f*(r-.146f)/.017f-.007f;
                        return arm+P(r*Cos(t),r*Sin(t),z);
                    }
                    a.Quad(Loop(i,.146f),Loop(i+1,.146f),Loop(i+1,.163f),Loop(i,.163f),cord);
                }
                a.Rod(arm+Z(.031f),arm-Z(.015f),.149f,.134f,C("d55335"),16);
                a.Ball(arm-Z(.019f),P(.047f,.047f,.022f),brass,7);
            }
        }

        void ReadingCorner(Vector3 p)
        {
            var fabric=C("db603b");
            var quilt=C("a03f32");
            a.Block(p+Y(.692f),P(3.58f,1.38f,1.54f));
            foreach(int s in new[]{-1,1})
            {
                foreach(int d in new[]{-1,1})
                {
                    var leg=p+P(1.415f*s,0,d*.518f);
                    a.Rod(leg,leg+Y(.34f),.094f,.116f,bark);
                    a.Rod(leg,leg+Y(.053f),.102f,.099f,brass);
                }
                var arm=p+P(s*1.572f,.717f,0);
                a.Joinery(arm,P(.51f,.82f,1.54f),.24f,fabric,Quaternion.identity);
                a.Rod(arm+P(0,.263f,-.56f),arm+P(0,.263f,.61f),.241f,.241f,fabric,14);
                a.Ball(arm+P(0,.264f,-.543f),P(.242f,.246f,.201f),fabric,12);
            }
            a.Joinery(p+Y(.34f),P(3.38f,.358f,1.46f),.211f,quilt,Quaternion.identity);
            for(int i=-1;i<=1;i++)
            {
                var c=p+X(i*.903f);
                a.Joinery(c+P(0,.578f,-.071f),P(.911f,.323f,1.352f),.153f,Tint(fabric),Quaternion.identity);
                a.Joinery(c+P(0,1.025f,.57f),P(.928f,.53f,1.19f),.251f,Tint(fabric),Quaternion.Euler(79,0,0));
                if(i==0)continue;
                var pillow=c+P(.015f*i,1.061f,-.139f);
                var tilt=Quaternion.Euler(-75,11*i,-8*i);
                if(i>0)QuiltedPillow(pillow,tilt);
                else Cushion(pillow,tilt);
            }
            CouchPiping(p);
            var table=p+P(-.198f,0,-1.96f);
            a.Block(table+Y(.339f),P(1.81f,.69f,1.09f));
            for(int j=0;j<7;j++)
            {
                float r=1.806f-.053f*j;
                a.Rod(table+Y(.005f*j),table+Y(.005f*j+.005f),r,r,j==6?C("d09860"):j%2==0?heart:sand,36);
            }
            for(int i=0;i<14;i++)
            {
                float t=i*PI/7;
                var at=table+P(Cos(t)*1.286f,.038f,Sin(t)*1.286f);
                a.Cube(at,P(.169f,.006f,.169f),Quaternion.Euler(0,45-t*Rad2Deg,0),i%2==0?teal:ivory);
            }
            foreach(int s in new[]{-1,1})
                foreach(int d in new[]{-1,1})
                {
                    var leg=table+P(s*.682f,.034f,d*.338f);
                    a.Rod(leg,leg+Y(.526f),.094f,.116f,bark,10);
                    a.Rod(leg+Y(.349f),leg+Y(.397f),.126f,.126f,brass,10);
                }
            a.Joinery(table+Y(.529f),P(1.73f,.117f,.923f),.24f,bark,Quaternion.identity);
            a.Joinery(table+Y(.632f),P(1.957f,.173f,1.178f),.351f,heart,Quaternion.identity);
            Drawer(table,.94f,.718f);
            OpenBook(table+P(-.321f,.722f,-.015f));
            var cup=table+P(.551f,.722f,.04f);
            a.Rod(cup,cup+Y(.038f),.204f,.218f,ivory,16);
            a.Rod(cup+Y(.038f),cup+Y(.248f),.093f,.139f,teal,16);
            a.Rod(cup+Y(.244f),cup+Y(.259f),.141f,.139f,brass,16);
            a.Rod(cup+Y(.259f),cup+Y(.262f),.116f,.116f,bark,16);
            var milk=cup+Y(.265f);
            var foam=C("ffe5b0");
            for(int i=0;i<3;i++)
            {
                var from=milk+Z(.044f*i-.071f);
                foreach(int s in new[]{-1,1})
                {
                    var tip=from+P(s*(.066f-.009f*i),0,.051f);
                    var mid=(from+tip)*.5f;
                    a.Quad(from,mid+Z(.018f*s),tip,mid-Z(.018f*s),foam);
                }
            }
            a.Quad(milk-X(.005f)-Z(.083f),milk-X(.005f)+Z(.071f),milk+X(.005f)+Z(.071f),milk+X(.005f)-Z(.083f),foam);
            for(int i=-3;i<3;i++)
            {
                Vector3 Handle(float t)=>cup+P(.11f+.107f*Cos(t),.153f+.074f*Sin(t),0);
                a.Rod(Handle(i*PI/6),Handle((i+1)*PI/6),.017f,.017f,teal,6);
            }
        }

        void BroadLeaves(Vector3 foot,float scale)
        {
            var green=C("357351");
            a.Block(foot+Y(.422f*scale),P(.84f,.898f,.828f)*scale);
            a.Ball(foot+Y(.491f*scale),P(.531f,.51f,.531f)*scale,teal,16);
            a.Rod(foot+Y(.784f*scale),foot+Y(.883f*scale),.438f*scale,.449f*scale,brass,16);
            a.Rod(foot+Y(.883f*scale),foot+Y(.896f*scale),.397f*scale,.397f*scale,bark,16);
            for(int i=0;i<11;i++)
            {
                float t=i*2.4f;
                var dir=P(Cos(t),0,Sin(t));
                var across=Vector3.Cross(dir,Vector3.up);
                var stem=foot+Y(.862f*scale);
                float length=R(.86f,1.42f);
                var root=stem+(dir*.136f+Y(.235f+.069f*i))*scale;
                a.Rod(stem,root,.023f*scale,.018f*scale,green,5);
                Vector3 Rib(float k)=>root+scale*(dir*(length*k*(1-.051f*i))+Y((1.12f+.108f*i)*k-.914f*k*k));
                for(int j=0;j<7;j++)
                {
                    float t0=j/7f,t1=(j+1)/7f;
                    var u=Rib(t0);
                    var v=Rib(t1);
                    // Narrowing folded midrib; unlike seven closed cylinders
                    // it has no buried caps where two segments meet.
                    var rr=u+Y(.008f*scale);var ss=v+Y(.008f*scale);
                    var mid=across*(.013f*scale);
                    a.Sail(u-mid,rr,ss,v-mid,lime,0,0,0,0);
                    a.Sail(rr,u+mid,v+mid,ss,leaf,0,0,0,0);
                    foreach(int s in new[]{-1,1})
                    {
                        var edge=(across*s-dir*.119f-Y(.245f))*scale*.243f;
                        var lhs=u+edge*Max(.024f,Sin(PI*t0));
                        var rhs=v+edge*Max(.024f,Sin(PI*t1));
                        a.Sail(u,lhs,rhs,v,Color.Lerp(green,lime,.057f*(j+s+1)),0,0,0,0);
                        if(j>0&&j<6)
                        {
                            var basePoint=rr+Y(.003f);
                            var end=Vector3.Lerp(v,rhs,.74f)+Y(.007f*scale);
                            var thin=(v-u)*.033f;
                            a.Sail(basePoint-thin,basePoint+thin,end+thin*.38f,end-thin*.38f,
                                Color.Lerp(green,lime,.57f),0,0,0,0);
                        }
                    }
                }
            }
        }
    }
}
