using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    // Static joinery and food use the same solid and glow cells as the street.
    internal static class OvenCounter
    {
        static readonly Color Oak=C("985232"), Walnut=C("673728"), Edge=C("c78046"), Ink=C("41272b"),
            Brass=C("efb657"), Milk=C("ffe8b7"), Sage=C("49847a"), Mint=C("95c3a3"),
            Crust=C("cb662c"), Honey=C("f39e3f"), Straw=C("ffd485"), Berry=C("c63546"),
            Coal=C("2d2126"), Brick=C("a74b38"), Clay=C("d97a4e"), Ember=C("ff7627");
        static Vector3 V(float x,float y,float z)=>new Vector3(x,y,z);
        static Vector3 U(float y)=>Vector3.up*y;
        static Vector3 X(float x)=>Vector3.right*x;
        static Vector3 Z(float z)=>Vector3.forward*z;

        internal static void Build(TideArt a, Vector3 origin)
        {
            Display(a,origin+V(-2.535f,0,-3.92f));
            Worktop(a,origin+V(-2.535f,0,3.7f));
            Rack(a,origin+V(0,0,-3.92f));
            Hearth(a,origin+Z(3.8f));
            Pantry(a,origin+Z(5.98f));
            for(int i=0;i<4;i++){
                float z=(i-1.5f)*3.8f;
                Daylight(a,origin+Z(z));
                Pendant(a,origin+V(-2.29f,4.05f,z),1.055f);
                if(i!=2)Pendant(a,origin+V(2.19f,4.16f,z),.945f);
            }
        }

        // A swept crescent: tapered tips turn towards the aisle. Pinched
        // cross sections reveal the rolled layers even in a side view.
        static void Crescent(TideArt a,Vector3 p,float scale)
        {
            Vector3 Point(int i,int j){
                float t=(i-6)/6f, theta=t*1.38f, phi=j*PI/3;
                float r=(.018f+.078f*(1-t*t))*(i%2==0?1:.83f);
                return p+scale*V(.142f*(1-Cos(theta))+r*Cos(theta)*Cos(phi)-.038f,
                    .077f-.054f*t*t+r*Sin(phi),.169f*Sin(theta)-r*Sin(theta)*Cos(phi));
            }
            for(int i=0;i<12;i++)
            for(int j=0;j<6;j++){
                var c=j>=3?Crust:i%2==0?Honey:Straw;
                a.WashQuad(Point(i,j),Point(i,j+1),Point(i+1,j+1),Point(i+1,j),
                    Crust,c,c,i%2==0?Honey:Crust);
            }
            for(int j=1;j<5;j++){
                a.Tri(Point(0,0),Point(0,j+1),Point(0,j),Crust);
                a.Tri(Point(12,0),Point(12,j),Point(12,j+1),Crust);
            }
        }

        // The cut marks follow the actual facets on the viewer-facing side.
        static void Loaf(TideArt a,Vector3 root,Vector3 end,float r,Color glaze)
        {
            Vector3 axis=(end-root).normalized;
            Vector3 side=Vector3.Cross(axis,Vector3.left).normalized;
            Vector3 face=Vector3.Cross(side,axis);
            Vector3 Pt(float t,int j,float radius)
                =>Vector3.Lerp(root,end,t)+(face*Cos(j*PI/4)+side*Sin(j*PI/4))*radius;
            for(int j=0;j<8;j++){
                var b=Pt(.13f,j,r);var c=Pt(.13f,j+1,r);
                var d=Pt(.83f,j+1,r);var e=Pt(.83f,j,r);
                var f=Pt(.95f,j+1,.68f*r);var g=Pt(.95f,j,.68f*r);
                a.Tri(root,c,b,Crust);
                a.WashQuad(b,c,d,e,Crust,Crust,glaze,glaze);
                a.WashQuad(e,d,f,g,glaze,glaze,Honey,Honey);
                a.Tri(g,f,end,Honey);
            }
            for(int j=0;j<3;j++){
                float t=.29f+j*.208f;
                Vector3 lo=Pt(t-.049f,0,r+.004f), hi=Pt(t+.049f,0,r+.004f);
                a.Tri(lo,hi,Pt(t-.07f,-1,r+.004f),Straw);
                a.Tri(lo,Pt(t+.07f,1,r+.004f),hi,Milk);
            }
        }

        static void Bun(TideArt a,Vector3 p,int kind)
        {
            if(kind==0){Crescent(a,p,.92f);return;}
            a.Ball(p+U(.077f),V(.158f,.099f,.146f),kind==1?Honey:Crust,8);
            if(kind==1){
                for(int i=-1;i<2;i++)
                    a.Ball(p+V(.064f*i,.17f-.011f*Abs(i),0),V(.018f,.014f,.072f-.014f*Abs(i)),Straw,6);
            }else{
                a.Ball(p+U(.15f),V(.104f,.044f,.105f),Milk,7);
                for(int i=0;i<3;i++)
                    a.Ball(p+V(.047f*Cos(i*2.1f),.199f,.047f*Sin(i*2.1f)),V(.046f,.051f,.043f),Berry,5);
            }
        }

        // A folded tent card with a raised wheat or berry motif. No glyphs.
        static void Card(TideArt a,Vector3 p,int sign,bool fruit)
        {
            Vector3 n=X(sign*.091f);
            var top=p+U(.163f);
            for(int side=-1;side<=1;side+=2)
                a.Beam(p+n*side,top,.244f,.012f,side==1?Milk:Edge);
            var mark=p+n*.57f+U(.09f);
            if(fruit){
                a.Ball(mark,V(.024f,.042f,.043f),Berry,6);
                a.Ball(mark+V(-sign*.019f,.037f,.021f),V(.018f,.013f,.026f),Sage,6);
            }else{
                for(int j=-1;j<=1;j++)
                    a.Ball(mark+Z(.042f*j),V(.021f,.037f-.01f*Abs(j),.026f),Crust,5);
            }
        }

        // Both long sides receive finished panels. Drawers face the window.
        static void CounterBase(TideArt a,Vector3 p,float len,float height)
        {
            a.Box(p+U(.091f),V(1.10f,.15f,len-.1f),Ink);
            a.Box(p+U(.5f*height+.02f),V(1.08f,height-.2f,len-.10f),Walnut);
            a.Box(p+U(.196f),V(1.15f,.067f,len-.05f),Edge);
            a.Box(p+U(height-.11f),V(1.17f,.058f,len-.036f),Ink);
            a.Box(p+U(height-.05f),V(1.22f,.1f,len),Oak);
            a.Box(p+U(height-.012f),V(1.226f,.024f,len+.01f),Edge);
            for(int k=-1;k<=1;k+=2){
                a.Box(p+Z(k*(len*.5f-.047f))+U(height*.55f),V(.88f,height-.43f,.04f),Oak);
                for(int j=0;j<5;j++){
                    var c=p+V(k*.55f,height*.5f+.045f,(j-2)*(len-.12f)/5);
                    float w=(len-.12f)/5-.068f;
                    a.Box(c,V(.042f,height-.41f,w),Oak);
                    a.Box(c+X(k*.024f),V(.014f,height-.50f,w-.108f),Edge);
                    a.Box(c+X(k*.034f),V(.012f,height-.526f,w-.14f),j%2==0?Oak:C("ad613b"));
                    if(k<0){
                        a.Box(c+V(-.052f,.063f,0),V(.042f,.084f,.17f),Walnut);
                        a.Ball(c+V(-.077f,.058f,0),V(.034f,.032f,.056f),Brass,6);
                    }
                }
            }
        }

        static void Display(TideArt a,Vector3 p)
        {
            CounterBase(a,p,4.68f,.79f);
            a.Block(p+U(.807f)-X(.023f),V(1.276f,1.582f,4.69f));
            for(int row=0;row<2;row++){
                var r=p+V(row==0?.252f:-.301f,.79f+row*.33f,0);
                if(row==1)a.Box(r-U(.165f),V(.53f,.33f,4.54f),Walnut);
                a.Box(r+U(.016f),V(.549f,.032f,4.58f),Sage);
                a.Box(r+V(.276f,.023f,0),V(.014f,.018f,4.57f),Brass);
                for(int tray=0;tray<4;tray++){
                    var c=r+V(-.061f,.04f,(tray-1.5f)*1.117f);
                    a.Box(c,V(.407f,.016f,1.079f),Milk);
                    for(int k=-1;k<=1;k+=2)a.Box(c+Z(k*.531f)+U(.02f),V(.408f,.04f,.017f),Edge);
                    int kind=(tray+2*row)%3;
                    for(int j=-1;j<=1;j++)Bun(a,c+V(.009f*j,.008f,j*.344f),kind);
                    Card(a,c+V(.299f,-.008f,0),1,kind==2);
                }
            }
            // Open framework with curved mint ribs. The solid shader has no glass pass.
            for(int j=-1;j<=1;j++){
                var t=p+Z(j*2.30f);
                var start=t+V(.569f,1.19f,0);
                a.Beam(t+V(.569f,.78f,0),start,.043f,.043f,Sage);
                for(int s=1;s<=5;s++){
                    var end=t+V(.193f+.376f*Cos(s*PI/10),1.19f+.376f*Sin(s*PI/10),0);
                    a.Beam(start,end,.046f,.046f,s==4?Mint:Sage);
                    start=end;
                }
                a.Beam(start,t+V(-.544f,1.566f,0),.046f,.046f,Sage);
                a.Box(t+V(-.544f,1.18f,0),V(.044f,.77f,.044f),Sage);
                a.Ball(t+V(.193f,1.566f,0),Vector3.one*.043f,Brass,7);
            }
            foreach(float x in new[]{-.544f,.193f}){
                a.Box(p+V(x,1.57f,0),V(.048f,.043f,4.638f),Sage);
                a.Box(p+V(x+.022f,1.583f,0),V(.01f,.009f,4.64f),Milk);
            }
        }

        static void Basket(TideArt a,Vector3 p,int row,int bay)
        {
            // Willow hoops and slanted stakes behind the folded card.
            a.Box(p+V(.34f,.03f,0),V(.67f,.058f,1.30f),Walnut);
            for(int k=-1;k<=1;k+=2){
                a.Box(p+V(.334f,.103f,k*.639f),V(.665f,.188f,.044f),Edge);
                a.Box(p+V(.334f,.197f,k*.639f),V(.675f,.026f,.051f),Brass);
            }
            a.Box(p+V(.025f,.112f,0),V(.042f,.183f,1.26f),Oak);
            for(int i=0;i<=4;i++)
                a.Box(p+V(-.001f,.047f+i*.037f,0),V(.024f,.024f,1.286f),i%2==0?Brass:Edge);
            for(int i=-5;i<=5;i++){
                float z=i*.11f;
                a.Beam(p+V(-.018f,.029f,z-.022f),p+V(-.018f,.199f,z+.022f),
                    .019f,.021f,i%2==0?Edge:Straw);
            }
            for(int i=0;i<4;i++){
                float t=i-1.5f;
                var root=p+V(.213f,.038f,t*.298f);
                float height=row==2?.875f+.125f*Sin(2*i+bay):.499f+.021f*Cos(i+bay);
                if(row==2||bay!=1)
                    Loaf(a,root,root+V(row==2?.25f:.193f,height,t*.037f),row==2?.109f:.138f,
                        (bay+i)%2==0?Honey:Edge);
                else{
                    Bun(a,root+V(.009f,.103f,0),1);
                    Bun(a,root+V(.25f,.266f,0),1);
                    a.Box(root+V(.246f,.122f,0),V(.24f,.25f,.29f),Oak);
                    a.Box(root+V(0,.047f,0),V(.232f,.099f,.29f),Oak);
                }
            }
            Card(a,p+V(-.137f,0,.20f),-1,false);
        }

        static void Rack(TideArt a,Vector3 p)
        {
            a.Box(p+V(3.57f,.284f,0),V(1.74f,.536f,4.60f),Walnut);
            a.Box(p+V(3.55f,.097f,0),V(1.83f,.162f,4.66f),Ink);
            a.Box(p+V(4.399f,1.725f,0),V(.144f,2.77f,4.61f),Ink);
            a.Box(p+V(4.258f,3.10f,0),V(.463f,.103f,4.69f),Oak);
            a.Box(p+V(4.03f,3.1f,0),V(.024f,.04f,4.65f),Brass);
            var pot=p+V(4.235f,3.152f,-1.78f);
            Pot(a,pot,.162f,Clay,false);
            for(int n=-1;n<=1;n++){
                var root=pot+U(.249f);
                for(int i=1;i<=5;i++){
                    var end=pot+V(-.13f*Min(i,3),.27f-.035f*i*i,n*.18f*Sin(i*.31f));
                    a.Rod(root,end,.016f,.01f,Sage,4);
                    var leaf=end+V(-.071f,-.066f,(i%2==0?1:-1)*.105f);
                    a.Rod(end,leaf,.062f,0,i%2==0?Sage:Mint,6);
                    root=end;
                }
            }
            for(int j=0;j<4;j++){
                var t=p+Z((j-1.5f)*1.498f);
                a.Beam(t+V(2.595f,.141f,0),t+V(3.686f,3.075f,0),.105f,.12f,Oak);
                a.Beam(t+V(2.536f,.173f,0),t+V(3.621f,3.075f,0),.035f,.022f,Edge);
                a.Box(t+V(4.239f,1.704f,0),V(.155f,2.709f,.109f),Oak);
                a.Beam(t+V(3.669f,3.059f,0),t+V(4.32f,3.059f,0),.115f,.125f,Oak);
                a.Ball(t+V(3.66f,3.104f,0),Vector3.one*.083f,Brass,7);
            }
            // Three shallow collision steps follow the raked stiles.
            for(int row=0;row<3;row++){
                float x=2.515f+row*.273f, y=.616f+row*.733f, span=4.419f-x;
                a.Box(p+V(x+span*.5f,y-.066f,0),V(span,.132f,4.66f),Oak);
                a.Box(p+V(x,y-.037f,0),V(.028f,.034f,4.67f),Edge);
                float lo=row==0?.016f:y-.733f;
                float hi=row==2?3.175f:y;
                a.Block(p+V((x+4.45f)*.5f,(lo+hi)*.5f,0),V(4.5f-x,hi-lo,4.69f));
                for(int j=-1;j<=1;j++){
                    Basket(a,p+V(x+.267f,y,j*1.498f),row,j+1);
                    if(row==0)a.Box(p+V(2.697f,.377f,j*1.498f),V(.017f,.24f,1.30f),Oak);
                }
            }
        }

        static void Pot(TideArt a,Vector3 p,float r,Color c,bool lid)
        {
            a.Rod(p,p+U(r*1.14f),r*.76f,r,c,9);
            a.Rod(p+U(r*1.14f),p+U(r*1.48f),r,r*.75f,c,9);
            a.Rod(p+U(r*1.48f),p+U(r*1.58f),r*.84f,r*.87f,Brass,9);
            a.Rod(p+U(r*1.58f),p+U(r*1.625f),r*.72f,r*.72f,lid?Edge:Coal,9);
            if(lid)a.Ball(p+U(r*1.69f),V(.24f,.20f,.24f)*r,Walnut,6);
        }

        static void Flowers(TideArt a,Vector3 p)
        {
            Pot(a,p,.174f,Sage,false);
            for(int i=0;i<9;i++){
                var d=V(Cos(i*2.4f),0,Sin(i*2.4f));
                var tip=p+d*(.098f+.093f*(i%3))+U(.692f-.069f*(i%3)+.055f*Sin(i));
                var root=p+U(.246f);
                a.Rod(root,tip,.012f,.008f,Sage,4);
                var mid=(root+tip)*.5f;
                a.Rod(mid,mid+d*.157f+U(.069f),.043f,0,i%2==0?Mint:Sage,5);
                for(int j=0;j<5;j++){
                    float t=j*2*PI/5;
                    var q=tip+V(.026f*Sin(t),.029f*Cos(t),.033f*Sin(t));
                    a.Ball(q,V(.029f,.026f,.028f),Milk,4);
                }
                a.Ball(tip+V(.019f,.02f,-.012f),Vector3.one*.024f,Honey,5);
            }
        }

        static void Worktop(TideArt a,Vector3 p)
        {
            CounterBase(a,p,4.38f,.972f);
            // A raised drying rack closes the occupied space above the
            // cutting board and kettle. The pass behind the stove stays clear.
            a.Block(p+U(1.002f)-X(.023f),V(1.276f,1.972f,4.39f));
            var hook=p+V(-.05f,1.91f,-.739f);
            for(int s=-1;s<=1;s+=2){
                var leg=hook+Z(1.35f*s);
                a.Rod(leg-U(.947f),leg+U(.113f),.033f,.026f,Walnut,7);
                a.Rod(leg-U(.087f),leg-U(.032f),.042f,.042f,Honey,7);
            }
            a.Rod(hook-Z(1.435f),hook+Z(1.435f),.03f,.03f,Oak,7);
            for(int j=-2;j<=2;j++){
                var start=hook+Z(.422f*j);
                var end=start-U(.126f+.025f*Sin(j));
                a.Rod(start,end,.013f,.014f,Edge,6);
                if(j%2==0){
                    a.Rod(end,end-U(.219f),.021f,.016f,Oak,6);
                    a.Ball(end-U(.244f),V(.029f,.093f,.062f),Edge,7);
                }else{
                    var pot=end-U(.137f);
                    a.Rod(pot-X(.044f),pot+X(.062f),.126f,.111f,j<0?Mint:Clay,11);
                    a.Rod(pot+X(.061f),pot+X(.074f),.108f,.09f,Coal,11);
                }
            }
            var t=p+U(.972f);
            Flowers(a,t+V(-.216f,0,-1.757f));
            // Kettle with a curved handle, lid, neck and spout.
            var kettle=t+V(.168f,0,-1.17f);
            Pot(a,kettle,.201f,Clay,true);
            a.Rod(kettle+V(0,.133f,.136f),kettle+V(0,.287f,.348f),.084f,.039f,Clay,8);
            a.Rod(kettle+V(0,.287f,.348f),kettle+V(0,.30f,.357f),.046f,.043f,Brass,8);
            for(int j=0;j<7;j++){
                Vector3 Grip(int k)=>kettle+V(0,.164f+.118f*Cos(k*PI/7),-.158f-.115f*Sin(k*PI/7));
                a.Rod(Grip(j),Grip(j+1),.021f,.021f,Walnut,5);
            }
            for(int i=0;i<3;i++)
                Pot(a,t+V(-.337f,0,-1.16f+i*.259f),.092f,Milk,false);
            var board=t+V(.061f,.032f,.042f);
            a.Box(board,V(.806f,.064f,1.38f),Straw);
            for(int i=0;i<3;i++)a.Ball(board+V(.143f,.131f,(i-1)*.358f),V(.164f,.109f,.142f),Milk,8);
            var pin=board+V(-.184f,.113f,0);
            a.Rod(pin-Z(.575f),pin+Z(.575f),.035f,.035f,Walnut,8);
            a.Rod(pin-Z(.357f),pin+Z(.357f),.081f,.081f,Oak,10);
            // Rear serving hatch: paired cubbies, a hand-carved wheat sign,
            // and a lower clear strip for passing a tray across the counter.
            var back=t+V(-.384f,0,1.419f);
            a.Block(back+U(.78f),V(.387f,1.56f,1.416f));
            for(int k=-1;k<=1;k+=2)a.Box(back+V(0,.76f,k*.664f),V(.104f,1.52f,.082f),Walnut);
            for(int j=0;j<2;j++){
                a.Box(back+U(.498f+j*.502f),V(.379f,.077f,1.377f),Oak);
                for(int i=-1;i<=1;i++)
                    Pot(a,back+V(0,.537f+j*.502f,i*.42f),.134f,i==0?Clay:Mint,true);
            }
            for(int k=-1;k<=1;k+=2)a.Box(back+V(0,.748f,k*.21f),V(.345f,.455f,.049f),Walnut);
            a.Box(back+U(1.505f),V(.265f,.092f,1.412f),Oak);
            // The sign projects on the aisle side, leaving the cubbies visible from behind.
            var sign=back+V(.161f,1.246f,0);
            a.Box(sign,V(.056f,.585f,.503f),Brass);
            a.Box(sign+X(.034f),V(.022f,.525f,.452f),Ink);
            var stalk=sign+X(.052f);
            a.Box(stalk,V(.016f,.389f,.018f),Edge);
            for(int i=-1;i<=1;i++)
            for(int k=-1;k<=1;k+=2)
                a.Rod(stalk+U(i*.096f),stalk+V(0,.08f+i*.096f,k*.127f),.039f,.006f,Straw,6);
            for(int i=0;i<3;i++)
                Pot(a,t+V(.247f,0,.981f+i*.427f),.15f,i==1?Milk:Sage,true);
        }

        static void Pantry(TideArt a,Vector3 p)
        {
            a.Box(p+V(4.395f,1.38f,0),V(.149f,2.728f,1.57f),Walnut);
            a.Box(p+V(3.914f,.454f,0),V(1.052f,.876f,1.584f),Oak);
            a.Box(p+V(3.914f,.116f,0),V(1.092f,.155f,1.61f),Ink);
            for(int j=-1;j<=1;j++){
                a.Box(p+V(4.003f,1.797f,.749f*j),V(.724f,1.845f,.076f),Walnut);
                if(j!=0){
                    a.Box(p+V(3.379f,.52f,j*.38f),V(.037f,.599f,.683f),Walnut);
                    a.Box(p+V(3.353f,.52f,j*.38f),V(.022f,.517f,.603f),Edge);
                    a.Ball(p+V(3.314f,.657f,j*.145f),Vector3.one*.044f,Brass,6);
                }
            }
            for(int i=0;i<4;i++){
                float y=.924f+i*.607f;
                a.Box(p+V(i==0?3.868f:3.993f,y,0),V(i==0?1.188f:.946f,.086f,1.609f),Edge);
                if(i==3)break;
                for(int k=-1;k<=1;k+=2)
                for(int j=0;j<2;j++){
                    var c=p+V(i==0?3.665f:3.885f,y+.043f,k*(.218f+.313f*j));
                    if(i==1){
                        a.Box(c+U(.202f),V(.255f,.404f,.266f),Milk);
                        a.Box(c+U(.415f),V(.141f,.054f,.246f),Straw);
                        a.Box(c+U(.454f),V(.065f,.041f,.275f),Edge);
                        a.Box(c+U(.219f),V(.261f,.079f,.271f),k>0?Sage:Brick);
                    }else Pot(a,c,.138f,j==0?Sage:Clay,true);
                }
            }
            a.Block(p+V(3.869f,.4915f,0),V(1.19f,.951f,1.61f));
            a.Block(p+V(3.995f,1.867f,0),V(.95f,1.80f,1.61f));
        }

        // Recessed vault with separate inner soffit, radiating bricks and
        // a brighter inner lip. Seen from the aisle, the outward normal is -X.
        static void Arch(TideArt a,Vector3 p)
        {
            const int count=13;
            Vector3 ArchPoint(float theta,float r)=>p+V(0,r*Sin(theta),r*Cos(theta));
            for(int i=0;i<count;i++){
                float t0=i*PI/count,t1=(i+1)*PI/count;
                var l=ArchPoint(t0,.653f);var r=ArchPoint(t1,.653f);
                var b=ArchPoint(t0,.901f);var c=ArchPoint(t1,.901f);
                var left=V(b.x,p.y+1.02f,b.z);var right=V(c.x,p.y+1.02f,c.z);
                // z+ to z- across the crown, then up.
                a.WashQuad(b+X(.11f),left+X(.11f),right+X(.11f),c+X(.11f),Brick,Clay,Clay,Brick);
                a.WashQuad(l,r,r+X(1.28f),l+X(1.28f),Ember,Ember,Coal,Coal);
                a.Quad(l,b,c,r,Walnut);
                var lower=ArchPoint(t0+.015f,.653f);
                var upper=ArchPoint(t1-.015f,.653f);
                var outer=ArchPoint(t0+.015f,.901f);
                var outerEnd=ArchPoint(t1-.015f,.901f);
                var pop=X(i==count/2?-.112f:-.054f);
                var col=i==count/2?Straw:i%2==0?Clay:C("c2603d");
                a.WashQuad(lower+pop,outer+pop,outerEnd+pop,upper+pop,Ember,col,col,Ember);
                a.Quad(lower,lower+pop,upper+pop,upper,Ember);
                a.Quad(outer,outerEnd,outerEnd+pop,outer+pop,col);
                a.Quad(lower,outer,outer+pop,lower+pop,Brick);
                a.Quad(upper,upper+pop,outerEnd+pop,outerEnd,Brick);
                a.Quad(b,c,c+X(.11f),b+X(.11f),Brick);
            }
        }

        static void Hearth(TideArt a,Vector3 p)
        {
            void Box(float x,float y,float z,float dx,float dy,float dz,Color color)
                =>a.Box(p+V(x,y,z),V(dx,dy,dz),color);
            Box(3.75f,.092f,0,1.44f,.152f,2.625f,Walnut);
            Box(4.36f,1.236f,0,.24f,2.272f,2.53f,Coal);
            Box(3.605f,.886f,0,1.73f,.19f,2.607f,Clay);
            Box(3.605f,.968f,0,1.747f,.087f,2.64f,Straw);
            Box(3.703f,1.022f,0,1.073f,.027f,1.29f,Brick);
            for(int k=-1;k<=1;k+=2){
                Box(3.79f,.478f,k*.942f,1.345f,.624f,.652f,Brick);
                Box(3.783f,1.713f,k*1.081f,1.394f,1.455f,.359f,Clay);
                Box(3.683f,1.199f,k*.776f,1.43f,.395f,.251f,Brick);
                for(int j=0;j<2;j++)
                    Box(2.969f,1.109f+j*.189f,k*.776f,.112f,.173f,.245f,j==0?Clay:Edge);
                for(int j=0;j<7;j++){
                    float y=1.111f+j*.20f;
                    Box(3.084f,y,k*1.094f,.04f,.184f,.35f,j%2==0?Brick:Clay);
                    for(int n=0;n<3;n++)
                        Box(3.318f+n*.457f,y,k*1.266f,.442f,.178f,.039f,(j+n)%3==0?Brick:C("bb5a43"));
                }
                Box(3.23f,.642f,k*.918f,.361f,.173f,.615f,Clay);
            }
            Arch(a,p+V(2.97f,1.39f,0));
            // Firebox viewed through a real opening. Logs under the hearth
            // have pale cut ends and a separate bark ring.
            for(int j=0;j<3;j++)
            for(int k=0;k<5-j;k++){
                var c=p+V(3.069f+.066f*Cos(3*k+j),.27f+j*.185f,(k-2+.5f*j)*.218f);
                a.Rod(c,c+X(.928f),.105f,.105f,Walnut,8);
                a.Rod(c-X(.01f),c,.083f,.084f,Edge,8);
                a.Rod(c-X(.016f),c-X(.01f),.032f,.034f,Oak,6);
            }
            a.HearthFire(p+V(3.445f,1.105f,0),Vector3.left,V(1.06f,.66f,.48f));
            a.Rod(p+V(3.136f,1.091f,-.56f),p+V(3.136f,1.091f,.56f),.061f,.068f,Ink,8);
            a.Glow(p+V(3.156f,1.294f,0),.79f,C("ff9e3845"));
            a.Glow(p+V(3.128f,1.213f,.197f),.34f,C("ffd36130"));
            Box(3.764f,2.437f,0,1.449f,.17f,2.58f,Brick);
            Box(3.722f,2.539f,0,1.573f,.102f,2.643f,Edge);
            // Tapered chimney breast into the roof flue at x = 4.04.
            Vector3 Corner(float x,float z,bool top)=>top?p+V(4.04f+x*.415f,3.61f,z*.488f)
                :p+V(3.762f+x*.708f,2.587f,z*1.248f);
            for(int k=-1;k<=1;k+=2){
                a.WashQuad(Corner(k,k,false),Corner(k,-k,false),Corner(k,-k,true),Corner(k,k,true),Clay,Clay,Brick,Brick);
                a.WashQuad(Corner(-k,k,false),Corner(k,k,false),Corner(k,k,true),Corner(-k,k,true),Clay,Clay,Brick,Brick);
            }
            Box(4.04f,4.161f,0,.83f,1.106f,.976f,Brick);
            for(int j=0;j<6;j++)
                Box(4.04f,3.632f+j*.196f,0,.845f,.033f,.986f,Clay);

            a.Block(p+V(3.757f,.4035f,0),V(1.472f,.775f,2.625f));
            a.Block(p+V(3.605f,.901f,0),V(1.747f,.220f,2.64f));
            a.Block(p+V(3.694f,1.801f,0),V(1.602f,1.58f,2.646f));
            a.Block(p+V(3.775f,2.856f,0),V(1.41f,.53f,2.47f));
            a.Block(p+V(3.91f,3.365f,0),V(1.125f,.488f,1.76f));
            a.Block(p+V(4.04f,4.161f,0),V(.845f,1.106f,.986f));
        }

        static void Pendant(TideArt a,Vector3 p,float stem)
        {
            a.Rod(p+U(.272f),p+U(stem),.013f,.013f,Ink,5);
            a.Rod(p+U(.21f),p+U(.333f),.092f,.05f,Walnut,8);
            a.Rod(p+U(.18f),p+U(.246f),.126f,.109f,Brass,10);
            a.Rod(p,p+U(.21f),.324f,.122f,Sage,12);
            a.Rod(p-U(.027f),p,.331f,.326f,Brass,12);
            a.Rod(p-U(.035f),p-U(.027f),.303f,.306f,Milk,12);
            a.Ball(p-U(.042f),V(.109f,.116f,.109f),Milk,8);
            a.Glow(p-U(.113f),.708f,C("ffda7dab"));
        }

        static void Daylight(TideArt a,Vector3 p)
        {
            // A static oblique patch for each four-light window. Each pane
            // tapers towards the arch. Break the light at the wood joints.
            var amber=C("d79a60");var sun=C("ffd58b");var rim=C("c48859");
            Vector3 Pt(float x,float z)=>p+V(x,.023f,z+.16f*(x+1.9f));
            for(int j=0;j<4;j++){
                float z0=(j-2)*.575f+.043f,z1=z0+.49f;
                for(int k=0;k<3;k++){
                    const float board=9.5f/32;
                    float x0=(k-2)*4*board;
                    for(int s=0;s<4;s++){
                        float b=x0+s*board+(s==0?.038f:.004f);
                        float end=x0+(s+1)*board-(s==3?.038f:.004f);
                        var c=s%2==0?sun:C("f4bd78");
                        a.WashQuad(Pt(b,z0),Pt(b,z1),Pt(end,z1),Pt(end,z0),
                            k==0?amber:c,k==0?amber:c,k==2?amber:c,k==2?amber:c);
                    }
                }
                float Arc(float z)=>1.229f+.701f*Sqrt(Max(0,1-z*z/1.3225f));
                for(int i=0;i<3;i++){
                    float l=Lerp(z0,z1,i/3f),r=Lerp(z0,z1,(i+1)/3f);
                    a.WashQuad(Pt(1.229f,l),Pt(1.229f,r),Pt(Arc(r),r),Pt(Arc(l),l),amber,amber,rim,rim);
                }
            }
        }
    }
}
