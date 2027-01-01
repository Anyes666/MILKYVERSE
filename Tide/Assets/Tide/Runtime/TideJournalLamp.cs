using System;
using UnityEngine;

namespace Milk.Tide
{
    public sealed partial class TideBook
    {
        internal int LampMask
        {
            get{
                int mask=journalLampInherited<<4;
                if(journalLampDraws!=null)foreach(int id in journalLampDraws)mask|=1<<(id-4);
                for(int i=0;i<4;i++)if(JournalVisit("lamp"+i)!=0)mask|=1<<i;
                return mask;
            }
        }
        internal int LampBalance
        {
            get{
                int mask=LampMask;
                return Math.Max(0,3+journalLampChests+Bits(journalSupper&15)+Bits(mask&15)+journalLampTickets-3*Bits(mask>>4));
            }
        }
        bool LampSane()
        {
            if(journalLampChests<0||journalLampChests>5||journalLampInherited<0||journalLampInherited>15||
               journalLampRuns<0||journalLampRuns>1000000000||journalLampTickets<0||journalLampTickets>1000000000||
               journalLampTickets>3L*journalLampRuns||journalLampDraws?.Length>4)return false;
            int mask=journalLampInherited;
            if(journalLampDraws!=null)foreach(int id in journalLampDraws){
                if(id<8||id>11||(mask&(1<<(id-8)))!=0)return false;
                mask|=1<<(id-8);
            }
            return journalLampLetters>=0&&(journalLampLetters&~LampMask)==0;
        }
        internal int LampDraw(int expected,int rank)
        {
            if(LampMask!=expected||LampBalance<3||rank<0)return 0;
            for(int id=8;id<12;id++){
                if((expected&(1<<(id-4)))!=0)continue;
                if(rank>0){rank--;continue;}
                int n=journalLampDraws?.Length??0;
                Array.Resize(ref journalLampDraws,n+1);
                journalLampDraws[n]=id;
                return id;
            }
            return 0;
        }
    }

    public sealed partial class TideGame
    {
        void JournalLampShop()
        {
            int mask=book.LampMask,left=4-TideBook.Bits(mask>>4);
            var letters=JournalData.Get("lamp5").choices;
            string available="";
            for(int i=4;i<8;i++)if((mask&(1<<i))==0)available+=letters[i].label+"   ";
            JournalShow("奶花灯摊","奶花灯签  "+book.LampBalance+" 枚    ·    家人 "+TideBook.Bits(mask)+" / 8",
                left==0?"灯下的人都回来了。":"每次用 3 枚灯签，随机接一位家人回家。不会重复。\n"+available,
                "接回的家人可同行巡灯、捎来家信、参加聚餐。");
            if(left>0&&book.LampBalance>=3)JournalButton("用 3 枚灯签",()=>{
                JournalShow("奶花灯摊","确认接人","从以下家人中等概率接一位回家，花费 3 枚灯签。",available);
                int rank=UnityEngine.Random.Range(0,left);
                JournalButton("确认接人",()=>{
                    int id=0;
                    if(!JournalWrite(()=>(id=book.LampDraw(mask,rank))!=0))return;
                    JournalShow("奶花灯摊",letters[id-4].label,JournalData.greetings[id-4],"已回家    ·    灯签剩余 "+book.LampBalance+" 枚");
                    JournalButton("回到灯摊",JournalLampShop);JournalLink("lamp4");JournalButton("离开",CloseJournal);
                });
                JournalButton("再想想",JournalLampShop);
            });
            JournalLink("lamp4");
            if(book.journalLampLetters!=0)JournalButton("翻看家信",()=>{
                JournalShow("灯下的家信","信匣","选一封信，看看家人写了什么。");
                for(int i=0;i<8;i++)if((book.journalLampLetters&(1<<i))!=0){
                    var l=letters[i];
                    JournalButton(l.label,()=>JournalRead("灯下的家信",l.label,l.lines,"收好",JournalLampShop));
                }
            });
            JournalButton("离开",CloseJournal);
        }
        void JournalLampRun()
        {
            var letters=JournalData.Get("lamp5").choices;
            int mask=book.LampMask;
            JournalShow("巡灯夜航","同行护灯","避开灯蛾，护送三轮。选一位家人陪你走，抵达时会收到家信。","完成三轮可得 3 枚灯签。");
            void Run(int seat){
                JournalGame("巡灯夜航","watch",book.journalLampRuns%10000+23,"找到没有灯蛾的安全位置。",errors=>{
                    if(!JournalWrite(()=>{
                        if(book.journalLampTickets>999999997||book.journalLampRuns>=1000000000)return false;
                        book.journalLampTickets+=3;book.journalLampRuns++;
                        if(seat>=0)book.journalLampLetters|=1<<seat;
                        return true;
                    }))return;
                    JournalShow("巡灯夜航","平安抵达","奶花灯签 +3    ·    现有 "+book.LampBalance+" 枚");
                    if(seat>=0)JournalButton("读家信",()=>JournalRead("灯下的家信",letters[seat].label,letters[seat].lines,"收好",CloseJournal));
                    JournalLink("lamp5");JournalButton("再走一次",JournalLampRun);JournalButton("离开",CloseJournal);
                });
            }
            if(mask==0)JournalButton("独自巡灯",()=>Run(-1));
            for(int i=0;i<8;i++)if((mask&(1<<i))!=0){int seat=i;JournalButton(letters[i].label,()=>Run(seat));}
        }
    }
}
