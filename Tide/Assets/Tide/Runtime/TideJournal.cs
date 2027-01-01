using System;
using System.Collections.Generic;
using UnityEngine;

namespace Milk.Tide
{
#pragma warning disable 0649
    [Serializable] internal sealed class TideJournal
    {
        [Serializable] internal sealed class Line {public string who,text;}
        [Serializable] internal sealed class Choice {public string label,token;public Line[] lines;}
        [Serializable] internal sealed class Leg
        {
            public string label,mode,clue,discovery,other;
            public string[] places;
            public int seed,from;
            public Line after;
        }
        [Serializable] internal sealed class Episode
        {
            public string id,title,task,scene,chapter,mode;
            public string[] scenes;
            public int[] requires;
            public Line[] intro,arrival,letters,starts;
            public Leg[] legs;
            public Choice[] choices;
        }
        public Episode[] episodes;
        public Line[] gathering,dinner,reunion,favors;
        public string[] greetings;
        public Line order;
        public HomeValley.Address[] extra;
        [NonSerialized] Dictionary<string,Episode> index;
        static TideJournal current;
        internal static TideJournal Data {
            get{
                if(current==null){
                    var loaded=JsonUtility.FromJson<TideJournal>(Resources.Load<TextAsset>("Journal").text);
                    loaded.index=new Dictionary<string,Episode>();
                    foreach(var e in loaded.episodes)loaded.index.Add(e.id,e);
                    current=loaded;
                }
                return current;
            }
        }
        internal Episode Get(string id)=>index.TryGetValue(id,out var e)?e:null;
        public static void Extend(HomeValley.Catalogue data)
        {
            int at=data.sites.Length;
            if(Array.Exists(data.sites,s=>s.kind=="supper"))return;
            Array.Resize(ref data.sites,at+Data.extra.Length);
            foreach(var s in Data.extra){
                data.sites[at++]=new HomeValley.Address{id=s.id,kind=s.kind,number=s.number,name=s.name,region=s.region,
                    x=s.x,z=s.z,y=ValleyGround.Height(s.x,s.z)};
            }
        }
    }
#pragma warning restore 0649
    public sealed partial class TideBook
    {
        public int journalLast,journalSupper,journalFavor;
        public int journalLampTickets,journalLampChests,journalLampInherited,journalLampLetters,journalLampRuns;
        public int[] journalLampDraws=Array.Empty<int>();
        public bool journalDinner,journalIntro,journalDoor;
        public List<string> journalVisits=new List<string>();
        public int JournalVisit(string id)
        {
            if(journalVisits!=null)foreach(string row in journalVisits)
                if(row!=null&&row.StartsWith(id+"=",StringComparison.Ordinal))return row[row.Length-1]-'0';
            return 0;
        }
        public void JournalRecord(string id,int n)
        {
            journalVisits??=new List<string>();
            journalVisits.RemoveAll(s=>s.StartsWith(id+"=",StringComparison.Ordinal));
            journalVisits.Add(id+"="+n);
        }
        internal bool JournalReady(TideJournal.Episode e)
        {
            if(e.requires!=null)foreach(int n in e.requires)if(training.received[n-1]==0)return false;
            return true;
        }
        public bool JournalSane()
        {
            if(training==null||training.legs?.Length!=48||training.received?.Length!=48||training.pending?.Length!=48)return false;
            if(journalFavor<0||journalFavor>2||journalFavor!=0&&training.legs[0]==0||!LampSane()||journalLast<0||journalLast>48||journalSupper<0||journalSupper>63||
               journalDoor&&training.legs[47]!=7)return false;
            for(int i=0;i<48;i++){
                if(training.legs[i]<0||training.legs[i]>8||training.received[i]<0||training.received[i]>2||
                   training.pending[i]<0||training.pending[i]>2||training.received[i]!=0&&training.pending[i]!=0||
                   (training.received[i]!=0||training.pending[i]!=0)&&training.legs[i]!=8||
                   training.legs[i]>0&&!JournalReady(TideJournal.Data.episodes[i]))return false;
            }
            if(journalVisits==null)return true; // pre-journal v2
            if(journalVisits.Count>120)return false;
            var seen=new HashSet<string>();
            foreach(string row in journalVisits){
                if(string.IsNullOrEmpty(row)||row.Length<3||row.Length>48||row[row.Length-2]!='=')return false;
                string id=row.Substring(0,row.Length-2);
                int k=row[row.Length-1]-'0';
                if(!seen.Add(id)||TideJournal.Data.Get(id)==null||id.StartsWith("story-")||
                   k<1||k>(id.StartsWith("bond-")?5:id=="morning-train"?3:2))return false;
            }
            return true;
        }
        internal int JournalCount(){
            int count=0;
            foreach(int answer in training.received)if(answer!=0)count++;
            return count;
        }
        internal int JournalNext()
        {
            int best=0,score=-1;
            for(int i=0;i<48;i++){
                if(training.received[i]!=0||!JournalReady(TideJournal.Data.episodes[i]))continue;
                int priority=(training.legs[i]==8?4:training.legs[i]>0?2:0)+(journalLast==i+1?1:0);
                if(priority>score){best=i+1;score=priority;}
            }
            return best;
        }
        internal string JournalGoal(){
            int n=JournalNext();
            if(n==1&&training.legs[0]==0&&!journalIntro&&!journalDinner&&journalSupper==0)return "camp";
            if(!journalDinner&&(n==0||training.legs[n-1]==0&&(n==2||n==48||n>1&&(n-1)%4==0&&JournalCount()>0))){
                if((journalSupper&32)!=0)return "camp";
                if((journalSupper&16)!=0)return "bell";
                foreach(var s in TideJournal.Data.extra)if((journalSupper&(1<<s.number))==0)return s.id;
                return "camp";
            }
            return n==0?"":"story-"+n;
        }
        internal bool JournalStep(int i,int expected)
        {
            if(i<0||i>=48||expected<0||expected>=8||training.legs[i]!=expected||
               JournalGoal()!="story-"+(i+1)||journalDoor)return false;
            journalLast=i+1;
            if(i==47&&expected==7)journalDoor=true;
            else training.legs[i]++;
            return true;
        }
        internal bool JournalChoose(int i,int answer,bool collect)
        {
            if(i<0||i>=48||answer<1||answer>2||training.legs[i]!=8||training.received[i]!=0||
               training.pending[i]!=(collect?answer:0))return false;
            training.pending[i]=collect?0:answer;
            if(collect)training.received[i]=answer;
            return true;
        }
    }
}
