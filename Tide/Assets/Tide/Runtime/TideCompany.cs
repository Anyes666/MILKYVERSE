using System;
using System.Collections.Generic;
using UnityEngine;

namespace Milk.Tide
{
    // The original 25-card index is frozen. Only the projection below is playable.
    public sealed partial class TideBook
    {
        public static readonly int[] PlayOrder={22,21,23,24,12,13,14,15,16,17,18,19,20};
        public static bool CanPlay(int id)=>id>=12&&id<=24;
        public int practice,suppers,hosts,ridgeFlags;
        public TideTrialRecord trials;
        public TideWishLedger training=new TideWishLedger();
        // Example accounts are created only by choosing a labelled scenario.
        public List<TideWishLedger> examples=new List<TideWishLedger>();
        static readonly TideWishLedger[] Sources={new TideWishLedger(),TideWishLedger.Example(1),TideWishLedger.Example(2),TideWishLedger.Example(3)};
        static readonly TideWishLedger EarlierLastSeat=TideWishLedger.EarlierLastSeat();
        public int Level(int id)=>CanPlay(id)?training.levels[id]:0;
        public int[] sourceParty;
        public int sourceActive;
        public string sourceStamp;
        public bool HasOriginal=>ValidSeats(originalOrder,21)&&Array.IndexOf(originalOrder,originalLeader)>=0;
        public bool Borrowed(int seat)
        {
            if(seat<0||seat>3)return false;
            int id=party[seat];
            return usingOriginal?(seat>=originalOrder.Length||id!=originalOrder[seat]):id<21;
        }
        static bool ValidSeats(int[] ids,int max)
        {
            if(ids==null||ids.Length<1||ids.Length>4)return false;
            for(int i=0;i<ids.Length;i++)
                if(ids[i]<0||ids[i]>=max||Array.IndexOf(ids,ids[i])!=i)return false;
            return true;
        }
        static bool PlayableSeats(int[] seats)=>ValidSeats(seats,25)&&seats.Length==4&&Array.TrueForAll(seats,CanPlay);
        // Keep every verified seat before filling ANY gap. The caller supplies
        // ownership evidence when available. A party copy never confers ownership.
        internal static int[] Project(int[] source,int leader,out int first,Predicate<int> owned=null)
        {
            int[] next={-1,-1,-1,-1};
            first=-1;
            if(source!=null)for(int i=0;i<Math.Min(4,source.Length);i++){
                int id=source[i];
                if(!CanPlay(id)||id<21&&owned!=null&&!owned(id)||Array.IndexOf(next,id)>=0)continue;
                next[i]=id;
                if(first<0||id==leader)first=i;
            }
            int fill=0;
            for(int i=0;i<4;i++)if(next[i]<0){
                while(Array.IndexOf(next,PlayOrder[fill])>=0)fill++;
                next[i]=PlayOrder[fill++];
            }
            if(first<0)first=0;
            return next;
        }
        public bool Reference(TideRoster roster,string[] ids,string lead,float[] health)
        {
            if(ids==null||ids.Length<1||ids.Length>4||string.IsNullOrEmpty(lead))return false;
            int activeIndex=Array.IndexOf(ids,lead);
            if(activeIndex<0)return false;
            var mapped=Array.ConvertAll(ids,key=>Array.FindIndex(roster.cards,c=>c.id==key));
            if(!ValidSeats(mapped,21))return false;
            var old=originalOrder;
            int oldLead=originalLeader;
            originalOrder=mapped;originalLeader=mapped[activeIndex];
            if(!usingOriginal||SetOriginal(true,health)||SetOriginal(false,health))return true;
            originalOrder=old;originalLeader=oldLead;
            return false;
        }
        public bool SetOriginal(bool enabled,float[] health)
        {
            if(!HasOriginal||!enabled&&!usingOriginal||health==null||health.Length<25)return false;
            int[] trial=usingOriginal?trialOrder:party;
            int start=usingOriginal?trialLeader:active;
            if(!PlayableSeats(trial)||start<0||start>3)return false;
            int[] next=enabled?Project(originalOrder,originalLeader,out start):(int[])trial.Clone();
            if(health[next[start]]<=0)start=Array.FindIndex(next,id=>health[id]>0);
            if(start<0)return false;
            if(enabled&&!usingOriginal){trialOrder=(int[])party.Clone();trialLeader=active;}
            usingOriginal=enabled;party=next;active=start;
            return true;
        }

        internal bool Migrate(string stamp)
        {
            if(format!=1||!Basic()||!ValidSeats(party,25))return false;
            if(originalOrder!=null&&originalOrder.Length>0&&!HasOriginal)return false;
            if(usingOriginal){
                if(!HasOriginal||!ValidSeats(trialOrder,25)||trialOrder.Length!=4||trialLeader<0||trialLeader>3)return false;
                for(int i=0;i<originalOrder.Length;i++)if(party[i]!=originalOrder[i])return false;
            }
            sourceParty=(int[])party.Clone();sourceActive=active;sourceStamp=stamp;
            training=new TideWishLedger();examples=new List<TideWishLedger>();
            trials=null;ridgeFlags=practice=suppers=hosts=0;
            // A v1 local trial remains a trial. A formal team uses the raw
            // bridge payload, never the padded v1 seats or an inferred unlock.
            if(usingOriginal){
                trialOrder=Project(trialOrder,trialOrder[trialLeader],out trialLeader);
                party=Project(originalOrder,originalLeader,out active);
            }else{
                party=Project(sourceParty,sourceParty[sourceActive],out active);
                trialOrder=null;trialLeader=0;
            }
            format=2;
            return Sane();
        }
        bool Basic()=>party!=null&&party.Length==4&&active>=0&&active<=3&&charm>=0&&charm<=3&&
            shells?.Length==4&&trails?.Length==4&&bestTime?.Length==4&&met!=null&&victories!=null&&vistas!=null&&
            Array.TrueForAll(shells,b=>b>=0&&b<=255)&&Array.TrueForAll(bestTime,t=>t>=0)&&
            (!inValley||safeSpot.sqrMagnitude<1600*1600)&&
            (!guide||destination.sqrMagnitude<1600*1600&&!string.IsNullOrEmpty(waypoint)&&waypoint.Length<=80);
        public bool Sane()
        {
            if(format!=2||!Basic()||!PlayableSeats(party))return false;
            if(!string.IsNullOrEmpty(sourceStamp)&&(!ValidSeats(sourceParty,25)||sourceParty.Length!=4||sourceActive<0||sourceActive>3))return false;
            if(originalOrder!=null&&originalOrder.Length>0&&!HasOriginal)return false;
            if(usingOriginal){
                if(!HasOriginal||!PlayableSeats(trialOrder)||trialLeader<0||trialLeader>3)return false;
                var expected=Project(originalOrder,originalLeader,out _);
                for(int i=0;i<4;i++)if(party[i]!=expected[i])return false;
            }
            if(ridgeFlags<0||ridgeFlags>15||practice<0||practice>65535||hosts<0||hosts>4095||suppers<0||suppers>9999||trials!=null&&!trials.Sane())return false;
            if(training==null||training.sample!=0||!training.Valid()||!training.SameEvidence(Sources[0])||examples==null||examples.Count>3)return false;
            int seen=0;
            foreach(var example in examples){
                if(example==null||example.sample<1||example.sample>3||(seen&(1<<example.sample))!=0||!example.Valid()||
                   (!example.SameEvidence(Sources[example.sample])&&!example.SameEvidence(EarlierLastSeat)))return false;
                seen|=1<<example.sample;
            }
            return true;
        }
    }
}
