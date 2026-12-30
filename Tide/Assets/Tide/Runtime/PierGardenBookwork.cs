using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public sealed partial class PierGarden
    {
        // The exterior stonework and the interior reveal meet on a shared
        // arch. Its original solid collider also protects the window bars.
        void ArchWall(float depth,Color stone)
        {
            const float left=1.45f,right=3.25f,sill=1.215f,spring=3.165f,top=5.08f;
            a.Block(P(0,2.54f,depth),P(11.12f,top,.32f));
            a.Box(P((left-5.56f)*.5f,2.54f,depth),P(5.56f+left,top,.32f),stone);
            a.Box(P((right+5.56f)*.5f,2.54f,depth),P(5.56f-right,top,.32f),stone);
            a.Box(P(2.35f,sill*.5f,depth),P(1.8f,sill,.32f),stone);
            Vector3 Curve(int k)=>P(2.35f-.9f*Cos(k*PI/14),spring+.9f*Sin(k*PI/14),depth);
            var edge=Z(.16f);
            for(int j=0;j<14;j++)
            {
                var q=Curve(j);var r=Curve(j+1);
                var highL=q+Y(top-q.y);var highR=r+Y(top-r.y);
                a.Quad(q-edge,highL-edge,highR-edge,r-edge,stone);
                a.Quad(r+edge,highR+edge,highL+edge,q+edge,stone);
                a.Quad(q-edge,r-edge,r+edge,q+edge,stone);
                var outward=Z(.19f);
                a.Quad(q+outward,r+outward,r+outward+Y(.178f),q+outward+Y(.178f),chalk);
            }
            foreach(int s in new[]{-1,1})
                a.Box(P(2.35f+s,2.18f,depth+.164f),P(.197f,2.06f,.237f),chalk);
            a.Box(P(2.35f,1.135f,depth+.185f),P(2.43f,.167f,.39f),chalk);
            StoneCourses(P(0,0,depth+.172f),X(1),Z(1),10.97f);
        }

        // Bindings have a real folded spine. The fore-edge turns with the boards,
        // including on the inclined volume at the end of a run.
        void Binding(Vector3 p,Vector3 front,float depth,float width,float height,
            Color cover,Color label,bool pulled,int pattern,float lean)
        {
            var axis=Vector3.Cross(Vector3.up,front);
            // Slide the foot into the gap so the tilted volume rests against
            // its neighbour rather than hovering between two standing books.
            if(lean!=0)
            {
                float gap=Abs(lean);
                float run=Min(.154f,gap*.87f);
                float rise=Sqrt(height*height-run*run);
                p+=axis*(Sign(lean)*(gap-run+width*(.5f-.48f*rise/height)));
                lean=Sign(lean)*run/rise;
            }
            var up=(Vector3.up+axis*lean).normalized;
            var across=Vector3.Cross(up,front);
            var edge=across*(width*.48f);
            p+=Y(Abs(edge.y));
            var back=p-front*(depth*.5f);
            var face=p+front*(depth*.5f);
            var lip=front*Min(.042f,width*.219f);
            var h=up*height;
            var paper=Color.Lerp(chalk,ivory,.62f);
            var curve=edge*.68f;
            var a0=face-edge;var b0=face-curve+lip;var c0=face+curve+lip;var d0=face+edge;
            var board=Color.Lerp(cover,shade,.23f);
            // The plank darkens the foot of each binding. The near shoulder
            // catches a reflected stripe from the window-facing board.
            Color shadow=Color.Lerp(board,shade,.64f);
            Color fold=Color.Lerp(cover,ivory,.165f);
            a.WashQuad(back-edge,a0,a0+h,back-edge+h,shadow,board,board,shadow);
            a.WashQuad(d0,back+edge,back+edge+h,d0+h,board,shadow,shadow,board);
            void Spine(Vector3 l,Vector3 r,Color lc,Color rc)
            {
                Vector3 rise=h*.25f;
                a.WashQuad(l,r,r+rise,l+rise,Color.Lerp(lc,shadow,.76f),Color.Lerp(rc,shadow,.76f),rc,lc);
                a.WashQuad(l+rise,r+rise,r+h,l+h,lc,rc,Color.Lerp(rc,shadow,.33f),Color.Lerp(lc,shadow,.29f));
            }
            Spine(a0,b0,board,fold);
            Spine(b0,c0,Color.Lerp(cover,ivory,.083f),Color.Lerp(cover,board,.72f));
            Spine(c0,d0,board,shadow);
            a.Quad(back-edge+h,a0+h,d0+h,back+edge+h,cover);
            a.Quad(a0+h,b0+h,c0+h,d0+h,cover);
            if(lean!=0||pulled)
            {
                a.Quad(back+edge,d0,a0,back-edge,board);
                a.Quad(d0,c0,b0,a0,board);
            }
            var page=p+h+up*.003f;
            var length=front*(depth*.46f);
            Color tail=Color.Lerp(paper,board,.55f);
            a.WashQuad(page-edge*.83f-length,page-edge*.83f+length,page+edge*.83f+length,page+edge*.83f-length,tail,paper,paper,tail);
            if(!pulled){
                // Top edges of folded sections under each pair of boards.
                Color crease=Color.Lerp(paper,heart,.42f);
                for(int k=0;k<2;k++){
                    var v=page+edge*(k*.56f-.31f+(pattern%5)*.032f)+up*.0017f;
                    var line=across*(k==0?.0015f:.0024f);
                    a.WashQuad(v-line-length,v-line+length,v+line+length,v+line-length,tail,crease,crease,tail);
                }
            }
            var panel=face+lip+front*.003f;
            void Band(float y,float tall,float span,Color tint,float lift=0)
            {
                var stripe=panel+front*lift+up*(y*height);var reach=curve*span;
                Color sheen=Color.Lerp(tint,ivory,.15f),end=Color.Lerp(tint,cover,.2f);
                a.WashQuad(stripe-reach,stripe+reach,stripe+reach+up*tall,stripe-reach+up*tall,sheen,end,tint,sheen);
            }
            void Gem(float y,float span,float rise,Color tint)
            {
                var center=panel+up*(height*y)+front*.004f;
                var l=curve*span;var r=up*rise;
                Color pale=Color.Lerp(tint,ivory,.48f),deep=Color.Lerp(tint,board,.43f);
                a.WashQuad(center-l,center-r,center+l,center+r,tint,deep,tint,pale);
                if(rise>.052f&&width>.14f){
                    var pin=center+front*.0014f;
                    a.WashQuad(pin-l*.67f,pin-r*.68f,pin+l*.67f,pin+r*.68f,board,cover,board,shadow);
                    a.WashQuad(pin-l*.32f+front*.0013f,pin-r*.37f+front*.0013f,
                        pin+l*.32f+front*.0013f,pin+r*.37f+front*.0013f,pale,tint,pale,ivory);
                }
            }
            var ink=Color.Lerp(cover,shade,.61f);
            switch(pattern%6)
            {
                case 0: // Linen with a pasted, ruled paper label.
                    Band(.49f,.102f,.89f,ivory);
                    Band(.55f,.009f,.59f,ink,.003f);
                    Band(.61f,.012f,.42f,ink,.003f);
                    Band(.12f,.018f,1,board);
                    break;
                case 1: // Gold tooling around a coloured title piece.
                    Band(.52f,height*.26f,1,ink);
                    Band(.52f,.009f,1,label,.003f);
                    Band(.77f,.009f,1,label,.003f);
                    Gem(.65f,.56f,.032f,brass);
                    Band(.14f,.011f,1,label);
                    break;
                case 2:
                    Band(.07f,.025f,1,ink);
                    Band(.84f,.026f,1,ink);
                    Band(.74f,.009f,1,label);
                    Gem(.56f,.72f,.062f,label);
                    Gem(.32f,.31f,.019f,brass);
                    break;
                case 3:
                    Band(.16f,.009f,.97f,brass);
                    Band(.21f,.009f,.97f,brass);
                    Band(.49f,.017f,.58f,label);
                    Band(.57f,.017f,.85f,label);
                    Band(.81f,.014f,.97f,brass);
                    break;
                case 4:
                    Band(.21f,height*.6f,.36f,ink);
                    Gem(.52f,.85f,.071f,brass);
                    Gem(.23f,.38f,.019f,ivory);
                    Gem(.77f,.38f,.019f,ivory);
                    break;
                default:
                    Band(.21f,.056f,.82f,label);
                    Band(.25f,.009f,.47f,ink,.003f);
                    Band(.77f,.021f,1,board);
                    break;
            }
            if(height>.41f&&pattern%3!=2){
                // Bound endbands sit just inside the headcap, with a contact
                // line underneath the tooling instead of a floating decal.
                Band(.912f,.014f,.99f,shadow);
                Band(.924f,.012f,1,pattern%3==0?label:fold,.002f);
                Band(.055f,.011f,.96f,board);
            }
            if(!pulled)return;
            Band(.07f,.009f,1,brass);
            Band(.91f,.009f,1,brass);
            var tie=page+up*.004f;
            var bend=face+lip+h+up*.007f+front*.019f;
            var ribbon=across*.018f;
            a.Quad(tie-ribbon,bend-ribbon,bend+ribbon,tie+ribbon,red);
            var end=bend-up*.159f;
            a.Quad(end-ribbon,end+ribbon,bend+ribbon,bend-ribbon,red);
            a.Tri(end-ribbon,end-ribbon-up*.024f,end,red);
            a.Tri(end,end+ribbon-up*.024f,end+ribbon,red);
            var top=page+up*.002f;
            foreach(int s in new[]{-1,1})
            {
                var line=top+edge*(.51f*s);
                a.Quad(line-across*.002f-length,line-across*.002f+length,line+across*.002f+length,line+across*.002f-length,sand);
                var l=face+across*(s*(width*.48f+.002f));
                var side=front*(-s*.078f);
                for(int i=0;i<2;i++)
                {
                    var at=l+front*(-.087f)+up*(i==0?.025f:height-.047f);
                    a.Quad(at-side,at+side,at+side+up*.021f,at-side+up*.021f,brass);
                }
            }
        }

        // A compass rose in the plane of a cover, a shelf crest or the rug.
        // x cross y points towards the viewer. Each ray folds along its ridge.
        void RoseInlay(Vector3 center,Vector3 x,Vector3 y,Color gold,Color shadow)
        {
            var peak=center+Vector3.Cross(x,y).normalized*.006f;
            for(int k=0;k<8;k++)
            {
                float t=k*PI/4;
                var dir=x*Cos(t)+y*Sin(t);
                var cross=(y*Cos(t)-x*Sin(t))*.153f;
                var root=center+dir*.32f;
                var tip=center+dir*(k%2==0?1:.66f);
                a.Tri(peak,root-cross,tip,gold);
                a.Tri(peak,tip,root+cross,shadow);
            }
        }

        // One bay can hold a volume on display. Both boards, the rounded hinge,
        // its tooled corners and the brass shelf stop are modelled in depth.
        void AtlasStand(Vector3 foot,Vector3 front,Color hide)
        {
            var x=Vector3.Cross(Vector3.up,front);
            var n=(front+Y(.19f)).normalized;
            var y=Vector3.Cross(n,x);
            var rot=Quaternion.LookRotation(n,y);
            var p=foot+Y(.216f);
            a.Cube(p,P(.328f,.398f,.073f),rot,ivory);
            foreach(int k in new[]{-1,1})
                a.Cube(p+n*(k*.042f),P(.349f,.42f,.016f),rot,hide);
            var spine=p+x*.167f;
            a.Rod(spine-y*.209f,spine+y*.209f,.055f,.055f,Color.Lerp(hide,shade,.25f),8);
            var c=p+n*.054f-x*.018f;
            for(int s=-1;s<=1;s+=2)
            {
                var dx=x*(.125f*s);var dy=y*(.181f*s);
                var u=x*.125f;var v=y*.181f;
                a.Quad(c-u+dy,c+u+dy,c+u+dy+y*.008f,c-u+dy+y*.008f,brass);
                a.Quad(c+dx-v,c+dx+x*.007f-v,c+dx+x*.007f+v,c+dx+v,brass);
                foreach(int j in new[]{-1,1})
                {
                    var corner=c+dx+v*j+n*.002f;
                    if(s==j)a.Tri(corner,corner-x*(s*.062f),corner-y*(j*.063f),brass);
                    if(s!=j)a.Tri(corner,corner-y*(j*.063f),corner-x*(s*.062f),brass);
                }
            }
            RoseInlay(c+n*.003f,x*.111f,y*.141f,ivory,brass);
            var rail=foot+front*.119f;
            a.Cube(rail+Y(.029f),P(.472f,.055f,.093f),Quaternion.LookRotation(front),heart);
            a.Cube(rail+Y(.047f)+front*.046f,P(.483f,.026f,.021f),Quaternion.LookRotation(front),brass);
        }

        void Pages(Vector3 p,bool chart)
        {
            // A raised gutter, relaxed page edges and a stitched linen spine.
            // Notes and ruled columns stay in page space on the curved leaf.
            foreach(int s in new[]{-1,1})
            {
                var cover=Quaternion.Euler(0,0,3*s);
                a.Cube(p+P(.224f*s,.032f,0),P(.46f,.035f,.572f),cover,C("804138"));
                Vector3 Page(float x,float z,float offset=0)=>
                    p+P(x*s,.102f+.035f*Sin(PI*x/.453f)+.042f*x+offset,z);
                for(int j=0;j<8;j++)
                {
                    float lo=.429f*j/8,hi=.429f*(j+1)/8;
                    var q=Page(lo,-.263f);var r=Page(hi,-.263f);
                    var far=Z(.526f);
                    var hue=j==0?chalk:ivory;
                    if(s>0)a.Quad(q,q+far,r+far,r,hue);
                    else a.Quad(r,r+far,q+far,q,hue);
                    var botL=p+P(lo*s,.046f+.052f*lo,-.263f);
                    var botR=p+P(hi*s,.046f+.052f*hi,-.263f);
                    if(s<0){(q,r)=(r,q);(botL,botR)=(botR,botL);}
                    a.Quad(botL,q,r,botR,chalk);
                    a.Quad(botR+far,r+far,q+far,botL+far,chalk);
                    if(j!=7)continue;
                    var edge=Page(.429f,-.263f);
                    var basePoint=p+P(.429f*s,.066f,-.263f);
                    if(s>0)a.Quad(basePoint,edge,edge+far,basePoint+far,chalk);
                    else a.Quad(basePoint+far,edge+far,edge,basePoint,chalk);
                }
                void Ink(float from,float to,float z,float width,Color tone)
                {
                    int parts=Max(1,CeilToInt((to-from)/.083f));
                    for(int j=0;j<parts;j++)
                    {
                        var u=Page(Lerp(from,to,(float)j/parts),z,.004f);
                        var v=Page(Lerp(from,to,(float)(j+1)/parts),z,.004f);
                        if(s<0)(u,v)=(v,u);
                        a.Quad(u,u+Z(width),v+Z(width),v,tone);
                    }
                }
                // Small engraved illustrations follow the actual curved sheet.
                // The left leaf carries a diagram, the right caption and notes.
                var ochre=C("bc7648");
                var navy=C("31455e");
                void Mark(float x,float z,float dx,float dz,float w,Color tone,float bias=.006f)
                {
                    float scale=.5f*w/Sqrt(dx*dx+dz*dz);
                    float u=-dz*scale,v=dx*scale;
                    var a0=Page(x-u,z-v,bias);var a1=Page(x+u,z+v,bias);
                    var b0=Page(x+dx-u,z+dz-v,bias);var b1=Page(x+dx+u,z+dz+v,bias);
                    if(s>0)a.Quad(a0,a1,b1,b0,tone);
                    else a.Quad(b0,b1,a1,a0,tone);
                }
                void Leaf(float x,float z,float dx,float dz,Color tone,float spread=.32f)
                {
                    var u=Page(x,z,.009f);var v=Page(x+dx,z+dz,.009f);
                    var l=Page(x+dx*.49f-dz*spread,z+dz*.49f+dx*spread,.009f);
                    var r=Page(x+dx*.49f+dz*spread,z+dz*.49f-dx*spread,.009f);
                    if(s<0)(l,r)=(r,l);
                    a.Tri(u,l,v,tone);a.Tri(v,r,u,Color.Lerp(tone,ivory,.28f));
                }
                Ink(.045f,.391f,.223f,.005f,ochre);
                Ink(.045f,.391f,-.222f,.005f,ochre);
                foreach(float x in new[]{.045f,.391f})
                    Mark(x,-.222f,0,.449f,.005f,ochre);
                for(int j=0;j<3;j++)
                {
                    float x=.048f+.173f*j;
                    foreach(float z in new[]{-.221f,.225f})Mark(x-.009f,z,.017f,0,.018f,red,.008f);
                }
                if(s<0)
                {
                    if(chart)
                    {
                        const int steps=24;
                        for(int i=0;i<steps;i++)
                        {
                            float t=i*PI*2/steps,u=(i+1)*PI*2/steps;
                            float x=.22f+.122f*Cos(t),z=.024f+.122f*Sin(t);
                            Mark(x,z,.122f*(Cos(u)-Cos(t)),.122f*(Sin(u)-Sin(t)),.006f,teal);
                            if(i%3!=0) Mark(x,z,.011f*Cos(t),.011f*Sin(t),.005f,ochre);
                        }
                        for(int i=0;i<8;i++)
                        {
                            float t=i*PI/4;
                            float r=i%2==0?.148f:.093f;
                            Leaf(.22f,.024f,r*Cos(t),r*Sin(t),i==2?red:i%2==0?navy:ochre,.161f);
                        }
                        for(int j=0;j<2;j++)
                            for(int k=0;k<11;k++)
                            {
                                float z=-.157f-j*.022f;
                                Mark(.082f+k*.025f,z+.007f*Cos(1.4f*k),.025f,
                                    .007f*(Cos(1.4f*(k+1))-Cos(1.4f*k)),.005f,j==0?teal:navy);
                            }
                    }
                    else
                    {
                        for(int k=0;k<7;k++)
                        {
                            float t=k*.61f;
                            float x=.23f-.035f*Sin(t),z=-.18f+k*.044f;
                            float dx=.035f*(Sin(t)-Sin(t+.61f));
                            Mark(x,z,dx,.044f,.008f,teal);
                            if(k<5)Leaf(x+dx,z+.042f,(k%2==0?.116f:-.091f)*(1-.066f*k),.064f,k%2==0?leaf:teal);
                        }
                        for(int j=0;j<7;j++)
                            Leaf(.258f,.125f,.059f*Cos(j*2*PI/7),.059f*Sin(j*2*PI/7),j%2==0?red:ochre,.37f);
                        Mark(.245f,.125f,.028f,0,.025f,brass,.012f);
                    }
                }
                else
                {
                    Ink(.083f,.216f,.176f,.017f,chart?navy:teal);
                    Ink(.236f,.309f,.176f,.017f,red);
                    Ink(.083f,.352f,.153f,.004f,ochre);
                    for(int j=0;j<8;j++)
                    {
                        float z=.119f-j*.035f;
                        float x=.114f+.034f*Sin(j*2);
                        Ink(.075f,x,z,.007f,j==0||j==4?red:navy);
                        Ink(x+.012f,.221f+.025f*Sin(j),z,.007f,bark);
                        Ink(.263f,.323f+.031f*Sin(j+1),z,.007f,navy);
                        if(j%3==1)Ink(.37f,.377f,z,.009f,red);
                    }
                    Ink(.081f,.188f,-.176f,.007f,teal);
                    Ink(.208f,.246f,-.176f,.007f,teal);
                    var seal=Page(.338f,-.163f,.008f);
                    a.Rod(seal,seal+Y(.01f),.035f,.033f,red,10);
                    RoseInlay(seal+Y(.011f),X(.024f),-Z(.024f),ivory,brass);
                }
                // Thin gilt fore-edges and a strip of visible paper at the foot.
                for(int j=0;j<8;j++)
                {
                    var x=.429f*j/8;var x1=.429f*(j+1)/8;
                    var lo=Page(x,-.264f,-.022f);var hi=Page(x1,-.264f,-.022f);
                    if(s<0)(lo,hi)=(hi,lo);
                    a.Quad(lo,lo+Y(.004f),hi+Y(.004f),hi,sand);
                }
            }
            var corner=p+P(0,.116f,-.267f);
            a.Quad(corner-X(.015f),corner-X(.015f)+Z(.411f),corner+X(.015f)+Z(.411f),corner+X(.015f),red);
            var tip=corner-P(.057f,.093f,.072f);
            a.Sail(corner-X(.015f),corner+X(.015f),tip+X(.015f),tip-X(.015f),red,0,0,0,0);
        }

        void Drawer(Vector3 p,float half,float top)
        {
            var foot=p+P(0,top-.243f,-.474f);
            var width=half*1.44f;
            a.Box(foot,P(width+.043f,.194f,.082f),bark);
            a.Box(foot-Z(.048f),P(width,.154f,.039f),C("b77144"));
            a.Box(foot-Z(.07f),P(width*.92f,.112f,.022f),heart);
            foreach(int s in new[]{-1,1})
            {
                var pull=foot+P(s*width*.26f,0,-.082f);
                a.Rod(pull,pull-Z(.062f),.049f,.033f,brass,7);
                a.Ball(pull-Z(.074f),P(.048f,.047f,.041f),sand,6);
            }
            for(int j=0;j<4;j++)
            {
                var stroke=p+P(half*.72f*Sin(j*7),top+.0025f,.327f*Cos(4*j));
                a.Tri(stroke-X(.132f),stroke+Z(.011f),stroke+X(.08f),Color.Lerp(heart,sand,.44f));
            }
        }
    }
}
