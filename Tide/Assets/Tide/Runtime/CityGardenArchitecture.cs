using UnityEngine;

namespace Milk.Tide
{
    public static partial class CityGarden
    {
        sealed partial class Garden
        {
            System.Collections.IEnumerable Facades()
            {
                // The five source views remain in the mirror. Here the arches
                // open onto real stonework, a flower lane and the canal.
                CrystalCart();
                yield return null;
                Recess(17,V(-15,High,-7.4f),10,180);
                Recess(91,V(0,-.14f,8.91f),10,180);
                yield return null;
                Recess(83,V(-22.83f,.13f,22),7.8f,-90);
                Recess(34,V(22.83f,.13f,28),7.8f,90);
                yield return null;
                Recess(14,V(-10,.04f,65),10.5f,0);
                yield return null;
                House(V(-34,High,-7.2f),9.8f,7.8f,180,1);
                House(V(-24.6f,High,-6.7f),8.8f,11.5f,180,2);
                House(V(-5.3f,High,-7.4f),9.2f,10.5f,180,0);
                yield return null;
                House(V(4.6f,High,-7),10.4f,7.4f,180,3);
                House(V(14.5f,High,-7.8f),9.2f,9.4f,180,1);
                House(V(24,High,-7.5f),9.4f,8.3f,180,3);
                House(V(34,High,-7.7f),10.4f,13,180,0);

                // A windowed, two-storey conservatory along the canal, with
                // alternating closed and open bays. No facade crosses a quay.
                for(int s=-1;s<=1;s+=2)
                {
                    // Enamel screens face the upper ramps. They hide the
                    // reverse of the lower windows without sealing the arcade.
                    yield return null;
                    a.Box(V(26.37f*s,2.77f,23),V(.14f,7.16f,28),blue);
                    a.Block(V(26.37f*s,2.77f,23),V(.14f,7.16f,28));
                    a.Beam(V(26.37f*s,6.39f,9),V(26.37f*s,6.39f,37),.33f,.23f,honey);
                    for(int j=0;j<5;j++)
                    {
                        Vector3 wall=V(26.46f*s,0,12.3f+5.5f*j);
                        a.Beam(wall,wall+U*6.54f,.16f,.26f,stone);
                        if(j>1) Window(wall-F*2.6f+U*2.58f,2.7f,3.37f,-90*s,j==3);
                        if(j%2==1) Spray(wall+U*6.44f,1.17f,s<0?pink:peach);
                    }
                    float opening=s<0?22:28;
                    float lo=opening-4, hi=opening+4;
                    foreach(var bounds in new[]{new Vector2(9,lo),new Vector2(hi,37)})
                    {
                        yield return null;
                        float length=bounds.y-bounds.x;
                        var wall=V(s*24.52f,3.15f,(bounds.x+bounds.y)*.5f);
                        var size=V(2.5f,6.45f,length);
                        a.Box(wall,size,s>0?shade:slate);
                        a.Block(wall,size);
                        int count=Mathf.Max(1,Mathf.RoundToInt(length/4.4f));
                        for(int i=0;i<count;i++)
                        {
                            var p=V(23.18f*s,.48f,bounds.x+length*(i+.5f)/count);
                            Window(p,2.56f,4.4f,90*s,i%2==0);
                            Spray(p+4.7f*U,.95f,s<0?peach:pink);
                        }
                    }
                    for(int i=0;i<3;i++)
                    {
                        float z=13.85f+9.4f*i;
                        House(V(s*37,3.4f-i*2.18f,z),9.25f,Pick(8,13),90*s,(i+(s>0?2:0))%4);
                        House(V(s*47,.1f,45+14*i),13.8f,Pick(9,14),90*s,(i+(s>0?1:2))%4);
                    }
                    House(V(26*s,0,86),16,11,0,s<0?2:3);
                    House(V(40*s,0,86),11.5f,7.9f,0,s<0?3:0);
                    yield return null;
                    Compass(V(36*s,0,50),8,pearl,shade);
                    Compass(V(35*s,0,74),7.6f,slate,stone);
                    Vector3 gate=V(s*27,0,61.8f);
                    for(int i=0;i<=2;i++)
                    {
                        Vector3 pt=gate+R*(8.7f*i*s);
                        Column(pt,7.55f,.54f,chalk);
                        a.Block(pt+3.8f*U,V(1.16f,7.6f,1.16f));
                        if(i>0) Vault(pt,pt-R*(8.7f*s),7.8f,3.8f,stone,false);
                        Star(pt+U*7.6f,1.22f);
                        Spray(pt+5.1f*U,1.5f,s<0?peach:pink);
                    }
                    // A hanging trellis opens the first view: only its sides
                    // project onto the line of the bridge and floating flower.
                    yield return null;
                    var corner=V(s*8.4f,High,6.6f);
                    Column(corner,6.15f,.48f,chalk);
                    a.Block(corner+U*3,V(1.02f,6,1.02f));
                    Spray(corner+U*5.7f,2.1f,pink);
                    var ledge=V(s*4.1f,High+6.6f,6.6f);
                    a.Beam(corner+U*5.75f,ledge,.21f,.32f,wood);
                    Garland(corner+U*5.75f,ledge);
                    Pendant(ledge,1.33f);
                    for(int i=0;i<3;i++)
                    {
                        var p=V(s*(8.8f+2.95f*i),High,8.3f);
                        Planter(p,1.05f,i==1?peach:pink);
                    }
                }
                Railing(V(-16,High,8.82f),V(16,High,8.82f),true);
                yield return null;
                Counter(V(-26,High,-5.55f),true);
                Counter(V(14.9f,High,-5.57f),false);
                Counter(V(-21.75f,0,32),true,90);
                House(V(10.4f,0,65.2f),10.6f,8.4f,0,1);
                Railing(V(-15.6f,0,55.87f),V(-2.46f,0,55.87f),false);
                Railing(V(2.46f,0,55.87f),V(5.35f,0,55.87f),false);
                Railing(V(8.8f,0,55.87f),V(15.6f,0,55.87f),false);
                for(int i=-1;i<=1;i+=2)
                {
                    Railing(V(i*3.84f,0,65),V(i*3.84f,0,72),false);
                    Vector3 p=V(i*4.3f,0,67);
                    Column(p,5.8f,.55f,plaster);
                    a.Block(p+3*U,V(1.15f,6,1.15f));
                    Star(p+5.8f*U,1.5f);
                }
                Vault(V(-4.3f,0,67),V(4.3f,0,67),8,2.4f,chalk,false);
            }

