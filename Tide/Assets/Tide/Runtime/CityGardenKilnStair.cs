using UnityEngine;

namespace Milk.Tide
{
    public static partial class CityGarden
    {
        sealed partial class Garden
        {
            // 004. The eastern stair alone has clay nosings. Keep the 48 stone
            // treads and the continuous walk plane underneath exactly as built.
            void KilnStair()
            {
                var start=V(30,High,9);
                var end=V(30,0,37);
                var clay=Color.Lerp(orange,wood,.29f);
                var mortar=Color.Lerp(wood,stone,.28f);
                const int count=48;
                const float half=3.12f;
                for(int i=0;i<count;i++)
                {
                    var lip=Vector3.Lerp(start,end,(i+.5f)/count)+U*.04f+F*(14f/count);
                    // Six bricks across with a half bond on alternate steps.
                    // The joint is part of the same profile, never an overlay.
                    int parts=6+i%2;
                    float left=-half;
                    for(int j=0;j<parts;j++)
                    {
                        float joint=-half+(j+1-.5f*(i%2))*half/3;
                        bool last=j==parts-1;
                        float right=last?half:joint-.009f;
                        float sun=((7*i+3*j)%11)*.029f+(i%4==0?.14f:0);
                        var face=Color.Lerp(clay,gold,sun);
                        KilnLip(lip+left*R,lip+right*R,face,j==0,last);
                        if(last)break;
                        left=joint+.009f;
                        KilnLip(lip+right*R,lip+left*R,mortar,false,false);
                    }
                }
                // A short blue dado between existing posts at the foot.
                // Its top and toe meet the inclined beams on their inner faces.
                const int bays=11;
                float slope=Mathf.Sqrt(1.0625f);
                for(int s=-1;s<=1;s+=2)
                for(int i=bays-3;i<bays;i++)
                {
                    var dir=F-.25f*U;
                    var p=Vector3.Lerp(start,end,i/(float)bays)+3.36f*s*R+.105f*dir;
                    var q=Vector3.Lerp(start,end,(i+1)/(float)bays)+3.36f*s*R-.105f*dir;
                    var lo=(.12f+.11f*slope)*U;
                    var hi=(.62f-.05f*slope)*U;
                    for(int side=-1;side<=1;side+=2)
                    {
                        var off=side*.046f*R;
                        var l=(side==1?p:q)+off;
                        var r=(side==1?q:p)+off;
                        a.WashQuad(l+lo,l+hi,r+hi,r+lo,tile,blue,blue,tile);
                    }
                }

                // Window sills stop at z=30.225 and 33.175. Stay in the blank
                // bays beyond the pilasters at z=28.8 and 34.3 on the blue wall.
                var foot=V(26.44f,2.55f,35.66f);
                KilnArch(foot);
                WallUrn(foot,1.18f,orange,ruby);
                WallUrn(V(26.44f,4.04f,29.54f),.80f,gold,peach);
            }

            // Five folds wrap the tread edge. The end fans close against the
            // existing solid step, with no duplicated internal end faces.
            void KilnLip(Vector3 left,Vector3 right,Color c,bool first,bool last)
            {
                var warm=Color.Lerp(c,honey,.43f);
                var dark=Color.Lerp(c,wood,.58f);
                Vector3 p=left-.24f*F,q=right-.24f*F;
                void Fold(float z,float y,Color lo,Color hi)
                {
                    var offset=z*F+y*U;
                    var u=left+offset;
                    var v=right+offset;
                    a.WashQuad(p,u,v,q,lo,hi,hi,lo);
                    if(first)a.Tri(left,u,p,c);
                    if(last)a.Tri(right,q,v,c);
                    p=u;q=v;
                }
                Fold(-.201f,.012f,dark,c);
                Fold(-.007f,.012f,c,warm);
                Fold(.015f,-.006f,warm,c);
                Fold(.015f,-.061f,c,dark);
                Fold(0,-.074f,dark,dark);
            }

