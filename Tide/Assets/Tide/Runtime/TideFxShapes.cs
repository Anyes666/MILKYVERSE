using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideFx
    {
        // Gold wick in a shallow corolla. Keep a dark lip under the light so
        // the same small lamp reads against sunlit paving and the night sky.
        void LampFlower(Vector3 center,float r,Paint m,Color gold,float opacity)
        {
            Stamp(Brush.Wash,center,r*1.86f,gold,.84f*opacity);
            var basePt=center-eyeUp*(r*.39f);
            for(int sign=-1;sign<=1;sign+=2)
            {
                var side=eyeRight*sign;
                var petal=(side*.57f+eyeUp*.38f)*r;
                Card(Brush.Petal,basePt+petal,(eyeUp*.59f-side*.22f)*r,petal,m.ink,opacity);
                if(!low)
                    Card(Brush.Petal,basePt+petal*.71f+eyeUp*(r*.17f),(eyeUp-side)*(.34f*r),
                         (side*.38f+eyeUp*.49f)*r,m.accent,opacity);
            }
            Stamp(Brush.Flame,center+eyeUp*(r*.36f),r*.86f,gold,opacity);
            Stamp(Brush.Star,center,r*.72f,m.edge,opacity);
        }

        void Flower(Vector3 center,Vector3 x,Vector3 y,float radius,float opening,Paint m,float opacity)
        {
            int petals=low ? 5:8;
            for (int i=0;i<petals;i++)
            {
                float a=Tau*i/petals+opening*.66f;
                Vector3 d=(x*Cos(a)+y*Sin(a))*radius;
                Vector3 half=(y*Cos(a)-x*Sin(a))*radius*.38f;
                float f=.21f+.79f*Ease(opening);
                Card(Brush.Petal,center+d*(.52f*f),half,d*(.56f*f)+U*(radius*.2f*(1-f)),
                     i%2==0 ? m.accent:m.edge,opacity*.94f);
                if (i%2==0 && !low)
                    Line(center,center+d*(.87f*f),radius*.057f,m.ink,opacity*.75f);
            }
            Jewel(center,radius*.51f,m.edge,opacity,-opening);
        }

        void Sprout(Vector3 center,Vector3 right,Vector3 forward,float spread,Paint m,float alpha)
        {
            for (int i=0;i<5;i++)
            {
                float angle=Tau*i/5;
                var radial=right*Cos(angle)+forward*Sin(angle);
                var stalk=center+radial*(.52f*spread)-U*.46f;
                var top=stalk+radial*.13f+U*(.3f+.17f*Hash(i+7));
                Sweep(stalk,top,radial*.08f,.028f,m.ink,m.edge,alpha,Brush.Silk,6);
                for (int sign=-1;sign<=1;sign+=2)
                    Card(Brush.Petal,top+right*(.059f*sign),eyeUp*.13f,
                         (right*sign+U)*.134f,sign==1?m.ink:m.edge,alpha);
                Stamp(Brush.Flower,top,.091f,m.accent,alpha,angle);
            }
        }

        void FoldedBird(Vector3 root,Vector3 forward,Vector3 right,float scale,Paint m,float alpha)
        {
            var f=forward*scale;
            var x=right*scale;
            var up=Unit(Vector3.Cross(forward,right),U)*scale;
            var beak=root+f*1.21f;
            var back=root-f*.48f;
            for (int i=-1;i<=1;i+=2)
            {
                var wing=root+x*(1.44f*i)-f*.62f+up*.58f;
                var fold=root+x*(.25f*i)+up*.12f;
                var heel=root+x*(.19f*i)-f*.32f;
                var tail=root-f*1.37f+x*(.59f*i)+up*.26f;
                Fold(beak,wing,fold,m.edge,m.ink,alpha);
                Fold(wing,heel,fold,m.accent,m.edge,alpha);
                Fold(beak,back,fold,m.edge,m.accent,alpha);
                Fold(back,fold,tail,m.ink,m.edge,alpha);
                Line(wing,beak,scale*.088f,m.edge,alpha);
                Line(back,tail,scale*.061f,m.edge,alpha);
            }
            Jewel(beak,scale*.49f,m.edge,alpha);
        }

        void Dial(Vector3 point,float radius,float phase,Paint m,float alpha)
        {
            var x=eyeRight*radius;
            var y=eyeUp*radius;
            float a=phase*Tau;
            Crescent(point,x,y,a,4.6f,radius*.13f,m.ink,m.edge,alpha,Brush.Silk);
            for (int i=0;i<12;i++)
            {
                var ray=x*Cos(i*PI/6)+y*Sin(i*PI/6);
                Line(point+ray*.8f,point+ray*(i%3==0 ? 1.19f:1.02f),
                     radius*.058f,i%3==0?m.accent:m.edge,alpha);
            }
            Line(point,point+x*Sin(a)+y*Cos(a),radius*.12f,m.edge,alpha,Brush.Spark);
            Line(point,point+(x*Cos(a*.31f)+y*Sin(a*.31f))*.67f,radius*.12f,m.accent,alpha);
            Jewel(point,radius*.47f,m.edge,alpha);
        }

        void Claw(Vector3 point,Vector3 x,Vector3 y,float size,Paint m,float alpha)
        {
            for (int i=-1;i<=1;i++)
            {
                var offset=x*(size*.13f*i);
                var d=(x*.35f-y*.48f)*size;
                Sweep(point+offset-d,point+offset+d,x*(size*.17f),
                      size*.076f,m.ink,i==0?m.edge:m.accent,alpha,Brush.Dry,6);
            }
        }

        void Fan(Vector3 p,Vector3 right,Vector3 top,float radius,float open,Paint m,float alpha)
        {
            float spread=1.26f*(.2f+.8f*Ease(open));
            int ribs=low ? 5:9;
            var end=p;
            for (int i=0;i<ribs;i++)
            {
                float theta=spread*(2f*i/(ribs-1)-1);
                Vector3 v=(right*Sin(theta)+top*Cos(theta))*radius;
                if (i>0)
                {
                    Fold(p,end,p+v,m.ink,i%2==0?m.edge:m.accent,alpha*.19f);
                    Line(end,p+v,radius*.061f,m.edge,alpha);
                }
                end=p+v;
                Line(p,end,radius*.033f,i%2==0?m.edge:m.ink,alpha);
                if (i%2==0)
                    Card(Brush.Shard,end,Across(v)*(radius*.095f),v*.24f,m.accent,alpha);
            }
        }

        void Canopy(Vector3 center,Vector3 x,Vector3 f,float size,float t,Paint m,float alpha)
        {
            var dome=center+U*(size*.53f);
            int ribs=low ? 5:8;
            float sweep=2.71f;
            float start=-1.61f+.76f*t;
            for (int i=0;i<ribs;i++)
            {
                float a=start+sweep*i/(ribs-1);
                Vector3 outer=center+(f*Cos(a)+(x+U*.28f)*Sin(a))*size;
                Sweep(dome,outer,U*(size*.12f),.032f,m.ink,m.edge,alpha*.93f,Brush.Silk,6);
                if (i%2==0)
                {
                    var tassel=outer-U*.24f-x*(.19f*t);
                    Line(outer,tassel,.019f,m.accent,alpha*.75f);
                    Stamp(Brush.Shard,tassel,.067f,m.edge,alpha,.18f,.52f);
                }
            }
            var axis=(x+U*.28f)*size;
            Crescent(center,f*size,axis,start,sweep,.132f,m.ink,m.accent,alpha,Brush.Dry,21);
            Crescent(center+U*.032f,f*size,axis,start,sweep,.057f,m.accent,m.edge,alpha,Brush.Silk,21);
        }

        void Wings(Vector3 center,Vector3 x,float size,float t,Paint m,float alpha)
        {
            int n=low?4:6;
            for (int j=-1;j<=1;j+=2)
            {
                var root=center+x*(j*.22f);
                var end=root+x*(j*size)+U*(size*.47f);
                Sweep(root,end,U*.26f,.113f,m.ink,m.edge,alpha,Brush.Dry);
                for (int i=0;i<n;i++)
                {
                    float h=(float)i/n;
                    var pivot=Vector3.Lerp(root,end,h)+U*(1.04f*h*(1-h));
                    var wing=(x*(j*(.29f+h*.27f))+U*(-.34f+.66f*h+.17f*t))*size;
                    Card(Brush.Plume,pivot+wing*.42f,Across(wing)*(.24f*size),wing*.92f,
                         i%2==0 ? m.edge:m.accent,alpha*.89f);
                }
            }
        }

        void Lantern(Vector3 center,float radius,Paint m,float alpha)
        {
            var y=U*radius;
            var x=eyeRight*radius;
            Stamp(Brush.Wash,center,radius*2.2f,m.accent,alpha*.91f);
            int struts=low?3:5;
            for (int i=0;i<struts;i++)
            {
                float a=2f*i/(struts-1)-1;
                var d=x*a;
                Sweep(center-y*.7f+d*.41f,center+y*.7f+d*.41f,d*.46f,radius*.145f,
                      m.ink,m.edge,alpha,Brush.Silk,6);
            }
            for (int i=-1;i<=1;i+=2)
                Line(center+y*(i*.72f)-x*.57f,center+y*(i*.72f)+x*.57f,radius*.22f,m.accent,alpha);
            Stamp(Brush.Flame,center,radius*.78f,m.accent,alpha);
            Line(center-y*.78f,center-y*1.51f,radius*.125f,m.ink,alpha);
            Jewel(center-y*1.42f,radius*.34f,m.edge,alpha);
        }
    }
}
