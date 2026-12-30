using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        sealed partial class TrialRoom
        {
            // The second grip follows the first at a finite speed. Both grips
            // must pass the same openings, so running straight up the middle fails.
            Vector3 tail,front,rest,previousSpeed;
            float water=1,tilt,settled;
            bool cloth=>level==10;
            bool beam=>level==20&&flip<0;
            int frontCheck,tailCheck,drops;
            float Span=>beam?2.39f:cloth?1.98f:1.68f;
            static float Ramp(float z)=>Clamp01((z-8)*.25f)*1.02f;
            Vector3 Bed(float x,float z)=>P(x,z,cloth?0:Ramp(z));
            Vector3 Arch(int i)=>Bed((i==0?1:-1)*3.29f*flip,i==0?6.8f:11.24f);
            float Mouth(int i)=>i==0?2.04f:1.53f;
            void BuildCargo()
            {
                rest=Bed(0,4.65f);
                if(cloth){
                    for(int i=0;i<2;i++){
                        var p=P((i==0?-1:1)*4.28f,2.84f);
                        Add(i,i==0?"左结松线":"右结松线",p,Kind.Knot,2);
                        Rope(art,p+Up*.74f,rest+Up*.82f,Gold,.19f,.045f);
                    }
                    Add(2,"单纹副绳",P(0,2.05f),Kind.Handle,1);
                    Add(3,"托住远扣",P(-flip*2.29f,4.24f),Kind.Plate,2);
                }else{
                    Add(1,"补水口",P(-4.55f,3),Kind.Bowl,0);
                    if(beam)Show(1,false);
                    Add(2,"收回运输架",P(4.89f,2.91f),Kind.Wheel,1);
                }
                Add(4,cloth?"抬布":beam?"握住长梁":"抬水箱",rest,Kind.Plate,0);
                var goal=Bed(0,14.61f);
                Add(5,cloth?"挂布":"稳放过秤",goal,Kind.Plinth,2,1.54f);
                Ring(art,goal+Up*.044f,1.29f,Gold,20,.075f);
                var prev=rest;
                for(int i=0;i<2;i++){
                    var p=Arch(i);
                    for(int s=-1;s<=1;s+=2){
                        var edge=p+X*(Mouth(i)*s);
                        Post(art,edge,1.84f,Teal);
                        var end=p;end.x=s*7.19f;
                        var rail=(edge+end)*.5f+Up*.49f;
                        art.Box(rail,P(Abs((end-edge).x),.18f,.84f),cloth?Berry:Wood);
                        WorkRail(art,edge+Up*.49f,end+Up*.49f,cloth);
                        art.Block(rail,P(Abs((end-edge).x),.18f,1.19f));
                        Lamp(art,edge+Up*2.18f,Gold);
                    }
                    Pointer(art,p+Up*.1f,Z,Cream,1.33f);
                    unit[i]=Part("承重灯",p+Up*2.57f,a=>Lamp(a,O,Mint));
                    unit[i].gameObject.SetActive(false);
                    PaintRoad(prev,p);prev=p;
                }
                PaintRoad(prev,goal);
                unit[2]=Part("双端握架",rest,a=>{
                    for(int s=-1;s<=1;s+=2){
                        var p=X*s*.31f;
                        a.Rod(p-Z*(Span*.51f),p+Z*(Span*.53f),.044f,.044f,Wood);
                        a.Beam(p-Z*(Span*.45f),p+Z*(Span*.45f),.079f,.083f,Brass);
                    }
                    if(cloth)Brocade(a);
                    else if(beam)JointBeam(a,Span);
                    else Tank(a);
                });
                unit[3]=Part("随行轮架",rest,a=>{
                    for(int s=-1;s<=1;s+=2){
                        Wheel(a,P(.35f*s,0,.21f),.21f,Teal);
                        Post(a,P(.31f*s,0),.7f,Wood);
                    }
                    a.Box(Up*.64f,P(1.03f,.5f,.14f),Brass);
                    a.TrialCord(P(-.403f,0,.558f),P(0,-.116f,.021f),P(.403f,0,.558f),.048f,.048f,Teal);
                    a.Rod(P(-.41f,0,.208f),P(.41f,0,.208f),.053f,.053f,Wood);
                });
                if(!cloth&&!beam)unit[4]=Part("剩余水量",rest,WaterFill);
                PlaceCargo();
            }
            void PaintRoad(Vector3 from,Vector3 to)
            {
                for(int j=1;j<6;j++){
                    var point=Vector3.Lerp(from,to,j/6f);
                    point=Bed(point.x,point.z);
                    art.Rod(point+Up*.018f,point+Up*.041f,.121f,.1f,Cream);
                }
            }
            void PlaceCargo()
            {
                front=rest;tail=rest-Z*Span;tail.y=cloth?0:Ramp(tail.z);
                tilt=0;previousSpeed=O;settled=0;
                stops[4].p=rest;stops[4].model.localPosition=rest;Show(4,true);
                RenderCargo();
            }
            void DropCargo()
            {
                if(!held)return;
                held=false;drops++;frontCheck=tailCheck;
                if(!cloth&&water<.69f){water=1;run.assist|=1;g.Note("箱已放回架脚，旁侧水口自动补满");}
                PlaceCargo();
            }
            void RenderCargo()
            {
                var dir=front-tail;
                var q=dir.sqrMagnitude>.01f?Quaternion.LookRotation(dir):Quaternion.identity;
                unit[2].localPosition=(front+tail)*.5f+Up*.71f;unit[2].localRotation=q;
                unit[3].localPosition=tail;unit[3].localRotation=Quaternion.Euler(0,Heading(dir),0);
                if(unit[4]){
                    unit[4].localPosition=unit[2].localPosition;unit[4].localScale=P(1,1,water);
                    unit[4].localRotation=Quaternion.Euler(0,Heading(dir),tilt*12);
                }
            }
            bool CrossGrip(Vector3 from,Vector3 to,ref int progress)
            {
                for(int i=0;i<2;i++){
                    var p=Arch(i);
                    if((from.z-p.z)*(to.z-p.z)>0||Abs(to.z-from.z)<.0001f)continue;
                    float x=Lerp(from.x,to.x,InverseLerp(from.z,to.z,p.z));
                    if(Abs(x-p.x)>Mouth(i)-.12f)return false;
                    if(progress==i&&to.z>=p.z)progress++;
                    if(progress==i+1&&to.z<p.z)progress--;
                }
                return true;
            }
            void Cargo(int key,float dt)
            {
                if(cloth){
                    if(key==0||key==1){
                        int bit=1<<key;
                        if((flags&bit)==0){flags|=bit;Set(key,"解开承重结");}
                        else {flags|=bit<<2;Seal(key);}
                    }
                    if(key==2){Fail("单纹副绳没有承重，请松双结");DropCargo();return;}
                    if(key==3){
                        if((flags&12)!=12){Fail("两根承重线都要先松再解");return;}
                        Stamp(3);
                    }
                    Echo(dt);
                }else{
                    if(key==1){water=1;run.assist|=1;g.Note("箱内已补满");}
                    if(key==2){DropCargo();g.Note("运输架已回到上一处架脚");}
                }
                if(!held&&key==4){
                    if(cloth&&!shadow){Fail("先解双结，借影托住远扣");return;}
                    held=true;Show(4,false);Pulse(rest);
                }
                if(!held){
                    Guide(cloth?((flags&12)!=12?"左右双结先松再解，每端做两次":!shadow?"踩远扣，点借影，再去抬布":"走到中间印记抬布"):
                        beam?"握长梁 · 沿点线转弯，尾架也要过门":"抬水箱 · 沿点线走，急转会洒水");return;
                }
                var last=front;front=feet;
                var next=tail;
                var d=Flat(front-tail);
                if(d.magnitude>Span){
                    var target=front-d.normalized*Span;
                    next=Vector3.MoveTowards(tail,target,dt*(g.walking?2.5f:4.03f));
                }else if(g.velocity.sqrMagnitude<.09f&&d.magnitude>1.21f)
                    next+=d.normalized*dt*.51f;
                next.y=cloth?0:Ramp(next.z);
                int passed=tailCheck;
                if(!CrossGrip(last,front,ref frontCheck)||!CrossGrip(tail,next,ref tailCheck)||
                    Range(front,next)>Span+.97f||!g.grounded&&g.offTime>.24f){
                    Fail("尾端碰到护角，货物放回最近架脚");DropCargo();return;
                }
                tail=next;
                if(tailCheck>passed){
                    rest=Arch(tailCheck-1)+Z*.98f;rest.y=cloth?0:Ramp(rest.z);
                    dry=rest;unit[tailCheck-1].gameObject.SetActive(true);Pulse(tail);
                }
                float lateral=Vector3.Cross(Flat(front-tail).normalized,g.velocity-previousSpeed).y;
                previousSpeed=g.velocity;tilt=MoveTowards(Clamp(tilt+lateral*.31f,-1.6f,1.6f),0,dt*1.65f);
                if(!cloth&&!beam){
                    water=Max(0,water-Max(0,Abs(tilt)-.74f)*dt*.083f-Max(0,g.pace-4)*dt*.064f);
                    if(water<.69f){Fail("水面低于刻线，先在架脚补水");DropCargo();return;}
                }
                settled=g.velocity.magnitude<.19f&&Abs(tilt)<.22f?settled+dt:0;
                RenderCargo();
                if(key==5){
                    if(frontCheck<2||tailCheck<2){Fail("两端都要过两处护角，等架轮越过");return;}
                    if(settled<.32f){g.Note("放开方向，等液面和架轮停稳");return;}
                    held=false;Erase();Win(1,flip>0?1:2,drops==0&&(cloth||!beam&&run.assist==0));
                    return;
                }
                Guide(tailCheck==2?"到秤前松开方向，站稳后交付":
                    frontCheck!=tailCheck?"向前半步，让后端也穿过护角":
                    tailCheck==0?"沿点线绕过宽角，带后端穿门":"斜身过第二弯，等尾端回正");
                if(!cloth&&!beam&&run.stageTicks%15==1)run.stats="水量 "+RoundToInt(water*100)+"%   标线 69%   过弯 "+tailCheck+" / 2";
            }
        }
    }
}
