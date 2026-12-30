using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        sealed partial class TrialRoom
        {
            static readonly Color Viridian=TideArt.C("134c5b"),Aqua=TideArt.C("68dbdc"),Peach=TideArt.C("ffad76"),
                Rose=TideArt.C("d45279"),Lime=TideArt.C("9ccd6d"),Bronze=TideArt.C("a55d37"),Indigo=TideArt.C("494977");
            static void Bloom(TideArt a,Vector3 p,Color c,int count=5)=>Rosette(a,p,c,count,.29f);
            static void Rosette(TideArt a,Vector3 p,Color c,int count,float r)
            {
                for(int i=0;i<count;i++){
                    float t=i*2*PI/count;
                    var d=X*Sin(t)+Up*Cos(t);
                    var w=X*Cos(t)-Up*Sin(t);
                    a.TrialPetal(p,p+d*r-Z*(r*.23f),w*(r*1.88f/count),Z*(r*.167f),
                        Color.Lerp(c,Rose,.46f),Color.Lerp(c,Cream,.27f));
                }
                a.Ball(p-Z*(r*.15f),P(.345f,.26f,.345f)*r,Gold,7);
            }
            static void Sprig(TideArt a,Vector3 p,float size,int s)
            {
                for(int j=-1;j<=1;j++){
                    var d=P(.68f*s+j*.21f,-.19f-j*.31f,.43f-j*.26f);
                    a.TrialPetal(p,p+d*size,P(-.115f*s,.14f,.18f)*size,Up*size*.19f,Viridian,j==1?Lime:Leaf);
                }
            }
            static void Plaque(TideArt a,Vector3 p,float w,float h,Color tone)
            {
                a.Box(p,P(w*1.85f,.064f,h*2),tone);
                for(int s=-1;s<=1;s+=2){
                    a.Beam(p+P(-w*.92f,0,s*h),p+P(w*.92f,0,s*h),.073f,.024f,Brass);
                    a.Rod(p+P(w*.913f*s,0,-h),p+P(w*.913f*s,0,h),.047f,.047f,Gold,6);
                    a.Ball(p+P(w*.82f*s,-.035f),One(.028f),Gold,5);
                }
            }
            static void Package(TideArt a,Vector3 p,int marks)
            {
                // Folded postal satchel, wax seal and the actual sorting marks.
                a.TrialTurn(p,10,(-.264f,.257f,Bronze),(-.21f,.36f,Wood),(.092f,.35f,Red),(.207f,.293f,Peach),(.25f,.168f,Gold));
                a.TrialCord(p+P(-.17f,0,.195f),p+Up*.58f,p+P(.17f,0,.195f),.034f,.034f,Wood);
                for(int s=-1;s<=1;s+=2){
                    a.TrialCord(p+P(s*.19f,0,.235f),p+P(s*.33f,-.412f,.174f),p+P(s*.23f,-.24f,-.218f),.031f,.031f,Berry);
                    a.Tri(p+P(0,-.395f,.087f),p+P(0,-.286f,.247f),p+P(s*.24f,-.284f,.177f),Pale);
                }
                Plaque(a,p+P(0,-.342f,-.036f),.288f,.175f,Cream);
                Stripe(a,p+P(0,-.394f,-.036f),marks,Navy);
                a.Ball(p+P(.21f,-.378f,.122f),P(.073f,.04f,.072f),Red,7);
            }
            static void LanternCase(TideArt a,Vector3 p,Color c)
            {
                a.TrialTurn(p,8,(-.312f,.116f,Viridian),(-.252f,.216f,Brass),(-.22f,.218f,Bronze),
                    (-.19f,.188f,c),(-.074f,.231f,Color.Lerp(c,Cream,.48f)),(.072f,.235f,Cream),(.206f,.192f,c),
                    (.22f,.288f,Gold),(.257f,.302f,Teal),(.296f,.171f,Viridian),(.397f,.074f,Teal),(.443f,.055f,Gold));
                for(int i=0;i<4;i++){
                    var dx=Ahead(45+i*90);
                    a.TrialCord(p+dx*.19f-Up*.218f,p+dx*.311f,p+dx*.19f+Up*.212f,.017f,.014f,Bronze,4);
                }
            }
            static void Lamp(TideArt a,Vector3 p,Color c)
            {
                LanternCase(a,p,c);
                a.Glow(p,.59f,new Color(c.r,c.g,c.b,.36f));
            }
            static void Wheel(TideArt a,Vector3 p,float r,Color c,int sides=12)
            {
                a.TrialHoop(p,X*r,Up*r,.046f,c,Max(12,sides));
                for(int i=0;i<6;i++){
                    var d=Quaternion.Euler(0,0,60*i)*Up;
                    a.Rod(p,p+d*r,.029f,.023f,Brass,5);
                    a.Rod(p+d*(r-.017f),p+d*(r+.112f),.036f,.042f,Wood,5);
                    a.Rod(p+d*(r+.092f),p+d*(r+.119f),.047f,.042f,Gold,5);
                }
                a.Rod(p+Z*.041f,p-Z*.096f,.111f,.094f,Bronze,6);
                a.Rod(p-Z*.094f,p-Z*.126f,.075f,.055f,Gold);
            }
            static void Vanity(TideArt a,Vector3 p,float size)
            {
                var x=.488f*size;var y=.637f*size;
                a.Ball(p,P(x,.075f,y),Aqua,16);
                a.TrialHoop(p,X*x,Up*y,.065f*size,Brass,24);
                for(int s=-1;s<=1;s+=2){
                    var foot=p+P(s*.235f,0,-.66f)*size;
                    a.TrialCord(foot,p+P(s*.79f,0,-.6f)*size,p+X*(s*x),size*.046f,size*.035f,Bronze,8);
                    a.Ball(p+X*(s*x),One(.082f*size),Gold);
                    a.Beam(p+P(.142f*s-.156f,-.08f,-.19f),p+P(.142f*s+.119f,-.08f,.167f),.029f*size,.016f,Cream);
                }
                Rosette(a,p+Up*y-Z*.03f,Pink,5,size*.147f);
            }
            static void Dew(TideArt a,Vector3 p)
            {
                a.TrialTurn(p,10,(-.25f,.092f,Teal),(-.196f,.199f,Sea),(-.081f,.251f,Aqua),(.071f,.222f,Mint),(.222f,.109f,Aqua),(.423f,.013f,Cream));
                a.Ball(p+P(-.114f,-.193f,.047f),P(.031f,.027f,.068f),Cream,6);
            }
            static void Chime(TideArt a,Vector3 p,float size)
            {
                a.TrialTurn(p,12,(-.241f*size,.29f*size,Bronze),(-.195f*size,.32f*size,Gold),(-.142f*size,.256f*size,Brass),
                    (-.072f*size,.23f*size,Gold),(.124f*size,.205f*size,Brass),(.211f*size,.139f*size,Gold),(.248f*size,.081f*size,Bronze));
                a.TrialHoop(p+Up*(.284f*size),X*(.082f*size),Up*(.092f*size),.021f*size,Brass,10);
                a.Ball(p-Up*(.254f*size),One(.089f*size),Red);
                Ring(a,p-Up*(.083f*size),.237f*size,Red,14,.029f*size);
            }
            static void Anchor(TideArt a,Vector3 p,float r)
            {
                a.Rod(p-Up*(.38f*r),p+Up*(.36f*r),.073f*r,.047f*r,Viridian);
                a.TrialHoop(p+Up*(.426f*r),X*.128f*r,Up*.128f*r,.038f*r,Brass,14);
                a.Beam(p+P(-.264f,0,.203f)*r,p+P(.264f,0,.203f)*r,.091f*r,.064f*r,Brass);
                for(int s=-1;s<=1;s+=2){
                    var q=p+P(s*.442f,0,-.034f)*r;
                    a.TrialCord(p-Up*.39f*r,p+P(s*.32f,0,-.304f)*r,q,.069f*r,.042f*r,Teal);
                    a.TrialPetal(q-Up*.1f*r,q+Up*.136f*r,X*.132f*r,-Z*.024f,Brass,Gold);
                }
            }
            static void Basin(TideArt a,Vector3 p)
            {
                a.TrialTurn(p,14,(-.24f,.144f,Wood),(-.135f,.27f,Teal),(-.056f,.415f,Viridian),(.081f,.482f,Teal),(.112f,.459f,Gold),(.076f,.398f,Sea));
                Ring(a,p+Up*.088f,.248f,Mint,16,.026f);
                for(int s=-1;s<=1;s+=2)
                    a.TrialHoop(p+X*s*.458f,X*.124f,Up*.084f,.023f,Brass,10);
            }
            static void Pennant(TideArt a,Vector3 p,Color tone)
            {
                for(int j=0;j<5;j++){
                    var x=p+P(j*.125f,.057f*Sin(.93f*j),-.015f*j);
                    var y=p+P((j+1)*.125f,.057f*Sin(.93f*(j+1)),-.015f*(j+1));
                    a.Quad(x,y,y-Up*.39f,x-Up*.39f,tone);
                    a.Quad(y,x,x-Up*.39f,y-Up*.39f,tone);
                    a.Beam(x,y,.022f,.026f,Gold);
                }
            }
        }
    }
}
