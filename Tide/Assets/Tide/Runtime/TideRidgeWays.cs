using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        sealed partial class Ridge
        {
            static readonly Color Oak=C("663d33"),Plum=C("4d3032"),Gold=C("d79849"),Vermilion=C("cc4533"),
                Teal=C("236276"),Pine=C("225450"),Cream=C("ffdfa2"),Stone=C("798482"),Shade=C("4e6061"),
                Leaf=C("65964e"),Mint=C("8eba54"),Torch=C("ffb947"),Plank=C("ba7549"),Skyblue=C("64caca");
            static readonly Vector3 X=Vector3.right,Z=Vector3.forward;
            static readonly Quaternion I=Quaternion.identity;
            static void RailPost(TideArt a,Vector3 p,bool tall)
            {
                a.Rod(p-Y(tall?5:.38f),p+Y(1.04f),.132f,.096f,Oak);
                a.Rod(p+Y(.14f),p+Y(.25f),.137f,.137f,Teal);
                a.Rod(p+Y(.91f),p+Y(1.01f),.142f,.143f,Gold);
                a.Rod(p+Y(1.01f),p+Y(1.12f),.157f,.071f,Teal);
                if(tall){
                    a.Ball(p+Y(1.27f),P(.127f,.20f,.127f),Cream);
                    a.Glow(p+Y(1.27f),.35f,Cream);
                    a.Rod(p+Y(1.45f),p+Y(1.54f),.16f,.055f,Teal);
                }
            }
            public static void Rail(TideArt a,Vector3 u,Vector3 v,bool lamps=false)
            {
                var d=v-u;
                int n=Max(1,CeilToInt(d.magnitude/3.45f));
                a.Beam(u+Y(.89f),v+Y(.89f),.118f,.115f,Teal);
                a.Beam(u+Y(.83f),v+Y(.83f),.075f,.037f,Gold);
                a.Beam(u+Y(.09f),v+Y(.09f),.19f,.18f,Oak);
                for(int j=0;j<=n;j++){
                    var p=Vector3.Lerp(u,v,j/(float)n);
                    RailPost(a,p,lamps&&j%3==0);
                    if(j==n)continue;
                    var q=p+d/n;
                    var mid=(p+q)*.5f+Y(.37f);
                    a.Rod(p+Y(.62f),mid,.033f,.028f,Gold,5);
                    a.Rod(mid,q+Y(.62f),.028f,.033f,Gold,5);
                    // Fit each short rise independently to avoid tall walls
                    // at the lower ends of the two sloping flights.
                    a.Block((p+q)*.5f+Y(.46f),P(.19f,1.1f+Abs(d.y)/n,Flat(d).magnitude/n+.08f),Heading(d));
                }
            }
            void Fence(float x,float z,float xx,float zz,float y,bool lamp=false)=>
                Rail(art,P(x,y,z),P(xx,y,zz),lamp);

            static void Boards(TideArt a,Vector3 u,Vector3 v,float width,bool rails=true,bool stone=false)
            {
                var d=v-u;var rot=Quaternion.LookRotation(d);var normal=rot*Up;var side=rot*X;
                var mat=stone?Shade:Oak;
                int n=CeilToInt(d.magnitude/(stone?.94f:.48f));
                // Visible top matches the collision plane. Only the narrow
                // seams between planks sit below it.
                a.Walk((u+v)*.5f-normal*.16f,P(width,.32f,d.magnitude+.024f),rot);
                a.Cube((u+v)*.5f-normal*.20f,P(width,.30f,d.magnitude),rot,mat);
                for(int k=0;k<n;k++){
                    float t=(k+.5f)/n;
                    var center=u+d*t-normal*.045f;
                    float tint=.5f+.41f*Sin(k*74+d.x);
                    if(stone){
                        float start=-.5f*width;
                        int cuts=Max(2,RoundToInt(width/1.42f));
                        for(int j=1;j<=cuts;j++){
                            float end=j==cuts?.5f*width:width*(j/(float)cuts-.5f)+.21f*Sin(k*13+j*4);
                            a.Joinery(center+side*((start+end)*.5f),P(end-start-.013f,.09f,d.magnitude/n-.016f),
                                .084f,Color.Lerp(C("a5aa92"),C("d1c8a5"),.5f+.25f*Sin(j+k)+.23f*tint),rot);
                            start=end;
                        }
                    }else{
                        a.Cube(center,P(width-.015f,.09f,d.magnitude/n-.014f),rot,Color.Lerp(C("9d5643"),C("df9c60"),tint));
                        if(k%3==0)a.Cube(center+normal*.044f+side*(.17f*width*Sin(k*47)),
                            P(width*.27f,.004f,.014f),rot,Plank);
                        for(int i=-1;i<=1;i+=2){
                            var h=center+side*(width*.5f-.38f)*i+normal*.045f;
                            a.Rod(h,h+normal*.007f,.024f,.025f,Oak,5);
                        }
                    }
                }
                for(int i=-1;i<=1;i+=2){
                    var off=side*(width*.5f-.09f)*i;
                    a.Beam(u+off-Y(.38f),v+off-Y(.38f),.27f,.34f,mat);
                    if(rails)Rail(a,u+off,v+off);
                }
            }
            void Platform(float left,float right,float bottom,float top,float level,bool stone=false)
            {
                float x=(left+right)*.5f;
                Boards(art,P(x,level,bottom),P(x,level,top),right-left,false,stone);
                foreach(float xx in new[]{left+.42f,right-.42f})foreach(float zz in new[]{bottom+.46f,top-.46f}){
                    var p=P(xx,level,zz);
                    art.Rod(p-Y(14),p-Y(.25f),.31f,.22f,Oak);
                    art.Rod(p-Y(.84f),p-Y(.55f),.29f,.29f,Gold);
                    art.Beam(p-Y(2),p-Y(.42f)+X*(xx<x?1.24f:-1.24f),.24f,.24f,Plum);
                }
            }
            void Ways()
            {
                // Fork. Only this pair of spurs touches the original deck.
                Boards(art,P(-94.5f,-.35f,-2.39f),P(-94.5f,-.35f,-7),4.5f);
                Platform(-100,-89,-15,-7,-.35f,true);
                Fence(-99.9f,-7.12f,-96.7f,-7.12f,-.35f);
                Fence(-92.3f,-7.12f,-89.1f,-7.12f,-.35f);
                Fence(-99.9f,-7.12f,-99.9f,-14.9f,-.35f);
                Fence(-89.1f,-7.12f,-89.1f,-14.9f,-.35f);
                Fence(-99.9f,-14.9f,-99,-14.9f,-.35f);
                Fence(-95,-14.9f,-93.5f,-14.9f,-.35f);
                Fence(-89.5f,-14.9f,-89.1f,-14.9f,-.35f);
                Boards(art,P(-97,-.35f,-15),P(-97,5,-25),4);
                Boards(art,P(-91.5f,-.35f,-15),P(-91.5f,-.65f,-25),4,true,true);
                Boards(art,P(-97,5,-25),P(-97,5,-28),4);
                for(int k=0;k<3;k++)Chevron(art,P(-97,5.006f,-25.5f-k*.78f),-Z,Cream);

                // Catch deck directly under the takeoff lip, and a low flight
                // back up beside the landing. No flight ability is required.
                Platform(-100,-89,-36,-25,-.65f,true);
                Fence(-99.88f,-25.1f,-99.88f,-36,-.65f);
                Fence(-99.88f,-25.1f,-93.5f,-25.1f,-.65f);
                Fence(-89.1f,-25.1f,-89.1f,-31,-.65f);
                Fence(-89.1f,-35,-89.1f,-35.9f,-.65f);
                Fence(-89.1f,-35.9f,-89.55f,-35.9f,-.65f);
                Fence(-94.5f,-35.9f,-93.45f,-35.9f,-.65f);
                Boards(art,P(-91.5f,-.65f,-36),P(-91.5f,2.4f,-43),4,true,true);
                Platform(-100,-94.5f,-43,-36,2.4f);
                art.Box(P(-97.25f,.70f,-36.19f),P(5.46f,3.02f,.38f),Shade);
                art.Block(P(-97.25f,.70f,-36.19f),P(5.46f,3.02f,.38f));
                for(int k=0;k<5;k++)
                    art.Beam(P(-99.96f,-.46f+k*.54f,-35.97f),P(-94.57f,-.46f+k*.54f,-35.97f),.087f,.15f,Stone);
                Fence(-99.88f,-36.08f,-99.88f,-43,2.4f);
                Fence(-94.62f,-36.08f,-94.62f,-43,2.4f);
                Platform(-100,-89,-48,-43,2.4f,true);
                Fence(-99.88f,-43,-99.88f,-47.87f,2.4f);
                Fence(-89.12f,-43,-89.12f,-47.87f,2.4f);
                Fence(-99.88f,-47.87f,-98,-47.87f,2.4f);
                Fence(-94,-47.87f,-89.12f,-47.87f,2.4f);
                Fence(-94.62f,-43.1f,-93.4f,-43.1f,2.4f);

                // Old watch pavilion, the basalt colonnade and the sea slit.
                Boards(art,P(-96,2.4f,-48),P(-96,3.15f,-58),4,true,true);
                Platform(-100,-89,-66,-58,3.15f,true);
                Fence(-99.89f,-58.1f,-98,-58.1f,3.15f);
                Fence(-94,-58.1f,-89.1f,-58.1f,3.15f);
                Fence(-99.89f,-58.1f,-99.89f,-65.9f,3.15f);
                Fence(-99.89f,-65.9f,-89.1f,-65.9f,3.15f);
                Fence(-89.1f,-58.1f,-89.1f,-60,3.15f);
                Fence(-89.1f,-64,-89.1f,-65.9f,3.15f);
                Boards(art,P(-89,3.15f,-62),P(-86,2.7f,-62),4);
                Platform(-86,-80,-64,-60,2.7f,true);
                Fence(-85.95f,-63.87f,-80.05f,-63.87f,2.7f);
                Fence(-85.95f,-60.10f,-84.85f,-60.10f,2.7f);
                Fence(-81.15f,-60.10f,-80.05f,-60.10f,2.7f);
                Boards(art,P(-80,2.7f,-62),P(-66,1,-62),4.12f,true,true);
                Boards(art,P(-66,1,-62),P(-46,1,-62),4.12f);
                for(int i=0;i<8;i++){
                    var p=P(-78+i*4.18f,1+1.7f*Clamp01((12-i*4.18f)/14),-62);
                    for(int s=-1;s<=1;s+=2){
                        var v=p+Z*s*1.67f;
                        art.Rod(v-Y(14),v-Y(.26f),.28f,.19f,Oak);
                        art.Beam(v-Y(2.5f),v+X*1.72f-Y(.51f),.21f,.21f,Oak);
                    }
                }

                // The short lane has two locked ends. Its deck, collision
                // and rails are all owned by the same deployable assembly.
                raised=Piece("检修 · 栏索",Vector3.zero,a=>{
                    Rail(a,P(-89.08f,-.65f,-31),P(-89.08f,-.65f,-35));
                    Rail(a,P(-84.86f,2.7f,-60.1f),P(-81.14f,2.7f,-60.1f));
                    for(int k=0;k<6;k++)
                        a.Box(P(-89.04f,.62f+k*.29f,-33),P(.17f,.278f,3.75f),k%2==0?Plank:Oak);
                    a.Block(P(-89,.81f,-33),P(.2f,2.77f,3.8f));
                });
                lowered=Piece("检修 · 放平的折桥",Vector3.zero,a=>{
                    Boards(a,P(-89,-.65f,-33),P(-85,-.65f,-33),4);
                    Boards(a,P(-83,-.65f,-35),P(-83,-.65f,-31),4,false);
                    Rail(a,P(-85,-.65f,-31.1f),P(-81.1f,-.65f,-31.1f));
                    Rail(a,P(-81.1f,-.65f,-31.1f),P(-81.1f,-.65f,-35));
                    Boards(a,P(-83,-.65f,-35),P(-83,2.7f,-60),4);
                    for(int i=0;i<6;i++){
                        var p=Vector3.Lerp(P(-83,-.65f,-35),P(-83,2.7f,-60),i/6f);
                        foreach(float s in new[]{1.6f,-1.6f})a.Rod(p+X*s-Y(12),p+X*s-Y(.2f),.19f,.14f,Oak);
                    }
                });
                Platform(-46,-34,-70,-58,1,true);
                Fence(-45.89f,-58.11f,-42.2f,-58.11f,1);
                Fence(-37.8f,-58.11f,-34.11f,-58.11f,1);
                Fence(-34.11f,-58.11f,-34.11f,-69.89f,1,true);
                Fence(-34.11f,-69.89f,-45.89f,-69.89f,1,true);
                Fence(-45.89f,-69.89f,-45.89f,-64,1);
                Fence(-45.89f,-60,-45.89f,-58.11f,1);
                Boards(art,P(-40,1,-58),P(-40.45f,1,-55.8f),4.54f);
            }
            static void Chevron(TideArt a,Vector3 p,Vector3 forward,Color color)
            {
                var across=Vector3.Cross(Up,forward);
                for(int s=-1;s<=1;s+=2)
                    a.Beam(p+forward*.22f,p+across*s*.65f-forward*.20f,.124f,.018f,color);
            }
        }
    }
}
