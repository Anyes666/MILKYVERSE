using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        sealed partial class Ridge
        {
            static void Ring(TideArt a,Vector3 p,Vector3 dx,Vector3 dy,float r,float wire,Color c,int n=18)
            {
                Vector3 Dot(int i)=>p+r*(dx*Cos(i*2*PI/n)+dy*Sin(i*2*PI/n));
                for(int i=0;i<n;i++)a.Rod(Dot(i),Dot(i+1),wire,wire,c,5);
            }
            static void Mast(TideArt a,Vector3 p,float h)
            {
                a.Rod(p-Y(.04f),p+Y(.38f),.31f,.22f,Shade,8);
                a.Rod(p+Y(.31f),p+Y(h),.091f,.056f,Oak,8);
                foreach(float y in new[]{.38f,.53f,h-.17f,h-.91f})
                    a.Rod(p+Y(y),p+Y(y+.076f),.11f,.105f,Gold);
                a.Ball(p+Y(h),P(.123f,.17f,.123f),Torch);
                a.Block(p+Y(h*.5f),P(.34f,h,.34f));
            }
            static void Pennant(TideArt a,Vector3 pole,Color c,float size)
            {
                // Double-sided cloth; edge weights taper to zero at the lacing.
                Vector3 Point(float u,float v)=>pole+size*P(.19f*Sin(u*8.9f+v*.8f)*u,
                    -.78f*v-.28f*u+.09f*Sin(u*7.2f)*u,-u*(1.75f-.41f*Sin(v*PI)));
                for(int i=0;i<10;i++)for(int j=0;j<6;j++){
                    float u=i*.1f,v=j/6f;
                    var tint=j==0||j==5?Gold:i==2||i==3&&Abs(j-2.5f)<1?Cream:c;
                    a.Sail(Point(u,v),Point(u+.1f,v),Point(u+.1f,v+1/6f),Point(u,v+1/6f),tint,
                        u*.17f,(u+.1f)*.17f,(u+.1f)*.17f,u*.17f);
                }
            }
            static void Beacon(TideArt a,Vector3 p,bool on)
            {
                a.Rod(p,p+Y(.085f),.205f,.223f,Pine);
                a.Rod(p+Y(.085f),p+Y(.56f),.171f,.163f,on?Cream:Teal);
                a.Rod(p+Y(.56f),p+Y(.64f),.216f,.235f,Gold);
                a.Rod(p+Y(.64f),p+Y(.79f),.255f,.042f,Teal);
                for(int k=0;k<6;k++){
                    var f=p+Ahead(60*k)*.173f;
                    a.Rod(f+Y(.06f),f+Y(.59f),.015f,.015f,Oak,4);
                }
                if(on)a.Glow(p+Y(.3f),.61f,Torch);
            }
            void Stations()
            {
                var mast=Stops[0];
                Mast(art,mast,4.9f);
                var west=mast+Y(1.24f)+Z*.12f;
                art.Joinery(west,P(1.61f,.51f,.131f),.044f,Oak,I);
                art.Block(west,P(1.61f,.52f,.13f));
                var poles=new[]{mast+Y(4.72f),P(-98.88f,8.52f,-27.1f),P(-95.12f,8.52f,-27.1f),
                    P(-99.64f,5.92f,-36.5f),P(-94.81f,5.92f,-36.5f)};
                for(int i=1;i<poles.Length;i++)Mast(art,poles[i]-Y(3.52f),3.7f);
                lowFlag=Piece("风旗 · 褪色",Vector3.zero,a=>{
                    foreach(var p in poles)Pennant(a,p-Y(.95f),C("b17d61"),.83f);
                });
                highFlag=Piece("风旗 · 顺风",Vector3.zero,a=>{
                    foreach(var p in poles)Pennant(a,p,Vermilion,1.19f);
                    a.Joinery(west-Y(.64f),P(1.33f,.29f,.113f),.042f,Teal,I);
                    a.Beam(west+P(-.49f,-.61f,.082f),west+P(.47f,-.61f,.082f),.043f,.043f,Cream);
                    a.Beam(west+P(.47f,-.61f,.082f),west+P(.29f,-.68f,.082f),.043f,.043f,Cream);
                });

                var box=Stops[1];
                art.Block(box+Y(.57f),P(1.44f,1.14f,.95f));
                for(int k=0;k<4;k++)
                    art.Joinery(box+Y(k*.139f+.074f),P(1.64f-k*.116f,.151f,1.17f-k*.085f),.072f,k%2==0?Stone:Shade,I);
                art.Joinery(box+Y(.72f),P(1.24f,.37f,.83f),.083f,Plum,I);
                art.Joinery(box+Y(.899f),P(1.07f,.03f,.69f),.021f,Vermilion,I);
                for(int s=-1;s<=1;s+=2){
                    art.Joinery(box+X*s*.46f+Y(.738f),P(.104f,.38f,.85f),.04f,Gold,I);
                    art.Joinery(box+X*s*.23f+Y(.929f),P(.28f,.055f,.28f),.034f,Gold,I);
                    art.Box(box+X*s*.23f+Y(.958f),P(.19f,.008f,.19f),Oak);
                }
                lid=Piece("旧印匣 · 铰链",box+P(0,.974f,-.41f),a=>{
                    a.Joinery(Z*.41f+Y(.082f),P(1.31f,.18f,.91f),.064f,Oak,I);
                    for(int s=-1;s<=1;s+=2)a.Joinery(Z*.41f+Y(.091f)+X*.46f*s,P(.106f,.19f,.934f),.03f,Gold,I);
                    a.Box(Z*.89f,P(.202f,.28f,.063f),Gold);
                    Ring(a,Y(.18f)+Z*.42f,X,Z,.19f,.021f,Cream);
                });
                var cog=Stops[2];
                art.Block(cog+Y(.68f),P(.91f,1.36f,1.21f));
                art.Rod(cog,cog+Y(.19f),.62f,.51f,Shade);
                art.Joinery(cog+Y(.64f),P(.49f,1.18f,.68f),.085f,Teal,I);
                var axle=cog+Y(.99f);
                art.Rod(axle-X*.53f,axle+X*.42f,.117f,.117f,Gold);
                spindle=Piece("检修轮 · 曲柄",axle-X*.38f,a=>{
                    Ring(a,Vector3.zero,Up,Z,.51f,.054f,Gold);
                    for(int i=0;i<8;i++){
                        var v=Y(Cos(PI*i/4))+Z*Sin(PI*i/4);
                        a.Rod(v*.11f,v*.58f,.034f,.052f,Oak);
                        a.Ball(v*.58f,P(.062f,.066f,.066f),Gold);
                    }
                    a.Rod(Z*.51f,Z*.51f-X*.18f,.047f,.049f,Vermilion);
                    a.Box(-X*.16f,P(.05f,.17f,.17f),Plum);
                }).transform;

                // 068 · a local reconstruction of the workbench's brass dial,
                // bent tubing, bottle set and field notes. Both aisles stay open.
                var desk=Stops[3];
                art.Block(desk+Y(.46f),P(3.14f,.92f,1.35f));
                art.Block(desk+Y(1.42f),P(1.2f,1.21f,.98f));
                for(int s=-1;s<=1;s+=2){
                    for(int j=-1;j<=1;j+=2){
                        var post=desk+P(1.28f*s,0,j*.52f);
                        art.Rod(post,post+Y(.88f),.097f,.086f,Oak);
                        art.Rod(post,post+Y(.113f),.123f,.111f,Gold);
                    }
                    art.Joinery(desk+X*(s*.98f)+Y(.71f),P(.71f,.24f,1.16f),.06f,Oak,I);
                    art.Ball(desk+P(s*.98f,.713f,.594f),P(.052f,.052f,.047f),Gold);
                }
                art.Joinery(desk+Y(.895f),P(3.16f,.138f,1.39f),.083f,Plank,I);
                var drum=desk+Y(.965f);
                art.Rod(drum,drum+Y(.61f),.42f,.4f,Teal,16);
                for(int k=0;k<3;k++)
                    art.Rod(drum+Y(k*.278f),drum+Y(k*.278f+.064f),.432f,.432f,Gold,16);
                var dial=drum+P(0,.34f,.405f);
                art.Rod(dial,dial+Z*.063f,.223f,.226f,Cream,20);
                Ring(art,dial+Z*.072f,X,Up,.218f,.025f,Gold);
                art.Beam(dial+Z*.074f,dial+P(-.117f,.103f,.075f),.024f,.022f,Vermilion);
                for(int k=0;k<4;k++){
                    float h=.18f+.042f*(k%3);
                    var p=drum+P(.84f+k*.16f,0,-.26f+.16f*(k%2));
                    art.Rod(p,p+Y(h),.089f,.065f,k%2==0?Skyblue:Vermilion);
                    art.Rod(p+Y(h),p+Y(h+.13f),.038f,.038f,Teal);
                    art.Rod(p+Y(h+.11f),p+Y(h+.18f),.044f,.05f,Gold);
                }
                for(int s=-1;s<=1;s+=2){
                    var p=drum+P(-1+s*.161f,.042f,.23f);
                    var rot=Quaternion.Euler(0,0,s*8);
                    art.Joinery(p,P(.335f,.045f,.42f),.017f,Oak,rot);
                    art.Joinery(p+Y(.026f),P(.312f,.038f,.394f),.011f,Cream,rot);
                    for(int k=0;k<4;k++)art.Cube(p+Y(.048f)+Z*(.059f*k-.075f),P(.23f,.005f,.012f),rot,Oak);
                    var pipe=drum+X*s*.52f-Z*.21f;
                    art.Rod(pipe,pipe+Y(.54f),.043f,.041f,Gold);
                    art.Rod(pipe+Y(.54f),pipe+Y(.54f)-X*s*.25f,.041f,.04f,Gold);
                }
                lens=Piece("潮灯 · 转镜",drum+Y(.62f),a=>{
                    Beacon(a,Vector3.zero,false);
                    for(int s=-1;s<=1;s+=2)
                        a.Joinery(P(.216f*s,.32f,0),P(.04f,.4f,.24f),.018f,Gold,Quaternion.Euler(0,s*23,0));
                }).transform;
                lit=Piece("东岭 · 引路灯",Vector3.zero,a=>{
                    a.Glow(drum+Y(.92f),1.05f,Cream);
                    Ring(a,drum+Y(.94f),X,Z,.205f,.035f,Torch);
                    foreach(var p in new[]{P(-45.88f,2.09f,-64),P(-65.9f,2.09f,-63.97f),
                        P(-80,3.79f,-63.97f),P(-91.55f,4.24f,-65.89f),P(-94.6f,3.49f,-43.1f)})
                        Beacon(a,p,true);
                });
            }
        }
    }
}
