#if UNITY_EDITOR
using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;

namespace Milk.Tide
{
    // Inject failures before the selected write. There is no PlayerPrefs
    // adapter, host slot or file path anywhere in this test.
    internal sealed class TideCompanyMemory : ITideShelf
    {
        internal Dictionary<string,string> pages=new Dictionary<string,string>();
        internal int writes,stop,truncate;
        internal Action beforeWrite;
        public string Read(string key)=>pages.TryGetValue(key,out string s)?s:null;
        public void Write(string key,string value)
        {
            var interrupt=beforeWrite;beforeWrite=null;interrupt?.Invoke();
            if(++writes==stop)throw new InvalidOperationException("interrupted write");
            pages[key]=writes==truncate?value.Substring(0,value.Length/2):value;
        }
        internal TideCompanyMemory Copy()=>new TideCompanyMemory{pages=new Dictionary<string,string>(pages)};
    }

    public static class TideCompanyChecks
    {
        public static void Run(Action<bool,string> check,TideRoster roster)
        {
            TideArchiveChecks.Run(check);
            var p=TideBook.Project(new[]{12,0,19,1},19,out int first);
            check(p.SequenceEqual(new[]{12,22,19,21})&&first==2,"preserve original positions and lead");
            p=TideBook.Project(new[]{12,19,19,42},0,out first,id=>id==19);
            check(p.SequenceEqual(new[]{22,19,21,23})&&first==1,"ownership, duplicate and invalid lead");
            p=TideBook.Project(new[]{9,22,24,3},3,out first);
            check(p.SequenceEqual(new[]{21,22,24,23})&&first==1,"reserve before filling left gap");
            p=TideBook.Project(new[]{0,1,2,3},3,out first);
            check(p.SequenceEqual(new[]{22,21,23,24})&&first==0,"zero pulls and no controllable residents");
            var fresh=new TideBook();
            check(fresh.Sane()&&fresh.training.Quota==12&&fresh.training.Tickets==0&&!fresh.training.Ready(1),"new exercise budget");
            float[] hp=Enumerable.Repeat(100f,25).ToArray();
            string[] old={"sunny","frog","milu","mouse"};
            check(fresh.Reference(roster,old,"milu",hp)&&fresh.SetOriginal(true,hp)&&fresh.Sane(),"old party bridge");
            check(fresh.active==2&&fresh.Borrowed(1)&&!fresh.Borrowed(2)&&!fresh.training.Owns(19),"old lead isn't new ownership evidence");
            check(!fresh.Reference(roster,new[]{"sunny","sunny"},"sunny",hp)&&fresh.originalLeader==19,"reject duplicate payload");
            check(fresh.SetOriginal(false,hp)&&fresh.party.SequenceEqual(p),"return to local team");
            var altered=TideWishLedger.Example(1);altered.received[10]=1;fresh.examples.Add(altered);
            check(!fresh.Sane(),"unverified station cannot fund an exercise");
            fresh.examples.Clear();
            fresh.party[2]=0;check(!fresh.Sane(),"resident cannot be saved as playable");
            VerifyWish(check);
            VerifyShelf(check);
        }

