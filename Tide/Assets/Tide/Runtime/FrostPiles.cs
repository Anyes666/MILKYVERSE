using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    internal sealed partial class FrostLanding
    {
        readonly struct Wharf
        {
            internal readonly float l,r,s,n;
            internal readonly bool stone;
            internal Wharf(float left,float right,float south,float north,bool stonePath=false)
            {l=left;r=right;s=south;n=north;stone=stonePath;}
            internal bool On(float x,float z)=>x>=l&&x<=r&&z>=s&&z<=n;
        }
        // Boundary segments have a single owner. Shared seams don't get a rail.
        static readonly Wharf[] Wharves={
            new Wharf(-56,39.60f,537.55f,542.45f,true),
            new Wharf(-53.18f,-3.96f,531.14f,537.55f),
            new Wharf(-56,-38,542.45f,558.16f),
            new Wharf(-34.18f,-29.82f,542.45f,556.36f),
            new Wharf(-27.22f,-14.70f,542.45f,552.72f,true),
            new Wharf(-19.04f,-14.70f,552.72f,556.36f),
            new Wharf(-34.18f,-11.42f,556.36f,560.65f),
            new Wharf(-11.42f,11.48f,542.45f,560.65f),
            new Wharf(11.48f,25,542.45f,556.86f),
            new Wharf(-39.68f,-24.32f,560.65f,579.48f),
            new Wharf(-21.52f,-4.48f,560.65f,573.28f),
            new Wharf(35.40f,39.60f,542.45f,556.36f),
            new Wharf(35.40f,EastX+EastHalf+.03f,556.36f,560.65f)
        };
        readonly List<(Vector3 from,Vector3 to)> rails=new List<(Vector3,Vector3)>();
        static Color Shade(Color c,float f)=>new Color(c.r*f,c.g*f,c.b*f,c.a);
        void Post(Vector3 top,float radius,bool high)
        {
            float len=Min(high?18f:14f,Max(2.4f,top.y+12.15f));
            var foot=top-Y(len);
            art.Rod(foot,top,radius*1.08f,radius,Ebon,8);
            art.Rod(foot,foot+Y(2.52f),radius*1.92f,radius*1.47f,Blue,9);
            art.Rod(foot+Y(2.41f),foot+Y(2.66f),radius*1.58f,radius*1.58f,Bone,9);
            art.Rod(top-Y(1.58f),top-Y(1.39f),radius*1.17f,radius*1.17f,Copper,8);
            art.Rod(top-Y(.85f),top-Y(.42f),radius*1.12f,radius*1.75f,Wal,8);
        }
        void Bridge(Vector3 start,Vector3 end,float width,bool graded)
        {
            var span=end-start;
            var side=Vector3.Cross(Vector3.up,span.normalized).normalized*(width*.5f);
            art.Path(start,end,width,.39f,Ebon);
            int count=CeilToInt(span.magnitude/.52f);
            int posts=Max(2,CeilToInt(span.magnitude/7.65f));
            var step=span/count;
            for(int i=0;i<count;i++){
                var mid=start+step*(i+.5f)+Y(.008f);
                var tint=Color.Lerp(Wal,Ochre,.47f+.18f*Sin(91.4f*i));
                var rot=Quaternion.LookRotation(span);
                art.Cube(mid-(rot*Vector3.up)*.043f,P(width-.065f,.094f,step.magnitude-.012f),rot,tint);
                if(i%3==1){
                    var d=side*.81f;
                    art.Beam(mid+d,mid+d-side*.18f,.015f,.035f,Bone);
                    art.Beam(mid-d,mid-d+side*.18f,.015f,.035f,Bone);
                }
            }
            for(int sign=-1;sign<=1;sign+=2){
                var shift=side*sign;
                var l=start+shift;var r=end+shift;
                art.Beam(l-Y(.295f),r-Y(.295f),.226f,.53f,Wal);
                art.Beam(l-Y(.078f),r-Y(.078f),.27f,.112f,Copper);
                if(span.magnitude<2){rails.Add((l,r));continue;}
                for(int j=0;j<posts;j++){
                    var t=(j+.5f)/posts;
                    var p=Vector3.Lerp(l,r,t)-shift*.1f;
                    Post(p,.24f,!graded);
                    var thick=p-Y(2.68f);
                    art.Beam(thick,p-span*(.39f/posts)-Y(.39f),.21f,.285f,Wal);
                    art.Beam(thick,p+span*(.39f/posts)-Y(.39f),.21f,.285f,Wal);
                    if(sign>0)art.Beam(p-Y(1.85f),p-Y(1.85f)-shift*1.8f,.245f,.21f,Blue);
                }
                rails.Add((l,r));
            }
        }
        void Approach()
        {
            Bridge(South,G(SouthX,498),4.12f,true);
            Bridge(G(SouthX,498),G(SouthX,537.55f),4.12f,false);
            Bridge(Landing,G(EastX,555.5f),2*EastHalf,true);
            Bridge(G(EastX,555.5f),G(EastX,556.36f),2*EastHalf,true);
        }
        void Boards(Wharf w,int index)
        {
            float sx=w.r-w.l,sz=w.n-w.s;
            var c=G((w.l+w.r)*.5f,(w.s+w.n)*.5f);
            art.Floor(c,new Vector2(sx,sz),.45f,w.stone?Blue:Wal);
            bool along=sx>=sz;
            float len=along?sx:sz,wide=along?sz:sx;
            var low=w.stone?C("8d8786"):C("945d43");
            var high=w.stone?C("deb997"):C("deb47d");
            int n=CeilToInt(len/(w.stone?1.465f:.518f)),m=CeilToInt(wide/(w.stone?1.075f:4.4f));
            float seg=len/n,span=wide/m;
            var axis=along?Vector3.right:Vector3.forward;
            var lateral=Vector3.Cross(axis,Vector3.up);
            for(int j=0;j<m;j++){
                var mid=c+Y(.013f)+lateral*((j+.5f)*span-.5f*wide);
                float drift=j%2==1?.47f:0;
                for(int k=0;k<n+(drift>0?1:0);k++){
                    float lo=Max(0,k-drift)*seg-len*.5f+.009f,hi=Min(n,k+1-drift)*seg-len*.5f-.009f;
                    var a=mid+axis*lo;var b=mid+axis*hi;
                    var d=lateral*(span*.5f-.009f);
                    float f=.5f+.25f*Sin((k+j*6.242f+index)*39.6761f);
                    Color tone=Color.Lerp(low,high,f);
                    art.WashQuad(a-d,a+d,b+d,b-d,Shade(tone,.93f),tone,Shade(tone,1.05f),tone);
                }
            }
            int ex=CeilToInt(sx/9.7f),ez=CeilToInt(sz/9.4f);
            for(int ix=0;ix<ex;ix++)for(int iz=0;iz<ez;iz++)
                Post(G(w.l+(ix+.5f)*sx/ex,w.s+(iz+.5f)*sz/ez),.345f,true);
            for(int j=0;j<ex;j++){
                float x=w.l+(j+.5f)*sx/ex;
                art.Beam(G(x,w.s)-Y(.54f),G(x,w.n)-Y(.54f),.48f,.42f,Wal);
            }
        }
        void Edge(float fixedValue,float from,float to,int sign,bool horizontal)
        {
            var bounds=new List<float>{from,to};
            void Split(float p){if(p>from+.001f&&p<to-.001f)bounds.Add(p);}
            foreach(var w in Wharves){Split(horizontal?w.l:w.s);Split(horizontal?w.r:w.n);}
            bool south=horizontal&&sign<0&&Abs(fixedValue-537.55f)<.01f;
            bool east=horizontal&&sign<0&&Abs(fixedValue-556.36f)<.01f;
            if(south){Split(SouthX-2.06f);Split(SouthX+2.06f);}
            if(east){Split(EastX-EastHalf);Split(EastX+EastHalf);}
            bool Clear(float v){
                if(south&&Abs(v-SouthX)<2.06f||east&&Abs(v-EastX)<EastHalf)return true;
                var a=fixedValue+.028f*sign;
                foreach(var w in Wharves)if(w.On(horizontal?v:a,horizontal?a:v))return true;
                return false;
            }
            Vector3 Point(float u)=>horizontal?G(u,fixedValue):G(fixedValue,u);
            bounds.Sort();
            float edge=0;bool building=false;
            for(int i=1;i<bounds.Count;i++){
                float a=bounds[i-1],b=bounds[i];
                if(b-a<.0001f)continue;
                if(!Clear((a+b)*.5f)){if(!building)edge=a;building=true;}
                else if(building){rails.Add((Point(edge),Point(a)));building=false;}
            }
            if(building)rails.Add((Point(edge),Point(to)));
        }
        void Framework()
        {
            int i=0;
            foreach(var w in Wharves){
                Boards(w,i++);
                Edge(w.s,w.l,w.r,-1,true); Edge(w.n,w.l,w.r,1,true);
                Edge(w.l,w.s,w.n,-1,false); Edge(w.r,w.s,w.n,1,false);
            }
        }
    }
}