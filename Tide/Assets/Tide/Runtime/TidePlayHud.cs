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
                busyTags.Add(Box(W-244,98,275,324));
                busyTags.Add(Box(W-435,H-300,458,325));
                if(thumb)busyTags.Add(Box(0,H-261,291,275));
            }
            if(tracked&&!InBattle&&!field.cast.Riding)busyTags.Add(Box(22,94+trayStep,167,65));
            if(delayBanner>0)busyTags.Add(Mid(W*.5f,118,490,70));
            if(goName.Length>0&&!InBattle)busyTags.Add(Mid(W-421,H*.579f+30,320,70));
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
            if(HasPoint){
                var goal=AimPoint;float d=Range(raceOn?goal:mark,pos);
                Vector3 target=goal+Up*1.8f;
                bool visible=Project(target,out var dot)&&dot.x>W*.14&&dot.x<W*.83&&dot.y>131&&dot.y<H*.8;
                if(visible){
                    Glyph(dot.x,dot.y+Sin(clock*3)*3,45,"flag",Honey);
                    Tag(target+Up*.77f,AimName+"   "+CeilToInt(d)+" m",Honey,17);
                }else {
                    float theta=DeltaAngle(camYaw,Heading(goal-pos))*Deg2Rad;
                    float x=W*.5f+W*.273f*Sin(theta),y=H*.454f-H*.227f*Cos(theta);
                    ColorRect(Mid(x,y,66,66),Dark(.65f),33);
                    Glyph(x,y,43,"compass",Honey,theta*Rad2Deg-40);
                    Center(x,y+50,CeilToInt(d)+" m",18,Honey,true);
                }
            }
        }
        void BattleHud()
        {
            foreach(var a in field.foes){
                float dist=Range(pos,a.Feet);if(dist>(a.boss?26:16))continue;
                if(a.mind==Mind.Yield)continue;
                if(a.boss&&a.engaged){
                    float left=(Inside?exitEdge+46:56)+232;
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
            float mapStart=Inside?exitEdge+46:56;
            RoundKey(mapStart,54,62,"map",Key.Map);
            var tab=Box(mapStart+39,24,180,61);ColorRect(tab,Dark(.61f),16);
            Left(tab.x+17,43,Region[Zone],20,Milk);
            Left(tab.x+17,69,LocalName,15,Mist);
            Glyph(tab.xMax-45,54,31,"star",Honey);Center(tab.xMax-21,54,Count.ToString(),19,Honey);
            Hot(tab,Key.Map);
            if(tracked&&!InBattle&&!field.cast.Riding)
                Button(Box(25,100+trayStep,157,52),(thumb?"":"T  ")+(autoRun?"停止":"跟路"),Key.GuideRun,0,"flag",autoRun,19);
            RoundKey(W-54,54,57,"options",Key.Options);
            RoundKey(W-126,54,57,"party",Key.Party);
            RoundKey(W-198,54,57,"camera",Key.Picture);
            if(raceOn){
                var timeBox=Mid(W*.5f,53,265,62);ColorRect(timeBox,Dark(.76f),31);
                Glyph(timeBox.x+32,53,36,"flag",Honey);
                Center(W*.5f+12,52,raceTime.ToString("0.0")+" s     "+(check+1)+" / "+Courses[Zone].Length,24,Milk);
            }
            if(!field.cast.Riding)for(int i=0;i<4;i++){
                var num=book.party[i];var c=roster.cards[num];
                float y=142+i*78;float x=W-54;
                bool active=i==book.active;
                var r=Box(x-154,y-28,172,56);
                FadeArea(r,shadeRight,Dark(active?.84f:.53f));
                var label=Box(x-183,y-24,135,31);Txt(label,c.display,active?21:18,active?Honey:Milk,TextAnchor.MiddleRight,true);
                Fill(Box(x-123,y+14,80,5),hp[num]/MaxLife(num),active?Aqua:Mist);
                if(book.Borrowed(i))Txt(Box(x-199,y+4,70,25),"试用借位",15,Honey,TextAnchor.MiddleRight,true);
                Head(Mid(x,y,active?64:55,active?64:55),num,active);
                if(!thumb){
                    ColorRect(Mid(x+21,y+21,24,24),Milk,7);Center(x+21,y+20,(i+1).ToString(),15,Night);
                }
                Hot(Box(x-151,y-34,192,68),Key.Switch,i);
            }
            if(!field.cast.Riding){
                float x=W-133,y=H-136;
                Disc(x,y,120,Key.Hit,"attack",thumb?"":"J",charging?Honey:Milk);
                Disc(x-143,y+33,92,Key.Skill,"icon-"+Hero.id,"E",Hero.Tint,SkillFollowup?0:coolE[current]);
                Disc(x-253,y+33,91,Key.Burst,"burst","Q",power[current]>=Hero.cost?Honey:Milk,coolQ[current],power[current]<Hero.cost);
                Fill(Mid(x-253,y+89,72,5),power[current]/Hero.cost,Honey);
                Disc(x-83,y-105,76,Key.Dash,"dash","Shift",Milk,evadeDelay>.12f?evadeDelay:0);
                Disc(x+54,y-118,75,Key.Jump,gliding?"glide":"jump","空格",Milk);
                if(Nearest(pos,16)!=null||locked!=null)RoundKey(x-187,y-82,55,"lock",Key.Lock,0,locked!=null);
                if(charging){
                    Fill(Mid(x,y-76,96,6),heldTime/.47f,Honey);
                    Center(x,y-91,"松开蓄力",17,Honey,true);
                }
                if(goName.Length>0&&(!InBattle||TrialActive||TrainingBattle)){
                    float w=Max(218,goName.Length*20+91);
                    Button(Box(W-421-w*.51f,H*.579f,w,60),(thumb?"":"F  ")+goName,Key.Use,0,"interact",true,19);
                }
            }else{
                Button(Box(W-246,H-121,209,64),"中途下船",Key.Use,0,"leave",true);
                Fill(Mid(W*.5f,H-70,336,9),field.cast.Progress,Aqua);
            }
            if(!field.cast.Riding){
                float m=W*.5f;
                var r=Mid(m,H-60,370,42);
                ColorRect(r,Dark(.685f),20);
                Left(r.x+20,H-62,Hero.display,18,Milk);
                Fill(Box(r.x+116,H-67,192,13),hp[current]/MaxLife(current),hp[current]>.3f*MaxLife(current)?Aqua:Salmon);
                if(ActiveWard>0)Fill(Box(r.x+116,H-75,192,5),ActiveWard/75,Honey);
                Center(r.x+334,H-62,CeilToInt(hp[current]).ToString(),16,Milk);
                if(runFuel<99.95f||heldSprint)Fill(Mid(m,H-30,214,5),runFuel/100,Honey);
                if(ActiveWard>0)Glyph(r.x-24,H-60,32,"shield",Honey);
                if(thumb||stick!=-101){
                    Vector2 pad=stick!=-101?origin:new Vector2(169,H-170);
                    SpotDot(pad,103,Dark(.25f));SpotDot(pad,85,Alpha(Mist,.24f));SpotDot(pad,81,Dark(.31f));
                    var dot=pad+new Vector2(head.x,-head.y)*69;
                    SpotDot(dot,39,Alpha(Milk,.84f));SpotDot(dot,27,Alpha(Aqua,.66f));
                    RoundKey(63,H-58,57,"run",Key.Walk,0,walking);
                }else{
                    string line=walking?"X  切换跑步":"W A S D  移动     右键拖动视角";
                    if(heldSprint)line="疾跑中    ·    空格起跳";
                    FadeArea(Box(-6,H-120,426,120),shadeLeft,Dark(.64f));
                    Left(24,H-80,line,18,Milk,true);
                    Left(24,H-45,"C  队伍     M  地图     H  操作",17,Milk,true);
                }
            }
            PracticeHud();
            if(showControls)HelpBar();
        }
        void HelpBar()
        {
            float x=W*.5f,y=H*.46f;
            Plate(Mid(x,y,610,370),Dark(.94f),24);
            Center(x,y-135,"旅途操作",27,Honey);
            var lines=thumb?new[]{"左侧拖动移动，右侧拖动转向","轻推慢走，长按双箭头疾跑，轻点闪避","腾空后再按跳跃滑翔，再按一次收翼","连续点按普攻可连击，按住后松开蓄力","金色键交互，借影留住动作，守印挡下一击","点击右侧头像换人，右上角编队"}:
                new[]{"W A S D  移动      右键拖动  环顾      滚轮  远近","X  走跑切换      Shift  闪避或疾跑      T  自动跑","空格  跳跃或滑翔       F  交互或下船       Y  回正","J 或左键  三击，按住后松开蓄力       U  重击","E  战技       Q  爆发       L  锁定       1–4  换人","R  借影     G  守印     C  队伍     M  地图     P  留影"};
            for(int i=0;i<lines.Length;i++)Center(x,y-72+i*39,lines[i],19,Milk);
            RoundKey(x+260,y-143,45,"close",Key.Hint);
        }
    }
}