        static void VerifyWish(Action<bool,string> check)
        {
            var journey=new TideWishLedger{sunny=2};
            journey.legs[0]=8;journey.pending[0]=2;
            check(journey.Valid()&&journey.Tickets==10&&journey.Quota==28,"pending reply has no bonus");
            journey.pending[0]=0;journey.received[0]=2;
            check(journey.Valid()&&journey.Tickets==11&&journey.Quota==34,"collected reply counted exactly once");
            journey.rainChoices[0]=1;
            check(journey.RainClear(12,2000)==5&&journey.RainClear(12,2400)==2&&journey.RainClear(20,3100)==5&&
                  journey.Valid()&&journey.Tickets==26&&journey.Threads==6,"chapter and rain rewards follow saved evidence");
            journey.First(20);
            var draws=new Queue<int>(new[]{0,0,800,2800,2800,2800,2800,2800,2800,2800});
            var live=journey.Invite(1,10,journey.wish.ToArray(),()=>draws.Dequeue(),size=>size-1);
            check(live.rules==3&&live.results[0]==20&&live.results[1]==19&&journey.Valid()&&journey.Tickets==16&&journey.Misses==8,
                "first hit targeted, next random without replacement");
            check(journey.Invite(1,10,live.order,()=>throw new Exception("duplicate receipt"))==live&&journey.Tickets==16,"formal duplicate retry");
            live.results[0]=18;
            check(!journey.Valid(),"formal receipt must honor first target");
            var imported=new TideWishLedger{sunny=1,legacy=new[]{13,-1,-2},olderGuests=1};
            imported.wish.Remove(13);imported.invested[17]=imported.levels[17]=3;
            check(imported.Valid()&&imported.Misses==2&&imported.Tickets==7&&imported.Threads==4&&
                imported.Train(17,-1)&&!imported.Train(17,1),"legacy paid history and refund of bench investment");
            var a=TideWishLedger.Example(1);
            check(a.Valid()&&a.Quota==100&&a.Tickets==16&&a.Spent==7,"four stations plus original investment");
            check(a.Train(0,-1)&&a.Spent==5&&a.invested[0]==6&&!a.Train(0,1),"refund paid difference only");
            var old=new TideWishLedger{sample=1};old.legs[0]=3;int before=old.Quota;
            old.received[0]=1;
            check(old.Valid()&&old.Quota-before==16&&old.legs[0]==3&&old.Earned==1,"three real segments plus one receipt");
            old.legs[0]=8;old.answers[0]=1;
            check(old.Valid()&&old.Quota==34&&old.Earned==1,"same receipt cannot pay twice");
            old.received[0]=2;check(!old.Valid(),"conflicting replies block migration");
            old.received[0]=1;old.pending[3]=2;
            check(old.Valid()&&old.Earned==1&&old.Quota==34,"uncollected chapter end pays nothing");
            var l=TideWishLedger.Example(1);
            for(int i=1;i<=16;i++){
                var row=l.Invite(i,1,l.wish.ToArray(),()=>9999);
                check(row!=null&&row.number==i,"single draw "+i);
                l.shown=i;
            }
            check(l.Valid()&&l.Paid==16&&l.Tickets==0&&l.Misses==6&&l.Threads==15&&!l.Ready(1),"never truncate 16th draw");
            l.received[3]=0;check(!l.Valid(),"overspending is protected, not trimmed");
            var full=TideWishLedger.Example(2);
            check(full.Valid()&&full.Quota==1068&&full.Tickets==82,"all exercise stations");
            for(int i=1;i<=8;i++){
                var order=full.Invite(i,10,full.wish.ToArray(),()=>9999);
                check(order.results.Length==10&&order.results[9]==12+i&&full.Valid(),"guarantee "+i);
                full.shown=i;
            }
            check(full.Tickets==2&&full.wish.Count==0&&full.Misses==0&&!full.Ready(1),"guarantees exhaust pool at 80");
            var edge=TideWishLedger.Example(3);
            check(edge.Valid()&&edge.Misses==9&&edge.Tickets==10&&edge.legacy[0]==19,"old random order and pity");
            check(edge.received.Take(13).All(r=>r!=0)&&edge.received.Skip(13).All(r=>r==0)&&
                edge.Earned==29&&edge.Paid==19&&edge.Threads==16,"last-seat exercise includes both chapter ends");
            var early=TideWishLedger.EarlierLastSeat();
            var exercise=new TideBook();exercise.examples.Add(early);
            check(exercise.Sane()&&early.Tickets==10&&early.Misses==9&&early.Paid==16,"existing exercise stays as recorded");
            early.Invite(1,10,early.wish.ToArray(),()=>throw new Exception("early guarantee rerolled"));
            check(exercise.Sane()&&early.Paid==17&&early.Unread&&early.Tickets==9,"existing receipt still replays");
            early.received[11]=1;
            check(!exercise.Sane(),"mixed evidence cannot fund an exercise");
            var frozen=edge.wish.ToArray();
            var one=edge.Invite(1,10,frozen,()=>throw new Exception("guarantee consumed randomness"));
            check(one.results.SequenceEqual(new[]{20})&&edge.Valid()&&edge.Tickets==9&&edge.Unread,"last seat pays exactly one");
            check(edge.Invite(1,10,frozen,()=>1)==one&&edge.Tickets==9,"same request is idempotent");
            edge=TideWishLedger.Example(3);edge.received[12]=0;
            check(edge.Valid()&&edge.Tickets==9&&edge.Ready(1)&&!edge.Ready(10),"nine tickets forbid tenfold");
            var quick=TideWishLedger.Example(2);
            check(quick.First(19)&&quick.First(15)&&!quick.First(2),"wish reorder excludes retired characters");
            var two=quick.Invite(1,10,quick.wish.ToArray(),()=>0);
            check(two.results.Length==8&&two.results[0]==15&&two.results[1]==19&&quick.Valid()&&quick.Tickets==74,"double hit consumes ordered queue");
            two.results[1]=15;check(!quick.Valid(),"reject repeated result");
            var b=TideWishLedger.Example(1);
            var rolls=new Queue<int>(new[]{799,800,2799,2800,9999,9999,9999,9999,9999,9999});
            var batch=b.Invite(1,10,b.wish.ToArray(),()=>rolls.Dequeue());
            check(batch.results.Take(4).SequenceEqual(new[]{13,-2,-2,-1})&&b.Misses==9&&b.Threads==13,"8/20/72 cutoffs");
            b.shown=1;b.First(20);
            check(b.Invite(2,1,b.wish.ToArray(),()=>9999).results[0]==20&&b.Misses==0&&b.Valid(),"wish change preserves pity");
            var locked=new TideWishLedger();
            int upgrades=0;
            while(locked.Train(21,1))upgrades++;
            check(upgrades==8&&locked.Spent==11&&!locked.Train(13,1),"training cannot borrow points or ownership");
            var t=TideWishLedger.Example(2);
            for(int i=0;i<20;i++)t.Train(22,1);
            check(t.Valid()&&!t.Train(22,1)&&t.Spent==50&&t.Train(22,-1)&&t.Spent==46,"level cap and refund");
        }
        static void VerifyShelf(Action<bool,string> check)
        {
            var live=new TideCompanyMemory();
            check(TideBook.Open(live,1,out var startLive),"new journey for invitations");
            var ledger=startLive.training;
            ledger.sunny=1;
            ledger.First(17);
            ledger.Invite(1,10,ledger.wish.ToArray(),()=>9999);
            check(startLive.Store(live,1)&&TideBook.Open(live,1,out var resume)&&
                resume.training.Unread&&resume.training.Tickets==0&&resume.training.Owns(17)&&
                resume.training.Last.results[9]==17,"resume saved tenth draw before dismissal");
            check(TideBook.Open(live,2,out var separate)&&!separate.training.Owns(17)&&
                separate.training.Paid==0,"formal receipt does not cross journeys");
            var shelf=new TideCompanyMemory();
            string old=TideBook.OldKey(1),key=TideBook.Key(1);
            var legacy=new TideBook{format=1,party=new[]{12,0,19,1},active=2,usingOriginal=true,
                originalOrder=new[]{12,0,19,1},originalLeader=19,trialOrder=new[]{0,2,8,1},trialLeader=0};
            legacy.shells[3]=37;legacy.trails[1]=3;
            string source=JsonUtility.ToJson(legacy);shelf.pages[old]=source;
            check(TideBook.Open(shelf,1,out var a)&&a.Sane()&&a.party.SequenceEqual(new[]{12,22,19,21})&&
                a.sourceParty.SequenceEqual(legacy.party)&&a.sourceActive==2&&a.active==2&&a.Total==3,"isolated v1 projection");
            check(!a.Store(shelf,2)&&a.Store(shelf,1)&&shelf.pages[old]==source,"legacy bytes untouched");
            check(TideBook.Open(shelf,1,out var stale),"load old revision");
            a.examples.Add(TideWishLedger.Example(3));a.hosts=7;a.ridgeFlags=9;a.suppers=2;a.practice=46;
            check(a.Store(shelf,1)&&!stale.Store(shelf,1),"reject stale writer");
            for(int i=1;i<=3;i++){
                TideBook.Open(shelf,i,out var item);
                item.active=i-1;
                if(i>1){
                    item.party[0]=12+i;
                    var ex=TideWishLedger.Example(2);item.examples.Add(ex);
                    for(int k=0;k<i;k++){ex.Invite(k+1,1,ex.wish.ToArray(),()=>9999);ex.shown=k+1;}
                }
                check(item.Store(shelf,i),"commit slot "+i);
            }
            for(int i=1;i<=3;i++){
                check(TideBook.Open(shelf,i,out var restored)&&restored.active==i-1&&restored.party[0]==(i==1?12:12+i)&&
                    restored.examples[0].Misses==(i==1?9:i)&&restored.hosts==(i==1?7:0)&&restored.practice==(i==1?46:0)&&
                    restored.suppers==(i==1?2:0)&&restored.ridgeFlags==(i==1?9:0),"isolated slot "+i);
            }
            for(int stop=1;stop<=3;stop++){
                var interrupted=shelf.Copy();interrupted.stop=stop;
                TideBook.Open(interrupted,1,out var item);
                var ex=item.examples[0];ex.Invite(1,10,ex.wish.ToArray(),()=>1);
                check(!item.Store(interrupted,1)&&TideBook.Open(interrupted,1,out var prior)&&
                    prior.examples[0].Tickets==10&&prior.examples[0].Misses==9,"interrupted write "+stop);
            }
            var ok=shelf.Copy();TideBook.Open(ok,1,out var committed);
            var order=committed.examples[0];order.Invite(1,10,order.wish.ToArray(),()=>1);
            check(committed.Store(ok,1)&&TideBook.Open(ok,1,out var loaded)&&loaded.examples[0].Unread&&
                loaded.examples[0].Tickets==9&&loaded.examples[0].Last.results[0]==20,"resume committed receipt");
            var malformed=shelf.Copy();malformed.truncate=1;
            check(TideBook.Open(malformed,1,out var page)&&!page.Store(malformed,1)&&TideBook.Open(malformed,1,out _),"bad temporary page never committed");
            ok.pages[key+".page.1"]="bad";
            check(!TideBook.Open(ok,1,out var previous)&&previous.readOnly&&previous.revision==3&&
                previous.examples[0].Tickets==10&&!previous.Store(ok,1),"read-only last good copy");
            ok.pages[key+".page.0"]="bad";
            check(!TideBook.Open(ok,1,out var second)&&second.revision==2&&second.readOnly,"second backup");
            var pointer=shelf.Copy();pointer.pages[key]="wrong";
            check(!TideBook.Open(pointer,1,out var first)&&first.revision==2&&first.readOnly,"bad commit pointer");
            var orphan=new TideCompanyMemory{stop=2};
            check(TideBook.Open(orphan,1,out var start),"new empty slot");
            start.practice=27;
            check(!start.Store(orphan,1)&&TideBook.Open(orphan,1,out var retried)&&retried.practice==0,"uncommitted first page is invisible");
            var torn=new TideCompanyMemory{truncate=2};torn.pages[old]=source;
            check(TideBook.Open(torn,1,out var original),"valid v1 before first v2 save");
            original.suppers=9;
            check(!original.Store(torn,1)&&torn.pages[old]==source,"torn first descriptor cannot commit");
            check(!TideBook.Open(torn,1,out var view)&&view.readOnly&&view.slot==1&&view.revision==0&&
                view.sourceParty.SequenceEqual(legacy.party)&&view.party.SequenceEqual(new[]{12,22,19,21})&&
                view.Total==3&&view.suppers==0&&!view.Store(torn,1)&&torn.writes==2&&torn.pages[old]==source,
                "show only intact v1 when all v2 descriptors are unreadable");
            var empty=new TideCompanyMemory{truncate=2};
            check(TideBook.Open(empty,3,out var initial)&&!initial.Store(empty,3)&&
                !TideBook.Open(empty,3,out var failed)&&failed.readOnly&&!failed.Store(empty,3)&&empty.writes==2,
                "no source and no valid descriptor stays read-only");
            var changed=new TideCompanyMemory();changed.pages[old]=source;
            TideBook.Open(changed,1,out var migrating);changed.pages[old]=source+" ";
            check(!migrating.Store(changed,1)&&!changed.pages.ContainsKey(key),"old snapshot changed before migration commit");
            var forged=shelf.Copy();forged.pages[TideBook.Key(2)]=forged.pages[key];
            check(!TideBook.Open(forged,2,out _),"cross-slot pointer rejected");
            var broken=new TideCompanyMemory();broken.pages[old]="{}";
            check(!TideBook.Open(broken,1,out var bad)&&!bad.Store(broken,1)&&broken.pages[old]=="{}","never overwrite malformed source");
            check(!TideBook.Open(shelf,0,out _)&&!TideBook.Open(shelf,4,out _),"invalid slot cannot alias a real one");
        }
    }
    public sealed partial class TideGame
    {
        void VerifyCompany()
        {
            TideCompanyChecks.Run(Verify,roster);
            var previous=book;
            bool dirty=changed,inspecting=inspectBatch;
            var randomState=UnityEngine.Random.state;
            var health=(float[])hp.Clone();var energy=(float[])power.Clone();
            var savedE=(float[])coolE.Clone();var savedQ=(float[])coolQ.Clone();
            try{
                book=new TideBook();FreshParty();Equip(0,true);
                Panel(Page.Party);Verify(page==Page.Party&&selected==22,"company preview");
                Preview(0);Verify(selected==22,"resident excluded from in-game preview");
                Cycle(-1);Verify(selected==20,"thirteen actor wraparound");
                Dispatch(Key.Action,11);Preview(22);Dispatch(Key.Action,40);
                Verify(book.Level(22)==1&&MaxLife(22)>roster.cards[22].hp,"training applied to party");
                inspectBatch=true;delayNote=0;
                Dispatch(Key.Action,12);
                Picture("wish-01-sunny",1440,810);
                Verify(targets.Exists(t=>t.key==Key.Action&&t.value==57)&&!targets.Exists(t=>t.key==Key.Action&&t.value==51),"meet sunny before spending");
                book.training.sunny=1;
                Dispatch(Key.Action,12);Dispatch(Key.Action,33);
                Verify(Sheet==book.training&&book.examples.Count==0,"old exercise shortcuts cannot replace the journey");
                Dispatch(Key.Action,67);Dispatch(Key.Action,51);
                Verify(Sheet.Tickets==10&&companyCount==10,"review order before charging");
                Picture("wish-02-confirm",1440,810);
                Verify(targets.Exists(t=>t.key==Key.Action&&t.value==52),"confirmation button visible");
                UnityEngine.Random.InitState(4512);
                Dispatch(Key.Action,52);Dispatch(Key.Action,52);
                Verify(Sheet.Unread&&Sheet.Paid<=10&&Sheet.Tickets==10-Sheet.Paid&&Sheet.Owns(20)&&book.active==0&&Sheet.orders.Count==1,"double click and team isolation");
                Picture("wish-03-receipt",1440,810);
                Verify(targets.Exists(t=>t.key==Key.Action&&t.value==55),"receipt and formation button");
                Dispatch(Key.Action,54);Dispatch(Key.Action,56);
                Verify(replayOrder&&!Sheet.Unread&&Sheet.orders.Count==1,"replay confirmed receipt without charging");
                Dispatch(Key.Action,55);Dispatch(Key.Action,22);Choose();
                Verify(page==Page.Play&&book.party[2]==20&&current==20&&!book.Borrowed(2),"confirmed recruited seat");
                Panel(Page.Party);Dispatch(Key.Action,23);Preview(20);Choose();
                Verify(current==20&&book.party[3]==20&&book.party[2]==24&&book.Sane(),"swap occupied seats");
                Debug.Log("TIDE QA company 13 members / v1 projection / three slots / dual backup / wish pity / refunds");
            }finally{
                inspectBatch=inspecting;UnityEngine.Random.state=randomState;
                if(page==Page.Party)Panel(Page.Play);
                book=previous;changed=dirty;Array.Copy(health,hp,hp.Length);Equip(book.active,true);Trim(false);
                Array.Copy(energy,power,power.Length);Array.Copy(savedE,coolE,coolE.Length);Array.Copy(savedQ,coolQ,coolQ.Length);
                companyTab=companyCount=0;delayNote=0;
            }
        }
    }
}
#endif
