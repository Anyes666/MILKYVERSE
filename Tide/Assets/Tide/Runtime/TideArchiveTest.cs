#if UNITY_EDITOR
using System;
using System.Collections.Generic;
using UnityEngine;

namespace Milk.Tide
{
    internal static class TideArchiveChecks
    {
        internal static void Run(Action<bool,string> check)
        {
            var incoming=new TideArchive{
                slot=2,revision=7,sunny=2,olderGuests=64,legacy=new[]{19,-2,-1},
                lampDraws=new[]{10},lampRuns=1,lampTickets=3,lampLetters=64,
                legs=new int[48],received=new int[48],pending=new int[48],levels=new int[21],
                rainChoices=new int[9],last=1,intro=true,visits=new List<string>{"bond-frog=1"}
            };
            incoming.legs[0]=8;incoming.pending[0]=2;incoming.levels[0]=2;
            var decoded=JsonUtility.FromJson<TideArchive>(JsonUtility.ToJson(incoming));
            var draft=decoded.Prepare(2);
            check(draft!=null&&decoded.Prepare(1)==null,"archive slot is binding");
            check(draft.training.Tickets==7&&draft.training.Misses==2&&draft.training.Owns(19)&&
                  draft.training.invested[0]==2&&draft.training.pending[0]==2&&draft.training.received[0]==0,
                  "archive receipts, pity, investment and unclaimed letter");
            var memory=new TideCompanyMemory();
            check(TideBook.Open(memory,2,out var book)&&TideArchive.Vacant(book),"archive empty target");
            book.shells[1]=3;
            check(book.Store(memory,2)&&TideArchive.Vacant(book),"archive keeps independent exploration");
            var snapshot=new TideBook();
            draft.archiveImported=true;
            TideArchive.Copy(book,snapshot);
            TideArchive.Copy(draft,book);
            memory.stop=memory.writes+1;
            check(!book.Store(memory,2),"archive interrupted publication");
            TideArchive.Copy(snapshot,book);
            check(TideArchive.Vacant(book)&&book.shells[1]==3,"archive restores live state on failure");
            memory.stop=0;
            TideArchive.Copy(draft,book);
            check(book.Store(memory,2)&&!TideArchive.Vacant(book),"archive cannot be imported twice");
            check(TideBook.Open(memory,2,out var restored)&&restored.shells[1]==3&&restored.archiveImported&&
                  restored.journalLampDraws[0]==10&&restored.journalLampLetters==64&&
                  restored.JournalVisit("bond-frog")==1&&restored.training.Paid==3&&
                  restored.training.pending[0]==2&&!TideArchive.Vacant(restored),"archive save and reopen");
            check(TideBook.Open(memory,1,out var other)&&TideArchive.Vacant(other),"archive independent slot");
            other.training.First(20);
            check(!TideArchive.Vacant(other),"archive keeps even a pending wish preference");
            decoded.legacy=new[]{19,19};
            check(decoded.Prepare(2)==null,"archive rejects duplicate guests");
        }
    }
}
#endif
