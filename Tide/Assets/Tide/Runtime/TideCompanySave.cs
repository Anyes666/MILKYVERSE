using System;
using UnityEngine;

namespace Milk.Tide
{
    internal interface ITideShelf
    {
        string Read(string key);
        void Write(string key,string value);
    }

    // Game and test code use exactly the same transaction protocol. Only the
    // storage device is different. QA never reads, resets or writes PlayerPrefs.
    internal sealed class TideShelf : ITideShelf
    {
        public string Read(string key)=>PlayerPrefs.HasKey(key)?PlayerPrefs.GetString(key):null;
        public void Write(string key,string value)
        {
            PlayerPrefs.SetString(key,value);
            PlayerPrefs.Save();
        }
    }

    public sealed partial class TideBook
    {
        [NonSerialized] internal int slot,revision;
        [NonSerialized] internal bool readOnly;
        [NonSerialized] string openedHead;
        public static string Key(int journey)=> "Milk.Tomorrow.v2.slot."+journey;
        internal static string OldKey(int journey)=> "Milk.Harbor.v1.slot."+journey;

        // Each descriptor authenticates the slot and generation for accidental
        // corruption detection. The checksum isn't a security or anti-cheat API.
        internal static string Stamp(string raw)
        {
            uint n=2166136261;
            unchecked{foreach(char c in raw)n=(n^c)*16777619;}
            return n.ToString("x8");
        }
        static string Seal(int journey,int serial,string raw)=>Stamp(journey+"/"+serial+"/"+raw);
        static string Bank(string key,int serial)=>key+".page."+(serial%3);
        static bool ReadPage(ITideShelf shelf,int journey,int serial,string stamp,out TideBook page)
        {
            page=null;
            if(serial<1)return false;
            try{
                string raw=shelf.Read(Bank(Key(journey),serial));
                if(string.IsNullOrEmpty(raw)||raw.Length>512000||Seal(journey,serial,raw)!=stamp)return false;
                var parsed=JsonUtility.FromJson<TideBook>(raw);
                if(parsed==null||!parsed.Sane())return false;
                parsed.revision=serial;parsed.slot=journey;page=parsed;
                return true;
            }catch(Exception){return false;}
        }
        static bool Head(string value,int journey,out int serial,out string[] fields)
        {
            serial=0;fields=null;
            if(string.IsNullOrEmpty(value)||value.Length>100)return false;
            fields=value.Split('/');
            if(fields.Length<4||fields.Length>6||fields[0]!=journey.ToString()||
               !int.TryParse(fields[1],out serial)||serial<1||fields.Length!=3+Math.Min(serial,3))return false;
            return fields[fields.Length-1]==Stamp(value.Substring(0,value.LastIndexOf('/')));
        }
        static bool Restore(ITideShelf shelf,int journey,string head,bool fallback,out TideBook book)
        {
            book=null;
            if(!Head(head,journey,out int serial,out var fields))return false;
            for(int age=0;age<fields.Length-3;age++){
                if(!ReadPage(shelf,journey,serial-age,fields[2+age],out book))continue;
                book.openedHead=head;
                book.readOnly=fallback||age!=0;
                return true;
            }
            return false;
        }
        public static bool Open(int journey,out TideBook book)=>Open(new TideShelf(),journey,out book);
        internal static bool Open(ITideShelf shelf,int journey,out TideBook book)
        {
            book=new TideBook{readOnly=true};
            if(journey<1||journey>3)return false;
            try{
                string key=Key(journey),head=shelf.Read(key),previous=shelf.Read(key+".previous");
                bool hadDescriptor=head!=null||previous!=null;
                if(hadDescriptor){
                    if(Restore(shelf,journey,head,false,out var saved)||
                       Restore(shelf,journey,previous,true,out saved)){
                        book=saved;return !book.readOnly;
                    }
                    // Nothing in v2 can be trusted. A valid local v1 can
                    // still be viewed on its own, never merged or committed.
                }
                // Never publish an uncommitted page, including an interrupted
                // first creation. Legacy content remains available unchanged.
                var source=shelf.Read(OldKey(journey));
                if(hadDescriptor&&source==null)return false;
                var fresh=new TideBook();
                if(source!=null){
                    if(source.Length>512000||!source.Contains("\"format\"")||!source.Contains("\"party\""))return false;
                    fresh=JsonUtility.FromJson<TideBook>(source);
                    if(fresh==null||!fresh.Migrate(Stamp(source)))return false;
                }
                fresh.slot=journey;fresh.readOnly=hadDescriptor;book=fresh;return !hadDescriptor;
            }catch(Exception e){Debug.LogWarning("Journey read "+e.GetType().Name);return false;}
        }
        public bool Store(int journey)=>Store(new TideShelf(),journey);
        // The descriptor check and the rotating page write must be one
        // critical section. The desktop host also holds an origin-wide lease
        // before Unity loads its memory-backed copy of PlayerPrefs.
        static readonly object writeMutex=new object();
        static bool writing;
        internal bool Store(ITideShelf shelf,int journey)
        {
            lock(writeMutex){
                if(writing)return false;
                writing=true;
                try{return Commit(shelf,journey);}finally{writing=false;}
            }
        }
        bool Commit(ITideShelf shelf,int journey)
        {
            if(readOnly||journey<1||journey>3||slot!=journey||revision==int.MaxValue||!Sane())return false;
            string key=Key(journey);
            try{
                if(shelf.Read(key)!=openedHead)return false; // stale load or a different writer
                string[] previous=null;
                if(revision>0){
                    if(!Head(openedHead,journey,out var current,out previous)||current!=revision||
                       !ReadPage(shelf,journey,revision,previous[2],out _))return false;
                }else{
                    string source=shelf.Read(OldKey(journey));
                    if((source==null?null:Stamp(source))!=sourceStamp||shelf.Read(key+".previous")!=null)return false;
                }
                int serial=revision+1;
                var raw=JsonUtility.ToJson(this);
                if(raw.Length>512000)return false;
                var seal=Seal(journey,serial,raw);
                string bank=Bank(key,serial);
                shelf.Write(bank,raw);
                if(shelf.Read(bank)!=raw||!ReadPage(shelf,journey,serial,seal,out _))return false;
                string descriptor=journey+"/"+serial+"/"+seal;
                if(previous!=null){
                    for(int i=2;i<Math.Min(4,previous.Length-1);i++)descriptor+="/"+previous[i];
                    shelf.Write(key+".previous",openedHead);
                    if(shelf.Read(key+".previous")!=openedHead)return false;
                }
                if(shelf.Read(key)!=openedHead)return false;
                string next=descriptor+"/"+Stamp(descriptor);
                shelf.Write(key,next); // sole commit point, after a full replay
                if(shelf.Read(key)!=next)return false;
                revision=serial;openedHead=next;return true;
            }catch(Exception e){Debug.LogWarning("Journey write "+e.GetType().Name);return false;}
        }
    }
}
