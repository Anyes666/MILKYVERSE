using System;
using System.Collections.Generic;

namespace Milk.Tide
{
    [Serializable] public sealed class TideWishOrder
    {
        public int rules=2,number,count;
        public long utc;
        public int[] order,results;
    }

    // Isolated exercise journal. No setter for money, pity, threads or unlocks.
    // Legacy evidence is input only and isn't synthesized from a party reference.
    [Serializable] public sealed class TideWishLedger
    {
        public const int Silk=-1,Gold=-2;
        public int sample,sunny,olderGuests;
        public int[] legs=new int[48],answers=new int[48],received=new int[48],pending=new int[48];
        public int[] levels=new int[25],invested=new int[25];
        public int[] legacy=Array.Empty<int>();
        public List<int> wish=new List<int>{13,14,15,16,17,18,19,20};
        public List<TideWishOrder> orders=new List<TideWishOrder>();
        // Unread is a display cursor, never proof that a draw was paid.
        public int shown;
        public TideWishOrder Last=>orders.Count==0?null:orders[orders.Count-1];
        public bool Unread=>shown<orders.Count;
        public static bool Guest(int id)=>id>=13&&id<=20;
        public static int Cost(int level)
        {
            int paid=0;
            for(int n=0;n<level;n++)paid+=1+n/5;
            return paid;
        }
        public int Spent {get{int sum=0;foreach(int r in levels)sum+=Cost(r);return sum;}}
        public int Quota
        {
            get{
                int sum=12;
                for(int n=0;n<48;n++)sum+=received[n]!=0?22:2*legs[n]+(answers[n]!=0?6:0);
                return sum;
            }
        }
        public int Earned
        {
            get{
                int sum=sunny!=0?10:0;
                for(int n=0;n<48;n++)if(answers[n]!=0||received[n]!=0)sum+=n%4==3?3:1;
                return sum;
            }
        }
        public int Paid {get{int sum=legacy.Length;foreach(var row in orders)sum+=row.results.Length;return sum;}}
        public int Tickets=>Earned-Paid;
        public int Misses
        {
            get{
                int n=0;
                for(int i=orders.Count-1;i>=0;i--){
                    var a=orders[i].results;
                    for(int j=a.Length-1;j>=0;j--){if(Guest(a[j]))return n;n++;}
                }
                for(int i=legacy.Length-1;i>=0&&!Guest(legacy[i]);i--)n++;
                return n;
            }
        }
        static int Units(int result)=>result==Silk?1:result==Gold?3:0;
        public int Threads
        {
            get{
                int n=0;
                foreach(int result in legacy)n+=Units(result);
                foreach(var row in orders)foreach(int result in row.results)n+=Units(result);
                return n;
            }
        }
        public bool Owns(int id)=>id>=21&&id<=24||id==12&&sunny!=0||Guest(id)&&!wish.Contains(id);
        public bool Train(int id,int delta)
        {
            if(id<0||id>=25||delta!=1&&delta!=-1||(!Owns(id)&&!(id<12&&invested[id]>0&&delta<0)))return false;
            int rank=levels[id],next=rank+delta;
            if(next<0||next>20||Cost(next)-Cost(rank)>Quota-Spent)return false;
            levels[id]=next;return true;
        }
        public bool First(int id)
        {
            if(Unread||!Guest(id)||!wish.Remove(id))return false;
            wish.Insert(0,id);return true;
        }
        public bool Ready(int count)=>!Unread&&(count==1||count==10)&&sunny>0&&wish.Count>0&&Tickets>=count;
        // A retry of the same request returns the immutable row without sampling.
        // A new request sees the exact order the user confirmed on screen.
        public TideWishOrder Invite(int number,int count,int[] visible,Func<int> roll)
        {
            if(number>=1&&number<=orders.Count){
                var past=orders[number-1];
                return past.count==count&&Equal(past.order,visible)?past:null;
            }
            if(number!=orders.Count+1||!Ready(count)||!Equal(wish,visible)||roll==null)return null;
            int missed=Misses,hits=0;
            var drops=new List<int>();
            for(int i=0;i<count&&hits<wish.Count;i++){
                int r=missed==9?0:roll();
                if(r<0||r>=10000)return null;
                if(r<800){drops.Add(wish[hits++]);missed=0;}
                else{drops.Add(r<2800?Gold:Silk);missed++;}
            }
            var row=new TideWishOrder{number=number,count=count,utc=DateTime.UtcNow.Ticks,
                order=wish.ToArray(),results=drops.ToArray()};
            wish.RemoveRange(0,hits);
            orders.Add(row);return row;
        }
        static bool Equal(IList<int> a,IList<int> b)
        {
            if(a==null||b==null||a.Count!=b.Count)return false;
            for(int i=0;i<a.Count;i++)if(a[i]!=b[i])return false;
            return true;
        }
        static bool Complete(IList<int> order,int have)
        {
            if(order==null||order.Count>8)return false;
            foreach(int id in order){
                if(!Guest(id)||(have&(1<<(id-13)))!=0)return false;
                have|=1<<(id-13);
            }
            return have==255;
        }
        static bool Apply(int result,ref int owned,ref int misses)
        {
            if(owned==255)return false;
            if(!Guest(result))return Units(result)!=0&&++misses<=9;
            int bit=1<<(result-13);
            if((owned&bit)!=0)return false;
            owned|=bit;misses=0;return true;
        }
        public bool Valid()
        {
            if(sample<0||sample>3||sunny<0||sunny>2||olderGuests<0||olderGuests>255||
               legs?.Length!=48||answers?.Length!=48||received?.Length!=48||pending?.Length!=48||
               levels?.Length!=25||invested?.Length!=25||orders==null||orders.Count>80||
               legacy==null||legacy.Length>80||shown<0||shown>orders.Count)return false;
            for(int i=0;i<48;i++){
                if(legs[i]<0||legs[i]>8||answers[i]<0||answers[i]>2||answers[i]!=0&&legs[i]!=8||
                   received[i]<0||received[i]>2||pending[i]<0||pending[i]>2||
                   pending[i]!=0&&received[i]!=0||answers[i]!=0&&received[i]!=0&&answers[i]!=received[i])return false;
            }
            int budget=Earned;
            if(sunny==0&&(legacy.Length!=0||orders.Count!=0))return false;
            int have=0,miss=0;
            foreach(int result in legacy){
                if(!Apply(result,ref have,ref miss)||--budget<0)return false;
            }
            // Old random extras are preserved exactly. An unlocked guest without
            // a presentation cache is removed from the queue, never rolled again.
            if((have&olderGuests)!=have)return false;
            have=olderGuests;
            if(have==255&&miss!=0)return false;
            int group=0;
            foreach(var row in orders){
                if(row==null||row.rules!=2||row.number!=++group||row.utc<=0||
                   row.count!=1&&row.count!=10||budget<row.count||!Complete(row.order,have)||
                   row.results==null||row.results.Length==0||row.results.Length>row.count)return false;
                int next=0;
                foreach(int result in row.results){
                    if(!Apply(result,ref have,ref miss))return false;
                    if(Guest(result)&&row.order[next++]!=result)return false;
                    budget--;
                }
                if(row.results.Length<row.count&&have!=255)return false;
            }
            if(!Complete(wish,have))return false;
            int historical=0;
            for(int i=0;i<25;i++){
                if(levels[i]<0||levels[i]>20||invested[i]<0||invested[i]>20||
                    i<12&&levels[i]>invested[i]||i>=12&&levels[i]>0&&!Owns(i))return false;
                historical+=Cost(invested[i]);
            }
            if(historical>Quota||Spent>Quota)return false;
            // The live bridge supplies no settlement evidence, so only the
            // independent practice allowance is valid on the default sheet.
            return sample!=0||Quota==12&&Earned==0&&olderGuests==0&&historical==0;
        }
        // Only the published fixture evidence can fund exercises in this build.
        // A future verified bridge needs its own explicit source and schema.
        internal bool SameEvidence(TideWishLedger source)=>source!=null&&sample==source.sample&&
            sunny==source.sunny&&olderGuests==source.olderGuests&&Equal(legs,source.legs)&&
            Equal(answers,source.answers)&&Equal(received,source.received)&&Equal(pending,source.pending)&&
            Equal(legacy,source.legacy)&&Equal(invested,source.invested);

        // Exact pre-correction exercise only. Never generate this in the
        // picker or modify an existing exercise and its paid receipts.
        internal static TideWishLedger EarlierLastSeat()
        {
            var l=Example(3);
            l.received[11]=0;
            l.legacy=new[]{19,13,14,15,16,17,18,Silk,Silk,Silk,Gold,Silk,Silk,Gold,Silk,Silk};
            return l;
        }
        public static TideWishLedger Example(int id)
        {
            if(id<1||id>3)throw new ArgumentOutOfRangeException(nameof(id));
            var l=new TideWishLedger{sample=id,sunny=1};
            int stations=id==1?4:id==2?48:13;
            for(int i=0;i<stations;i++)l.received[i]=1;
            if(id==1){
                // Example of refundable investment, never imported into the
                // player's account or the default combat practice sheet.
                l.invested[0]=l.levels[0]=6;
            }
            if(id==3){
                // Station 13 opens after BOTH 8 and 12. The first ten
                // draws found seven guests, then nine more missed.
                l.received[12]=2; // 19 station + 10 sunny - 19 spent = 10
                l.olderGuests=127;
                l.legacy=new[]{19,Silk,13,14,Silk,15,16,Silk,17,18,
                    Silk,Silk,Silk,Gold,Silk,Silk,Gold,Silk,Silk};
                l.wish=new List<int>{20};
            }
            return l;
        }
    }
}