            void Counter(Vector3 p,bool books,float yaw=0)
            {
                Vector3 f=Ray(yaw*Mathf.Deg2Rad),h=Vector3.Cross(U,f);
                a.Box(p+.45f*U,V(2.74f,.91f,.68f),wood,yaw);
                a.Block(p+.54f*U,V(2.85f,1.08f,.81f),yaw);
                a.Joinery(p+.92f*U,V(2.91f,.16f,.92f),.081f,honey,Quaternion.Euler(0,yaw,0));
                var basePoint=p+f*.351f;
                var apron=books?tile:Color.Lerp(blue,leaf,.37f);
                for(int j=-1;j<=1;j++)
                {
                    var center=basePoint+.443f*U+j*.881f*h;
                    var edge=h*.379f;
                    var height=U*.285f;
                    a.Quad(center-edge-height,center+edge-height,center+edge+height,center-edge+height,apron);
                    for(int s=-1;s<=1;s+=2)
                    {
                        a.CityTrim(center+s*edge-height,center+s*edge+height,f,.041f,.022f,gold);
                        a.CityTrim(center-edge+s*height,center+edge+s*height,f,.046f,.019f,stone);
                    }
                    a.CityBloom(center+.021f*f,f,.155f,books?honey:peach,.23f,true);
                }
                a.Box(p+.081f*U,V(2.81f,.14f,.736f),ink,yaw);
                a.Rod(p+U-h*1.08f,p+1.09f*U-h*1.08f,.196f,.11f,wood,8);
                Lamp(p+1.32f*U-h*1.08f,.31f);
                if(books)
                {
                    // 093. Layered book boards and an open folio with a
                    // recessed gutter, cream pages and a ribbon over the edge.
                    for(int j=0;j<4;j++)
                    {
                        var cover=j%2==0?tile:ruby;
                        var q=p+U*(1.06f+j*.114f);
                        a.Box(q,V(.65f,.09f,.5f),pearl,yaw+j*5);
                        a.Box(q+.047f*U,V(.69f,.018f,.54f),cover,yaw+j*5);
                        a.Box(q-.047f*U,V(.69f,.018f,.54f),cover,yaw+j*5);
                    }
                    var spine=p+.812f*h+1.035f*U;
                    a.Box(spine-.021f*U,V(.692f,.026f,.514f),wood,yaw);
                    var half=.235f*f;
                    for(int s=-1;s<=1;s+=2)
                    {
                        var crease=spine+s*.156f*h+.073f*U;
                        var edge=spine+s*.329f*h+.037f*U;
                        Panel(spine-half,spine+half,crease+half,crease-half,s>0,plaster);
                        Panel(crease-half,crease+half,edge+half,edge-half,s>0,pearl);
                        var low=spine-.009f*U;
                        var corner=low+s*.329f*h;
                        Panel(corner-half,edge-half,edge+half,corner+half,s>0,stone);
                        for(int k=-1;k<=1;k+=2)
                        {
                            var inset=k*half;
                            var foot=low+s*.156f*h;
                            Panel(low+inset,spine+inset,crease+inset,foot+inset,s*k<0,pearl);
                            Panel(foot+inset,crease+inset,edge+inset,corner+inset,s*k<0,stone);
                        }
                        for(int j=-2;j<=2;j++)
                        {
                            var row=j*.065f*f+.004f*U;
                            var start=Vector3.Lerp(spine,crease,.25f)+row;
                            var mid=crease+row;
                            var end=Vector3.Lerp(crease,edge,j==2?.27f:.75f)+row;
                            var nib=f*.005f;
                            Panel(start-nib,start+nib,mid+nib,mid-nib,s>0,shade);
                            Panel(mid-nib,mid+nib,end+nib,end-nib,s>0,shade);
                        }
                    }
                    a.Beam(spine-.16f*f+.014f*U,spine+.26f*f+.014f*U,.042f,.009f,ruby);
                    a.Beam(spine+.26f*f+.014f*U,spine+.345f*f-.028f*U,.042f,.009f,ruby);
                }
                else
                {
                    for(int j=0;j<4;j++)
                    {
                        var q=p+U+(.41f*j-.36f)*h;
                        a.Rod(q,q+.29f*U,.091f,.16f,j%2==0?pink:glass,6);
                        var bud=q+U*(.44f+.08f*Mathf.Sin(j*2.1f));
                        a.Rod(q+.28f*U,bud,.021f,.016f,leaf,4);
                        a.CityLeaf(q+.29f*U,bud-.15f*h,.06f*(h+U),.065f*f,jade,true);
                        a.CityBloom(bud,(f+.67f*U).normalized,.171f,j%2==0?light:pink,j,true);
                    }
                }
            }

