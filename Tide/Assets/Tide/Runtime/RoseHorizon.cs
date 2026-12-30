using System.Collections;
using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    internal sealed partial class RoseDistrict
    {
        // Beyond the south parapet, a lower reach continues under the old towpath.
        // It has a separate water surface and depth. No extra walk cells or map pins.
        IEnumerable SouthCanal()
        {
            a.Water(V(26,5.25f,-111.5f),new Vector2(30,57),C("467a82"));
            a.Box(V(26,2.51f,-111.5f),V(30,.81f,57),Tile);
            for(int s=-1;s<=1;s+=2){
                var outward=X*s;
                var road=V(26+9.44f*s,6.03f,-111.5f);
                a.Box(road+outward*20-U(5.42f),V(40,10.8f,56.99f),Shade);
                a.Box(road+outward*20,V(40.2f,.54f,56.8f),Limestone);
                a.Box(road+outward*20-U(1.27f),V(40.1f,.19f,56.8f),Dust);
                for(int row=0;row<6;row++){
                    float z=-90.75f-row*8.11f+.52f*s;
                    var p=V(26+s*(13.1f+N(row*1.7f+s)),6.28f,z);
                    CanalHouse(p,3.7f+2.94f*N(s*1.7f+row*4.2f),s,row);
                    for(int k=0;k<3;k++){
                        var mooring=road+Z*(z+111.5f+2.4f*(k-1))-.02f*outward;
                        a.Rod(mooring-U(.97f),mooring+U(.88f),.117f,.086f,DarkOak,6);
                        a.Rod(mooring+U(.62f),mooring+U(.76f),.13f,.117f,Brick,6);
                    }
                }
                yield return null;
                for(int i=0;i<5;i++){
                    var q=V(26+s*(8.04f+i*6.88f),3.54f,-127.25f+4.56f*N(i+s));
                    var baseStone=Color.Lerp(C("64858c"),C("73879a"),N(i*1.8f));
                    a.Rock(q,V(14.58f,8.47f+N(i*13.8f+s)*15.68f,16.72f),baseStone,180+i+s*14);
                    for(int j=0;j<5;j++){
                        var stem=q+V(j*2f-4,0,3.31f+N(i+j)*4.22f);
                        var tall=U(5.1f+N(i+j*3.2f)*8.24f);
                        a.Rod(stem,stem+tall,.26f,.135f,Ink,5);
                        for(int k=0;k<3;k++){
                            var end=stem+tall+U(.54f+k*1.09f);
                            a.Ball(end,V(2.2f-k*.36f,2.54f,2.11f-k*.23f),Color.Lerp(Hunter,Mist,.18f+k*.18f),6);
                        }
                    }
                }
            }
            var foot=V(26,5.17f,-103.5f);
            Vector3 ArchPoint(float x,float y,float z)=>foot+V(x,1.34f+y+3.93f*(1-x*x/111),z);
            for(int i=-12;i<12;i++){
                float left=i*.92f,right=left+.92f;
                var p=ArchPoint(left,0,0);var q=ArchPoint(right,0,0);
                float f=.5f+.36f*N(i*13.5f);
                a.Beam(p-.023f*X,q+.023f*X,.79f,2.71f,Color.Lerp(Shade,Dust,f));
                for(int s=-1;s<=1;s+=2){
                    var leg=Z*(1.31f*s);
                    a.Beam(p+leg+U(.187f),q+leg+U(.187f),.149f,.32f,Fog);
                    a.Beam(p+leg+U(.9f),q+leg+U(.9f),.144f,.117f,Tile);
                    if(i%2==0)a.Rod(p+leg,p+leg+U(1.04f),.107f,.073f,Limestone,6);
                }
            }
            yield return null;
        }

        void CanalHouse(Vector3 p,float h,int side,int seed)
        {
            var wall=Color.Lerp(Limestone,Fog,.21f+N(seed)*.79f);
            Color trim=Color.Lerp(Tile,Ink,.53f*N(seed*2.39f));
            var normal=-side*X;
            a.Box(p+U(h*.5f),V(4.73f,h,7.82f),wall);
            a.Box(p+U(.392f),V(4.77f,.784f,7.79f),Dust);
            a.Box(p+U(h*.53f),V(4.86f,.154f,7.81f),DarkOak);
            for(int i=-1;i<=1;i++){
                var centre=p+normal*2.39f+Z*(i*2.21f);
                var window=centre+U(.758f*h);
                a.Box(window,V(.143f,1.68f,1.55f),trim);
                Color glow=(seed+i)%3==0?Flame:Mist;
                a.Box(window+normal*.082f,V(.104f,1.43f,1.28f),glow);
                a.Box(window+normal*.16f,V(.038f,1.55f,.105f),trim);
                a.Box(window+normal*.164f+U(.222f),V(.046f,.089f,1.31f),trim);
                a.Box(centre+U(h*.26f),V(.143f,.52f*h,1.73f),i==0?Mauve:DarkOak);
                var post=centre+normal*.85f+Z*.91f;
                a.Rod(post,post+U(.54f*h),.092f,.113f,DarkOak,6);
                if(i==0&&seed%2==0){
                    var lamp=post+U(h*.485f)-Z*.76f;
                    a.Ball(lamp,V(.36f,.52f,.36f),Red,7);
                    a.Rod(lamp-U(.23f),lamp-U(.53f),.053f,.045f,Gilt,5);
                }
            }
            a.Beam(p+normal*3.26f+U(h*.53f)-Z*3.86f,p+normal*3.26f+U(h*.53f)+Z*3.86f,.23f,.19f,Ink);
            a.Box(p+normal*2.83f+U(.55f*h),V(1.14f,.161f,7.74f),trim);
            var apex=p+U(h+1.54f);
            for(int s=-1;s<=1;s+=2){
                var edge=p+U(h-.02f)+X*(s*3.21f);
                var roof=Color.Lerp(trim,Shade,.32f*N(seed+4));
                var rim=edge+U(.14f);
                Vector3 sample(float z,float a1)=>Vector3.Lerp(rim,apex,a1)+U(.4f*Pow(Abs(z),7)-.293f*Sin(PI*a1))+Z*(4.16f*z*s);
                for(int i=0;i<6;i++){
                    float m=i/3f-1,n=(i+1)/3f-1;
                    for(int j=0;j<3;j++){
                        float k=j/3f,l=(j+1)/3f;
                        var b=sample(m,k);var c=sample(n,k);var d=sample(n,l);var e=sample(m,l);
                        var col=Color.Lerp(roof,Ink,j*.123f);
                        a.WashQuad(c,b,e,d,trim,trim,col,col);
                    }
                    a.Beam(sample(m,0),sample(n,0),.203f,.233f,Ink);
                }
                if(s>0)a.Beam(apex+Z*3.98f,apex-Z*3.98f,.168f,.16f,trim);
                var g=Z*(3.91f*s);var end=p+g+U(h-.06f);
                a.Tri(end-X*(2.35f*s),end+X*(2.35f*s),apex+g,wall);
            }
        }

        void TraceryEaves()
        {
            var face=Salon-Z*8.259f;
            a.Box(face+U(7.44f),V(16.33f,.23f,.29f),Dust);
            a.Box(face+U(7.56f),V(16.54f,.098f,.41f),Gilt);
            a.Box(face+U(7.85f),V(16.85f,.17f,.54f),Tile);
            for(int j=-12;j<=12;j++){
                var basePoint=face+X*(j*.642f)+U(7.742f);
                a.Box(basePoint,V(.261f,.244f,.391f),Fog);
                a.Rod(basePoint-Z*.183f,basePoint-Z*.284f,.114f,.12f,j%3==0?Gilt:Lapis,6);
            }
            for(int side=-1;side<=1;side+=2){
                for(int t=0;t<2;t++){
                    var c=face+X*(side*(t==0?7.62f:2.36f));
                    a.Box(c+U(3.69f),V(.302f,7.38f,.25f),Dust);
                    a.Rod(c+U(.52f)-Z*.14f,c+U(6.88f)-Z*.14f,.205f,.165f,Fog,10);
                    a.Box(c+U(.292f),V(.54f,.59f,.401f),Limestone);
                    a.Box(c+U(7.22f),V(.58f,.26f,.42f),Limestone);
                    a.Rod(c+U(6.816f)-Z*.12f,c+U(7.156f)-Z*.12f,.226f,.305f,Paper,10);
                }
            }
        }
    }
}