using System;
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        static readonly string[] CompanyTabs={"编队","培养","心愿","原队"};
        static readonly string[] CompanyMoves={"舞步","步行","跑步","冲刺","轻击","蓄力","战技","爆发"};
        static readonly string[] CompanyCases={"本队","初遇 16","全程 82","末席 10"};
        static readonly string[] CompanyTips={
            "两次落脚夹住目标","在花钟边绕至背面","留影引开冲锋","横过窄巷织线",
            "让小满守住另一路","推方向封线，停步命中留印","伞尖划轨横移","灯下挡伤，首次吸收回血","转扇护住侧面",
            "钉下星钉，换人引爆","先留折角，再让纸燕转弯","迎向来袭开花幕","拉近轻敌，借重桩换边"
        };

        // Same IDs, names and timings as the permanent roster. The old
        // description belongs to the original adventure, not these exercises.
        static readonly string[] CompanyHelp={
            "用普攻末段在脚下留下水印，再跳到目标另一侧。两圈同时命中能额外削势。",
            "把花钟放在目标脚下，趁它转身变慢时绕背。已经锁定方向的攻击仍会照常落下。",
            "在敌人锁定冲锋方向前留下紫影，侧切让开正面。向敌人背后打出普攻末段。",
            "点战技留第一点。按方向看绒线落点，1.6 秒内再点一次牵线，拦住一次横穿攻击。",
            "点战技派小满守住出口，自己绕去另一侧。哨位有效时才能释放爆发。",
            "按住方向放战技，地上的笺印能封一道射线。停步施放可直接命中留印。用末击或换人直击揭印。",
            "战技铺横轨，站上去接重击横移。队友首次踩轨可加速 15%，持续 0.8 秒。",
            "点战技在脚下放灯。灯圈里护盾挡到伤害后可回血，有灯才能释放爆发。",
            "迎向敌人张开霜扇，先让晴铃沾湿轻敌再接战技。扇面以外要自己避开。",
            "战技命中会留下星钉。自己补一锤，或换队友打同一目标，都能引爆它。",
            "先用战技留一个折角。用普攻第三投或重击，让纸燕在折角转向邻近的敌人。",
            "面向来袭点战技，在身前 120 度内开幕 0.75 秒。只能挡一次，留意侧后方。",
            "战技能把轻敌拉近。挂上重桩时会把你牵过去，再点战技就能松线。"
        };

        void CompanyHud()
        {
            Bleed(Box(-70,-80,W*.46f,H+160),shadeLeft,Dark(.95f));
            Bleed(Box(W*.56f,-80,W*.50f,H+160),shadeRight,Dark(.98f));
            Top("同行旅伴");
            float x=42,y=Max(106,H*.14f),right=W-442;
            for(int n=0;n<4;n++)
                Button(Box(x+100*n,y,92,49),CompanyTabs[n],Key.Action,10+n,"",companyTab==n,20);
            Left(x,y+87,book.usingOriginal?"沿用原队  ·  原始记录只读":"练习队  ·  4 位初始旅伴和 9 位试用",19,Honey);
            for(int i=0;i<TideBook.PlayOrder.Length;i++){
                int id=TideBook.PlayOrder[i];
                float u=x+36+i%5*80,v=y+154+i/5*90;
                var r=Mid(u,v,62,62);Head(r,id,id==selected);
                int seat=Array.IndexOf(book.party,id);
                if(seat>=0){
                    ColorRect(Mid(u+22,v+20,26,26),seat==book.active?Honey:Milk,12);
                    Center(u+22,v+20,(seat+1).ToString(),17,Ink);
                }
                Hot(Wide(r,7),Key.Pick,id);
            }
            if(companyTab==0){
                Left(x,y+402,book.usingOriginal?"原队席位只读  ·  点头像查看动作":"替换哪一席？  点席位后选择新旅伴",19,Mist);
                for(int n=0;n<4;n++){
                    int id=book.party[n];
                    var label=(n+1)+" "+roster.cards[id].display;
                    if(!book.usingOriginal)Button(Box(x+n*101,y+430,94,50),label,Key.Action,20+n,"",companySeat==n,16);
                    else Center(x+n*101+45,y+456,label,16,n==book.active?Honey:Milk);
                }
                Left(x,y+517,"当前  "+Hero.display+(book.Borrowed(book.active)?"  ·  试用借位":"")+"    拖动可转身",18,Milk);
            }else if(companyTab==1||companyTab==2){
                Left(x,y+400,"隔离演练  ·  各样例分开记账",20,Honey);
                for(int n=0;n<4;n++)
                    Button(Box(x+100*n,y+425,94,49),CompanyCases[n],Key.Action,30+n,"",companySample==n,17);
                Left(x,y+505,companySample==0?"本队从 12 点开始，只影响练习战斗":"样例不发资源，不改变本队等级和持有",17,Milk);
                Left(x,y+533,"旅程 "+journey+"  ·  原旅程的雨笺和投入不变",16,Mist);
            }else{
                Left(x,y+402,"旅程 "+journey+"  ·  原队只读",21,Honey);
                Left(x,y+448,"原旅程仍保存培养、灯签和全部回信。",18,Milk);
                Left(x,y+484,"回营后在长桌查看，保存返回更新队序。",18,Milk);
                Left(x,y+522,"原领队退出时，由第一位保留成员带队。",17,Mist);
            }
            if(!saveAllowed)Left(x,y+369,"本次只读  ·  原手记已保护",17,Salmon);
            float b=Max(114,H*.16f);
            if(companyTab==3)OriginalHud(right,b);
            else if(companyTab==2)WishHud(right,b);
            else{
                var card=roster.cards[selected];
                Glyph(right+24,b+12,55,"icon-"+card.id,card.Tint);
                Left(right+65,b+11,card.display,36,Milk,true);
                Left(right,b+66,card.role,21,Honey);
                Image(Box(right-8,b+84,375,40),"divider",Snow);
                if(companyTab==1)TrainingHud(right,b+153);
                else{
                    Left(right,b+157,"普攻    "+card.attack,20,Milk);
                    Left(right,b+201,"战技    "+card.skill+"    "+card.cooldown+" 秒",20,Milk);
                    Left(right,b+245,"爆发    "+card.burst+"    "+card.cost+" 能量",20,Milk);
                    if(TideBook.CanPlay(selected))Left(right,b+301,CompanyTips[selected-12],21,Honey);
                    Txt(Box(right,b+334,385,116),TideBook.CanPlay(selected)?CompanyHelp[selected-12]:card.description,18,Mist,TextAnchor.UpperLeft,false,true);
                    int from=Array.IndexOf(book.party,selected);
                    bool inTeam=from>=0;
                    if(book.usingOriginal&&!inTeam)
                        Button(Box(right,H-168,357,64),"切回练习队再替换",Key.Lineup,0,"swap",true,21);
                    else{
                        string action=SwapToSeat(from)?"换到第 "+(companySeat+1)+" 席并出场":inTeam?"切换出场":(selected<21?"试用":"出场")+"  ·  替换第 "+(companySeat+1)+" 席";
                        Button(Box(right,H-168,357,64),hp[selected]<=0?"恢复后可出场":action,Key.Choose,0,"swap",hp[selected]>0,21);
                    }
                }
            }
            for(int n=0;n<8;n++)
                Button(Mid(W*.5f+(n-3.5f)*104,H-48,95,52),CompanyMoves[n],Key.Action,n,"",previewType==n,19);
            float sep=Min(W*.5f-482,305);
            RoundKey(W*.5f-sep,H*.49f,49,"back",Key.Prev);
            RoundKey(W*.5f+sep,H*.49f,49,"play",Key.Next);
            RoundKey(W-135,54,56,"eye",Key.Focus,0,portraitZoom>.5f);
        }
        void OriginalHud(float x,float y)
        {
            Left(x,y,"原席与出战席",29,Milk,true);
            bool known=book.HasOriginal;
            int[] old=known?book.originalOrder:book.sourceParty;
            int leader=known?book.originalLeader:old!=null&&old.Length==4?old[book.sourceActive]:-1;
            var project=TideBook.Project(old,leader,out int active);
            Left(x,y+57,known?"原旅程回传":"原自由探索  ·  "+(leader<0?"没有旧队":"只读试用"),20,Honey);
            for(int i=0;i<4;i++){
                int id=old!=null&&old.Length>i?old[i]:-1;
                float v=y+115+i*58;
                Left(x,v,(i+1)+"   "+(id<0?"空席":roster.cards[id].display)+(id>=0&&id==leader?"  领队":""),18,id==leader?Honey:Milk);
                Left(x+174,v,"→",20,Mist);
                Left(x+212,v,roster.cards[project[i]].display+(active==i?"  领队":""),18,i==active?Honey:Milk);
            }
            Left(x,y+365,"旧友留在谷中，空席由初始旅伴补齐。",18,Mist);
            Left(x,y+407,"沿用原队只改变这里的出战席。",18,Mist);
            Button(Box(x,H-168,358,64),book.usingOriginal?"切回练习队":known?"沿用原队":"如何带回原队",Key.Lineup,0,"swap",known,21);
        }
        void TrainingHud(float x,float y)
        {
            var s=Sheet;
            int rank=s.levels[selected],budget=s.Quota-s.Spent;
            Left(x,y,"等级  "+rank+" / 20     已投 "+TideWishLedger.Cost(rank)+" 点",23,Milk);
            Fill(Box(x,y+32,350,9),rank/20f,Honey);
            Left(x,y+75,"伤害 +"+(rank*.6f).ToString("0.#")+"%    生命 +"+(rank*.5f).ToString("0.#")+"%",19,Mist);
            Left(x,y+119,"可用 "+budget+" 点   ·   共投入 "+s.Spent+" / "+s.Quota,20,Honey);
            if(s.Owns(selected)){
                int cost=1+rank/5,refund=rank==0?0:1+(rank-1)/5;
                Button(Box(x,y+151,172,53),rank==20?"已满级":"升一级  -"+cost,Key.Action,40,"",rank<20&&cost<=budget,19);
                Button(Box(x+191,y+151,172,53),"降一级  +"+refund,Key.Action,41,"",false,19);
            }else Left(x,y+180,"试用时保留全套招式，不消耗点数。",19,Milk);
            int retired=Array.FindIndex(s.levels,0,12,n=>n>0);
            if(retired>=0){
                Left(x,y+251,roster.cards[retired].display+"  ·  原投 "+TideWishLedger.Cost(s.invested[retired])+" 点，现有 "+s.levels[retired]+" 级",18,Mist);
                Button(Box(x,y+282,350,52),"旧友退一级  +"+(1+(s.levels[retired]-1)/5)+" 点",Key.Action,42,"",false,19);
            }else Left(x,y+258,companySample==1?"样例旧投入已全额退还":"初遇样例可试算旧友退点",17,Mist);
        }
    }
}
