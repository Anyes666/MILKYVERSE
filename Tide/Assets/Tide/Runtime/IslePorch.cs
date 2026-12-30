using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    // A dead end on the weather-house island. Neither the main trail nor
    // the glider and trial destinations depend on this optional walk.
    internal sealed partial class WindPress
    {
        internal const float Top=10.05f, Neck=10.035f;
        internal static Vector3 Mill=>P(-13.5f,Neck,78.30f);
        internal static Vector3 Cove=>P(-17.5f,Top,85);
        internal static Vector3 Model=>P(-9.91f,Top,84.75f);
        static Vector3 P(float x,float y,float z)=>new Vector3(x,y,z);
        static Vector3 X=>Vector3.right;
        static Vector3 Y=>Vector3.up;
        static Vector3 Z=>Vector3.forward;
        static Vector3 U(float h)=>Y*h;
        static Color Wash(Color c,Color b,float t)=>Color.Lerp(c,b,t);
        static readonly Color Teal=C("246565"),Brass=C("dc923a"),Sun=C("ffe9ab"),Cherry=C("c54740"),
            Chestnut=C("824034"),Dark=C("462937"),Straw=C("e5ba82"),Oak=C("b77049"),Mist=C("c5cebd"),
            Ink=C("303c57"),Iris=C("5c7192"),Park=C("6c9c63"),Moss=C("83bb77"),Pine=C("3e7657");
        static float Roll(float s)=>.5f+.5f*Sin(s);
        TideLayout owner;
        TideArt a;
        WindPress(TideLayout w,TideArt kit){owner=w;a=kit;}
        internal static System.Collections.IEnumerable Assemble(TideLayout w,TideArt kit)
        {
            var press=new WindPress(w,kit);
            press.Landing();yield return null;
            press.Hull();yield return null;
            press.Bough();yield return null;
            SunMillWalk.Build(kit,Mill);yield return null;
            StoneNiche.Build(kit,Cove);yield return null;
            LakeRelief.Stand(kit,Model);yield return null;
            press.Instruments();yield return null;
            w.press=press;
        }
        void Rail(Vector3 p,Vector3 q,bool low=false)
        {
            float distance=(p-q).magnitude;
            if(distance<.22f)return;
            var d=(q-p).normalized;var n=Vector3.Cross(Y,d);
            int groups=CeilToInt(distance/2.51f);
            float h=low?1.14f:1.44f;
            a.Block((p+q)*.5f+U(.714f),P(.172f,1.989f,distance+.155f),Atan2(d.x,d.z)*Rad2Deg);
            a.Beam(p+U(.165f),q+U(.165f),.137f,.146f,Teal);
            a.Beam(p+U(h-.129f),q+U(h-.129f),.146f,.147f,Cherry);
            a.Beam(p+U(h-.040f),q+U(h-.040f),.17f,.036f,Brass);
            for(int i=0;i<=groups;i++){
                var k=Vector3.Lerp(p,q,i/(float)groups);
                a.Rod(k-U(.31f),k+U(h),.104f,.081f,Chestnut,8);
                a.Rod(k+U(.028f),k+U(.264f),.148f,.111f,Brass,7);
                a.Rod(k+U(h-.043f),k+U(h+.051f),.121f,.133f,Teal,7);
                a.Rod(k+U(h+.051f),k+U(h+.162f),.132f,.033f,Sun,7);
                if(i==groups)continue;
                var mid=Vector3.Lerp(p,q,(i+.5f)/groups);
                for(int side=-1;side<=1;side+=2){
                    Vector3 R(float j){
                        float t=j/6;
                        float high=.228f+(h-.484f)*(1-Sqrt(1-t*t));
                        return mid+side*d*(distance/groups*.435f*t)+U(high);
                    }
                    for(int j=0;j<6;j++)a.Beam(R(j),R(j+1),.042f,.044f,Oak);
                    a.Beam(R(3),R(3)+U(.198f),.045f,.047f,Teal);
                    var end=R(3)+U(.198f);
                    a.Beam(end,mid+U(h-.176f),.056f,.053f,Teal);
                    a.Rod(end-.042f*n,end+.042f*n,.057f,.057f,Sun,6);
                }
            }
        }
        void Landing()
        {
            a.Floor(Mill-Z*.21f,new Vector2(5.4f,8.98f),.381f,Chestnut);
            a.Floor(P(-13.5f,Top,85.5f),new Vector2(12.30f,7),.436f,Oak);
            for(int i=0;i<35;i++){
                float x=-19.65f+(i+.5f)*12.3f/35;
                float line=82.31f+Roll(8.15f*i)*5.32f;
                if(i%4==1)line=85.44f;
                float w=12.30f/35-.01f;
                var colour=Wash(Oak,Straw,.27f+.33f*Roll(i*4.792f));
                void Board(float l,float r,Color tint){
                    float x0=x-w*.5f,x1=x+w*.5f;
                    var baseP=P(x,Top+.006f,0);
                    var twice=Wash(tint,Chestnut,.2f);
                    a.WashQuad(P(x0,baseP.y,l+.006f),P(x0,baseP.y,r-.006f),P(x1,baseP.y,r-.006f),P(x1,baseP.y,l+.006f),
                        twice,tint,Wash(tint,Sun,.14f),tint);
                    for(int s=0;s<2;s++){
                        var p=baseP+Z*(s==0?l+.079f:r-.079f);
                        a.Rod(p,p+U(.006f),.026f,.022f,Dark,5);
                    }
                    if(r-l>1.42f&&i%4==1){
                        var m=baseP+U(.002f)+Z*(.61f*l+.39f*r);
                        Color thread=Wash(colour,Chestnut,.43f);
                        a.Tri(m+.084f*X-.642f*Z,m+.051f*X,m+.076f*X,thread);
                        a.Tri(m+.076f*X,m+.051f*X,m-.038f*X+.50f*Z,thread);
                    }
                }
                Board(82,line,colour);Board(line,89,Wash(colour,Oak,.19f));
            }
            for(int s=-1;s<=1;s+=2){
                float x=-13.5f+s*6.052f;
                Rail(P(x,Top,82.098f),P(x,Top,88.902f));
                Rail(P(x,Top,82.098f),P(-13.5f+s*2.61f,Top,82.098f));
                float left=-13.5f+s*2.604f;
                Rail(P(left,Neck,s<0?74.596f:74.08f),P(left,Neck,82.095f),true);
                for(int j=0;j<2;j++){
                    var p=P(-13.5f+s*(1.52f+j*.186f),Top+.011f,82.1f);
                    a.Beam(p,p+6.785f*Z,j==0?.071f:.13f,.005f,j==0?Brass:Teal);
                }
            }
            Rail(P(-19.56f,Top,88.901f),P(-7.44f,Top,88.901f));
            // A foreshortened eight-point wind rose. The long tusk points
            // through the blossom arch rather than back to the factory.
            var centre=P(-13.5f,Top+.018f,85.02f);
            a.Rod(centre-U(.008f),centre,.962f,.954f,Teal,32);
            a.Rod(centre,centre+U(.004f),.84f,.812f,Chestnut,32);
            for(int j=0;j<16;j++){
                var forward=Quaternion.Euler(0,22.5f*j,0)*Z;
                var side=Vector3.Cross(Y,forward);
                var start=centre+U(.006f);
                var tip=start+forward*(j==0?1.39f:j%4==0?1.108f:j%2==0?.683f:.368f);
                var mid=start+forward*(j%2==0?.248f:.16f);
                var width=side*(j%2==0?.074f:.024f);
                a.Tri(start,tip,mid+width,j==0?Cherry:Sun);
                a.Tri(start,mid-width,tip,j==0?C("e15331"):Brass);
            }
            a.Rod(centre+U(.006f),centre+U(.01f),.17f,.16f,Teal,16);
        }

        void Hull()
        {
            var seat=P(-13.5f,Top,85.5f);
            // A crag with angular, peeling strata. The upper loop follows
            // the rectangular sill, the keel is offset from the deck below.
            var top=new Vector3[32];
            var ring=new Vector3[32];var next=new Vector3[32];
            for(int k=0;k<32;k++){
                float phase=2*PI*k/32;
                var v=P(6.11f*Sin(phase),0,3.45f*Cos(phase));
                top[k]=v/Max(Abs(Sin(phase)),Abs(Cos(phase)));
                ring[k]=seat+top[k]-U(.328f);
            }
            var ramp=new[]{1f,1.03f,.82f,.76f,.38f,.018f};
            var colors=new[]{Chestnut,Park,Pine,C("557774"),C("4a5c6b"),Ink};
            for(int r=1;r<6;r++){
                for(int k=0;k<32;k++){
                    float t=Roll(k*4.91f+r*2.6f);
                    float v=r<5?ramp[r]*(.87f+.21f*t):0;
                    float h=r==1?.57f+.36f*t:r==2?1.37f+.96f*t:r==3?3.56f+1.24f*t:r==4?5.7f+2.16f*t:9.67f;
                    next[k]=seat+top[k]*v-U(h)+X*(.2f-.061f*r*r)+.112f*r*Z;
                }
                for(int k=0;k<32;k++){
                    int f=(k+1)%32;
                    var tint=Wash(colors[r-1],colors[r],.24f+.33f*Roll(8.9f*k+r));
                    if(r==5)a.Tri(ring[k],next[k],ring[f],tint);
                    else a.WashQuad(ring[k],next[k],next[f],ring[f],tint,colors[r],tint,colors[r-1]);
                }
                var temp=ring;ring=next;next=temp;
            }
            for(int k=1;k<32;k+=3){
                var p=seat+top[k]-U(.51f);
                var d=top[k].normalized;
                var side=Vector3.Cross(Y,d);
                a.Rock(p+d*.48f-U(.46f),P(1.14f,1.018f,1.22f),Moss,k+5);
                for(int j=0;j<3;j++){
                    var root=p+d*.46f+side*((j-1)*.237f);
                    var last=root;
                    for(int t=0;t<5;t++){
                        var q=root+(.36f+.12f*Sin(j+t))*d-U((t+1)*(.36f+.094f*j));
                        a.Rod(last,q,.026f,.022f,Pine,4);
                        var blade=.222f*side*((j+t)%2==1?1:-1)+d*.17f;
                        a.Sail(last,q+blade,q-U(.21f),q+blade*.27f,Wash(Pine,Moss,Roll(j+t*5.37f)),0,.064f,.062f,.012f);
                        last=q;
                    }
                }
            }
            for(int sign=-1;sign<=1;sign+=2){
                var start=P(-13.5f+sign*2.41f,Neck-.49f,74.47f);
                var end=start+Z*7.88f;
                a.Beam(start,end,.29f,.43f,Teal);
                for(int k=0;k<3;k++){
                    var u=start+Z*(.335f+k*3.52f);
                    a.Rod(u-U(.273f),u,.176f,.176f,Brass,7);
                    if(k>0)a.Beam(u-U(.18f),end-U(2.715f)+Z*.56f,.229f,.28f,Chestnut);
                }
            }
        }
    }
}