using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        enum Key
        {
            None,Start,Slot,Exit,Close,Party,Map,Options,Album,Picture,Hit,Jump,Dash,Skill,Burst,Switch,Use,Lock,Walk,
            Pick,Choose,Action,Prev,Next,Vista,Idle,Rotate,Track,Clear,CancelRace,Music,Sound,Ambience,Calls,Speed,Motion,Level,Frame,
            Charm,Recover,Again,Hint,Focus,Home,BackTitle,Stats,Center,Lineup,GuideRun,Echo,Brace,Hearth,Sketch,OpenMeter,TestMinute,MinutePage,Prints,PrintScore,PrintRoute,Journal,Archive,EditHud
        }
        struct TouchArea
        {
            public Rect rect;public Key key;public int value;public bool circle;
        }
        readonly List<TouchArea> targets=new List<TouchArea>(160);
        int stick=-101,pan=-101,press=-101,dasher=-101,pinch=-101;
        Vector2 origin,head,mouse,prior,other;
        bool mouseLook,showControls,thumb,discardPrompt;
        TouchArea hover;
        float pointerAge;
        Rect exitedArea;
        double repeatExitUntil;
        Vector2 GuiPoint(Vector2 s)=>new Vector2((s.x-offsetX)/scale,(UiH-s.y-offsetY)/scale);
        void Hot(Rect r,Key key,int value=0)
        {
            if(hudEditing&&key!=Key.Exit)return;
            targets.Add(new TouchArea{key=key,value=value,rect=HudRect(r),
                circle=hudTransform.zoom>0&&hudTransform.id==HudId.Map});
        }
        TouchArea At(Vector2 pt)
        {
            for(int i=targets.Count-1;i>=0;--i){
                var t=targets[i];
                if(t.rect.Contains(pt)&&(!t.circle||(pt-t.rect.center).sqrMagnitude<=t.rect.width*t.rect.width*.25f))
                    return t;
            }
            return default;
        }
        void ClearTaps(){tapJump=tapDash=tapUse=tapEcho=false;}
        void Guard()
        {
            ReleaseLayoutPointer(true);
            keysReady=false;ClearGlideTap();ClearTaps();ClearFightInput();
            move=head=Vector2.zero;heldSprint=autoRun=mouseLook=false;
            stick=pan=press=dasher=pinch=-101;
            debt=0;targets.Clear();orbitReady=false;orbitEnemy=null;
        }
        void Drag(Vector2 delta)
        {
            // A stationary finger or the first right-button frame has no
            // steering intent. Keep the lens offset out of the movement axes.
            if(delta.sqrMagnitude<.000001f||delta.sqrMagnitude>300*300)return;
            if(page==Page.Glass){galleryYaw=Clamp(galleryYaw-delta.x*.11f,-17,17);galleryPitch=Clamp(galleryPitch+delta.y*.09f,-6,17);return;}
            if(page==Page.Party){galleryYaw-=delta.x*.36f;return;}
            if(page!=Page.Play&&page!=Page.Photo)return;
            if(Abs(closeAngle)>.02f){
                // Catch the actual eye on the first drag, including mid-swing.
                cameraYaw=camYaw=camYaw+closeAngle;priorAzimuth+=priorCloseAngle;
                cameraTilt=camPitch;priorCloseAngle=closeAngle=0;
            }
            cameraIdle=0;
            cameraYaw+=delta.x*.23f*lookSpeed;cameraTilt=Clamp(cameraTilt+delta.y*.18f*lookSpeed,-24,64);
        }
        void Zoom(float steps)
        {
            if(page==Page.Party)portraitZoom=Clamp01(portraitZoom+steps*.1f);
            else if(page==Page.Glass)glassZoom=Clamp(glassZoom-steps*.09f,.61f,1.6f);
            else if(page==Page.Play||page==Page.Photo)cameraZoom=Clamp(cameraZoom-steps*.41f,page==Page.Photo?1.16f:2.65f,9.2f);
        }
        void PointerDown(int id,Vector2 pt,bool touch)
        {
            // A quick second tap used to hit the map underneath the exit
            // button, or swing the weapon before the next interface repaint.
            if(!Inside&&page==Page.Play&&Time.unscaledTimeAsDouble<repeatExitUntil&&exitedArea.Contains(pt))return;
            var a=At(pt);
            if(a.key==Key.Exit){
                exitedArea=a.rect;
                ReturnHome();
                repeatExitUntil=Time.unscaledTimeAsDouble+.44;
                return;
            }
            if(loading)return;
            if(fault!=""){
                fault="";loading=true;task=StartCoroutine(Arrive(Shore.Pier));return;
            }
            if(field==null)return;
            if(hudEditing){LayoutDown(id,pt);return;}
            if(a.key!=Key.None){
                if(a.key==Key.Hit){press=id;PressStrike();}
                else if(a.key==Key.Dash){dasher=id;tapDash=true;}
                else Dispatch(a.key,a.value);
                return;
            }
            if(!HearthOpen&&page==Page.Play&&!field.cast.Riding&&StickTouch(pt,touch)){
                if(stick==-101)BeginStick(id,pt);
                return;
            }
            if(HearthOpen)return;
            if(!touch&&page==Page.Play&&id==-1&&!field.cast.Riding){press=id;PressStrike();return;}
            if(pan==-101){pan=id;prior=pt;pointerAge=0;}
            else if(touch&&pinch==-101&&(page==Page.Play||page==Page.Photo||page==Page.Glass||page==Page.Party)){
                pinch=id;other=pt;
            }
        }
        void PointerMove(int id,Vector2 pt)
        {
            if(hudEditing){LayoutMove(id,pt);return;}
            if(id==stick){
                var d=pt-origin;
                head=Vector2.ClampMagnitude(new Vector2(d.x,-d.y)/(.74f*GridItem(HudId.Stick).size),1);
            }
            if(pinch!=-101&&(id==pan||id==pinch)){
                float before=Vector2.Distance(prior,other);
                if(id==pan)prior=pt;else other=pt;
                Zoom((Vector2.Distance(prior,other)-before)/31f);
            }else if(id==pan){
                var delta=pt-prior;
                // Accumulate sub-pixel touch noise until the player starts a
                // deliberate pan. Once the lens is held even a slow drag moves.
                if(id>=0&&page==Page.Play&&Abs(closeAngle)>.02f&&delta.sqrMagnitude<2.25f)return;
                Drag(delta);prior=pt;
            }
        }
        void PointerUp(int id,bool cancelled)
        {
            if(hudEditing){if(layoutFinger==id)ReleaseLayoutPointer(cancelled);return;}
            if(cancelled){tapJump=false;ClearGlideTap();}
            if(id==stick){head=Vector2.zero;stick=-101;}
            if(id==pan){pan=pinch;prior=other;pinch=-101;}
            else if(id==pinch)pinch=-101;
            if(id==press){press=-101;ReleaseStrike(cancelled);}
            if(id==dasher)dasher=-101;
        }
        void PressStrike()
        {
            if(heldAttack)return;
            heldAttack=true;heldTime=0;charging=false;
            // A tap connects at the first possible combo window. A hold chains a heavy finish.
            AskMove(0);
        }
        void ReleaseStrike(bool cancel=false)
        {
            if(!cancel&&heldAttack&&charging)AskMove(3);
            heldAttack=charging=false;heldTime=0;
        }

        void CollectInput(float dt)
        {
            UpdateMetrics();
            var pointer=GuiPoint(Input.mousePosition);
            hover=At(pointer);
            if(page!=Page.Play)cameraIdle+=dt;
            pointerAge+=dt;
            bool held=Input.GetKey(KeyCode.W)||Input.GetKey(KeyCode.A)||Input.GetKey(KeyCode.D)||Input.GetKey(KeyCode.S)||
                Input.GetKey(KeyCode.UpArrow)||Input.GetKey(KeyCode.LeftArrow)||Input.GetKey(KeyCode.RightArrow)||Input.GetKey(KeyCode.DownArrow)||
                Input.GetKey(KeyCode.LeftShift)||Input.GetKey(KeyCode.RightShift)||Input.GetKey(KeyCode.J)||Input.GetKey(KeyCode.Space);
            // Guard forgets the old touch IDs. New fingers are fresh input, even
            // when a different finger stayed on the screen during the crossing.
            if(!keysReady&&!held&&!Input.GetMouseButton(0)&&!Input.GetMouseButton(1))keysReady=true;
            if(Input.GetKeyDown(KeyCode.Escape)){
                if(loading&&Inside)ReturnHome();
                else if(page==Page.Map&&mapSearching)EndMapSearch();
                else if(!loading&&field!=null)Back();
                return;
            }
            for(int j=0;j<Input.touchCount;j++){
                var t=Input.GetTouch(j);
                Vector2 pt=GuiPoint(t.position);
                if(t.phase==TouchPhase.Began){
                    thumb=true;MusicOn();PointerDown(t.fingerId,pt,true);
                }else if(t.phase==TouchPhase.Moved||t.phase==TouchPhase.Stationary)PointerMove(t.fingerId,pt);
                else{
                    if(hudEditing&&t.phase==TouchPhase.Ended)LayoutMove(t.fingerId,pt);
                    PointerUp(t.fingerId,t.phase==TouchPhase.Canceled);
                }
            }
            if(Input.touchCount==0){
                if(Input.GetMouseButtonDown(0)){MusicOn();PointerDown(-1,pointer,false);}
                if(Input.GetMouseButtonDown(1)||Input.GetMouseButtonDown(2)){
                    if(!loading){mouseLook=true;mouse=pointer;}
                }
                if(Input.GetMouseButton(0))PointerMove(-1,pointer);
                if(Input.GetMouseButtonUp(0)){if(hudEditing)LayoutMove(-1,pointer);PointerUp(-1,false);}
                if(mouseLook){
                    if(Input.GetMouseButton(1)||Input.GetMouseButton(2)){Drag(pointer-mouse);mouse=pointer;}
                    else mouseLook=false;
                }
                float scroll=Input.mouseScrollDelta.y;
                if(Abs(scroll)>.01f)Zoom(Sign(scroll));
            }
            if(loading)return;
            if(!keysReady){
                if(page==Page.Play){
                    move=head.magnitude<.11f?Vector2.zero:head;
                    heldSprint=dasher!=-101;
                }
                return;
            }
            if(Input.anyKeyDown)MusicOn();
            bool Down(KeyCode k)=>Input.GetKeyDown(k);
            if(hudEditing){LayoutKeys();return;}
            if(page==Page.Title){
                if(Down(KeyCode.Return)||Down(KeyCode.Space)){
                    if(fault.Length>0){fault="";loading=true;task=StartCoroutine(Arrive(Shore.Pier));}
                    else Begin();
                }
                return;
            }
            if(page==Page.Down){if(Down(KeyCode.Return))Revive();return;}
            if(page==Page.Journal){JournalKeys();return;}
            if(page==Page.Map&&mapSearching)return;
            if(HearthOpen){HearthKeys();return;}
            if(Down(KeyCode.C)){Panel(Page.Party);return;}
            if(Down(KeyCode.M)){Panel(Page.Map);return;}
            if(Down(KeyCode.P)){Panel(Page.Photo);return;}
            if(page==Page.Glass||page==Page.Party){
                if(Down(KeyCode.LeftArrow)||Down(KeyCode.A))Cycle(-1);
                if(Down(KeyCode.RightArrow)||Down(KeyCode.D))Cycle(1);
                if(Down(KeyCode.Return))Dispatch(page==Page.Party?Key.Choose:Key.Idle,0);
                if(Down(KeyCode.Space)&&page==Page.Party)Dispatch(Key.Action,0);
                return;
            }
            if(page==Page.Photo){
                if(Down(KeyCode.H))photoClean=!photoClean;
                if(Down(KeyCode.R))cameraYaw=yaw+180;
                return;
            }
            if(page!=Page.Play)return;
            if(Down(KeyCode.F1)){showControls=!showControls;return;}
            float kx=(Input.GetKey(KeyCode.D)||Input.GetKey(KeyCode.RightArrow)?1:0)-(Input.GetKey(KeyCode.A)||Input.GetKey(KeyCode.LeftArrow)?1:0);
            float kz=(Input.GetKey(KeyCode.W)||Input.GetKey(KeyCode.UpArrow)?1:0)-(Input.GetKey(KeyCode.S)||Input.GetKey(KeyCode.DownArrow)?1:0);
            Vector2 axis=new Vector2(kx,kz);
            if(axis.sqrMagnitude>0){thumb=false;move=axis.normalized;autoRun=false;}
            else {move=head.magnitude<.11f?Vector2.zero:head;if(move.sqrMagnitude>.05f)autoRun=false;}
            heldSprint=dasher!=-101||Input.GetKey(KeyCode.LeftShift)||Input.GetKey(KeyCode.RightShift);
            if(Down(KeyCode.LeftShift)||Down(KeyCode.RightShift)||Down(KeyCode.K))tapDash=true;
            if(Down(KeyCode.Space))tapJump=true;
            if(Down(KeyCode.F))tapUse=true;
            if(Down(KeyCode.F2))showStats=!showStats;
            if(Down(KeyCode.F6))FrameMarker();
            if(Down(KeyCode.X))walking=!walking;
            if(Down(KeyCode.T))ToggleGuide();
            if(Down(KeyCode.Y))Dispatch(Key.Center,0);
            if(Down(KeyCode.R))tapEcho=true;
            if(Down(KeyCode.G)||Down(KeyCode.V)&&GuardReady)AskGuard();
            if(Down(KeyCode.Tab)||Down(KeyCode.L))ToggleLock();
            if(Down(KeyCode.J))PressStrike();
            if(Input.GetKeyUp(KeyCode.J))ReleaseStrike();
            if(Down(KeyCode.U))AskMove(3);
            if(Down(KeyCode.E))AskMove(4);
            if(Down(KeyCode.Q))AskMove(5);
            if(Down(KeyCode.B))Emote("Groove",3);
            if(Down(KeyCode.H))showControls=!showControls;
            if(Input.GetKey(KeyCode.Z))Drag(Vector2.left*dt*462);
            if((Input.GetKey(KeyCode.V)&&!GuardReady&&!GuardArmed||Input.GetKey(KeyCode.RightBracket)))Drag(Vector2.right*dt*462);
            for(int i=0;i<4;i++)if(Down((KeyCode)((int)KeyCode.Alpha1+i)))Dispatch(Key.Switch,i);
        }
        void ToggleGuide()
        {
            if(TrialActive){Note("请在练习场内自行移动");return;}
            if(!tracked){Note("在地图选好一个地点，再跟路");return;}
            autoRun=!autoRun;
        }
        void Back()
        {
            if(hudEditing){LeaveLayout(false);return;}
            if(page==Page.Journal){CloseJournal();return;}
            if(page==Page.Title||page==Page.Down)return;
            if(page==Page.Play){
                if(HearthOpen){LeaveHearth();return;}
                if(field.cast.Riding){tapUse=true;return;}
                if(showControls){showControls=false;return;}
                Panel(Page.Settings);
            }else if(page==Page.Memo&&printIndex>=0)printIndex=-1;
            else if(page==Page.Memo||page==Page.Meter)Panel(Page.Settings);
            else Panel(Page.Play);
        }
        void Dispatch(Key k,int n)
        {
            if(k!=Key.Skill&&k!=Key.Burst&&k!=Key.Jump&&k!=Key.Use)sound.Cue("click");
            switch(k){
                case Key.Journal:if(page==Page.Journal)JournalChoice(n);break;
                case Key.Archive:
                    if(page==Page.Title&&n==journey&&CanImportArchive)ImportArchive();
                    break;
                case Key.Start:Begin();break;
                case Key.Slot:SelectJourney(n);break;
                case Key.Close:Back();break;
                case Key.Exit:ReturnHome();break;
                case Key.Party:
                    Panel(Page.Party);
                    if(n==3&&page==Page.Party&&book.HasOriginal){companyTab=3;}
                    break;
                case Key.Map:Panel(Page.Map);break;
                case Key.Options:Panel(Page.Settings);break;
                case Key.EditHud:if(page==Page.Settings)OpenLayout();break;
                case Key.Album:printIndex=-1;Panel(Page.Memo);break;
                case Key.Prints:SelectPrint(n);break;
                case Key.PrintScore:PrintPage(n);break;
                case Key.PrintRoute:FindPrintGate();break;
                case Key.Picture:Panel(Page.Photo);break;
                case Key.Use:tapUse=true;break;
                case Key.Jump:tapJump=true;break;
                case Key.Skill:AskMove(4);break;
                case Key.Burst:AskMove(5);break;
                case Key.Center:cameraYaw=yaw;cameraTilt=11.5f;cameraZoom=4.45f;locked=null;break;
                case Key.Switch:if(!field.cast.Riding)AskSeat(n);break;
                case Key.Brace:AskGuard();break;
                case Key.Echo:tapEcho=true;break;
                case Key.Hearth:HearthChoice(n);break;
                case Key.Sketch:WorkshopChoice(n);break;
                case Key.Walk:walking=!walking;break;
                case Key.Lock:ToggleLock();break;
                case Key.Pick:Preview(n);break;
                case Key.Choose:Choose();break;
                case Key.Lineup:SwitchLineup();break;
                case Key.GuideRun:ToggleGuide();break;
                case Key.Prev:Cycle(-1);break;
                case Key.Next:Cycle(1);break;
                case Key.Action:PreviewMove(n);break;
                case Key.Focus:portraitZoom=portraitZoom>.5f?0:1;break;
                case Key.Idle:photoClean=!photoClean;break;
                case Key.Track:Track(n);break;
                case Key.Clear:tracked=false;Panel(Page.Play);break;
                case Key.CancelRace:StopRace(false);Panel(Page.Play);break;
                case Key.Charm:if(book.Total>=Need[n]){book.charm=n;Remember();}break;
                case Key.Recover:Panel(Page.Play);Recover(true);break;
                case Key.Again:Revive();break;
                case Key.Hint:showControls=!showControls;break;
                case Key.Stats:showStats=!showStats;break;
                case Key.OpenMeter:minutePage=0;Panel(Page.Meter);break;
                case Key.TestMinute:ToggleMinute();break;
                case Key.MinutePage:if(page==Page.Meter&&minutes.Count>0)minutePage=Clamp(minutePage+n,0,minutes.Count-1);break;
                case Key.Music:music=n*.2f;ApplyOptions();break;
                case Key.Sound:volume=n*.2f;ApplyOptions();break;
                case Key.Ambience:ambience=n*.2f;ApplyOptions();break;
                case Key.Calls:calls=n*.2f;ApplyOptions();break;
                case Key.Speed:lookSpeed=.5f+n*.3f;break;
                case Key.Motion:reduced=!reduced;ApplyOptions();break;
                case Key.Level:smallEffects=!smallEffects;ApplyOptions();break;
                case Key.Frame:CycleFrames();break;
                case Key.BackTitle:
                    if(Inside)break;
                    if(discardPrompt){
                        // The second click discards. Do not retry a write and
                        // accidentally publish work the player just rejected.
                        changed=false;SelectJourney(journey);
                    }else{
                        RecordHome();
                        if(!Save()){
                            discardPrompt=true;Note("保存失败。再次确认将放弃本次未保存的进度",5);break;
                        }
                    }
                    LeaveHearth();ResetWorkshop();Area.market?.Reset();Area.frost?.Reset();Panel(Page.Play);Calm();FreshParty();ResetPlace(Area.spawn,Area.yaw);ResetTrail();
                    showControls=false;walking=false;lastArea="";
                    ClearMinutes();district=null;sound.LandMusic(null);yaw=180;page=Page.Title;fade=.4f;delayNote=delayBanner=0;break;
            }
        }
    }
}
