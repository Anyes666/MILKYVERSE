using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        static readonly int[][] Scatters={
            new[]{1,6,11,16,23,26,28,30},new[]{2,4,6,9,12,15,17,19},
            new[]{1,5,7,10,14,18,23,30},new[]{2,6,9,12,18,24,27,33}};
        static readonly int[][] Courses={
            new[]{2,6,11,16,21,26,30,0},new[]{2,6,9,12,15,18,20,0},
            new[]{2,5,10,15,18,21,25,30,0},new[]{3,6,9,12,15,18,24,27,33,0}};
        static readonly int[] LensId={1880,1857,1941,1869};
        static readonly string[] Races={"桥下风声","七岛飞邮","从水底到花顶","踏过七道潮"};
        static readonly int[] TimeGoal={52,76,107,92};
        static readonly string[] Charms={"无挂饰","燕羽扣","铸潮钉","鲸歌铃"};
        static readonly string[] CharmBody={"收集星贝，换一枚旅途挂饰","奔跑与滑翔消耗降低三分之一","击破架势的力度增加四分之一","采到星贝或通过赛点，为全队疗伤"};
        static readonly int[] Need={0,3,10,18};
        Vector3 startLine,mark;
        bool raceOn,tracked,atStart;
        string pin="",goName="";
        float lookoutTime,lookoutAngle;
        int check,starRun;
        float raceTime,starDelay,rush,linger;
        Spot nearby;
        Vector3 Checkpoint=>Area.walk[Courses[Zone][Clamp(check,0,Courses[Zone].Length-1)]];
        Vector3 AimPoint=>raceOn?Checkpoint:tracked?GuideStep(mark):mark;
        bool HasPoint=>raceOn||tracked;
        string AimName=>raceOn?"赛点 "+(check+1)+" / "+Courses[Zone].Length:pin;
        int Count=>TideBook.Bits(book.shells[Zone]);
        bool Found(int index)=>(book.shells[Zone]&(1<<index))!=0;

        void PrepareSpots(Field f)
        {
            foreach(int index in Scatters[f.number])f.stars.Add(f.layout.walk[index]);
            foreach(var spot in f.layout.spots)
                if(spot.id==LensId[f.number]){f.lens=spot.pos;f.lensName=spot.name;}
        }
        void ShowShells()
        {
            for(int i=0;i<field.stars.Count;i++)field.beacon.Shell(i,field.stars[i],!Found(i)&&!raceOn);
            field.beacon.Shell(15,startLine,!raceOn);
            field.beacon.Shell(16,raceOn?Checkpoint:Vector3.zero,raceOn);
        }
        void ResetTrail()
        {
            raceOn=tracked=atStart=false;raceTime=0;check=starRun=0;rush=linger=0;
            nearby=null;goName=pin="";delayNote=0;lookoutTime=0;
            startLine=Area.walk[0]+Vector3.right*2.34f+Vector3.forward*.58f;
            if(!Ground(startLine,.48f,.7f,out float height)||Occupied(startLine))startLine=Area.walk[0]+Vector3.forward*1.49f;
            else startLine.y=height;
            ShowShells();
        }
        void SetPoint(Vector3 point,string label)
        {
            tracked=true;mark=point;pin=label;Note("已标记  ·  "+label);
        }
        void StartRace()
        {
            if(InBattle)return;
            check=0;raceTime=0;raceOn=true;tracked=false;ShowShells();
            sound.Cue("discover");runFuel=100;rush=2.5f;
            Announce(Races[Zone],1.58f);Note("跟着金色路标跑完一圈，每到一站补满体力",3.16f);
        }
        void StopRace(bool success)
        {
            if(!raceOn)return;
            raceOn=false;ShowShells();
            if(!success){Note("本次巡游已结束，可以回起点重试");return;}
            int time=RoundToInt(raceTime*100);bool win=time<=TimeGoal[Zone]*100;
            bool record=book.bestTime[Zone]==0||time<book.bestTime[Zone];
            if(record)book.bestTime[Zone]=time;
            book.trails[Zone]++;
            Announce(win?"乘风金印":"巡游完成");
            Note((record?"个人最佳  ·  ":"用时  ·  ")+raceTime.ToString("0.00")+" 秒",3.6f);
            sound.Cue("victory");Remember();
        }
        void CatchStar(int i)
        {
            if(i>=0){
                if(Found(i))return;
                book.shells[Zone]|=1<<i;field.beacon.Shell(i,field.stars[i],false);
                starRun=starDelay>0?starRun+1:1;starDelay=10;
                if(starRun>=3){rush=5;starRun=0;Note("三连拾取  ·  获得顺风加速");}
                if(Count==field.stars.Count){Announce(Region[Zone]+"  ·  星贝集齐");sound.Cue("victory");}
                for(int n=1;n<Need.Length;n++)if(book.Total==Need[n]){
                    book.charm=n;Note("新挂饰  ·  "+Charms[n]+"已佩戴",3.1f);
                }
                Remember();
            }else{
                check++;rush=Max(1.61f,rush);
                if(check>=Courses[Zone].Length)StopRace(true);
                else ShowShells();
            }
            runFuel=100;
            foreach(var id in book.party){Replenish(id,10);if(book.charm==3)Heal(id,12);}
            field.beacon.Pulse(pos+Up*.55f,new Color(1,.81f,.33f),1.3f);
            sound.Cue("loot");FloatText(i>=0?"星贝  "+Count+" / 8":"顺风",pos+Up*1.4f,new Color(1,.914f,.6f),2);
        }
        string SpotVerb(Spot s)
        {
            if(s==null)return "";
            if(s.id==LensId[Zone])return "观景  ·  "+s.name;
            if(s.id==1936)return "展开埠口地图";
            return s.name+"  ·  "+field.cast.Verb(s);
        }
        void UseSpot(Spot s)
        {
            if(s==null)return;
            string verb=field.cast.Verb(s);
            Vector3 spot=field.cast.Contact(s);
            field.cast.Use(s,pos);
            if(!book.met.Contains(s.id)){book.met.Add(s.id);Remember();}
            linger=.24f;
            if(field.cast.Riding){
                sound.Cue(s.type==Site.Whale?"whale":s.type==Site.Boat?"boat":"wind");
                Announce(s.name,1.76f);Guard();pose.Snap();return;
            }
            yaw=Heading(spot-pos);field.beacon.Pulse(spot+Up*.57f,Hero.Tint,.81f);
            if(s.type==Site.Whale){
                if(verb=="向鲸招手"){Emote("Greet",1.71f);sound.Cue("whale");Note("等它游近，再登上鲸背",3.2f);}
                else Note("听，它正在回应你",1.6f);
                return;
            }
            if(s.id==LensId[Zone]){OpenGlass();return;}
            if(s.id==1936){Panel(Page.Map);return;}
            if(s.type==Site.Resident){
                sound.Cue("discover");Emote("Greet",1.5f);
                if(s.id==2002||s.id==2006){
                    foreach(int id in book.party)Heal(id,42);
                    sound.Cue("heal");Note("刚出锅的热牛奶  ·  全队恢复体力");
                }else if(s.target!=Vector3.zero&&!raceOn)SetPoint(s.target,s.id==2001?"回响谷山口":s.name+"指的方向");
                else Note(s.name+"  ·  "+verb);
                return;
            }
            Emote("Offer",1.21f);sound.Cue("gadget");
            if(s.target!=Vector3.zero&&!raceOn){
                cameraYaw=Heading(s.target-pos);SetPoint(s.target,verb);
            }else if(s.id==1946||s.id==1852){
                foreach(int id in book.party){Replenish(id,80);coolE[id]=0;}
                Note("试过工坊器具，战技已就绪");
                if(!raceOn)SetPoint(new Vector3(39,0,-10),"挂穗试刃");
            }else{
                rush=6.4f;runFuel=100;
                Note(verb+"  ·  脚步变轻了");
            }
        }
        void Explore(float dt)
        {
            starDelay-=dt;rush-=dt;ScanValley();
            if(raceOn){
                raceTime+=dt;
                if((Checkpoint-pos).sqrMagnitude<2.45f*2.45f)CatchStar(-1);
            }else{
                for(int n=0;n<field.stars.Count;n++){
                    if(!Found(n)&&(pos-field.stars[n]).sqrMagnitude<1.27f*1.27f)CatchStar(n);
                }
            }
            if(AtMarkedPoint()){
                if(Zone==1&&pin==Skywatch){
                    Note("抬头看西南侧，碧翅巡龙正绕着云台飞",3.4f);
                    if(autoRun&&cameraIdle>.8f)foreach(var creature in Area.spots)if(creature.id==1855){
                        lookoutAngle=Heading(creature.pos-pos);lookoutTime=1.25f;
                        break;
                    }
                }else Note("已抵达  ·  "+pin);
                tracked=autoRun=false;
            }
            if(!book.taught&&(pos-Area.spawn).sqrMagnitude>36){book.taught=true;Remember();}
            foreach(var label in Area.labels){
                if((label.pos-pos).sqrMagnitude>4.4f*4.4f)continue;
                if(lastArea!=label.name){
                    lastArea=label.name;
                    if(!raceOn&&!InBattle&&delayBanner<0&&label.pos!=Area.spawn)Announce(label.name,1.91f);
                }
                break;
            }
            atStart=!raceOn&&!InBattle&&(pos-startLine).sqrMagnitude<1.67f*1.67f;
            nearby=grounded&&!markedTable?field.cast.Near(pos):null;
            string local=Zone==0&&!raceOn&&grounded?FieldAction():Zone==2?(RoseVerb()??PetalVerb()):Zone==1||Zone==3?CloudVerb():null;
            goName=local??(nearFoe!=null?(nearFoe.mind==Mind.Yield?"再战":"挑战")+"  ·  "+nearFoe.site.name:
                   nearby!=null?SpotVerb(nearby):atStart?"巡游计时  ·  "+Races[Zone]:AtOriginal?(atTable?"长桌  ·  坐下":"行记 · "+SiteName(closest)):"");
            if(!tapUse||linger>0||!grounded||act>=0||InBattle&&nearFoe==null&&local==null)return;
            if(local!=null&&(Zone==0?UseFieldAction():Zone==2?(RoseUse()||PetalUse()):CloudUse())){linger=.20f;return;}
            if(nearFoe!=null)StartDuel(nearFoe);
            else if(nearby!=null)UseSpot(nearby);
            else if(atStart)StartRace();
            else if(AtOriginal){if(atTable)OpenHearth();else ReadHere();}
        }
    }
}
