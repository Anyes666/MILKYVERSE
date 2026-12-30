using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        sealed partial class TrialRoom
        {
            // Small shore-specific landmarks outside the rails. All trim, flowers,
            // roof courses, ropes and posts batch into the current room's mesh.
            Transform rotor;
            void Dress()
            {
                for(int side=-1;side<=1;side+=2){
                    var end=P(side*7.59f,14.64f);
                    if(g.Zone==1)PaperBorder(end,side);
                    else if(g.Zone==2)GardenBorder(end,side);
                    else BayBorder(end,side);
                    var foot=P(side*6.88f,1.74f);
                    if(g.Zone==1){
                        var spool=foot+Z*.409f;
                        art.TrialTurn(spool,10,(0,.309f,Wood),(.079f,.354f,Brass),(.132f,.261f,Red),(.636f,.242f,Berry),(.694f,.348f,Gold),(.733f,.311f,Wood));
                        for(int i=0;i<4;i++)Ring(art,spool+Up*(.231f+.092f*i),.253f,Pale,12,.041f);
                        var mast=spool+Up*.718f;
                        art.Rod(mast,mast+Up*.537f,.051f,.044f,Teal);
                        Pinwheel(art,mast+P(0,-.092f,.43f),.427f);
                    }else if(g.Zone==2)BoxGarden(foot,side);
                    else{
                        var buoy=foot+Up*.674f;
                        art.TrialHoop(buoy,X*.49f,Up*.487f,.115f,Cream,20);
                        for(int i=0;i<4;i++){
                            var d=Quaternion.Euler(0,0,i*90+45);
                            art.Rod(buoy+d*P(.474f,0,-.112f),buoy+d*P(.474f,0,.112f),.122f,.122f,Red,8);
                        }
                        art.Beam(foot,foot+Up*1.294f,.11f,.133f,Wood);
                        art.TrialHoop(buoy,X*.627f,Up*.625f,.021f,Brass,20);
                    }
                    for(int i=0;i<7;i++){
                        var p=P(side*6.89f,2.15f+1.88f*i,level==20?Ramp(2.15f+1.88f*i):0);
                        if(level>=14&&level<=16)continue;
                        var tint=Banner(run.route);
                        var edge=Z*.691f;
                        if(level==20)edge.y=Ramp(p.z+.69f)-Ramp(p.z);
                        var center=p+Up*.039f;
                        for(int s=-1;s<=1;s+=2)
                            art.TrialPetal(center,center+edge*s,X*.126f,Up*.004f,tint,Brass);
                        art.Box(center,P(.143f,.143f,.019f),Cream,45);
                    }
                }
                if(level==5||level==6||level==10||level==20){
                    // A domestic frame around the actual work area. Keep the line
                    // above the character's head open even at maximum zoom.
                    for(int side=-1;side<=1;side+=2){
                        var p=P(side*8.36f,2.91f);
                        var q=p+Z*10.87f;
                        var c=level==10?Berry:level==20?Navy:Teal;
                        var a=p+Up*4.3f;var b=q+Up*4.3f;
                        art.Rod(p-Up*2,a,.21f,.18f,Wood);
                        art.Rod(q-Up*2,b,.21f,.18f,Wood);
                        art.Beam(a,b,.24f,.22f,Brass);
                        for(int j=0;j<12;j++){
                            var mid=Vector3.Lerp(a,b,(j+.5f)/12);
                            var cloth=j%2==0?Cream:c;
                            art.Cube(mid,P(2.01f,.916f,.072f),Quaternion.Euler(0,0,-side*18),cloth);
                            var edge=mid+P(-side*.93f,0,.31f);
                            for(int i=0;i<4;i++){
                                var u=edge+Z*((i-2)*.227f);var v=u+Z*.227f;
                                var x=u-Up*(.213f+.244f*Sin(i*PI*.25f));
                                var y=v-Up*(.213f+.244f*Sin((i+1)*PI*.25f));
                                art.Quad(u,v,y,x,cloth);art.Quad(x,y,v,u,cloth);
                                art.Beam(x,y,.029f,.032f,Gold);
                            }
                        }
                    }
                }
            }
            void BoxGarden(Vector3 p,int side)
            {
                var c=g.Zone==1?Berry:g.Zone==2?Pink:Gold;
                art.Box(p+Up*.22f,P(.74f,1.74f,.44f),g.Zone==2?Cream:Wood);
                art.Box(p+Up*.46f,P(.79f,1.78f,.09f),Brass);
                art.Box(p+Up*.51f,P(.67f,1.66f,.032f),Navy);
                for(int j=-2;j<=2;j++){
                    var q=p+P(.14f*Sin(j*2.61f),j*.28f,.68f+(j%2==0?.13f:0));
                    var stem=q+P(-side*.106f,-.08f,.21f);
                    art.Rod(q-Up*.31f,stem,.026f,.017f,Leaf,5);
                    Sprig(art,q-Up*.174f,.647f,-side);
                    if(j%2==0)Bloom(art,stem,j==0?Cream:c);
                    else Sprig(art,q-Up*.115f,.623f,side);
                }
            }
            void PaperBorder(Vector3 p,int side)
            {
                bool mill=(level==0||level==1||level==6)&&side==-flip;
                if(mill){
                    var hub=p+P(side*1.74f,1.35f,3.86f);
                    art.TrialTurn(hub+Z*.95f,12,(-8.46f,1.98f,Wood),(-3.83f,1.51f,Pale),(-2.86f,1.414f,Cream),
                        (.65f,1.271f,Cream),(.748f,1.39f,Wood),(.81f,1.617f,Gold),(.929f,1.56f,Red),(2.464f,.49f,Berry),(2.931f,.107f,Gold));
                    for(int j=0;j<8;j++){
                        var d=Ahead(j*45);
                        var window=hub+Z*.95f+d*1.354f-Up*1.477f;
                        art.Rod(window-d*.189f,window+d*.03f,.387f,.364f,Wood,10);
                        art.Rod(window+d*.024f,window+d*.058f,.278f,.262f,Aqua,10);
                        art.TrialCord(hub+P(0,.95f,2.865f),hub+Z*.95f+d*.91f+Up*2.04f,hub+P(0,.95f,.872f)+d*1.619f,.035f,.044f,Brass);
                    }
                    art.Rod(hub-Z*.85f,hub+Z*1.4f,.17f,.24f,Wood);
                    rotor=Part("纸风轮",hub-Z*.84f,a=>{
                        for(int i=0;i<4;i++){
                            var q=Quaternion.Euler(0,0,90*i);
                            var basePoint=q*X*.397f;
                            var tip=q*X*3.246f;
                            a.Rod(O,tip,.109f,.063f,Brass,6);
                            for(int j=0;j<7;j++){
                                var u=Vector3.Lerp(basePoint,tip,j/7f);
                                var v=Vector3.Lerp(basePoint,tip,(j+1)/7f);
                                var l=u+q*P(0,.279f,-.26f-.064f*j);
                                var r=v+q*P(0,.279f,-.324f-.064f*j);
                                var tone=j==5?Gold:i%2==0?Cream:Teal;
                                a.Quad(u,v,r,l,tone);a.Quad(l,r,v,u,tone);
                                a.Rod(u,l,.026f,.019f,Wood,5);
                                a.Beam(l,r,.039f,.042f,Bronze);
                            }
                        }
                        a.Ball(O,One(.38f),Berry);a.Ball(-Z*.28f,One(.18f),Gold);
                    });
                }else{
                    var anchor=p+X*side*.62f;
                    Post(art,anchor,4.17f,Wood);
                    var top=anchor+Up*3.97f;
                    var mast=top-X*side*1.43f;
                    art.Beam(top,mast,.09f,.09f,Brass);
                    var c=level==2||level==4?Berry:Teal;
                    for(int j=0;j<6;j++){
                        var from=top+P(-.25f*side,.06f*Sin(j),-.39f*j);
                        var to=from-X*side*.98f;
                        art.Box((from+to)*.5f-Up*.204f,P(.982f,.065f,.414f),j==4?Gold:c);
                    }
                    Stripe(art,top+P(-.73f*side,-.113f,-.82f),run.route%4+1,Cream);
                }
                var pole=P(7.61f*side,2.89f);
                Post(art,pole,2.34f,Teal);
                for(int j=0;j<5;j++){
                    var q=pole+P(.45f*side,1.85f*j,2.31f+j*.21f);
                    var r=q+P(0,1.85f,.21f);
                    Rope(art,q,r,Wood,.18f);
                    art.Tri(q+Z*.11f,(q+r)*.5f-Up*.8f,r-Z*.11f,j%2==0?Berry:Brass);
                    art.Tri(r-Z*.11f,(q+r)*.5f-Up*.8f,q+Z*.11f,j%2==0?Berry:Brass);
                    if(level==6)Lamp(art,q-Up*.47f,Gold);
                }
            }
            void GardenBorder(Vector3 p,int side)
            {
                var c=level==9?Gold:level==12?Mint:Pink;
                for(int i=0;i<3;i++){
                    var post=p+P(side*.58f,-4.24f*i);
                    art.Rod(post-Up*3,post+Up*.34f,.43f,.38f,Wood,8);
                    art.Rod(post+Up*.31f,post+Up*3.81f,.33f,.26f,Cream,10);
                    art.Rod(post+Up*3.81f,post+Up*4.11f,.45f,.48f,Brass,8);
                    Bloom(art,post+Up*4.37f,c);
                    if(i>1)continue;
                    var knot=post+Up*3.62f;
                    var last=knot;
                    for(int j=1;j<=12;j++){
                        float t=j*PI/12;
                        var next=knot+P(0,-2.12f*(1-Cos(t)),1.29f*Sin(t));
                        art.Beam(last,next,.34f,.28f,Cream);
                        if(j%3==0)Bloom(art,next-X*(side*.22f),j%2==0?Pink:c);
                        last=next;
                    }
                    Rope(art,knot,knot-Z*4.24f,Leaf,.7f,.043f);
                    for(int j=0;j<8;j++){
                        float t=(j+.5f)/8;
                        var rose=knot-Z*(t*4.24f)-Up*(t*(1-t)*2.8f);
                        var leaf=rose-X*(side*.13f);
                        art.TrialPetal(rose,leaf+P(-.159f*side,-.483f,-.223f),Up*.147f,-X*side*.094f,Leaf,Lime);
                        if(j%2==1)Bloom(art,rose-X*(side*.13f)-Up*.12f,c,4);
                    }
                    if(level==8||level==13)Lamp(art,knot-P(0,2.12f,.98f),Gold);
                }
                if(level==12){
                    for(int i=0;i<4;i++)BoxGarden(P(7.55f*side,4.72f+i*2.56f),side);
                }
            }
            void BayBorder(Vector3 end,int side)
            {
                var p=end+P(side*.92f,-1.07f);
                bool crane=level==18||level==20;
                if(crane){
                    art.Rod(p-Up*5,p+Up*4.08f,.52f,.38f,Wood);
                    art.Beam(p+Up*3.94f,p+P(-side*2.88f,0,4.51f),.301f,.25f,Teal);
                    art.Beam(p+Up*2.83f,p+P(-side*2.61f,0,4.35f),.15f,.17f,Brass);
                    Wheel(art,p+P(-side*2.77f,0,4.37f),.46f,Gold);
                    var q=p+P(-side*2.76f,0,3.29f);
                    art.Beam(q,q+Up*1.12f,.042f,.042f,Navy);
                    Lamp(art,q,Gold);
                }else{
                    var head=p+P(side*.22f,0,5.8f);
                    art.Rod(p-Up*5,head,.25f,.114f,Wood);
                    art.Rod(head-Up*.13f,head+Up*.17f,.21f,.21f,Brass);
                    var basePoint=p+Up*1.28f;
                    var tip=basePoint+P(-side*1.96f,-.041f,.41f);
                    var c=side==1?Cream:Teal;
                    for(int i=0;i<7;i++){
                        Vector3 S(float t,float u){
                            var l=Vector3.Lerp(basePoint,head,t);
                            var r=Vector3.Lerp(tip,head,t);
                            return Vector3.Lerp(l,r,u)-Z*(Sin(u*PI)*.427f*(1-t)*(.433f+Sin(t*PI)));
                        }
                        for(int j=0;j<4;j++){
                            float t=i/7f,u=j*.25f;
                            var a=S(t,u);var b=S(t+1f/7f,u);
                            var d=S(t+1f/7f,u+.25f);var e=S(t,u+.25f);
                            var tint=i==1?Brass:i==2?Navy:c;
                            art.Quad(a,b,d,e,tint);art.Quad(e,d,b,a,tint);
                        }
                    }
                    art.Beam(head,tip,.059f,.05f,Brass);
                    art.Beam(basePoint,tip,.09f,.09f,Gold);
                    Rope(art,head,P(side*7.49f,3,1.17f),Brass,.61f,.042f);
                    if(level==19)Vane(art,basePoint,flip);
                }
                for(int i=0;i<3;i++){
                    float z=4.19f+i*3.81f;
                    var point=P(side*7.16f,z,.18f+(level==20?Ramp(z):0));
                    for(int j=0;j<3;j++)Ring(art,point+Up*(j*.085f),.39f,Gold,10,.071f);
                }
            }
        }
    }
}
