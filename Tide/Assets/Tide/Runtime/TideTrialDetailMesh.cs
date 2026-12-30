using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    // Indexed trim stays in the owner's solid cell. These helpers never create
    // colliders, materials, renderers or timers of their own.
    public sealed partial class TideArt
    {
        // A turned profile. Each row's colour belongs to that ring, so hand-painted
        // bands, chamfers and the recess inside a lip share vertices.
        internal void TrialTurn(Vector3 p,int sides,params (float h,float r,Color tint)[] rows)
        {
            var b=At(p);
            int start=b.points.Count;
            for(int j=0;j<rows.Length;j++){
                var row=rows[j];var lo=rows[Max(j-1,0)];var hi=rows[Min(j+1,rows.Length-1)];
                Vector2 slope=new Vector2(hi.h-lo.h,lo.r-hi.r).normalized;
                int k=b.points.Count;
                for(int i=0;i<sides;i++){
                    float t=Tau*i/sides;
                    Vector3 d=new Vector3(Cos(t),0,-Sin(t));
                    b.Add(p+d*row.r+Vector3.up*row.h,d*slope.x+Vector3.up*slope.y,row.tint);
                }
                if(j>0)Belt(b,k-sides,k,sides);
            }
            var end=rows[rows.Length-1];
            Lid(b,start,sides,Vector3.down,rows[0].tint,false);
            Lid(b,b.points.Count-2*sides,sides,Vector3.up,end.tint,true);
        }

        // The section follows the bend without twisting at near-vertical tangents.
        internal void TrialCord(Vector3 a,Vector3 mid,Vector3 end,float r0,float r1,Color tint,int steps=6)
        {
            var b=At(mid);
            Vector3 normal=Vector3.Cross(mid-a,end-mid);
            if(normal.sqrMagnitude<1e-9f){Rod(a,end,r0,r1,tint,5);return;}
            normal.Normalize();
            int n=r0<.072f?4:6;
            for(int j=0;j<=steps;j++){
                float t=(float)j/steps,u=1-t;
                var p=a*(u*u)+mid*(2*t*u)+end*(t*t);
                var y=Vector3.Cross((mid-a)*u+(end-mid)*t,normal).normalized;
                int k=b.points.Count;
                for(int i=0;i<n;i++){
                    var d=normal*Cos(i*Tau/n)+y*Sin(i*Tau/n);
                    b.Add(p+Lerp(r0,r1,t)*d,d,tint);
                }
                if(j!=0)Belt(b,k-n,k,n);
            }
        }

        // Double-faced, curved and creased leaf. The supplied transverse axis
        // need not be orthogonal to the central vein.
        internal void TrialPetal(Vector3 p,Vector3 tip,Vector3 width,Vector3 bow,Color baseTint,Color edge)
        {
            var b=At(p);var d=tip-p;
            Vector3 front=Vector3.Cross(d,width).normalized;
            for(int face=1;face>=-1;face-=2){
                int start=b.points.Count;
                b.Add(p,front*face,baseTint);
                for(int j=1;j<4;j++){
                    float t=j*.25f;var m=p+t*d+bow*(4*t*(1-t));
                    var wing=width*(j==1?.58f:j==2?1:.79f);
                    var tint=Color.Lerp(baseTint,edge,t);
                    var n=Vector3.Cross(d+bow*(4-8*t),width).normalized;
                    b.Add(m-wing,(n-width.normalized*.28f).normalized*face,edge);
                    b.Add(m+n*(wing.magnitude*.27f),n*face,tint);
                    b.Add(m+wing,(n+width.normalized*.28f).normalized*face,edge);
                }
                b.Add(tip,front*face,edge);
                for(int i=0;i<2;i++){
                    int k=start+1+i;
                    if(face>0){
                        b.Face(start,k,k+1);
                        b.Panel(k,k+3,k+4,k+1);b.Panel(k+3,k+6,k+7,k+4);
                        b.Face(k+6,start+10,k+7);
                    }else{
                        b.Face(start,k+1,k);
                        b.Panel(k+1,k+4,k+3,k);b.Panel(k+4,k+7,k+6,k+3);
                        b.Face(k+7,start+10,k+6);
                    }
                }
            }
        }

        internal void TrialHoop(Vector3 p,Vector3 x,Vector3 y,float radius,Color tint,int sides=20)
        {
            var b=At(p);
            var normal=Vector3.Cross(x,y).normalized;
            int first=b.points.Count;
            int n=radius<.061f?4:5;
            for(int i=0;i<sides;i++){
                float t=Tau*i/sides;
                var q=p+x*Cos(t)+y*Sin(t);
                var outward=Vector3.Cross(y*Cos(t)-x*Sin(t),normal).normalized;
                for(int j=0;j<n;j++){
                    var d=outward*Cos(j*Tau/n)-normal*Sin(j*Tau/n);
                    b.Add(q+d*radius,d,tint);
                }
                if(i>0)Belt(b,first+(i-1)*n,first+i*n,n);
            }
            Belt(b,first+(sides-1)*n,first,n);
        }
    }
}
