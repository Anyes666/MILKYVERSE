using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        sealed partial class TrialRoom
        {
            // The centres stay clear for the flower pot, the lit clock faces
            // and the player's chalk strokes, respectively.
            static void GardenWindow(TideArt a,Vector3 p)
            {
                for(int s=-1;s<=1;s+=2){
                    var foot=p+X*s*1.252f;
                    a.TrialTurn(foot,10,(-.01f,.223f,Wood),(.159f,.203f,Gold),(.274f,.149f,Brass),
                        (2.016f,.092f,Cream),(2.138f,.142f,Brass),(2.235f,.168f,Gold));
                    var q=foot+Up*1.972f;
                    a.TrialCord(q,q+Up*.848f,p+Up*2.887f,.132f,.101f,Berry,10);
                    a.TrialCord(q-X*s*.121f,q+Up*.644f-X*s*.151f,p+Up*2.699f,.032f,.051f,Gold,10);
                    a.TrialCord(foot+Up*.188f,foot+P(-.572f*s,.127f,.871f),q,.045f,.022f,Leaf,8);
                    var shutter=foot+P(s*.189f,.096f,.353f);
                    for(int i=0;i<9;i++){
                        var x=shutter+Up*.18f*i;
                        a.Cube(x,P(.431f,.087f,.178f),Quaternion.Euler(24,-23*s,0),i%2==0?Teal:Viridian);
                    }
                    for(int j=0;j<3;j++){
                        var stem=foot+P(-s*.129f,-.087f,.244f+j*.844f);
                        Sprig(a,stem,.51f,s);
                        Rosette(a,stem-Z*.12f,j==1?Cream:Pink,5,.219f);
                    }
                    a.TrialCord(q+Up*.264f,p+P(.81f*s,0,1.511f),p+P(.504f*s,-.018f,2.651f),.045f,.026f,Brass);
                    a.TrialCord(p+P(0,.088f,2.857f),p+P(.74f*s,.104f,3.342f),q+P(.38f*s,0,.41f),.091f,.037f,Teal);
                    a.TrialCord(foot+Up*.119f,foot+P(.586f*s,0,.851f),q+P(.38f*s,0,.41f),.036f,.023f,Brass);
                }
                var top=p+Up*2.794f;
                a.TrialHoop(top,X*.31f,Up*.31f,.059f,Brass);
                Rosette(a,top-Z*.178f,Pink,6,.337f);
                a.TrialCord(top-Up*.31f,top+P(.042f,0,-.452f),top-Up*.58f,.024f,.02f,Gold);
                Chime(a,top-Up*.69f,.55f);
            }
            static void ClockWindow(TideArt a,Vector3 p)
            {
                var face=p-Z*.121f;
                a.Rod(p+Z*.137f,face,1.194f,1.195f,Viridian,24);
                a.Rod(face,face-Z*.023f,1.057f,1.055f,Indigo,24);
                a.TrialHoop(face,X*1.135f,Up*1.135f,.059f,Brass,24);
                for(int i=0;i<12;i++){
                    var q=Quaternion.Euler(0,0,i*30);
                    var point=face+q*Up*.978f-Z*.033f;
                    a.Cube(point,P(.046f,.037f,i%3==0?.161f:.079f),q,i%3==0?Gold:Peach);
                    if(i%2==0)
                        a.TrialPetal(face-Z*.028f,face-Z*.028f+q*Up*.825f,q*X*.128f,-Z*.014f,Navy,Viridian);
                }
                var ground=-p.y;
                for(int s=-1;s<=1;s+=2){
                    var q=p+X*1.089f*s;
                    var foot=q+Up*ground;
                    a.TrialTurn(foot,8,(0,.216f,Navy),(.217f,.162f,Gold),(p.y,.09f,Cream),(p.y+.071f,.135f,Brass));
                    a.TrialCord(q+Up*.296f,q+P(.226f*s,0,1.122f),p+Up*1.311f,.081f,.069f,Berry,9);
                    Sprig(a,face+P(.783f*s,0,.783f),.48f,s);
                }
                Rosette(a,face+Up*1.235f,Pink,5,.266f);
            }
            static void FogPane(TideArt a)
            {
                for(int s=-1;s<=1;s+=2){
                    var jamb=P(1.07f*s,-.12f);
                    a.Beam(jamb-Up,jamb+Up,.038f,.033f,Gold);
                    a.TrialCord(jamb-Up*.24f,jamb+Up*1.032f,P(0,-.122f,.973f),.034f,.025f,Brass,8);
                    var top=P(s*.453f,-.132f,.919f);
                    Sprig(a,top,.426f,s);
                    a.TrialPetal(jamb-Up*.874f,jamb+P(-.53f*s,-.009f,.081f),
                        X*.078f,-Z*.014f,Teal,Aqua);
                }
                var foot=P(0,-.135f,-.927f);
                a.Beam(foot-X*1.045f,foot+X*1.045f,.034f,.039f,Brass);
                a.TrialHoop(P(0,-.142f,.38f),X*.408f,Up*.326f,.021f,Aqua,18);
            }
            static void SnailHead(TideArt a,Vector3 p,int s,float r)
            {
                a.Ball(p,P(.249f,.222f,.247f)*r,Lime,10);
                for(int i=-1;i<=1;i+=2){
                    var q=p+P(.15f*s+.097f*i,.185f*i,.455f)*r;
                    a.TrialCord(p,p+P(.191f*s,.08f*i,.14f)*r,q,.039f*r,.031f*r,Leaf);
                    a.Ball(q,One(.089f*r),Cream);
                    a.Ball(q+P(.038f*s,-.049f,.009f)*r,One(.046f*r),Navy,6);
                }
            }
            static void SnailCar(TideArt a,int s,float length)
            {
                var c=s<0?Teal:Berry;
                a.Box(Up*.321f,P(length,.786f,.158f),c);
                var nose=P(-s*length*.45f,0,.586f);
                SnailHead(a,nose,-s,.92f);
                a.TrialCord(nose,nose+P(.21f*s,0,-.276f),P(.338f*s,0,.471f),.176f,.115f,Lime);
                a.TrialCord(nose+P(-.126f*s,-.174f,-.034f),nose+P(-.041f*s,-.31f,-.111f),nose+P(.055f*s,-.212f,-.038f),.013f,.013f,Wood);
                var shell=P(.089f*s,0,.693f);
                a.Ball(shell,P(.468f,.438f,.429f),s<0?Peach:Aqua,14);
                for(int j=0;j<8;j++){
                    float t=j*PI*.25f;
                    var tip=P(.463f*Cos(t),0,.431f*Sin(t));
                    a.Ball(shell+tip,One(.049f),Cream,6);
                }
                for(int i=-1;i<=1;i+=2){
                    Spiral(a,shell+Z*.441f*i,.364f,c,s);
                    a.Beam(P(-length*.49f,.381f*i,.38f),P(length*.49f,.381f*i,.38f),.047f,.064f,Gold);
                    Wheel(a,P(i*length*.306f,-.413f,.184f),.169f,Brass);
                }
                var bed=P(s*(length*.411f),0,.405f);
                Sprig(a,bed,.611f,s);
                Rosette(a,bed+Up*.187f-Z*.134f,s<0?Cream:Pink,5,.221f);
                if(s<0)Rosette(a,bed+P(.31f,0,.208f),Pink,5,.193f);
            }
            static void Track(TideArt a,Vector3 from,Vector3 to)
            {
                var offset=Vector3.Cross(Up,(to-from).normalized)*.161f;
                for(int i=-1;i<=1;i+=2)
                    a.Beam(from+offset*i,to+offset*i,.054f,.051f,Brass);
                int count=RoundToInt((to-from).magnitude*2.6f);
                for(int j=1;j<count;j++){
                    var p=Vector3.Lerp(from,to,(float)j/count)-Up*.037f;
                    a.Beam(p-1.5f*offset,p+1.5f*offset,.092f,.089f,Wood);
                }
            }
        }
    }
}
