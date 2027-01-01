using System;
using UnityEngine;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        int companyTab,companySeat,companyRequest,companyCount,wishHistoryPage;
        int[] confirmedQueue;
        bool seatPicked,replayOrder;
        bool SwapToSeat(int from)=>!book.usingOriginal&&seatPicked&&from>=0&&from!=companySeat;
        float MaxLife(int id)=>roster.cards[id].hp*(1+.005f*book.Level(id));
        TideWishLedger Sheet=>book.training;
        void StartCompany()
        {
            companyTab=Sheet.Unread?2:0;
            companyCount=wishHistoryPage=0;companySeat=book.active;seatPicked=replayOrder=false;confirmedQueue=null;
        }
        void OpenWish()
        {
            if(page!=Page.Party)Panel(Page.Party);
            if(page!=Page.Party)return;
            companyTab=2;companyCount=wishHistoryPage=0;replayOrder=false;
            int guest=Sheet.Unread?Array.Find(Sheet.Last.results,TideWishLedger.Guest):0;
            int actor=guest>0?guest:Sheet.sunny==0?12:Sheet.wish.Count>0?Sheet.wish[0]:selected;
            if(actor!=selected)Preview(actor);
        }
        // The draw and the saved receipt are one transaction. A failed write
        // must not replace a player's confirmed sheet or expose an unpaid roll.
        bool WriteSheet(TideWishLedger next)
        {
            if(!saveAllowed||book.readOnly){Note("手记只读，未改动旅程");return false;}
            if(next.sample!=0||!next.Valid()){Note("记录不一致，已保留上次进度");return false;}
            bool dirty=changed;
            var original=book.training;
            book.training=next;Remember();
            if(Save()){
                for(int i=12;i<=24;i++)hp[i]=Mathf.Min(hp[i],MaxLife(i));
                return true;
            }
            book.training=original;
            changed=dirty;Note("保存失败，本次操作未入账，请重新读档核对",4);
            return false;
        }
        void CompanyAction(int action)
        {
            if(page!=Page.Party)return;
            if(action==12){OpenWish();return;}
            if(action>=10&&action<=13){companyTab=action-10;companyCount=wishHistoryPage=0;replayOrder=false;return;}
            if(action>=20&&action<=23&&companyTab==0&&!book.usingOriginal){
                seatPicked=!seatPicked||companySeat!=action-20;
                companySeat=seatPicked?action-20:book.active;return;
            }
            if(companyTab!=1&&companyTab!=2)return;
            var sheet=Sheet;
            if(companyTab==2&&action==70&&companyCount==0){wishHistoryPage=1;return;}
            if(wishHistoryPage!=0){
                if(action==71&&wishHistoryPage>1)wishHistoryPage--;
                if(action==72&&wishHistoryPage*10<sheet.Paid)wishHistoryPage++;
                if(action==73)wishHistoryPage=0;
                return;
            }
            if(action==53){companyCount=0;return;}
            if(action==57&&companyTab==2&&sheet.sunny==0){
                Panel(Page.Play);JournalTrack("rain-sunny");return;
            }
            if(action==56&&companyTab==2&&sheet.Last!=null&&!sheet.Unread){
                replayOrder=true;companyCount=0;return;
            }
            if(replayOrder){
                if(action==54||action==55){
                    replayOrder=false;
                    if(action==55)companyTab=0;
                }
                return;
            }
            if(!saveAllowed||book.readOnly){Note("手记只读，未改动旅程");return;}
            if(action==50||action==51){
                int count=action==50?1:10;
                if(companyTab!=2||!sheet.Ready(count)||companyCount!=0)return;
                companyCount=count;companyRequest=sheet.orders.Count+1;
                confirmedQueue=sheet.wish.ToArray();return;
            }
            var draft=JsonUtility.FromJson<TideWishLedger>(JsonUtility.ToJson(sheet));
            if(companyTab==1){
                if(action<40||action>42)return;
                int id=action==42?Array.FindIndex(draft.levels,0,12,n=>n>0):selected;
                int delta=action==40?1:-1;
                if(!draft.Train(id,delta)){Note("请检查旅伴、等级和成长点余额");return;}
                int diff=draft.Spent-sheet.Spent;
                if(WriteSheet(draft))Note(roster.cards[id].display+(diff<0?"  返还 ":"  投入 ")+Math.Abs(diff)+" 点");
                return;
            }
            if(action==52){
                if(companyCount==0)return;
                int count=companyCount;companyCount=0;
                var confirmed=draft.Invite(companyRequest,count,confirmedQueue,
                    ()=>UnityEngine.Random.Range(0,10000),size=>UnityEngine.Random.Range(0,size));
                if(confirmed==null){Note("心愿有变化，请重新确认");return;}
                if(!WriteSheet(draft))return;
                int actor=Array.Find(confirmed.results,TideWishLedger.Guest);
                if(actor>0){Preview(actor);sound.Cue("swap");}
            }else if(action==54||action==55){
                if(!sheet.Unread)return;
                draft.shown=draft.orders.Count;
                if(WriteSheet(draft)&&action==55)companyTab=0;
            }else if(action>=60&&action<=67&&companyCount==0&&!sheet.Unread){
                int id=13+action-60;
                if(sheet.wish.IndexOf(id)>0&&draft.First(id)&&!WriteSheet(draft))return;
                if(selected!=id)Preview(id);
            }
        }
    }
}