            // 027. Short, branching runners grow down from the cornice.
            // Segment lengths differ so that the large lights remain clear.
            void Runner(Vector3 top,Vector3 side,Vector3 face,float length,float phase,bool flowering)
            {
                var root=top;
                int count=Mathf.Clamp(Mathf.CeilToInt(length*3.75f),3,10);
                for(int j=1;j<=count;j++)
                {
                    float t=j/(float)count;
                    var tip=top-length*t*U+.105f*side*(Mathf.Sin(t*5+phase)-Mathf.Sin(phase))
                        +face*(t*.064f+.072f*Mathf.Sin(3*t));
                    var width=side*(.024f-.012f*t);
                    a.Sail(root-width,root+width,tip+width,tip-width,leaf,0,0,0,0);
                    for(int s=-1;s<=1;s+=2)
                    {
                        float size=(1.24f-.54f*t)*(.87f+.24f*Mathf.Cos(j*3.6f+phase+s));
                        var basePoint=Vector3.Lerp(root,tip,s<0?.11f:.57f);
                        var end=basePoint+size*(s*.225f*side-.267f*U+(.068f+.063f*Mathf.Sin(phase+j))*face);
                        var axis=(side+s*.73f*U)*size*.107f;
                        var tint=(j+s)%3==0?Color.Lerp(jade,honey,.28f):j%2==0?leaf:jade;
                        a.CityLeaf(basePoint,end,axis,face*size*.084f,tint,j%3==1||(!flowering&&s>0));
                    }
                    if(flowering&&j%2!=0)
                        a.CityBloom(tip+.038f*face,(face+.4f*Mathf.Sin(j+phase)*side-.28f*U).normalized,
                            .184f-.06f*t,j%4==1?pink:peach,phase+j,j%4==1);
                    root=tip;
                }
            }

