using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;
namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        // Art for the practice yard. The red house, stream, road, trees and
        // ground use the valley's original coordinates and visibility rules.
        sealed partial class WorkshopScene
        {
            public readonly GameObject root;
            public readonly Material echoMaterial;
            readonly TideGame game;
            readonly TideArt main;
            readonly Transform post,plate,wedge,prop,catchPin,handle,cart,bellA,bellB,imprint,propOnRack;
            readonly Vector3 wedgeAt;
            static readonly Vector3 X=Vector3.right,Z=Vector3.forward;
            static Vector3 V(float x,float y,float z)=>new Vector3(x,y,z);
            static readonly Color Ink=C("47373a"),Oak=C("91513f"),Fir=C("b86d48"),Plum=C("a33a33"),
                Beech=C("d38b59"),Silt=C("908273"),Lime=C("d3bd90"),Jade=C("2b756e"),
                Brass=C("d49445"),Gold=C("ffd481"),Pearl=C("ffedc0"),Mint=C("8df5ce"),Cord=C("e5ae76");
            Transform Piece(string name,Vector3 at,System.Action<TideArt> paint)
            {
                var obj=Child(name,root.transform);obj.transform.position=at;
                var art=game.TrialArt(obj,main);paint(art);art.Finish();
                return obj.transform;
            }
            static void Band(TideArt a,Vector3 p,Vector3 u,Vector3 v,float r,float w,Color c,int seg=20)
            {
                var prev=p+u*r;
                for(int j=1;j<=seg;j++){
                    float phase=2*PI*j/seg;
                    var next=p+(Cos(phase)*u+Sin(phase)*v)*r;
                    a.Rod(prev,next,w,w,c,5);prev=next;
                }
            }
            static void Lace(TideArt a,Vector3 l,Vector3 r,float droop,float w,Color tint)
            {
                var f=l;
                for(int n=1;n<=12;n++){
                    float t=n/12f;var e=Vector3.Lerp(l,r,t)-Up*(4*t*(1-t)*droop);
                    a.Rod(f,e,w,w,tint,6);f=e;
                }
            }
            static void Bell(TideArt a,Vector3 p,Color tint)
            {
                a.Rod(p,p+Up*.054f,.092f,.11f,Brass,12);
                a.Rod(p+Up*.054f,p+Up*.14f,.11f,.052f,tint,12);
                a.Ball(p+Up*.145f,V(.062f,.062f,.062f),Gold,10);
                a.Rod(p,p-Up*.13f,.012f,.012f,Ink);
                a.Ball(p-Up*.081f,V(.032f,.032f,.032f),Brass);
                a.Sail(p+V(-.041f,-.11f,0),p+V(-.036f,-.33f,.034f),p+V(.033f,-.30f,.052f),p+V(.040f,-.11f,0),Plum,0,.16f,.17f,0);
            }
            static void Mark(TideArt a,Vector3 c,float r,Color color)
            {
                for(int i=0;i<4;i++){
                    var f=Ahead(i*90);var s=Ahead(90+i*90);
                    var p=c+r*f;
                    a.Beam(p+r*.14f*s,p-r*.14f*s,.035f,.016f,color);
                    a.Beam(p,p-r*.34f*f,.024f,.018f,color);
                }
                Band(a,c,X,Z,r*.849f,.016f,color);
            }
            static void Tracks(TideArt a,Vector3 at,float angle,Color tint,float size=1)
            {
                var q=Quaternion.Euler(0,angle,0);
                for(int n=0;n<2;n++){
                    var c=at+q*V((n==0?-.143f:.143f)*size,0,n*.126f*size);
                    var f=q*Z;
                    a.Rod(c-f*.082f*size,c-f*.082f*size+Up*.012f,.049f*size,.047f*size,tint,9);
                    a.Beam(c+f*.025f*size,c+f*.145f*size,.12f*size,.016f,tint);
                    a.Rod(c+f*.146f*size,c+f*.146f*size+Up*.012f,.06f*size,.059f*size,tint,10);
                }
            }
            static void Strut(TideArt a)
            {
                a.Rod(Vector3.zero,Up*1.05f,.024f,.036f,Oak);
                a.Rod(Up*.22f,Up*.30f,.035f,.035f,Brass);
                a.Rod(Up*.86f,Up*.91f,.039f,.039f,Brass);
                a.Beam(Up*1.05f-X*.09f,Up*1.05f+X*.09f,.095f,.076f,Fir);
                a.Ball(Vector3.zero,V(.055f,.05f,.058f),Brass);
            }
            public WorkshopScene(TideGame g)
            {
                game=g;root=Child("溪畔工课 · 窗与双臂",g.field.root.transform);
                main=g.TrialArt(root);
                echoMaterial=new Material(Resources.Load<Shader>("ArtKit/TideAfterglow"));
                main.Own(echoMaterial);
                var o=Vector3.zero;
                var right=Vector3.Cross(ValleyCraft.Out,Up);
                prop=Piece("窗撑 · 锁定",ValleyCraft.Sill+right*.66f+Up*.149f,a=>Strut(a));
                prop.rotation=Quaternion.LookRotation(ValleyCraft.Out)*Quaternion.Euler(53,0,0);
                // Brass catch on the inner reveal. The prop can hold the window
                // open from outside while the pin is still in its upright slot.
                var socket=ValleyCraft.Sill+right*.71f+Up*.087f-ValleyCraft.Out*.162f;
                main.Rod(socket-Up*.107f,socket,.053f,.042f,Brass,12);
                main.Rod(socket,socket-ValleyCraft.Out*.067f,.052f,.043f,Gold,12);
                catchPin=Piece("窗销 · 扳扣",socket-ValleyCraft.Out*.068f,a=>{
                    a.Rod(o,Up*.18f,.031f,.023f,Brass,10);
                    a.Rod(Up*.104f,Up*.17f,.032f,.032f,Jade,10);
                    a.Ball(Up*.18f,V(.042f,.045f,.044f),Gold,10);
                    a.Ball(Z*.014f,V(.042f,.042f,.028f),Mint,10);
                });
                propOnRack=Piece("窗撑 · 门侧",ValleyCraft.Porch+Ahead(105)*.97f,a=>Strut(a));
                propOnRack.rotation=Quaternion.Euler(-16,42,9);
                Mark(main,ValleyCraft.Outer+Up*.037f,.50f,Brass);
                var pad=g.FootPad;
                main.Rod(pad-Up*.068f,pad+Up*.029f,.91f,.74f,Silt,12);
                plate=Piece("双爪 · 翘起的石板",pad,a=>{
                    a.Rod(o,Up*.028f,.648f,.608f,Lime,10);
                    Band(a,Up*.028f,X,Z,.543f,.016f,Brass);
                    Tracks(a,Up*.034f,180,Ink,1.21f);
                });
                for(int i=0;i<4;i++){
                    var p=Vector3.Lerp(pad,g.PostSign,(i+1)/5f);
                    var local=p-HomeValley.Offset;
                    p=HomeValley.Point(local.x+(i%2==0?-.3f:.04f),local.z);
                    Tracks(main,p+Up*.032f,18-i*7,Color.Lerp(Ink,Silt,i*.19f),.81f);
                }
                var at=g.PostSign-Z*.24f;
                foreach(int s in new[]{-1,1}){
                    var foot=at+X*(s*.59f);
                    main.Rod(foot-Up*.06f,foot+Up*1.34f,.064f,.047f,Oak);
                    main.Rod(foot+Up*1.22f,foot+Up*1.35f,.065f,.024f,Brass);
                    main.Rod(foot,foot+Up*.272f,.118f,.091f,Ink);
                }
                main.Box(at+Up*.286f,V(1.16f,.49f,.181f),Oak);
                main.Box(at+Up*.551f,V(1.38f,.062f,.245f),Brass);
                main.Beam(at-X*.70f+Up*1.18f,at+X*.70f+Up*1.18f,.095f,.099f,Beech);
                post=Piece("滑槽 · 门牌背面",at,a=>{
                    for(int i=0;i<3;i++)a.Box(Up*(.102f+i*.128f),V(1.01f,.121f,.063f),i==1?Beech:Fir);
                    foreach(int s in new[]{-1,1}){
                        var p=X*.241f*s+Up*.257f;
                        a.Ball(p+Z*.038f,V(.071f,.06f,.022f),Ink);
                        for(int j=-1;j<=1;j++)a.Ball(p+V(.067f*j,.102f-.023f*Abs(j),.039f),V(.022f,.029f,.02f),Ink);
                        for(int i=0;i<2;i++)a.Rod(X*(s*.438f)+Z*.045f+Up*(i*.22f+.12f),X*(s*.438f)+Z*.082f+Up*(i*.22f+.12f),.019f,.013f,Gold);
                    }
                });
                wedgeAt=g.StoneTray;
                main.Box(wedgeAt+Up*.058f,V(.69f,.115f,.58f),Silt,13);
                wedge=Piece("石楔",wedgeAt,a=>{
                    a.Beam(V(-.23f,-.039f,0),V(.23f,.061f,0),.34f,.159f,Lime);
                    for(int j=-1;j<=1;j++)a.Beam(V(.16f+.035f*j,-.033f,-.17f),V(.16f+.035f*j,-.033f,.17f),.027f,.025f,Cord);
                    a.Rod(V(.21f,.019f,0),V(.21f,.18f,0),.061f,.048f,Brass);
                });
                var h=g.Brake;
                main.Rod(h-Up*.04f,h+Up*.05f,.79f,.74f,Jade,16);
                Mark(main,h+Up*.063f,.612f,Gold);
                for(int i=-1;i<2;i+=2){
                    var p=h+V(.53f*i,.06f,-.42f);
                    main.Rod(p,p+Up*1.46f,.052f,.038f,Oak,10);
                    main.Rod(p+Up*1.47f,p+Up*1.55f,.088f,.013f,Brass,10);
                    main.Rod(p+Up*1.14f,p+Up*1.24f,.065f,.064f,Brass);
                    main.Beam(p+Up*1.38f,p+Up*1.38f+X*.227f*i,.057f,.048f,Fir);
                    Bell(main,p+V(.215f*i,1.157f,0),Gold);
                }
                bellA=Piece("单纹",h+V(-.735f,1.31f,-.414f),a=>a.Glow(o,.29f,Gold));
                bellB=Piece("双纹",h+V(.735f,1.31f,-.414f),a=>{a.Glow(o,.31f,Mint);Band(a,o,X,Up,.18f,.02f,Mint);});
                handle=Piece("闸板",h+V(0,.79f,-.413f),a=>{
                    a.Rod(-X*.55f,X*.55f,.063f,.063f,Ink);
                    a.Rod(-X*.22f,X*.22f,.072f,.072f,Brass);
                    Band(a,o,X,Up,.218f,.028f,Gold);
                });
                var pin=g.Cotter;
                main.Rod(pin,pin+Up*.65f,.156f,.09f,Jade,10);
                Band(main,pin+Up*.75f,X,Up,.213f,.036f,Brass);
                main.Beam(pin+Up*.75f-X*.30f,pin+Up*.75f+X*.30f,.055f,.065f,Beech);
                for(int i=0;i<11;i++){
                    float f=i*.10f;
                    var p=Vector3.Lerp(g.Coupler,g.DropArm,f);
                    main.Box(p+Up*.062f,V(.138f,.112f,1.01f+(i%2)*.14f),i%3==0?Oak:Fir);
                    for(int s=-1;s<=1;s+=2)main.Rod(p+Z*.42f*s+Up*.11f,p+Z*.42f*s+Up*.14f,.037f,.031f,Ink,6);
                }
                foreach(int s in new[]{-1,1}){
                    var top=Up*.15f+Z*(.31f*s);
                    main.Beam(g.Coupler+top,g.DropArm+top,.079f,.064f,Brass);
                    for(int j=0;j<2;j++){
                        var foot=(j==0?g.Coupler:g.DropArm)+Z*.58f*s;
                        main.Rod(foot,foot+Up*.47f,.078f,.078f,Jade);
                        main.Ball(foot+Up*.47f,V(.102f,.11f,.102f),Gold);
                    }
                }
                cart=Piece("折返小车",g.Coupler,a=>{
                    for(int i=0;i<5;i++)a.Box(V(.183f*(i-2),.424f,0),V(.176f,.097f,.88f),i%2==0?Beech:Fir);
                    a.Box(Up*.649f,V(.61f,.38f,.56f),Plum,3);
                    a.Box(Up*.655f,V(.078f,.402f,.574f),Cord,3);
                    a.Box(Up*.653f,V(.637f,.406f,.067f),Cord,3);
                    Bell(a,Up*.985f,Gold);
                    for(int i=-1;i<=1;i+=2)for(int s=-1;s<=1;s+=2){
                        var p=V(.315f*i,.30f,.31f*s);
                        a.Rod(p+Z*.059f,p-Z*.059f,.131f,.131f,Ink,12);
                        a.Rod(p+Z*.066f,p-Z*.066f,.083f,.083f,Brass,12);
                        a.Rod(p+Z*.075f,p-Z*.075f,.033f,.033f,Oak);
                    }
                });
                imprint=Piece("掌印纹路",o,a=>{
                    Mark(a,o,.53f,Mint);
                    for(int j=0;j<4;j++)a.Glow(Ahead(90*j)*.48f,.098f,Mint);
                });
                BuildBridge();main.Finish();
            }
            bool answer;
            public void Sync(TideGame g)
            {
                if(g.hub!=null&&g.hub.layout.valley.sash)
                    g.hub.layout.valley.sash.localRotation=Quaternion.Euler(SmoothStep(0,72,g.sashLift),0,0);
                else if(g.field!=null&&g.Zone==0&&g.Area.valley.sash)
                    g.Area.valley.sash.localRotation=Quaternion.Euler(SmoothStep(0,72,g.sashLift),0,0);
                prop.gameObject.SetActive(g.leverBrace);
                catchPin.rotation=Quaternion.LookRotation(-ValleyCraft.Out)*Quaternion.Euler(0,0,SmoothStep(0,90,g.latchBlend));
                propOnRack.gameObject.SetActive(!g.leverBrace&&!g.rackBrace);
                float p=SmoothStep(0,1,g.postLift);
                post.position=g.PostSign-Z*.24f+Up*(.058f+.596f*p);
                plate.position=g.FootPad+Up*(.116f-p*.082f);plate.localRotation=Quaternion.Euler(0,0,8*(1-p));
                wedge.position=Vector3.Lerp(wedgeAt+Up*.226f,g.FootPad-X*.73f+Up*.11f,g.stoneBrace?1:0);
                handle.position=g.Brake+V(0,g.RailHeld?.416f:.79f,-.413f);
                cart.position=Vector3.Lerp(g.Coupler,g.DropArm,SmoothStep(0,1,g.cartPlace));
                bellA.gameObject.SetActive(g.railMark&&(g.railWait<.64f||g.RailAnswer));
                bellB.gameObject.SetActive(g.RailAnswer);
                if(g.RailAnswer&&!answer)g.sound.Latch(1878,1.25f);answer=g.RailAnswer;
                imprint.gameObject.SetActive(g.trace.anchor!=Press.None);
                if(g.trace.anchor!=Press.None)imprint.position=g.trace.feet+Up*(g.trace.anchor==Press.Window?.056f:.107f);
                DrillView(g);
            }
        }
    }
}
