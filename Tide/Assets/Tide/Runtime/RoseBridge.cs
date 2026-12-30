using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    internal sealed partial class RoseDistrict
    {
        // The small moon bridge has an elliptical opening through its body.
        // Each coping block and walkway follows the very same longitudinal curve.
        internal static float Rise(float t)=>1.39f*(1+Cos(PI*Clamp(t/10.67f,-1,1)));
        internal static Vector3 Crown(float x)=>Moat+X*x+U(Rise(x));
        void StoneBridge()
        {
            Vector3 at(float x,float z)=>Crown(x)+Z*z;
            float ArchBase(float x)=>Abs(x)>=5.67f?-1.22f:
                -1.22f+3.372f*Sqrt(Max(0,1-x*x/(5.67f*5.67f)));
            Color stone=C("b0a99e"),rub=C("aaa2a0"),dark=C("535361");
            const int n=28;
            for(int i=0;i<n;i++){
                float l=(i-n*.5f)*.76214286f,r=(i+1-n*.5f)*.76214286f;
                var p=Crown(l);var q=Crown(r);
                var k=Color.Lerp(Limestone,Dust,N(i*4.217f));
                a.Path(p,q,3.92f,.288f,k);
                for(int j=0;j<4;j++){
                    Vector3 low=at(l+.008f,-1.88f+j*.94f)+U(.011f);
                    Vector3 high=at(r-.008f,-1.88f+j*.94f)+U(.011f);
                    var e=Z*.921f;
                    var c=D(k,.79f+.21f*N(i*11.4f+j));
                    a.WashQuad(low,low+e,high+e,high,c,c,D(c,1.1f),c);
                }
                for(int s=-1;s<=1;s+=2){
                    var edge=Z*(1.87f*s);
                    var tipL=p+edge;var tipR=q+edge;
                    a.Beam(tipL+U(.039f),tipR+U(.039f),.281f,.176f,Fog);
                    a.Beam(tipL+U(.927f),tipR+U(.927f),.163f,.129f,Tile);
                    a.Beam(tipL+U(.325f),tipR+U(.325f),.087f,.09f,Dust);
                    a.Block((tipL+tipR)*.5f+U(.8f),V(r-l+.026f,1.855f,.147f));
                    a.Rod(tipL+U(.123f),tipL+U(.84f),.064f,.045f,stone,7);
                    a.Ball(tipL+U(.58f),V(.096f,.134f,.106f),Limestone,6);
                    if(i%4==0||i==n-1||i==n/2){
                        var b=i==n-1?tipR:tipL;
                        a.Box(b+U(.54f),V(.237f,1.011f,.249f),Limestone);
                        a.Box(b+U(1.023f),V(.291f,.099f,.294f),Dust);
                        a.Rod(b+U(1.061f),b+U(1.343f),.14f,.027f,Tile,8);
                        a.Ball(b+U(1.202f),V(.146f,.149f,.139f),i==n/2?Gilt:Mist,7);
                    }
                }
                if(Abs((l+r)*.5f)>5.66f)
                    a.Block((p+q)*.5f-U(.84f),V(r-l+.014f,1.18f,3.79f));
            }
            for(int s=-1;s<=1;s+=2){
                for(int i=0;i<31;i++){
                    float f=PI*i/31,k=PI*(i+1)/31;
                    Vector3 angle(float t,float d,float z)=>Moat+V((5.67f+d)*Cos(t),-1.22f+(3.372f+d)*Sin(t),z);
                    var v=angle(f,0,1.82f*s);var t=angle(k,0,1.82f*s);
                    var p=at(v.x-Mid,1.82f*s);var q=at(t.x-Mid,1.82f*s);
                    var face=Color.Lerp(rub,Dust,N(i*5.5f));
                    if(s>0)a.WashQuad(v,p,q,t,dark,face,stone,dark);
                    else a.WashQuad(t,q,p,v,dark,stone,face,dark);
                    var b=angle(f+.003f,0,1.944f*s);var c=angle(k-.003f,0,1.944f*s);
                    var brim=angle(f+.003f,.33f,1.944f*s);
                    var rim=angle(k-.003f,.33f,1.944f*s);
                    if(s>0)a.WashQuad(b,brim,rim,c,face,Fog,Limestone,stone);
                    else a.WashQuad(c,rim,brim,b,stone,Limestone,Fog,face);
                    a.Sail(b,c,t,v,stone,0,0,0,0);a.Sail(brim,rim,rim-Z*.128f*s,brim-Z*.128f*s,Fog,0,0,0,0);
                    if(s>0)a.Sail(v,t,t-Z*3.64f,v-Z*3.64f,D(dark,.78f+.15f*N(i)),0,0,0,0);
                }
                for(int j=0;j<2;j++){
                    for(int i=0;i<9;i++){
                        float l=s*(5.66f+i*.5555f),r=s*(5.66f+(i+1)*.5555f);
                        var v=at(l,(j==0?1:-1)*1.826f);
                        var t=at(r,(j==0?1:-1)*1.826f);
                        var p=Moat+V(l,ArchBase(5.68f),v.z-Moat.z);
                        var q=Moat+V(r,ArchBase(5.68f),v.z-Moat.z);
                        a.Sail(p,q,t,v,Color.Lerp(Dust,stone,N(i)),0,0,0,0);
                    }
                }
            }
        }
        void Harbour()
        {
            for(int s=-1;s<=1;s+=2){
                var wall=Moat+X*(Span*s);
                for(int i=0;i<30;i++){
                    float z=-11.21f+i*.901f;
                    var anchor=wall+Z*z;
                    for(int j=0;j<4;j++){
                        float tint=.63f+.105f*j;
                        a.Box(anchor+U((j-3.92f)*.276f)+Z*((j%2==1)?.201f:.01f),V(.138f,.266f,.893f),
                            D(Color.Lerp(Shade,Dust,N(s*2.7f+i*4.25f+j)),tint));
                    }
                }
            }
            // White walls and grey swallowtail eaves. The houses terminate
            // the eastern embankment; only the portico on the towpath is open.
            for(int i=0;i<4;i++){
                float z=-55.46f-6.45f*i;
                var p=G(40.04f,z);
                Store(p,i==1||i==2?5.72f:7.38f,i);
            }
            var pole=G(18.966f,-54.11f);
            a.Rod(pole,pole+U(4.57f),.093f,.053f,DarkOak,8);
            a.Rod(pole+U(4.41f),pole+U(4.41f)+X*1.58f,.058f,.042f,Oak,7);
            for(int i=0;i<8;i++){
                Vector3 Fold(int j,float h)=>pole+X*(.074f+j*.176f)+U(4.362f-h*1.358f)+Z*(.093f*Sin(j*.94f+h));
                var p=Fold(i,0);var q=Fold(i+1,0);var r=Fold(i+1,1);var t=Fold(i,1);
                a.Sail(p,q,r,t,i%2==0?Turquoise:D(Turquoise,.83f),0,0,.48f,.48f);
                a.Sail(t,r,r-U(.116f),t-U(.116f),Gilt,.48f,.48f,.62f,.62f);
            }
            a.Block(pole+U(1.71f),V(.223f,3.4f,.217f));
            for(int i=0;i<4;i++){
                var p=V(22.53f+(i%2)*.16f,Canal+.003f,-71.9f-.965f*i);
                for(int j=0;j<5;j++){
                    var c=p+Rad(j*2.2f)*.514f;
                    a.Ball(c,V(.282f,.052f,.226f),Color.Lerp(Hunter,Willow,.35f+.45f*N(j*4.3f+i)),7);
                    if(j!=0)continue;
                    for(int t=0;t<10;t++){
                        var d=Rad(PI*t/5);
                        a.Rod(c+U(.086f),c+d*.19f+U(t%2==0?.24f:.174f),.082f,.015f,t%2==0?Paper:Orchid,5);
                    }
                }
            }
        }
        void Store(Vector3 o,float h,int key)
        {
            var front=o-X*1.78f;
            a.Box(o+U(h*.5f),V(3.57f,h,6.32f),Fog);
            a.Block(o+U(h*.5f),V(3.62f,h,6.36f));
            a.Box(o+U(.29f),V(3.71f,.58f,6.37f),Shade);
            a.Box(o+U(3.27f),V(3.79f,.21f,6.37f),Tile);
            Color bone=C("e5dcbe");
            for(int j=-1;j<=1;j++){
                var lower=front-X*.063f+Z*(j*1.86f);
                for(int row=0;row<2;row++){
                    var p=lower+U(row==0?1.78f:4.57f);
                    a.Box(p,V(.114f,1.852f,1.512f),Tile);
                    a.Box(p-X*.084f,V(.076f,1.648f,1.326f),(j+key+row)%2==0?C("d0c9ad"):Turquoise);
                    for(int i=-3;i<=3;i++){
                        var bar=p-X*.163f+Z*(i*.19f);
                        a.Beam(bar-U(.853f),bar+U(.853f),.049f,.044f,Ink);
                    }
                    for(int i=-1;i<=1;i++){
                        var bar=p-X*.157f+U(i*.48f);
                        a.Beam(bar-Z*.707f,bar+Z*.707f,.061f,.074f,Tile);
                    }
                    a.Box(p-U(.902f)-X*.12f,V(.39f,.132f,1.61f),Dust);
                }
                if((j+key)%2==0){
                    var l=lower+U(2.41f)-X*1.906f;
                    a.Rod(l,l+U(.85f),.013f,.014f,Tile,5);
                    a.Ball(l-U(.217f),V(.247f,.385f,.229f),Red,9);
                    a.Rod(l-U(.496f),l-U(.602f),.158f,.136f,Gilt,6);
                    a.Rod(l-U(.603f),l-U(.931f),.049f,.066f,Red,6);
                }
            }
            for(int s=-1;s<=1;s+=2){
                var p=front+Z*(s*2.96f)-X*2.13f;
                a.Rod(p,p+U(3.27f),.147f,.15f,DarkOak,7);
                a.Block(p+U(1.67f),V(.308f,3.341f,.308f));
                for(int j=0;j<3;j++){
                    var b=p+U(2.80f+j*.126f);
                    a.Beam(b-Z*(.242f+.21f*j),b+Z*(.242f+.21f*j),.238f,.108f,Ink);
                }
                for(int j=0;j<14;j++){
                    float f=j/14f,r=(j+1)/14f;
                    Vector3 End(float u,float z)=>o+X*(s*2.286f*u)+U(h+1.617f*(1-u)*(1-u)+.43f*Pow(Abs(z)/3.32f,4))+Z*z;
                    a.Sail(End(f,-3.26f),End(f,3.26f),End(r,3.26f),End(r,-3.26f),j%2==0?Ink:Tile,0,0,0,0);
                    a.Rod(End(f,-3.16f),End(r,-3.16f),.109f,.108f,Dust,7);
                    a.Rod(End(f,3.16f),End(r,3.16f),.109f,.108f,Dust,7);
                    if(j%4==0)a.Beam(End(f,-3.24f),End(f,3.24f),.067f,.057f,D(Tile,1.24f));
                }
                if(s>0)for(int j=-13;j<=13;j++){
                    var q=o+Z*(j*.236f);
                    var l=q-X*1.789f+U(4.06f);var r=q-X*4.42f+U(3.29f);
                    a.Beam(l,r,.225f,.18f,j%2==0?Tile:D(Ink,1.25f));
                    if(s>0)a.Rod(r,r-X*.06f,.088f,.071f,Ink,6);
                }
                a.Sail(o+Z*(3.17f*s)-X*1.79f+U(h),o+Z*(3.17f*s)+U(h+1.72f),
                    o+Z*(3.17f*s)+X*1.79f+U(h),o+Z*(3.17f*s)+U(h-.12f),Paper,0,0,0,0);
            }
        }
    }
}