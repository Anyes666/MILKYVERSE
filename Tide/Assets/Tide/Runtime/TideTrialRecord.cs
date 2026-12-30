using System;
using System.Collections.Generic;

namespace Milk.Tide
{
    // Practice only. The owning TideBook already scopes records by journey.
    // Do not use a completion, a drawing, or a score as a story/roster flag.
    [Serializable] public sealed class TideTrialRecord
    {
        [Serializable] public sealed class Best
        {
            public int layout, assistance, preserved, corrections, ticks;
        }
        [Serializable] public sealed class Entry
        {
            public string route;
            public int rules, clears, checkpoint, paths;
            public bool intact;
            public List<Best> best=new List<Best>();
        }
        public List<Entry> entries;
        // Two optional sketches, kept separately from the old mist-window story.
        public string leftSketch,rightSketch;
        public const int Rules=1;
        // Bit 0 is a manual assist. Keep old 2/3 records whose starting
        // room was unknown. New checkpoint attempts carry that room as well.
        public static int FromCheckpoint(int offset)=>2|(offset<<2);
        public static string RunLabel(int assistance){
            if((assistance&2)==0)return "全程";
            int skip=assistance>>2;
            return skip>0?"第"+(skip+1)+"关起":"续练";
        }
        // Saved glass shows only the lines. Drawing a line in reverse,
        // repeating it or changing stroke order leaves the same picture.
        // Each window row has a middle pin. A line between the outer
        // pins covers the same two spans as drawing through that pin.
        static ulong Lines(string line)
        {
            ulong set=0;
            for(int i=0;i+1<line.Length;i+=2){
                int a=line[i]-'0',b=line[i+1]-'0';
                int first=Math.Min(a,b),last=Math.Max(a,b);
                if(first/3==last/3&&last-first==2){
                    set|=1UL<<(6*first+first+1);
                    first++;
                }
                set|=1UL<<(6*first+last);
            }
            return set;
        }
        public static bool SameSketch(string a,string b)
            => !string.IsNullOrEmpty(a)&&!string.IsNullOrEmpty(b)&&Lines(a)==Lines(b);
        // Before a player fills both slots, either room layout can show
        // the only saved drawing. Preserve the original strokes on disk.
        public string WindowSketch(bool right)
        {
            string preferred=right?rightSketch:leftSketch;
            return !string.IsNullOrEmpty(preferred)?preferred:right?leftSketch:rightSketch;
        }
        public Entry Find(string id,bool add)
        {
            if(entries!=null)foreach(var row in entries)
                if(row.rules==Rules&&row.route==id)return row;
            if(!add)return null;
            if(entries==null)entries=new List<Entry>();
            var next=new Entry{rules=Rules,route=id};
            entries.Add(next);return next;
        }
        public bool Sane()
        {
            // Missing optional fields (including an entirely empty object) are valid.
            if(!Sketch(leftSketch)||!Sketch(rightSketch))return false;
            if(entries==null)return true;
            if(entries.Count>512)return false;
            for(int i=0;i<entries.Count;i++){
                var row=entries[i];
                if(row==null||row.rules<1||string.IsNullOrEmpty(row.route)||row.route.Length>16||
                   row.checkpoint<0||row.checkpoint>2||row.clears<0||row.paths<0||row.paths>3)return false;
                for(int j=0;j<i;j++)if(entries[j].rules==row.rules&&entries[j].route==row.route)return false;
                if(row.best==null)continue;
                if(row.best.Count>32)return false;
                foreach(var b in row.best)if(b==null||b.layout<0||b.layout>1||b.assistance<0||
                    b.assistance>15||b.preserved<0||b.corrections<0||b.ticks<1)return false;
            }
            return true;
        }
        static bool Sketch(string line)
        {
            if(string.IsNullOrEmpty(line))return true;
            if(line.Length>32)return false;
            foreach(char c in line)if(c<'0'||c>'5')return false;
            return true;
        }
        public static Best Complete(Entry row,int layout,int assistance,int kept,int mistakes,
            int ticks,int paths,bool intact,out bool better)
        {
            row.checkpoint=0;
            if(row.clears<int.MaxValue)row.clears++;
            row.paths|=paths;row.intact|=intact;
            if(row.best==null)row.best=new List<Best>();
            Best best=null;
            foreach(var b in row.best)
                if(b.layout==layout&&b.assistance==assistance){best=b;break;}
            if(best==null){
                best=new Best{layout=layout,assistance=assistance};
                row.best.Add(best);
            }
            better=best.ticks==0||kept>best.preserved||
                kept==best.preserved&&(mistakes<best.corrections||mistakes==best.corrections&&ticks<best.ticks);
            if(better){
                best.preserved=kept;best.corrections=mistakes;best.ticks=Math.Max(1,ticks);
            }
            return best;
        }
    }
}
