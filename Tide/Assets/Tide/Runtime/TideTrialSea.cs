using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        sealed partial class TrialRoom
        {
            Vector3 vessel,mooring;
            bool onboard,winch,moored;
            int goalCount;
            public Vector3 Buoy(int n)
            {
                if(n>=goalCount)return P(0,14.15f);
                if(level==14)return P((n==0?-1:1)*flip*3.51f,5.36f+4.85f*n);
                if(level==15)return P((n==1?1:-1)*flip*(n==1?3.73f:2.82f),4.8f+3.4f*n);
                return P((n%2==0?-1:1)*flip*3.26f,4.75f+3.47f*n);
            }
            void BuildSea()
            {
                switch(level){
                    case 14:case 15:case 16:WaterCourse();break;
                    case 17:
                        Add(0,"试发水线",P(0,2.66f),Kind.Bowl,1);
                        Add(1,"拨左闸臂",P(-3.2f,6.35f),Kind.Wheel,1);
                        Add(2,"拨右闸臂",P(3.2f,6.35f),Kind.Wheel,3);
                        Add(3,"验证两路",P(0,12.86f),Kind.Plinth,2);
                        for(int i=0;i<2;i++){
                            int j=i,s=i==0?-1:1;
                            var mouth=P(s*3.2f,11.41f);
                            Post(art,mouth,1.07f,Wood);
                            Lamp(art,mouth+Up*1.43f,Gold);
                            Stripe(art,mouth+P(0,-.32f,1.3f),i==0?1:3,Navy);
                            for(int k=0;k<2;k++)art.Beam(stops[1+i].p+Up*.052f,P(k==0?-3.2f:3.2f,11.41f,.052f),.21f,.08f,Navy);
                            unit[i]=Part("双向闸",stops[i+1].p+Up*1.12f,a=>{
                                Pointer(a,Z*.81f,Z,Gold,1.54f);Stripe(a,Z*.42f+Up*.31f,j==0?1:3,Cream);
                            });
                            unit[i+2]=Part("测试水纹",O,a=>{
                                a.Ball(O,One(.236f),Mint);
                                Stripe(a,Up*.34f,j==0?1:3,Gold);
                            });unit[i+2].gameObject.SetActive(false);
                        }
                        break;
                    case 19:BuildEscort();break;
                    case 20:BuildCargo();break;
                }
            }
            void Ocean(int k,float dt)
            {
                switch(level){
                    case 14:case 15:case 16:Navigate(k,dt);break;
                    case 17:Sluice(k);break;
                    case 19:Escort(k,dt);break;
                    case 20:Cargo(k,dt);break;
                }
            }
            void WaterCourse()
            {
                goalCount=level==14?2:3;
                Add(0,level==14?"上训练舟":level==15?"踏上训练浮台":"收拢求救标",P(0,2.44f),Kind.Plate,1);
                if(level!=15)Add(1,"启用手摇绞盘",P(-4.21f,2.07f),Kind.Wheel,2);
                if(level==16)Add(2,"外展引航标",P(4.26f,2.15f),Kind.Lamp,3);
                vessel=mooring=P(0,2.93f);
                unit[0]=Part(level==15?"波纹训练浮台":"训练舟",vessel,a=>{
                    if(level==15){
                        a.Rod(-Up*.28f,-Up*.025f,1.35f,1.38f,Teal,16);
                        Ring(a,O,1.14f,Mint,16,.084f);
                        for(int i=-2;i<=2;i++)a.Box(X*i*.24f,P(.21f,1.9f,.05f),Pale);
                        for(int s=-1;s<=1;s+=2){
                            Post(a,X*s*1.11f,.67f,Teal);
                            a.TrialPetal(P(s*1.125f,0),P(s*1.723f,-.417f,.12f),Z*.268f,Up*.173f,Teal,Aqua);
                        }
                        for(int j=0;j<12;j++){
                            var p=Ahead(30*j)*1.237f;
                            a.Rod(p-Up*.091f,p+Up*.03f,.106f,.092f,j%2==0?Gold:Cream);
                        }
                    }else{
                        Skiff(a);
                    }
                });
                for(int i=0;i<goalCount;i++){
                    var p=Buoy(i);
                    int count=1+i;
                    if(level==16){
                        for(int s=-1;s<=1;s+=2)Post(art,p+X*s*1.59f,1.27f,Teal);
                        Rope(art,p-X*1.58f+Up*.99f,p+X*1.58f+Up*.99f,Gold,.57f);
                    }
                    unit[1+i]=Part("浮标",p,a=>{
                        Ring(a,Up*.028f,1.42f,Gold,18,.079f);
                        var pole=X*(p.x<0?-1:1)*1.64f;
                        BuoyBase(a,pole,count);Post(a,pole,1.43f,Wood);Lamp(a,pole+Up*(level==15&&count==2?2.14f:1.76f),Gold);
                        Stripe(a,pole+P(0,-.26f,1.14f),count,Cream);
                    });
                }
                if(level==16){
                    for(int s=-1;s<=1;s+=2){
                        var p=P(3.35f*s,14.66f);
                        float gap=s==flip?1.38f:.85f;
                        Post(art,p-X*gap,1.74f,Wood);Post(art,p+X*gap,1.74f,Wood);
                        Add(s<0?3:4,s==flip?"双槽宽泊位":"单槽窄泊位",p,Kind.Lamp,s==flip?2:1,1.62f);
                    }
                }
                for(int i=0;i<4;i++){
                    var q=P(-4.95f+i*3.32f,7.99f,.012f);
                    Pointer(art,q,X*flip,Cream,.91f);
                }
            }
            void DryWater()
            {
                if(!onboard)return;
                vessel=dry=mooring;unit[0].localPosition=mooring;
                g.pos=home+mooring;g.grounded=true;g.vertical=0;
            }
            void Navigate(int k,float dt)
            {
                if(!onboard){
                    if(moored){
                        Guide("双槽训练舟，找宽泊位确认两盏灯");
                        if(k==3||k==4){
                            if((k==4)==(flip>0))Win(2,winch?2:1,true,winch?1:0);
                            else Fail("窄槽容不下双灯，去另一侧宽槽");
                        }
                        return;
                    }
                    if(k==2){Fail("外展是普通引航，请选收拢标");return;}
                    if(k==1){winch=!winch;Set(1,winch?"收起绞盘":"启用手摇绞盘");}
                    Guide(level==15?"训练浮台已靠岸 · 走到登乘线":
                        winch?"绞盘牵引已开，回中间踏板登舟":
                        level==16?"对照收拢与外展标，带求救舟入湾":"沿槽号划行，也可先开左侧绞盘");
                    if(k!=0){
                        if(feet.z>3.06f&&feet.z<13.73f&&feet.y<-.19f)run.ReturnDry();
                        return;
                    }
                    onboard=true;Seal(0);g.cameraTilt=28;g.velocity=O;
                }
                bool floating=level==15;
                Vector3 target=Buoy(made);
                float distance=Range(vessel,target);
                if(floating||winch){
                    float speed=floating?2.15f:2.84f;
                    vessel=Vector3.MoveTowards(vessel,target,dt*speed);
                }else{
                    Vector3 current=!winch&&vessel.z>6.87f&&vessel.z<9.23f?X*flip*1.15f:O;
                    vessel+=(Vector3.ClampMagnitude(g.wish,1)*3.83f+current)*dt;
                    vessel.x=Clamp(vessel.x,-6.16f,6.16f);vessel.z=Clamp(vessel.z,2.84f,14.16f);
                }
                unit[0].localPosition=vessel;
                if(floating)unit[0].localPosition+=Up*(g.Low?0:.042f*Sin(2*time));
                g.pos=home+unit[0].localPosition;g.velocity=O;g.vertical=0;
                g.offTime=g.pace=0;g.grounded=true;g.gliding=false;g.lastSafe=home+dry;
                if(floating||winch)g.yaw=MoveTowardsAngle(g.yaw,Heading(target-vessel),dt*209);
                if(made==goalCount){
                    Guide("所有标位亮起，沿中线靠最远栈台");
                    if(vessel.z>13.9f&&Abs(vessel.x)<1.56f){
                        onboard=false;moored=true;dry=P(0,14.37f);g.velocity=O;g.cameraTilt=21;
                        if(level!=16)Win(goalCount,floating?0:winch?2:1,true,winch?1:0);
                    }
                    return;
                }
                Guide(level==15?"浮台停稳后投灯，依次经过三处浮标":
                    level==16?(made==1?"穿第二道浮绳，给断光水门补灯":"带训练舟依次穿浮绳，靠近后确认"):
                    made==0?"驶入单槽浮标光圈，装上第一盏灯":"顶住横流，驶入对侧双槽光圈");
                if(distance<=1.39f){
                    g.goName=floating?"投灯入槽":level==16?(made==1?"补备用灯":"收拢浮绳"):"安放泊灯";
                    if(g.tapUse&&k<0&&g.act<0){
                        Pulse(target);unit[1+made].gameObject.SetActive(false);
                        mooring=vessel;made++;
                    }
                }else if(g.tapUse&&k<0){
                    Fail("浮标的槽号还不对，沿亮圈依次航行");
                }
            }
            void Sluice(int k)
            {
                if(k==0){flags=1;Seal(0);}
                if(k==1||k==2){
                    if(flags==0){Fail("先从浅台发一轮测试水线");return;}
                    if((k==1)==(flip==1))angle=(angle+1)%3;else hook=(hook+1)%3;
                }
                bool left=angle==1,right=hook==2;
                for(int i=0;i<2;i++){
                    var p=stops[i+1].p;
                    int state=i==0?angle:hook;
                    var q=state==0?p+P(0,2.29f):P(state==1?-3.2f:3.2f,11.41f);
                    unit[i].localRotation=Quaternion.LookRotation(q-p);
                    unit[i+2].gameObject.SetActive(flags>0);
                    unit[i+2].localPosition=Vector3.Lerp(p,q,Repeat(time*.54f,1))+Up*.42f;
                }
                if(k==3){
                    if(left&&right){Win(2);return;}
                    Fail("单纹走左、三纹走右 · 看水滴实际出口");
                }
                Guide(flags==0?"先在潮盘上试发普通信号":
                    left&&right?"两股水纹各到同纹灯，去岸边验证":
                    flip>0?"分别拨闸，单纹和三纹水滴要各归原槽":"左右闸臂交叉控制，观察两端水滴");
            }
            Vector3 column;
            int group=-1,order;
            bool divert,screen,pastFlank;
            void BuildEscort()
            {
                for(int i=0;i<2;i++){
                    int side=i==0?-1:1;
                    var p=P(3.6f*side,3.34f);
                    Add(i,i==0?"接第一队":"接第二队",p,Kind.Bell,i+1);
                    unit[i]=Part("演练队列",p,a=>{
                        for(int j=-1;j<=1;j++){
                            var q=P(j*.39f,0,.39f);
                            a.Ball(q,P(.16f,.21f,.25f),Cream);
                            a.Ball(q+Up*.31f,One(.135f),Mint);
                            a.TrialTurn(q,8,(.133f,.102f,Gold),(.204f,.158f,Teal),(.231f,.119f,Gold));
                            Star(a,q+P(0,.058f,.569f),.151f);
                        }
                    });
                    Vane(art,P(5.9f*side,8.62f),flip);
                    unit[i+2]=Part("落石影",P(side*2.19f*flip,8.56f),a=>Ring(a,Up*.076f,1.91f,Red,20,.09f));
                    unit[i+4]=Part("练习落石",O,a=>{
                        a.Ball(O,P(.69f,.67f,.79f),Indigo,7);
                        a.Ball(P(.23f,.164f,-.258f),P(.552f,.459f,.476f),Navy,6);
                        a.TrialCord(P(-.496f,-.213f,.29f),P(-.287f,-.722f,.137f),P(.131f,-.529f,-.325f),.057f,.025f,Wood,4);
                    });
                }
                Add(2,"侧巷分灯",P(-5.24f*flip,5.5f),Kind.Lamp,1);
                Add(3,"搭起挡板",P(5.19f*flip,5.51f),Kind.Wheel,1);
                Add(4,"点答灯",P(0,14.1f),Kind.Lamp,2);
                unit[6]=Part("挡石板",P(0,8.5f,2.48f),a=>a.Box(O,P(9.94f,2.78f,.18f),Teal));
                Cutaway(unit[6]);
                unit[6].gameObject.SetActive(false);
                for(int i=-1;i<=1;i+=2)Post(art,P(i*5.91f,10.87f),2.51f,Teal);
                Ring(art,P(0,12.84f,.067f),1.78f,Mint);
            }
            void Escort(int key,float dt)
            {
                if((key==0||key==1)&&group<0){
                    group=key;if(flags==0)order=group==0?1:2;
                    column=stops[key].p;dry=column;pastFlank=false;g.Note("慢一步，让队尾跟上你");
                }
                if(key==2){divert=true;Seal(2);}
                if(key==3){screen=true;Seal(3);unit[6].gameObject.SetActive(true);}
                if(group>=0){
                    Vector3 target=feet;
                    if(group==1&&divert&&!pastFlank&&feet.z>7.2f){
                        var side=P(-4.92f*flip,10.12f);
                        if(Range(column,side)<.79f)pastFlank=true;
                        else target=side;
                    }
                    if(Range(column,feet)>8.1f){g.Note("回头接一下队尾");}
                    else if(Range(column,target)>.64f)column=Vector3.MoveTowards(column,target,dt*3.09f);
                    unit[group].localPosition=column;
                    if(column.z>=12.01f&&Abs(column.x)<2.36f){
                        flags|=1<<group;Seal(group);column=P((group==0?-1:1)*1.14f,13.17f);
                        unit[group].localPosition=column;group=-1;Pulse(column);g.Note("队列抵达背风台");
                    }
                }
                for(int i=0;i<2;i++){
                    float t=Repeat(time+1.21f*i,3.14f);
                    Vector3 impact=unit[2+i].localPosition;
                    unit[2+i].gameObject.SetActive(t<1.83f);
                    unit[4+i].localPosition=impact+Up*Max(screen?3.14f:.53f,5.31f-t*t*1.59f);
                    unit[4+i].gameObject.SetActive(t<2.08f);
                    if(group>=0&&!screen&&t>1.7f&&t<1.98f&&Range(column,impact)<1.93f){
                        Fail("队尾碰到落石 · 回灯台接回这一队");column=stops[group].p;
                        unit[group].localPosition=column;group=-1;
                    }
                }
                if(key==4){
                    if(flags==3){Win(2,order);return;}
                    Fail("还有一队没到背风台");
                }
                Guide(flags==3?"两队平安到达，点亮答灯":
                    group<0?"在桥头接队，按旗向选侧灯或挡板":
                    !screen?"带队走过风口 · 避开落石圈或搭挡板":"跟着分灯转向，带队尾走进背风台");
            }
        }
    }
}
