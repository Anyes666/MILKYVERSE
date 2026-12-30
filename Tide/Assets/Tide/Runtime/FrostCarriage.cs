using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    internal sealed partial class FrostLanding
    {
        // Flush boarding from the quay through either set of folding doors.
        // Every window bay is open to the lake. Tall rails and the arched
        // wooden surround stay solid even when the camera is turned around.
        void Carriage()
        {
            Vector3 V(float x,float y,float z)=>Cab+P(x,y,z);
            var saddle=C("a85837");var brocade=C("b6824d");var green=C("37634d");
            var oak=C("855848");var old=C("523a32");var soft=C("bb945f");
            for(int i=0;i<15;i++){
                var v=V(0,.035f,-2.1f+i*.3f);
                art.Box(v,P(20.08f,.049f,.294f),Color.Lerp(oak,soft,.51f+.24f*Cos(4.67f*i)));
            }
            art.Walk(V(0,-.018f,0),P(20.02f,.15f,4.41f),Quaternion.identity);
            art.Block(V(0,4.715f,0),P(20.1f,.41f,4.38f));
            BarrelRoof(V(0,4.215f,0),10.3f,2.41f,.672f,Enamel);
            for(int side=-1;side<=1;side+=2){
                var p=V(9.914f*side,2.074f,0);
                art.Box(p,P(.182f,4.219f,4.326f),green);
                art.Block(p,P(.237f,4.312f,4.453f));
                for(int rim=-1;rim<=1;rim+=2){
                    var u=p+X*(rim*.121f)-Y(.048f);
                    art.Joinery(u,P(.093f,3.932f,2.191f),.036f,oak,Quaternion.identity);
                    for(int j=0;j<3;j++){
                        art.Box(u+X*.071f*rim+Y(j*.766f-.819f),P(.083f,.063f,2.01f),Gilt);
                    }
                    var center=u+Y(.646f);
                    art.Rod(center-X*.115f,center+X*.115f,.704f,.704f,Gilt,18);
                    art.Rod(center-X*.124f,center+X*.124f,.592f,.592f,Enamel,18);
                    Star(center+X*.142f*rim,.407f,X*rim,Bone);
                    art.Rod(u+Z*.851f,u+Z*.851f+X*(rim*.17f),.087f,.079f,Rivet,8);
                }
                var basePoint=V(0,0,side*2.111f);
                art.Box(basePoint+Y(3.975f),P(20.12f,.512f,.208f),Enamel);
                art.Box(basePoint+Y(3.828f),P(20.2f,.071f,.226f),Gilt);
                art.Box(basePoint+Y(4.222f),P(20.4f,.131f,.338f),Wal);
                art.Block(basePoint+Y(4.049f),P(20.09f,.592f,.276f));
                for(int k=-1;k<=1;k++){
                    float mid=k*8.82f,span=k==0?8.28f:2.138f;
                    var center=basePoint+X*mid;
                    art.Block(center+Y(1.918f),P(span,3.813f,.236f));
                    art.Box(center+Y(.409f),P(span,.85f,.17f),Enamel);
                    for(int j=0;j<2;j++){
                        float y=.18f+j*.6f;
                        art.Box(center+Y(y),P(span,.036f,.201f),Rivet);
                    }
                    art.Box(center+Y(.936f),P(span,.201f,.271f),oak);
                    int count=k==0?4:1;
                    float bay=span/count;
                    for(int j=0;j<=count;j++){
                        var foot=center+X*(bay*j-span*.5f);
                        art.Box(foot+Y(2.039f),P(.181f,4.11f,.242f),old);
                        art.Box(foot+Y(2.286f),P(.089f,2.468f,.285f),soft);
                        art.Box(foot+Y(3.274f),P(.274f,.161f,.269f),Rivet);
                        if(j==count)break;
                        var b=foot+X*(bay*.5f)+Y(2.866f);
                        art.Beam(b-X*bay*.5f,b+X*bay*.5f,.088f,.119f,oak);
                        art.Beam(b-Y(1.85f),b+Y(.963f),.046f,.089f,brocade);
                        art.Box(b-Y(1.573f),P(bay,.057f,.073f),Gilt);
                        Vector3 Curve(int t){
                            var a=PI*t/10;
                            return b+X*(Cos(a)*bay*.495f)+Y(.105f+Sin(a)*.819f);
                        }
                        for(int t=0;t<10;t++){
                            var a=Curve(t);var c=Curve(t+1);
                            art.Beam(a,c,.138f,.134f,old);
                            if(t%2==0)art.Beam(a,b,.043f,.046f,soft);
                            if(t%4==2){
                                var d=a+Z*(side*.083f);
                                art.Rod(d,d+Z*.043f,.059f,.048f,Gilt,6);
                            }
                        }
                        for(int dir=-1;dir<=1;dir+=2){
                            var u=b+Z*(dir*.116f)-Y(2.374f);
                            art.Joinery(u,P(bay*.825f,.403f,.071f),.029f,green,Quaternion.identity);
                            art.Box(u+Z*(dir*.052f),P(bay*.594f,.044f,.035f),Rivet);
                        }
                    }
                }
                for(int end=-1;end<=1;end+=2){
                    float x=end*5.956f;
                    if(side<0){
                        var wall=basePoint+X*x;
                        art.Block(wall+Y(1.94f),P(3.616f,3.966f,.208f));
                        art.Box(wall+Y(2f),P(3.65f,3.992f,.19f),green);
                        for(int j=-1;j<=1;j++){
                            var face=wall+X*(1.14f*j)+Y(2.46f);
                            art.Joinery(face+Z*.104f,P(1.034f,2.178f,.118f),.053f,old,Quaternion.identity);
                            art.Box(face+Z*.172f,P(.852f,1.983f,.057f),Sea);
                            art.Beam(face+Z*.21f-Y(.972f),face+Z*.21f+Y(.988f),.047f,.043f,Gilt);
                        }
                    }else{
                        var b=basePoint+X*x;
                        art.Box(b+Y(3.819f),P(3.614f,.249f,.32f),old);
                        for(int hand=-1;hand<=1;hand+=2){
                            var edge=b+X*(hand*1.741f);
                            art.Box(edge+Y(1.919f),P(.178f,3.827f,.306f),oak);
                            art.Block(edge+Y(1.934f),P(.229f,3.883f,.403f));
                            art.Rod(edge+Y(.915f)+Z*.177f,edge+Y(2.27f)+Z*.177f,.036f,.036f,Gilt,7);
                            art.Ball(edge+Y(.892f)+Z*.177f,P(.069f,.069f,.069f),Rivet,7);
                        }
                        art.Box(b+Y(.042f),P(3.425f,.076f,.346f),Gilt);
                    }
                }
            }
            for(int j=-4;j<=4;j++){
                float x=j*2.153f;
                for(int i=0;i<9;i++){
                    Vector3 Rib(int k){
                        float t=k/4.5f-1;
                        return V(x,4.033f+.646f*(1-t*t),2.13f*t);
                    }
                    art.Beam(Rib(i),Rib(i+1),.178f,.128f,oak);
                }
                if(j%2==0){
                    art.Beam(V(x,4.707f,0),V(x,3.558f,0),.039f,.052f,Ink);
                    Lamp(V(x,3.422f,0),.835f,Candle);
                }
            }
            for(int j=-2;j<=2;j++){
                var foot=V(j*1.48f,0,-1.462f);
                art.Joinery(foot+Y(.423f),P(1.414f,.519f,1.034f),.111f,old,Quaternion.identity);
                art.Joinery(foot+Y(.768f),P(1.448f,.269f,1.046f),.126f,j%2==0?saddle:brocade,Quaternion.identity);
                art.Joinery(foot+Y(1.369f)-Z*.406f,P(1.446f,1.218f,.256f),.117f,saddle,Quaternion.Euler(-7,0,0));
                art.Rod(foot+Y(.908f)+Z*.534f-X*.689f,foot+Y(.908f)+Z*.534f+X*.689f,.018f,.018f,Rivet,6);
                for(int t=-1;t<=1;t++){
                    var p=foot+X*(t*.412f)-Z*.215f+Y(1.382f);
                    art.Rod(p,p+Z*.063f,.037f,.037f,soft,7);
                }
                for(int k=-1;k<=1;k+=2){
                    var q=foot+X*(.676f*k);
                    art.Joinery(q+Y(1.004f),P(.118f,.177f,1.195f),.048f,oak,Quaternion.identity);
                    art.Beam(q+Z*.389f+Y(.767f),q+Z*.389f+Y(1.021f),.076f,.068f,old);
                }
            }
            art.Block(V(0,1,-1.57f),P(7.65f,2,1.254f));
            for(int k=-1;k<=1;k+=2){
                for(int n=0;n<2;n++){
                    var p=V(8.642f*k,.062f,1.234f*(2*n-1));
                    art.Rod(p,p+Y(.789f),.395f,.578f,n==0?Copper:Blue,10);
                    art.Rod(p+Y(.769f),p+Y(.91f),.619f,.63f,Rivet,10);
                    art.Block(p+Y(.683f),P(1.28f,1.444f,1.29f));
                    Fronds(p+Y(.913f),1.305f,13,n+k*2);
                }
                var c=V(2.38f*k,1.12f,1.824f);
                art.Joinery(c,P(3.39f,.208f,.543f),.061f,oak,Quaternion.identity);
                art.Block(c-Y(.392f),P(3.46f,1.785f,.913f));
                for(int n=-1;n<=1;n++){
                    var p=c+X*(n*.995f)+Y(.09f);
                    art.Rod(p,p+Y(.369f),.147f,.256f,Blue,8);
                    Fronds(p+Y(.333f),.648f,8,4+n*k);
                }
            }
            for(int j=-5;j<=5;j++){
                var top=V(j*1.726f,4.121f,1.682f*Cos(j*2.34f));
                Vector3 p=top;
                for(int k=1;k<=7;k++){
                    var q=top+P(.137f*Sin(j+1.06f*k),-.204f*k,.169f*Cos(k*.994f+j));
                    art.Rod(p,q,.015f,.013f,Spruce,5);
                    var dir=X*(k%2==1?1:-1);
                    Leaf(q,q+dir*.37f-Y(.215f),Z*.135f,k%2==0?Pale:Sea);
                    p=q;
                }
            }
        }
        void Leaf(Vector3 stem,Vector3 tip,Vector3 w,Color leaf)
        {
            var c=Vector3.Lerp(stem,tip,.382f);
            var m=c+Y(w.magnitude*.38f);
            art.Quad(stem,c+w,tip,m,leaf);
            art.Quad(stem,m,tip,c-w,Shade(leaf,.846f));
            art.Quad(m,tip,c+w,stem,Shade(leaf,.811f));
            art.Quad(c-w,tip,m,stem,leaf);
        }
        void Fronds(Vector3 foot,float r,int count,int seed)
        {
            for(int i=0;i<count;i++){
                var f=Spin(i*2.399963f+seed*.349f);
                var u=Vector3.Cross(f,U);
                float s=r*(.67f+.315f*Sin(1.9732f*i+seed));
                var dir=f*s;
                var elbow=foot+dir*.485f+Y(r-.384f*s);
                var tip=foot+dir+Y(r-s*.84f);
                var tint=Color.Lerp(Spruce,Pale,.475f+.305f*Cos(i*2.37f+seed));
                art.Rod(foot,elbow,.023f*r,.014f*r,tint,5);
                Leaf(foot,elbow,u*(s*.144f),tint);
                Leaf(elbow,tip,u*(s*.194f),Color.Lerp(tint,Pale,.169f));
            }
        }
    }
}