using UnityEngine;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    // 085 is a pressure service station inside 018, in workshop coordinates.
    // The solid and halo batches, walking surface and barriers all belong to the bay.
    internal static class KeelWalk
    {
        static readonly Vector3 origin=new Vector3(38.65f,2.35f,31);
        static readonly Color ink=C("162c39"),iron=C("244451"),edge=C("507676"),teal=C("177376"),
            jade=C("4dc3ae"),mist=C("a2f3dc"),brass=C("c38948"),gold=C("f3c477"),
            clay=C("b95739"),wood=C("743f37"),halo=C("68d4c859");
        const float Turn=2*Mathf.PI;
        static Vector3 V(float x,float y,float z)=>new Vector3(x,y,z);
        static Vector3 P(float x,float y,float z)=>origin+V(x,y,z);
        static Vector3 X(float x)=>Vector3.right*x;
        static Vector3 Y(float y)=>Vector3.up*y;
        static Vector3 Z(float z)=>Vector3.forward*z;

        internal static void Build(TideArt a)
        {
            Cabinet(a);
            // The wheel and pressure mark rotate on the hub.
            for(int s=-1;s<=1;s+=2)
            {
                Channel(a,s<0?.32f:2.82f,s);
                Sill(a,s);
            }
            Carriage(a,P(.58f,3.59f,2.30f));
        }

        // The blank strip between the entry post and the first hanging tool.
        // The shelf starts at x=.66, so both reservoirs finish below its lip.
        static void Cabinet(TideArt a)
        {
            a.Box(P(.52f,1.37f,3.573f),V(.742f,2.35f,.09f),wood);
            a.Box(P(.52f,1.365f,3.523f),V(.675f,2.28f,.052f),iron);
            a.Box(P(.52f,2.11f,3.494f),V(.572f,.835f,.035f),ink);
            for(int s=-1;s<=1;s+=2)
            {
                var pipe=P(.52f+s*.327f,0,3.473f);
                a.Rod(pipe+Y(.218f),pipe+Y(2.512f),.048f,.048f,teal,10);
                foreach(float h in new[]{.293f,.94f,1.67f,2.463f}){
                    var clip=pipe+Y(h);
                    a.TrialTurn(clip,8,(-.053f,.049f,edge),(-.031f,.061f,brass),
                        (.021f,.061f,brass),(.039f,.052f,gold));
                    a.Box(clip+Z(.054f),V(.106f,.058f,.111f),iron);
                }
                var gauge=P(.52f+s*.141f,1.716f,3.478f);
                float full=s<0?.537f:.356f;
                a.TrialTurn(gauge,14,(0,.114f,ink),(.038f,.119f,edge),(.059f,.116f,brass),
                    (.075f,.09f,mist),(.125f,.088f,jade),(full-.018f,.088f,teal),
                    (full,.088f,mist),(full+.013f,.088f,jade),(.671f,.088f,iron),
                    (.69f,.09f,mist),(.709f,.116f,edge),(.75f,.117f,brass),(.776f,.096f,ink));
                a.Glow(gauge+V(0,full,-.083f),.23f,halo);
                // Two curved reeds, a brass scale, and a broken enamel reflection.
                var basePin=gauge+V(-s*.045f,.082f,-.081f);
                a.TrialCord(basePin,basePin+V(s*.073f,.32f,-.059f),
                    basePin+V(s*.016f,.607f,0),.012f,.009f,ink,9);
                a.Rod(gauge+V(s*.077f,.078f,-.062f),gauge+V(s*.077f,.699f,-.062f),.011f,.011f,brass,5);
                for(int j=1;j<9;j++){
                    var tick=gauge+V(s*.068f,.093f+.063f*j,-.071f);
                    a.Box(tick-X(s*.009f),V(j%3==0?.046f:.023f,.009f,.014f),gold);
                }
                a.Box(gauge+V(-s*.05f,.57f,-.074f),V(.011f,.158f,.009f),mist);
                a.Box(gauge+V(-s*.05f,.456f,-.074f),V(.011f,.026f,.009f),mist);
                var feed=pipe+Y(1.38f);
                a.Rod(feed,feed-X(s*.227f),.037f,.042f,edge,8);
                a.Rod(feed-X(s*.058f),feed-X(s*.105f),.054f,.054f,brass,8);
            }
            // Escape the shelf and its left bracket before rising to the gantry.
            for(int i=0;i<2;i++){
                var foot=P(.193f+i*.12f,2.507f,3.473f);
                var knee=foot+Y(.538f+i*.136f);
                if(i==1)a.TrialCord(foot,foot-Y(.092f),foot-X(.12f)-Y(.092f),.029f,.029f,brass,5);
                a.Rod(foot,knee,.043f,.043f,i==0?teal:edge,8);
                var end=P(.239f+i*.162f,4.13f,2.72f);
                a.TrialCord(knee,knee+V(0,.53f,0),end,.043f,.044f,i==0?teal:edge,10);
                a.Rod(knee-Y(.048f),knee+Y(.033f),.056f,.056f,brass,8);
            }
            for(int j=0;j<4;j++)
            {
                float x=.52f+j*.684f;
                var q=P(x,.557f,3.55f);
                a.Box(q,V(.635f,.691f,.131f),ink);
                a.Box(q-Z(.072f),V(.596f,.645f,.074f),j%2==0?teal:iron);
                a.Box(q+V(0,-.057f,-.115f),V(.496f,.375f,.026f),ink);
                for(int k=-2;k<=2;k++)
                {
                    var blade=q+V(0,k*.065f-.056f,-.128f);
                    a.Box(blade,V(.435f,.039f,.036f),edge);
                    a.Box(blade+V(0,.016f,-.018f),V(.425f,.008f,.012f),j==0?jade:teal);
                }
                var pull=q+V(0,.218f,-.157f);
                a.Rod(pull-X(.12f),pull+X(.12f),.021f,.021f,brass,6);
                for(int s=-1;s<=1;s+=2){
                    a.Box(pull+V(s*.099f,0,.029f),V(.043f,.067f,.078f),wood);
                    a.Box(pull+V(s*.218f,0,.04f),V(.054f,.029f,.025f),s<0?jade:j==1?clay:gold);
                }
            }
            var console=P(.52f,1.028f,3.449f);
            a.Box(console+Z(.023f),V(.512f,.147f,.091f),ink);
            for(int k=-3;k<=3;k++)
                a.Box(console+V(k*.059f,0,-.027f),V(.038f,.076f,.023f),k==3?clay:k>0?edge:mist);
        }

        internal static void Valve(TideArt a,Vector3 p)
        {
            a.Rod(p+Z(.113f),p+Z(.074f),.266f,.259f,ink,24);
            a.Rod(p+Z(.073f),p+Z(.045f),.146f,.103f,teal,16);
            a.Rod(p+Z(.054f),p-Z(.014f),.083f,.072f,brass,10);
            a.TrialHoop(p,X(.207f),Y(.207f),.03f,clay,24);
            a.TrialHoop(p+Z(.006f),X(.235f),Y(.235f),.009f,gold,24);
            for(int i=0;i<6;i++){
                float t=i*Turn/6+.236f;
                var d=V(Mathf.Cos(t),Mathf.Sin(t),0);
                var h=V(-d.y,d.x,0);
                var q=p+d*.209f;
                a.Beam(p+d*.045f,q,.033f,.028f,brass);
                a.Rod(q+Z(.029f),q-Z(.03f),.039f,.032f,wood,8);
                a.Rod(q-Z(.029f),q-Z(.042f),.021f,.017f,gold,6);
                var dot=p+d*.249f+Z(.07f);
                a.Tri(dot+h*.017f,dot-h*.017f,dot-d*.027f,i==1?mist:brass);
            }
            a.Rod(p-Z(.011f),p-Z(.033f),.054f,.044f,iron,6);
            a.Rod(p-Z(.032f),p-Z(.043f),.03f,.025f,mist,8);
            a.Glow(p-Z(.038f),.155f,halo);
        }

        // Two open metal trays run in the gaps between the original copper runs.
        // Interrupted lips expose the suspended pipes, straps and branch lines.
        static void Channel(TideArt a,float x,int side)
        {
            var q=P(x,4.284f,0);
            a.Box(q,V(.445f,.089f,6.32f),ink);
            for(int s=-1;s<=1;s+=2){
                var rail=q+V(.204f*s,-.135f,0);
                a.Box(rail,V(.041f,.227f,6.287f),iron);
                a.Box(rail-Y(.109f),V(.065f,.022f,6.282f),edge);
                var pipe=q+V(.081f*s,-.154f,0);
                a.Rod(pipe-Z(3.14f),pipe+Z(3.14f),.059f,.059f,s==side?teal:brass,8);
                for(int i=-3;i<=3;i++){
                    var sleeve=pipe+Z(i*.97f);
                    a.Rod(sleeve-Z(.039f),sleeve+Z(.039f),.075f,.075f,iron,8);
                }
            }
            for(int i=-3;i<=3;i++){
                var mount=q+Z(i*.97f);
                a.Box(mount+Y(.17f),V(.272f,.271f,.108f),iron);
                a.Box(mount-Y(.263f),V(.492f,.058f,.105f),brass);
                a.Box(mount-Y(.294f),V(.302f,.02f,.061f),ink);
                if(i==3)continue;
                var tray=mount+V(0,-.256f,.408f);
                a.Box(tray,V(.425f,.071f,.484f),iron);
                for(int k=-2;k<=2;k++)
                    a.Box(tray+V(0,-.039f,.074f*k),V(.307f,.012f,.034f),k==0?jade:ink);
            }
            var foot=q+V(0,-.27f,-2.89f);
            for(int j=0;j<3;j++){
                float r=.022f+.004f*j;
                var plug=foot+X(.122f*(j-1));
                var far=plug+Z(1.954f);
                var mid=(plug+far)*.5f+V(side*(.137f+j*.072f),-.771f-.183f*j,0);
                a.TrialCord(plug,mid,far,r,r,j==1?teal:ink,12);
                a.Rod(plug,plug-Y(.092f),.044f,.038f,edge,6);
                a.Rod(far,far-Y(.092f),.044f,.038f,edge,6);
            }
        }

        // Bench crane. An annular guide, two jointed grippers and their return
        // hoses take the laboratory silhouette of 085 above the occupied aisle.
        static void Carriage(TideArt a,Vector3 c)
        {
            a.Box(c+V(-.155f,.376f,0),V(.45f,.174f,.53f),iron);
            a.TrialTurn(c,24,(.063f,.451f,teal),(.084f,.494f,edge),(.116f,.508f,ink),
                (.199f,.505f,iron),(.226f,.478f,brass),(.237f,.404f,wood),
                (.276f,.36f,iron),(.315f,.32f,edge));
            a.TrialHoop(c+Y(.061f),X(.417f),Z(.417f),.021f,mist,28);
            a.TrialHoop(c+Y(.054f),X(.306f),Z(.306f),.022f,brass,24);
            a.Rod(c+Y(.068f),c+Y(.026f),.235f,.214f,ink,20);
            a.Rod(c+Y(.033f),c-Y(.021f),.141f,.114f,jade,16);
            a.Glow(c-Y(.022f),.566f,halo);
            for(int i=0;i<12;i++){
                float t=i*Turn/12;
                var p=c+V(Mathf.Cos(t)*.356f,.067f,Mathf.Sin(t)*.356f);
                a.Rod(p,p-Y(.044f),.028f,.022f,i%3==0?gold:iron,6);
            }
            for(int s=-1;s<=1;s+=2){
                var head=c+V(s*.315f,-.056f,0);
                var elbow=c+V(s*.611f,-.407f,.095f);
                var wrist=c+V(s*.393f,-.629f,.272f);
                a.Box(head+Y(.057f),V(.136f,.197f,.119f),iron);
                a.Beam(head,elbow,.12f,.121f,edge);
                a.Beam(elbow,wrist,.083f,.086f,brass);
                a.Beam(head-Z(.065f),elbow-Z(.065f),.048f,.044f,teal);
                a.Beam(elbow-Z(.055f),wrist-Z(.055f),.028f,.031f,ink);
                foreach(var point in new[]{head,elbow,wrist}){
                    float r=point.y<wrist.y+.02f?.072f:.099f;
                    a.Rod(point+Z(.093f),point-Z(.091f),r,r,iron,10);
                    a.Rod(point-Z(.09f),point-Z(.109f),r*.78f,r*.75f,brass,10);
                    a.Rod(point-Z(.108f),point-Z(.12f),r*.44f,r*.41f,ink,6);
                }
                for(int j=-1;j<=1;j+=2){
                    var jaw=wrist+V(s*j*.081f,-.094f,.089f);
                    a.Beam(wrist,jaw,.034f,.038f,iron);
                    a.Beam(jaw,jaw+V(-s*j*.041f,-.029f,.054f),.029f,.024f,gold);
                }
                var plug=c+V(s*.389f,.155f,-.264f);
                a.TrialCord(plug,c+V(s*.81f,-.158f,-.507f),elbow-Z(.049f),.029f,.026f,ink,10);
                a.TrialCord(elbow+Z(.045f),c+V(s*.573f,-.78f,.025f),wrist,.019f,.019f,teal,8);
                a.TrialCord(c+V(s*.212f,.21f,.323f),c+V(s*.35f,-.417f,.756f),
                    P(.468f+s*.08f,2.499f,3.552f),.024f,.021f,ink,10);
            }
        }

        // Frame the existing two hatches. Leave the compass, original brass
        // lines and drain slots exposed. All tread marks lie at or below y=.056.
        static void Sill(TideArt a,int s)
        {
            var strip=P(1.72f,.047f,s*3.01f);
            a.Box(strip,V(2.512f,.011f,.178f),ink);
            for(int i=-7;i<=7;i++){
                var q=strip+X(.16f*i);
                a.Box(q+Y(.006f),V(.138f,.005f,.135f),i%4==0?teal:iron);
                var v=Z(.052f);
                var k=q+Y(.009f);
                var d=X(.021f);
                a.Quad(k-d-v,k-d+v,k+d+v,k+d-v,i%4==0?mist:edge);
            }
            for(int j=-1;j<=1;j+=2){
                var rail=P(1.72f+j*1.349f,.047f,s*2.457f);
                a.Box(rail,V(.189f,.012f,.841f),iron);
                a.Box(rail+Y(.006f),V(.114f,.005f,.79f),ink);
                for(int k=-2;k<=2;k++){
                    var notch=rail+V(0,.009f,.141f*k);
                    var u=X(.053f);
                    var v=V(.036f,0,.026f);
                    a.Quad(notch-u-v,notch-u+v,notch+u+v,notch+u-v,k==0?mist:brass);
                }
            }
            // Slim backlit toe kick below the tool drawers and instrument wall.
            var railBase=P(1.65f,.119f,s*3.545f);
            a.Box(railBase,V(2.631f,.141f,.101f),iron);
            a.Box(railBase-Z(s*.051f),V(2.54f,.052f,.024f),ink);
            for(int k=-3;k<=3;k++){
                var marker=railBase+V(.35f*k,0,-s*.067f);
                a.Box(marker,V(.239f,.029f,.016f),k%2==0?jade:edge);
                if(k%2==0)a.Glow(marker,.205f,halo);
            }
        }
    }
}