            void WindowCourt(Vector3 end,Vector3 h,Vector3 f,bool ivy)
            {
                var foot=end-.13f*U;
                var edge=ivy?wood:tile;
                var top=foot+4.83f*U-.395f*f;
                a.Beam(top-3.87f*h,top+3.87f*h,.48f,.18f,edge);
                a.Beam(foot-3.86f*h-.19f*f+.17f*U,foot+3.86f*h-.19f*f+.17f*U,.23f,.34f,edge);
                for(int s=-1;s<=1;s+=2)
                {
                    var side=foot+s*3.79f*h;
                    var longEdge=side-f*3.13f;
                    a.Beam(side+.36f*U,longEdge+.36f*U,.16f,.12f,gold);
                    a.Beam(side+4.67f*U,longEdge+4.67f*U,.21f,.22f,edge);
                    for(int j=0;j<4;j++)
                    {
                        var basePoint=side-f*(.24f+.83f*j);
                        a.Beam(basePoint+.36f*U,basePoint+4.67f*U,.094f,.09f,edge);
                        if(j==3)continue;
                        var center=basePoint-.41f*f+1.95f*U-.071f*s*h;
                        var right=Vector3.Cross(U,h*s);
                        for(int k=0;k<4;k++)
                        {
                            float t=Turn*k/4;
                            var a0=right*.312f*Mathf.Cos(t)+U*.78f*Mathf.Sin(t);
                            var a1=-right*.312f*Mathf.Sin(t)+U*.78f*Mathf.Cos(t);
                            var n=-h*s;
                            // The wrought leaves and copper drop sit on an
                            // indigo field inside the two crossing fillets.
                            a.Tri(center-.009f*n,center+a1-.009f*n,center+a0-.009f*n,k%2==0?tile:Color.Lerp(tile,ink,.52f));
                            var join=(a1-a0)*.027f;
                            a.CityTrim(center+a0-join,center+a1+join,n,.066f,.045f,ivy?stone:honey);
                        }
                        var normal=-s*h;
                        var drop=center+.026f*normal;
                        a.CityBloom(drop,normal,.219f,ivy?peach:glass,.312f*j,true);
                        for(int k=-1;k<=1;k+=2)
                        {
                            var stem=drop+k*.23f*U;
                            a.CityLeaf(stem,stem+k*.315f*U,right*.096f,.083f*normal,ivy?jade:honey,true);
                        }
                    }
                    if(ivy)
                    {
                        Runner(top+s*1.22f*h-.42f*f,h,-f,s>0?2.85f:2.36f,s,false);
                        Runner(top+s*1.43f*h-.27f*f,h,-f,s>0?1.23f:1.97f,2+s,false);
                        Runner(top+s*3.29f*h,h,-f,2.09f-.46f*s,4+s,false);
                        Runner(top+s*.72f*h,h,-f,1.05f+.31f*s,6+s,false);
                        Runner(side+4.68f*U-1.5f*f,f,-s*h,2.38f+.36f*s,4+s,false);
                        Runner(side+4.68f*U-1.81f*f,f,-s*h,1.36f-.31f*s,2+s,false);
                    }
                }
                // Inlaid tile along both edges; the existing floor owns all
                // walking and prevents changes to thresholds or camera stops.
                for(int j=-4;j<=4;j++)
                {
                    var tc=foot+h*(j*.801f)+.009f*U-1.31f*f;
                    var x=h*.388f;
                    var z=f*.906f;
                    a.Quad(tc-x-z,tc-x+z,tc+x+z,tc+x-z,j%2==0?poolTile:ivy?pearl:slate);
                    var center=tc+.01f*U-.67f*f;
                    a.Quad(center-x*.57f,center+.18f*f,center+x*.57f,center-.18f*f,ivy?gold:glass);
                }
            }

            // 034. The small lantern has its own shallow cupola and narrow
            // capitals. A full roof profile would penetrate the vault above.
            void LanternTemple(Vector3 basePoint)
            {
                a.Rod(basePoint,basePoint+U*.42f,.97f,.88f,tile,16);
                Band(basePoint+.048f*U,.966f,.983f,.065f,gold,16);
                Band(basePoint+.316f*U,.91f,.906f,.058f,glass,16);
                a.Rod(basePoint+U*.42f,basePoint+U*.51f,.89f,.93f,gold,16);
                var eave=basePoint+1.66f*U;
                a.Rod(eave,eave+.12f*U,.91f,.93f,honey,16);
                Band(eave+.12f*U,.93f,.938f,.23f,tile,16);
                Band(eave+.35f*U,.938f,.995f,.088f,gold,16);
                Band(eave+.438f*U,.995f,.926f,.047f,light,16);
                Band(eave+.485f*U,.926f,.805f,.317f,chalk,16);
                Band(eave+.802f*U,.805f,.535f,.227f,pearl,16);
                Band(eave+1.029f*U,.535f,.107f,.106f,chalk,16);
                a.Rod(eave+1.1f*U,eave+1.38f*U,.14f,.076f,gold,8);
                Star(eave+1.37f*U,.42f);
                for(int i=0;i<8;i++)
                {
                    var f=Ray(Turn*(i+.5f)/8);
                    var p=basePoint+.67f*f+.51f*U;
                    a.Rod(p,p+.108f*U,.137f,.118f,tile,8);
                    Band(p+.108f*U,.118f,.078f,.067f,honey,8);
                    Band(p+.175f*U,.078f,.061f,.783f,stone,8);
                    Band(p+.958f*U,.061f,.126f,.119f,gold,8);
                    Band(p+1.077f*U,.126f,.126f,.073f,tile,8);
                    var foot=eave+.952f*f+.239f*U;
                    var side=Vector3.Cross(U,f);
                    var delta=side*.34f;
                    for(int s=-1;s<=1;s+=2)
                    {
                        var wing=foot+s*delta-.072f*f;
                        var end=wing+s*.012f*side;
                        a.CityTrim(end,foot+.1f*U-.009f*s*side,f,.034f,.015f,gold);
                        a.CityTrim(end,foot-.1f*U-.009f*s*side,f,.034f,.015f,gold);
                    }
                    var first=eave+.473f*U+.945f*f;
                    var second=eave+.811f*U+.816f*f;
                    var third=eave+1.043f*U+.548f*f;
                    a.Beam(first,second,.056f,.041f,honey);
                    a.Beam(second,third,.056f,.041f,gold);
                    a.Beam(third,eave+1.155f*U+.103f*f,.056f,.041f,gold);
                }
                a.Rod(basePoint+.51f*U,basePoint+.93f*U,.144f,.067f,wood,8);
                Lamp(basePoint+U*1.07f,.21f);
            }

