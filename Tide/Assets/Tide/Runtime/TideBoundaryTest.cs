#if UNITY_EDITOR
using UnityEngine;
using System.Collections;
namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        IEnumerator BoundarySurvey()
        {
            // Isolated storage accompanies the real game through the menu,
            // collision, travel, seat and score handlers. No live preferences.
            var shelf=new TideCompanyMemory();var old=book;var oldPos=pos;float face=yaw;
            int slot=journey;bool wasChanged=changed,canWrite=saveAllowed;
            try{
                Guard();Calm();ResetTrail();qaShelf=shelf;SelectJourney(3);
                int start=book.active;book.suppers=3;Remember();
                Verify(Save()&&shelf.pages.Count>1,"scratch first snapshot");
                var footing=lastSafe;int before=shelf.writes;
                lastSafe=Vector3.up*1900;ReadHere();lastSafe=footing;
                Verify(page==Page.Play&&notice=="本次无法保存，已留在原地"&&!changed&&shelf.writes==before,
                    "bad last foothold blocks original journey even if book is clean");
                Verify(TideBook.Open(shelf,3,out var stale),"second in-memory writer");
                bool attempted=false,clobbered=false;
                shelf.beforeWrite=()=>{attempted=true;stale.suppers=81;clobbered=stale.Store(shelf,3);};
                Remember();Verify(Save()&&attempted&&!clobbered&&TideBook.Open(shelf,3,out var first)&&first.suppers==3,
                    "interleaved writer cannot advance or damage current bank");
                shelf.stop=shelf.writes+1;
                ResetPlace(TideLayout.Gates[0]-Vector3.forward*.18f,0);TickQA(13,Vector2.up);
                Verify(!Inside&&!loading&&changed&&page==Page.Play&&pos.z<13.1f&&delayNote>0,"failed gate write prevents entry");
                Verify(TideBook.Open(shelf,3,out var stable)&&!stable.inValley&&stable.suppers==3,"uncommitted doorway not active");
                Panel(Page.Settings);book.suppers=6;Remember();shelf.stop=shelf.writes+1;
                Dispatch(Key.BackTitle,0);
                Verify(page==Page.Settings&&discardPrompt&&changed,"confirm before discard");
                int count=shelf.writes;
                Verify(!Save()&&count==shelf.writes,"no autosave defeating discard prompt");
                Dispatch(Key.BackTitle,0);
                Verify(page==Page.Title&&!changed&&book.suppers==3&&shelf.writes==count,"discard reopens last complete slot");
                Begin();TickQA(4);Verify(book.suppers==3,"immediate start retains restored page");
                NearGate(0);while(loading)yield return null;
                var front=TideLayout.Gates[0]-Vector3.forward*4.2f;
                Verify(TideBook.Open(shelf,3,out var arrived)&&arrived.inValley&&Range(arrived.safeSpot,front)<.01f,
                    "power loss while inside goes to original entrance");
                TrialGo(0);AskSeat((start+1)%4);TrialFrames(41);
                int fieldLead=book.active;
                Verify(fieldLead!=start&&TrialSeat==start,"trial changing seat locally");
                Panel(Page.Party);
                Verify(page==Page.Play,"trial crew cannot overwrite slot");
                Remember();Verify(Save()&&book.active==fieldLead,"active seat retained in play");
                Verify(TideBook.Open(shelf,3,out var prior)&&prior.active==start,"trial swap not persisted");
                shelf.stop=shelf.writes+1;TrialSolve(0,1);TrialFrames(3);
                Verify(trial.done&&goName.Contains("重试保存"),"temporary write failure can retry "+TrialLog);
                TF();TrialFrames(3);Verify(goName!="重试保存"&&TideBook.Open(shelf,3,out var after)&&
                    after.active==start&&after.trials.Find("P1",false).checkpoint==1,"score re-write succeeds without leaking seat");
                OnApplicationPause(true);OnApplicationPause(false);
                CheckHome(0);Verify(book.active==start&&!TrialActive&&current==book.party[start],"pause restores dry entrance and seat");
                NearGate(2);OnApplicationPause(true);OnApplicationPause(false);yield return null;
                CheckHome(2);Verify(arriving==null&&task==null,"locked while loading");
                // Abort each gate after its shell has been allocated but
                // before the cast finishes. No colliders may outlive that exit.
                for(int g=0;g<3;g++){
                    NearGate(g);
                    int ticks=0;
                    while(arriving==null&&loading&&++ticks<20)yield return null;
                    Verify(loading&&arriving?.root&&Inside,"partial scenery "+g);
                    GameObject previous=arriving.root;
                    Verify(!hub.root.activeSelf&&cam.cullingMask==0,"render covered "+g);
                    Dispatch(Key.Exit,0);CheckHome(g);
                    Verify(arriving==null&&task==null&&!previous.activeSelf&&cam.cullingMask!=0,"drop partial scenery "+g);
                    yield return null;
                    Verify(!previous,"cancel releases root "+g);
                }
                NearGate(1);while(loading)yield return null;
                var source=field;var courtyard=Area;
                Verify(field.foes.Count>0,"garden starts with encounters");
                var firstEnemy=field.foes[0];
                firstEnemy.hp=1;
                var exitButton=Box(22,exitY,exitWidth,exitHeight);
                var commonPoint=new Vector2(122,50);
                targets.Clear();Hot(exitButton,Key.Exit);PointerDown(14,commonPoint,true);
                CheckHome(1);
                Hot(Box(95,24,180,61),Key.Map);
                PointerDown(15,commonPoint,true);PointerUp(15,false);
                Verify(page==Page.Play&&atTable==false&&press==-101&&pan==-101,"repeated exit cannot tap the home map");
                PointerDown(16,new Vector2(300,H-100),true);
                Verify(stick==16,"stick stays active after return");
                PointerUp(16,false);
                repeatExitUntil=0;PointerDown(17,commonPoint,true);PointerUp(17,false);
                Verify(page==Page.Map,"map available after repeat window");
                Panel(Page.Play);Guard();
                Verify(lastGarden==courtyard&&!courtyard.root.gameObject.activeInHierarchy,"garden inactive between visits");
                var parked=courtyard.parked;
                Verify(parked!=null&&parked.Count>0&&!parked.ContainsKey(firstEnemy.id),"no encounter parked");
                foreach(var pair in parked)Verify(!pair.Value.model.activeInHierarchy,"parked models hidden");
                yield return null;
                Verify(!source.root&&!firstEnemy.root&&courtyard.root,"only scenery retained");
                NearGate(1);while(loading)yield return null;
                Verify(field.reused&&Area==courtyard&&lastGarden==null&&field.cast!=source.cast&&field.foes.Count==source.foes.Count,
                    "fresh residents return to one garden");
                Verify(courtyard.parked==null,"costumes checked out");
                foreach(var pair in parked)Verify(field.cast.Model(pair.Key)==pair.Value.model&&pair.Value.model.activeInHierarchy,
                    "fresh cast uses original scene model "+pair.Key);
                Verify(field.foes[0]!=firstEnemy&&field.foes[0].hp==field.foes[0].maxHp&&!field.cast.Riding&&!TrialActive,
                    "no enemy, mount or course state shared");
                TrialGo(5);Panel(Page.Settings);OnApplicationPause(true);OnApplicationPause(false);CheckHome(1);
                yield return null;
                Verify(lastGarden==null&&!courtyard.root,"pause drops scenery");
                NearGate(1);while(loading)yield return null;
                var cold=Area.root;
                ReturnHome();CheckHome(1);
                MemoryWarning();yield return null;
                Verify(!cold&&lastGarden==null,"memory pressure drops idle garden");
                Verify(Time.timeScale==1&&page==Page.Play&&!TrialActive,"wake from settings inside gate");
                // Corrupt only the newest in-memory page. The preceding page is
                // recoverable but must remain read-only even after a clear.
                int rev=book.revision;
                string key=TideBook.Key(3)+".page."+(rev%3);
                shelf.pages[key]="truncated";count=shelf.writes;SelectJourney(3);
                Verify(!saveAllowed&&book.readOnly&&book.revision==rev-1,"fallback read-only");
                NearGate(0);while(loading)yield return null;
                TrialGo(0);TrialSolve(0,1);TrialFrames(2);
                Verify(trial.done&&goName!="重试保存"&&count==shelf.writes,"read-only course not blocked");
                TG(0,14.98f);TG(0,18.36f);TrialFrames(8);
                Verify(trial.stage==1&&count==shelf.writes,"read-only physically reaches second room");
                Dispatch(Key.Exit,0);CheckHome(0);Verify(count==shelf.writes,"no writes in recovered visit");
                Debug.Log($"TIDE RECOVERY cases=gate,discard,retry,swap,active,loading,settings,read-only isolated_writes={count}");
            }finally{
                if(Inside)ReturnHome();
                qaShelf=null;book=old;journey=slot;saveAllowed=canWrite;changed=wasChanged;
                page=Page.Play;Time.timeScale=1;discardPrompt=false;ResetTrail();Calm();FreshParty();Equip(book.active,true);
                ResetPlace(oldPos,face);Guard();TickQA(26);
            }
        }
    }
}
#endif
