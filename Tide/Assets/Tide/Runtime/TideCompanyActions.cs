using System;
using UnityEngine;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        int companyTab,companySeat,companySample,companyRequest,companyCount;
        int[] confirmedQueue;
        bool seatPicked,replayOrder;
        bool SwapToSeat(int from)=>!book.usingOriginal&&seatPicked&&from>=0&&from!=companySeat;
        float MaxLife(int id)=>roster.cards[id].hp*(1+.005f*book.Level(id));
        TideWishLedger Sheet=>companySample==0?book.training:book.examples.Find(s=>s.sample==companySample);
        void StartCompany()
        {
            companyTab=companySample=companyCount=0;companySeat=book.active;seatPicked=replayOrder=false;confirmedQueue=null;
            foreach(var s in book.examples)if(s.Unread){companyTab=2;companySample=s.sample;break;}
        }
        // Publish the new exercise sheet only after Save accepted the entire
        // snapshot. An error restores the exact old journal and pending changes.
        bool WriteSheet(TideWishLedger next)
        {
            if(!saveAllowed||book.readOnly){Note("当前手记只读，演练账本未改动");return false;}
            if(!next.Valid()){Note("演练账不一致，保留上次记录");return false;}
            bool dirty=changed;
            var original=book.training;
            int index=book.examples.FindIndex(s=>s.sample==next.sample);
            if(next.sample==0)book.training=next;
            else if(index<0)book.examples.Add(next);
            else{original=book.examples[index];book.examples[index]=next;}
            Remember();
            if(Save()){
                if(next.sample==0)for(int i=12;i<=24;i++)hp[i]=Mathf.Min(hp[i],MaxLife(i));
                return true;
            }
            if(next.sample==0)book.training=original;
            else if(index<0)book.examples.Remove(next);
            else book.examples[index]=original;
            changed=dirty;Note("保存失败，本次操作未入账，请重新读档核对",4);
            return false;
        }
        void CompanyAction(int action)
        {
            if(page!=Page.Party)return;
            if(action>=10&&action<=13){companyTab=action-10;companyCount=0;replayOrder=false;return;}
            if(action>=20&&action<=23&&companyTab==0&&!book.usingOriginal){
                seatPicked=!seatPicked||companySeat!=action-20;
                companySeat=seatPicked?action-20:book.active;return;
            }
            if(companyTab!=1&&companyTab!=2)return;
            if(action>=30&&action<=33){
                int id=action-30;
                if(id!=0&&!book.examples.Exists(s=>s.sample==id)&&!WriteSheet(TideWishLedger.Example(id)))return;
                companySample=id;companyCount=0;replayOrder=false;return;
            }
            var sheet=Sheet;
            if(action==53){companyCount=0;return;}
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
            if(action==50||action==51){
                int count=action==50?1:10;
                if(companyTab!=2||!sheet.Ready(count)||companyCount!=0)return;
                companyCount=count;companyRequest=sheet.orders.Count+1;
                confirmedQueue=sheet.wish.ToArray();return;
            }
            if(!saveAllowed){Note("只读手记不能更改演练记录");return;}
            var draft=JsonUtility.FromJson<TideWishLedger>(JsonUtility.ToJson(sheet));
            if(companyTab==1){
                if(action<40||action>42)return;
                int id=action==42?Array.FindIndex(draft.levels,0,12,n=>n>0):selected;
                int delta=action==40?1:-1;
                if(!draft.Train(id,delta)){Note("未持有、等级已到边界或可用点数不足");return;}
                int diff=draft.Spent-sheet.Spent;
                if(WriteSheet(draft))Note(roster.cards[id].display+(diff<0?"  返还 ":"  投入 ")+Math.Abs(diff)+" 点  ·  仅此演练账");
                return;
            }
            if(action==52){
                if(companyCount==0)return;
                int count=companyCount;companyCount=0;
                var confirmed=draft.Invite(companyRequest,count,confirmedQueue,()=>UnityEngine.Random.Range(0,10000));
                if(confirmed==null){Note("心愿有变化，请重新确认");return;}
                if(!WriteSheet(draft))return;
                int actor=Array.Find(confirmed.results,TideWishLedger.Guest);
                if(actor>0)Preview(actor);
            }else if(action==54||action==55){
                if(!sheet.Unread)return;
                draft.shown=draft.orders.Count;
                if(WriteSheet(draft)&&action==55)companyTab=0;
            }else if(action>=60&&action<=67&&companyCount==0){
                int id=13+action-60;
                Preview(id);
                if(sheet.wish.IndexOf(id)>0&&draft.First(id))WriteSheet(draft);
            }
        }
    }
}
