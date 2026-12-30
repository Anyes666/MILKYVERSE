using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        sealed partial class Ridge
        {
            void BoxGarden(Vector3 p,float length,float yaw,int seed)
            {
                var rot=Quaternion.Euler(0,yaw,0);
                art.Joinery(p+Y(.19f),P(length,.38f,.65f),.078f,Oak,rot);
                art.Joinery(p+Y(.37f),P(length+.066f,.078f,.72f),.052f,Gold,rot);
                art.Joinery(p+Y(.413f),P(length-.083f,.018f,.61f),.044f,Plum,rot);
                art.Block(p+Y(.24f),P(length,.48f,.68f),yaw);
                int count=CeilToInt(length/.79f);
                for(int j=0;j<count;j++){
                    var q=p+rot*X*(length*((j+.5f)/count-.5f));
                    Plant(q+Y(.42f),.57f,j+seed);
                }
                for(int s=-1;s<=1;s+=2)
                    art.Cube(p+rot*X*(length*.43f*s)+Y(.20f),P(.079f,.39f,.69f),rot,Teal);
            }
            void Marker(Vector3 p,float r,Color c)
            {
                Ring(art,p,X,Z,r,.012f,c,24);
                for(int k=0;k<8;k++){
                    var u=Ahead(k*45);
                    var v=Vector3.Cross(Up,u);
                    var inner=p+u*.145f;
                    var tip=p+u*r*(k%2==0?.93f:.58f);
                    var mid=p+u*r*.4f;
                    art.Tri(inner,tip,mid+v*.083f,c);
                    art.Tri(inner,mid-v*.083f,tip,Gold);
                }
            }
            void Dress()
            {
                BoxGarden(P(-99.28f,-.35f,-10.54f),4.88f,90,45);
                BoxGarden(P(-89.80f,-.35f,-9.42f),3.14f,90,35);
                BoxGarden(P(-99.27f,-.65f,-32.3f),5.61f,90,22);
                BoxGarden(P(-99.26f,2.4f,-45.41f),3.21f,90,6);
                BoxGarden(P(-35,1,-63.42f),7.54f,90,59);
                BoxGarden(P(-42.82f,1,-69.28f),2.97f,0,21);
                BoxGarden(P(-37.19f,1,-69.28f),2.97f,0,31);
                BoxGarden(P(-43.94f,1,-58.76f),3.04f,0,43);
                Marker(P(-94.43f,-.344f,-12.26f),1.02f,Teal);
                Marker(P(-97,2.409f,-39.42f),1.74f,Cream);
                Marker(P(-40,1.009f,-62.24f),2.05f,Teal);
                // Wind arrows on both sides of the double-height sign.
                var sign=Stops[0]+Y(1.24f)+Z*.12f;
                for(int s=-1;s<=1;s+=2){
                    var center=sign+Z*.078f*s;
                    art.Beam(center-X*.43f-Y(.067f),center+X*.51f+Y(.098f),.066f,.052f,Cream);
                    art.Beam(center-X*.43f-Y(.067f),center-X*.25f-Y(.145f),.066f,.045f,Cream);
                    art.Beam(center-X*.43f-Y(.067f),center-X*.23f+Y(.061f),.066f,.045f,Cream);
                    for(int i=-1;i<=1;i+=2)art.Ball(center+X*.69f*i,P(.036f,.036f,.026f),Gold,6);
                }
                // Inset markers and the folded haul ropes on the bridge face.
                for(int s=-1;s<=1;s+=2){
                    var p=P(-97.25f+1.89f*s,.78f,-35.87f);
                    art.Beam(p-Y(1.37f),p+Y(1.58f),.18f,.18f,Oak);
                    for(int k=0;k<4;k++){
                        var bottom=p+Y(.38f)-Z*.015f*k;
                        Ring(art,bottom,X,Up,.38f-.046f*k,.03f,Gold,16);
                    }
                    art.Beam(p+Y(.84f),p+Y(1.27f)+X*.54f*s,.13f,.14f,Oak);
                    Tendril(p+Y(1.56f),1.09f,s+11);
                }
                // Stone landing to the right of the old box, deliberately
                // outside the first walk-off centreline.
                for(int k=0;k<27;k++){
                    float t=k*.037f;
                    var foot=P(-99.03f+.21f*Sin(k*44),-.645f,-27-t*8);
                    art.Ball(foot,P(.09f,.014f,.053f),k%2==0?Gold:Leaf,5);
                }
                for(int k=0;k<6;k++){
                    float x=-78.5f+3.33f*k;
                    var level=1+1.7f*Clamp01((-x-66)/14);
                    for(int s=-1;s<=1;s+=2){
                        var p=P(x+.42f,level+.06f,-62+s*2.15f);
                        for(int n=0;n<3;n++){
                            var rock=p+P(n*.58f-.67f,.18f*n,s*.26f);
                            art.Rock(rock-Y(.21f),P(.79f,.46f,.65f),n%2==0?Shade:Leaf,n+11*k);
                            Plant(rock+Y(.14f),.72f+.14f*Sin(k+n),18*k+n);
                        }
                        var cap=p+P(-.32f,.81f,s*.39f);
                        art.Rock(cap-Y(.43f),P(1.87f,.65f,.88f),C("865d44"),s*87+k);
                        Plant(cap+Y(.16f),.87f,k+5);
                    }
                }
                // A loose shade sail, timber supports and brass rings at 068.
                foreach(int s in new[]{-1,1}){
                    var p=P(-40+4.24f*s,1,-68.87f);
                    Mast(art,p,4.7f);
                    art.Rod(p+Y(4.49f),p+P(0,4.01f,2.17f),.089f,.064f,Oak);
                    art.Rod(p+Y(3.2f),p+P(0,4.12f,1.54f),.061f,.061f,Gold);
                    Beacon(art,p+Y(4.73f),true);
                    art.Block(p+P(0,4.17f,1),P(.19f,.53f,2.42f));
                }
                Vector3 Edge(int i,int j){
                    float u=i/16f;
                    return P(-44.24f+8.48f*u,5.49f-.43f*Sin(PI*u)-.48f*j,-68.87f+2.17f*j);
                }
                art.Block(P(-40,4.98f,-67.78f),P(8.48f,.58f,2.21f));
                for(int i=0;i<16;i++){
                    var p=Edge(i,1);var q=Edge(i+1,1);
                    var tint=(i/2)%2==0?C("ba5139"):Cream;
                    art.Sail(Edge(i,0),Edge(i+1,0),q,p,tint,.018f,.018f,.043f,.043f);
                    var hem=Y(.25f+.064f*Sin(i*PI*.5f));
                    art.Sail(p,q,q-hem,p-hem,tint,.043f,.043f,.09f,.09f);
                    art.Rod(p,q,.025f,.025f,Gold,5);
                }
            }
        }
    }
}