            void Recess(int id,Vector3 p,float width,float yaw)
            {
                Vector3 f=Ray(yaw*Mathf.Deg2Rad), h=Vector3.Cross(U,f);
                float height=width*.625f;
                bool lower=id==83||id==34;
                float depth=lower?3.36f:4.5f;
                if(lower){
                    a.Floor(p+f*2.28f-.13f*U,new Vector2(width,2.24f),.62f,poolTile,yaw);
                    Vector3 end=p+f*depth;
                    a.Box(end+U*3,V(width,6.4f,.2f),id==83?slate:blue,yaw);
                    a.Block(end+U*3,V(width,6.4f,.2f),yaw);
                    for(int j=-1;j<=1;j++){
                        Vector3 q=end+h*(j*2.45f)-f*.18f;
                        Window(q+.62f*U,1.85f,3.53f,yaw,id==83,true);
                        if(j==0)continue;
                        q-=h*(j*1.22f); // mullion between panes, clear the view through both windows
                        var root=q-f*.48f-.13f*U;
                        Column(root,5.09f,.26f,plaster);
                        a.Rod(root+.504f*U,root+.562f*U,.285f,.273f,stone,8);
                        a.Rod(root+.563f*U,root+.605f*U,.275f,.267f,honey,8);
                        a.Rod(root+2.962f*U,root+3.025f*U,.246f,.249f,gold,8);
                        for(int k=0;k<8;k++)
                        {
                            var rib=Ray(Turn*k/8);
                            a.CityTrim(root+.235f*rib+.591f*U,root+.205f*rib+2.974f*U,
                                rib,.055f,.026f,stone);
                        }
                        a.Block(q-f*.48f+U*2.4f,V(.55f,4.9f,.55f));
                    }
                    WindowCourt(end,h,f,id==83);
                    var axis=p+f*1.62f;
                    if(id==83){
                        // Paired stone ribs run from the quay to the tall
                        // windows, with hanging ivy above head height.
                        foreach(int s in new[]{-1,1}){
                            var rib=axis+h*s*2.48f;
                            Vault(rib-f*1.63f,rib+f*1.16f,4.86f,1.42f,stone,false);
                            for(int j=0;j<5;j++)
                            {
                                var stem=rib+U*(4.69f-.071f*(j-2)*(j-2))+f*(j*.45f-1.16f);
                                Runner(stem,h,-f,.58f+.38f*((j+s+3)%3),j+.4f*s,false);
                            }
                        }
                    }else{
                        // 034: a small gilt rotunda on a wet, tiled plinth.
                        var basePoint=axis-U*.13f;
                        LanternTemple(basePoint);
                        a.Block(basePoint+U*1.21f,V(1.78f,2.42f,1.78f));
                    }
                }
                if(id!=91&&id!=17)
                    a.Box(p+f*(depth*.5f)+(height+.11f)*U,V(width,.2f,depth),stone,yaw);
                for(int s=-1;s<=1;s+=2)
                {
                    Vector3 foot=p+h*s*(width*.5f);
                    if(id!=91&&id!=17){
                        var wall=foot+f*(depth*.5f)+.5f*height*U;
                        a.Box(wall,V(.17f,height,depth),shadow,yaw);
                        a.Block(wall,V(.17f,height,depth),yaw);
                    }
                    Column(foot,height,.34f,chalk);
                    a.Block(foot+.5f*height*U,V(.76f,height,.76f));
                    var bracket=foot+U*(height-.57f)-f*.48f;
                    a.Beam(bracket,bracket+.55f*f,.1f,.1f,wood);
                    Pendant(bracket,.96f);
                    Spray(foot+U*height,1.05f,pink);
                }
                Vault(p-h*width*.49f,p+h*width*.49f,height,height*.27f,plaster,true);
                a.Block(p+height*U,V(width,.48f,.47f),yaw);
                a.Beam(p-.53f*width*h+height*U,p+.53f*width*h+height*U,.83f,.32f,tile);
                if(id==14)
                    Cupola(p+U*(height+.21f)+f*2.54f,2.91f,blue);
            }

