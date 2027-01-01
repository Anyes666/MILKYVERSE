using System;
using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        // IDs are persistent. Append new controls before Count without renumbering.
        enum HudId { Map,Region,Follow,Distance,Task,Camera,Party,Options,Team,Stick,Walk,
                     Hit,Skill,Burst,Dash,Jump,Lock,Use,Echo,Brace,Life,Count }
        static readonly string[] HudNames={"小地图","地区与星贝","跟路","目标距离","任务与练习","留影","队伍","设置","换人与血条",
            "移动摇杆","走跑切换","普攻","战技","爆发","闪避与冲刺","跳跃与滑翔","锁定","交互与乘坐","借影","守印","生命与体力"};
        const string HudPrefs="Milk.Harbor.hud.v1";
        const int HudCount=(int)HudId.Count;
        [Serializable] struct Placement
        {
            public bool moved;
            public float x,y;
            public int size,opacity;
            public static Placement Default=>new Placement{size=100,opacity=100};
            public bool Valid=>x>=0&&x<=1&&y>=0&&y<=1&&size>=60&&size<=160&&opacity>=20&&opacity<=100;
        }
        [Serializable] sealed class HudFile {public int version;public Placement[] controls;}
        static Placement[] DefaultGrid()
        {
            var a=new Placement[HudCount];
            for(int i=0;i<a.Length;i++)a[i]=Placement.Default;
            return a;
        }
        static Placement[] ParseGrid(string json)
        {
            var result=DefaultGrid();
            if(string.IsNullOrEmpty(json)||json.Length>16384)return result;
            try{
                var raw=JsonUtility.FromJson<HudFile>(json);
                if(raw==null||raw.version!=1||raw.controls==null)return result;
                for(int i=0;i<Min(raw.controls.Length,HudCount);i++)
                    if(raw.controls[i].Valid)result[i]=raw.controls[i];
            }catch(ArgumentException){}
            return result;
        }
        static string EncodeGrid(Placement[] grid)=>JsonUtility.ToJson(new HudFile{version=1,controls=grid});
        Placement[] liveGrid=DefaultGrid(),editGrid;
        bool hudEditing=>page==Page.Layout;
        Placement GridItem(HudId id)=>(hudEditing?editGrid:liveGrid)[(int)id];
        bool SaveGrid()
        {
#if UNITY_EDITOR
            if(Checking){liveGrid=(Placement[])editGrid.Clone();return true;}
#endif
            if(!WriteAccess)return false;
            try{
                PlayerPrefs.SetString(HudPrefs,EncodeGrid(editGrid));
                PlayerPrefs.Save();
                liveGrid=(Placement[])editGrid.Clone();
                return true;
            }catch(Exception){
                try{PlayerPrefs.SetString(HudPrefs,EncodeGrid(liveGrid));}catch(Exception){}
                return false;
            }
        }

        Rect FitPart(Rect box,HudId id)
        {
            var item=GridItem(id);
            var center=item.moved?new Vector2(item.x*W,item.y*H):box.center;
            var size=box.size*(item.size*.01f);
            var margin=size*.5f+new Vector2(9,9);
            var start=margin;var end=margin;
            float z=item.size*.01f;
            // Context actions can open below the compact prompt without being
            // present when the player arranged it. Keep the entire footprint safe.
            if(id==HudId.Task)end+=new Vector2(426-243,181-55)*z;
            if(id==HudId.Life)start.x+=40*z;
            if(id==HudId.Burst)end.y+=14*z;
            if(id==HudId.Jump||id==HudId.Dash){
                start.x+=21*z;end.x+=21*z;
            }
            center.x=Clamp(center.x,start.x,W-end.x);
            center.y=Clamp(center.y,start.y,H-end.y);
            if(Inside&&center.x<exitEdge+start.x&&center.y<exitY+exitHeight+start.y){
                if(exitEdge+start.x-center.x<exitY+exitHeight+start.y-center.y)center.x=exitEdge+start.x;
                else center.y=exitY+exitHeight+start.y;
            }
            return new Rect(center-size*.5f,size);
        }
        // Every primitive, shader pivot and hit target sees the same transform.
        readonly struct HudScope : IDisposable
        {
            readonly TideGame owner;
            public readonly HudId id;
            public readonly float zoom,opacity;
            public readonly Vector2 shift;
            public HudScope(TideGame game,HudId key,Rect rect,Rect adjusted)
            {
                owner=game;id=key;zoom=adjusted.width/rect.width;opacity=game.GridItem(id).opacity*.01f;
                shift=adjusted.center-rect.center*zoom;
            }
            public void Dispose(){owner.hudTransform=default;}
        }
        HudScope hudTransform;
        HudScope HudPart(HudId id,Rect rect)
        {
            var placed=FitPart(rect,id);
            if(hudEditing){
                hudOriginal[(int)id]=rect;
                hudBoxes[(int)id]=placed;
                hudOrder.Add(id);
            }
            hudTransform=new HudScope(this,id,rect,placed);
            return hudTransform;
        }
        float HudLength(float length)=>hudTransform.zoom>0?length*hudTransform.zoom:length;
        Vector2 HudPoint(Vector2 p)=>hudTransform.zoom>0?p*hudTransform.zoom+hudTransform.shift:p;
        Rect HudRect(Rect r)=>hudTransform.zoom>0?new Rect(HudPoint(r.position),r.size*hudTransform.zoom):r;
        Color HudTint(Color c){if(hudTransform.zoom>0)c.a*=hudTransform.opacity;return c;}
        Vector2 HudPivot(float x,float y)=>new Vector2(offsetX,offsetY)+HudPoint(new Vector2(x,y))*scale;
        Rect StickBox=>Mid(169,H-170,206,206);
        Rect WalkBox=>Mid(63,H-58,57,57);
        Rect TeamBox=>Box(W-174,99,151,259);
        Rect LifeBox=>Mid(W*.5f,H-59,370,62);
        Rect PracticeBox=>Box(24,PracticeTop,243,55);
        Rect EchoBox=>Mid(W-421,H*.579f-42,187,56);
        Rect BraceBox=>Mid(W-455,H-210,156,66);
        Rect UseBox=>Mid(W-421,H*.579f+30,Max(228,(hudEditing?6:goName.Length)*20+91),60);
        bool CustomStick=>GridItem(HudId.Stick).moved||GridItem(HudId.Stick).size!=100;
        bool DisplayPad=>hudEditing||thumb||stick!=-101||CustomStick||GridItem(HudId.Stick).opacity!=100||
            GridItem(HudId.Walk).moved||GridItem(HudId.Walk).size!=100||GridItem(HudId.Walk).opacity!=100;
        bool StickTouch(Vector2 pt,bool touch)
        {
            if(!touch&&!DisplayPad)return false;
            if(!CustomStick&&touch)return pt.x<W*.45f&&pt.y>H*.32f;
            var box=FitPart(StickBox,HudId.Stick);
            return (box.center-pt).sqrMagnitude<=Pow(box.width*.55f,2);
        }
        void BeginStick(int id,Vector2 pt)
        {
            stick=id;head=Vector2.zero;
            origin=CustomStick?FitPart(StickBox,HudId.Stick).center:pt;
            if(CustomStick)PointerMove(id,pt);
        }
        void ReservePart(HudId id,Rect box)=>busyTags.Add(Wide(FitPart(box,id),6));
    }
}
