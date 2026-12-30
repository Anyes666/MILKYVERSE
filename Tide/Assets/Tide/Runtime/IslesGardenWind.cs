using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    internal sealed partial class Isles
    {
        void Disc(Vector3 p,float r,Color color,int n=28)
        {
            for(int i=0;i<n;i++) a.Tri(p,p+D(i*360f/n)*r,p+D((i+1)*360f/n)*r,color);
        }

        void Band(Vector3 p,float inner,float outer,Color color,int n=36)
        {
            for(int i=0;i<n;i++)
            {
                var left=D(i*360f/n);var right=D((i+1)*360f/n);
                a.Quad(p+left*inner,p+left*outer,p+right*outer,p+right*inner,color);
            }
        }

        void Rose(Vector3 p,float r,Color color)
        {
            Band(p,r*.91f,r*.95f,color);
            Band(p,r*.82f,r*.86f,milk);
            for(int i=0;i<8;i++)
            {
                var head=p+D(45*i)*(r*(i%2==0?.99f:.66f));
                var left=p+D(45*i-22.5f)*(r*.24f);
                var right=p+D(45*i+22.5f)*(r*.24f);
                a.Tri(p,left,head,i==0?red:color);
                a.Tri(p,head,right,milk);
            }
            Disc(p+U*.004f,r*.125f,brass,12);
        }

        // A fired-clay postmark. Paired paper wings and a faceted seal in
        // the middle are deliberately quieter than the launch chevrons.
        void Postmark(Cay c)
        {
            var p=c.p+U*.027f;
            var tint=Color.Lerp(c.turf,timber,.55f);
            var leaf=Color.Lerp(tint,paint,.45f);
            for(int i=0;i<24;i++)
            {
                var l=D(i*15+.7f);var r=D(i*15+14.3f);
                a.Quad(p+l*2.05f,p+l*2.28f,p+r*2.28f,p+r*2.05f,i%3==0?tint:leaf);
            }
            Band(p,1.87f,1.93f,tint);
            var east=Vector3.Cross(U,c.exits[0]);var north=c.exits[0];
            foreach(int sign in new[]{-1,1})
            {
                var x=east*sign;
                for(int j=0;j<3;j++)
                {
                    var s=p-north*(j*.25f)+x*.46f;
                    var e=p+north*(.67f-.42f*j)+x*(1.58f-.2f*j);
                    var b=s-.19f*north+.18f*x;
                    if(sign>0) a.Tri(s,e,b,leaf);
                    else a.Tri(s,b,e,leaf);
                }
            }
            Disc(p,.56f,tint,8);Disc(p+.005f*U,.44f,paint,8);
            Disc(p+.009f*U,.35f,c==haven||c==dairy?red:jade,4);
        }

        void Cable(Vector3 s,Vector3 e,float dip,float thickness,Color color,int n=4)
        {
            var last=s;
            for(int j=1;j<=n;j++)
            {
                float t=j/(float)n;
                var p=Vector3.Lerp(s,e,t)-U*(4*dip*t*(1-t));
                a.Beam(last,p,thickness,thickness,color);
                last=p;
            }
        }

        void Pennant(Vector3 head,Vector3 tangent,float scale,Color color)
        {
            var wing=tangent*(scale*.56f);
            var point=head-U*scale+V(.56f,0,.19f)*scale;
            a.Sail(head-wing,head+wing,point+.03f*wing,point-.03f*wing,color,0,0,.12f,.12f);
        }

        void Mast(Vector3 p,float h,Color color)
        {
            a.Rod(p,p+h*U,.135f,.044f,beam,8);
            a.Rod(p,p+.32f*U,.25f,.16f,brass,8);
            a.Rod(p+U*(h-.16f),p+U*(h+.26f),.13f,.01f,gold,8);
            a.Block(p+U*(h*.5f),V(.26f,h,.26f));
            Streamer(p+(h-.21f)*U,h*.87f,h*.217f,color);
        }

        // A tapered swallowtail, with a cream selvedge, crocus yellow band
        // and a kite lozenge sewn into the red or blue field.
        void Streamer(Vector3 p,float len,float height,Color color)
        {
            Vector3 Cloth(float t,float v)
            {
                float edge=t-.16f*Max(0,1-Abs(v-.5f)*2)*Max(0,t*5-4);
                return p+V(len*edge,-v*height-.18f*Sin(t*4.2f)*height,
                    len*(.38f*edge+.046f*Sin(edge*10)));
            }
            for(int i=0;i<12;i++)
            {
                float l=i/12f,r=(i+1)/12f;
                for(int j=0;j<6;j++)
                {
                    float b=j/6f,t=(j+1)/6f;
                    bool mark=i>=3&&i<=6&&j>0&&j<5;
                    bool fold=mark && j==Min(i-2,7-i);
                    var dye=j==0||j==5?gold:i==1||i==9?paint:
                        mark?(fold?brass:milk):color;
                    a.Sail(Cloth(l,b),Cloth(r,b),Cloth(r,t),Cloth(l,t),dye,
                        l*.36f,r*.36f,r*.36f,l*.36f);
                }
            }
        }

        // One folded fork-tail kite. The ridge protrudes from the two wings.
        void Kite(Vector3 anchor,Vector3 p,float size,Color color)
        {
            var q=Quaternion.Euler(-12,-16,-23);
            var u=q*U*size;var x=q*X*size;var z=q*Z*size;
            Cable(anchor,p-.32f*z,.54f,.014f,paint,9);
            var head=p+u;var keel=p-.32f*z;var tail=p-1.19f*u+.13f*z;
            foreach(float sign in new[]{1f,-1f})
            {
                var wing=p+sign*x*1.49f+.38f*u+.16f*z;
                var fold=p+sign*x*.73f-.56f*u+.35f*z;
                a.Sail(head,wing,fold,keel,sign>0?color:Dye(color,.21f),.04f,.24f,.19f,0);
                a.Sail(keel,fold,tail,Vector3.Lerp(tail,keel,.52f),paint,0,.19f,.22f,.12f);
                var tag=fold;var s=tag;
                for(int j=0;j<7;j++)
                {
                    var e=s-u*.23f+x*(.18f+.16f*Sin(j*1.26f))+z*.09f;
                    a.Sail(s-.047f*x,s+.047f*x,e+.04f*x,e-.04f*x,j%3==0?gold:color,
                        .19f+j*.03f,.19f+j*.03f,.22f+j*.03f,.22f+j*.03f);
                    s=e;
                }
            }
            a.Beam(head,keel,.053f,.065f,brass);
            a.Beam(keel,tail,.042f,.042f,brass);
        }

        void Flight(Vector3 start,Vector3 end,float gain,Color color)
        {
            var dir=Flat(end-start).normalized;
            var side=Vector3.Cross(U,dir);
            var p=start+U*.036f;
            Disc(p,2.05f,jade);
            Band(p+U*.004f,1.82f,2.04f,paint);
            Band(p+U*.005f,1.58f,1.74f,color);
            for(int i=0;i<3;i++)
            {
                var tip=p+dir*(1.15f-.65f*i)+U*.012f;
                foreach(float sign in new[]{1f,-1f})
                {
                    var back=tip-dir*.54f+sign*.78f*side;
                    var inset=dir*.21f;
                    if(sign>0) a.Quad(tip,back,back-inset,tip-inset,i==0?color:paint);
                    else a.Quad(tip-inset,back-inset,back,tip,i==0?color:paint);
                }
            }
            var landing=end+U*.038f;
            Disc(landing,1.81f,paint);
            Band(landing+U*.004f,1.58f,1.76f,color);
            Rose(landing+U*.012f,1.41f,jade);
            // Rings follow the same sine used by the ride controller. Keep the
            // two air routes' crossing clear of hoops at the half-way point.
            foreach(float t in new[]{.22f,.79f})
            {
                var hub=Vector3.Lerp(start,end,t)+U*(1.04f+Sin(PI*t)*gain);
                Vector3 Rim(float deg) => side*Sin(deg*Deg2Rad)+U*Cos(deg*Deg2Rad);
                for(int j=0;j<24;j++)
                {
                    if(j==0||j==23||j==11||j==12) continue;
                    var v=Rim(15*j);var next=Rim(15*(j+1));
                    a.Sail(hub+2.06f*v,hub+2.17f*v,hub+2.17f*next,hub+2.06f*next,
                        j%4==0?milk:color,0,0,0,0);
                    if(j%6==0)
                    {
                        var at=hub+2.12f*v;
                        a.Glow(at,.41f,color);
                        var tip=at+dir*1.45f;
                        a.Sail(at-U*.09f,at+U*.09f,tip+U*.01f,tip-U*.01f,color,0,0,.21f,.21f);
                    }
                }
            }
        }

        void Arena(Cay c,Color color)
        {
            var p=c.p+.028f*U;
            Disc(p,8.55f,C("cdb697"),48);
            Band(p+.006f*U,8.12f,8.36f,beam,48);
            Band(p+.007f*U,7.91f,8.11f,paint,48);
            for(int j=0;j<12;j++)
            {
                var dir=D(30*j);
                var tip=p+dir*7.34f+U*.012f;
                var side=Vector3.Cross(U,dir);
                a.Tri(tip,tip+.61f*dir-.28f*side,tip+.61f*dir+.28f*side,paint);
                if(j%3==0 && Vector3.Dot(dir,c.exits[0])<.86f)
                    Mast(c.p+dir*9.62f,3.1f,color);
            }
        }
    }
}
