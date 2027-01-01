using System;
using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;
using JE=Milk.Tide.TideJournal.Episode;
using JL=Milk.Tide.TideJournal.Line;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        readonly List<(string label,Action act)> journalButtons=new List<(string,Action)>();
        string journalTitle,journalWho,journalText,journalCaption;
        int journalRevision;
        int journalIllustration;
        static readonly string[] JournalPictures={
            "Banners/voyage-family","Banners/voyage-01","Banners/voyage-02","Banners/voyage-03",
            "Banners/voyage-04","Banners/voyage-05","Banners/voyage-06","Banners/voyage-07",
            "Banners/voyage-08","Banners/voyage-09","Banners/voyage-10","Banners/voyage-11","Banners/voyage-12"
        };
        bool journalDialogue;
        HomeValley.Address journalSite;
        static TideJournal JournalData=>TideJournal.Data;
        HomeValley.Address JournalAddress(string id)=>Array.Find(Area.valley.data.sites,s=>s.id==id);

        string SiteStatus(HomeValley.Address s)
        {
            if(s==null||book==null)return "";
            if(s.kind=="story"){
                int i=s.number-1;
                if(book.training.received[i]!=0)return "已收信";
                if(book.training.pending[i]!=0)return "待收信";
                if(book.training.legs[i]!=0)return book.training.legs[i]+" / 8";
                return book.JournalGoal()==s.id?"下一站":"等待回信";
            }
            if(s.kind=="supper")return (book.journalSupper&(1<<s.number))!=0?"已到访":"第五只碗";
            if(s.id=="lamp4")return "巡灯 "+book.journalLampRuns+" 次";
            if(s.id=="lamp5")return "灯签 "+book.LampBalance+" 枚";
            if(s.kind=="rain")return RainAnswer(s.number)!=0?"已相遇":"星雨";
            if(book.JournalVisit(s.id)>0)return "已到访";
            return book.JournalReady(JournalData.Get(s.id))?"可探访":"等待回信";
        }
        void JournalTrack(string id)
        {
            if(Zone!=0||Area.valley==null||raceOn||TrialActive){Note("请先回到主世界的自由探索");return;}
            var s=JournalAddress(id);
            if(s==null&&id!="camp"){Note("暂时找不到这条路");return;}
            CloseJournal();
            SetPoint(s==null?TableApproach():s.Point,s==null?Camp:SiteName(s));
            guideReady=false;GuideStep(mark);
        }
        void OpenJourney(HomeValley.Address site)
        {
            if(Zone!=0||Area.valley==null)return;
            if(page!=Page.Journal)Panel(Page.Journal);
            if(page!=Page.Journal)return;
            journalSite=site;
            journalIllustration=site!=null&&site.kind=="story"?1+(site.number-1)/4:0;
            if(site==null)JournalHome();
            else if(site.kind=="story")JournalStory(site.number-1);
            else if(site.kind=="supper")JournalSupperSite(site);
            else JournalOther(site);
        }
        void CloseJournal()
        {
            journalButtons.Clear();journalSite=null;
            if(page==Page.Journal)Panel(Page.Play);
        }
        void JournalChoice(int n)
        {
            int i=n-journalRevision;
            if(page!=Page.Journal||i<0||i>=journalButtons.Count)return;
            journalButtons[i].act();
        }
        void JournalShow(string title,string who,string body,string hint="")
        {
            journalDialogue=false;journalButtons.Clear();journalRevision=(journalRevision+16)&0x3FFFFFF0;
            journalTitle=JourneyNames(title);journalWho=JourneyNames(who);
            journalText=JourneyNames(body);journalCaption=JourneyNames(hint);
        }
        void JournalButton(string label,Action act)=>journalButtons.Add((JourneyNames(label),act));
        void JournalKeys()
        {
            if(Input.GetMouseButtonUp(0)||Input.touchCount>0)return;
            for(int i=0;i<journalButtons.Count;i++)if(Input.GetKeyDown((KeyCode)((int)KeyCode.Alpha1+i))||
                Input.GetKeyDown((KeyCode)((int)KeyCode.Keypad1+i))){JournalChoice(journalRevision+i);return;}
            if(journalDialogue&&journalButtons.Count!=0&&(Input.GetKeyDown(KeyCode.F)||Input.GetKeyDown(KeyCode.Return)))JournalChoice(journalRevision);
        }
        void JournalHud()
        {
            Cover(Dark(.55f));
            Top("行记   /   "+journalTitle);
            if(!thumb)Center(W*.5f,H-45,journalDialogue?"F  继续对白      数字键  选择      Esc  离开":"数字键  选择      Esc  离开",18,Milk,true);
            float x=W*.5f,y=H*.5f;
            Plate(Mid(x,y,1110,568),Alpha(Night,.97f),32);
            // The original illustrated letters share the same chapter index as the route.
            // Long passages keep the full line width rather than shrinking under the art.
            bool illustrated=journalText?.Length<=79&&journalWho?.Length<=22&&journalCaption?.Length<=55;
            float column=illustrated?566:980;
            if(illustrated){
                Rect picture=Box(x+100,y-221,400,225);
                ColorRect(Wide(picture,3),Alpha(Honey,.78f),17);
                Image(picture,JournalPictures[Clamp(journalIllustration,0,12)],Snow,15);
                Image(Mid(x+300,y+39,255,30),"divider",Alpha(Honey,.8f));
            }
            Image(Mid(x-482,y-213,25,25),"star",Honey);
            Left(x-457,y-214,journalWho,illustrated?25:28,Honey);
            float size=illustrated?(journalText.Length>63?23:26):journalText?.Length>135?22:26;
            Txt(Box(x-493,y-173,column,150),journalText,size,Milk,TextAnchor.MiddleLeft,false,true);
            Txt(Box(x-493,y-19,column,92),journalCaption,20,Mist,TextAnchor.MiddleLeft,false,true);
            int count=journalButtons.Count,cols=count<=3?count:count<=4?2:count<=6?3:4;
            float width=996f/Max(1,cols);
            for(int j=0;j<count;j++){
                var b=journalButtons[j];
                var rect=Box(x-498+width*(j%cols)+8,y+(count>cols?93:157)+84*(j/cols),width-16,65);
                Button(rect,(thumb?"":(j+1)+"   ")+b.label,Key.Journal,journalRevision+j,"",j==0,Min(23,(rect.width-28)/Max(1,b.label.Length+(thumb?0:2))));
            }
        }
        void JournalRead(string title,string caption,JL[] lines,string label,Action next,int i=0)
        {
            if(lines==null||i>=lines.Length){next();return;}
            JournalShow(title,lines[i].who,lines[i].text,(i+1)+" / "+lines.Length+"      "+caption);
            journalDialogue=true;
            JournalButton(i+1==lines.Length?label:"继续",()=>JournalRead(title,caption,lines,label,next,i+1));
            if(i>0)JournalButton("上一句",()=>JournalRead(title,caption,lines,label,next,i-1));
            if(i+1<lines.Length)JournalButton("略过对白",next);
        }
        // Saving is part of each first passage. A failed write restores both the
        // letter and its associated currency, without rolling back unrelated play.
        bool JournalWrite(Func<bool> change)
        {
            if(!saveAllowed||book.readOnly||!WriteAccess){Note("当前旅程只读，未改动进度");return false;}
            string before=JsonUtility.ToJson(book);
            bool dirty=changed;
            if(change()){
                Remember();
                if(Save())return true;
            }
            JsonUtility.FromJsonOverwrite(before,book);changed=dirty;
            Note("未能写入行记，保留上次进度。请重试。",4);return false;
        }
        void JournalLink(string id)
        {
            if(string.IsNullOrEmpty(id))return;
            var site=JournalAddress(id);
            if(site!=null||id=="camp")JournalButton("标记  "+(site==null?Camp:SiteName(site)),()=>JournalTrack(id));
        }
        string JournalEpilogue()=>book.training.received[47]==1?
            "小晚把钥匙系在围巾上，跑到门外敲了敲门。":"窗边留了两个座位。小晚翻开本子，写下了第一站的名字。";
        void JournalMorningLinks()
        {
            void Door()=>JournalButton(book.JournalVisit("morning-key")==0?"前往小晚家":"前往门前",()=>JournalTrack("morning-key"));
            void Train(){
                int ticket=book.JournalVisit("morning-train");
                string label=ticket==0?"前往头班车":"票根 · "+JournalData.Get("morning-train").choices[ticket-1].token;
                JournalButton(label,()=>JournalTrack("morning-train"));
            }
            if(book.training.received[47]==1){Door();Train();}else{Train();Door();}
        }
        void JournalHome()
        {
            journalIllustration=0;
            string goal=book.JournalGoal();
            bool dinner=goal=="camp"&&(book.journalSupper&32)!=0;
            string body=dinner?(book.suppers>0?"大家都到了。敲响饭铃，给石鼓留一碗。":"石鼓在等最后一勺汤。先在长桌入座分汤，再翻开行记。"):
                goal=="camp"?"四只小碗，一只大碗。咦？我还没进屋呢，谁在里面喊我回来啦？":
                goal==""?JournalEpilogue():JournalData.Get(goal).scene;
            JournalShow("溪边营地","第五只碗   ·   已收回信 "+book.JournalCount()+" / 48",body,
                (book.journalDinner?"聚餐已完成":"聚餐未完成")+"     星雨笺 "+book.training.Tickets+"     成长点 "+(book.training.Quota-book.training.Spent));
            if(dinner&&book.suppers>0)JournalButton("敲碗开饭",JournalDinner);
            else if(goal=="camp"&&!dinner)JournalButton("看看第五只碗",()=>{
                if(JournalWrite(()=>book.journalIntro=true))JournalHome();
            });
            else JournalLink(goal);
            if(goal==""){
                JournalMorningLinks();
            }
            JournalButton("翻看回信",()=>JournalArchive(0));
            JournalButton("星雨邀约",OpenWish);
            if(book.journalDinner)JournalButton("重温聚餐",JournalDinner);
            JournalButton("起身",CloseJournal);
        }
        void JournalArchive(int k)
        {
            journalIllustration=k+1;
            JournalShow("回信簿","第 "+(k+1)+" / 12 章",JournalData.episodes[k*4].chapter,"收过的信可以重读，重温不会更改首答。");
            for(int i=k*4;i<k*4+4;i++){
                int ix=i,answer=book.training.received[i];
                JournalButton((i+1)+"  "+(answer!=0?JournalData.episodes[i].title:"尚未收信"),()=>{
                    if(answer!=0)JournalLetter(ix,answer,true);
                    else JournalTrack("story-"+(ix+1));
                });
            }
            if(k>0)JournalButton("上一章",()=>JournalArchive(k-1));
            if(k<11)JournalButton("下一章",()=>JournalArchive(k+1));
            JournalButton("回到长桌",JournalHome);
        }
        void JournalDinner()
        {
            bool reunion=book.journalDinner&&book.LampMask==255;
            JournalRead("第五只碗","溪边长桌",reunion?JournalData.reunion:JournalData.dinner,"收好饭帖",()=>{
                if(!book.journalDinner&&!JournalWrite(()=>book.journalDinner=true))return;
                if(reunion)JournalShow("还留着一个空位","灯亮到了河的另一边。","第二天，蓝碗洗得干干净净，里面多了一朵沾着露水的小花。石鼓蹲在门口笑了半天。那天起，奶家人每晚都多煮一勺米。");
                else JournalShow("第五只碗","五只碗，都洗好啦。","第二天清早，饭桌长了一截。桌边多了一张好大的凳子。往后再响饭铃，山里总会多答一声。");
                JournalLink(book.JournalGoal());JournalButton("回到长桌",JournalHome);
            });
        }
        void JournalLocked(string title,string hint,string id)
        {
            JournalShow(title,"稍后再来",hint);
            JournalLink(id);JournalButton("离开",CloseJournal);
        }
        void JournalSupperSite(HomeValley.Address s)
        {
            var e=JournalData.Get(s.id);
            int bit=1<<s.number;
            bool done=(book.journalSupper&bit)!=0;
            if(!done&&s.id!=book.JournalGoal()){JournalLocked(s.name,"顺着饭帖上的线索，找齐回家的人。",book.JournalGoal());return;}
            void Finish(){
                JournalShow(e.title,s.name,e.scene,"第五只碗");
                if(s.id=="bell"&&(book.journalSupper&32)==0)
                    JournalButton("敲饭铃，邀请石鼓",()=>{if(JournalWrite(()=>{book.journalSupper|=32;return true;}))Finish();});
                else JournalLink(book.JournalGoal());
                JournalButton("离开",CloseJournal);
            }
            void End(){
                if(!done&&!JournalWrite(()=>{book.journalSupper|=bit;return true;}))return;
                JournalRead(e.title,e.scene,e.arrival,"收好线索",Finish);
            }
            JournalRead(e.title,e.scene,e.intro,"继续",()=>{
                if(!done&&!string.IsNullOrEmpty(e.mode))JournalGame(e.title,e.mode,s.number,e.scene,errors=>End());
                else End();
            });
        }
        void JournalStory(int i)
        {
            var e=JournalData.episodes[i];
            int answer=book.training.received[i],pending=book.training.pending[i];
            if(answer!=0){JournalLetter(i,answer,true);return;}
            if(book.JournalGoal()!=e.id){JournalLocked("第 "+(i+1)+" 站","前面的故事还没有结束。",book.JournalGoal());return;}
            if(pending!=0){JournalReply(i,pending,false);return;}
            if(i==47&&book.journalDoor){JournalDoor();return;}
            int k=book.training.legs[i];
            if(k==8){JournalAnswer(i,false);return;}
            if(k==0)JournalIntro(i,false);
            else JournalLeg(i,k,false);
        }
        void JournalIntro(int i,bool review)
        {
            var e=JournalData.episodes[i];
            void Start()=>JournalRead(e.title,e.scene,e.intro,review?"重听回答":"去看看",()=>{
                if(review)JournalAnswer(i,true);else JournalLeg(i,0,false);
            });
            if(i==15&&book.training.rainChoices[1]!=0)JournalRead(e.title,e.scene,new[]{JournalData.order},"继续",Start);
            else Start();
        }
        void JournalLeg(int i,int k,bool replay)
        {
            var e=JournalData.episodes[i];var leg=e.legs[k];
            int favor=book.journalFavor;
            string detail=i==0&&k==1&&favor!=0?(favor==1?"往左跟热气。":"往右跟手印。"):e.task;
            JournalShow(e.title,(k+1)+" / 8    "+leg.label,leg.clue,detail);
            void BeginLeg(int pick)=>JournalGame(e.title,leg.mode,leg.seed+(i==0&&k==1?favor:0),leg.clue,errors=>{
                if(!replay&&!JournalWrite(()=>{
                    if(!book.JournalStep(i,k))return false;
                    if(i==0&&k==0)book.journalFavor=pick;
                    return true;
                }))return;
                if(!replay&&book.journalDoor){JournalDoor();return;}
                int branch=k==0?pick:favor;
                var after=i==0&&k<2&&branch>0?JournalData.favors[k*2+branch-1]:leg.after;
                string text=!string.IsNullOrEmpty(after?.text)?after.text:!string.IsNullOrEmpty(leg.discovery)?leg.discovery:leg.clue;
                if(leg.from>0&&book.training.received[leg.from-1]==2&&!string.IsNullOrEmpty(leg.other))text=leg.other;
                JournalShow(e.title,string.IsNullOrEmpty(after?.who)?leg.label:after.who,text,replay?"重走结束，首答保留。":"成长点 +2   ·   已完成 "+(k+1)+" / 8");
                if(replay)JournalButton("回到回信",()=>JournalLetter(i,book.training.received[i],true));
                else JournalButton(k==7?"听回答":"继续旅程",()=>JournalStory(i));
                if(i==0&&k==0)JournalLink("morning-well");
                JournalButton("稍后再来",CloseJournal);
            },leg.places);
            if(i==0&&k==0){
                JournalButton("先接热汤",()=>BeginLeg(1));
                JournalButton("先牵住手",()=>BeginLeg(2));
            }else JournalButton("开始"+leg.label,()=>BeginLeg(0));
            JournalButton("稍后再来",CloseJournal);
        }
        void JournalDoor()
        {
            JournalRead("家里的厨房","门外的应答",JournalData.gathering,"到家了",()=>{
                if(JournalWrite(()=>{
                    if(!book.journalDoor||book.training.legs[47]!=7)return false;
                    book.journalDoor=false;book.training.legs[47]=8;return true;
                }))JournalAnswer(47,false);
            });
        }
        void JournalAnswer(int i,bool review)
        {
            var e=JournalData.episodes[i];
            JournalRead(e.title,e.scene,e.arrival,"回答",()=>{
                var last=e.arrival[e.arrival.Length-1];
                JournalShow(e.title,last.who,last.text,review?"重温时的回答不会改动原信。":"选一句回答。选定后会记入行记。");
                for(int a=1;a<=2;a++){
                    int pick=a;
                    JournalButton(e.choices[a-1].label,()=>{
                        if(review||JournalWrite(()=>book.JournalChoose(i,pick,false)))JournalReply(i,pick,review);
                    });
                }
            });
        }
        void JournalReply(int i,int answer,bool review)
        {
            var e=JournalData.episodes[i];var choice=e.choices[answer-1];
            JournalRead(e.title,choice.label,choice.lines,review?"重听回信":"收信",()=>{
                if(review||JournalWrite(()=>book.JournalChoose(i,answer,true)))JournalLetter(i,answer,review);
            });
        }
        void JournalLetter(int i,int answer,bool review)
        {
            var e=JournalData.episodes[i];var letter=e.letters[answer-1];
            JournalShow(e.title,letter.who,letter.text,"「"+e.choices[answer-1].token+"」   "+
                (review?"重温 · 首答不变":"成长点 +6     雨笺 +"+(i%4==3?3:1))+(i==47?"    "+JournalEpilogue():""));
            JournalLink(book.JournalGoal());
            if(i==47)JournalMorningLinks();
            JournalButton("重温故事",()=>JournalIntro(i,true));
            if(journalSite?.id==e.id)JournalButton("重走一段",()=>{
                JournalShow(e.title,"重走夜渡","重新挑战不会重复发放奖励。");
                for(int k=0;k<8;k++){int at=k;JournalButton(e.legs[k].label,()=>JournalLeg(i,at,true));}
            });
            if(journalSite==null)JournalButton("回信簿",()=>JournalArchive(i/4));
            JournalButton("收好信物",CloseJournal);
        }
    }
}
