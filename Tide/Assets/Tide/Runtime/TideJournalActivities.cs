using System;
using UnityEngine;
using static UnityEngine.Mathf;
using JE=Milk.Tide.TideJournal.Episode;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        // A three-lane version of the crossings. No timer advances while the
        // journal is open. Wrong turns can be corrected at the same beat.
        void JournalGame(string title,string mode,int seed,string clue,Action<int> finish,string[] places=null)
        {
            int beat=0,errors=0;
            int length=mode=="song"?4:mode=="trail"?4:3;
            string[] keys={"左","中","右"};
            int[] seq=new int[length];
            string instruction;
            for(int i=0;i<length;i++)seq[i]=(seed/(i==0?1:i==1?3:i==2?9:27)+i)%3;
            switch(mode){
                case "water":keys=new[]{"西","北","东"};seq=new[]{2,1,0};instruction="按铜槽的方向依次扳动三只碗";break;
                case "song":keys=new[]{"水","叶","风"};seq=new[]{0,2,1,0};instruction="照着碗谱敲出回家歌";break;
                case "loom":keys=new[]{"水","叶","风"};instruction="记住顺序，依次敲碗";break;
                case "trace":instruction="左右相反，踩上同伴的倒影";break;
                case "tide":instruction="给对岸送灯，从最后一盏往回点";break;
                case "rail":instruction="按发车顺序拨动轨道";break;
                case "watch":instruction="护住没有灯蛾的一盏灯";break;
                case "wind":instruction="每一阵风都把灯吹向右边一格，最右绕回左边";break;
                case "carry":instruction="轮流抬起标记的一端，中间一起抬";keys=new[]{"左端","一起","右端"};break;
                case "unpick":instruction="从线尾向线头，逆序解结";break;
                case "prism":instruction="光向左折一格，最左绕回右边";break;
                case "toll":instruction="听见几声，就敲响相同数字的门环";keys=new[]{"一声","两声","三声"};break;
                default:instruction="沿着脚印依次找路";break;
            }
            string trail=string.Join("    ·    ",Array.ConvertAll(seq,n=>keys[n]));
            void Draw(bool miss=false)
            {
                int target=seq[beat];
                string body=trail;
                if(mode=="tide"||mode=="unpick")target=seq[length-1-beat];
                if(mode=="trace")target=2-target;
                if(mode=="wind")target=(target+1)%3;
                if(mode=="prism")target=(target+2)%3;
                if(mode=="watch")body="灯蛾落在     "+keys[(target+1)%3]+"     和     "+keys[(target+2)%3];
                if(mode=="toll")body=string.Join("   ",new string[]{"咚","咚","咚"},0,target+1);
                if(mode=="loom"&&beat>0&&!miss)body="再听一遍，还是接着敲？";
                string hint=places!=null&&places.Length==8?places[2*beat]+"   →   "+places[2*beat+1]:clue;
                JournalShow(title,(beat+1)+" / "+length+"     "+instruction,body,
                    miss?"再试一次，这一步是「"+keys[target]+"」。  "+hint:hint);
                for(int j=0;j<3;j++){
                    int k=j;
                    JournalButton(keys[j],()=>{
                        if(k!=target){errors++;Draw(true);return;}
                        if(beat+1==length){finish(errors);return;}
                        beat++;Draw();
                    });
                }
                if(mode=="loom"&&beat>0)JournalButton("重听",()=>{beat=0;Draw();});
            }
            Draw();
        }

        int RainAnswer(int n)=>n==0?book.training.sunny:n==9?book.training.rainClears:book.training.rainChoices[n-1];
        void JournalOther(HomeValley.Address s)
        {
            var e=JournalData.Get(s.id);
            if(!book.JournalReady(e)){
                int missing=Array.Find(e.requires,n=>book.training.received[n-1]==0);
                JournalLocked(s.name,"先收下第 "+missing+" 站的回信。",book.JournalGoal());return;
            }
            if(s.id=="morning-well"&&book.training.legs[0]==0){JournalLocked(s.name,"先走完第一段路。",book.JournalGoal());return;}
            if(s.kind=="rain"&&s.number>0&&book.training.sunny==0){JournalLocked(s.name,"先到暖汤埠找晴铃。","rain-sunny");return;}
            if(s.kind=="lamp"&&s.number>0&&s.number<4){
                int k=s.number-1;
                if(book.JournalVisit("lamp"+k)==0){JournalLocked(s.name,"先点亮上一盏灯。","lamp"+k);return;}
                if(k==0&&(book.journalSupper&17)==0||k>0&&TideBook.Bits(book.journalSupper&14)<k){JournalLocked(s.name,"先找回饭帖和石鼓的线索。",book.JournalGoal());return;}
            }
            if(s.id=="lamp4"){JournalLampRun();return;}
            if(s.id=="lamp5"){JournalLampShop();return;}
            if(s.kind=="bond"){JournalBond(s,e);return;}
            if(s.id=="rain-meadow"){JournalRainField();return;}
            int prior=s.kind=="rain"?RainAnswer(s.number):book.JournalVisit(s.id);
            int source=e.requires?.Length==1?book.training.received[e.requires[0]-1]:0;
            if(s.kind=="shop"&&source!=0)prior=source;
            void Start()=>JournalRead(e.title,e.scene,e.intro,"继续",()=>{
                void Arrive()=>JournalRead(e.title,e.scene,e.arrival,"继续",()=>JournalPick(s,e,prior));
                if(!string.IsNullOrEmpty(e.mode))JournalGame(e.title,e.mode,s.number,e.scene,errors=>Arrive());
                else Arrive();
            });
            if(s.kind=="meet"&&source>0)JournalRead(e.title,e.scene,new[]{e.starts[source-1]},"继续",Start);
            else Start();
        }
        void JournalPick(HomeValley.Address s,JE e,int prior)
        {
            void End(int a,string token)
            {
                bool rain=s.kind=="rain";
                if((rain?prior==0:book.JournalVisit(s.id)==0)&&!JournalWrite(()=>{
                    if(rain){
                        if(s.number==0)book.training.sunny=a;
                        else book.training.rainChoices[s.number-1]=a;
                    }else book.JournalRecord(s.id,a);
                    return true;
                }))return;
                JournalShow(e.title,prior==0?"收进行记":"沿途回顾",string.IsNullOrEmpty(token)?e.title:token,
                    rain&&prior==0?"雨笺 +"+(s.number==0?10:3):e.scene);
                if(rain)JournalButton("星雨邀约",OpenWish);
                if(s.kind=="lamp"&&s.number<3)JournalLink("lamp"+(s.number+1));
                if(s.kind=="lamp")JournalLink("lamp4");
                JournalLink(book.JournalGoal());JournalButton("离开",CloseJournal);
            }
            if(e.choices.Length==0){End(1,"");return;}
            JournalShow(e.title,prior==0?"选一句回答":"沿途回顾",e.intro.Length>0?e.intro[e.intro.Length-1].text:e.scene,
                prior!=0?"第一次的回答已经收好。":e.scene);
            for(int j=0;j<e.choices.Length;j++){
                int a=j+1;var choice=e.choices[j];
                if(s.kind=="shop"&&prior!=a)continue;
                JournalButton(choice.label,()=>JournalRead(e.title,choice.label,choice.lines,"收好",()=>End(a,choice.token)));
            }
        }
        void JournalRainField()
        {
            var ledger=book.training;
            int actor=current>=12&&current<=20&&ledger.Owns(current)?current:12;
            JournalShow("追雨场","追雨   ·   "+roster.cards[actor].name,"接住三滴雨。随行的星雨旅伴可以领跑，其他队伍由晴铃带路。",
                "已完成 "+ledger.rainClears+" 次    每次追雨获得雨笺与晴丝");
            JournalButton("开始追雨",()=>JournalGame("追雨场","wind",ledger.rainClears%10000+actor,"接住下一滴雨。",errors=>{
                int score=Max(1000,3600-400*errors),reward=0;
                if(!JournalWrite(()=>(reward=book.training.RainClear(actor,score))>0))return;
                JournalShow("追雨场","雨过天晴",score+" 分    雨笺 +"+reward+"    晴丝 +2");
                JournalButton("再试一趟",JournalRainField);JournalButton("星雨邀约",OpenWish);JournalButton("离开",CloseJournal);
            }));
            if(ledger.rainClears>0&&Array.IndexOf(ledger.rainChoices,0,0,4)<0)
                JournalButton("清晨来信",()=>{
                    var e=JournalData.Get("rain-dawn");
                    JournalRead(e.title,e.scene,e.intro,"回答",()=>JournalPick(new HomeValley.Address{kind="rain",id=e.id,number=9},e,ledger.rainChoices[8]));
                });
            JournalButton("离开",CloseJournal);
        }
        void JournalBond(HomeValley.Address s,JE e)
        {
            int stage=book.JournalVisit(s.id);
            int pick=stage>=2?(stage-2)%2:0;
            void View(int i){
                if(i==1&&stage==1&&book.JournalCount()<1){JournalLocked(e.title,"先收下一封回信。",book.JournalGoal());return;}
                if(i==2&&stage<4&&(book.JournalCount()<4||TideBook.CanPlay(s.number)&&book.Level(s.number)<4)){
                    JournalLocked(e.title,"先收下四封回信，出战旅伴还需培养到第 4 级。",book.JournalGoal());return;
                }
                var f=e.choices[pick];
                JournalShow(e.title,e.intro[i].who,i==2?f.lines[1].text:e.intro[i].text,e.scenes[i]);
                void SaveStage(int n){
                    if(stage<n&&!JournalWrite(()=>{book.JournalRecord(s.id,n);return true;}))return;
                    JournalBond(s,e);
                }
                if(i==0&&stage==0)JournalButton("记下这段话",()=>SaveStage(1));
                if(i==1)for(int a=0;a<2;a++){
                    int k=a;var c=e.choices[k];
                    JournalButton(c.label,()=>{
                        JournalShow(e.title,c.lines[0].who,c.lines[0].text);
                        JournalButton("收好",()=>SaveStage(stage==1?k+2:stage));
                    });
                }
                if(i==2&&stage<4)JournalButton("收下"+f.token,()=>SaveStage(4+pick));
                JournalButton("回到心事",()=>JournalBond(s,e));
            }
            JournalShow(e.title,s.name,stage>=4?e.scene:e.scenes[0],"已读 "+(stage==0?0:stage==1?1:stage<4?2:3)+" / 3");
            JournalButton("第一段",()=>View(0));
            if(stage>=1)JournalButton("第二段",()=>View(1));
            if(stage>=2)JournalButton("第三段",()=>View(2));
            JournalLink(s.id.Replace("bond-","mist-"));JournalButton("离开",CloseJournal);
        }