            // Joint mitres share the same radial cross-section, including
            // both transitions between straight jambs and curved voussoirs.
            void KilnArch(Vector3 foot)
            {
                var prev=foot;
                var axis=-F;
                var lift=.046f*R;
                for(int i=0;i<=13;i++)
                {
                    float t=Mathf.Min(i,12)*Mathf.PI/12;
                    var ray=i==0?-F:i>=12?F:Mathf.Sin(t)*U-Mathf.Cos(t)*F;
                    var next=i==13?foot:foot+1.27f*U;
                    var tone=i==6||i==7?honey:pearl;
                    var l=prev+.997f*axis;
                    var m=prev+.975f*axis+lift;
                    var n=prev+.905f*axis+lift;
                    var r=prev+.883f*axis;
                    var h=next+.997f*ray;
                    var j=next+.975f*ray+lift;
                    var k=next+.905f*ray+lift;
                    var v=next+.883f*ray;
                    a.Quad(l,h,j,m,stone);
                    a.Quad(m,j,k,n,tone);
                    a.Quad(n,k,v,r,gold);
                    if(i==0)a.Quad(l,m,n,r,stone);
                    if(i==13)a.Quad(v,k,j,h,stone);
                    prev=next;
                    axis=ray;
                }
            }

            // A flat-backed clay wall vase, closed at both ends. All flower
            // stems emerge from the inset earthen centre of the same vessel.
            void WallUrn(Vector3 foot,float size,Color clay,Color flower)
            {
                const int n=10;
                var deep=Color.Lerp(wood,clay,.33f);
                // A shallow brass shelf sits flush to the flat back. Both
                // pegs return to the wall under the clay instead of hanging.
                var shelf=foot+size*(R*.062f-U*.027f);
                a.Box(shelf,size*V(.14f,.052f,.47f),gold);
                for(int side=-1;side<=1;side+=2){
                    var peg=foot+size*(side*.154f*F-.131f*U);
                    a.Beam(peg-R*.01f,peg+size*(R*.105f+U*.089f),.021f,.023f,deep);
                    a.Ball(peg+R*.022f,V(.04f,.045f,.045f)*size,honey,6);
                }
                var glaze=Color.Lerp(clay,honey,.51f);
                Vector3 Point(float y,float radius,int i)
                {
                    float t=i*Mathf.PI/n;
                    float depth=i==0||i==n?0:Mathf.Sin(t)*.15f;
                    return foot+size*(y*U+radius*(depth*R-.398f*Mathf.Cos(t)*F));
                }
                for(int k=0;k<n;k++)
                {
                    var l=Point(0,.46f,k);
                    var r=Point(0,.46f,k+1);
                    a.Tri(foot,l,r,deep);
                    void BandTo(float y,float radius,Color bottom,Color top)
                    {
                        var a0=Point(y,radius,k);
                        var a1=Point(y,radius,k+1);
                        a.WashQuad(l,a0,a1,r,bottom,top,top,bottom);
                        l=a0;r=a1;
                    }
                    BandTo(.055f,.53f,deep,glaze);
                    BandTo(.211f,.88f,deep,clay);
                    BandTo(.372f,1,clay,clay);
                    BandTo(.428f,1,glaze,honey);
                    BandTo(.536f,.84f,clay,deep);
                    BandTo(.56f,.91f,deep,glaze);
                    BandTo(.619f,.92f,clay,glaze);
                    BandTo(.635f,.77f,honey,glaze);
                    a.Tri(foot+size*.635f*U,r,l,ink);
                }
                for(int j=-2;j<=2;j++)
                {
                    var root=foot+size*(.635f*U+.068f*R+.079f*j*F);
                    var tip=root+size*((.54f-.056f*j*j+.06f*j)*U+.066f*j*F+.041f*R);
                    a.Rod(root,tip,.014f*size,.009f*size,leaf,5);
                    for(int k=0;k<4;k++)
                    {
                        int sign=k%2==0?1:-1;
                        var bud=Vector3.Lerp(root,tip,.12f+k*.193f);
                        var axis=size*(sign*(.21f-.012f*k)*F+(.029f+.02f*k)*U+.041f*R);
                        var across=size*(.064f*U-sign*.021f*F);
                        a.CityLeaf(bud,bud+axis,across,.034f*size*R,k%3==0?jade:leaf,true);
                    }
                    a.CityBloom(tip,(R+.27f*j*F+.19f*U).normalized,size*(j==0?.116f:.089f),
                        j%2==0?flower:pink,j*.73f,true);
                }
            }
        }
    }
}
