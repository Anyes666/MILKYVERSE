using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using UnityEngine;

namespace Milk.Tide
{
    public sealed partial class TideBook
    {
        // Committed in the same page as the imported facts. Aborting a save
        // leaves the previous page eligible for inspection and retry.
        public bool archiveImported;
    }

    // A v1 projection contains confirmed facts only. It cannot set a world
    // position, an active party, trial records, a balance or a random draw.
#pragma warning disable 0649
    [Serializable] internal sealed class TideArchive
    {
        public int slot,last,supper,favor,sunny,olderGuests,rainClears,rainWinners,rainPrizes,woven;
        public int lampTickets,lampRuns,lampChests,lampInherited,lampLetters;
        public int[] lampDraws;
        public long revision;
        public bool intro,dinner,door;
        public int[] legs,received,pending,levels,legacy,rainChoices;
        public List<string> visits;

        internal static bool Vacant(TideBook target)
        {
            if(target==null||target.archiveImported||target.journalLast!=0||target.journalSupper!=0||target.journalFavor!=0||target.journalDinner||
               target.journalLampDraws?.Length>0||target.journalLampTickets!=0||target.journalLampRuns!=0||
               target.journalLampChests!=0||target.journalLampLetters!=0||target.journalLampInherited!=0||
               target.journalIntro||target.journalDoor||target.journalVisits?.Count>0)return false;
            var l=target.training;
            // Compare every serialized ledger field, including the wish order,
            // so even an unpaid preference or an investment blocks replacement.
            return l!=null&&JsonUtility.ToJson(l)==JsonUtility.ToJson(new TideWishLedger());
        }

        internal TideBook Prepare(int journey)
        {
            if(journey<1||journey>3||slot!=journey||revision<0||levels?.Length!=21||legs?.Length!=48||
               received?.Length!=48||pending?.Length!=48||visits==null||rainChoices?.Length!=9||legacy==null||lampDraws==null)return null;
            var ledger=new TideWishLedger {
                sunny=sunny,olderGuests=olderGuests,legacy=legacy,legs=legs,received=received,pending=pending,
                rainChoices=rainChoices,rainClears=rainClears,rainWinners=rainWinners,rainPrizes=rainPrizes,woven=woven
            };
            ledger.wish.RemoveAll(id=>(olderGuests&(1<<(id-13)))!=0);
            Array.Copy(levels,ledger.levels,levels.Length);
            Array.Copy(levels,ledger.invested,levels.Length);
            var draft=new TideBook {slot=slot,training=ledger,journalLast=last,journalSupper=supper,journalFavor=favor,
                journalLampRuns=lampRuns,journalLampTickets=lampTickets,journalLampDraws=lampDraws,
                journalLampChests=lampChests,journalLampLetters=lampLetters,journalLampInherited=lampInherited,
                journalDinner=dinner,journalIntro=intro,journalDoor=door,journalVisits=visits};
            return draft.Sane()&&ledger.Threads>=0?draft:null;
        }

        internal static void Copy(TideBook source,TideBook target)
        {
            target.archiveImported=source.archiveImported;
            target.training=source.training;
            target.journalLast=source.journalLast;
            target.journalSupper=source.journalSupper;
            target.journalFavor=source.journalFavor;
            target.journalLampRuns=source.journalLampRuns;
            target.journalLampTickets=source.journalLampTickets;
            target.journalLampDraws=source.journalLampDraws;
            target.journalLampChests=source.journalLampChests;
            target.journalLampLetters=source.journalLampLetters;
            target.journalLampInherited=source.journalLampInherited;
            target.journalIntro=source.journalIntro;
            target.journalDinner=source.journalDinner;
            target.journalDoor=source.journalDoor;
            target.journalVisits=source.journalVisits;
        }
    }
#pragma warning restore 0649

    public sealed partial class TideGame
    {
#if UNITY_WEBGL && !UNITY_EDITOR
        [DllImport("__Internal")] static extern void TideArchiveBegin(int slot,int request);
        [DllImport("__Internal")] static extern string TideArchiveTake(int request);
#elif UNITY_ANDROID && !UNITY_EDITOR
        const string ArchiveClass="game.milkwa.echovalley.TideArchive";
#endif
        static int nextArchiveRequest;
        int archiveRequest;
        double archiveDeadline,archivePoll;
        TideBook archiveDraft,archiveTarget;
        string ArchiveStatus="";
        bool ArchiveBusy=>archiveRequest!=0;
        bool CanImportArchive=>archiveDraft!=null&&archiveTarget==book&&archiveDraft.slot==journey&&
            saveAllowed&&!book.readOnly;

