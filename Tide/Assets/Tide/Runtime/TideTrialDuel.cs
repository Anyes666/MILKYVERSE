using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        sealed partial class TrialRoom
        {
            Transform hazard,arm,frame;
            Vector3 launch,axis;
            const float DangerWidth=2.46f,DangerLength=9.25f;
            int cycle,beat,methods,protectedSwings;
#if UNITY_EDITOR
            public int LampBits=>flags;
            public int MethodBits=>methods;
            public bool PanelUp(int id)=>unit[4+id].gameObject.activeSelf;
            public int TellFrame=>beat;
#endif
            bool engaged,stall,guarded,trapped,loop,lampsSafe;
            float frozen;
            static Vector3 Stand=>P(0,11.6f);
            public bool CameraThroughStand(Collider obstacle)
            {
                // Only the named training base can cut away. Floors, room
                // walls and other mechanisms retain the normal camera stop.
                return frame&&obstacle is BoxCollider box&&box.gameObject.layer==9&&
                    box.transform.parent==root.transform&&
                    (box.center-Stand-Up*.87f).sqrMagnitude<.0001f;
            }
            void BuildDuel()
            {
                var metal=level==4?Sea:level==9?Cream:level==2?Berry:Wood;
                art.Block(Stand+Up*.87f,P(1.79f,1.58f,1.74f));
                frame=Part("演练架",Stand,TargetHead);
                Cutaway(frame,true);
                arm=Part("起手 · 回扫",Stand+Up*1.46f,a=>{
                    a.Rod(O,P(0,2.73f),.16f,.227f,Brass);
                    for(int j=1;j<=3;j++){
                        var z=Z*(.647f*j);
                        a.Rod(z,z+Z*.114f,.249f,.262f,Viridian,10);
                    }
                    a.Ball(P(0,2.72f),P(.46f,.56f,.39f),metal);
                    a.Rod(P(0,2.56f),P(0,2.84f),.476f,.44f,Gold);
                });
                Cutaway(arm,true);
                hazard=Part("双线预警",Stand,a=>{
                    for(int s=-1;s<=1;s+=2){
                        var point=X*(s*DangerWidth*.5f);
                        a.Beam(point,point+Z*DangerLength,.091f,.055f,Red);
                    }
                    for(int j=0;j<9;j++)Pointer(a,P(0,j+.42f,.039f),Z,Red,.68f);
                    for(int j=0;j<2;j++){
                        var p=P(0,8.95f-j*.32f,.016f);
                        a.Beam(p-X*1.22f,p+X*1.22f,.118f,.051f,Red);
                    }
                });
                hazard.gameObject.SetActive(false);
                unit[22]=Part("外环预警",Stand+Up*.081f,a=>{
                    Ring(a,O,3.25f,Red,36,.12f);Ring(a,O,6.32f,Red,42,.12f);
                    for(int i=0;i<32;i++)a.Beam(Ahead(i*11.25f)*3.25f,Ahead(i*11.25f)*6.32f,.081f,.038f,Red);
                });
                unit[22].gameObject.SetActive(false);
                unit[23]=Part("脚下缚网",O,a=>{
                    Ring(a,O,.72f,Cream);Ring(a,O,.41f,Cream);
                    for(int i=0;i<8;i++)a.Beam(O,Ahead(i*45)*.92f,.043f,.046f,Gold);
                });unit[23].gameObject.SetActive(false);
                for(int s=-1;s<=1;s+=2){
                    var pad=P(s*3.66f,7.22f);
                    int i=s<0?1:2;
                    Add(i,level==4?"提起哨灯":level==9?"外扣绞盘":level==18?"侧门脱扣":"活扣",pad,
                        level==4?Kind.Lamp:level==9?Kind.Wheel:Kind.Knot,2);
                    unit[i]=Part("练习扣",pad,a=>{
                        Rope(a,Up*.63f,Stand-pad+Up*1.22f,Gold,.27f,.061f);
                        if(level==4)Lamp(a,Up*1.85f,Mint);
                    });if(level==4)unit[i].gameObject.SetActive(false);
                    Add(4+i,level==4?"手摇挡板":"反弹锚",P(s*5.98f,5.22f),level==4?Kind.Wheel:Kind.Anchor,1);
                    if(level==4){
                        unit[4+i]=Part("护灯板",pad+Z*1.13f,a=>{
                            a.Box(Up*.66f,P(2.26f,.135f,1.28f),Teal);Wheel(a,P(0,-.14f,.69f),.43f,Gold);
                        });unit[4+i].gameObject.SetActive(false);
                    }
                    Ring(art,P(s*5.45f,11.6f,.06f),1.24f,Mint);
                }
                if(level==2){
                    Add(0,"试拉外扣",P(0,3.19f),Kind.Knot,1);
                    Add(3,"投最后一包",P(0,14.14f),Kind.Plinth,2);
                    Add(4,"空扣",P(flip*4.7f,10.41f),Kind.Knot,1);
                    Rope(art,stops[4].p+Up*.46f,P(4.5f*flip,13.1f,.32f),Navy);
                    prize=Part("真件",P(0,10,1.08f),a=>Package(a,O,2));
                }else if(level==4){
                    Add(0,"开始换哨",P(0,2.61f),Kind.Bell,2);
                    Add(3,"交还哨卡",P(0,14.12f),Kind.Plinth,1);
                    Add(4,"领取哨卡",P(0,5.43f),Kind.Parcel,1);
                }else if(level==9){
                    Add(0,"放下测深杆",P(0,3.09f),Kind.Handle,1);
                    Add(3,"摘中央扣",P(0,9.34f),Kind.Knot,3);
                    Add(4,"固定止退销",P(-5.56f,11.51f),Kind.Handle,0);
                    Set(5,"左侧牵引牌");Set(6,"右侧牵引牌");
                }else{
                    Add(0,"试动木臂",P(0,3.02f),Kind.Handle,2);
                    Add(3,"断开错路",P(0,14.74f),Kind.Wheel,0);
                    Add(4,"接圆牌灯",P(flip*4.33f,11.6f),Kind.Lamp,1);
                    Add(7,"接三角灯",P(-flip*4.33f,11.6f),Kind.Lamp,3);
                }
            }
            bool InStrip(Vector3 p)
            {
                var d=Flat(p-launch);var t=Vector3.Dot(d,axis);
                return t>=0&&t<DangerLength&&Abs(Vector3.Cross(d,axis).y)<DangerWidth*.5f;
            }
            void OpenBuckle(int id,int method)
            {
                if(id<1||id>2||(flags&id)!=0)return;
                flags|=id;
                if(level==4){unit[id].gameObject.SetActive(true);Pulse(stops[id].p);return;}
                methods|=method;
                Seal(id);unit[id].gameObject.SetActive(false);
                if(flags==3)g.Note(level==9?"中央扣已降下，绞盘旁可锁住止退销":"两侧已解，去接最后一件");
            }
            public void Strike(int move,float reach,float arc)
            {
                if(!engaged||stall||frame==null||run.done)return;
                var p=g.pos-home;
                for(int i=0;i<=2;i++){
                    Vector3 to=Flat((i==0?Stand:stops[i+4].p)-p);
                    if(to.magnitude>reach+(i==0?1.12f:.53f)||
                        to.magnitude>.29f&&Abs(DeltaAngle(g.yaw,Heading(to)))>Max(28,arc*Rad2Deg*.5f))continue;
                    if(i>0){
                        if(level==4){RaisePanel(i);return;}
                        if(level==9){NudgeTarget(i);return;}
                        OpenBuckle(i,2);frozen=2.54f;
                    }else{
                        frozen=move>=4?2.89f:1.22f;
                        if(level!=4){beat=0;hazard.gameObject.SetActive(false);unit[22].gameObject.SetActive(false);}
                    }
                    g.Replenish(g.current,move<2?6:move<4?8:move==4?16:0);
                    g.sound.Impact(g.Hero.id,move,false,0);
                    Pulse(p+to);g.Note(i>0?"反弹卸开了这一侧的扣":"练习架收势了，趁机绕到侧面");return;
                }
            }
            void RaisePanel(int id)
            {
                unit[4+id].gameObject.SetActive(true);Seal(4+id);
                g.Note(id==1?"左挡板升起，往前提左灯":"右挡板升起，往前提右灯");
            }
            void NudgeTarget(int id)
            {
                turns=id;g.Note("牵引已落在这一侧，等锁定后让开");
            }
            void SweepStart()
            {
                loop=level==18&&(cycle+run.layout)%3==2;
                launch=Stand;
                int i=1+((cycle+run.layout)%2);
                Vector3 target=level==4||level==18?stops[i].p:turns!=0?stops[turns].p:feet;
                turns=0;
                axis=Flat(target-launch).normalized;
                if(axis.sqrMagnitude<.5f)axis=-Z;
                hazard.localPosition=launch+Up*.069f;hazard.localRotation=Quaternion.LookRotation(axis);
                hazard.gameObject.SetActive(!loop);unit[22].gameObject.SetActive(loop);
                g.sound.Warning(loop?3:2,false);
            }
            int SweepSide=>1+((cycle+run.layout)%2);
            bool PanelCoversFeet=>level==4&&unit[4+SweepSide].gameObject.activeSelf&&
                Vector3.Dot(feet-(stops[SweepSide].p+Z*1.13f),axis)>=0;
            void SweepHit()
            {
                int who=g.current;
                float before=g.hp[who];
                int lamp=SweepSide;
                bool panel=level==4&&unit[4+lamp].gameObject.activeSelf;
                bool ward=false;
                if(loop){
                    float r=Range(feet,Stand);
                    if(r>=3.25f&&r<=6.32f){
                        var ray=Flat(feet-Stand).normalized;
                        g.TrainingSweep(home+Stand+ray*3.24f,ray,3.11f,1.42f,23,false);
                    }
                }else{
                    // The ray towards the lamp ends at the actual lamp. A mark
                    // downstream can protect its owner but never the lamp.
                    Vector3 light=stops[lamp].p,seal=g.GuardPoint;
                    bool intercepted=false;
                    if(level==4&&!panel&&g.GuardArmed){
                        ward=g.GuardSweep(home+launch,axis,Range(launch,light),DangerWidth,home+light);
                        // A wide sweep can consume the mark on its flank while
                        // the lamp remains exposed. Check the bearer separately.
                        intercepted=!g.GuardArmed;
                    }
                    // A side-step carries the lit lamp only at its handle.
                    // A personal ward that merely absorbed player damage does
                    // not intercept a ray reaching an unprotected object.
                    bool dodged=level==4&&(flags&lamp)!=0&&g.perfect>0&&
                        Range(g.evadeStart,home+light)<.83f&&Abs(g.evadeStart.y-home.y)<.48f&&
                        Vector3.Dot(home+light-g.evadeStart,axis)>=-.07f;
                    bool bodySafe=intercepted&&BehindSeal(home+launch,axis,seal,g.pos);
                    if(!bodySafe&&!PanelCoversFeet){
                        bool defended=g.TrainingSweep(home+launch,axis,DangerLength,DangerWidth,22);
                        if(level!=4)ward=defended;
                    }
                    // A shield can absorb the sweep but cannot operate a winch.
                    if(ward)frozen=level==4?.18f:2.24f;
                    if(level==4){
                        if(flags==3&&held&&(ward||panel||dodged)){
                            if((protectedSwings&lamp)==0)methods|=panel?2:1;
                            protectedSwings|=lamp;
                            lampsSafe=protectedSwings==3;
                            g.Note(lampsSafe?"两盏灯都亮着，去门下交卡":"直扫接住了，还要护住另一端");
                        }
                        if(!panel&&!ward&&!dodged&&(flags&lamp)!=0){
                            protectedSwings=methods=0;
                            flags&=~lamp;unit[lamp].gameObject.SetActive(false);
                            Fail("一盏灯熄了 · 摇起同侧挡板，再去扶灯");
                        }
                    }else if(level==9){
                        for(int i=1;i<=2;i++)if(InStrip(stops[i].p))OpenBuckle(i,2);
                    }else if(ward||guarded){
                        for(int i=1;i<=2;i++)if(InStrip(stops[i].p))OpenBuckle(i,2);
                    }
                }
                if(g.hp[who]<before){
                    if(level==2){trapped=true;unit[23].gameObject.SetActive(true);g.Note("踩网了，点一下交互即可解开");}
                    run.intact=false;
                }
                hazard.gameObject.SetActive(false);unit[22].gameObject.SetActive(false);cycle++;guarded=false;
            }
            public void AfterKnockdown()
            {
                if(level!=9&&level!=18){
                    run.Retry();g.Note("全队重新站稳，本关从安全台再试");return;
                }
                // A party wipe rewinds the attack, not a winch already unloaded.
                // Explicit manual retries can still restore a fresh puzzle.
                g.page=Page.Play;g.ClearEffects();g.ResetGuard();g.FreshParty();
                g.ResetPlace(home+dry,0);g.cameraTilt=23;g.Guard();g.immune=1.26f;
                beat=-72;frozen=0;guarded=false;turns=0;
                frame.localPosition=Stand;arm.localPosition=Stand+Up*1.46f;arm.localScale=One(1);
                hazard.gameObject.SetActive(false);unit[22].gameObject.SetActive(false);
                run.Error(flags==0?"已在护栏内站稳，重新看起手":"已在护栏内站稳，解下的外扣仍保留");
            }
            void Duel(int k,float dt)
            {
                if(!engaged){
                    Guide(level==2?"先试拉外扣，看哪两根线牵动邮包":
                        level==4?"摇桥头哨，先看直扫和回扫":
                        level==9?"先在浅台放下测深杆，观察冲锋线":"试动木臂，观察扫线和外环");
                    if(k!=0){if(k>=0)Fail("先从桥头的练习器具开始");return;}
                    engaged=true;Seal(0);dry=P(0,2.01f);beat=level==4?-181:-60;time=0;
                    if(level==2)g.Note("金线带动真件，空扣不会牵动它");
                    return;
                }
                if(trapped){
                    g.controlLock=.09f;g.goName="解开蛛网";
                    unit[23].localPosition=feet+Up*.087f;
                    if(g.tapUse){trapped=false;unit[23].gameObject.SetActive(false);g.immune=1.43f;g.controlLock=0;}
                    return;
                }
                if(frozen>0)frozen-=dt;
                else if(Hostile){
                    beat++;
                    if(beat==1)SweepStart();
                    if(beat==76){SweepHit();if(g.page==Page.Down){AfterKnockdown();return;}}
                    if(beat>=168)beat=0;
                }else if(flags==3){hazard.gameObject.SetActive(false);unit[22].gameObject.SetActive(false);}
                if(g.page!=Page.Play)return;
                float extension=loop||!Hostile?0:InverseLerp(66,76,beat)*(1-InverseLerp(77,102,beat));
                float lift=beat>0&&beat<76?Lerp(-48,-21,beat/76f):beat>=76&&beat<98?7:0;
                arm.localRotation=Quaternion.Euler(lift,Heading(axis),0);
                arm.localScale=P(1,Lerp(1,3.18f,extension),1);
                arm.localPosition=frame.localPosition+Up*1.43f;
                if(level==9)frame.localPosition=Stand+axis*(beat>=76&&beat<126?3*Sin((beat-76)*PI/50):0);
                if(level==2&&prize)prize.localPosition=P(0,10,1.2f+(time<2f?.22f*Sin(time*8):0));
                if(k==5||k==6){
                    int i=k-4;
                    if(level==4)RaisePanel(i);
                    else if(level==9)NudgeTarget(i);
                    else {guarded=true;g.Note("锚已扣 · 面向锚普攻，或引扫线经过扣");}
                }
                if(k==1||k==2){
                    if(level==2&&beat>0&&beat<76&&InStrip(stops[k].p)&&frozen<=0)
                        g.Note("扫线已锁住这里，绕至侧后或等收势");
                    else OpenBuckle(k,1);
                }
                if(level==2){
                    if(k==4)Fail("空扣只连着壳，金线才通向真件");
                    if(k==3){if(flags==3){Win(1);return;}Fail("还有金线绷紧，先从侧面拆下活扣");}
                    Guide(flags==3?"绕过练习架，把真件投到廊下":"金线两处活扣 · 等收势或攻击反弹锚");
                }else if(level==4){
                    if(k==4){held=true;Seal(4);}
                    if(k==3){if(flags==3&&lampsSafe&&held){Win(2,methods);return;}Fail("带哨卡，护双灯过一次扫线");}
                    bool left=unit[5].gameObject.activeSelf,right=unit[6].gameObject.activeSelf;
                    Guide(lampsSafe?"双灯守住了，去门下交卡":
                        flags==3?(!held?"在中线领哨卡，护住刚才点亮的灯":"护住直扫和回扫，等两盏灯都稳住"):
                        flags==1?(right?"右侧挡板已升 · 到板前提右灯":"右灯还暗 · 先在右侧摇挡板，再提灯"):
                        flags==2?(left?"左侧挡板已升 · 到板前提左灯":"左灯还暗 · 先在左侧摇挡板，再提灯"):
                        left&&right?"挡板都升起来了 · 去两侧提灯":left?"左侧挡板已升 · 到板前提左灯":
                        right?"右侧挡板已升 · 到板前提右灯":"先摇左右挡板再提灯，也可侧闪留印");
                }else if(level==9){
                    if(k==4&&flags==3){stall=true;Seal(4);}
                    if(k==3){
                        if(flags==3&&(stall||beat>77||frozen>0)){Win(3,methods);return;}
                        Fail(flags==3?"等冲锋收势，或先锁止退销":"中央扣仍悬着，先松左右外扣");
                    }
                    Guide(flags==3?"收势时取中央扣，也可先固定止退销":"用绞盘或牵引冲锋，各解一处外扣");
                }else{
                    if(k==7)Fail("三角是引航灯，测试线要接圆牌");
                    if(k==4){if(flags==3){stall=true;Seal(4);}else Fail("两侧还在受力，先卸下训练扣");}
                    if(k==3){if(stall){Win(2,methods);return;}Fail("先让训练臂停稳，手轮没有倒计时");}
                    Guide(stall?"木臂停稳，转动门下手轮":flags==3?"接圆牌测试灯，保留正确水路":
                        "绕侧门拆扣或瞄准反弹锚攻击");
                }
                if(Hostile&&beat>0&&beat<76&&frozen<=0&&!PanelCoversFeet&&
                    (loop?Range(feet,Stand)>3.25f&&Range(feet,Stand)<6.32f:InStrip(feet)))
                    Guide(loop?"外环将落下，进内圈或退到圈外":"扫线已锁定 · 侧移、闪避或格挡");
            }
        }
    }
}
