#if UNITY_EDITOR
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        void VerifyLayout()
        {
            var original=liveGrid;bool fromTouch=thumb;
            try{
                thumb=true;
                Panel(Page.Settings);Picture("hud-settings",2400,1080);
                OpenLayout();Picture("hud-editor",2400,1080);
                Verify(hudOrder.Count==HudCount&&targets.Count==0,"editor isolates all gameplay actions");
                for(int i=0;i<HudCount;i++)Verify(hudOrder.Contains((HudId)i)&&hudBoxes[i].width>40,"editable "+(HudId)i);
                var savedPos=hudBoxes[(int)HudId.Jump].center;
                Vector2 spot=new Vector2(W*.65f,H*.45f);
                void DragPart(HudId id,Vector2 pt,bool cancel=false){
                    var start=hudBoxes[(int)id].center;
                    PointerDown(30,start,true);
                    PointerDown(31,hudBoxes[(int)HudId.Hit].center,true);
                    PointerMove(30,pt);
                    PointerUp(31,false);
                    PointerUp(30,cancel);
                    Verify(picked==id&&page==Page.Layout&&!tapJump&&press==-101,"drag alone "+id);
                }
                DragPart(HudId.Jump,spot,true);
                Verify(!GridItem(HudId.Jump).moved,"touch cancel");
                DragPart(HudId.Jump,spot);
                void Slide(LayoutAction action,float t){
                    var r=layoutTools.Find(x=>x.action==action).box;
                    PointerDown(12,r.center,true);
                    PointerMove(12,new Vector2(r.x+r.width*t,r.center.y));
                    PointerUp(12,false);
                }
                Slide(LayoutAction.Size,.65f);Slide(LayoutAction.Alpha,.5f);
                Verify(GridItem(picked).size==125&&GridItem(picked).opacity==60,"layout sliders");
                Picture("hud-preview",2400,1080);
                var test=ParseGrid(EncodeGrid(editGrid));
                Verify(test[(int)picked].size==125&&test[(int)picked].opacity==60,"layout JSON");
                test[(int)picked].size=900;
                Verify(ParseGrid(EncodeGrid(test))[(int)picked].size==100&&ParseGrid("{")[0].size==100,"bad layout recovery");
                DragPart(HudId.Stick,new Vector2(W*.68f,H*.73f));
                DragPart(HudId.Map,new Vector2(W*.29f,H*.44f));
                Slide(LayoutAction.Size,.2f);
                LayoutClick(LayoutAction.All);Verify(GridItem(HudId.Jump).size==100,"reset all");
                LayoutClick(LayoutAction.Undo);Verify(GridItem(HudId.Jump).size==125,"undo reset");
                LeaveLayout(true);Back();Picture("hud-play",2400,1080);
                Verify(At(spot).key==Key.Jump&&At(savedPos).key!=Key.Jump,"moved jump target");
                PointerDown(31,spot,true);Verify(tapJump,"new jump acts");PointerUp(31,false);ClearTaps();
                var stickSpot=FitPart(StickBox,HudId.Stick).center;
                PointerDown(32,stickSpot,true);PointerMove(32,stickSpot+Vector2.up*74);
                Verify(stick==32&&head.y<-.99f&&!StickTouch(StickBox.center,true),"stick moved with touch area");PointerUp(32,false);
                var map=FitPart(MiniBox,HudId.Map);
                Verify(At(map.center).key==Key.Map&&At(map.position).key!=Key.Map&&At(MiniBox.center).key!=Key.Map,"circular map hits");
                Picture("hud-tablet",1536,1152);
                Verify(At(new Vector2(W*.65f,H*.45f)).key==Key.Jump,"resize keeps layout");
                Panel(Page.Settings);OpenLayout();Picture(null,1536,1152);
                LayoutClick(LayoutAction.All);Back();Back();
                Verify(liveGrid[(int)HudId.Jump].size==125,"cancel leaves saved layout");
                Debug.Log("TIDE HUD layout controls="+HudCount+" drag resize opacity undo reset cancel touch circular-hit ok");
            }finally{
                Guard();page=Page.Play;Time.timeScale=1;thumb=fromTouch;liveGrid=original;
                editGrid=null;layoutTools.Clear();hudOrder.Clear();hudHistory.Clear();delayNote=0;
            }
        }
    }
}
#endif
