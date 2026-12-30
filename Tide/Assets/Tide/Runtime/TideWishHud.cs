using System;
using UnityEngine;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        void WishHud(float x,float y)
        {
            var s=Sheet;
            Left(x,y,"星雨邀约  ·  演练",29,Milk,true);
            Left(x,y+51,"雨笺 "+s.Tickets+"   ·   丝线 "+s.Threads+"   ·   同行 "+(8-s.wish.Count)+" / 8",19,Honey);
            Left(x,y+89,s.wish.Count==0?"八人已齐，剩余雨笺保留。":
                "最晚 "+(10-s.Misses)+" 邀见旅伴    连续未中 "+s.Misses+" 次",19,Milk);
            if(!s.Unread&&!replayOrder&&s.Last!=null)
                Button(Box(x+253,y-26,109,48),"上次结果",Key.Action,56,"",false,17);
            if(s.Unread||replayOrder){
                var row=s.Last;
                Left(x,y+141,"第 "+row.number+" 单   ·   实扣 "+row.results.Length+" 张   ·   余 "+s.Tickets+" 张",20,Aqua);
                for(int i=0;i<row.count;i++){
                    int id=i<row.results.Length?row.results[i]:0;
                    string label=id==0?"未使用":id==TideWishLedger.Silk?"丝线  +1":id==TideWishLedger.Gold?"金线  +3":roster.cards[id].display;
                    float u=x+i%2*186,v=y+197+i/2*51;
                    if(id>0){Head(Mid(u+19,v,36,36),id);Hot(Box(u,v-24,162,48),Key.Pick,id);}
                    Left(u+(id>0?46:5),v,label,18,id>0?Honey:id==0?Mist:Milk);
                }
                Left(x,y+439,"本单已保存，换队请另选席位。",17,Mist);
                Button(Box(x,y+472,168,54),"保持队伍",Key.Action,54,"",false,19);
                Button(Box(x+188,y+472,168,54),"去编队",Key.Action,55,"",true,19);
                return;
            }
            Left(x,y+135,"旅伴 8%   金线 20%   丝线 72%   第十邀必得",17,Mist);
            for(int i=0;i<8;i++){
                int id=13+i,rank=s.wish.IndexOf(id);
                float u=x+i%4*95,v=y+164+i/4*76;
                var r=Box(u,v,85,67);Plate(r,rank==0?Honey:rank<0?Ink:Dark(.82f),15);
                Center(u+42,v+20,roster.cards[id].display,17,rank==0?Night:Milk);
                Center(u+42,v+46,rank<0?"已同行":rank==0?"首愿":"第 "+(rank+1)+" 位",15,rank==0?Night:rank<0?Aqua:Mist);
                if(companyCount==0)Hot(r,Key.Action,60+i);
            }
            Left(x,y+337,"点人移到首位，其余顺序不变。",17,Mist);
            if(TideWishLedger.Guest(selected))
                Left(x,y+373,roster.cards[selected].display+"  ·  "+CompanyTips[selected-12],18,Honey);
            if(s.sunny==0){
                Left(x,y+425,"本队尚无晴铃首答凭据。",19,Milk);
                Left(x,y+467,"选左侧演练样例，可试单邀与十邀。",18,Mist);
                return;
            }
            if(s.wish.Count==0){
                Button(Box(x,y+428,357,56),"前往编队",Key.Action,10,"",true,20);return;
            }
            string first=roster.cards[s.wish[0]].display;
            if(companyCount!=0){
                Left(x,y+413,"首愿 "+first+"   ·   最多扣 "+companyCount+" 张，满员即停",18,Milk);
                Button(Box(x,y+462,164,56),"再想想",Key.Action,53,"",false,19);
                Button(Box(x+185,y+462,174,56),"确认邀约",Key.Action,52,"",true,19);
                return;
            }
            Left(x,y+413,"首愿  "+first+"   ·   命中后按顺序递补",18,Milk);
            if(s.Ready(1))Button(Box(x,y+452,166,56),"单邀  ·  1 张",Key.Action,50,"",false,19);
            else Left(x,y+479,"单邀需 1 张",17,Mist);
            if(s.Ready(10))Button(Box(x+183,y+452,174,56),"十邀  ·  10 张",Key.Action,51,"",true,19);
            else Left(x+194,y+479,"十邀需 10 张",17,Mist);
        }
    }
}
