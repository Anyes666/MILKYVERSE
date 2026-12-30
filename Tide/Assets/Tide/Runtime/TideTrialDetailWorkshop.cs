using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        sealed partial class TrialRoom
        {
            // Open barrel staves expose the water. Only the separate liquid
            // assembly inherits the original fill level and side-to-side tilt.
            static void Tank(TideArt a)
            {
                a.TrialTurn(O,16,(-.084f,.443f,Viridian),(-.058f,.519f,Navy),(.004f,.512f,Brass),(.061f,.477f,Gold));
                for(int i=0;i<8;i++){
                    Vector3 dir=Ahead(i*45+22.5f);
                    var p=dir*.459f;
                    a.TrialCord(p,dir*.524f+Up*.438f,p+Up*.858f,.035f,.035f,Bronze);
                    for(int j=0;j<3;j++)
                        a.Ball(p+Up*(.074f+.352f*j),One(.042f),Gold,6);
                }
                for(int i=0;i<3;i++)
                    Ring(a,Up*(.088f+.343f*i),i==1?.494f:.47f,Brass,20,i==1?.043f:.071f);
                Ring(a,Up*.837f,.465f,Teal,20,.103f);
                for(int s=-1;s<=1;s+=2){
                    a.TrialHoop(P(0,.482f*s,.612f),X*.228f,Up*.137f,.032f,Gold,14);
                    a.TrialCord(P(.498f*s,0,.666f),P(.71f*s,0,.449f),P(.483f*s,0,.304f),.047f,.045f,Wood);
                    for(int j=0;j<5;j++){
                        var mark=P(.502f*s,0,.188f+.122f*j);
                        a.Beam(mark,mark+Z*(j==2?.108f:.063f),.032f,.028f,Cream);
                    }
                }
            }
            static void WaterFill(TideArt a)
            {
                a.TrialTurn(O,18,(.029f,.412f,Viridian),(.12f,.449f,Sea),(.422f,.468f,Sea),
                    (.666f,.443f,Aqua),(.713f,.431f,Mint),(.731f,.373f,Aqua));
                Ring(a,Up*.737f,.259f,Mint,16,.021f);
                for(int j=0;j<9;j++){
                    var q=Ahead(j*137.5f)*.452f+Up*(.542f+.109f*Sin(2*j));
                    a.Ball(q,One(j%3==0?.038f:.021f),Cream,6);
                }
            }
            static void JointBeam(TideArt a,float span)
            {
                float half=span*.67f;
                // Chamfered scarf beam with a recessed core, end grain and clamps.
                for(int j=0;j<8;j++){
                    Vector3 Section(int i) {
                        float t=PI*(i+.5f)*.25f;
                        return P(.297f*Cos(t),0,.21f*Sin(t));
                    }
                    var u=Section(j);var v=Section(j+1);var z=Z*half;
                    a.Quad(u-z,v-z,v+z,u+z,j%2==0?Wood:Bronze);
                    a.Tri(-z,v-z,u-z,Peach);a.Tri(z,u+z,v+z,Peach);
                    for(int s=-1;s<=1;s+=2){
                        var q=Z*(s*half*.725f);
                        a.Quad(u*1.065f+q-Z*.077f,v*1.065f+q-Z*.077f,v*1.065f+q+Z*.077f,u*1.065f+q+Z*.077f,Brass);
                    }
                }
                for(int s=-1;s<=1;s+=2){
                    a.TrialHoop(Z*(s*(half+.004f)),X*.156f,Up*.104f,.015f,Bronze,12);
                    a.TrialCord(P(.15f*s,-half,.198f),P(.122f*s,.05f,.21f),P(.164f*s,half,.196f),.011f,.01f,Peach);
                }
            }
            static void Brocade(TideArt a)
            {
                Vector3 Loom(float x,float z)=>P(x,z,.095f-.828f*Max(0,Abs(x)-.368f)+.024f*Sin(12*z+3*x));
                for(int j=-4;j<4;j++){
                    float z=j*.183f;
                    for(int i=-4;i<4;i++){
                        float x=.189f*i;
                        var u=Loom(x,z);var v=Loom(x,z+.183f);
                        var w=Loom(x+.189f,z+.183f);var y=Loom(x+.189f,z);
                        var c=i==-4||i==3?Rose:j%2==0?Berry:Cream;
                        a.Quad(u,v,w,y,c);a.Quad(y,w,v,u,c);
                    }
                    for(int s=-1;s<=1;s+=2){
                        var q=Loom(s*.756f,z+.073f);
                        a.TrialCord(q,q+P(.066f*s,0,-.134f),q+P(.032f*s,.022f,-.197f),.019f,.032f,Gold,3);
                    }
                }
                for(int j=-2;j<=2;j++){
                    var p=Loom(0,.26f*j)+Up*.019f;
                    a.Box(p,P(.148f,.148f,.012f),j%2==0?Teal:Gold,45);
                }
                for(int s=-1;s<=1;s+=2)
                    a.Rod(Loom(-.738f,.732f*s)+Up*.302f,Loom(.738f,.732f*s)+Up*.302f,.059f,.059f,Brass);
            }
            static void WorkRail(TideArt a,Vector3 p,Vector3 q,bool cloth)
            {
                var offset=Z*.106f;
                var wood=cloth?Berry:Viridian;
                float d=Abs(q.x-p.x);
                int count=Max(1,RoundToInt(d/.73f));
                for(int side=-1;side<=1;side+=2){
                    var h=Up*(.342f*side);
                    a.Beam(p+h,q+h,.221f,.073f,Brass);
                }
                for(int j=0;j<count;j++){
                    var l=Vector3.Lerp(p,q,(float)j/count)-offset;
                    var r=Vector3.Lerp(p,q,(float)(j+1)/count)-offset;
                    var m=(l+r)*.5f;
                    if(cloth){
                        a.TrialCord(l+Up*.321f,m-Up*.488f,r+Up*.321f,.054f,.054f,Peach);
                        a.TrialPetal(m-Up*.239f,m+Up*.174f,X*.104f,-Z*.046f,wood,Pink);
                    }else{
                        a.Beam(l+Up*.3f,r-Up*.3f,.061f,.087f,wood);
                        a.Beam(l-Up*.3f,r+Up*.3f,.061f,.087f,wood);
                        a.Ball(m-Z*.041f,One(.06f),Gold,6);
                    }
                }
                a.TrialTurn(p-Up*.49f,8,(0,.186f,Navy),(.225f,.156f,Gold),(.88f,.115f,wood),(.97f,.157f,Brass));
            }
        }
    }
}
