using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    // A sheltered mountain terminus. The little locomotive is docked; the
    // player can release the regulator without starting a journey or a cut.
    internal sealed partial class FrostLanding
    {
        internal static Vector3 Engine=>G(-14,534.18f);
        internal static Vector3 Cab=>G(-35,534.18f);
        static readonly Color Steel=C("445464"), Iron=C("27323b"),Wheel=C("944239"),
            Rivet=C("d49851"), Ash=C("617483"),Jet=C("2a252c"),Enamel=C("326d65");
        static readonly Vector3 X=Vector3.right,U=Vector3.up,Z=Vector3.forward;
        void WheelSet(Vector3 p,float r)
        {
            art.Rod(p-Z*1.31f,p+Z*1.31f,r*.19f,r*.19f,Steel,8);
            for(int s=-1;s<=1;s+=2){
                Vector3 z=Z*s;
                var c=p+z*1.068f;
                art.Rod(c-z*.114f,c+z*.05f,r,r,Iron,20);
                art.Rod(c+z*.045f,c+z*.087f,r*.935f,r*.909f,Ash,20);
                art.Rod(c+z*.083f,c+z*.121f,r*.845f,r*.828f,Wheel,20);
                art.Rod(c+z*.119f,c+z*.134f,r*.746f,r*.735f,Jet,16);
                for(int j=0;j<12;j++){
                    var d=P(Sin(j*PI/6),Cos(j*PI/6),0);
                    art.Beam(c+z*.152f,c+z*.152f+d*(r*.785f),.087f*r,.109f*r,Wheel);
                }
                art.Rod(c+z*.153f,c+z*.224f,.235f*r,.204f*r,Rivet,10);
                art.Rod(c+z*.223f,c+z*.258f,.137f*r,.133f*r,Steel,8);
            }
        }
        void Cylinder(Vector3 p,float begin,float end,float radius,Color tone)
            =>art.Rod(p+X*begin,p+X*end,radius,radius,tone,20);
        void Locomotive()
        {
            var o=Engine;
            Vector3 V(float x,float y,float z)=>o+P(x,y,z);
            for(int i=0;i<29;i++){
                var sleeper=V(8.85f-i*.706f,.042f,0);
                art.Box(sleeper,P(.282f,.084f,3.11f),i%2==0?Wal:Ebon);
                for(int s=-1;s<=1;s+=2)
                    art.Box(sleeper+Z*(1.265f*s)+Y(.049f),P(.12f,.088f,.13f),Ash);
            }
            for(int s=-1;s<=1;s+=2){
                var c=V(-1,.145f,s*1.068f);
                art.Box(c,P(20.15f,.153f,.105f),Steel);
                art.Box(c+Y(.101f),P(20.15f,.069f,.147f),Bone);
                var pipe=V(-5.25f,1.85f,1.153f*s);
                art.Beam(pipe,pipe+X*11.64f,.21f,.25f,Wheel);
                art.Beam(pipe+Y(.193f),pipe+Y(.193f)+X*11.64f,.27f,.084f,Iron);
            }
            for(int i=0;i<4;i++)WheelSet(V(-3.21f+1.89f*i,1.148f,0),.88f);
            for(int k=0;k<2;k++){
                WheelSet(V(4.08f+1.33f*k,.821f,0),.555f);
                WheelSet(V(-6.78f-1.67f*k,.916f,0),.65f);
            }
            art.Box(V(-1.69f,1.65f,0),P(15.39f,.52f,1.9f),Jet);
            for(int s=-1;s<=1;s+=2){
                var v=V(-3.21f,.998f,1.438f*s);
                art.Joinery(v+X*2.85f,P(6.02f,.129f,.117f),.035f,Ash,Quaternion.identity);
                for(int i=0;i<4;i++){
                    var p=v+X*(1.89f*i);
                    art.Rod(p-Z*.142f,p+Z*.142f,.154f,.154f,Steel,9);
                    art.Rod(p-Z*.168f,p+Z*.168f,.063f,.062f,Gilt,7);
                }
                art.Beam(v+X*5.67f,V(4.49f,1.27f,1.375f*s),.115f,.116f,Rivet);
                Cylinder(V(0,1.31f,s*1.279f),4.41f,5.81f,.34f,Steel);
                for(int k=0;k<2;k++)Cylinder(V(0,1.31f,s*1.279f),4.49f+k*1.114f,4.554f+k*1.114f,.36f,Gilt);
            }
            var barrel=V(0,3.11f,0);
            Cylinder(barrel,-4.91f,4.69f,1.153f,Enamel);
            Cylinder(barrel,4.65f,6.26f,1.204f,Iron);
            for(int j=0;j<7;j++){
                float x=-4.53f+1.531f*j;
                Cylinder(barrel,x,x+.092f,1.21f,Steel);
                Cylinder(barrel,x+.082f,x+.122f,1.218f,Rivet);
            }
            Cylinder(barrel,6.24f,6.39f,1.255f,Steel);
            Cylinder(barrel,6.38f,6.442f,1.159f,Rivet);
            art.Rod(barrel+X*6.425f,barrel+X*6.59f,1.111f,.874f,Iron,24);
            for(int j=0;j<16;j++){
                var anchor=barrel+X*6.454f+P(0,Cos(j*PI/8),Sin(j*PI/8))*1.011f;
                art.Rod(anchor,anchor+X*.091f,.048f,.051f,Rivet,6);
            }
            Cylinder(barrel,6.58f,6.68f,.443f,Wheel);
            Star(barrel+X*6.708f,.356f,X,Bone);
            art.Joinery(V(6.23f,1.584f,0),P(.82f,.495f,3.29f),.12f,Copper,Quaternion.identity);
            for(int j=0;j<=10;j++){
                var t=-1+j*.2f;
                art.Beam(V(6.51f,1.426f,t*1.404f),V(7.396f-.38f*Abs(t),.414f,t*1.722f),.107f,.116f,Wheel);
            }
            for(int s=-1;s<=1;s+=2){
                var c=V(6.123f,4.464f,.644f*s);
                art.Rod(c-X*.535f,c,.252f,.324f,Steel,10);
                art.Rod(c,c+X*.082f,.325f,.297f,Rivet,10);
                art.Rod(c+X*.082f,c+X*.104f,.251f,.246f,Candle,10);
                art.Glow(c+X*.11f,.428f,Candle);
                art.Beam(c-Y(.245f),c-Y(.679f),.135f,.14f,Iron);
                for(int j=0;j<12;j++){
                    var b=V(-4.44f+j*.893f,3.46f,s*1.223f);
                    art.Beam(b,b-Z*(s*.178f),.047f,.067f,Gilt);
                    if(j<11)art.Rod(b,b+X*.9f,.037f,.037f,Rivet,6);
                }
            }
            var cone=V(4.898f,4.134f,0);
            art.Rod(cone,cone+Y(.26f),.691f,.391f,Steel,16);
            art.Rod(cone+Y(.219f),cone+Y(1.08f),.364f,.42f,Iron,16);
            art.Rod(cone+Y(1),cone+Y(1.546f),.43f,.781f,Steel,16);
            art.Rod(cone+Y(1.485f),cone+Y(1.61f),.793f,.797f,Rivet,16);
            art.Rod(cone+Y(1.602f),cone+Y(1.621f),.654f,.655f,Jet,16);
            for(int i=0;i<2;i++){
                var dome=V(.57f-i*3.14f,4.151f,0);
                art.Rod(dome,dome+Y(.75f),.548f,.501f,Steel,14);
                art.Rod(dome+Y(.618f),dome+Y(.757f),.557f,.557f,Gilt,14);
                art.Ball(dome+Y(.763f),P(.506f,.341f,.506f),Rivet,14);
            }
            // Deep framed glazing and side sills. Both sides remain modelled.
            art.Box(V(-6.821f,2.415f,0),P(4.28f,1.466f,2.925f),Enamel);
            for(int side=-1;side<=1;side+=2){
                float f=1.461f*side;
                art.Box(V(-6.821f,2.278f,f),P(4.28f,.918f,.135f),Steel);
                for(int i=0;i<4;i++){
                    var root=V(-8.862f+1.351f*i,3.941f,f);
                    art.Box(root,P(.179f,2.16f,.169f),Enamel);
                    if(i>0){
                        var seat=root-X*.673f;
                        art.Box(seat-Z*.058f*side,P(1.224f,1.674f,.02f),Blue);
                        art.Box(seat-Y(.857f),P(1.175f,.118f,.207f),Gilt);
                        art.Box(seat+Y(.847f),P(1.175f,.115f,.185f),Rivet);
                        art.Box(seat+Y(.27f),P(1.198f,.063f,.07f),Ochre);
                        art.Beam(seat+Y(.174f)-X*.5f,seat+Y(.72f)-X*.12f,.035f,.04f,Ice);
                    }
                }
                art.Box(V(-6.82f,4.962f,f),P(4.3f,.312f,.132f),Enamel);
                art.Box(V(-6.82f,4.936f,f+side*.078f),P(4.28f,.053f,.045f),Gilt);
                art.Box(V(-6.82f,2.497f,f+side*.101f),P(2.23f,.46f,.053f),Wheel);
                for(int j=-1;j<=1;j++)Star(V(-6.82f+.676f*j,2.497f,f+side*.142f),.209f,Z*side,Gilt);
            }
            for(int side=-1;side<=1;side+=2){
                art.Box(V(-6.821f+side*2.09f,4.055f,0),P(.134f,1.87f,2.79f),Steel);
                for(int j=-1;j<=1;j+=2){
                    var p=V(-6.821f+side*2.16f,4.094f,j*.753f);
                    art.Rod(p-X*.044f,p+X*.044f,.56f,.56f,Rivet,14);
                    art.Rod(p-X*.054f,p+X*.054f,.455f,.455f,Blue,14);
                }
            }
            BarrelRoof(V(-6.821f,5.03f,0),2.481f,1.78f,.384f,Iron);
            art.Block(V(-.83f,2.54f,0),P(16.374f,5.38f,3.14f));
            art.Block(V(4.9f,5.13f,0),P(1.27f,1.36f,1.2f));
        }
        void BarrelRoof(Vector3 center,float length,float width,float rise,Color color)
        {
            Vector3 Curtain(int j){
                float t=-1+j/8f;
                return center+P(0,rise*(1-t*t),width*t);
            }
            for(int i=0;i<16;i++){
                var l=Curtain(i);var r=Curtain(i+1);
                var a=l-X*length;var b=l+X*length;
                var c=r+X*length;var d=r-X*length;
                art.Quad(a,d,c,b,i%2==0?color:Shade(color,1.075f));
                art.Quad(a-Y(.123f),b-Y(.123f),c-Y(.123f),d-Y(.123f),Wal);
                for(int side=-1;side<=1;side+=2){
                    var sideL=l+X*(length*side);var sideR=r+X*(length*side);
                    art.Beam(sideL-Y(.0615f),sideR-Y(.0615f),.14f,.148f,Rivet);
                }
            }
            for(int side=-1;side<=1;side+=2){
                var p=center+Z*(width*side)-Y(.07f);
                art.Beam(p-X*length,p+X*length,.141f,.168f,Rivet);
            }
        }
    }
}