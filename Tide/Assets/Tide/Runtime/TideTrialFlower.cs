using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        bool StoreSketch(string strokes)
        {
            if(!saveAllowed||!WriteAccess||book.readOnly){Note("手记只读，本次留痕不保存");return false;}
            var before=book.trials;
            var row=before??new TideTrialRecord();
            string left=row.leftSketch,right=row.rightSketch;
            if(TideTrialRecord.SameSketch(left,strokes)||TideTrialRecord.SameSketch(right,strokes)){
                Note("这幅留痕已经保存在手记里了");return true;
            }
            if(string.IsNullOrEmpty(left))row.leftSketch=strokes;
            else if(string.IsNullOrEmpty(right))row.rightSketch=strokes;
            else {Note("两幅留痕都在，旧画将保留");return false;}
            bool dirty=changed;float oldTimer=autosave;
            book.trials=row;Remember();
            if(Save()){Note("这幅留痕已另存");return true;}
            row.leftSketch=left;row.rightSketch=right;book.trials=before;
            changed=dirty;autosave=oldTimer;
            Note("留痕未保存，原画仍在，可再试一次",4);
            return false;
        }
        sealed partial class TrialRoom
        {
            int routeChoice,activePiece=-1;
            float ride,west,east;
            bool siding,braking;
            string strokes="";
            int startDrop=-1;
            readonly byte[] lineSymbols=new byte[16];
            void BuildFlower()
            {
                switch(level){
                case 7:
                    for(int i=0;i<2;i++){
                        int s=i==0?-1:1;
                        var p=P(s*3.91f,3.44f);
                        Add(i,i==0?"四瓣花盆":"五瓣花盆",p,Kind.Flower,i+1);
                        var box=P(s*3.91f,12.21f,.78f);
                        int petals=flip>0?i+1:2-i;
                        Add(i+2,"窗底缺口",box,Kind.Plinth,petals);
                        art.Floor(box-P(0,.05f),new Vector2(3.45f,3.67f),.29f,Teal);
                        art.Path(P(box.x,7.85f),P(box.x,10.45f,.78f),3.45f,.3f,Teal);
                        var water=P(s*3.91f,6.54f,.04f);
                        art.Rod(water,water+Up*.017f,1.49f,1.49f,Sea,24);
                        Ring(art,water+Up*.04f,1.46f,Mint);
                        for(int j=0;j<3+petals;j++){
                            var q=water+Ahead(j*360f/(3+petals))*.62f;
                            art.Ball(q+Up*.05f,P(.28f,.29f,.064f),Cream);
                        }
                        Pointer(art,water+Up*.121f,Z,Gold,.88f);
                        GardenWindow(art,box+Z*.59f);
                        for(int k=-1;k<=1;k+=2){
                            var edge=box+X*(k*1.587f);
                            art.Beam(edge-Z*1.811f,edge+Z*1.741f,.097f,.073f,Gold);
                            art.Beam(edge-Z*1.761f,P(edge.x,7.85f),.097f,.073f,Gold);
                        }
                    }
                    unit[0]=Part("绕行扇影",O,a=>{
                        a.Ball(O,P(1.33f,.47f,.021f),Navy);
                        for(int i=-1;i<=1;i+=2)a.Ball(X*i*1.01f,P(.69f,.82f,.025f),Navy);
                    });break;
                case 8:
                    for(int j=0;j<2;j++){
                        var p=P((j==0?-1:1)*3.44f,j==0?4.32f:8.43f);
                        Add(j,j==0?"转上街镜":"转水面镜",p,Kind.Mirror,j+1);
                        for(int i=-1;i<=1;i++)Pointer(art,p+P(1.14f*i,1.7f,.08f),P(i*.47f,1),Gold,.71f);
                        unit[j]=RayPiece(Gold);
                    }
                    Add(2,"核对三窗",P(5.55f,12.7f),Kind.Plinth,3);
                    Add(3,"复原镜位",P(-5.36f,10.76f),Kind.Wheel,0);
                    for(int j=0;j<3;j++){
                        var p=P((j-1)*3.39f,13.18f,j==1?2.36f:1.51f);
                        Cutaway(Part("花钟窗框",O,a=>ClockWindow(a,p)));
                        unit[2+j]=Part("花钟窗格",p-P(0,.18f),a=>{
                            Wheel(a,O,.82f,Gold,16);Bloom(a,-Z*.19f,Pink);
                        });
                        Cutaway(unit[2+j]);
                    }
                    unit[5]=RayPiece(Mint);unit[6]=RayPiece(Mint);
                    break;
                case 10:BuildCargo();break;
                case 11:
                    Add(0,"扳动岔道",P(0,7.03f),Kind.Handle,1);
                    Add(1,"放件上轨",P(0,3.49f),Kind.Plinth,0);
                    Add(2,"收回执",P(0,14.14f),Kind.Bowl,0);
                    Add(3,"撤回上一件",P(3.71f,4.19f),Kind.Wheel,0);
                    Track(art,P(0,3.44f,.14f),P(0,7,.14f));
                    for(int j=0;j<3;j++){
                        var p=P((j-1)*4.7f,11.46f,.09f);
                        Track(art,P(0,7,.14f),p);
                        art.TrialTurn(p,12,(-.087f,.741f,Navy),(.058f,.77f,Brass),(.255f,.626f,Teal),(.314f,.678f,Gold),(.34f,.689f,Wood));
                        Lamp(art,p+Up*.74f,j==1?Mint:Gold);
                        Stripe(art,p+P(0,-.53f,.46f),j+1,Cream);
                        int count=j+1;
                        unit[j]=Part("分拣件",P(0,3.22f,1.02f),a=>Package(a,O,count));
                    }
                    unit[3]=Part("轨面箭头",P(0,7.18f,1.27f),a=>Pointer(a,Z*.63f,Z,Gold,1.45f));
                    break;
                case 12:
                    Add(0,"西侧分轨",P(-4.62f,5.11f),Kind.Handle,1);
                    Add(1,"东侧分轨",P(4.62f,5.11f),Kind.Handle,2);
                    Add(2,"放长车",P(-1.56f,3.34f),Kind.Bell,2);
                    Add(3,"放短车",P(1.56f,3.34f),Kind.Bell,1);
                    Add(4,"刹车复位",P(0,6.26f),Kind.Wheel,0);
                    for(int j=-1;j<=1;j+=2){
                        var pad=P(5.92f*j,8.91f,.29f);
                        art.Rod(pad-Up*.27f,pad,.89f,.72f,Wood);
                        Bloom(art,pad+Up*1.47f,j<0?Pink:Cream);
                        Post(art,pad,1.12f,Teal);
                        var s=j;
                        unit[j<0?0:1]=Part(j<0?"长花车":"短花车",pad,a=>{
                            float length=s<0?2.21f:1.26f;
                            SnailCar(a,s,length);
                        });
                    }
                    for(int s=-1;s<=1;s+=2){
                        var shift=P(0,s*.31f,.08f);
                        art.Beam(P(-6,8.91f)+shift,P(6,8.91f)+shift,.088f,.095f,Brass);
                        for(int side=-1;side<=1;side+=2){
                            var buffer=P(side*3.07f,11.02f);
                            art.Beam(P(side*4.99f,8.91f)+shift,buffer+shift,.079f,.089f,Teal);
                            art.Beam(buffer+shift,P(side*1.06f,8.91f)+shift,.079f,.089f,Teal);
                        }
                    }
                    for(int j=-11;j<=11;j++)art.Box(P(j*.5f,8.91f,.041f),P(.16f,1.1f,.07f),Wood);
                    break;
                case 13:
                    for(int i=0;i<6;i++){
                        var p=P((i%3-1)*3.54f,i<3?4.54f:9.39f);
                        int symbol=Symbol(i);
                        Add(i,symbol==1?"单珠":symbol==2?"双珠":"三珠",p,Kind.Drop,symbol);
                        var j=i;
                        unit[i]=Part("折窗",p+P(0,.83f,1.26f),a=>{
                            a.Box(O,P(2.39f,.079f,2.26f),Teal);
                            a.Block(O,P(2.39f,.118f,2.4f));
                            a.Box(-Z*.069f,P(2.2f,.074f,2.02f),Sea);
                            FogPane(a);
                            for(int m=0;m<6;m++){
                                var drop=P(.86f*Cos(m*2.4f),-.128f,.91f*Sin(m*2.4f));
                                a.Ball(drop,P(.053f,.039f,.078f),Mint);
                                a.Beam(drop+Up*.03f,drop+Up*.16f,.025f,.027f,Mint);
                            }
                            Stripe(a,P(0,-.15f,.38f),Symbol(j),Cream);
                            for(int s=-1;s<=1;s+=2){
                                Post(a,P(s*1.15f,0,-1.22f),2.37f,Wood);
                                a.Beam(P(.86f*s,-.13f,-.89f),P(.52f*s,-.13f,-.35f),.041f,.034f,Cream);
                                a.Beam(P(.67f*s,-.13f,-.87f),P(.34f*s,-.13f,-.38f),.04f,.033f,Mint);
                            }
                            a.Box(Up*1.11f,P(2.63f,.19f,.123f),Brass);
                            Bloom(a,P(0,-.18f,1.17f),Pink,Symbol(j)+3);
                        });
                    }
                    Add(6,"向左转窗",P(-3.52f,13.18f),Kind.Wheel,1);
                    Add(7,"向右转窗",P(3.52f,13.18f),Kind.Wheel,2);
                    Add(8,"撤回一笔",P(0,6.97f),Kind.Bowl,0);
                    Add(9,"自由留痕",P(-5.85f,7.15f),Kind.Bell,1);
                    Add(10,"另存留痕",P(5.85f,7.15f),Kind.Bell,2);
                    Add(11,"拓印两层",P(0,13.18f),Kind.Plinth,2);
                    var prior=g.book.trials?.WindowSketch(flip==1);
                    if(!string.IsNullOrEmpty(prior))
                        for(int i=0;i+1<prior.Length;i+=2)
                            art.Beam(stops[prior[i]-'0'].p+Up*.064f,stops[prior[i+1]-'0'].p+Up*.064f,.044f,.037f,Cream);
                    break;
                }
            }
            Transform RayPiece(Color c)=>Part("光路",O,a=>a.Box(Z*.5f,P(.066f,1,.066f),c));
            static void Align(Transform line,Vector3 from,Vector3 to)
            {
                var d=to-from;
                line.localPosition=from;line.localRotation=Quaternion.LookRotation(d);line.localScale=P(1,d.magnitude,1);
            }
            void Flower(int k,float dt)
            {
                switch(level){
                    case 7:Pots(k);break;
                    case 8:Mirrors(k);break;
                    case 10:Cargo(k,dt);break;
                    case 11:Sort(k,dt);break;
                    case 12:Rail(k,dt);break;
                    case 13:Glass(k);break;
                }
            }
            void Pots(int k)
            {
                unit[0].localPosition=P(Sin(time*.82f)*4.3f,6.55f,.092f);
                if(k==0||k==1){
                    if(held){g.Note("先把手里的花盆放好");return;}
                    activePiece=k;prize=stops[k].model;held=true;stops[k].used=true;
                }
                if(held){
                    prize.localPosition=feet+Ahead(g.yaw)*.61f+Up*.37f;
                    if(k==2||k==3){
                        if((k==activePiece+2)==(flip>0)&&feet.y>.52f){
                            prize.localPosition=stops[k].p+Up*.55f;Seal(k);made++;
                        }else{
                            Fail("花瓣与池中倒影不合，花盆已退回架上");
                            prize.localPosition=stops[activePiece].p;stops[activePiece].used=false;
                        }
                        held=false;prize=null;
                        if(made==2){Win(2);return;}
                    }
                }
                Guide(!held?"先取一盆 · 池中花影指向上层花窗":
                    activePiece==0?"沿四瓣倒影前进，登坡放盆":"沿五瓣倒影前进，登坡放盆");
            }
            void Mirrors(int k)
            {
                if(k==0)angle=(angle+1)%3;
                if(k==1)hook=(hook+1)%3;
                if(k==3){angle=(flags&1)==0?0:flip>0?2:1;hook=(flags&2)==0?0:flip>0?1:2;}
                bool one=angle==(flip>0?2:1),two=hook==(flip>0?1:2);
                if(one)flags|=1;if(two)flags|=2;
                var p=stops[0].p+Up*1.18f;var q=stops[1].p+Up*1.18f;
                stops[0].model.localRotation=Quaternion.Euler(0,(angle-1)*38,0);
                stops[1].model.localRotation=Quaternion.Euler(0,(hook-1)*38,0);
                Align(unit[0],p,one?q:p+P((angle-1)*1.56f,4,.68f));
                Align(unit[1],q,two?unit[3].localPosition:q+P((hook-1)*2.4f,3));
                Align(unit[5],p,unit[2].localPosition);
                Align(unit[6],q,unit[4].localPosition);
                unit[1].gameObject.SetActive(one);unit[5].gameObject.SetActive(one);unit[6].gameObject.SetActive(two);
                unit[2].gameObject.SetActive(one);unit[3].gameObject.SetActive(one&&two);unit[4].gameObject.SetActive(two);
                if(k==2){
                    if(one&&two){Win(3);return;}
                    Fail(!one?"第一束没有落到第二面镜":"花钟中窗还缺一束水面光");
                }
                Guide(!one?"转左侧镜，让光束接到右侧立镜":!two?"再转右镜，点亮中间的花钟":"沿右墙核对同时亮起的三扇窗");
            }
            int Shipment=>flip>0?(made+2)%3:(4-made)%3;
            void Sort(int k,float dt)
            {
                int piece=Shipment;
                for(int i=0;i<3;i++)unit[i].gameObject.SetActive(piece==i);
                if(k==0){
                    if(held){g.Note("信件在轨，先等回线");return;}
                    routeChoice=(routeChoice+1)%3;
                }
                if(k==3&&held){held=false;made=Max(0,made);ride=0;g.Note("当前件已退回");}
                if(k==1&&!held&&made<3){held=true;ride=0;}
                var hub=P(0,7,.91f);var box=P((routeChoice-1)*4.7f,11.46f,1.13f);
                unit[3].localRotation=Quaternion.LookRotation(box-hub);
                var origin=P(0,3.22f,1.06f);
                if(held){
                    ride+=dt*.67f;
                    unit[piece].localPosition=ride<.46f?Vector3.Lerp(origin,hub,ride/.46f):
                        ride<=1?Vector3.Lerp(hub,box,(ride-.46f)/.54f):Vector3.Lerp(box,origin,(ride-1)*2.1f);
                    if(ride>=1&&routeChoice==piece){
                        held=false;made++;Pulse(box);
                        if(made==3){for(int j=0;j<3;j++)unit[j].gameObject.SetActive(false);Set(1,"信件已送达");}
                    }else if(ride>=1.5f){held=false;Fail(piece==1?"自动盖章件须退件":"回执角与灯纹不符，已由回线退回");}
                }else unit[piece].localPosition=origin;
                if(k==2){
                    if(made==3){Win(3);return;}
                    Fail("三张回执要一起收回");
                }
                if(made==3)for(int i=0;i<3;i++)unit[i].gameObject.SetActive(false);
                Guide(made==3?"到三盏灯后面收回执":held?"观察小车经过岔口和门灯":
                    piece==1?"双纹自动盖章件 · 中路退件轨":piece==0?"单纹回执角 · 看轨面箭头后放件":"三纹回执角 · 看轨面箭头后放件");
            }
            Vector3 Train(float progress,int side,bool park)
            {
                float z=8.91f+(park?2.11f*Clamp01(1-Abs(progress-3.02f)/2.11f):0);
                return P(side*(5.92f-progress),z,.15f);
            }
            void Rail(int k,float dt)
            {
                if(k==4){west=east=0;flags=0;routeChoice=0;siding=braking=false;}
                if(k==0||k==1){
                    if(west>1.01f||east>1.01f){g.Note("轮轴已过岔点，先复位");return;}
                    routeChoice=k+1;
                    Pulse(stops[k].p);
                }
                if(k==2||k==3)flags|=1<<(k-2);
                bool left=routeChoice==1;
                if(!braking){
                    float a=flip>0?2.58f:3.48f;
                    float b=flip>0?3.48f:2.58f;
                    if((flags&1)!=0)west=Min(11.84f,west+a*dt);
                    if((flags&2)!=0)east=Min(11.84f,east+b*dt);
                    if(routeChoice!=0){
                        if(left&&east<10.92f)west=Min(west,3.02f);
                        if(!left&&west<10.92f)east=Min(east,3.02f);
                        siding=left?west>=3.01f:east>=3.01f;
                    }
                    if(routeChoice==0&&west+east>=9.62f||
                       routeChoice!=0&&!siding&&(left?east:west)>6.28f){
                        braking=true;Fail("道岔没让开，双车自动刹停 · 到手轮复位");
                    }
                }
                unit[0].localPosition=Train(west,-1,left);
                unit[1].localPosition=Train(east,1,routeChoice==2);
                if(west>=11.83f&&east>=11.83f&&siding){
                    methods|=routeChoice;
                    if(++made==2){Win(2,methods);return;}
                    west=east=0;flags=0;routeChoice=0;siding=false;g.Note("首轮已卸货，再换一侧让车");
                }
                Guide(braking?"手轮复位后，先分轨再发车":routeChoice==0?"先选一侧分轨，送一辆车进缓冲位":
                    siding?"轮轴已让开，放另一辆车进共轨":left?"先放西边的车，等它驶进缓冲位":"先放东边的车，等它驶进缓冲位");
            }
            int Symbol(int i)=>i<3?i+1:1+(5-i+run.layout)%3;
            void Glass(int k)
            {
                if(k==9){held=!held;startDrop=-1;Set(9,held?"返回拓印":"自由留痕");}
                if(k>=0&&k<6){
                    if(startDrop<0){startDrop=k;Pulse(stops[k].p);}
                    else{
                        int a=startDrop;startDrop=-1;
                        int clue=Symbol(a);
                        if(!held&&(a/3==k/3||clue!=Symbol(k)||clue==3)){
                            Fail("只擦去这一笔 · 连前后窗上相同的单珠或双珠");return;
                        }
                        if(a==k||strokes.Length>=32){g.Note("这笔没有落下，可先撤回再画");return;}
                        var p=stops[a].p+Up*.82f;var q=stops[k].p+Up*.82f;
                        int line=strokes.Length/2;
                        unit[6+line]=Part(held?"手绘线":"窗纹",O,b=>b.Beam(p,q,.088f,.085f,held?Pink:Gold));
                        strokes+=""+a+k;
                        lineSymbols[line]=held?(byte)0:(byte)clue;
                    }
                }
                if(k==8){
                    if(startDrop>=0)startDrop=-1;
                    else if(strokes.Length>1){
                        strokes=strokes.Substring(0,strokes.Length-2);
                        TrialDrop(unit[6+strokes.Length/2].gameObject);
                    }
                }
                flags=0;
                for(int j=0;j<strokes.Length/2;j++){
                    flags|=lineSymbols[j];
                }
                if(k==10&&strokes.Length>0)g.StoreSketch(strokes);
                if(k==6||k==7){
                    angle=k==6?-1:1;turns++;
                    for(int i=0;i<6;i++)unit[i].localRotation=Quaternion.Euler(0,angle*(i<3?16:-16),0);
                    Physics.SyncTransforms();
                }
                if(k==11){
                    if(flags==3&&turns>0){Win(2,angle<0?1:2,turns==1);return;}
                    Fail("单珠和双珠都连好，再到侧面转窗");
                }
                Guide(held?"自由留痕 · 逐端接笔，可另存或撤回":
                    flags!=3?"前后两层，同数水珠接笔 · 单珠和双珠":
                    turns==0?"到窗侧转一次，叠合两层图案":"走到窗后中央，印下两笔纹样");
            }
        }
    }
}