            // 027 and 092. Four tall lights, a transom, a faceted fanlight
            // and a raised flower in the central leadwork. Keep the warm and
            // cool wings legible through their different glass and woodwork.
            void Window(Vector3 p,float width,float height,float yaw,bool warm,bool cloister=false)
            {
                Vector3 f=Ray(yaw*Mathf.Deg2Rad),h=Vector3.Cross(U,f),n=-f;
                var origin=p+n*.071f;
                float bar=height*.67f;
                Vector3 step=h*width*.25f,baseLeft=origin-step*2;
                Color lead=warm?Color.Lerp(wood,ink,.59f):tile;
                Color edge=warm?Color.Lerp(gold,orange,.41f):blue;
                Color sky=warm?light:mint;
                Color deep=warm?Color.Lerp(ruby,orange,.61f):Color.Lerp(tile,blue,.43f);
                Color inner=warm?Color.Lerp(honey,pearl,.27f):glass;
                var spring=origin+bar*U;
                for(int i=0;i<4;i++)
                {
                    bool outer=i==0||i==3;
                    var low=baseLeft+step*i;
                    var high=low+bar*U;
                    float top1=(height-bar)*Mathf.Sin(i*Mathf.PI*.25f);
                    float top2=(height-bar)*Mathf.Sin((i+1)*Mathf.PI*.25f);
                    var t1=high+top1*U;
                    var t2=high+step+top2*U;
                    Vector3 divider=low+bar*.31f*U;
                    a.CityGlass(low,step,bar,n,outer?deep:inner,outer?edge:sky,outer?inner:Color.Lerp(sky,plaster,.63f));
                    if(i==0)a.Tri(high,t2,high+step,edge);
                    else if(i==3)a.Tri(high,t1,high+step,edge);
                    else a.Quad(high,t1,t2,high+step,inner);
                    // Side reveals close the gap from the projected glass to plaster.
                    a.Quad(t1,t1+.224f*f,t2+.224f*f,t2,stone);
                    a.CityTrim(t1-.024f*h,t2+.024f*h,n,.163f,.092f,pearl);
                    if(i!=0)a.CityTrim(low,t1,n,.065f,.048f,lead);
                    if(cloister)
                    {
                        var mid=divider+.5f*step+n*.009f;
                        var peak=mid+.27f*U;
                        var wing=step*.43f;
                        a.Tri(mid-wing,peak,mid,outer?sky:edge);
                        a.Tri(mid,peak,mid+wing,outer?inner:deep);
                        a.Tri(mid-wing,mid,mid-.22f*U,inner);
                        a.Tri(mid,mid+wing,mid-.22f*U,edge);
                    }
                }
                for(int i=-1;i<=1;i+=2)
                {
                    var post=origin+step*(2*i);
                    Panel(post,post+.224f*f,post+.224f*f+bar*U,post+bar*U,i<0,stone);
                    a.CityTrim(post,post+U*(bar+.05f),n,.165f,.091f,plaster);
                }
                for(int i=0;i<3;i++)
                {
                    var across=origin+U*bar*(i==2?1:i==0?.31f:.67f)+n*.014f;
                    a.CityTrim(across-2*step,across+2*step,n,i==2?.091f:.054f,.052f,lead);
                }
                a.Box(p,V(width+.25f,.17f,.54f),pearl,yaw);
                a.Box(p-.13f*U,V(width+.13f,.098f,.39f),warm?gold:tile,yaw);
                var center=spring+n*.083f;
                var previous=center-step;
                for(int i=0;i<4;i++)
                {
                    float angle=Turn*(i+1)/4;
                    var next=center+width*.25f*(-h*Mathf.Cos(angle)+U*Mathf.Sin(angle));
                    a.Tri(center,previous,next,i%2==0?deep:edge);
                    var extension=(next-previous)*.032f;
                    a.CityTrim(previous-extension,next+extension,n,.063f,.044f,honey);
                    previous=next;
                }
                a.Glow(center+n*.075f,.48f,warm?honey:mint);
                if(cloister)
                {
                    a.CityBloom(center+n*.046f,n,.268f,warm?peach:mint,.3f,true);
                    a.CityTrim(origin-U*.246f-2*step,origin-U*.246f+2*step,n,.08f,.05f,stone);
                    for(int s=-1;s<=1;s+=2)
                    {
                        var foot=origin+1.58f*s*step;
                        a.Beam(foot-.53f*U-.06f*n,foot-.097f*U+.158f*n,.12f,.15f,stone);
                    }
                }
                a.Rod(p+U*height,p+U*(height+.255f),.107f,0,gold,5);
            }