#if UNITY_EDITOR
        void VerifyJournal()
        {
            var lamp=new TideBook();
            Verify(lamp.LampBalance==3&&lamp.LampDraw(0,2)==10&&lamp.LampBalance==0&&lamp.JournalSane(),"first lamp invitation");
            Verify(lamp.LampDraw(0,1)==0&&lamp.LampDraw(lamp.LampMask,0)==0,"no replay or overdraft");
            lamp.journalLampTickets=9;lamp.journalLampRuns=3;
            Verify(lamp.LampDraw(lamp.LampMask,0)==8&&lamp.LampDraw(lamp.LampMask,0)==9&&lamp.LampDraw(lamp.LampMask,0)==11&&lamp.LampDraw(lamp.LampMask,0)==0&&lamp.LampBalance==0,"lamp invitation pool");
            var b=new TideBook();var data=JournalData;
            Verify(data.episodes.Length==147&&data.extra.Length==5&&b.JournalGoal()=="camp","journal catalogue");
            b.journalIntro=true;
            Verify(!b.JournalStep(1,0)&&!b.JournalChoose(0,1,false),"journal locked step and early reply");
            for(int i=0;i<48;i++){
                if(i==1){
                    Verify(b.JournalGoal()=="chest0","supper follows first reply");
                    b.journalSupper=63;b.journalDinner=true;
                }
                var e=data.episodes[i];
                Verify(e.id=="story-"+(i+1)&&e.legs.Length==8&&e.choices.Length==2&&e.letters.Length==2,"journal station "+i);
                for(int j=0;j<8;j++)Verify(b.JournalStep(i,j)&&!b.JournalStep(i,j),"journal one crossing "+i+"/"+j);
                if(i==47){
                    Verify(b.journalDoor&&!b.JournalChoose(i,1,false),"last door before answer");
                    b.journalDoor=false;b.training.legs[i]=8;
                }
                int a=i%2+1,earned=b.training.Earned;
                Verify(b.JournalChoose(i,a,false)&&!b.JournalChoose(i,3-a,false)&&b.training.Earned==earned,"pending letter");
                b=JsonUtility.FromJson<TideBook>(JsonUtility.ToJson(b));
                Verify(b.JournalSane()&&b.JournalChoose(i,a,true)&&!b.JournalChoose(i,a,true),"restore and collect once");
            }
            Verify(b.JournalGoal()==""&&b.training.Earned==72&&b.training.Quota==1068,"journal all letters");
        }
#endif
    }
}
