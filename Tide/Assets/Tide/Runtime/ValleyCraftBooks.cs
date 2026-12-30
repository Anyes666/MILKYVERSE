using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    internal static partial class ValleyCraft
    {
        static readonly Color[] Cloth={Teal,Walnut,Red,C("33567a"),Violet,C("756b38"),C("a14e39"),Lagoon};
        static void Furnish(TideArt a)
        {
            // Keep a complete circulation loop, including the rear face of
            // the shelf. The southern section faces the entrance.
            Vector3 B(float x,float y,float z=0)=>P(.34f+x,y,.58f+z);
            a.Block(B(0,.974f),P(1.91f,1.952f,.567f));
            for(int side=-1;side<=1;side+=2){
                float x=.868f*side;
                a.Box(B(x,.965f),P(.095f,1.913f,.478f),Cedar);
                a.Box(B(x,.147f),P(.151f,.266f,.511f),Walnut);
                a.Box(B(x,.258f),P(.154f,.039f,.515f),Maple);
                for(int d=-1;d<=1;d+=2){
                    a.Rod(B(x,.215f,d*.226f),B(x,1.84f,d*.226f),.049f,.035f,Maple,7);
                    a.Rod(B(x,1.82f,d*.226f),B(x,1.90f,d*.226f),.055f,.061f,Gold,8);
                }
            }
            for(int j=-4;j<=4;j++){
                a.Box(B(.179f*j,.947f,.203f),P(.178f,1.815f,.043f),j%3==0?Walnut:Bark);
            }
            for(int s=-1;s<=1;s+=2){
                a.Beam(B(s*.84f,.24f,.253f),B(-s*.84f,1.81f,.253f),.053f,.064f,Maple);
                for(int k=0;k<3;k++){
                    var hook=B(.50f*s,.478f+k*.467f,.235f);
                    a.Rod(hook,hook+P(0,0,.05f),.026f,.029f,Gold,7);
                }
            }
            for(int row=0;row<=4;row++){
                float y=.147f+.429f*row;
                a.Box(B(0,y-.033f),P(1.81f,.066f,.488f),Walnut);
                a.Box(B(0,y-.019f,-.249f),P(1.754f,.027f,.025f),Maple);
                if(row==4)break;
                a.Box(B((row%2==0?.41f:-.41f),y+.182f),P(.041f,.364f,.39f),Cedar);
                for(int column=0;column<12;column++){
                    int key=column+row*17;
                    bool left=row%2!=0;
                    if((column==2&&left)||(column==9&&!left))continue;
                    float x=-.746f+column*.136f;
                    float height=.269f+.082f*Sin(key*1.962f);
                    float width=.082f+.035f*Cos(key*2.77f);
                    bool proud=(column==4&&row==2)||(column==7&&row==3);
                    float z=proud?-.341f:-.199f+.027f*Cos(key*3.99f);
                    Volume(a,B(x,y,z),width,height,.282f+.036f*Sin(key*7.87f),key,proud);
                }
            }
            a.Box(B(0,1.903f),P(1.94f,.089f,.56f),Cedar);
            a.Box(B(0,1.956f),P(1.983f,.041f,.591f),Maple);
            a.Box(B(0,1.874f,-.289f),P(.331f,.087f,.032f),Teal);
            for(int k=-1;k<=1;k++)
                a.Cube(B(k*.094f,1.88f,-.31f),P(.042f,.042f,.015f),Quaternion.Euler(0,0,45),Gold);
            for(int k=-2;k<=2;k++){
                var p=B(.541f,(k%2==0?2.043f:2.117f),k*.068f);
                a.Rod(p-P(.247f,.01f,0),p+P(.16f,0,0),.039f,.037f,Paper,9);
                a.Rod(p-P(.075f,.006f,0),p-P(.03f,.005f,0),.042f,.042f,Red,9);
            }
            // A second window lights the open manuscript. Place the desk
            // along the western face so the lifting sash has a clear stance.
            var desk=P(-2.287f,0,.073f);
            a.Block(desk+U(.426f),P(.69f,.86f,1.496f));
            for(int i=-1;i<=1;i+=2){
                for(int j=-1;j<=1;j+=2){
                    var leg=desk+P(i*.248f,0,j*.631f);
                    a.Rod(leg,leg+U(.72f),.048f,.072f,Cedar,8);
                    a.Rod(leg+U(.082f),leg+U(.157f),.077f,.062f,Maple,8);
                    a.Rod(leg+U(.524f),leg+U(.621f),.066f,.08f,Teal,8);
                }
                a.Box(desk+P(0,.684f,i*.338f),P(.521f,.172f,.647f),Walnut);
                a.Box(desk+P(.272f,.684f,i*.338f),P(.046f,.131f,.604f),Maple);
                var knob=desk+P(.302f,.684f,i*.338f);
                a.Rod(knob,knob+P(.041f,0,0),.022f,.036f,Gold,8);
            }
            a.Box(desk+U(.793f),P(.633f,.071f,1.491f),Cedar);
            a.Box(desk+U(.835f),P(.68f,.031f,1.535f),Maple);
            for(int k=0;k<5;k++){
                float z=.572f+.04f*Sin(4*k);
                a.Beam(desk+P(.279f,.853f,z),desk+P(.332f,.853f,z+.011f*k),.005f,.004f,Caramel);
            }
            Ledger(a,desk+P(.02f,.851f,-.077f));
            var jar=desk+P(-.081f,.854f,.504f);
            a.Rod(jar,jar+U(.135f),.087f,.093f,Teal,9);
            a.Rod(jar+U(.133f),jar+U(.161f),.088f,.069f,Gold,9);
            for(int j=-1;j<=1;j++){
                var v=jar+P(.056f-.041f*j,.383f,.119f*j);
                a.Rod(jar+U(.073f),v,.009f,.013f,Walnut,5);
                a.Rod(v,v+U(.057f),.016f,.001f,j==0?Ink:Paper,5);
            }
            // The braid runs around the rug, below the player's contact plane.
            var center=P(-.067f,.005f,-1.497f);
            for(int k=0;k<32;k++){
                Vector3 Rim(float r,float id)=>center+P(1.07f*r*Cos(PI*id/16),0,.67f*r*Sin(PI*id/16));
                a.Tri(center,Rim(.786f,k+1),Rim(.786f,k),Teal);
                void Band(float r,float s,Color c)=>a.Quad(Rim(r,k),Rim(r,k+1),Rim(s,k+1),Rim(s,k),c);
                Band(.786f,.820f,Caramel);
                Band(.820f,.945f,k%4==1?Lagoon:Teal);
                Band(.945f,.974f,Gold);
                Band(.974f,1f,Bark);
            }
        }

        static void Volume(TideArt a,Vector3 p,float width,float h,float length,int key,bool proud)
        {
            // The origin lies at the foot of the rounded leather spine.
            Color leather=Cloth[key%Cloth.Length];
            Vector3 V(float x,float y,float z)=>p+P(x,y,z);
            float r=width*.5f;
            a.Box(V(0,h*.5f,length*.53f),P(width-.016f,h-.016f,length-.026f),Paper);
            for(int s=-1;s<=1;s+=2)
                a.Box(V(s*(r-.004f),h*.5f,length*.5f),P(.009f,h,length),leather);
            a.Rod(p,p+U(h),r,r,leather,8);
            a.Box(V(0,h*.586f,-r),P(width*.691f,h*.274f,.006f),key%3==1?Caramel:Bark);
            for(int k=0;k<2;k++){
                float y=k==0?.132f*h:.858f*h;
                a.Rod(p+U(y),p+U(y+.011f),r+.002f,r+.002f,key%3==0?Maple:Gold,8);
                a.Box(V(0,(.57f+.06f*k)*h,-r-.004f),P(width*(.46f-.106f*k),.006f,.003f),Paper);
            }
            if(proud){
                for(int i=0;i<4;i++){
                    float x=width*(.37f-i*.202f);
                    a.Box(V(x,h-.007f,length*.58f),P(.003f,.003f,length*.77f),Caramel);
                }
                a.Box(V(0,h-.003f,.09f),P(.022f,.01f,.209f),Red);
                a.Box(V(0,h*.903f,-r-.008f),P(.019f,h*.231f,.008f),Red);
            }
        }

        static void Ledger(TideArt a,Vector3 p)
        {
            // Two page blocks rise from the sewn gutter, follow a curved
            // section and roll over the boards at the fore edge.
            for(int side=-1;side<=1;side+=2){
                Vector3 Page(float t,float x,float dy=0)=>p+P(x,.04f+.027f*Sin(PI*t*.86f)+dy,side*(.007f+.303f*t));
                a.Box(p+P(0,.009f,side*.165f),P(.466f,.018f,.323f),Teal);
                for(int k=0;k<10;k++){
                    float u=k*.1f,v=(k+1)*.1f;
                    var l=Page(u,-.216f);var r=Page(u,.216f);
                    var f=Page(v,-.216f);var g=Page(v,.216f);
                    if(side<0)a.Quad(l,r,g,f,Cream);else a.Quad(l,f,g,r,Cream);
                    for(int end=-1;end<=1;end+=2){
                        var m=Page(u,.216f*end);var n=Page(v,.216f*end);
                        Vector3 Down(Vector3 x)=>P(x.x,p.y+.018f,x.z);
                        if(end*side<0)a.Quad(m,n,Down(n),Down(m),Paper);
                        else a.Quad(m,Down(m),Down(n),n,Paper);
                    }
                }
                var edge=Page(1,0);
                a.Box(edge-U(.017f),P(.432f,.034f,.003f),Paper);
                for(int j=0;j<3;j++)a.Box(edge+P(0,-.009f*j-.005f,.002f*side),P(.422f,.002f,.002f),Caramel);
                for(int line=0;line<12;line++){
                    float x=.16f-.029f*line;
                    for(int k=0;k<6;k++){
                        float t=.103f+.131f*k;
                        var m=Page(t,x,.002f);var n=Page(t+.091f+.021f*Sin(k*7+line),x,.002f);
                        if((line+side*3+k)%8!=0)a.Beam(m,n,.005f,.002f,line==0?Red:Walnut);
                    }
                }
            }
            a.Rod(p+P(-.226f,.03f,0),p+P(.226f,.03f,0),.016f,.016f,Cedar,7);
            a.Box(p+P(.052f,.047f,0),P(.482f,.006f,.026f),Red);
            a.Beam(p+P(.291f,.046f,0),p+P(.320f,-.064f,.017f),.025f,.005f,Red);
        }
    }
}