            void House(Vector3 p,float width,float height,float yaw,int style)
            {
                Vector3 f=Ray(yaw*Mathf.Deg2Rad), h=Vector3.Cross(U,f);
                Color wall=style==0?plaster:style==1?pearl:style==2?blue:peach;
                Color roof=style==0?tile:style==1?orange:style==2?shadow:blue;
                float depth=6.6f;
                Vector3 mid=p+f*depth*.5f;
                Vector3 body=mid+U*(height*.5f-2.5f);
                Vector3 size=V(width,height+5,depth);
                a.Box(body,size,wall,yaw);
                a.Block(body,size,yaw);
                a.Box(p+.32f*U,V(width,.64f,.46f),stone,yaw);
                a.Box(p+.69f*U,V(width,.09f,.44f),gold,yaw);
                a.Box(p+U*(height-.25f),V(width,.43f,.52f),wood,yaw);
                a.Box(p+U*(height-.58f),V(width,.18f,.46f),honey,yaw);
                a.Box(mid+U*height,V(width+.87f,.38f,depth+1.34f),roof,yaw);
                Vector3 ridge=mid+U*(height+2.92f);
                for(int s=-1;s<=1;s+=2)
                {
                    Vector3 edge=mid+U*(height+.17f)+f*s*(depth*.5f+.54f);
                    Vector3 span=h*(width*.5f+.46f);
                    Panel(edge-span,ridge-span,ridge+span,edge+span,s==-1,roof);
                    a.Beam(edge-span,edge+span,.19f,.17f,honey);
                    Vector3 end=ridge+s*span;
                    a.Tri(mid+U*height+span*s+f*s*3.8f,mid+U*height+span*s-f*s*3.8f,end,wall);
                    for(int j=0;j<4;j++)
                    {
                        var v=span*((j-1.5f)*.57f);
                        a.Beam(edge+v,ridge+v,.095f,.13f,Color.Lerp(roof,plaster,.32f));
                    }
                    Vector3 post=p+h*s*(width*.5f-.29f);
                    a.Box(post+U*height*.5f,V(.37f,height,.38f),style==1?wood:stone,yaw);
                    Window(p+h*(width*s*.306f)+U*1.11f-.13f*f,Mathf.Min(width*.207f,2.1f),3.1f,yaw,s>0);
                    if(height>=9)
                        Window(p+h*(width*s*.26f)+U*5.61f-.13f*f,1.66f,2.55f,yaw,s<0);
                }
                a.Beam(ridge-h*width*.54f,ridge+h*width*.54f,.2f,.23f,roof);
                var door=p-.17f*f;
                a.Box(door+1.92f*U,V(2.04f,3.84f,.34f),style==2?wood:tile,yaw);
                a.Box(door+1.92f*U-.18f*f,V(.054f,3.79f,.07f),gold,yaw);
                for(int i=-1;i<=1;i+=2)
                {
                    var knob=door+1.48f*U+i*.182f*h-.21f*f;
                    a.Ball(knob,V(.091f,.091f,.091f),honey,5);
                }
                if(p.z<0)
                {
                    DoorJoinery(door-.174f*f,-f,2.04f,3.84f,true,style!=0);
                    for(int i=-1;i<=1;i+=2)
                    {
                        var mount=door+1.48f*i*h+3.18f*U;
                        a.Beam(mount+.21f*f,mount-.43f*f,.097f,.094f,wood);
                        Pendant(mount-.42f*f,.275f);
                    }
                    Runner(door+4.63f*U-1.93f*h-.04f*f,h,-f,1.85f+.13f*style,style,true);
                    Runner(door+4.61f*U+1.77f*h-.06f*f,h,-f,1.45f+.17f*style,style+1,true);
                }
                for(int i=0;i<9;i++)
                {
                    Vector3 left=door+4.62f*U+h*((i-4.5f)*.54f);
                    Vector3 right=left+.54f*h, drop=1.29f*f+.76f*U;
                    Color strip=i%2==0?plaster:style==2?glass:style==0?pink:orange;
                    a.Sail(left,right,right-drop,left-drop,strip,0,0,.07f,.07f);
                    if(p.z<0)
                    {
                        // Scalloped valances and a stitched edge follow the
                        // existing awning. Matching wind weights close seams.
                        for(int j=0;j<3;j++)
                        {
                            var start=left-drop+.18f*j*h;
                            var end=start+.18f*h;
                            var l=start-(j==0?.142f:.267f)*U;
                            var r=end-(j==2?.142f:.267f)*U;
                            a.Sail(start,end,r,l,strip,.07f,.07f,.15f,.15f);
                            a.Sail(l,r,r-.029f*U,l-.029f*U,gold,.15f,.15f,.15f,.15f);
                        }
                    }
                    else a.Sail(left-drop,right-drop,right-drop-.24f*U,left-drop-.24f*U,strip,.07f,.07f,.15f,.15f);
                }
                a.Beam(door+4.6f*U-2.54f*h,door+4.6f*U+2.54f*h,.32f,.17f,wood);
                Spray(door+4.75f*U+1.77f*h-.14f*f,1.54f,pink);
                if(style==1||style==3) Spray(p+(height-.7f)*U-h*width*.32f,2,peach);
                if(style==2) Cupola(ridge,2.62f,blue);
                else Star(ridge,.99f);
            }

