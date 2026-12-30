using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        sealed partial class TrialRoom
        {
            static void Skiff(TideArt a)
            {
                // Each plank follows the chine, narrowing and lifting toward the bow.
                Vector3 Hull(int side,int j,int row)
                {
                    float t=j/12f,z=(t-.5f)*3.152f;
                    float w=.876f-.213f*Pow(1-t,4)-.824f*Pow(t,4);
                    float h=.206f*Pow(1-t,5)+.337f*Pow(t,4);
                    float factor=row==0?.61f:row==1?.91f:row==2?1:row==3?1.035f:.874f;
                    float rise=row==0?-.451f:row==1?-.137f:row==2?.083f:row==3?.171f:.171f;
                    return P(side*w*factor,z,rise+h);
                }
                for(int j=0;j<12;j++){
                    var left=Hull(-1,j,1)+Up*.124f;
                    var right=Hull(1,j,1)+Up*.124f;
                    var back=Hull(-1,j+1,1)+Up*.124f;
                    var far=Hull(1,j+1,1)+Up*.124f;
                    a.Quad(left,back,far,right,j%2==0?Pale:Peach);
                    for(int s=-1;s<=1;s+=2){
                        for(int k=0;k<4;k++){
                            var u=Hull(s,j,k);var v=Hull(s,j+1,k);
                            var w=Hull(s,j+1,k+1);var y=Hull(s,j,k+1);
                            var c=k==0?Wood:k==1?Viridian:k==2?Brass:Teal;
                            if(s<0)a.Quad(u,v,w,y,c);else a.Quad(y,w,v,u,c);
                        }
                        var a1=Hull(s,j,4);var a2=Hull(s,j+1,4);
                        a.Quad(a1,a2,Hull(s,j+1,1),Hull(s,j,1),Wood);
                        a.Quad(Hull(s,j,1),Hull(s,j+1,1),a2,a1,Wood);
                        if(j%3==1)a.Beam(a1,Hull(s,j,1),.069f,.048f,Gold);
                    }
                }
                for(int j=0;j<=12;j+=12){
                    for(int k=0;k<3;k++){
                        var p=Hull(-1,j,k);var q=Hull(1,j,k);var u=Hull(-1,j,k+1);var v=Hull(1,j,k+1);
                        a.Quad(p,u,v,q,Teal);a.Quad(q,v,u,p,Teal);
                    }
                    a.Beam(Hull(-1,j,3),Hull(1,j,3),.08f,.064f,Brass);
                }
                for(int s=-1;s<=1;s+=2){
                    var rowlock=P(.91f*s,-.126f,.17f);
                    var blade=P(1.263f*s,-1.054f,-.145f);
                    a.Rod(rowlock+P(-.319f*s,.679f,.138f),blade,.04f,.054f,Brass);
                    a.TrialPetal(blade+Z*.221f,blade-Z*.39f,X*.13f,Up*.032f,Wood,Teal);
                    a.TrialHoop(rowlock,X*.124f,Up*.124f,.022f,Gold,12);
                }
                a.Beam(P(-.632f,-1.29f,.241f),P(.632f,-1.29f,.241f),.212f,.095f,Bronze);
                for(int j=0;j<3;j++)Ring(a,P(-.284f,-1.29f,.304f+.036f*j),.187f,Gold,12,.046f);
                a.TrialCord(P(0,1.34f,.166f),P(0,1.87f,.668f),P(0,1.369f,1.067f),.082f,.044f,Teal);
                Lamp(a,P(0,1.316f,.643f),Gold);
            }
            static void BuoyBase(TideArt a,Vector3 pole,int i)
            {
                a.TrialTurn(pole,12,(-.264f,.247f,Teal),(-.047f,.398f,Red),(.074f,.401f,Cream),
                    (.165f,.346f,Red),(.237f,.225f,Brass),(.282f,.169f,Teal));
                Ring(a,pole-Up*.086f,.532f,Aqua,16,.041f);
                a.TrialHoop(pole+Up*1.127f,X*.392f,Up*.342f,.039f,Gold,16);
                a.Rod(pole+Up*1.127f-Z*.08f,pole+Up*1.127f-Z*.207f,.335f,.311f,Viridian,16);
                if(i==2)a.Rod(pole+Up*1.39f,pole+Up*1.852f,.081f,.075f,Brass);
            }
            static void LittleBird(TideArt a)
            {
                a.Ball(O,P(.255f,.382f,.235f),Peach,10);
                var head=P(0,-.241f,.143f);
                a.Ball(head,P(.242f,.224f,.221f),Cream,12);
                a.Rod(head-Z*.192f,head-Z*.365f,.082f,0,Brass,6);
                for(int s=-1;s<=1;s+=2){
                    a.Ball(head+P(.114f*s,-.189f,.034f),One(.044f),Navy,7);
                    a.TrialPetal(P(0,.141f),P(s*.19f,.729f,.196f),X*.121f,Up*.043f,Berry,Peach);
                }
                a.TrialCord(-Up*.186f,P(.134f,0,-.281f),-Up*.346f,.024f,.019f,Bronze);
                a.Box(-Up*.457f,P(.204f,.054f,.252f),Gold);
                a.Ball(P(0,-.029f,-.471f),P(.048f,.021f,.045f),Red,6);
            }
            static void Pinion(TideArt a,int side)
            {
                for(int i=0;i<4;i++)
                    a.TrialPetal(O,P(side*(.827f-i*.114f),-.071f+i*.196f,.286f-i*.066f),
                        Z*.148f,Up*.152f,Berry,i%2==0?Red:Peach);
            }
            static void RainSilk(TideArt a)
            {
                for(int i=-5;i<=5;i++){
                    var tint=i%2==0?Cream:Berry;
                    Vector3 Edge(int j,float u)=>P((i-.5f+u)*.53f,-1.19f+j*.476f,
                        .338f*Sin(j*PI*.2f)-.066f*Sin(u*PI));
                    for(int j=0;j<5;j++){
                        var p=Edge(j,0);var q=Edge(j+1,0);
                        a.Beam(p,q,.038f,.051f,Brass);
                        for(int h=0;h<2;h++){
                            var v=Edge(j,.5f*h);var w=Edge(j+1,.5f*h);
                            var y=Edge(j+1,.5f*h+.5f);var z=Edge(j,.5f*h+.5f);
                            a.Quad(v,w,y,z,tint);a.Quad(z,y,w,v,tint);
                        }
                    }
                    for(int j=0;j<6;j++){
                        float t=j*PI/6,f=t+PI/6;
                        var u=Edge(0,j/6f);var v=Edge(0,(j+1)/6f);
                        var x=u-Up*(.102f+.171f*Sin(t));var y=v-Up*(.102f+.171f*Sin(f));
                        a.Quad(u,v,y,x,tint);a.Quad(x,y,v,u,tint);a.Beam(x,y,.033f,.027f,Gold);
                    }
                }
            }
            static void SentryDoor(TideArt a)
            {
                var hub=P(0,-.117f,1.136f);
                for(int s=-1;s<=1;s+=2){
                    var side=hub+X*1.107f*s;
                    a.Beam(side-Up*1.044f,side+Up*.835f,.104f,.066f,Brass);
                    for(int j=-1;j<=1;j+=2){
                        a.TrialCord(hub+P(s*.369f,0,.353f*j),hub+P(s*.895f,0,.232f*j),
                            hub+P(s*1.108f,0,.837f*j),.044f,.043f,Gold);
                        a.Rod(side+Up*.709f*j,side+Up*.709f*j-Z*.089f,.111f,.087f,Bronze);
                    }
                }
                a.TrialHoop(hub,X*.742f,Up*.742f,.035f,Peach);
                a.Rod(hub,hub-Z*.041f,.631f,.631f,Viridian,16);
                Wheel(a,hub-Z*.065f,.485f,Gold);
            }
        }
    }
}