        void InspectArchive()
        {
            archiveRequest=0;archiveDraft=archiveTarget=null;ArchiveStatus="";
#if (UNITY_WEBGL || UNITY_ANDROID) && !UNITY_EDITOR
            if(book==null||book.archiveImported)return;
            try{
                archiveTarget=book;
                archiveRequest=++nextArchiveRequest;
                archivePoll=Time.realtimeSinceStartupAsDouble;
                archiveDeadline=archivePoll+9;
#if UNITY_WEBGL
                TideArchiveBegin(journey,archiveRequest);
#else
                using(var player=new AndroidJavaClass("com.unity3d.player.UnityPlayer"))
                using(var owner=player.GetStatic<AndroidJavaObject>("currentActivity"))
                using(var plugin=new AndroidJavaClass(ArchiveClass))
                    plugin.CallStatic("begin",owner,journey,archiveRequest,Resources.Load<TextAsset>("TideArchive").text);
#endif
                ArchiveStatus="正在查找本机同槽旧档…";
            }catch(Exception){ArchiveUnavailable();}
#endif
        }
        void ArchiveUnavailable()
        {
            archiveRequest=0;archiveDraft=null;
            ArchiveStatus="暂时读不到旧档，重选旅程可再试。";
        }
        void PollArchive()
        {
            if(archiveRequest==0||Time.realtimeSinceStartupAsDouble<archivePoll)return;
            archivePoll=Time.realtimeSinceStartupAsDouble+.15;
            if(archiveTarget!=book||archivePoll>archiveDeadline){ArchiveUnavailable();return;}
            string raw=null;
            try{
#if UNITY_WEBGL && !UNITY_EDITOR
                raw=TideArchiveTake(archiveRequest);
#elif UNITY_ANDROID && !UNITY_EDITOR
                using(var plugin=new AndroidJavaClass(ArchiveClass))
                    raw=plugin.CallStatic<string>("take",archiveRequest);
#endif
                if(string.IsNullOrEmpty(raw))return;
                archiveRequest=0;
                if(raw=="empty"){ArchiveStatus="";return;}
                if(raw=="busy"){ArchiveUnavailable();return;}
                if(raw=="invalid"||raw.Length>16384)throw new FormatException();
                var record=JsonUtility.FromJson<TideArchive>(raw);
                var draft=record?.Prepare(journey);
                if(draft==null)throw new FormatException();
                if(TideArchive.Vacant(draft)){ArchiveStatus="旧档暂无可接续的行记或邀约。";return;}
                if(!saveAllowed||book.readOnly||!WriteAccess){ArchiveStatus="找到同槽旧档。本次只读，未接续。";return;}
                if(!TideArchive.Vacant(book)){ArchiveStatus="本槽已有行记、培养或心愿，未合并旧档。";return;}
                archiveDraft=draft;
                archiveDraft.archiveImported=true;
                ArchiveStatus="同槽旧档 · 已收 "+draft.JournalCount()+" 封信 · 雨笺邀约 "+draft.training.Paid+" 次\n接续行记、灯会、邀约和培养，保留原档。";
            }catch(Exception){
                archiveRequest=0;archiveDraft=null;
                ArchiveStatus="旧档版本或记录无法完整核对，已保留原档。";
            }
        }

        bool ImportArchive()
        {
            if(page!=Page.Title||!CanImportArchive||!WriteAccess||!TideArchive.Vacant(book)||
               !archiveDraft.Sane()||!book.Sane()){
                archiveDraft=null;ArchiveStatus="本槽已变化或只读，未接续。";return false;
            }
            // Save keeps the existing generation check, write lease, and three
            // recovery pages. Preserve unrelated pending edits on failure.
            var before=new TideBook();
            TideArchive.Copy(book,before);
            bool dirty=changed,committed=false;
            float priorDelay=autosave;
            try{
                TideArchive.Copy(archiveDraft,book);
                Remember();
                committed=Save();
            }finally{
                if(!committed){
                    TideArchive.Copy(before,book);changed=dirty;autosave=priorDelay;
                    ArchiveStatus="接续未保存，请重新读档核对。";
                }
                archiveDraft=null;
            }
            if(!committed)return false;
            FreshParty();
            ArchiveStatus="已接续本槽行记、邀约和培养，原档仍保留。";
            return true;
        }
    }
}
