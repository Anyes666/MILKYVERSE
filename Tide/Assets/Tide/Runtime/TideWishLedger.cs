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

    // sample 0 is the journey. The old numbered exercises remain readable only
    // as independent archived ledgers. A lineup never grants ownership.
    [Serializable] public sealed class TideWishLedger
    {
        public const int Silk=-1,Gold=-2;
        public int sample,sunny,olderGuests;
        // eve ... serenna, then dawn. Keep old receipts in their original order.
        public int[] rainChoices=new int[9];
        public int rainClears,rainWinners,rainPrizes,woven;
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
                int sum=rainPrizes+(sunny!=0?10:0);
                foreach(int pick in rainChoices)if(pick!=0)sum+=3;
                for(int n=0;n<48;n++)if(answers[n]!=0||received[n]!=0)sum+=n%4==3?3:1;
                return sum;
            }
        }
        public int RainClear(int actorId,int score)
        {
            if(sample!=0||actorId<12||actorId>20||score<1||score>4000||rainClears>=90000000)return 0;
            int bit=1<<(actorId-12);
            int reward=(rainWinners&bit)==0?5:score>=3000?3:score>=2400?2:1;
            rainWinners|=bit;rainClears++;rainPrizes+=reward;
            return reward;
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
                int n=2*rainClears-6*woven;
                foreach(int result in legacy)n+=Units(result);
                foreach(var row in orders)foreach(int result in row.results)n+=Units(result);
                return n;
            }
        }
        public bool Owns(int id)=>id>=21&&id<=24||id==12&&sunny!=0||Guest(id)&&!wish.Contains(id);
        public bool Train(int id,int delta)
        {
            if(id<0||id>=25||delta!=1&&delta!=-1||(!Owns(id)&&!(invested[id]>0&&delta<0)))return false;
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
        public TideWishOrder Invite(int number,int count,int[] visible,Func<int> roll,Func<int,int> chooseGuest=null)
        {
            if(number>=1&&number<=orders.Count){
                var past=orders[number-1];
                return past.count==count&&Equal(past.order,visible)?past:null;
            }
            if(number!=orders.Count+1||!Ready(count)||!Equal(wish,visible)||roll==null)return null;
            int missed=Misses;
            var pool=new List<int>(wish);
            var drops=new List<int>();
            for(int i=0;i<count&&pool.Count>0;i++){
                bool forced=missed==9;
                int r=forced?0:roll();
                if(r<0||r>=10000)return null;
                if(r<800){
                    // Only the first hit is targeted. Later guests are uniform
                    // among those still missing, including on a guarantee.
                    int index=0;
                    if(sample==0&&pool.Count<wish.Count&&pool.Count>1){
                        index=chooseGuest!=null?chooseGuest(pool.Count):r*pool.Count/800;
                        if(index<0||index>=pool.Count)return null;
                    }
                    drops.Add(pool[index]);pool.RemoveAt(index);missed=0;
                }
                else{drops.Add(r<2800?Gold:Silk);missed++;}
            }
            var row=new TideWishOrder{rules=sample==0?3:2,number=number,count=count,utc=DateTime.UtcNow.Ticks,
                order=wish.ToArray(),results=drops.ToArray()};
            wish=pool;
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
            // v2 books written before the invitation update have no such array.
            if(rainChoices==null||rainChoices.Length==0)rainChoices=new int[9];
            if(rainChoices.Length!=9||rainWinners<0||rainWinners>511||rainClears<0||rainClears>90000000||
               woven<0||woven>9||Array.Exists(rainChoices,n=>n<0||n>2||n!=0&&(sample!=0||sunny==0)))return false;
            int winners=0;
            for(int mask=rainWinners;mask!=0;mask>>=1)winners+=mask&1;
            if(winners>rainClears||winners==0&&rainClears!=0||rainPrizes<5*winners||
               rainPrizes>5*winners+3*(rainClears-winners)||sample!=0&&(rainClears!=0||woven!=0))return false;
            if(rainChoices[8]!=0&&(winners==0||Array.IndexOf(rainChoices,0,0,4)>=0))return false;
            if(sample<0||sample>3||sunny<0||sunny>2||olderGuests<0||olderGuests>255||
               legs?.Length!=48||answers?.Length!=48||received?.Length!=48||pending?.Length!=48||
               levels?.Length!=25||invested?.Length!=25||orders==null||orders.Count>80||
               legacy==null||legacy.Length>80||shown<0||shown>orders.Count)return false;
            for(int i=0;i<48;i++){
                if(sample==0&&(answers[i]!=0||(pending[i]!=0||received[i]!=0)&&legs[i]!=8))return false;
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
                if(row==null||row.rules!=(sample==0?3:2)||row.number!=++group||row.utc<=0||
                   row.count!=1&&row.count!=10||budget<row.count||!Complete(row.order,have)||
                   row.results==null||row.results.Length==0||row.results.Length>row.count)return false;
                int next=0;
                foreach(int result in row.results){
                    if(!Apply(result,ref have,ref miss))return false;
                    if(Guest(result)){
                        if((next==0||row.rules==2)&&row.order[next]!=result)return false;
                        next++;
                    }
                    budget--;
                }
                if(row.results.Length<row.count&&have!=255)return false;
            }
            if(!Complete(wish,have)||Threads<0)return false;
            int historical=0;
            for(int i=0;i<25;i++){
                if(levels[i]<0||levels[i]>20||invested[i]<0||invested[i]>20||
                    !Owns(i)&&levels[i]>invested[i])return false;
                historical+=Cost(invested[i]);
            }
            return historical<=Quota&&Spent<=Quota;
        }
        // Numbered exercise receipts are replayed against their original fixture.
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
