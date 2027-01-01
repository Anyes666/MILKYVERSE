using System;
using UnityEngine;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        void WishRoster(float x,float y)
        {
            var s=Sheet;
            bool choosing=companyCount==0&&!s.Unread&&!replayOrder&&wishHistoryPage==0;
            Left(x,y+91,"星雨旅伴    "+(8-s.wish.Count)+" / 8",22,Milk,true);
            Left(x+246,y+91,!saveAllowed?"手记只读":"旅程 "+journey,18,saveAllowed?Mist:Salmon);
            for(int i=0;i<8;i++){
                int id=13+i,rank=s.wish.IndexOf(id);
                var card=roster.cards[id];
                float u=x+i%2*201,v=y+120+i/2*91;
                var r=Box(u,v,190,80);
                bool focus=rank==0;
                var ink=focus?Night:Milk;
                ColorRect(Wide(r,1.5f),focus?Honey:Alpha(card.Tint,.60f),18);
                ColorRect(r,focus?Honey:Color.Lerp(Night,card.Tint,.12f),17);
                Head(Mid(u+42,v+40,59,59),id,id==selected);
                Left(u+83,v+26,card.display,20,ink);
                Left(u+83,v+55,focus?"首愿":rank<0?"已同行":"待邀约",16,focus?Ink:rank<0?Aqua:Mist);
                if(focus||rank<0)Glyph(u+159,v+54,23,focus?"star":"check",focus?Ink:Aqua);
                if(choosing)Hot(r,Key.Action,60+i);
                else Hot(r,Key.Pick,id);
            }
            Left(x,y+500,choosing&&s.wish.Count>0?"点头像设为首愿，保底次数不变。":"点头像查看旅伴，拖动可转身。",18,Mist);
            Left(x,y+533,"首答得 1 张雨笺，每章末站得 3 张。",17,Honey);
        }

        // The imported history only records individual draws. Do not invent
        // separate orders, timestamps or a new display cursor for those draws.
        void WishHistory(float x,float y)
        {
            var s=Sheet;
            int paid=s.Paid,pages=Math.Max(1,(paid+9)/10),first=paid-(wishHistoryPage-1)*10;
            Left(x,y+143,"邀约记录    "+wishHistoryPage+" / "+pages+" 页    ·    共 "+paid+" 次",20,Honey);
            if(paid==0)Left(x,y+232,"还没有邀约记录。",19,Mist);
            int order=s.orders.Count-1,end=paid;
            for(int i=0;i<10&&first>i;i++){
                int number=first-i;
                while(order>=0&&number<=end-s.orders[order].results.Length)end-=s.orders[order--].results.Length;
                bool imported=number<=s.legacy.Length;
                int id=imported?s.legacy[number-1]:s.orders[order].results[s.orders[order].results.Length-end+number-1];
                float u=x+i%2*194,v=y+196+i/2*51;
                var cell=Box(u,v-22,183,44);
                ColorRect(cell,id>0?Color.Lerp(Ink,roster.cards[id].Tint,.29f):Dark(.80f),12);
                Center(u+22,v,number.ToString(),16,imported?Aqua:Mist);
                if(id>0){Head(Mid(u+60,v,33,33),id);Hot(cell,Key.Pick,id);}
                else Glyph(u+60,v,23,"flower",id==TideWishLedger.Gold?Honey:Aqua);
                Left(u+84,v,id>0?roster.cards[id].display:id==TideWishLedger.Silk?"晴丝 +1":"金线 +3",17,id>0?Honey:Milk);
            }
            Left(x,y+446,s.legacy.Length>0?"前 "+s.legacy.Length+" 次来自旧档，最新记录在前。":"最新记录在前。",17,Mist);
            if(wishHistoryPage>1)Button(Box(x,y+477,108,54),"上一页",Key.Action,71,"",false,18);
            Button(Box(x+119,y+477,138,54),"返回",Key.Action,73,"",true,19);
            if(wishHistoryPage<pages)Button(Box(x+268,y+477,108,54),"下一页",Key.Action,72,"",false,18);
        }

        void WishHud(float x,float y)
        {
            var s=Sheet;
            Glyph(x+23,y+8,48,"star",Honey);
            Left(x+57,y+7,"星雨邀约",31,Milk,true);
            if(wishHistoryPage==0&&companyCount==0){
                if(!s.Unread&&!replayOrder&&s.Last!=null)
                    Button(Box(x+195,y-19,81,52),"上次",Key.Action,56,"",false,18);
                Button(Box(x+285,y-19,91,52),"记录",Key.Action,70,"",false,18);
            }
            Plate(Box(x,y+49,377,57),Dark(.82f),16);
            Left(x+18,y+77,"雨笺  "+s.Tickets,21,Honey);
            Left(x+203,y+77,"晴丝  "+s.Threads,21,Aqua);
            if(wishHistoryPage!=0){WishHistory(x,y);return;}
            if(s.Unread||replayOrder){
                var row=s.Last;
                Left(x,y+143,"第 "+row.number+" 次邀约   ·   已用 "+row.results.Length+" 张雨笺",20,Honey);
                for(int i=0;i<row.count;i++){
                    int id=i<row.results.Length?row.results[i]:0;
                    string label=id==0?"未使用":id==TideWishLedger.Silk?"晴丝  +1":id==TideWishLedger.Gold?"金线  +3":roster.cards[id].display;
                    float u=x+i%2*194,v=y+196+i/2*51;
                    var cell=Box(u,v-22,183,44);
                    ColorRect(cell,id>0?Color.Lerp(Ink,roster.cards[id].Tint,.29f):Dark(.75f),12);
                    if(id>0){Head(Mid(u+26,v,36,36),id,true);Hot(cell,Key.Pick,id);}
                    else if(id!=0)Glyph(u+26,v,24,"flower",id==TideWishLedger.Gold?Honey:Aqua);
                    Left(u+56,v,label,18,id>0?Honey:id==0?Mist:Milk);
                }
                Left(x,y+447,row.count>row.results.Length?"旅伴已齐，未用的雨笺已保留。":"结果已保存，出战席位保持不变。",17,Mist);
                Button(Box(x,y+477,178,55),"返回邀约",Key.Action,54,"",false,19);
                Button(Box(x+197,y+477,180,55),"去编队",Key.Action,55,"",true,19);
                return;
            }
            if(s.sunny==0){
                Head(Mid(x+41,y+185,74,74),12,true);
                Left(x+105,y+163,"借一场晴",25,Honey);
                Left(x+105,y+206,"雨靴里有一声笑",19,Milk);
                Txt(Box(x,y+256,372,114),"雨已经下了七天。每到第十二滴，屋檐底下就有人笑。",21,Milk,TextAnchor.UpperLeft,false,true);
                Left(x,y+372,"去见"+roster.cards[12].display+"，听完故事，她会加入队伍，",18,Mist);
                Left(x,y+405,"还会送你 10 张雨笺。",18,Honey);
                Button(Box(x,y+464,377,62),"标记"+roster.cards[12].display+"的位置",Key.Action,57,"route",true,21);
                return;
            }
            if(s.wish.Count==0){
                Left(x,y+168,"八位旅伴都已同行",26,Honey);
                Left(x,y+227,"剩下的雨笺会保留在本次旅程。",19,Milk);
                Button(Box(x,y+458,377,62),"前往编队",Key.Action,10,"swap",true,21);return;
            }
            var first=roster.cards[s.wish[0]];
            Head(Mid(x+38,y+164,70,70),s.wish[0],true);
            Left(x+95,y+145,"首愿    "+first.display,23,Honey);
            Left(x+95,y+183,first.role,18,Milk);
            Left(x,y+240,"再邀 "+(10-s.Misses)+" 次内必遇首愿旅伴",20,Milk);
            for(int i=0;i<10;i++)
                ColorRect(Box(x+i*38,y+268,33,7),i<s.Misses?Honey:Alpha(Mist,.35f),3);
            Left(x,y+310,"旅伴 8%     金线 20%     晴丝 72%",19,Mist);
            Left(x,y+348,"同轮再遇旅伴，从未同行的人中随机选。",17,Mist);
            if(companyCount!=0){
                Left(x,y+410,"最多使用 "+companyCount+" 张雨笺，满员即停。",19,Honey);
                Button(Box(x,y+460,174,61),"再想想",Key.Action,53,"",false,19);
                Button(Box(x+189,y+460,188,61),"确认邀约",Key.Action,52,"",true,20);
                return;
            }
            Left(x,y+406,"金线可得 3 份晴丝。",17,Mist);
            if(s.Ready(1))Button(Box(x,y+460,174,61),"单邀  ·  1 张",Key.Action,50,"",false,20);
            else Left(x,y+491,"单邀需 1 张",18,Mist);
            if(s.Ready(10))Button(Box(x+189,y+460,188,61),"十邀  ·  10 张",Key.Action,51,"",true,20);
            else Left(x+203,y+491,"十邀需 10 张",18,Mist);
        }
    }
}
