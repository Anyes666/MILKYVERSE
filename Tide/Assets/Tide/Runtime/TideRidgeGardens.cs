using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        sealed partial class Ridge
        {
            void Pier(Vector3 p,float height,float width,int seed)
            {
                art.Block(p+Y(height*.5f),P(width,height,width));
                int count=CeilToInt(height/.52f);
                float h=height/count;
                for(int k=0;k<count;k++){
                    float w=(k==0||k==count-1?1.21f:1)*width;
                    art.Joinery(p+Y(h*(k+.5f)),P(w,h-.009f,w),.069f,
                        Color.Lerp(Shade,C("a9ad8e"),.49f+.35f*Sin(seed+k*37)),Quaternion.Euler(0,Sin(seed+k)*2,0));
                }
                art.Joinery(p+Y(height-.08f),P(width*1.4f,.16f,width*1.4f),.044f,Stone,I);
            }
            void Tendril(Vector3 p,float length,int seed)
            {
                var last=p;
                for(int i=1;i<=9;i++){
                    float t=i/9f;
                    var q=p+P(.086f*Sin(seed+6*t),-length*t,.09f*Cos(seed+7*t));
                    art.Rod(last,q,.018f,.015f,Pine,4);
                    var v=P(.15f*(i%2==0?1:-1),-.11f,.087f);
                    var side=Vector3.Cross(v,Z).normalized*.059f;
                    art.Sail(q,q+v*.49f+side,q+v,q+v*.49f-side,Color.Lerp(Leaf,Mint,t),.003f,.01f,.015f,.01f);
                    last=q;
                }
            }
            void Plant(Vector3 p,float size,int seed)
            {
                art.Grass(p,size*.83f,14,Leaf,seed);
                art.Flowers(p,size*.74f,9,seed%2==0?C("fa8a88"):C("ffc262"),seed*3);
                for(int i=0;i<7;i++){
                    var d=Ahead(seed+i*52f);
                    var mid=p+(d*.34f+Y(.44f+.12f*Cos(i*11)))*size;
                    var offset=Vector3.Cross(Up,d)*.113f*size;
                    var end=p+(d*.82f+Y(.27f+.22f*Sin(i*94)))*size;
                    art.Sail(p,mid+offset,end,mid-offset,i%2==0?Leaf:Mint,0,.015f,.042f,.015f);
                }
            }
            // 071 · two offset bays with load-bearing lintels frame the low
            // route. The wind landing keeps a clear line above the pillars.
            void Colonnade()
            {
                for(int i=0;i<3;i++){
                    float z=-17.7f-i*4.63f;
                    float floor=i<2?-.35f-.03f*(-15-z):-.65f;
                    var center=P(-91.5f,floor,z);
                    foreach(float s in new[]{1f,-1f}){
                        var p=center+X*s*1.75f;Pier(p,3.18f,.51f,i*5);
                        for(int j=0;j<4;j++){
                            var next=p-X*s*(.05f+j*.137f)+Y(2.51f+j*.184f);
                            art.Joinery(next,P(.48f,.23f,.57f),.027f,j%2==0?Stone:Shade,I);
                        }
                        art.Block(p-X*s*.22f+Y(2.87f),P(.99f,.73f,.62f));
                        Plant(p-Z*.52f,.45f,i+6);
                    }
                    var top=center+Y(3.44f);
                    art.Joinery(top,P(4.53f,.56f,.79f),.068f,Shade,I);
                    art.Block(top,P(4.53f,.56f,.79f));
                    art.Joinery(top+Y(.296f),P(4.62f,.16f,.94f),.042f,Stone,I);
                    art.Joinery(top+Y(.41f),P(4.47f,.107f,.84f),.05f,Leaf,I);
                    for(int j=0;j<8;j++){
                        float x=Sin(j*17+i*93)*1.98f;
                        Tendril(top+P(x,.39f,.52f),.44f+.59f*Abs(x),i*13+j);
                    }
                    Beacon(art,top+Y(.47f),true);
                }
            }
            // 013 · a pierced stone shelter with staggered tile courses.
            // Every roof slope has a back; its projection also clips the camera.
            void Shelter()
            {
                var p=P(-94.48f,3.15f,-62);
                for(int s=-1;s<=1;s+=2)for(int j=-1;j<=1;j+=2){
                    var foot=p+P(2.53f*s,0,2.31f*j);
                    Pier(foot,3.52f,.55f,j+12*s);
                    Plant(foot+X*.46f*s,.69f,j+28*s);
                    art.Beam(foot+Y(2.49f),foot+Y(3.56f)-X*.84f*s,.17f,.17f,Oak);
                    Tendril(foot+Y(3.68f)+Z*.43f*j,1.92f,27*s+j);
                }
                var baseRoof=p+Y(3.69f);
                art.Joinery(baseRoof,P(6.53f,.31f,6.04f),.08f,Plum,I);
                art.Block(baseRoof,P(6.5f,.33f,6));
                for(int side=0;side<4;side++){
                    var rot=Quaternion.Euler(0,side*90,0);
                    for(int j=0;j<8;j++){
                        float reach=3.66f-j*.406f;
                        float t=j/7f,y=.18f+t*.74f+t*t*.86f;
                        var v=baseRoof+rot*Z*(reach-.15f)+Y(y);
                        var tile=rot*Quaternion.Euler(9+t*29,0,0);
                        var tint=Color.Lerp(Pine,C("62947b"),.42f+Sin(7*j)*.24f);
                        art.Cube(v,P(reach*2,.17f,.67f),tile,tint);
                        art.Beam(v+rot*X*reach,v-rot*X*reach,.13f,.14f,tint);
                        int count=RoundToInt(reach*4);
                        for(int k=0;k<=count;k++){
                            var at=v+rot*X*(reach*(k*2f/count-1))+Y(.089f);
                            art.Rod(at-tile*Z*.32f,at+tile*Z*.34f,.042f,.058f,Stone,5);
                        }
                    }
                    for(int j=0;j<10;j++){
                        float x=3.1f*Sin(j*36+side);
                        Tendril(baseRoof+rot*P(x,.12f,3.74f),.43f+.16f*Abs(x),j+side*8);
                    }
                }
                art.Rod(baseRoof+Y(1.62f),baseRoof+Y(2.26f),1.03f,.25f,Shade,8);
                art.Ball(baseRoof+Y(2.44f),P(.21f,.41f,.21f),Gold);
                for(int k=0;k<3;k++){
                    var f=p+P(-4.1f,0,-1.6f+k*1.58f);
                    Pier(f,k==1?7.3f:5.1f+k*.25f,1.07f,24+k);
                    Plant(f+X*.79f,1.08f,52+k);
                }
                // A small roofed side seat, away from both entry axes.
                var bench=p+P(0,0,-2.05f);
                art.Joinery(bench+Y(.48f),P(3.03f,.17f,.69f),.074f,Plank,I);
                for(int s=-1;s<=1;s+=2)art.Joinery(bench+X*s*1.18f+Y(.23f),P(.23f,.49f,.57f),.047f,Stone,I);
                art.Block(bench+Y(.28f),P(3.03f,.56f,.69f));
            }
            // 028 · shallow terraced spillway beside the watch deck. The dry
            // walk is fenced on its west side; water never stands in for floor.
            void Fountain()
            {
                for(int k=0;k<5;k++){
                    var p=P(-49.84f-.07f*k,1.87f-k*.39f,-68.53f+k*.85f);
                    art.Rock(p-Y(3.4f),P(4.63f,3.52f,2.12f),Stone,54+k);
                    art.Joinery(p-Y(.24f),P(3.26f,.44f,1.07f),.174f,Shade,I);
                    art.Water(p+Y(.04f),new Vector2(2.43f,.96f),C("66ccc7"));
                    for(int n=0;n<16;n++){
                        float f=Sin(k*5+n*7);
                        var fall=p+P((n-7.5f)*.132f,.037f,.45f);
                        art.Quad(fall-X*.066f,fall-X*.066f+P(0,-.41f,.23f),fall+X*.066f+P(0,-.41f,.23f),fall+X*.066f,
                            Color.Lerp(C("7bc7c0"),C("e3f9e8"),.53f+f*.36f));
                        art.Ball(fall+P(0,-.35f,.24f),P(.101f,.062f+.023f*f,.105f),C("d0efdc"),5);
                    }
                    foreach(int s in new[]{1,-1}){
                        var rock=p+X*s*1.73f;
                        art.Rock(rock-Y(.54f),P(1.67f,.93f,1.21f),C("afa98e"),k*9+s);
                        Plant(rock+Y(.29f),.77f,k*17+s);
                    }
                }
            }
            void Gardens()
            {
                Colonnade();Shelter();Fountain();
                var sand=C("c7895d");
                art.Water(P(-56,-3.58f,-82),new Vector2(60,96),C("4eabbf"));
                // 076 · weathered bands of ochre rock, with a dry flower
                // passage opening towards the southern waterline.
                for(int s=-1;s<=1;s+=2)for(int k=0;k<6;k++){
                    float x=-78.5f+3.33f*k;
                    var p=P(x,-8,-62+s*(4.96f+.27f*Cos(k*23)));
                    float top=8.05f+2.94f*Cos(k*.87f+s)+.74f*Sin(4*k);
                    if(s==1)top=Min(top,6.3f);
                    art.Rock(p,P(5.2f,top+7.8f,5.47f),Color.Lerp(sand,Oak,.39f),18*k+s);
                    for(int i=0;i<4;i++){
                        var q=P(x+.32f*Sin(i),top-(3-i)*1.35f,p.z);
                        art.Rock(q-Y(1.5f),P(4.23f,1.88f,4.55f),Color.Lerp(sand,Gold,i*.108f),18*k+i+s);
                    }
                    art.Block(p+Y((top+8)*.5f),P(4.06f,top+8,4.56f));
                    Plant(P(x,top+.17f,p.z),1.55f,k*s+22);
                    var ledge=P(x,1+1.7f*Clamp01((-x-66)/14),-62+s*2.35f);
                    art.Rock(ledge-Y(1.32f),P(2.54f,1.49f,1.17f),sand,k*24+s);
                    Plant(ledge+Y(.1f),.74f,38*k+s);
                }
                // Original valley species and their own world-space LOD path.
                int seed=0;
                foreach(var p in new[]{P(-102.6f,.51f,-10),P(-103.3f,2.11f,-21),P(-87,1,-18),P(-86,.1f,-25),
                    P(-103,1,-31),P(-102.6f,2,-40),P(-102.4f,2.8f,-50),P(-90.8f,2.58f,-53),
                    P(-87.3f,2.01f,-56.3f),P(-102.8f,3,-65),P(-86.5f,2.61f,-67.5f),P(-52.87f,2.73f,-70),
                    P(-48.45f,2.61f,-71.9f),P(-32,1.47f,-69.1f),P(-32.1f,1.86f,-60.5f)}){
                    int i=seed++;
                    art.Rock(p-Y(12.77f),P(6.34f,13.04f,6.04f),C("698574"),i+178);
                    art.Rock(p-Y(.78f),P(4.42f,.98f,4.11f),Leaf,181+i);
                    ValleyProps.Tree(area,p,i%6,.86f+.21f*Sin(38*i),i*37);
                    Plant(p+Y(.115f),1.27f,338+i);
                }
                for(int k=0;k<13;k++){
                    var p=P(-96+k*6.75f,-12,-87+Sin(43*k)*5);
                    float h=9+4*Sin(1.24f*k)+4*Cos(1.76f*k);
                    art.Rock(p,P(12.1f,h,12.53f),C("527777"),302+k);
                    if(h>10)art.Rock(p+Y(h*.75f),P(9,h*.27f,8.8f),C("719761"),111+k);
                }
            }
        }
    }
}
