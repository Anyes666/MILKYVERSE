using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        sealed partial class TrialRoom
        {
            // All four heads share the original training pivot. A separate strike
            // assembly stays on the existing wind-up and extension transform.
            void TargetHead(TideArt a)
            {
                a.TrialTurn(O,16,(0,1.236f,Navy),(.116f,1.247f,Indigo),(.163f,1.174f,Brass),(.219f,1.12f,Wood),
                    (.278f,1.087f,Navy),(.344f,.792f,Viridian),(.572f,.58f,Viridian),(.628f,.549f,Brass));
                for(int i=0;i<16;i++){
                    var p=Ahead(i*22.5f+11.25f);
                    a.Rod(p*1.196f+Up*.083f,p*1.242f+Up*.083f,.033f,.031f,Gold,5);
                }
                if(level==2)WebSpinner(a);
                else if(level==4)ShieldSentry(a);
                else if(level==9)TuskMask(a);
                else GateArm(a);
            }
            static void GlassEye(TideArt a,Vector3 p,float r)
            {
                a.Rod(p+Z*.128f,p-Z*.036f,r*1.193f,r,Brass,12);
                a.Ball(p-Z*.039f,P(r,.66f*r,r),Navy,10);
                a.Ball(p-Z*(.041f+.49f*r),P(.6f,.29f,.66f)*r,Mint,9);
                a.Ball(p+P(-.23f,-.756f,.288f)*r-Z*.04f,One(.189f*r),Cream,6);
            }
            static void WebSpinner(TideArt a)
            {
                // A plum bobbin abdomen and a small face, joined by a thread spool.
                var rear=P(0,.429f,1.628f);
                a.Ball(rear,P(1.023f,.851f,.936f),Berry,18);
                a.TrialHoop(rear+Z*.05f,X*1.026f,Up*.941f,.044f,Gold,24);
                a.TrialHoop(rear-Z*.257f,X*.988f,Up*.896f,.028f,Peach,24);
                var head=P(0,-.519f,1.348f);
                a.Ball(head,P(.824f,.609f,.692f),Indigo,16);
                for(int s=-1;s<=1;s+=2){
                    GlassEye(a,head+P(s*.31f,-.524f,.087f),.232f);
                    GlassEye(a,head+P(s*.58f,-.313f,.226f),.091f);
                    a.TrialCord(head+P(.223f*s,-.427f,-.284f),head+P(.316f*s,-.932f,-.623f),
                        head+P(.097f*s,-.937f,-.581f),.113f,.011f,Cream);
                    for(int j=0;j<4;j++){
                        float t=j/3f,f=Sin(t*PI);
                        var root=P(s*(.543f+.114f*f),-.46f+.34f*j,1.318f);
                        var knee=P(s*(1.312f+.463f*f),-.979f+.704f*j,1.942f-.167f*j);
                        var foot=P(s*(1.573f+.86f*f),-1.677f+1.107f*j,.055f);
                        a.TrialCord(root,(root+knee)*.5f+Up*.197f,knee,.154f,.093f,Berry);
                        a.Ball(knee,One(.16f),Brass);
                        a.Ball(knee-Z*.126f,One(.069f),Gold,6);
                        var ankle=Vector3.Lerp(knee,foot,.685f)+X*s*.204f;
                        a.TrialCord(knee,(knee+ankle)*.5f+P(.185f*s,0,.18f),ankle,.112f,.071f,Indigo);
                        a.Rod(ankle,foot,.083f,.029f,Brass);
                        a.Ball(ankle,One(.113f),Rose,7);
                    }
                    for(int j=0;j<3;j++){
                        var p=rear+P(s*(.547f-.16f*j),-.499f,.503f+.096f*j);
                        a.Ball(p,One(.092f),j==1?Cream:Gold);
                    }
                }
                var crown=head+P(0,-.452f,.53f);
                a.TrialCord(crown,crown+Up*.439f,crown+P(.294f,.106f,.396f),.046f,.034f,Gold);
                a.TrialPetal(crown,crown+P(-.5f,.03f,.36f),Up*.163f,-Z*.088f,Berry,Peach);
                a.TrialPetal(crown,crown+P(.5f,.03f,.36f),Up*.163f,-Z*.088f,Berry,Peach);
                a.Ball(crown,One(.137f),Gold);
            }
            static void ShieldSentry(TideArt a)
            {
                a.TrialTurn(O,14,(.419f,.664f,Wood),(.949f,1.152f,Teal),(1.28f,1.168f,Sea),(1.34f,1.18f,Gold),
                    (1.48f,1.072f,Navy),(1.93f,1.019f,Viridian),(2,1.185f,Gold),(2.19f,1.07f,Sea),(2.41f,.766f,Teal),(2.5f,.352f,Brass));
                for(int s=-1;s<=1;s+=2){
                    GlassEye(a,P(.427f*s,-.937f,1.698f),.154f);
                    var shoulder=P(s*1.078f,0,1.42f);
                    a.Rod(shoulder,P(1.43f*s,-.22f,.519f),.227f,.173f,Bronze);
                    a.Ball(shoulder,P(.516f,.629f,.441f),Sea,12);
                    a.TrialHoop(shoulder,X*.516f,Z*.633f,.043f,Gold);
                    Wheel(a,P(1.449f*s,-.411f,.49f),.459f,Teal);
                    a.TrialCord(Up*2.32f,P(.578f*s,.277f,2.702f),P(.594f*s,-.034f,2.984f),.176f,.033f,Brass);
                    a.TrialPetal(shoulder,shoulder+P(s*.99f,.57f,.51f),Up*.279f,-Z*.166f,Teal,Mint);
                }
                Wheel(a,P(0,-1.125f,.913f),.516f,Gold);
            }
            static void TuskMask(TideArt a)
            {
                var p=Up*1.423f;
                a.Ball(p,P(1.146f,.935f,1.084f),Cream,16);
                var snout=p+P(0,-.928f,-.195f);
                a.Ball(snout,P(.605f,.327f,.336f),Peach,12);
                for(int s=-1;s<=1;s+=2){
                    a.Ball(snout+P(s*.224f,-.299f,.025f),P(.085f,.046f,.116f),Bronze);
                    GlassEye(a,p+P(s*.488f,-.779f,.184f),.144f);
                    a.TrialPetal(p+P(s*.59f,0,.54f),p+P(s*1.208f,.037f,1.268f),P(s*.323f,0,-.169f),-Z*.277f,Berry,Pink);
                    a.TrialCord(p+P(.523f*s,-.632f,-.321f),p+P(1.261f*s,-1.41f,-.501f),p+P(.902f*s,-1.59f,.476f),.228f,.014f,Gold,10);
                    for(int j=0;j<3;j++){
                        var d=P(.613f*s+j*.07f,-.758f+j*.055f,-.037f-.047f*j);
                        a.Ball(p+d,One(.039f),Rose,6);
                    }
                    a.TrialCord(p+P(.163f*s,-.873f,.328f),p+P(.533f*s,-.911f,.446f),p+P(.858f*s,-.604f,.572f),.093f,.034f,Teal);
                    Sprig(a,p+P(s*.73f,-.335f,.244f),.827f,s);
                    for(int i=-1;i<=1;i+=2){
                        var q=P(s*.668f,.44f*i,.29f);
                        a.TrialTurn(q,8,(0,.278f,Viridian),(.22f,.23f,Teal),(.268f,.238f,Brass),(.588f,.211f,Cream));
                    }
                }
                Rosette(a,p+P(0,-.593f,.863f),Pink,6,.414f);
            }
            static void GateArm(TideArt a)
            {
                a.TrialTurn(O,8,(.42f,.784f,Navy),(.586f,.913f,Brass),(.776f,.821f,Wood),
                    (1.874f,.81f,Bronze),(1.946f,1.016f,Gold),(2.144f,.919f,Viridian),(2.395f,.563f,Teal));
                for(int s=-1;s<=1;s+=2){
                    var hinge=P(1.109f*s,0,1.717f);
                    var crank=P(1.498f*s,-.162f,.598f);
                    a.Beam(Up*1.68f,hinge,.516f,.502f,Teal);
                    a.Beam(hinge,crank,.356f,.295f,Brass);
                    a.Rod(crank+Z*.271f,crank-Z*.165f,.52f,.544f,Teal,12);
                    Wheel(a,crank-Z*.221f,.411f,Gold);
                    a.Rod(hinge+Z*.211f,hinge-Z*.397f,.345f,.339f,Navy,12);
                    GlassEye(a,hinge-Z*.399f,.243f);
                    a.TrialCord(hinge,hinge+P(s*.504f,.124f,1.037f),Up*2.247f,.081f,.099f,Bronze);
                }
                LanternCase(a,Up*2.683f,Mint);
                var badge=P(0,-.842f,1.464f);
                a.TrialHoop(badge,X*.411f,Up*.411f,.059f,Gold);
                a.Beam(badge+P(-.163f,0,.188f),badge+P(.179f,0,.188f),.084f,.081f,Cream);
                a.Beam(badge+P(.179f,0,.213f),badge+P(-.046f,0,-.219f),.081f,.082f,Cream);
            }
        }
    }
}