            void Cupola(Vector3 p,float r,Color color)
            {
                a.Rod(p,p+.45f*U,r,r*1.12f,gold,12);
                Band(p+.45f*U,r*1.12f,r,1.3f,color,12);
                Band(p+1.75f*U,r,.81f*r,.48f*r,color,12);
                Band(p+U*(1.75f+.48f*r),.81f*r,.12f*r,.5f*r,color,12);
                for(int i=0;i<8;i++)
                {
                    var d=Ray(i*Turn/8)*r;
                    var a0=p+U*.45f+d*1.12f;
                    var a1=p+U*1.75f+d;
                    var a2=p+U*(1.75f+.48f*r)+.81f*d;
                    a.Beam(a0,a1,.12f,.12f,light);
                    a.Beam(a1,a2,.12f,.12f,honey);
                    a.Beam(a2,p+U*(1.75f+r)+d*.12f,.12f,.12f,honey);
                }
                a.Rod(p+U*(1.72f+.96f*r),p+U*(2.45f+r),r*.23f,.11f,gold,8);
                Star(p+U*(2.45f+r),r*.57f);
            }
        }
    }

    public sealed partial class TideArt
    {
        // Ends abut adjacent rails. Each bevel shares the long edge of the
        // crown and rolls its highlights towards the sides in vertex colour.
        internal void CityTrim(Vector3 left,Vector3 right,Vector3 normal,float width,float rise,Color finish)
        {
            var b=At((left+right)*.5f);
            var side=Vector3.Cross(normal,right-left).normalized;
            var edge=side*(.5f*width);
            var offset=rise*normal;
            var rim=edge*.59f;
            var highlight=Color.Lerp(finish,new Color(1,.94f,.82f),.19f);
            var low=FootShade(FootShade(finish));
            var first=b.points.Count;
            for(int i=0;i<2;i++)
            {
                var p=i==0?left:right;
                b.Add(p-edge,-side,low);
                b.Add(p+offset-rim,normal,finish);
                b.Add(p+offset+rim,normal,highlight);
                b.Add(p+edge,side,FootShade(finish));
            }
            for(int i=first;i<first+3;i++)b.Panel(i,i+4,i+5,i+1);
        }

        // A continuous gradient in each light. Framed panes meet along
        // shared rows without an extra glass material.
        internal void CityGlass(Vector3 start,Vector3 step,float height,Vector3 normal,
                                Color bottom,Color middle,Color high)
        {
            var b=At(start+.5f*step);
            var up=Vector3.up*height;
            var warm=Color.Lerp(high,new Color(1,.99f,.92f),.44f);
            int k=b.Add(start,normal,FootShade(bottom));
            b.Add(start+step,normal,bottom);
            b.Add(start+up*.31f,normal,Color.Lerp(bottom,middle,.56f));
            b.Add(start+step+up*.31f,normal,middle);
            b.Add(start+up*.67f,normal,high);
            b.Add(start+step+up*.67f,normal,warm);
            b.Add(start+up,normal,Color.Lerp(high,middle,.46f));
            b.Add(start+step+up,normal,Color.Lerp(high,warm,.57f));
            for(int j=0;j<3;j++,k+=2)b.Panel(k,k+2,k+3,k+1);
        }
    }
}
