using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        readonly Rect[] hudBoxes=new Rect[HudCount],hudOriginal=new Rect[HudCount];
        readonly List<HudId> hudOrder=new List<HudId>(HudCount);
        readonly List<Placement[]> hudHistory=new List<Placement[]>();
        enum LayoutAction { Drag,Size,Alpha,Prev,Next,Reset,All,Save,Cancel,Undo,Flip,Smaller,Larger,Dim,Bright }
        readonly List<(Rect box,LayoutAction action)> layoutTools=new List<(Rect,LayoutAction)>(16);
        HudId picked;
        LayoutAction gesture;
        int layoutFinger=-101;
        bool inspectorBelow,dragged;
        Vector2 grab,layoutStart;
        Placement beforeDrag;
        Rect sliderTrack,inspector;
        string layoutMessage="";
        bool activeDrag=>layoutFinger!=-101&&gesture==LayoutAction.Drag&&dragged;
        void OpenLayout()
        {
            showControls=false;discardPrompt=false;layoutMessage="";
            editGrid=(Placement[])liveGrid.Clone();
            hudHistory.Clear();hudOrder.Clear();layoutTools.Clear();
            inspectorBelow=false;picked=HudId.Map;
            Panel(Page.Layout);
        }
        void LeaveLayout(bool save)
        {
            ReleaseLayoutPointer(!save);
            if(save&&!SaveGrid()){layoutMessage="本次未保存，请检查存储或关闭其他游戏页";return;}
            Panel(Page.Settings);
            editGrid=null;hudOrder.Clear();layoutTools.Clear();hudHistory.Clear();
            if(save)Note("布局已保存",1.65f);
        }
        void LayoutKeys()
        {
            if(layoutFinger!=-101)return;
            if(Input.GetKeyDown(KeyCode.Return)){LeaveLayout(true);return;}
            if(Input.GetKeyDown(KeyCode.Tab)){LayoutClick(LayoutAction.Next);return;}
            int x=(Input.GetKeyDown(KeyCode.RightArrow)?1:0)-(Input.GetKeyDown(KeyCode.LeftArrow)?1:0);
            int y=(Input.GetKeyDown(KeyCode.DownArrow)?1:0)-(Input.GetKeyDown(KeyCode.UpArrow)?1:0);
            if((x!=0||y!=0)&&hudOrder.Count>0){
                PushLayout();MovePart(hudBoxes[(int)picked].center+new Vector2(x,y)*3);
                AvoidInspector();
            }
        }
        void PushLayout()
        {
            if(hudHistory.Count>=36)hudHistory.RemoveAt(0);
            hudHistory.Add((Placement[])editGrid.Clone());
        }
        void AvoidInspector()
        {
            if(hudOrder.Count==0)return;
            var b=FitPart(hudOriginal[(int)picked],picked);
            if(b.Overlaps(Wide(inspector,6)))inspectorBelow=b.center.y<H*.5f;
        }
        void LayoutClick(LayoutAction action)
        {
            int i=(int)picked;layoutMessage="";
            switch(action){
                case LayoutAction.Cancel:LeaveLayout(false);return;
                case LayoutAction.Save:LeaveLayout(true);return;
                case LayoutAction.Flip:inspectorBelow=!inspectorBelow;return;
                case LayoutAction.Next:case LayoutAction.Prev:
                    picked=(HudId)((i+HudCount+(action==LayoutAction.Next?1:-1))%HudCount);break;
                case LayoutAction.Undo:
                    if(hudHistory.Count==0)return;
                    int k=hudHistory.Count-1;editGrid=hudHistory[k];hudHistory.RemoveAt(k);break;
                case LayoutAction.Reset:PushLayout();editGrid[i]=Placement.Default;break;
                case LayoutAction.All:PushLayout();editGrid=DefaultGrid();break;
                case LayoutAction.Smaller:case LayoutAction.Larger:
                    PushLayout();editGrid[i].size=Clamp(editGrid[i].size+(action==LayoutAction.Larger?5:-5),60,160);break;
                case LayoutAction.Dim:case LayoutAction.Bright:
                    PushLayout();editGrid[i].opacity=Clamp(editGrid[i].opacity+(action==LayoutAction.Bright?5:-5),20,100);break;
            }
            AvoidInspector();
        }
        void LayoutDown(int finger,Vector2 pt)
        {
            if(layoutFinger!=-101||hudOrder.Count==0)return;
            foreach(var tool in layoutTools){
                if(!tool.box.Contains(pt))continue;
                if(tool.action==LayoutAction.Size||tool.action==LayoutAction.Alpha){
                    gesture=tool.action;layoutFinger=finger;sliderTrack=tool.box;
                    beforeDrag=GridItem(picked);dragged=false;LayoutMove(finger,pt);
                }else LayoutClick(tool.action);
                return;
            }
            if(inspector.Contains(pt))return;
            // Prefer the current selection so even fully stacked keys can be separated.
            for(int k=hudOrder.Count;k>=0;k--){
                var id=k==hudOrder.Count?picked:hudOrder[k];
                var box=hudBoxes[(int)id];
                if(!Wide(box,5).Contains(pt))continue;
                picked=id;layoutFinger=finger;gesture=LayoutAction.Drag;
                beforeDrag=GridItem(id);dragged=false;layoutStart=pt;grab=box.center-pt;layoutMessage="";
                return;
            }
        }
        void MovePart(Vector2 center)
        {
            int index=(int)picked;
            ref Placement p=ref editGrid[index];
            p.moved=true;p.x=center.x/W;p.y=center.y/H;
            center=FitPart(hudOriginal[index],picked).center;
            p.x=center.x/W;p.y=center.y/H;
        }
        void LayoutMove(int finger,Vector2 pt)
        {
            if(layoutFinger!=finger||!hudEditing)return;
            if(gesture==LayoutAction.Drag&&!dragged&&(pt-layoutStart).sqrMagnitude<9)return;
            if(!dragged){PushLayout();dragged=true;}
            if(gesture==LayoutAction.Drag){MovePart(pt+grab);return;}
            float t=Clamp01((pt.x-sliderTrack.x)/sliderTrack.width);
            if(gesture==LayoutAction.Size)editGrid[(int)picked].size=60+RoundToInt(100*t);
            else editGrid[(int)picked].opacity=20+RoundToInt(80*t);
        }
        void ReleaseLayoutPointer(bool cancel)
        {
            if(layoutFinger==-101)return;
            layoutFinger=-101;
            if(cancel&&dragged&&editGrid!=null){
                editGrid[(int)picked]=beforeDrag;
                if(hudHistory.Count>0)hudHistory.RemoveAt(hudHistory.Count-1);
            }else if(hudEditing)AvoidInspector();
            dragged=false;
        }
        void LayoutButton(Rect r,string text,LayoutAction action,bool accent=false,bool muted=false)
        {
            var tint=accent?Honey:Alpha(Mist,muted?.05f:.12f);
            ColorRect(r,tint,13);
            Txt(r,text,text.Length>4?16:18,accent?Night:muted?Alpha(Mist,.49f):Milk);
            layoutTools.Add((r,action));
        }
        void LayoutSlider(float x,float y,bool sizing)
        {
            var part=GridItem(picked);
            int n=sizing?part.size:part.opacity;
            float t=sizing?(n-60)/100f:(n-20)/80f;
            Left(x+21,y,sizing?"大小":"透明度",18,Mist);
            var area=Box(x+161,y-21,259,42);
            layoutTools.Add((area,sizing?LayoutAction.Size:LayoutAction.Alpha));
            var track=Box(area.x,y-3,area.width,6);
            ColorRect(track,Alpha(Mist,.23f),3);
            var knob=new Vector2(area.x+area.width*t,y);
            ColorRect(Box(area.x,y-3,area.width*t,6),Aqua,3);
            SpotDot(knob,12,Milk);SpotDot(knob,7,Aqua);
            LayoutButton(Mid(x+117,y,42,39),"−",sizing?LayoutAction.Smaller:LayoutAction.Dim);
            LayoutButton(Mid(x+461,y,42,39),"+",sizing?LayoutAction.Larger:LayoutAction.Bright);
            Center(x+521,y,n+"%",18,Honey);
        }
        Rect InputBounds(HudId id)
        {
            var r=hudBoxes[(int)id];
            float z=GridItem(id).size*.01f;
            if(id==HudId.Stick)return Wide(r,r.width*.05f);
            if(id==HudId.Map)return Wide(r,5*z);
            if(id==HudId.Camera||id==HudId.Options||id==HudId.Party||id==HudId.Lock||id==HudId.Walk)return Wide(r,3*z);
            if(id>=HudId.Hit&&id<=HudId.Jump)return Wide(r,4*z);
            return r;
        }
        bool PartsOverlap(HudId a,HudId b)
        {
            Rect ra=InputBounds(a),rb=InputBounds(b);
            bool ca=a==HudId.Stick||a==HudId.Map,cb=b==HudId.Stick||b==HudId.Map;
            if(ca&&cb)return Vector2.Distance(ra.center,rb.center)<(ra.width+rb.width)*.5f;
            if(!ca&&!cb)return ra.Overlaps(rb);
            var circle=ca?ra:rb;
            var rect=ca?rb:ra;
            var c=circle.center;
            var nearest=new Vector2(Clamp(c.x,rect.xMin,rect.xMax),Clamp(c.y,rect.yMin,rect.yMax));
            return (nearest-c).sqrMagnitude<circle.width*circle.width*.25f;
        }
        void LayoutHud()
        {
            Cover(Dark(.38f));
            if(activeDrag){
                for(int k=1;k<8;k++)ColorRect(Box(W*k/8,0,1,H),Alpha(Mist,.12f));
                for(int k=1;k<6;k++)ColorRect(Box(0,H*k/6,W,1),Alpha(Mist,.12f));
            }
            layoutTools.Clear();hudOrder.Clear();
            FieldButtons();
            var chosen=hudBoxes[(int)picked];
            bool overlap=false;
            foreach(var id in hudOrder){
                if(id==picked)continue;
                if(PartsOverlap(picked,id))overlap=true;
            }
            var r=Wide(chosen,6);
            Color line=overlap?Salmon:Honey;
            float d=Min(16,r.height*.28f);
            for(int i=0;i<4;i++){
                bool left=(i&1)==0,top=i<2;
                ColorRect(Box(left?r.x:r.xMax-d,top?r.y:r.yMax-3,d,3),line,1);
                ColorRect(Box(left?r.x:r.xMax-3,top?r.y:r.yMax-d,3,d),line,1);
            }
            if(activeDrag)return;
            float x=W*.5f-284,y=inspectorBelow?H-250:18;
            inspector=Box(x,y,568,232);
            Plate(inspector,Dark(.971f),23);
            LayoutButton(Box(x+16,y+12,44,42),"＜",LayoutAction.Prev);
            LayoutButton(Box(x+224,y+12,44,42),"＞",LayoutAction.Next);
            Center(x+142,y+33,HudNames[(int)picked],20,Honey);
            LayoutButton(Box(x+283,y+12,76,42),"撤销",LayoutAction.Undo,false,hudHistory.Count==0);
            LayoutButton(Box(x+369,y+12,89,42),"取消",LayoutAction.Cancel);
            LayoutButton(Box(x+468,y+12,84,42),"保存",LayoutAction.Save,true);
            LayoutSlider(x,y+83,true);LayoutSlider(x,y+130,false);
            ColorRect(Box(x+17,y+158,534,1),Alpha(Mist,.23f));
            LayoutButton(Box(x+17,y+171,113,44),"重置单项",LayoutAction.Reset);
            LayoutButton(Box(x+138,y+171,113,44),"还原全部",LayoutAction.All);
            LayoutButton(Box(x+259,y+171,103,44),inspectorBelow?"面板上移":"面板下移",LayoutAction.Flip);
            Center(x+459,y+193,overlap?"有重叠，拖动避开":"点选并拖动控件",16,overlap?Salmon:Mist);
            if(layoutMessage!=""){
                var note=Mid(W*.5f,inspectorBelow?y-30:y+263,470,43);
                ColorRect(note,Night,15);Txt(note,layoutMessage,17,Salmon);
            }
        }
    }
}
