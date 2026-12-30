using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        sealed partial class TrialRoom
        {
            // The echo stores one accepted contact, never an input stream or a party seat.
            int imprint=-1,echoHero=-1;
            Vector3 printPoint;
            float printYaw,echoTime;
            GameObject shadow;
            TidePose echoPose;
            Transform mark;
            public bool CanEcho=>imprint>=0&&Near(stops[imprint].p,1.55f)&&g.grounded;
            void Erase()
            {
                if(shadow)TrialDrop(shadow);shadow=null;echoPose=null;
                if(mark)TrialDrop(mark.gameObject);mark=null;
                imprint=-1;echoHero=-1;
            }
            Transform[,] birdWings;
            void Stamp(int id)
            {
                Erase();imprint=id;echoHero=g.current;printYaw=g.yaw;printPoint=feet;
                mark=Part("借影 · 空心双环",printPoint,a=>{
                    Ring(a,Up*.1f,.53f,Mint);Ring(a,Up*.1f,.61f,Cream);
                    Pointer(a,Up*.14f,Ahead(printYaw),Gold,.72f);
                });
                g.Note("脚印已留 · 点借影稳住这一端");
            }
            void Echo(float dt)
            {
                if(imprint<0)return;
                if(g.tapEcho&&CanEcho){
                    if(shadow){Erase();g.Note("影迹已收回，可重新留下脚印");return;}
                    var card=g.roster.cards[echoHero];
                    var model=Resources.Load<GameObject>("Actors/"+card.id);
                    shadow=Instantiate(model,root.transform,false);
                    shadow.name="机关借影 · "+card.display;
                    shadow.transform.localScale=One(card.scale);
                    shadow.transform.localPosition=printPoint;
                    shadow.transform.localRotation=Quaternion.Euler(0,printYaw,0);
                    echoPose=new TidePose(shadow,card.id);
                    echoPose.FieldDetail(true);echoTime=0;
                g.TintImprint(shadow);
                    Pulse(printPoint);g.Note(card.display+" 的影迹正压住原位");
                }
                if(!shadow)return;
                bool away=Range(feet,printPoint)>.55f;
                if(shadow.activeSelf!=away)shadow.SetActive(away);
                if(!away)return;
                echoTime=Min(.68f,echoTime+dt);
                echoPose.Tick(dt,O,0,true,false,"Offer",echoTime,1.18f);
            }
            int parcel,angle,hook,watering,wire,mainString=-1;
            float stream,lastBeat,loft;
            Vector3 glideEnd;
            bool high;
            static void Vane(TideArt a,Vector3 foot,int dir)
            {
                Post(a,foot,2.02f,Wood);
                var p=foot+Up*1.92f;
                for(int i=0;i<2;i++){
                    var q=p+P(0,0,-i*.33f);
                    a.Beam(q,q+X*(dir*.72f),.148f,.125f,i==0?Berry:Cream);
                    for(int s=-1;s<=1;s+=2)a.Beam(q+X*(dir*.72f),q+P(dir*.41f,0,.23f*s),.09f,.11f,Red);
                }
            }
            void BuildPaper()
            {
                switch(level){
                case 0:
                    Add(0,"双袋鼓风器",P(0,2.56f),Kind.Wheel);
                    Add(1,"双纹邮包",P(-3.72f,4.68f),Kind.Parcel,2);
                    Add(2,"单纹邮包",P(3.72f,4.68f),Kind.Parcel,1);
                    Add(3,"拨折桥",P(0,5.52f),Kind.Handle,2);
                    for(int s=-1;s<=1;s+=2){
                        Add(s<0?4:5,s*flip<0?"双纹收件框":"单纹收件框",P(3.6f*s,12.43f),Kind.Plinth,s*flip<0?2:1);
                        Add(s<0?6:7,"退件篮",P(s*5.5f,9.4f),Kind.Bowl,0);
                        Show(s<0?6:7,false);
                        Vane(art,P(s*5.6f,6.52f),flip);
                        art.Box(P(s*4.99f,8.1f,.31f),P(4.6f,1.92f,.62f),Teal);
                        art.Block(P(s*4.99f,8.1f,.5f),P(4.6f,1.92f,1));
                    }
                    art.Box(P(0,8.1f,.047f),P(5.45f,1.92f,.064f),Navy);
                    unit[0]=Part("机械折桥",P(0,7.09f,.1f),a=>{
                        a.Floor(P(0,1.07f,.09f),new Vector2(5.38f,2.15f),.12f,Pale);
                        for(int i=-2;i<=2;i++)a.Box(P(i,1.08f,.11f),P(.044f,2.1f,.065f),Wood);
                        Pointer(a,P(0,1,.16f),X*flip,Teal,1.42f);
                        for(int s=-1;s<=1;s+=2){
                            a.Beam(P(2.56f*s,.038f,.146f),P(2.56f*s,2.108f,.146f),.172f,.074f,Brass);
                            for(int i=0;i<4;i++){
                                var p=P(s*(1.26f+.29f*i),.129f,.154f);
                                a.Rod(p,p+Z*(.21f+.16f*i),.059f,.058f,Teal);
                            }
                        }
                        a.Block(P(0,1,-.18f),P(5.35f,2,.27f));
                    });
                    unit[0].localRotation=Quaternion.Euler(-65,0,0);
                    unit[1]=Part("风磨叶",P(0,13.47f,2.2f),a=>{
                        Pinwheel(a,O,1.84f);
                    });
                    for(int s=-1;s<=1;s+=2){
                        var foot=P(1.27f*s,13.47f);
                        art.TrialTurn(foot,8,(0,.196f,Wood),(.17f,.171f,Brass),(.24f,.123f,Teal));
                        art.TrialCord(foot+Up*.18f,foot+Up*2.2f,P(0,13.47f,2.2f),.096f,.063f,Teal,9);
                    }
                    Cutaway(unit[1]);
                    break;
                case 1:
                    birdWings=new Transform[2,2];
                    for(int j=0;j<2;j++){
                        int side=j==0?-flip:flip;
                        var q=P(-4.26f*flip,3.9f+6.06f*j,1.38f);
                        unit[j]=Part("接签网 · 上",q,a=>Ring(a,Up*.092f,1.12f,Gold));
                        unit[j+2]=Part("接签网 · 下",P(4.26f*flip,q.z),a=>Ring(a,Up*.092f,1.12f,Mint));
                        unit[4+j]=Part("藏签雀",P(0,q.z),a=>{
                            LittleBird(a);
                        });
                        for(int s=-1;s<=1;s+=2){
                            var wing=Part("藏签雀 · 飞羽",P(.083f*s,-.094f,.027f),a=>Pinion(a,s));
                            wing.SetParent(unit[4+j],false);birdWings[j,(s+1)/2]=wing;
                        }
                        Vane(art,P(6.17f*side,4.5f+6*j),flip);
                    }
                    var x=X*(-4.25f*flip);
                    art.Path(x+1.04f*Z,x+P(0,3.51f,1.38f),3.21f,.22f,Teal);
                    art.Floor(x+P(0,7.28f,1.38f),new Vector2(3.22f,7.57f),.24f,Teal);
                    art.Path(x+P(0,11,1.38f),x+P(0,13.7f),3.21f,.22f,Teal);
                    for(int i=0;i<3;i++){
                        var q=P(flip*(i%2==0?4.86f:3.43f),5.66f+i*1.23f);
                        Post(art,q,1.79f,Red);art.Rod(q,q+Up*1.44f,.59f,.5f,Wood);
                        art.Block(q+Up*.76f,P(1.16f,1.13f,1.55f));
                        Ring(art,q+Up*.151f,.589f,Gold,12,.073f);
                        Ring(art,q+Up*1.293f,.525f,Brass,12,.086f);
                        Pinwheel(art,q+P(0,-.566f,.776f),.442f);
                    }
                    for(int i=0;i<6;i++)Pointer(art,P(-4.25f*flip,4+i*1.23f,1.43f),Z,Cream,.78f);
                    Add(0,"验章盒",P(0,14),Kind.Plinth,2);
                    Add(1,"借风短滑",P(-1.94f*flip,1.93f),Kind.Wheel,1,.99f);
                    Add(2,"二级升力",P(-4.26f*flip,5.42f,1.38f),Kind.Plate,2,.91f);
                    for(int j=0;j<2;j++){
                        var foot=stops[1+j].p;
                        var goal=unit[j].localPosition;
                        for(int m=1;m<=6;m++){
                            float t=m/7f;
                            var mid=Vector3.Lerp(foot,goal,t)+Up*(.48f+Sin(PI*t));
                            art.Ball(mid,One(.066f),Gold,6);
                        }
                    }
                    break;
                case 3:
                    for(int j=0;j<2;j++){
                        int s=j==0?flip:-flip;
                        var p=P(-s*3.32f,3.42f+6.14f*j);
                        Add(j*3,"压下踏板",p,Kind.Plate,2);
                        Add(j*3+1,"双纹哨",P(s*3.21f,p.z+1),Kind.Bell,2);
                        Add(j*3+2,"单纹哨",P(.05f,p.z),Kind.Bell,1);
                        var gap=P(s*2.42f,6.9f+6.14f*j);
                        unit[j]=Part("双哨升门",gap,a=>{
                            a.Box(Up*1.03f,P(2.42f,.2f,2.08f),Teal);
                            a.Block(Up*1.03f,P(2.42f,.2f,2.08f));SentryDoor(a);
                        });
                        for(int k=-1;k<=1;k+=2){
                            float len=7.31f-gap.x*k-1.21f;
                            var bar=gap+P(k*(len*.5f+1.21f),0,.67f);
                            art.Box(bar,P(len,.18f,.91f),Wood);art.Block(bar,P(len,.23f,1.75f));
                            Post(art,gap+X*(k*1.3f),2.63f,Teal);
                        }
                        Stripe(art,gap+P(0,-.18f,2.29f),2,Gold);
                    }break;
                case 5:
                    angle=1;
                    Add(0,"舀水试流",P(0,2.76f),Kind.Bowl,0);
                    Add(1,"调整篷角",P(-4,7),Kind.Wheel,2);
                    Add(2,"合上瓦沟",P(4,7),Kind.Handle,1);
                    Add(3,"固定活扣",P(0,12.8f),Kind.Knot,0);
                    unit[0]=Part("折篷",P(0,8.25f,2.29f),a=>{
                        RainSilk(a);
                        for(int j=-1;j<=1;j+=2)a.Beam(P(-3,1.19f*j,.08f),P(3,1.19f*j,.08f),.128f,.109f,Brass);
                    });
                    unit[1]=Part("引水槽",P(0,9.77f,1.74f),a=>{
                        a.Box(O,P(5.45f,.46f,.15f),Teal);Pointer(a,Up*.12f,X*flip,Gold);
                        for(int s=-1;s<=1;s+=2){
                            a.Beam(P(-2.72f,s*.21f,.108f),P(2.72f,s*.21f,.108f),.073f,.132f,Brass);
                            a.TrialCord(P(s*2.632f,0),P(s*2.881f,.081f,-.091f),P(s*2.883f,.12f,-.32f),.132f,.097f,Teal);
                        }
                    });
                    Cutaway(unit[0]);Cutaway(unit[1]);
                    for(int s=-1;s<=1;s+=2){
                        Post(art,P(s*2.7f,8.81f),2.35f,Wood);
                        art.Box(P(s*1.43f,9.52f,.08f),P(1.62f,1.42f,.14f),Cream);
                        art.Rod(P(3.32f*s,10.5f),P(3.32f*s,10.5f,.25f),.68f,.79f,Teal,12);
                        Pointer(art,P(s*3.84f,5.24f,.069f),s<0?X*flip:Z,Gold,1.55f);
                    }
                    var nest=P(flip*2.58f,5.11f);
                    art.TrialTurn(nest,12,(0,.473f,Wood),(.145f,.639f,Bronze),(.239f,.712f,Brass),(.431f,.762f,Wood),(.57f,.791f,Brass),(.49f,.632f,Bronze));
                    for(int i=0;i<14;i++){
                        var p=nest+Ahead(i*360f/14)*.74f;
                        art.TrialPetal(p+Up*.266f,p+Up*.649f+Ahead(i*360f/14+63)*.34f,Up*.099f,Ahead(i*360f/14)*.062f,Wood,i%2==0?Peach:Gold);
                    }
                    art.Block(nest+Up*.42f,P(1.22f,1.22f,.88f));
                    for(int i=-1;i<=1;i++)art.Ball(nest+P(i*.31f,0,.63f),P(.16f,.16f,.24f),Cream);
                    unit[2]=Part("水滴",O,a=>a.Ball(O,One(.21f),Mint));
                    unit[2].gameObject.SetActive(false);break;
                case 6:
                    Add(0,"定主弦",P(-4.63f*flip,6),Kind.Bell,2);
                    Add(1,"重放风响",P(0,3.36f),Kind.Bell,1);
                    for(int i=0;i<3;i++){
                        var q=P((i-1)*3.71f,10.8f);
                        Add(i+2,i==0?"短弦夹":i==1?"中弦夹":"长弦夹",q,Kind.Bell,i+1);
                        Post(art,q+Z*.61f,2.83f,Wood);
                        var rung=q+P(0,.61f,2.612f);
                        art.Beam(rung-X*.693f,rung+X*.693f,.097f,.116f,Brass);
                        for(int s=-1;s<=1;s+=2){
                            var bell=rung+X*(s*.556f);
                            art.Rod(bell,bell-Up*(.19f+i*.138f),.025f,.02f,Gold);
                            Chime(art,bell-Up*(.394f+i*.138f),.56f);
                        }
                        Rope(art,q+P(0,.61f,2.64f),P(-4.63f*flip,6,2.52f),Cream,.54f,.035f);
                        unit[i]=Part("风签",q+Up*1.66f,a=>Lamp(a,O,Mint));unit[i].gameObject.SetActive(false);
                    }
                    Post(art,P(-4.63f*flip,6),2.57f,Wood);
                    for(int j=0;j<2;j++)for(int i=0;i<9;i++)
                        unit[6+j*9+i]=Part("风响波纹",P((i-4)*.49f,7.9f+j*.15f,1.75f+j*1.26f),
                            a=>a.Box(O,P(.27f,.13f,1),j==0?Gold:Mint));
                    break;
                }
            }
            void Paper(int k,float dt)
            {
                switch(level){
                    case 0:Postage(k,dt);break;
                    case 1:Wind(k,dt);break;
                    case 3:Whistles(k,dt);break;
                    case 5:Shelter(k,dt);break;
                    case 6:Listen(k);break;
                }
            }
            void Postage(int k,float dt)
            {
                if(k==0){flags|=1;Seal(0);}
                if((flags&1)!=0&&!g.Low)unit[1].Rotate(0,0,dt*66);
                if(k==3){
                    if(flags==0){Fail("先转鼓风器，观察桥侧两面风旗");return;}
                    flags|=2;Seal(3);
                }
                if((flags&2)!=0&&Quaternion.Angle(unit[0].localRotation,Quaternion.identity)>.001f){
                    unit[0].localRotation=Quaternion.RotateTowards(unit[0].localRotation,Quaternion.identity,dt*74);
                    Physics.SyncTransforms();
                }
                int pick=k==6||k==7?parcel:k;
                if((k==1||k==2||k==6||k==7)&&!held){
                    if(k<3&&parcel!=0){g.Note("先回退件篮取回上一件");return;}
                    parcel=pick;Show(k,false);held=true;
                    if(!prize)prize=Part("手中练习包",feet,a=>Package(a,O,parcel==1?2:1));
                    prize.gameObject.SetActive(true);
                }
                if(held){
                    prize.localPosition=feet+Up*.94f+Ahead(g.yaw)*.46f;
                    if(k==4||k==5){
                        bool match=(k==4)==((parcel==1)==(flip>0));
                        if((flags&2)==0||Quaternion.Angle(unit[0].localRotation,Quaternion.identity)>1){
                            g.Note("桥板尚未落稳，先拨桥");return;
                        }
                        held=false;
                        if(!match){
                            Fail("压线数量不符 · 到同侧退件篮取回");
                            Show(k+2,true);prize.localPosition=stops[k+2].p+Up*1.15f;return;
                        }
                        Seal(k);prize.localPosition=stops[k].p+Up*1.05f;
                        prize=null;parcel=0;made++;
                        if(made==2){Win(2);return;}
                    }
                }
                Guide(flags==0?"桥头试鼓风器，观察风磨和旗向":(flags&2)==0?"到中线拨折桥，等桥板落平":
                    held?(parcel==1?"手中双纹，过桥找双纹框":"手中单纹，过桥找单纹框"):
                    parcel!=0?"从退件篮取回错件":"在桥头取邮包，与对岸压线配对");
            }
            void Wind(int k,float dt)
            {
                if((k==1||k==2)&&loft<=0){
                    loft=k==1?1.7f:1.48f;glideEnd=unit[k-1].localPosition;
                    g.velocity=O;g.carry=O;g.vertical=k==1?7.17f:4.41f;
                    g.gliding=true;g.grounded=false;g.permitJump=-1;
                    g.yaw=Heading(glideEnd-feet);g.sound.Cue("glide");
                }
                if(loft>0){
                    loft=Max(0,loft-dt);
                    // The wind assists the normal airborne motor. Moving or
                    // folding the wing early gives steering back immediately.
                    if(g.wish.sqrMagnitude>.02f||g.grounded&&k<0||!g.gliding)loft=0;
                    else g.velocity=Vector3.ClampMagnitude(Flat(glideEnd-feet)/Max(.16f,loft-.38f),6.4f);
                }
                // The nets themselves are sheltered. Only the exposed crossing
                // carries a side wind, so waiting on a net is always accessible.
                if(feet.y>1.08f&&feet.z>5.21f&&feet.z<8.61f&&loft<=0)g.carry=X*flip*1.04f;
                for(int i=0;i<2;i++){
                    if((flags&(1<<i))!=0)continue;
                    var top=unit[i].localPosition;
                    var low=unit[i+2].localPosition;
                    float beat=Repeat(time+i*1.14f,3.5f);
                    var bird=unit[4+i];
                    float along=Cos(beat*PI/1.75f)*.5f+.5f;
                    // Both nets keep their original approach and hand-off
                    // windows. Climb over the central walkway, then bank into
                    // the other net instead of sweeping through the camera.
                    float wave=Sin(beat*PI/1.75f);
                    float flight=Sin(PI*InverseLerp(.15f,.85f,along));
                    float lift=1.13f+.57f*Sin(PI*along)+1.54f*flight*flight;
                    bird.localPosition=Vector3.Lerp(low,top,along)+Up*lift;
                    float turn=wave/Sqrt(wave*wave+.089f);
                    float pitch=Clamp((along-.55f)*turn*72,-17f,17f);
                    bird.localRotation=Quaternion.Euler(pitch,-86f*flip*turn,flip*(along-.5f)*19f);
                    float stroke=Sin((beat*12/3.5f+i*.27f)*2*PI);
                    float flap=stroke*(27f-10f*flight)+12f*flight;
                    birdWings[i,0].localRotation=Quaternion.Euler(0,0,-flap);
                    birdWings[i,1].localRotation=Quaternion.Euler(0,0,flap);
                    bool tall=Near(top,1.16f)&&feet.y>.98f;
                    bool bottom=Near(low,1.16f);
                    if(g.grounded&&((tall&&along>.85f)||(bottom&&along<.15f))){
                        high|=tall;flags|=1<<i;made++;Pulse(feet);bird.gameObject.SetActive(false);
                        unit[i].gameObject.SetActive(false);unit[i+2].gameObject.SetActive(false);
                        dry=tall?P(-4.25f*flip,top.z,1.38f):low;g.Note("接住风签  "+made+" / 2");
                    }
                }
                if(k==0){
                    if(made==2&&g.grounded){Win(2,high?1:2);return;}
                    Fail("验章需要两签 · 踏进两排网，等雀靠近");
                }
                Guide(made==2?"双签齐了，走到廊下验章":made==0?
                    "选坡上借风或绕柱低路，入网等雀落签":
                    (flags&1)!=0?"还差一签 · 在靠验章盒那排等雀":"还差一签 · 回起点那排网里等雀");
            }
            void Whistles(int k,float dt)
            {
                int first=made*3;
                if(k==first)Stamp(k);
                Echo(dt);
                if(k==first+2){Erase();Fail("单纹是假哨，只需重录本门");}
                if(k==first+1){
                    if(!shadow||imprint!=first){Fail("另一侧还没压稳 · 先踩板，再点借影");return;}
                    flags=1;Seal(k);
                }
                if(flags==1){
                    var door=unit[made];
                    var p=door.localPosition;p.y=Min(2.6f,p.y+dt*3.1f);door.localPosition=p;
                    if(p.y<2.6f)Physics.SyncTransforms();
                    if(feet.z>p.z+.24f&&Abs(feet.x-p.x)<1.29f&&p.y>=1.7f&&g.grounded){
                        flags=0;Erase();made++;
                        if(made>=2){Win(2);return;}
                        dry=feet;g.Note("第一道门已开，留意转角对面的脚印");
                    }
                }
                Guide(flags==1?"从双纹门下穿过":imprint<0?"站在脚印上压板":!shadow?"在脚印旁点借影，重做刚才的动作":"另一端找双纹真哨，扣门后穿过");
            }
            void Shelter(int k,float dt)
            {
                if(watering==0){
                    if(k==0||k==3){
                        if(k==3&&(flags&1)==0){Fail("先在入水口舀水试看");return;}
                        if(k==0)flags|=1;
                        watering=k==0?1:2;stream=0;unit[2].gameObject.SetActive(true);
                    }else if(k==1||k==2){
                        if(turns++==0)step=k;
                        if(k==1)angle=(angle+1)%3;else hook=1-hook;
                    }
                }
                unit[0].localRotation=Quaternion.Euler(0,0,(angle-1)*12);
                unit[1].localRotation=Quaternion.Euler(0,hook==1?0:28,0);
                bool correct=angle==1-flip&&hook==1;
                if(watering>0){
                    stream+=dt;
                    int dir=watering==2&&stream>=1.3f?1:-1;
                    float t=Repeat(stream,1.3f)/1.3f;
                    var source=P(flip*1.8f,7.77f,3.7f);
                    unit[2].localPosition=Vector3.Lerp(source,P((correct?3.32f:1.43f)*dir,correct?10.5f:9.5f,.35f),t*t);
                    if(stream>=1.3f*watering){
                        unit[2].gameObject.SetActive(false);
                        if(watering==2){
                            if(correct){Win(2,step==1?1:2);return;}
                            Fail(hook==0?"瓦口还没接上，拨右侧手柄":"水落上干砖，调整左侧篷角");
                        }
                        watering=0;
                    }
                }
                Guide(watering>0?"沿落水看排口，两块干砖都要保住":flags==0?"试一勺水，看两块砖与左右排口":
                    angle!=1-flip?(flip>0?"顺箭头让篷左低右高，绕开燕巢":"侧沟入水，调到左高右低"):
                    hook==0?"篷角已合，去右侧把瓦沟转平":"到篷后固定活扣，等两股水排尽");
            }
            int Tone(int n)=>(n*2+1+run.layout)%3;
            void Listen(int k)
            {
                int want=Tone(made);
                if(k==0){mainString=want;lastBeat=time;}
                if(k==1)lastBeat=time;
                float t=time-lastBeat;
                int beat=FloorToInt(t*2);
                if(beat!=wire){
                    wire=beat;if(beat%6<=want)g.sound.Cue("loot");
                }
                for(int row=0;row<2;row++)for(int j=0;j<9;j++){
                    int freq=row==0?want:mainString<0?0:mainString;
                    float h=.14f+Abs(Sin((j+1)*PI*(freq+1)/10))*.96f;
                    unit[6+row*9+j].localScale=P(1,1,h*(g.Low?1:.91f+.09f*Cos(t*PI*4)));
                }
                if(k>=2&&k<=4){
                    if(mainString<0){Fail("先在主弦处定音，再试另一头");return;}
                    mainString=k-2;
                    if(mainString==want){
                        unit[k-2].gameObject.SetActive(true);Pulse(stops[k].p);
                        mainString=-1;made++;lastBeat=time;wire=0;
                        if(made==3){Win(3,flip==1?1:2);return;}
                    }else Fail("上层是原声，下层是所选弦，比较波峰数");
                }
                Guide(mainString<0?"定主弦 · 一至三座波峰对应短中长":nudge>1?
                    (want==0?"单峰接短弦夹":want==1?"双峰接中弦夹":"三峰接长弦夹"):
                    "数上层波峰，夹到相同间距的弦端");
            }
        }
    }
}

