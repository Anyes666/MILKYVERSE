using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    internal sealed partial class Isles
    {
        void Mill(Vector3 p,float k,float yaw,bool close)
        {
            var f=-D(yaw);var x=D(yaw+90);var u=U*k;
            if(close) a.Block(p+u*4,V(4.38f,8,4.38f)*k,yaw);
            a.Rod(p,p+u*6.5f,k*2.4f,k*1.66f,paint,16);
            a.Rod(p,p+u*.49f,k*2.55f,k*2.36f,stone,16);
            a.Rod(p+u*4.8f,p+u*5.1f,k*2.13f,k*2.28f,timber,16);
            a.Rod(p+u*5.1f,p+u*5.22f,k*2.32f,k*2.32f,brass,16);
            a.Rod(p+u*6.22f,p+u*6.75f,k*1.84f,k*2.38f,beam,16);
            a.Rod(p+u*6.72f,p+u*7.09f,k*2.45f,k*2.1f,red,16);
            a.Rod(p+u*7.09f,p+u*9.35f,k*2.1f,k*.31f,C("b73b39"),16);
            a.Rod(p+u*9.35f,p+u*10.4f,k*.32f,k*.028f,gold,10);
            for(int j=0;j<10;j++)
            {
                var d=D(yaw+j*36f);
                var wall=p+d*(k*2.08f);
                var pane=wall+u*3.14f;
                a.Box(pane,V(.61f,1.03f,.15f)*k,jade,yaw+j*36f);
                a.Box(pane+d*(k*.085f),V(.44f,.82f,.055f)*k,gold,yaw+j*36f);
                a.Box(pane+d*(k*.122f),V(.05f,.84f,.044f)*k,timber,yaw+j*36f);
                a.Beam(p+d*(k*1.92f)+u*4.18f,p+d*(k*2.33f)+u*4.94f,k*.13f,k*.13f,timber);
                a.Beam(p+u*7.08f+d*(k*2.1f),p+u*9.35f+d*(k*.31f),k*.083f,k*.083f,red);
            }
            var door=p+f*(k*2.32f);
            a.Box(door+u*1.06f,V(1.46f,2.12f,.17f)*k,timber,yaw);
            a.Box(door+u*.98f+f*(k*.11f),V(1.18f,1.96f,.1f)*k,jade,yaw);
            a.Ball(door+u*.96f+f*(k*.195f)+x*(k*.4f),Vector3.one*(.087f*k),gold,6);
            if(close) Inlay(door+.2f*f,1.16f,1.96f,yaw);
            Streamer(p+10.1f*u,k*2.24f,k*.58f,jade);
            var hub=p+u*6.03f+f*(k*2.85f);
            a.Rod(hub-f*(k*1.32f),hub+f*(k*.37f),k*.27f,k*.31f,brass,10);
            a.Ball(hub+f*(k*.39f),Vector3.one*(k*.39f),gold,10);

            var rotor=new GameObject("折纸风磨 · 翼轮");
            rotor.transform.SetParent(w.root,false);
            rotor.transform.localPosition=hub;
            rotor.transform.localRotation=Quaternion.Euler(0,yaw,0)*Quaternion.AngleAxis(27,Z);
            rotor.transform.localScale=Vector3.one*k;
            rotor.AddComponent<IslesGardenRotor>().degreesPerSecond=13f/k;
            var blade=new TideArt(new TideLayout(w.zone,rotor.transform),a);
            for(int j=0;j<4;j++)
            {
                var q=Quaternion.AngleAxis(90*j,Z);
                Vector3 Vane(float h,float width) => q*V(width,h,-.14f*width);
                blade.Beam(Vector3.zero,Vane(4.79f,0),.115f,.135f,timber);
                blade.Beam(Vane(1.09f,.25f),Vane(4.5f,1.04f),.062f,.064f,brass);
                for(int l=0;l<8;l++)
                {
                    float h=1.08f+l*.456f;
                    float b=h*.225f;
                    blade.Sail(Vane(h,.025f),Vane(h,b),Vane(h+.456f,b+.102f),
                        Vane(h+.456f,.025f),l==6||l==1?red:paint,0,0,0,0);
                    blade.Beam(Vane(h,-.08f),Vane(h,b+.04f),.032f,.037f,brass);
                }
            }
            blade.Finish();
        }

        // An open amber lantern ring rises above the sealed lower storeys.
        void Tower(Vector3 p,float k,bool close)
        {
            var u=U*k;
            if(close) a.Block(p+u*4,V(5.1f,8,5.1f)*k);
            a.Rod(p,p+u*1.14f,3.04f*k,2.78f*k,stone,16);
            a.Rod(p+u*1.1f,p+u*7.86f,2.8f*k,2.51f*k,chalk,16);
            a.Rod(p+u*3.68f,p+u*4.23f,2.68f*k,3.1f*k,timber,16);
            a.Rod(p+u*4.22f,p+u*4.33f,3.18f*k,3.18f*k,gold,16);
            a.Rod(p+u*7.18f,p+u*7.75f,2.68f*k,3.38f*k,beam,16);
            a.Rod(p+u*7.74f,p+u*8.03f,3.48f*k,3.1f*k,jade,16);
            a.Rod(p+u*8,p+u*8.17f,3.1f*k,2.9f*k,gold,16);
            a.Rod(p+u*10.43f,p+u*10.77f,2.5f*k,3.17f*k,beam,16);
            a.Rod(p+u*10.75f,p+u*11.15f,3.29f*k,2.54f*k,jade,16);
            a.Rod(p+u*11.12f,p+u*12.39f,2.54f*k,1.98f*k,sea,16);
            a.Rod(p+u*12.36f,p+u*13.42f,1.99f*k,.41f*k,jade,16);
            a.Rod(p+u*13.36f,p+u*14.85f,.43f*k,.015f*k,gold,8);
            a.Ball(p+u*9.24f,V(1,1.4f,1)*k,gold,12);
            a.Glow(p+u*9.4f,k*2.7f,gold);
            for(int i=0;i<12;i++)
            {
                var d=D(i*30)*k;
                var f=p+d*2.73f;
                a.Rod(f+u*.36f,f+u*3.94f,.18f*k,.155f*k,paint,8);
                a.Rod(p+d*2.4f+u*8.04f,p+d*2.4f+u*10.63f,.132f*k,.105f*k,paint,8);
                a.Box(p+d*2.61f+u*5.83f,V(.68f,1.8f,.12f)*k,blue,i*30);
                a.Box(p+d*2.72f+u*5.95f,V(.48f,1.38f,.1f)*k,paint,i*30);
                a.Box(p+d*2.8f+u*5.95f,V(.056f,1.45f,.07f)*k,brass,i*30);
                a.Beam(p+d*2.58f+u*11.11f,p+d*2.02f+u*12.4f,k*.095f,k*.1f,brass);
                a.Beam(p+d*2.02f+u*12.4f,p+d*.4f+u*13.45f,k*.093f,k*.1f,gold);
            }
            var front=p-Z*(2.75f*k);
            a.Box(front+u*1.43f,V(2.05f,2.92f,.48f)*k,beam);
            a.Box(front+u*1.34f-Z*(.28f*k),V(1.67f,2.7f,.19f)*k,jade);
            a.Box(front+u*1.34f-Z*(.38f*k),V(.05f,2.68f,.05f)*k,brass);
            a.Box(front+u*3.08f-Z*(.21f*k),V(2.65f,.23f,1.1f)*k,red);
            if(close) Inlay(front-Z*.45f,1.65f,2.68f,0);
            for(int i=-1;i<=1;i+=2)
            {
                var hook=front+u*2.92f+X*(1.14f*i*k)-Z*(.71f*k);
                a.Rod(hook-.4f*u,hook,.16f*k,.13f*k,gold,6);
                a.Glow(hook-.22f*u,k*.4f,gold);
            }
            Streamer(p+u*14.56f,4.4f*k,.93f*k,red);
        }

        // 055 hillside cabins, with a 011 observation room and a reading room
        // drawing on 039 and 070. Local positive depth points out to the island.
        void Lodge(Vector3 p,float yaw,Color roof)
        {
            var front=-D(yaw);
            var side=D(yaw+90);
            var turn=Quaternion.Euler(0,yaw,0);
            bool chartRoom=roof==red;
            Vector3 Pt(float x,float y,float z)=>p+side*x+U*y+front*z;
            void Board(float x,float y,float z,float width,float height,float depth,Color color)
                =>a.Box(Pt(x,y,z),V(width,height,depth),color,yaw);
            void Wall(float x,float y,float z,float width,float height,float depth,Color color)
            {
                Board(x,y,z,width,height,depth,color);
                a.Block(Pt(x,y,z),V(width,height,depth),yaw);
            }

            // One low step across the clear 2.16 m doorway. Put the camera
            // collision on the jambs and the lintel, never across the opening.
            a.Floor(p+.079f*U,new Vector2(4.56f,4.14f),.23f,beam,yaw);
            a.Floor(Pt(0,.048f,2.46f),new Vector2(2.74f,.81f),.14f,timber,yaw);
            for(int j=0;j<4;j++)
            {
                var step=Pt(.086f*Sin(3.8f*j),.013f,3.191f+.523f*j);
                a.Joinery(step,V(1.83f-.123f*j,.037f,.441f),.139f,Dye(chalk,-.044f*j),
                    turn*Quaternion.AngleAxis(4.5f*Sin(7*j),U));
            }
            CabinPlanks(p,front,side,yaw,chartRoom);
            for(int i=-3;i<=3;i++)
                Board(i*.347f,.049f,2.454f,.339f,.016f,.796f,straw);
            // Braced stone footings support the bowed timber porch.
            foreach(int s in new[]{-1,1})
            {
                var flowerBed=Pt(s*1.871f,.214f,2.422f);
                a.Joinery(flowerBed,V(.841f,.402f,.486f),.064f,timber,turn);
                a.Box(flowerBed+.209f*U,V(.771f,.023f,.417f),beam,yaw);
                a.Flowers(flowerBed+U*.223f,.193f,12,s>0?rose:gold,45+s);
                a.Grass(flowerBed+U*.234f,.191f,17,pine,54+s);
                a.Block(flowerBed,V(.841f,.402f,.486f),yaw);
                for(int k=-1;k<=1;k++)
                {
                    var peg=flowerBed+.249f*front+side*(k*.303f);
                    a.Box(peg,V(.063f,.437f,.039f),beam,yaw);
                    a.Ball(peg+.101f*U+.023f*front,Vector3.one*.027f,brass,6);
                }
            }
            Wall(0,2.993f,1.944f,4.39f,.498f,.193f,paint);
            a.Block(Pt(0,3.29f,0),V(4.41f,.19f,3.93f),yaw);
            a.Block(Pt(0,1.622f,-1.94f),V(4.41f,3.244f,.194f),yaw);
            CabinStern(Pt(0,1.84f,-1.94f),front,side,yaw,chartRoom);
            foreach(int s in new[]{-1,1})
            {
                Wall(s*1.63f,1.62f,1.94f,1.1f,3.24f,.19f,paint);
                Board(s*1.63f,.37f,1.962f,1.1f,.74f,.208f,timber);
                Board(s*1.11f,1.423f,1.958f,.165f,2.84f,.34f,beam);
                Board(s*1.11f,.31f,1.975f,.254f,.623f,.414f,stone);
                Board(s*1.11f,2.54f,1.97f,.249f,.126f,.418f,brass);
                // Open shutters in the front recess, hinged clear of the jamb.
                for(int j=-2;j<=2;j++)
                    Board(s*1.64f+j*.178f,1.596f,2.08f,.169f,2.24f,.099f,Dye(roof,.034f*j));
                foreach(float y in new[]{.687f,2.377f})
                {
                    Board(s*1.636f,y,2.163f,.922f,.086f,.093f,timber);
                    a.Rod(Pt(s*1.297f,y,2.198f),Pt(s*1.297f,y,2.232f),.046f,.048f,gold,7);
                }
                Inlay(Pt(s*1.64f,.46f,2.171f),.831f,2.15f,yaw);
                a.Block(Pt(s*2.125f,1.62f,0),V(.19f,3.24f,3.89f),yaw);
                Board(s*2.125f,.621f,0,.19f,1.242f,3.88f,timber);
                Board(s*2.125f,3.036f,0,.19f,.411f,3.88f,timber);
                for(int j=-3;j<=3;j++)
                    for(int k=0;k<2;k++)
                        Board(s*2.193f,.212f+.341f*k,j*.54f,.192f,.327f,.519f,Dye(stone,.04f*((j+8+k)%4)));
                foreach(int face in new[]{-1,1})
                {
                    Board(s*2.126f,2.036f,face*1.436f,.19f,1.62f,1.02f,paint);
                    Board(s*2.127f,1.603f,face*1.951f,.265f,3.21f,.223f,beam);
                    Board(s*2.126f,2.04f,face*.937f,.3f,1.691f,.147f,beam);
                    a.Beam(Pt(2.12f*s,2.476f,1.954f*face),Pt(1.508f*s,3.166f,1.954f*face),.138f,.173f,timber);
                    a.Beam(Pt(2.12f*s,2.476f,1.954f*face),Pt(2.53f*s,2.992f,1.954f*face),.113f,.131f,timber);
                }
                Board(s*2.126f,1.246f,0,.571f,.124f,2.27f,beam);
                Board(s*2.126f,2.822f,0,.324f,.119f,2.13f,beam);
                Board(s*2.126f,2.387f,0,.107f,.064f,1.87f,brass);
                for(int i=-1;i<=1;i++)
                    Board(s*2.126f,2.041f,i*.462f,.116f,1.547f,.073f,timber);
                Board(s*2.401f,1.254f,0,.365f,.34f,1.86f,timber);
                for(int i=-2;i<=2;i++) a.Flowers(Pt(s*2.419f,1.415f,i*.331f),.125f,6,i%2==0?rose:milk,71+i);
                var lamp=Pt(s*1.153f,2.321f,2.571f);
                a.Rod(lamp+U*.416f,lamp+U*.86f,.021f,.021f,beam,5);
                a.Ball(lamp+U*.236f,V(.181f,.227f,.181f),gold,12);
                a.Rod(lamp,lamp+U*.064f,.117f,.14f,timber);
                a.Rod(lamp+U*.411f,lamp+U*.55f,.218f,.071f,roof);
                a.Glow(lamp+U*.198f,.517f,gold);
                a.Beam(Pt(s*1.11f,2.557f,2.056f),Pt(s*1.11f,3.109f,2.671f),.09f,.102f,timber);
            }
            Board(0,2.838f,2.04f,2.533f,.215f,.319f,beam);
            CabinRibs(p,front,side,yaw,chartRoom);
            foreach(int sign in new[]{-1,1})
            {
                float z=sign*1.944f;
                var l=Pt(-2.17f,3.153f,z);var r=Pt(2.17f,3.153f,z);
                var peakPt=Pt(0,4.773f,z);
                a.Sail(l,peakPt,r,(l+r)*.5f,chalk,0,0,0,0);
                a.Beam(l,r,.192f,.203f,beam);
                a.Beam(peakPt,(l+r)*.5f,.163f,.143f,timber);
                for(int j=0;j<7;j++)
                {
                    float x=sign*(.198f+j*.374f),y=4.874f-Abs(x)*.78f;
                    var tilt=turn*Quaternion.AngleAxis(-sign*37.955f,Z);
                    a.Cube(Pt(x,y,.364f),V(.558f,.176f,5.319f),tilt,Dye(roof,j*.024f));
                    for(int n=0;n<12;n++)
                    {
                        var tile=Pt(x,y+.101f,-2.075f+n*.441f);
                        var axis=tilt*X*.272f;
                        a.Rod(tile-axis,tile+axis,.053f,.054f,Dye(roof,.043f*((n+2*j)%5)),7);
                    }
                }
                foreach(float edge in new[]{3.028f,-2.306f})
                {
                    a.Beam(Pt(0,4.913f,edge),Pt(2.644f*sign,2.853f,edge),.176f,.19f,beam);
                    a.Beam(Pt(0,5.022f,edge),Pt(2.644f*sign,2.962f,edge),.091f,.071f,brass);
                }
                Board(sign*2.512f,2.827f,.36f,.185f,.208f,5.471f,beam);
            }
            a.Rod(Pt(0,4.94f,-2.496f),Pt(0,4.94f,3.196f),.133f,.133f,beam,10);
            Board(-1.32f,4.454f,-1.035f,.55f,1.594f,.49f,stone);
            for(int i=0;i<4;i++) Board(-1.32f,4.253f+i*.266f,-1.035f,.589f,.06f,.522f,chalk);
            Board(-1.32f,5.21f,-1.035f,.733f,.189f,.691f,beam);
            a.Rod(Pt(0,3.782f,1.927f),Pt(0,3.782f,2.136f),.447f,.447f,beam,16);
            a.Rod(Pt(0,3.782f,2.132f),Pt(0,3.782f,2.185f),.392f,.391f,gold,16);
            a.Rod(Pt(0,3.782f,2.181f),Pt(0,3.782f,2.225f),.339f,.339f,jade,16);
            for(int i=0;i<8;i++)
            {
                float t=i*PI*.25f;
                var star=Pt(0,3.782f,2.235f);
                var tip=(side*Cos(t)+U*Sin(t))*(i%2==0?.318f:.183f);
                a.Beam(star,star+tip,.038f,.044f,milk);
            }
            CabinDesk(p,front,side,yaw,chartRoom);
        }

        static readonly Color cabinOak=C("965c38"), cabinEdge=C("c08650"), cabinWalnut=C("573946"),
            cabinShadow=C("403043"), cabinTeal=C("317881"), cabinIvory=C("fcdfaa"),
            cabinBronze=C("875338"), cabinBrass=C("cf9950"), cabinGold=C("f3cd7d");

        // The four vertices follow the right and up axes, so the face culls
        // outward. The boards, index slips and inlaid marks share the solid batch.
        void CabinFace(Vector3 p,Vector3 right,Vector3 up,float width,float height,Color color)
        {
            var x=right*(width*.5f);
            var y=up*(height*.5f);
            a.Quad(p-x-y,p+x-y,p+x+y,p-x+y,color);
        }

        void CabinRing(Vector3 p,Vector3 normal,Vector3 across,Vector2[] profile,Color[] shades,int segments)
        {
            var tangent=Vector3.Cross(normal,across);
            for(int i=0;i<segments;i++)
            {
                float angle=2*PI*i/segments, next=2*PI*(i+1)/segments;
                var d=across*Cos(angle)+tangent*Sin(angle);
                var e=across*Cos(next)+tangent*Sin(next);
                float patina=.074f*Sin(angle+.6f)+.034f*Cos(3*angle);
                for(int band=0;band<profile.Length-1;band++)
                {
                    var l=profile[band];
                    var r=profile[band+1];
                    var low=p+normal*l.y;
                    var high=p+normal*r.y;
                    a.Quad(low+d*l.x,low+e*l.x,high+e*r.x,high+d*r.x,Dye(shades[band],patina));
                }
            }
        }

        void CabinPlanks(Vector3 p,Vector3 front,Vector3 side,float yaw,bool chartRoom)
        {
            // Staggered joints and two-grain colours at the existing floor height.
            for(int i=-6;i<=6;i++)
            {
                float x=.347f*i, start=-2.059f;
                for(int j=0;j<3;j++)
                {
                    float end=j==2?2.06f:-.83f+1.35f*j+.22f*Sin(i*3.4f+j*.7f);
                    float middle=(start+end)*.5f;
                    var wood=Dye(chartRoom?cabinOak:C("ad7545"),.033f*((i+13+j*2)%5)-.065f);
                    var board=p+side*x+U*.08f+front*middle;
                    a.Box(board,V(.338f,.022f,end-start-.009f),wood,yaw);
                    for(int k=0;k<2;k++)
                    {
                        float run=(end-start)*(.22f+.1f*k);
                        var knot=board+side*(k*.098f-.041f)+front*(end-start)*(.17f-.31f*k)+U*.0118f;
                        a.Tri(knot-front*run,knot+side*.014f,knot+front*run,Dye(wood,k==0?.16f:-.16f));
                    }
                    start=end;
                }
            }
        }

        void CabinStern(Vector3 hub,Vector3 front,Vector3 side,float yaw,bool chartRoom)
        {
            var skin=chartRoom?cabinWalnut:cabinOak;
            var jamb=chartRoom?cabinOak:cabinWalnut;
            a.Box(hub-U*1.452f,V(4.35f,.776f,.182f),skin,yaw);
            a.Box(hub+U*1.231f,V(4.35f,.342f,.182f),jamb,yaw);
            for(int s=-1;s<=1;s+=2)
            {
                a.Box(hub+side*(1.622f*s)-U*.004f,V(1.116f,2.136f,.188f),skin,yaw);
                var panel=hub+side*(1.626f*s)+front*.101f;
                CabinFace(panel,-side,U,.78f,1.924f,Dye(skin,-.17f));
                CabinFace(panel+front*.002f,-side,U,.704f,1.842f,Dye(skin,.1f));
                for(int j=-1;j<=1;j++)
                    CabinFace(panel+side*(j*.22f)+front*.003f,-side,U,.008f,1.792f,Dye(skin,-.27f));
                a.Box(panel+U*.983f,V(.844f,.045f,.035f),cabinEdge,yaw);
                a.Box(panel-U*.983f,V(.844f,.046f,.037f),jamb,yaw);
            }

            // Continuous turned brass, with a real opening and visible reveal.
            const int segments=32;
            for(int i=0;i<segments;i++)
            {
                Vector3 Direction(int j)=>side*Cos(2*PI*j/segments)+U*Sin(2*PI*j/segments);
                var d=Direction(i);
                var e=Direction(i+1);
                float rd=1.064f/Max(Abs(Vector3.Dot(d,side)),Abs(d.y));
                float re=1.064f/Max(Abs(Vector3.Dot(e,side)),Abs(e.y));
                var inside=hub+.095f*front;
                var outside=hub-.095f*front;
                a.Quad(inside+.914f*e,inside+re*e,inside+rd*d,inside+.914f*d,skin);
                a.Quad(outside+.914f*d,outside+rd*d,outside+re*e,outside+.914f*e,timber);
            }
            CabinRing(hub,front,side,new[]{
                new Vector2(.994f,-.138f),new Vector2(1.019f,-.108f),new Vector2(1.021f,.112f),
                new Vector2(.994f,.149f),new Vector2(.948f,.168f),new Vector2(.901f,.162f),
                new Vector2(.869f,.121f),new Vector2(.899f,.069f),new Vector2(.899f,-.092f),
                new Vector2(.886f,-.121f),new Vector2(.916f,-.153f),new Vector2(.994f,-.138f)
            },new[]{cabinBrass,cabinBronze,cabinBronze,cabinGold,cabinBrass,cabinGold,cabinBronze,
                cabinTeal,cabinBronze,cabinGold,cabinBrass},segments);
            for(int i=0;i<16;i++)
            {
                float angle=2*PI*(i+.5f)/16;
                var axis=side*Cos(angle)+U*Sin(angle);
                var pin=hub+axis*.969f+front*.161f;
                a.Rod(pin,pin+front*.014f,.019f,.016f,cabinGold,6);
                CabinFace(pin+front*.015f,-side,U,.019f,.004f,cabinBronze);
            }
            for(int s=-1;s<=1;s+=2)
            {
                a.Box(hub+U*(s*1.111f)+front*.113f,V(4.28f,.071f,.058f),jamb,yaw);
                a.Box(hub+U*(s*1.077f)+front*.137f,V(4.22f,.014f,.016f),cabinEdge,yaw);
            }
        }

        void CabinRibs(Vector3 p,Vector3 front,Vector3 side,float yaw,bool chartRoom)
        {
            const int cuts=14;
            float Crown(float x)=>3.165f-(chartRoom?.372f:.49f)*Pow(Abs(x/2.11f),chartRoom?5.8f:6.4f);
            Vector3 Pt(float x,float h,float z)=>p+side*x+U*(Crown(x)+h)+front*z;

            // The alternate bows carry a warm exposed edge over dark roof planks.
            // The crown holds high over the route between the existing doors.
            for(int i=0;i<cuts;i++)
            {
                float x=-2.11f+4.22f*i/cuts, next=-2.11f+4.22f*(i+1)/cuts;
                var wood=chartRoom?cabinWalnut:cabinOak;
                a.Quad(Pt(x,0,-1.908f),Pt(x,0,1.897f),Pt(next,0,1.897f),Pt(next,0,-1.908f),
                    Dye(wood,.035f*(i%3)-.065f));
                for(int j=0;j<5;j++)
                {
                    float z=-1.61f+.79f*j;
                    a.Quad(Pt(x,-.084f,z-.061f),Pt(x,-.084f,z+.061f),Pt(next,-.084f,z+.061f),
                        Pt(next,-.084f,z-.061f),Dye(cabinEdge,-.14f+.028f*(i%4)));
                    a.Quad(Pt(x,0,z+.075f),Pt(next,0,z+.075f),Pt(next,-.084f,z+.061f),
                        Pt(x,-.084f,z+.061f),cabinOak);
                    a.Quad(Pt(next,0,z-.075f),Pt(x,0,z-.075f),Pt(x,-.084f,z-.061f),
                        Pt(next,-.084f,z-.061f),cabinWalnut);
                }
            }
            for(int s=-1;s<=1;s+=2)
            {
                a.Box(Pt(2.002f*s,-.027f,0),V(.117f,.114f,3.886f),cabinWalnut,yaw);
                a.Box(Pt(1.957f*s,-.079f,0),V(.05f,.027f,3.867f),cabinEdge,yaw);
            }
            a.Box(Pt(0,-.081f,0),V(.098f,.054f,3.861f),cabinWalnut,yaw);
        }

        void CabinDesk(Vector3 p,Vector3 front,Vector3 side,float yaw,bool chartRoom)
        {
            var turn=Quaternion.Euler(0,yaw,0);
            Vector3 Pt(float x,float y,float z)=>p+side*x+U*y+front*z;
            var mat=Pt(0,.094f,.006f);
            Disc(mat,.907f,chartRoom?C("783d56"):jade,32);
            Band(mat+.002f*U,.823f,.861f,straw);
            Band(mat+.003f*U,.765f,.786f,paint);
            Rose(mat+.004f*U,.701f,brass);

            for(int s=-1;s<=1;s+=2)
            {
                var center=Pt(s*1.651f,.82f,-.18f);
                var inward=-s*side;
                var right=Vector3.Cross(U,inward);
                a.Block(center-.317f*U,V(.764f,.869f,2.56f),yaw);
                a.Joinery(center,V(.806f,.159f,2.62f),.075f,cabinOak,turn);
                a.Box(center-.396f*U,V(.683f,.689f,2.44f),cabinShadow,yaw);
                a.Box(center-.07f*U+inward*.359f,V(.078f,.072f,2.535f),cabinEdge,yaw);
                a.Box(center-.681f*U+inward*.027f,V(.714f,.091f,2.478f),cabinWalnut,yaw);
                for(int i=-1;i<=1;i++)
                {
                    for(int j=0;j<2;j++)
                    {
                        var drawer=center+inward*.349f+front*(.791f*i)-U*(.531f-j*.289f);
                        var wood=Dye(cabinOak,.068f*(i+1)-.05f*j);
                        a.Joinery(drawer,V(.068f,.263f,.758f),.029f,wood,turn);
                        var face=drawer+inward*.035f;
                        CabinFace(face,right,U,.673f,.194f,Dye(wood,-.245f));
                        CabinFace(face+inward*.001f,right,U,.63f,.153f,Dye(wood,-.057f));
                        var lockplate=face+inward*.004f+U*.011f;
                        CabinFace(lockplate,right,U,.182f,.092f,cabinBronze);
                        CabinFace(lockplate+inward*.001f+U*.022f,right,U,.097f,.026f,cabinIvory);
                        var handle=lockplate+inward*.039f-U*.022f;
                        for(int end=-1;end<=1;end+=2)
                        {
                            var foot=handle+right*(end*.069f);
                            a.Rod(foot-inward*.039f,foot,.016f,.014f,cabinBronze,5);
                        }
                        a.Rod(handle-right*.078f,handle+right*.078f,.016f,.016f,cabinGold,6);
                    }
                }

                CabinLamp(Pt(s*1.44f,2.39f,-1.17f),chartRoom);
                if(chartRoom)
                {
                    CabinShelf(Pt(s*1.782f,.909f,-1.341f),front,inward,turn,s>0);
                    if(s<0)
                        CabinScope(Pt(-1.589f,.902f,.236f),front,side);
                    else
                    {
                        CabinAtlas(Pt(1.598f,.902f,.254f),front,side,yaw);
                        CabinArmillary(Pt(1.888f,.902f,-.458f),front,side);
                    }
                }
                else
                {
                    CabinConsole(Pt(1.812f*s,1.094f,-.162f),front,inward,turn,s);
                }
            }
        }

        void CabinLamp(Vector3 lamp,bool chartRoom)
        {
            // The old lamp envelope is kept. This replaces its solid yellow
            // silhouette with frosted panes held in a real metal frame.
            a.Rod(lamp+U*.434f,lamp+U*.777f,.019f,.02f,cabinWalnut,5);
            a.Rod(lamp,lamp+U*.061f,.101f,.181f,cabinBronze,8);
            a.Rod(lamp+U*.061f,lamp+U*.083f,.178f,.193f,cabinGold,8);
            a.Rod(lamp+U*.082f,lamp+U*.367f,.154f,.179f,
                chartRoom?C("ffd993"):C("ffe2a6"),8);
            a.Rod(lamp+U*.357f,lamp+U*.399f,.201f,.201f,cabinBrass,8);
            a.Rod(lamp+U*.399f,lamp+U*.485f,.199f,.071f,cabinBronze,8);
            for(int j=0;j<8;j++)
            {
                var d=D(45*j);
                a.Rod(lamp+d*.169f+U*.071f,lamp+d*.192f+U*.375f,.013f,.011f,cabinBronze,5);
            }
            a.Glow(lamp+U*.211f,.58f,gold);
        }

        // In 070 the shelf lips and guard rails catch light in repeated
        // levels. Each level here is recessed and carried by the surrounding case.
        void CabinShelf(Vector3 shelf,Vector3 front,Vector3 inward,Quaternion turn,bool atlasSide)
        {
            var right=Vector3.Cross(U,inward);
            a.Cube(shelf-inward*.214f+U*.698f,V(.052f,1.406f,1.035f),turn,cabinShadow);
            for(int end=-1;end<=1;end+=2)
            {
                var stile=shelf+front*(end*.484f)+U*.689f;
                a.Cube(stile,V(.446f,1.477f,.063f),turn,cabinWalnut);
                a.Cube(stile+inward*.202f,V(.079f,1.487f,.086f),turn,cabinOak);
                a.Cube(stile+inward*.242f,V(.026f,1.477f,.022f),turn,cabinEdge);
                a.Cube(stile+inward*.203f+U*.733f,V(.094f,.097f,.123f),turn,cabinBronze);
            }

            var width=new[]{.104f,.087f,.132f,.109f,.075f,.127f,.09f,.106f};
            var ink=new[]{C("7c4146"),C("285e61"),C("80605b"),C("484c70"),
                C("ae7149"),C("527f78"),C("914953"),C("4b627c")};
            for(int row=0;row<3;row++)
            {
                var board=shelf+U*(.443f*row);
                float setback=.017f*row;
                a.Joinery(board-inward*setback,V(.466f,.072f,1.016f),.047f,cabinOak,turn);
                var rim=board+inward*(.231f-setback)+U*.002f;
                CabinFace(rim,right,U,1.008f,.035f,cabinWalnut);
                CabinFace(rim+inward*.001f+U*.014f,right,U,1.004f,.012f,cabinBrass);
                for(int end=-1;end<=1;end+=2)
                {
                    var corbel=rim+front*(end*.37f);
                    a.Beam(corbel-U*.072f-inward*.111f,corbel,.062f,.054f,cabinWalnut);
                }

                float cursor=-.449f;
                for(int book=0;book<width.Length;book++)
                {
                    int offset=atlasSide?2:0;
                    float breadth=width[(book+row*3+offset)%width.Length];
                    float height=.221f+.026f*((book*3+row*5+offset)%7);
                    float depth=.201f+.029f*((book+2*row)%5);
                    float lean=book==0?5:book==7?-4:0;
                    var bottom=board+right*(cursor+breadth*.5f)+inward*(.166f-setback)+U*.036f;
                    CabinBook(bottom,inward,breadth,height,depth,lean,ink[(book*3+row+offset)%ink.Length],book+row);
                    cursor+=breadth+.01f+(book==3?.012f:0);
                }
            }
            var crown=shelf+U*1.386f-inward*.025f;
            a.Joinery(crown,V(.505f,.108f,1.108f),.051f,cabinOak,turn);
            a.Cube(crown+inward*.249f,V(.034f,.05f,1.027f),turn,cabinWalnut);
            CabinFace(crown+inward*.269f+U*.016f,right,U,1.027f,.018f,cabinBrass);
            a.Cube(crown+front*.261f+U*.081f,V(.324f,.062f,.317f),turn,cabinTeal);
            a.Cube(crown+front*.261f+U*.114f,V(.299f,.019f,.292f),turn,cabinIvory);
            a.Cube(crown+front*.248f+U*.128f,V(.314f,.014f,.307f),turn,C("486674"));
        }

        void CabinBook(Vector3 basePt,Vector3 normal,float width,float height,float depth,float lean,Color dye,int edition)
        {
            var slant=Quaternion.AngleAxis(lean,normal);
            var up=slant*U;
            var right=Vector3.Cross(up,normal);
            var q=Quaternion.LookRotation(normal,up);
            var paper=C("e6c396");
            a.Cube(basePt+up*(height*.5f)-normal*(depth*.5f+.011f),
                V(width-.018f,height-.018f,depth-.012f),q,paper);
            for(int s=-1;s<=1;s+=2)
            {
                a.Cube(basePt+right*(s*(width*.5f-.004f))+up*(height*.5f)-normal*(depth*.5f),
                    V(.008f,height,depth),q,Dye(dye,s*.09f));
            }
            for(int i=0;i<3;i++)
            {
                float z=-depth*(.32f+i*.19f);
                CabinFace(basePt+up*(height-.008f)+normal*z,right,-normal,width-.025f,.005f,Dye(paper,-.197f));
            }

            // Four narrow faces describe a curved, raised spine. The bands
            // and stamped spine ornament follow that same crown profile.
            Vector3 Spine(float x,float y,float offset)
                =>basePt+right*(x*width*.5f)+up*y+normal*(.017f*(1-x*x)+offset);
            for(int j=0;j<4;j++)
            {
                float l=-1+.5f*j, r=l+.5f;
                a.Quad(Spine(l,0,0),Spine(r,0,0),Spine(r,height,0),Spine(l,height,0),Dye(dye,.102f-.058f*j));
                var capLeft=Spine(l,height,0);
                var capRight=Spine(r,height,0);
                a.Quad(capLeft,capRight,capRight-normal*.021f,capLeft-normal*.021f,Dye(dye,.12f));
                for(int band=0;band<2;band++)
                {
                    float y=height*(band==0?.142f:.796f), h=edition%3==0?.014f:.009f;
                    a.Quad(Spine(l,y,.0015f),Spine(r,y,.0015f),Spine(r,y+h,.0015f),
                        Spine(l,y+h,.0015f),edition%4==0?cabinIvory:cabinBrass);
                }
            }
            for(int k=0;k<3;k++)
            {
                float w=width*(k==1?.49f:.31f);
                CabinFace(Spine(0,height*(.443f+k*.067f),.0015f),right,up,w,.0045f,cabinBrass);
            }
        }

        void CabinScope(Vector3 foot,Vector3 front,Vector3 side)
        {
            var saddle=foot+U*.514f;
            for(int j=0;j<3;j++)
            {
                var toe=foot+D(120*j+14)*.23f;
                a.Rod(toe,toe+U*.044f,.044f,.034f,cabinBronze,7);
                a.Rod(toe+U*.035f,saddle-U*.045f,.023f,.032f,cabinWalnut,6);
                a.Rod(toe+U*.079f,saddle-U*.071f,.011f,.012f,cabinEdge,5);
            }
            a.Rod(saddle-U*.112f,saddle+U*.045f,.051f,.061f,cabinBrass,9);
            var aim=(-front+U*.318f+side*.181f).normalized;
            a.Rod(saddle-.388f*aim,saddle-.318f*aim,.071f,.069f,cabinBrass,12);
            a.Rod(saddle-.324f*aim,saddle-.191f*aim,.048f,.073f,cabinBronze,12);
            a.Rod(saddle-.196f*aim,saddle+.309f*aim,.077f,.116f,cabinTeal,14);
            a.Rod(saddle+.296f*aim,saddle+.42f*aim,.115f,.151f,cabinBrass,16);
            a.Rod(saddle+.409f*aim,saddle+.496f*aim,.151f,.151f,cabinBronze,16);
            a.Rod(saddle+.488f*aim,saddle+.51f*aim,.15f,.142f,cabinGold,16);
            a.Rod(saddle+.51f*aim,saddle+.512f*aim,.124f,.118f,C("334d6c"),16);
            a.Rod(saddle-.192f*aim,saddle-.16f*aim,.084f,.084f,cabinGold,12);
            a.Rod(saddle+.026f*aim,saddle+.048f*aim,.108f,.108f,cabinGold,14);
            var gleam=saddle+.514f*aim+U*.036f;
            var vertical=Vector3.ProjectOnPlane(U,aim).normalized;
            var horizontal=Vector3.Cross(vertical,aim);
            CabinFace(gleam-aim*Vector3.Dot(gleam-saddle-.514f*aim,aim),
                horizontal,vertical,.119f,.015f,C("77ccd1"));
            var wheel=saddle+side*.123f-U*.08f;
            a.Rod(wheel-side*.08f,wheel,.049f,.06f,cabinBronze,8);
            a.Rod(wheel-side*.017f,wheel+side*.038f,.095f,.087f,cabinBrass,10);
        }

        // 070's suspended brass spheres are echoed in a small table
        // armillary. Its rings clear the existing window ledge and sit beside the atlas.
        void CabinArmillary(Vector3 foot,Vector3 front,Vector3 side)
        {
            var center=foot+U*.145f;
            a.Rod(foot,foot+U*.019f,.1f,.092f,cabinWalnut,12);
            a.Rod(foot+U*.019f,foot+U*.033f,.085f,.072f,cabinBrass,12);
            a.Rod(foot+U*.029f,foot+U*.085f,.049f,.029f,cabinBronze,9);
            a.Rod(center-U*.113f,center+U*.118f,.012f,.012f,cabinGold,7);
            a.Ball(center,V(.036f,.036f,.036f),cabinTeal,10);
            for(int i=0;i<3;i++)
            {
                float radius=.102f+i*.009f;
                var normal=(i==0?side+front*.47f+U*.232f:i==1?side-front*.55f+U*.272f:side-U*.53f).normalized;
                var across=Vector3.Cross(normal,front).normalized;
                CabinRing(center,normal,across,new[]{
                    new Vector2(radius-.011f,-.008f),new Vector2(radius+.005f,-.008f),
                    new Vector2(radius+.01f,0),new Vector2(radius+.005f,.008f),
                    new Vector2(radius-.011f,.008f),new Vector2(radius-.011f,-.008f)
                },new[]{cabinBrass,cabinBronze,cabinGold,cabinBrass,cabinBronze},18);
            }
        }

        void CabinAtlas(Vector3 p,Vector3 front,Vector3 side,float yaw)
        {
            a.Joinery(p+U*.025f,V(.607f,.051f,.688f),.041f,cabinTeal,Quaternion.Euler(0,yaw,0));
            a.Rod(p-side*.293f+U*.029f,p+side*.293f+U*.029f,.029f,.029f,cabinBronze,7);
            var paper=C("f5d59b");
            var step=new[]{0f,.067f,.17f,.252f,.329f};
            var rise=new[]{.054f,.081f,.08f,.064f,.049f};
            Vector3 Pt(float x,float z,float lift)
            {
                int i=0;
                while(i<step.Length-2&&Abs(z)>step[i+1]) i++;
                float y=Lerp(rise[i],rise[i+1],InverseLerp(step[i],step[i+1],Abs(z)));
                return p+side*x+front*z+U*(y+lift);
            }
            for(int s=-1;s<=1;s+=2)
            {
                for(int i=0;i<step.Length-1;i++)
                {
                    float from=Min(step[i]*s,step[i+1]*s), to=Max(step[i]*s,step[i+1]*s);
                    a.Quad(Pt(-.278f,from,0),Pt(.278f,from,0),Pt(.278f,to,0),Pt(-.278f,to,0),
                        Dye(paper,.038f*i-.095f));
                    a.Quad(Pt(-.278f,to,-.013f),Pt(-.278f,from,-.013f),Pt(-.278f,from,0),Pt(-.278f,to,0),
                        C("c69a63"));
                    a.Quad(Pt(.278f,from,-.013f),Pt(.278f,to,-.013f),Pt(.278f,to,0),Pt(.278f,from,0),
                        C("d4a975"));
                    for(int edge=-1;edge<=1;edge+=2)
                    {
                        float x=edge*.256f;
                        a.Quad(Pt(x-.002f,from,.0015f),Pt(x+.002f,from,.0015f),
                            Pt(x+.002f,to,.0015f),Pt(x-.002f,to,.0015f),cabinBronze);
                    }
                }
                var z=.296f*s;
                CabinFace(Pt(0,z,.002f),side,front,.51f,.007f,cabinBronze);
            }

            // Pigment in the open atlas follows the folded paper surface.
            // Each island and its broken course line is drawn in the plane of its leaf.
            Vector2 Island(int i)=>new Vector2(-.173f+i*.054f,-.192f+.061f*Cos(i*1.35f));
            for(int isle=0;isle<7;isle++)
            {
                var center=Island(isle);
                float x=center.x, z=center.y;
                if(isle>0)
                {
                    var origin=Island(isle-1);
                    var span=center-origin;
                    var across=new Vector2(-span.y,span.x).normalized*.0018f;
                    for(int dash=1;dash<=4;dash++)
                    {
                        var from=origin+span*(dash*.18f);
                        var to=from+span*.081f;
                        a.Quad(Pt(from.x+across.x,from.y+across.y,.0045f),
                            Pt(from.x-across.x,from.y-across.y,.0045f),
                            Pt(to.x-across.x,to.y-across.y,.0045f),
                            Pt(to.x+across.x,to.y+across.y,.0045f),cabinBronze);
                    }
                }
                float size=.023f+.012f*Sin(isle+1);
                for(int j=0;j<7;j++)
                {
                    float t=j*2*PI/7, next=(j+1)*2*PI/7;
                    float r=size*(1+.18f*Sin(4*t+isle)), q=size*(1+.18f*Sin(4*next+isle));
                    a.Tri(Pt(x,z,.003f),Pt(x+r*Cos(t),z+r*Sin(t),.004f),
                        Pt(x+q*Cos(next),z+q*Sin(next),.004f),isle%3==0?cabinTeal:C("557a70"));
                }
                var mark=Pt(x,.18f+.02f*Sin(isle),.0048f);
                CabinFace(mark,side,front,.043f,.004f,cabinBronze);
                CabinFace(Pt(x,.207f,.005f),side,front,.028f,.006f,cabinTeal);
            }
            var legend=Pt(-.134f,.115f,.008f);
            a.Rod(legend,legend+U*.011f,.039f,.037f,cabinBronze,10);
            a.Rod(legend+U*.011f,legend+U*.013f,.031f,.031f,cabinIvory,10);
            a.Tri(legend-side*.007f+U*.014f,legend+side*.008f+U*.014f,
                legend+front*.025f+U*.014f,cabinTeal);
            a.Rod(Pt(.241f,.102f,.018f),Pt(.19f,.249f,.027f),.008f,.007f,cabinWalnut,5);
        }

        // The observation cabin in 011 places different instruments on one
        // angled wooden face. The copper manifold passes beneath their mounts.
        void CabinConsole(Vector3 panel,Vector3 front,Vector3 inward,Quaternion turn,int side)
        {
            var tilt=Quaternion.AngleAxis(side*27,front);
            var normal=tilt*inward;
            var up=tilt*U;
            var right=Vector3.Cross(up,normal);
            a.Joinery(panel,V(.197f,.717f,2.476f),.058f,cabinWalnut,tilt*turn);
            var face=panel+normal*.101f;
            CabinFace(face,right,up,2.363f,.637f,cabinShadow);
            CabinFace(face+normal*.002f,right,up,2.284f,.554f,cabinOak);
            for(int sign=-1;sign<=1;sign+=2)
            {
                var border=face+up*(.293f*sign)+normal*.008f;
                CabinFace(border,right,up,2.327f,.022f,cabinBrass);
                var end=face+right*(1.147f*sign)+normal*.007f;
                CabinFace(end,right,up,.021f,.576f,cabinBronze);
                for(int pin=-1;pin<=1;pin+=2)
                {
                    var at=end+up*(pin*.264f);
                    a.Rod(at,at+normal*.014f,.031f,.025f,cabinBrass,6);
                    CabinFace(at+normal*.015f,right,up,.029f,.006f,cabinShadow);
                }
            }

            var tube=face-up*.234f+normal*.053f;
            a.Rod(tube-right*1.076f,tube+right*1.076f,.023f,.023f,cabinBronze,8);
            a.Rod(tube-right*.91f+up*.054f,tube+right*.91f+up*.054f,.012f,.012f,cabinBrass,7);
            for(int i=-2;i<=2;i++)
            {
                var at=face+right*(i*.451f)+up*.036f+normal*.006f;
                var fitting=tube+right*(i*.451f);
                a.Rod(fitting-right*.026f,fitting+right*.026f,.039f,.039f,cabinBrass,7);
                a.Rod(fitting+U*.006f,fitting+up*.088f,.024f,.018f,cabinBronze,6);
                if(i==0||i==side||i==-2*side)
                {
                    float radius=i==0?.208f:.148f;
                    CabinDial(at,normal,right,up,radius,i==0?.44f*side:-i*.61f,i==0&&side<0);
                }
                else if(i==-side)
                {
                    CabinOil(at,normal,right,up,side);
                }
                else
                {
                    CabinLever(at,normal,right,up,side);
                }
            }
        }

        void CabinDial(Vector3 p,Vector3 normal,Vector3 right,Vector3 up,float radius,float angle,bool blueFace)
        {
            const int segments=20;
            CabinRing(p,normal,right,new[]{
                new Vector2(radius,0),new Vector2(radius,.035f),new Vector2(radius*.948f,.056f),
                new Vector2(radius*.877f,.073f),new Vector2(radius*.804f,.065f),new Vector2(radius*.746f,.053f)
            },new[]{cabinBronze,cabinBrass,cabinGold,cabinBronze,cabinBrass},segments);

            var center=p+normal*.055f;
            var enamel=blueFace?C("36747f"):cabinIvory;
            var ink=blueFace?C("f9e3aa"):C("4e3943");
            for(int i=0;i<segments;i++)
            {
                float t0=2*PI*i/segments, t1=2*PI*(i+1)/segments;
                var d=right*Cos(t0)+up*Sin(t0);
                var e=right*Cos(t1)+up*Sin(t1);
                a.Tri(center,center+d*radius*.817f,center+e*radius*.817f,Dye(enamel,.031f*Sin(t0)));
            }

            var marks=p+normal*.059f;
            for(int i=-10;i<=10;i++)
            {
                float t=i*.233f;
                var radial=up*Cos(t)+right*Sin(t);
                var tangent=Vector3.Cross(radial,normal);
                bool major=i%5==0;
                CabinFace(marks+radial*(radius*.638f),tangent,radial,major?.012f:.006f,
                    radius*(major?.19f:.091f),i>7?C("ab503f"):ink);
            }
            var needle=up*Cos(angle)+right*Sin(angle);
            var cross=Vector3.Cross(needle,normal);
            var hub=marks+normal*.006f;
            a.Tri(hub-cross*.012f-needle*.02f,hub+cross*.012f-needle*.02f,
                hub+needle*(.597f*radius),C("af4940"));
            a.Rod(hub-normal*.005f,hub+normal*.009f,.018f,.015f,cabinBronze,8);
            CabinFace(marks-up*(radius*.485f),right,up,radius*.336f,.01f,ink);
            CabinFace(marks-up*(radius*.562f),right,up,radius*.178f,.005f,ink);
            // The shallow light flecks sit in the glass face clear of the scale and needle.
            CabinFace(marks+up*(radius*.326f)-right*(radius*.347f),right,up,radius*.104f,.007f,C("fef1c1"));
        }

        void CabinOil(Vector3 p,Vector3 normal,Vector3 right,Vector3 up,int side)
        {
            CabinFace(p,right,up,.263f,.389f,cabinBronze);
            CabinFace(p+normal*.003f,right,up,.216f,.346f,cabinShadow);
            for(int i=-1;i<=1;i+=2)
            {
                var center=p+right*(i*.057f)+normal*.042f;
                var bottom=center-up*.161f;
                var top=center+up*.164f;
                var fill=center+up*(i*side*.061f);
                a.Rod(bottom,fill,.024f,.024f,i==side?C("72b8a3"):C("d5a65b"),9);
                a.Rod(fill,top,.024f,.024f,C("79929b"),9);
                a.Rod(bottom-up*.003f,bottom+up*.049f,.038f,.035f,cabinBrass,9);
                a.Rod(top-up*.037f,top+up*.003f,.035f,.038f,cabinBrass,9);
                CabinFace(center+normal*.021f+right*.006f,right,up,.008f,.221f,C("d4ded0"));
                a.Rod(bottom-up*.083f,bottom,.013f,.014f,cabinBronze,6);
            }
            for(int i=-3;i<=3;i++)
                CabinFace(p+normal*.004f+up*(i*.037f),right,up,.022f,.004f,cabinGold);
        }

        void CabinLever(Vector3 p,Vector3 normal,Vector3 right,Vector3 up,int side)
        {
            CabinFace(p,right,up,.283f,.392f,cabinBronze);
            CabinFace(p+normal*.004f,right,up,.244f,.357f,cabinIvory);
            CabinFace(p+normal*.005f,right,up,.072f,.321f,cabinWalnut);
            for(int i=-3;i<=3;i++)
            {
                var tick=p+right*.073f+up*(i*.044f)+normal*.006f;
                CabinFace(tick,right,up,i%3==0?.043f:.023f,.006f,cabinWalnut);
            }
            var pivot=p-up*(side*.038f)+normal*.018f;
            var tip=pivot+normal*.086f+up*.051f-right*.013f;
            a.Rod(pivot,tip,.018f,.014f,cabinBrass,7);
            a.Rod(tip-right*.067f,tip+right*.067f,.04f,.04f,side>0?cabinTeal:C("884a42"),8);
        }

        void Inlay(Vector3 foot,float width,float height,float yaw)
        {
            var n=-D(yaw);var side=D(yaw+90);
            var middle=foot+U*(height*.69f);
            float radius=.23f*width;
            a.Rod(middle,middle+n*.055f,radius*1.26f,radius*1.24f,brass,8);
            a.Rod(middle+n*.055f,middle+n*.085f,radius,radius,blue,8);
            a.Beam(middle-side*radius+n*.094f,middle+side*radius+n*.094f,.034f,.04f,paint);
            a.Beam(middle-U*radius+n*.094f,middle+U*radius+n*.094f,.034f,.04f,paint);
            foreach(float sign in new[]{1f,-1f})
            {
                var rim=foot+sign*side*(width*.48f);
                a.Beam(rim,rim+U*height,.047f,.06f,brass);
                a.Box(rim+U*.13f,V(.12f,.24f,.14f),timber,yaw);
                var pin=foot+U*(height*.39f)+sign*side*(width*.3f);
                a.Ball(pin+n*.05f,V(.061f,.083f,.061f),gold,6);
            }
            a.Box(foot+.24f*U,V(width,.09f,.045f),brass,yaw);
            a.Box(foot+U*(height-.07f),V(width,.06f,.06f),brass,yaw);
        }

        void Alcove(Vector3 p,float yaw)
        {
            // A cut-away weather cabin, with a round brass sight and half-drawn
            // linen curtains. The sky beyond the aperture is the real skyline.
            var side=D(yaw+90);var front=-D(yaw);
            Vector3 Pt(float x,float y,float z) => p+x*side+y*U+z*front;
            for(int j=-1;j<=1;j+=2)
            {
                var basePt=p+j*2.71f*side;
                a.Rod(basePt,basePt+U*3.55f,.27f,.22f,timber,8);
                a.Rod(basePt,basePt+U*.54f,.44f,.33f,chalk,8);
                a.Block(basePt+U*1.7f,V(.54f,3.5f,.54f),yaw);
                for(int s=0;s<6;s++)
                {
                    float x=j*(2.79f-s*.18f);float x1=x-.18f*j;
                    var h=Pt(x,3.59f,s%2*.17f);var t=Pt(x1,3.59f,(s+1)%2*.17f);
                    a.Sail(h,t,t-U*3.08f+side*.3f*j,h-U*3.08f+side*.3f*j,
                        s==5?gold:s%2==0?milk:chalk,0,0,.29f,.29f);
                }
            }
            for(int i=0;i<14;i++)
            {
                Vector3 Arc(float j,float z) => Pt(2.79f*Cos(PI*j/14f),3.47f+2.1f*Sin(PI*j/14f),z);
                a.Beam(Arc(i,.78f),Arc(i+1,.78f),.25f,.26f,timber);
                a.Sail(Arc(i,-1.07f),Arc(i,.78f),Arc(i+1,.78f),Arc(i+1,-1.07f),i%2==0?jade:pine,0,0,0,0);
                a.Beam(Arc(i,-1.07f),Arc(i,.78f),.071f,.08f,gold);
            }
            var eye=p+U*2.28f-.4f*front;
            for(int i=0;i<24;i++)
            {
                Vector3 Ring(float t) => eye+1.79f*(U*Sin(t*PI/12)+side*Cos(t*PI/12));
                a.Beam(Ring(i),Ring(i+1),.14f,.12f,i%3==0?gold:brass);
            }
            a.Beam(Pt(-2.54f,.45f,-.4f),Pt(2.54f,.45f,-.4f),.19f,.2f,timber);
            a.Block(Pt(0,1.83f,-.4f),V(5.2f,3.7f,.18f),yaw);
        }
    }
}
