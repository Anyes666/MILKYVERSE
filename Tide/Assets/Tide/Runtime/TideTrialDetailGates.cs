using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        sealed partial class TrialRoom
        {
            static void Spiral(TideArt a,Vector3 p,float r,Color tone,int hand)
            {
                var last=p;
                for(int i=1;i<=22;i++){
                    float t=i*PI*.14f;
                    var q=p+P(hand*Sin(t),0,Cos(t))*(i*r/22);
                    a.Beam(last,q,r*.16f,r*.15f,tone);last=q;
                }
            }
            static void Pinwheel(TideArt a,Vector3 p,float r)
            {
                for(int j=0;j<4;j++){
                    var q=Quaternion.Euler(0,0,90*j);
                    var tip=p+q*P(.96f,0,.19f)*r;
                    var fold=p+q*P(.53f,-.18f,-.26f)*r;
                    var far=p+q*P(.67f,0,-.44f)*r;
                    var shade=j%2==0?Red:Teal;
                    a.Tri(p,tip,fold,shade);a.Tri(fold,tip,p,shade);
                    a.Tri(fold,tip,far,Cream);a.Tri(far,tip,fold,Cream);
                    a.Rod(p,tip,.035f*r,.022f*r,Brass,5);
                }
                a.Ball(p-Z*(r*.056f),One(.138f*r),Gold);
            }
            static void Star(TideArt a,Vector3 p,float r)
            {
                for(int i=0;i<5;i++){
                    var q=Quaternion.Euler(0,0,72*i);
                    var t=p+q*Up*r;var hub=p-Z*(r*.32f);
                    for(int s=-1;s<=1;s+=2){
                        var v=p+q*P(s*.254f,0,.351f)*r;
                        a.Tri(t,hub,v,Gold);a.Tri(v,hub,t,Gold);
                        a.Tri(t,p+Z*.045f,v,Brass);a.Tri(v,p+Z*.045f,t,Brass);
                        a.Tri(v,hub,p+Z*.045f,Peach);a.Tri(p+Z*.045f,hub,v,Peach);
                    }
                }
            }
            static void Emblem(TideArt a,Vector3 p,int n)
            {
                switch(n){
                    case 0:Package(a,p,2);break;
                    case 1:
                        for(int s=-1;s<=1;s+=2)Chime(a,p+X*s*.227f,.69f);
                        a.TrialCord(p+P(-.236f,0,.205f),p+Up*.502f,p+P(.236f,0,.205f),.033f,.033f,Teal);break;
                    case 2:
                        a.TrialTurn(p,12,(-.076f,.515f,Red),(-.019f,.506f,Gold),(.11f,.397f,Rose),(.21f,.22f,Pink),(.266f,.044f,Cream));
                        a.Rod(p-Up*.38f,p+Up*.32f,.032f,.026f,Brass);
                        for(int j=0;j<8;j++)a.TrialCord(p+Up*.27f,p+Ahead(j*45)*.32f+Up*.21f,p+Ahead(j*45)*.517f-Up*.071f,.015f,.02f,Cream);break;
                    case 3:LanternCase(a,p,Gold);break;
                    case 4:Vanity(a,p+Up*.049f,.552f);break;
                    case 5:
                        a.TrialTurn(p,12,(-.34f,.283f,Bronze),(-.259f,.298f,Gold),(-.227f,.226f,Rose),(.224f,.23f,Berry),(.253f,.289f,Gold),(.307f,.282f,Brass));
                        for(int j=-1;j<2;j++)Ring(a,p+Up*j*.118f,.228f,Pink,12,.035f);
                        a.TrialCord(p+P(.23f,0,.15f),p+P(.44f,0,.18f),p+P(.47f,0,-.26f),.034f,.023f,Rose);break;
                    case 6:
                        a.Ball(p-Up*.255f,P(.451f,.149f,.112f),Lime);
                        a.Ball(p,P(.321f,.163f,.305f),Peach,12);
                        Spiral(a,p-Z*.16f,.267f,Berry,1);
                        SnailHead(a,p+X*.37f-Up*.153f,1,.51f);break;
                    case 7:Dew(a,p);a.TrialHoop(p+Z*.075f,X*.365f,Up*.409f,.029f,Teal);break;
                    case 8:Anchor(a,p,.769f);break;
                    case 9:Wheel(a,p,.324f,Teal);break;
                    case 10:
                        a.TrialHoop(p+Z*.05f,X*.379f,Up*.379f,.034f,Teal);
                        Star(a,p,.403f);break;
                    case 11:
                        Basin(a,p-Up*.049f);
                        a.TrialCord(p-X*.405f,p+Up*.693f,p+X*.405f,.041f,.041f,Wood);
                        a.Beam(p+P(-.59f,0,.348f),p+P(.59f,0,.348f),.097f,.085f,Brass);break;
                }
            }
            void FinishArch(TideArt arch,Vector3 p,Color accent)
            {
                var cap=p+Up*3.64f;
                int n=run.route;
                for(int side=-1;side<=1;side+=2){
                    var jamb=p+X*side*2.04f;
                    art.TrialTurn(jamb,10,(0,.309f,Navy),(.143f,.306f,Bronze),(.183f,.249f,Gold),(.213f,.242f,accent),(.86f,.163f,accent),
                        (1.04f,.177f,Brass),(1.09f,.148f,Gold),(1.16f,.112f,accent),(2.84f,.103f,accent),
                        (2.895f,.163f,Gold),(3.09f,.218f,accent),(3.19f,.208f,Brass));
                    var head=jamb+Up*3.09f;
                    var horn=cap+P(2.69f*side,0,g.Zone==2?-.21f:.08f);
                    if(g.Zone==1){
                        arch.TrialCord(head,cap+P(1.1f*side,0,-.51f),cap,.117f,.151f,Teal);
                        arch.TrialCord(cap,head+Up*.115f,horn,.147f,.063f,Brass);
                        for(int i=0;i<3;i++)
                            arch.TrialPetal(head+P(-.4f*side,.04f*i,.12f),horn+P(side*(.54f-.26f*i),-.02f,-.28f*i),
                                Up*.18f,-Up*.21f,i%2==0?Red:Teal,i%2==0?Peach:Mint);
                        if(n==0)Pinwheel(arch,head-Z*.24f,.51f);
                        if(n==1)Chime(arch,head+P(0,-.216f,-.17f),1.24f);
                    }else if(g.Zone==2){
                        arch.TrialCord(jamb+Up*2.15f,head+Up*.61f,cap,.163f,.114f,Cream,10);
                        arch.TrialCord(jamb+Up*2.09f,head+P(-.24f*side,0,.355f),cap-Up*.16f,.052f,.061f,Brass,10);
                        arch.TrialCord(head,head+P(.52f*side,0,-.116f),horn,.08f,.029f,Leaf);
                        for(int j=0;j<3;j++){
                            var leaf=head+P(-side*.318f*j,-.168f,.256f*j-.123f);
                            Sprig(arch,leaf,.611f,side);
                            Rosette(arch,leaf-Z*.08f,j==1?Cream:Pink,5,.276f);
                        }
                    }else{
                        arch.TrialCord(head,head+P(-.71f*side,0,-.174f),cap,.176f,.116f,Teal);
                        arch.TrialCord(head+Up*.18f,head+P(-.804f*side,0,.103f),cap+Up*.166f,.074f,.055f,Brass);
                        arch.TrialPetal(head,horn+P(.42f*side,0,.19f),Up*.219f,-Up*.274f,Viridian,Mint);
                        arch.TrialHoop(head-Z*.12f,X*.34f,Up*.34f,.067f,Brass);
                        Spiral(arch,head-Z*.169f,.286f,Cream,side);
                    }
                    var at=cap+P(side*1.219f,-.072f,-.965f);
                    arch.Rod(at+Up*.342f,at+Up*.663f,.036f,.028f,Brass);
                    LanternCase(arch,at,n==3||n==10?Mint:Gold);
                    if(n==3||n==10)Star(arch,head-Z*.24f,.428f);
                }
                var middle=cap+P(0,-.201f,-.037f);
                arch.Rod(middle+Z*.156f,middle,.61f,.573f,accent,20);
                arch.TrialHoop(middle,X*.573f,Up*.573f,.051f,Gold,24);
                Emblem(arch,middle-Z*.148f,n);
            }
        }
    }
}

