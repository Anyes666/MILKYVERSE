using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        Vector2 FromCamera(Vector3 viewport)=>GuiPoint(new Vector2(viewport.x*UiW,viewport.y*UiH));
        bool Project(Vector3 p,out Vector2 pixel)
        {
            Vector3 v=cam.WorldToViewportPoint(p);pixel=FromCamera(v);
            return v.z>cam.nearClipPlane&&pixel.x>12&&pixel.x<W-12&&pixel.y>6&&pixel.y<H-6;
        }
        readonly System.Collections.Generic.List<Rect> busyTags=new System.Collections.Generic.List<Rect>(20);
        void ReserveHud()
        {
            busyTags.Clear();
            if(!field.cast.Riding){
                ReservePart(HudId.Team,TeamBox); ReservePart(HudId.Life,LifeBox);
                ReservePart(HudId.Hit,Mid(W-133,H-136,120,120));
                ReservePart(HudId.Skill,Mid(W-276,H-103,92,92));
                ReservePart(HudId.Burst,Mid(W-386,H-103,91,91));
                ReservePart(HudId.Dash,Mid(W-216,H-241,76,76));
                ReservePart(HudId.Jump,Mid(W-79,H-254,75,75));
                if(Nearest(pos,16)!=null||locked!=null)ReservePart(HudId.Lock,Mid(W-320,H-218,55,55));
                if(DisplayPad){ReservePart(HudId.Stick,StickBox);ReservePart(HudId.Walk,WalkBox);}
            }else ReservePart(HudId.Use,Box(W-313,H-121,277,64));
            ReservePart(HudId.Map,MiniBox);ReservePart(HudId.Region,DistrictBox);
            ReservePart(HudId.Camera,Mid(W-198,54,57,57));ReservePart(HudId.Party,Mid(W-126,54,57,57));
            ReservePart(HudId.Options,Mid(W-54,54,57,57));
            if(Inside)busyTags.Add(Box(14,0,exitEdge,exitY+exitHeight+6));
            if(CanFollow)ReservePart(HudId.Follow,FollowBox);
            if(HasPoint&&!TrialActive&&!InBattle)ReservePart(HudId.Distance,DistanceBox);
            if(delayBanner>0)busyTags.Add(Mid(W*.5f,118,490,70));
            if(goName.Length>0&&!InBattle)ReservePart(HudId.Use,UseBox);
            if(!Project(pos+Up*Hero.height,out Vector2 headAt))return;
            Vector2 feet=FromCamera(cam.WorldToViewportPoint(pos));
            float width=Clamp(Abs(feet.y-headAt.y)*.55f,77,317);
            busyTags.Add(Box(headAt.x-width*.5f,headAt.y-20,width,Max(84,feet.y-headAt.y+22)));
        }
        bool FitsTag(Rect r)
        {
            if(r.xMin<8||r.xMax>W-8||r.yMin<93||r.yMax>H-83)return false;
            foreach(var used in busyTags)if(r.Overlaps(used))return false;
            return true;
        }
        // Keep labels close to their own posts even if the party or instructions cover the anchor.
        bool DockPracticeTag(ref Rect r)
        {
            Rect original=r;
            float x=Clamp(r.x,12,W-252-r.width);
            float y=Max(r.y,218+trayStep);
            for(int k=0;k<6;k++){
                var place=original;
                place.x=x;
                place.y=y+(k%3==0?0:k%3==1?-1:1)*(original.height+6);
                if(k>=3)place.x+=Sign(.5f*W-x)*40;
                if(FitsTag(place)){r=place;return true;}
            }
            return false;
        }
        void Tag(Vector3 p,string label,Color tint,float size=18,string icon="",bool post=false)
        {
            if(!Project(p,out var dot)||dot.y>H-83||dot.y<93)return;
            if(Physics.Linecast(cam.transform.position,p,Walls))return;
            var r=Mid(dot.x,dot.y,label.Length*size+32+(icon==""?0:31),size+16);
            if(!FitsTag(r)){
                var above=Shift(r,0,-r.height-8);
                if(FitsTag(above))r=above;
                else{
                    float shift=dot.x>=W*.5f?-1:1;
                    var side=Shift(r,shift*(r.width*.5f+76),-r.height*.37f);
                    if(!post||!DockPracticeTag(ref r)){
                        if(!FitsTag(side))return;
                        r=side;
                    }
                }
                Vector2 edge=new Vector2(Clamp(dot.x,r.xMin+11,r.xMax-11),Clamp(dot.y,r.yMin,r.yMax));
                Line(Vector2.Lerp(dot,edge,post?.08f:.62f),edge,2,Alpha(tint,post?.95f:.75f));
                dot=r.center;
            }
            busyTags.Add(Wide(r,4));
            ColorRect(r,Dark(.66f),r.height*.5f);
            if(icon!="")Glyph(r.x+21,r.center.y,25,icon,tint);
            Center(dot.x+(icon==""?0:14),dot.y,label,size,tint);
        }
        void WorldTags()
        {
            if(Zone==2){PetalTags();RoseTags();}
            else if(Zone==1||Zone==3)CloudTags();
            if(Zone==0){
                ValleyTags();
                for(int i=0;i<3;i++){
                    var g=TideLayout.Gates[i];
                    float d=Range(g,pos);
                    if(d>48||d>25&&delayBanner>0)continue;
                    Vector3 lift=g+Up*(d<11?2.85f:4.25f)-Vector3.forward*1.08f;
                    Tag(lift,Region[i+1],Milk,d<24?19:17,Icons[i+1]);
                }
                if(Range(pos,HomeValley.Pass)<24)Tag(HomeValley.Pass+Up*3.65f,"东岭山口",Honey,18,"home");
            }
            bool atPorch=Inside&&!TrialActive&&!raceOn&&Range(pos,Area.spawn)<1.67f;
            if(!atPorch&&!raceOn&&Range(startLine,pos)<10&&!atStart)
                Tag(startLine+Up*1.47f,"巡游计时",Honey,17,"flag");
            if(!atPorch&&!InBattle&&!field.cast.Riding){
                foreach(var s in Area.spots){
                    if(Target(s)||s.type==Site.Scenic&&s.action.Length==0)continue;
                    Vector3 at=field.cast.Contact(s);
                    float dist=Range(at,pos);
                    if(dist>(s.type==Site.Whale?24:s.type==Site.Wildlife?5:s.id==LensId[Zone]?12:6.4f)||Abs(at.y-pos.y)>4.6f)continue;
                    if(s==nearby||dist<1.25f)continue;
                    Tag(at+Up*(s.type==Site.Resident?2.04f:s.type==Site.Whale?3.2f:1.57f),
                        s.name,s.type==Site.Wildlife?Aqua:Milk,17,s.id==LensId[Zone]?"camera":s.type==Site.Whale?"whale":"");
                }
            }
            if(HasPoint&&!TrialActive&&!InBattle){
                var goal=AimPoint;
                bool step=!raceOn&&guideValid&&Range(goal,mark)>.7f;
                string level=Abs(goal.y-pos.y)<1.5f?"":goal.y>pos.y?" · 往上":" · 往下";
                string distance=CeilToInt(Range(goal,pos))+" m"+level;
                Vector3 target=goal+Up*1.8f;
                bool visible=Project(target,out var dot)&&dot.y>131&&dot.y<H*.8&&
                    FitsTag(Mid(dot.x,dot.y,44,47))&&!Physics.Linecast(cam.transform.position,target,Walls);
                if(visible){
                    busyTags.Add(Mid(dot.x,dot.y,44,47));
                    Glyph(dot.x,dot.y+Sin(clock*3)*2,36,"flag",Honey);
                    Tag(target+Up*.77f,(step?"下一段":AimName)+"   "+distance,Honey,17);
                }else {
                    float theta=DeltaAngle(camYaw,Heading(goal-pos))*Deg2Rad;
                    float x=W*.5f+W*.273f*Sin(theta),y=H*.454f-H*.227f*Cos(theta);
                    var cue=Mid(x,y,206,45);
                    if(FitsTag(cue)){
                        ColorRect(cue,Dark(.87f),20);
                        Glyph(cue.x+24,y,30,"compass",Honey,theta*Rad2Deg-40);
                        Center(x+16,y,(step?"下一段 ":"目标 ")+distance,16,Honey);
                    }
                }
            }
        }
        void BattleHud()
        {
            foreach(var a in field.foes){
                float dist=Range(pos,a.Feet);if(dist>(a.boss?26:16))continue;
                if(a.mind==Mind.Yield)continue;
                if(a.boss&&a.engaged){
                    float left=DistrictBox.xMax+18;
                    float width=Clamp(W-left-246,220,521),x=Max(W*.5f,left+width*.5f);
                    ColorRect(Mid(x,69,width,92),Dark(.73f),17);
                    Center(x,44,a.site.name+(a.phase2?"  ·  涨潮":""),width<320?19:24,Milk);
                    Fill(Mid(x,76,width-59,12),a.hp/a.maxHp,Salmon);
                    Fill(Mid(x,91,width-59,5),a.poise/a.maxPoise,Honey);
                    if(a.mind==Mind.Break)Center(x,130,"破势  ·  伤害提高",20,Honey,true);
                }
                if(!Project(a.Heart+Up*(a.height+.48f),out Vector2 p))continue;
                if(p.y<115||p.y>H-130)continue;
                if(!a.engaged||!a.boss){
                    Tag(a.Heart+Up*(a.height+.88f),a.site.name,a.boss?Honey:Milk,18,a.trial?"attack":"boss");
                    if(a.engaged){
                        Fill(Mid(p.x,p.y,131,9),a.hp/a.maxHp,Salmon);
                        Fill(Mid(p.x,p.y+9,131,4),a.poise/a.maxPoise,Honey);
                    }
                }
                string effect=a.frost>0?"凝霜":a.mind==Mind.Break?"破势":a.nail>0?"星钉":a.letter>0?"封缄":a.wet>0?"潮湿":a.tag>0?"弱点":"";
                if(effect!="")Center(p.x,p.y+27,effect,18,Aqua,true);
                if(a==locked&&Project(a.Heart,out var heart))Glyph(heart.x,heart.y,31,"lock",Alpha(Honey,.88f));
            }
            if(danger!=null&&danger.active&&danger.mind!=Mind.Break){
                string hint=danger.shape switch{3=>"靠近内圈",2=>"向侧面闪避",1=>"绕到身后",_=>"离开红圈"};
                var r=Mid(W*.5f,H*.236f,184,38);
                ColorRect(r,new Color(.48f,.12f,.109f,.86f),19);
                Txt(r,hint,19,Milk);
            }
            foreach(var f in pings){
                if(f.left<=0||!Project(f.place,out var p))continue;
                float life=1-f.left/.87f;
                float rise=reduced?0:52*(1-Pow(1-life,3));
                float size=(f.kind==0?23:f.kind==1?34:19)+(reduced?0:7*Exp(-12*life));
                Center(p.x,p.y-rise,f.value,size,Alpha(f.tint,Min(1,f.left*4)),true);
            }
            if(damageVignette>0){
                var v=new Color(.85f,.125f,.09f,damageVignette*1.54f);
                FadeArea(Box(0,0,W*.28f,H),shadeLeft,v);
                FadeArea(Box(W*.72f,0,W*.28f,H),shadeRight,v);
            }
        }
        void Disc(float x,float y,float d,Key cmd,string icon,string key,Color tint,float cd=0,bool dim=false)
        {
            var r=Mid(x,y,d,d);
            ColorRect(Wide(r,3),Alpha(Milk,.78f),d*.5f+4);
            ColorRect(Wide(r,1.5f),IsOver(cmd,0)?Ink:Dark(.81f),d*.5f+2);
            ColorRect(Wide(r,-4),Alpha(tint,dim?.10f:.25f),d*.5f-4);
            Glyph(x,y,d*.68f,icon,Alpha(dim?Mist:tint,cd>0?.4f:1));
            if(cd>0)Center(x,y,cd.ToString("0.0"),27,Milk,true);
            if(!thumb&&key.Length>0){
                var cap=Mid(x+d*.341f,y+d*.349f,Max(29,key.Length*11+12),27);
                ColorRect(cap,Milk,7);Txt(cap,key,16,Night);
            }
            Hot(Wide(r,4),cmd);
        }
        void PlayHud()
        {
            if(HearthOpen){HearthHud();return;}
            ReserveHud();ReservePracticeHud();BattleHud();TrialSigns();WorldTags();WorkshopDial();
            FieldButtons();
            if(showControls)HelpBar();
        }

        void PartyStrip()
        {
            using var strip=HudPart(HudId.Team,TeamBox);
            float x=W-51;
            for(int i=0;i<4;i++){
                int num=book.party[i];
                var c=roster.cards[num];
                float y=129+i*66;
                bool active=i==book.active;
                float health=hp[num]/MaxLife(num);
                // Each portrait is the visual anchor. No large opaque team cards.
                var row=Box(x-122,y-29,149,58);
                FadeArea(Box(x-125,y-22,124,45),shadeRight,Dark(active?.78f:.66f));
                if(IsOver(Key.Switch,i))ColorRect(row,Alpha(Milk,.13f),28);
                var label=Box(x-119,y-20,84,27);
                Txt(label,c.display,Min(active?18:17,83f/Max(1,c.display.Length)),active?Honey:Milk,TextAnchor.MiddleRight,true);
                bool borrowed=book.Borrowed(i);
                float bar=borrowed?39:66;
                if(borrowed)Txt(Box(x-119,y+2,38,20),"试用",13,Honey,TextAnchor.MiddleRight,true);
                ColorRect(Box(x-36-bar,y+9,bar+2,7),Dark(.69f),3.5f);
                Fill(Box(x-35-bar,y+10,bar,5),health,health<.3f?Salmon:active?Aqua:Mist);
                Head(Mid(x,y,active?50:45,active?50:45),num,active);
                if(!thumb){
                    SpotDot(new Vector2(x+17,y+16),10,active?Honey:Milk);
                    Center(x+17,y+15,(i+1).ToString(),14,Night);
                }
                Hot(row,Key.Switch,i);
            }
        }
        void FieldButtons()
        {
            MiniMap();
            if(raceOn&&!hudEditing){
                var timeBox=Mid(W*.5f,53,265,62);ColorRect(timeBox,Dark(.76f),31);
                Glyph(timeBox.x+32,53,36,"flag",Honey);
                Center(W*.5f+12,52,raceTime.ToString("0.0")+" s     "+(check+1)+" / "+Courses[Zone].Length,24,Milk);
            }
            if(!field.cast.Riding||hudEditing){
                PartyStrip();
                float x=W-133,y=H-136;
                using(HudPart(HudId.Hit,Mid(x,y,120,120))){
                    Disc(x,y,120,Key.Hit,"attack",thumb?"":"J",charging?Honey:Milk);
                    if(charging){
                        float side=HudPoint(new Vector2(x,y-109)).y<8?1:-1;
                        Fill(Mid(x,y+side*76,96,6),heldTime/.47f,Honey);
                        Center(x,y+side*91,"松开蓄力",17,Honey,true);
                    }
                }
                using(HudPart(HudId.Skill,Mid(x-143,y+33,92,92)))
                    Disc(x-143,y+33,92,Key.Skill,"icon-"+Hero.id,"E",Hero.Tint,SkillFollowup?0:coolE[current]);
                using(HudPart(HudId.Burst,Mid(x-253,y+33,91,91))){
                    Disc(x-253,y+33,91,Key.Burst,"burst","Q",power[current]>=Hero.cost?Honey:Milk,coolQ[current],power[current]<Hero.cost);
                    Fill(Mid(x-253,y+89,72,5),power[current]/Hero.cost,Honey);
                }
                using(HudPart(HudId.Dash,Mid(x-83,y-105,76,76)))
                    Disc(x-83,y-105,76,Key.Dash,"dash","Shift",Milk,evadeDelay>.12f?evadeDelay:0);
                using(HudPart(HudId.Jump,Mid(x+54,y-118,75,75))){
                    Disc(x+54,y-118,75,Key.Jump,gliding?"glide":"jump","空格",GlidePrimed?Honey:Milk);
                    if(GlidePrimed){
                        float side=HudPoint(new Vector2(x+54,y-196)).y<8?1:-1;
                        var ready=Mid(x+54,y-118+side*60,117,31);
                        ColorRect(ready,Dark(.89f),12);Txt(ready,"再按开翼",17,Honey);
                    }
                }
                if(hudEditing||Nearest(pos,16)!=null||locked!=null)
                    using(HudPart(HudId.Lock,Mid(x-187,y-82,55,55)))
                        RoundKey(x-187,y-82,55,"lock",Key.Lock,0,locked!=null);
                if(hudEditing||goName.Length>0&&(!InBattle||TrialActive||TrainingBattle))
                    using(HudPart(HudId.Use,UseBox))
                        Button(UseBox,(thumb?"":"F  ")+(hudEditing?"交互":goName),Key.Use,0,"interact",true,19);
                PlayerVitals();MovementPad();
            }else{
                string stop=field.cast.Vehicle==1896?"结束乘鲸 · 回登乘处":"结束乘坐";
                var stopBox=Box(W-313,H-121,277,64);
                using(HudPart(HudId.Use,stopBox))Button(stopBox,stop,Key.Use,0,"leave",true);
                using(HudPart(HudId.Life,LifeBox))Fill(Mid(W*.5f,H-70,336,9),field.cast.Progress,Aqua);
            }
            PracticeHud();
            using(HudPart(HudId.Camera,Mid(W-198,54,57,57)))RoundKey(W-198,54,57,"camera",Key.Picture);
            using(HudPart(HudId.Party,Mid(W-126,54,57,57)))RoundKey(W-126,54,57,"party",Key.Party);
            using(HudPart(HudId.Options,Mid(W-54,54,57,57)))RoundKey(W-54,54,57,"options",Key.Options);
        }
        void PlayerVitals()
        {
            using var part=HudPart(HudId.Life,LifeBox);
            float m=W*.5f;
            var r=Mid(m,H-60,370,42);
            ColorRect(r,Dark(.685f),20);
            Left(r.x+20,H-62,Hero.display,18,Milk);
            Fill(Box(r.x+116,H-67,192,13),hp[current]/MaxLife(current),hp[current]>.3f*MaxLife(current)?Aqua:Salmon);
            if(ActiveWard>0)Fill(Box(r.x+116,H-75,192,5),ActiveWard/75,Honey);
            Center(r.x+334,H-62,CeilToInt(hp[current]).ToString(),16,Milk);
            if(runFuel<99.95f||heldSprint||hudEditing)Fill(Mid(m,H-30,214,5),runFuel/100,Honey);
            if(ActiveWard>0)Glyph(r.x-24,H-60,32,"shield",Honey);
        }
        void MovementPad()
        {
            if(DisplayPad){
                using(HudPart(HudId.Stick,StickBox)){
                    Vector2 pad=stick!=-101&&!CustomStick?origin:StickBox.center;
                    SpotDot(pad,103,Dark(.25f));SpotDot(pad,85,Alpha(Mist,.24f));SpotDot(pad,81,Dark(.31f));
                    var dot=pad+new Vector2(head.x,-head.y)*69;
                    SpotDot(dot,39,Alpha(Milk,.84f));SpotDot(dot,27,Alpha(Aqua,.66f));
                }
                using(HudPart(HudId.Walk,WalkBox))RoundKey(63,H-58,57,"run",Key.Walk,0,walking);
            }else{
                string line=walking?"X  切换跑步":"W A S D  移动     右键拖动视角";
                if(heldSprint)line="疾跑中    ·    空格起跳";
                FadeArea(Box(-6,H-120,426,120),shadeLeft,Dark(.64f));
                Left(24,H-80,line,18,Milk,true);
                Left(24,H-45,"C  队伍     M  地图     H  操作",17,Milk,true);
            }
        }
        void HelpBar()
        {
            float x=W*.5f,y=H*.46f;
            Plate(Mid(x,y,610,370),Dark(.94f),24);
            Center(x,y-135,"旅途操作",27,Honey);
            var lines=thumb?new[]{"拖动摇杆移动，空白处转向","轻推慢走，长按双箭头疾跑，轻点闪避","平地只能跳。高处下落后，空中再连点两下跳跃开翼","滑翔时单点跳跃收翼。点小地图可展开路线","连续点按普攻可连击，按住后松开蓄力","金色键交互，借影留住动作，守印挡下一击","点击头像换人，队伍图标可编队"}:
                new[]{"W A S D  移动      右键拖动  环顾      滚轮  远近","X  走跑切换      Shift  闪避或疾跑      T  跟路","空格  跳跃或收翼       F  交互或结束乘坐       Y  回正","平地只能跳。高处下落后，空中再连按两下空格开翼","J 或左键  三击，按住后松开蓄力       U  重击","E  战技       Q  爆发       L  锁定       1–4  换人","R  借影     G  守印     C  队伍     M  地图     P  留影"};
            for(int i=0;i<lines.Length;i++)Center(x,y-86+i*37,lines[i],19,Milk);
            RoundKey(x+260,y-143,45,"close",Key.Hint);
        }
    }
}
