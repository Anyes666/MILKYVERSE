using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;
namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        sealed partial class WorkshopScene
        {
            Transform knotsA,knotsB,warning,spark,diagonal,web,spider;
            Animation spiderPose;
            string lastSpider;
            static void Hook(TideArt a)
            {
                var p=Up*.43f;
                a.Rod(Vector3.zero,p,.093f,.066f,Jade);
                a.Rod(p-Up*.11f,p-Up*.05f,.092f,.093f,Brass);
                Band(a,p+Up*.14f,Z,Up,.177f,.042f,Gold,16);
                for(int i=0;i<3;i++)a.Rod(p+Z*.16f+Up*(i*.04f),p+Z*.16f+Up*(i*.04f+.032f),.064f,.058f,Plum);
                a.Glow(p+Up*.145f,.29f,Gold);
                a.Sail(p+Z*.18f,p+V(.05f,-.35f,.39f),p+V(.02f,-.25f,.46f),p+Z*.22f,Plum,0,.25f,.24f,0);
            }
            void BuildBridge()
            {
                var a=main;
                // Split decks with staggered, nailed transverse boards and
                // continuous collision underneath the narrow expansion joints.
                a.Walk(OnBridge(-8.75f)-Up*.061f,V(13.66f,.118f,5.52f),Quaternion.identity);
                for(int s=-1;s<=1;s+=2){
                    float x=s<0?-15.54f:-1.96f;
                    var baseEdge=HomeValley.Point(x+s*1.54f,-47);
                    a.Path(OnBridge(x),baseEdge,5.48f,.11f,Oak);
                    for(int i=0;i<6;i++)
                        a.Beam(Vector3.Lerp(OnBridge(x),baseEdge,i/6f)+Z*2.62f,
                          Vector3.Lerp(OnBridge(x),baseEdge,i/6f)-Z*2.62f,.047f,.036f,Brass);
                }
                for(int i=0;i<35;i++){
                    float x=-1.94f-(i+.5f)*.389f;
                    for(int j=-1;j<=1;j++){
                        var p=OnBridge(x,j*1.905f);
                        float width=j==0?2.06f:1.706f;
                        var tone=j==0?Color.Lerp(Fir,Beech,.46f+.26f*Sin(i*8.3f+j)):
                            Color.Lerp(Jade,C("519384"),.43f+.37f*Sin(i*33+j*17));
                        a.Box(p-Up*.057f,V(.377f,.114f,width),tone);
                        for(int s=-1;s<=1;s+=2){
                            var seam=p+Z*((width*.5f-.09f)*s);
                            a.Rod(seam,seam+Up*.011f,.024f,.021f,i%4==0?Gold:Ink,6);
                        }
                        if(i%3!=0){
                            float grain=.12f*Sin(2.848f*i+.8f*j);
                            var center=p+X*grain+Up*.0015f;
                            a.Tri(center+X*.009f,center+Z*(width*.336f),center-X*.008f-Z*.125f,Color.Lerp(tone,Ink,.33f));
                        }
                    }
                }
                foreach(int s in new[]{-1,1}){
                    a.Beam(OnBridge(-15.6f,s*2.51f)-Up*.22f,OnBridge(-1.9f,s*2.51f)-Up*.22f,.21f,.26f,Oak);
                    a.Beam(OnBridge(-15.6f,s*1.046f),OnBridge(-1.9f,s*1.046f),.052f,.064f,Brass);
                    for(int i=0;i<6;i++){
                        var p=OnBridge(-2.16f-i*2.62f,s*2.66f);
                        a.Rod(p-Up*2.18f,p+Up*.77f,.111f,.082f,Oak,10);
                        for(int j=0;j<4;j++)a.Rod(p+Up*(.46f+.042f*j),p+Up*(.49f+.042f*j),.113f,.113f,Cord);
                        a.Rod(p+Up*.72f,p+Up*.81f,.109f,.11f,Brass);
                        a.Rod(p+Up*.81f,p+Up*.896f,.11f,.022f,Jade);
                        a.Beam(p-Up*.2f,p-Up*1.17f-Z*.58f*s,.148f,.157f,Fir);
                        if(i<5){
                            Lace(a,p+Up*.51f,p-X*2.62f+Up*.51f,.21f,.021f,Lime);
                            if(i%2==0)Bell(a,p-X*1.31f+Up*.135f,Gold);
                        }
                        if(i==0||i==5){
                            a.Rod(p+Up*.77f,p+Up*1.699f,.044f,.034f,Oak);
                            a.Ball(p+Up*1.37f,V(.16f,.233f,.16f),Plum,12);
                            a.Rod(p+Up*1.586f,p+Up*1.692f,.213f,.048f,Jade,12);
                            a.Glow(p+Up*1.35f,.34f,Gold);
                        }
                    }
                }
                var o=Vector3.zero;
                a.Rod(Drum+Up*.01f,Drum+Up*.062f,.708f,.661f,Brass,24);
                a.Rod(Drum+Up*.057f,Drum+Up*.072f,.605f,.589f,Jade,24);
                Mark(a,Drum+Up*.088f,.54f,Gold);
                for(int j=0;j<8;j++){
                    var p=Drum+Ahead(j*45)*.593f+Up*.078f;a.Ball(p,V(.047f,.028f,.047f),Gold);
                }
                var r=ReelAt-Z*.19f;
                for(int s=-1;s<=1;s+=2)a.Beam(r+X*.29f*s,r+Up*.62f+X*.27f*s,.082f,.076f,Jade);
                a.Rod(r+X*.31f+Up*.473f,r-X*.31f+Up*.473f,.133f,.133f,Gold,14);
                Band(a,r+Up*.49f+X*.337f,Up,Z,.244f,.031f,Brass);
                for(int i=0;i<8;i++){
                    var p=r+Up*.49f+X*.337f;
                    a.Beam(p,p+Quaternion.Euler(45*i,0,0)*Z*.244f,.018f,.018f,Oak);
                }
                var mail=Package-X*.31f;
                a.Rod(mail,mail+Up*.56f,.114f,.086f,Ink);
                a.Box(mail+Up*.66f,V(.58f,.43f,.734f),Plum);
                a.Box(mail+Up*.96f,V(.683f,.09f,.836f),Jade);
                a.Box(mail+Up*.762f+X*.293f,V(.026f,.085f,.475f),Ink);
                a.Box(mail+Up*.804f+X*.325f,V(.085f,.028f,.512f),Gold);
                a.Ball(mail+X*.278f+Up*.614f,V(.056f,.08f,.08f),Brass);
                a.Rod(mail+Up*.93f,mail+Up*1.12f,.26f,.037f,Jade,12);
                a.Ball(mail+Up*1.117f,V(.063f,.066f,.063f),Brass);
                knotsA=Piece("近岸铜扣",KnotA,Hook);knotsB=Piece("远岸铜扣",KnotB,Hook);
                warning=Piece("两道横杠 · 预警",OnBridge(-12.78f),b=>{
                    var yellow=C("ffbd41");var red=C("f64a38");
                    foreach(int s in new[]{-1,1}){
                        var p=Z*(s*SweepWidth*.5f);
                        b.Beam(p,p+X*SweepReach,.066f,.04f,red);
                        b.Beam(p-Z*.089f*s,p-Z*.089f*s+X*SweepReach,.047f,.038f,yellow);
                        for(int j=0;j<8;j++){
                            var end=X*(j*1.3f+.91f);
                            b.Beam(end-X*.281f+Z*.41f*s,end,.096f,.034f,red);
                        }
                    }
                });
                spark=Piece("扫至",o,b=>{
                    b.Beam(-Z*1.1f,Z*1.1f,.115f,.048f,Gold);
                    for(int i=-4;i<=4;i++)b.Glow(Z*(i*.221f),.21f,C("ff713b"));
                });
                diagonal=Piece("纸燕指路",o,b=>{
                    for(int i=0;i<14;i++){
                        float d=i/13f;
                        var at=Vector3.Lerp(ReelAt,OnBridge(-10.9f,-2.16f),d)+Up*.091f;
                        if(i<5)at.z+=.35f*Sin(d*8);
                        b.Glow(at,.119f,Mint);
                        b.Beam(at-X*.083f,at+X*.082f+Z*.04f,.038f,.018f,Pearl);
                    }
                });
                web=Piece("蛛网",WebAt+Up*.086f,b=>{
                    for(int i=0;i<10;i++)b.Rod(o,Ahead(i*36)*.844f,.014f,.01f,Pearl,5);
                    for(int i=1;i<=4;i++)Band(b,o,X,Z,i*.187f,.011f,i==4?Plum:Pearl,10);
                });
            }
            public void DrillView(TideGame g)
            {
                knotsA.gameObject.SetActive((g.knots&1)==0);
                knotsB.gameObject.SetActive((g.knots&2)==0);
                warning.gameObject.SetActive(g.WaveLive);
                spark.gameObject.SetActive(g.WaveLive);
                diagonal.gameObject.SetActive(g.drillWise);
                web.gameObject.SetActive(g.drill&&g.knots!=3&&g.webWait<=0);
                if(!g.drill){
                    if(spider&&spider.gameObject.activeSelf)spider.gameObject.SetActive(false);
                    lastSpider="";return;
                }
                if(!spider){
                    var model=Resources.Load<GameObject>("Actors/1865");
                    var obj=Instantiate(model,OnBridge(-12.93f),Quaternion.Euler(0,90,0),root.transform);
                    spider=obj.transform;spider.localScale=Vector3.one*.83f;
                    spiderPose=obj.GetComponent<Animation>();
                }
                if(!spider.gameObject.activeSelf)spider.gameObject.SetActive(true);
                float aim=g.knots==3?2.07f:g.waveLane;
                spider.position=Vector3.MoveTowards(spider.position,OnBridge(-12.93f,aim),Step*5.36f);
                string animation=g.knots==3?"yield":g.WaveLive?"windup":g.drillRest>.24f?"strike":"idle";
                if(spiderPose&&lastSpider!=animation){
                    var st=spiderPose[animation];
                    if(st!=null){
                        st.speed=animation=="windup"?st.length/g.TellDuration:1;
                        st.wrapMode=animation=="idle"?WrapMode.Loop:WrapMode.ClampForever;
                        st.time=0;spiderPose.CrossFade(animation,.095f);
                    }
                    lastSpider=animation;
                }
                if(!g.WaveLive)return;
                warning.position=g.SweepFrom+Up*.12f;
                spark.position=warning.position+X*(SweepReach*Clamp01(g.waveTime/g.TellDuration))+Up*.073f;
            }
        }
    }
}
