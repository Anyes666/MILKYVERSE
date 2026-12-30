using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    internal sealed partial class RoseDistrict
    {
        // The hanging sprays and their stems share the same wind weight at
        // the joint. The bough carrying them is rigid where it meets the trunk.
        void WillowTree(Vector3 p,int side)
        {
            var root=p-X*(side*.17f);
            var knee=p+V(.66f*side,2.16f,.44f);
            var fork=knee+V(-.62f*side,1.45f,.25f*side);
            var shoulder=fork+V(.433f*side,.84f,-.172f);
            a.Rod(root-U(.71f),knee,.42f,.273f,DarkOak,11);
            a.Rod(knee,fork,.281f,.195f,DarkOak,10);
            a.Rod(fork,shoulder,.201f,.147f,Oak,8);
            a.Block(p+U(1.64f),V(.791f,3.33f,.777f));
            for(int i=0;i<7;i++){
                var outward=Rad(i*2*PI/7);
                var x=root+outward*.55f;
                var low=root+outward*.91f;
                float drop=outward.x*side>.4f?.74f:.06f;
                a.Rod(root+U(.73f),x+U(.08f),.173f,.121f,DarkOak,7);
                a.Rod(x+U(.08f),low-U(drop),.118f,.025f,DarkOak,7);
            }
            for(int j=0;j<12;j++){
                var axis=Rad((j*2.399f+.2f)*side);
                var flank=Vector3.Cross(Vector3.up,axis);
                var basePoint=j%4==0?knee:j%3==0?fork:shoulder;
                var elbow=basePoint+axis*(.683f+N(j*3.73f)*.926f)+U(j%4==0?1.14f:1.47f);
                var tip=elbow+axis*(.95f+.99f*N(j*6.35f))+flank*Sin(j*45f)*.66f+U(.227f+N(j*2.36f));
                a.Rod(basePoint,elbow,.125f,.093f,DarkOak,7);
                a.Rod(elbow,tip,.097f,.032f,DarkOak,6);
                for(int k=0;k<4;k++){
                    float seed=j*16+k+1.4f*side;
                    var anchor=Vector3.Lerp(elbow,tip,k*.29f+.076f);
                    var spray=anchor+flank*((k%2==0?-1:1)*(.521f+.815f*N(seed)))+axis*.372f+U(.388f);
                    a.Rod(anchor,spray,.043f,.016f,Oak,5);
                    for(int d=0;d<3;d++){
                        float id=seed+d*.141f;
                        var end=spray+flank*((d-1)*.441f)+axis*N(id)*.64f;
                        a.Rod(spray,end,.018f,.009f,D(Hunter,1.25f),4);
                        float len=1.31f+2.33f*N(id*3.198f);
                        if((end.x-p.x)*side<0)len=Min(len,end.y-Height-2.07f);
                        Color c=Color.Lerp(Hunter,Willow,.27f+.49f*N(id*6.014f));
                        Vector3 Knot(float f)=>end+axis*(Sin(f*PI)*.239f+f*.19f)+flank*(Sin(f*5.52f+id)-Sin(id))*.188f-U(len*f);
                        Vector3 b=Knot(0);
                        for(int r=0;r<10;r++){
                            float l=r*.1f,h=(r+1)*.1f;
                            var q=Knot(h);
                            a.WillowTip(b,q,flank,axis,c,Grass,l,h,id+r*5.4f);
                            b=q;
                        }
                    }
                }
            }
        }
        static void Skiff(TideArt a,Vector3 o)
        {
            // Separate gunwale, lining, thwart and a curved wicker canopy.
            int m=20;
            Vector3 Point(float u,float s,float f){
                float k=1-u*u;
                return o+V(s*(.106f+.858f*k)*Lerp(.53f,1,f),-.215f+.712f*f+.27f*u*u,2.611f*u);
            }
            for(int i=0;i<m;i++){
                float u=i*.1f-1,t=(i+1)*.1f-1;
                var l=Point(u,-1,.695f);var r=Point(u,1,.695f);
                var n=Point(t,1,.695f);var p=Point(t,-1,.695f);
                var wood=D(Oak,i%3==1?.92f:1.1f);
                a.WashQuad(l,p,n,r,wood,Oak,wood,wood);
                a.Beam(l,r,.038f,.047f,DarkOak);
                for(int s=-1;s<=1;s+=2){
                    var g=Point(u,s,1);var h=Point(t,s,1);
                    for(int j=0;j<3;j++){
                        float a0=j/3f,b0=(j+1)/3f;
                        a.Sail(Point(u,s,a0),Point(t,s,a0),Point(t,s,b0),Point(u,s,b0),
                            j==0?Ink:j==1?DarkOak:Oak,0,0,0,0);
                    }
                    a.Beam(g,h,.091f,.072f,DarkOak);
                    a.Beam(g-U(.108f),h-U(.108f),.087f,.033f,Gilt);
                }
            }
            foreach(int i in new[]{-1,1}){
                var c=o+Z*(i*2.597f)+U(.515f);
                a.Rod(c-U(.441f),c+U(.376f),.024f,.072f,Ink,6);
                a.Box(o+U(.539f)+Z*(i*1.59f),V(1.147f,.094f,.321f),Oak);
            }
            Vector3 Top(float t,float f)=>o+V(.914f*Cos(t),.496f+1.241f*Sin(t),f*1.96f-.508f);
            for(int i=0;i<16;i++){
                float l=i*PI/16,r=(i+1)*PI/16;
                for(int j=0;j<7;j++){
                    float t=j/7f,h=(j+1)/7f;
                    var color=D(Color.Lerp(Oak,Gilt,.26f),.8f+.31f*N(j*3+i));
                    a.Sail(Top(l,t),Top(r,t),Top(r,h),Top(l,h),color,0,0,0,0);
                }
                for(int j=0;j<=4;j++)
                    a.Rod(Top(l,j*.25f),Top(r,j*.25f),.034f,.034f,DarkOak,5);
            }
            a.Beam(o+V(.52f,.592f,-1.721f),o+V(-.48f,.582f,-.917f),.056f,.074f,Dust);
            var post=o+V(-.26f,.56f,-1.987f);
            a.Rod(post,post+U(1.281f),.034f,.038f,Tile,6);
            a.Beam(post+U(1.216f),post+U(1.216f)+X*.538f,.048f,.053f,Ink);
            var glow=post+V(.477f,.907f,0);
            a.Rod(glow,glow+U(.299f),.032f,.019f,Ink,5);
            a.Ball(glow,V(.163f,.236f,.165f),Flame,10);
            a.Glow(glow,.333f,C("ffdea6c7"));
        }
    }
    public sealed partial class TideArt
    {
        internal void WillowTip(Vector3 p,Vector3 q,Vector3 x,Vector3 z,Color c,Color bright,float l,float r,float phase)
        {
            var b=At(p,Kind.Silk);b.padding=Mathf.Max(.63f,b.padding);
            float w0=l*l*.52f,w1=r*r*.52f;
            var walk=x*.009f;
            int i=b.Add(p-walk,z,c,w0);b.Add(p+walk,z,c,w0);b.Add(q+walk,z,c,w1);b.Add(q-walk,z,c,w1);
            b.Panel(i,i+1,i+2,i+3);
            var front=(z*Cos(phase)+x*Sin(phase)).normalized;
            Vector3 right=Vector3.Cross(front,Vector3.up);
            for(int s=-1;s<=1;s+=2){
                var dir=Vector3.down*(.145f+.106f*Mathf.Sin(phase+1f))+right*s*(.173f+.059f*Mathf.Cos(phase));
                var tangent=Vector3.Cross(dir,front).normalized;
                Leaf(b,p,dir,tangent*(.037f+.027f*r),front,c,Color.Lerp(c,bright,.42f+.19f*s),w0,w1+.051f);
            }
        }
    }
}