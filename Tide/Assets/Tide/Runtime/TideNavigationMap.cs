using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        readonly List<(string title,Vector3 pos,int id,string region)> mapEntries=new List<(string,Vector3,int,string)>();
        readonly List<string> mapRegions=new List<string>();
        string mapQuery="";
        int mapRegion;
        bool mapSearching,mapDragging;
        Vector2 mapPointer;
        TouchScreenKeyboard mapKeyboard;
        void MapIndex()
        {
            EndMapSearch();
            mapEntries.Clear();mapRegions.Clear();mapRegions.Add("全区");
            mapRegion=0;mapQuery="";mapDragging=false;field.chart.Reset();
            foreach(var item in pins){
                string region=Zone==0?item.id==14?"东岭环线":item.id==10000?"溪边营地":"晾潮埠":
                    Area.zone==Shore.City?(item.pos.y>=4?"上街":"下街"):Region[Zone];
                if(Area.valley&&item.id>10000){
                    foreach(var a in Area.valley.data.sites)
                        if(SiteName(a)==item.title&&(a.Point-item.pos).sqrMagnitude<.01f){region=a.region;break;}
                }
                if(item.id>=34000&&item.id<34100)region="溪边营地";
                if(item.id>=34100&&item.id<34200)region="东岭栈道";
                if(item.id>=34200&&item.id<34300)region=HillMarket.Place;
                if(item.id>=34600&&item.id<34700)region=FrostLanding.Place;
                if(item.id>=34500&&item.id<34600)region=RoseDistrict.Title;
                mapEntries.Add((item.title,item.pos,item.id,region));
                if(!mapRegions.Contains(region))mapRegions.Add(region);
            }
            if(HasPoint)GuideStep(raceOn?Checkpoint:mark);
        }
        void FilterMap()
        {
            pins.Clear();pinPage=0;
            string q=mapQuery.Trim();
            foreach(var e in mapEntries){
                if(mapRegion!=0&&e.region!=mapRegions[mapRegion])continue;
                if(q.Length>0&&!e.title.Contains(q)&&!e.region.Contains(q))continue;
                pins.Add((e.title,e.pos,e.id));
            }
        }
        Rect MapSearchBox()
        {
            float x=W*.623f;
            return Box(x,88,Min(480,W-x-38)-91,51);
        }
#if UNITY_WEBGL && !UNITY_EDITOR
        bool webEditing,capturedBeforeSearch;
        [System.Runtime.InteropServices.DllImport("__Internal")] static extern int TideOpenMapText(string value);
        [System.Runtime.InteropServices.DllImport("__Internal")] static extern string TideReadMapText(float x,float y,float width,float height);
        [System.Runtime.InteropServices.DllImport("__Internal")] static extern void TideCloseMapText();
        bool PollMapText()
        {
            var r=Px(MapSearchBox());
            string s=TideReadMapText(r.x/UiW,r.y/UiH,r.width/UiW,r.height/UiH);
            if(string.IsNullOrEmpty(s))return false;
            string next=s.Substring(1);
            if(next!=mapQuery){mapQuery=next;FilterMap();}
            return s[0]=='1';
        }
#endif
        void EndMapSearch()
        {
            mapSearching=false;
#if UNITY_WEBGL && !UNITY_EDITOR
            if(webEditing){
                webEditing=false;TideCloseMapText();
                WebGLInput.captureAllKeyboardInput=capturedBeforeSearch;
            }
#endif
            if(mapKeyboard!=null){mapKeyboard.active=false;mapKeyboard=null;}
        }
        IEnumerator ReadMapSearch()
        {
#if UNITY_WEBGL && !UNITY_EDITOR
            capturedBeforeSearch=WebGLInput.captureAllKeyboardInput;
            WebGLInput.captureAllKeyboardInput=false;
            if(TideOpenMapText(mapQuery)!=0){
                webEditing=true;
                while(mapSearching&&page==Page.Map&&!PollMapText())yield return null;
                EndMapSearch();yield break;
            }
            WebGLInput.captureAllKeyboardInput=capturedBeforeSearch;
#endif
            var mode=Input.imeCompositionMode;
            if(Application.isMobilePlatform&&TouchScreenKeyboard.isSupported)
                mapKeyboard=TouchScreenKeyboard.Open(mapQuery,TouchScreenKeyboardType.Default,false,false,false,false,"搜索地点或分区",24);
            else Input.imeCompositionMode=IMECompositionMode.On;
            while(mapSearching&&page==Page.Map){
                yield return null;
                if(!mapSearching||page!=Page.Map)break;
                string next=mapQuery;
                if(mapKeyboard!=null){
                    next=mapKeyboard.text;
                    if(mapKeyboard.status!=TouchScreenKeyboard.Status.Visible)EndMapSearch();
                }else{
                    foreach(char c in Input.inputString){
                        if(c=='\b'){if(next.Length>0)next=next.Substring(0,next.Length-1);}
                        else if(c=='\r'||c=='\n'){if(Input.compositionString.Length==0)EndMapSearch();}
                        else if(!char.IsControl(c)&&next.Length<24)next+=c;
                    }
                }
                if(mapQuery!=next){mapQuery=next;FilterMap();}
            }
            EndMapSearch();
            Input.imeCompositionMode=mode;
        }
        void MapCommand(int value)
        {
            var chart=field.chart;
            if(value==-5&&!mapSearching){
                mapSearching=true;StartCoroutine(ReadMapSearch());return;
            }
            EndMapSearch();
            switch(value){
                case -1:chart.Zoom(1.8f,chart.zoom==1?pos:chart.focus);break;
                case -2:chart.Zoom(1/1.8f,chart.focus);break;
                case -3:chart.Reset();break;
                case -4:case -7:
                    mapRegion=Rotate(mapRegion+(value==-4?1:-1),mapRegions.Count);
                    FilterMap();chart.Reset();break;
                case -6:mapQuery="";mapRegion=0;FilterMap();break;
                case -8:chart.Zoom((Area.valley?8:2)/chart.zoom,pos);break;
            }
        }
        void MapPan(Rect square)
        {
            var chart=field.chart;
            bool touch=Input.touchCount>0;
            Vector2 p=GuiPoint(touch?(Vector3)Input.GetTouch(0).position:Input.mousePosition);
            bool start=touch?Input.GetTouch(0).phase==TouchPhase.Began:Input.GetMouseButtonDown(0);
            if(start)mapDragging=square.Contains(p)&&At(p).key==Key.None;
            if(!touch&&!Input.GetMouseButton(0))mapDragging=false;
            if(mapDragging&&!start)chart.Move(p-mapPointer,square.width);
            mapPointer=p;
            if(touch&&Input.touchCount==2&&square.Contains(p)){
                var a=Input.GetTouch(0);var b=Input.GetTouch(1);
                float d=Vector2.Distance(a.position,b.position);
                float before=Vector2.Distance(a.position-a.deltaPosition,b.position-b.deltaPosition);
                if(before>8)chart.Zoom(d/before,chart.focus);
                mapDragging=false;
            }
            if(!touch&&square.Contains(p)&&Abs(Input.mouseScrollDelta.y)>.01f){
                var anchor=chart.focus+new Vector3(p.x-square.center.x,0,square.center.y-p.y)*(chart.Span/square.width);
                float factor=Pow(1.34f,Sign(Input.mouseScrollDelta.y));
                chart.Zoom(factor,Vector3.LerpUnclamped(chart.focus,anchor,1-1/factor));
            }
        }
        void MapPath(Rect r,Vector2 a,Vector2 b,float width,Color tint)
        {
            var d=b-a;
            float lo=0,hi=1;
            bool Clip(float p,float q){
                if(Abs(p)<.0001f)return q>=0;
                if(p<0)lo=Max(lo,q/p);else hi=Min(hi,q/p);
                return lo<=hi;
            }
            if(!Clip(-d.x,a.x-r.x)||!Clip(d.x,r.xMax-a.x)||!Clip(-d.y,a.y-r.y)||!Clip(d.y,r.yMax-a.y))return;
            var start=a+lo*d;var end=a+hi*d;
            if((end-start).sqrMagnitude<.12f)return;
            Line(start,end,width+2,Dark(.65f));Line(start,end,width,tint);
        }
        void MapTrails(Rect square)
        {
            Vector2 P(Vector3 v)=>field.chart.Place(v,square);
            for(int i=1;i<Area.walk.Count;i++){
                var a=Area.walk[i-1];var b=Area.walk[i];
                bool upper=Area.zone==Shore.City&&a.y+b.y>=8;
                MapPath(square,P(a),P(b),upper?4:2,upper?Honey:Aqua);
            }
            if(Area.valley){
                var coast=Area.valley.coast;
                void Path(Vector3[] run){
                    for(int k=1;k<run.Length;k++)MapPath(square,P(run[k-1]),P(run[k]),3,Aqua);
                }
                if(Area.market!=null){
                    Path(HillMarket.WestWay);Path(HillMarket.EastWay);
                    Path(HillMarket.Flowers);Path(HillMarket.Roots);
                    if(Area.frost!=null){
                        Path(FrostLanding.Front);Path(FrostLanding.Back);Path(FrostLanding.Gallery);
                        foreach(var spur in FrostLanding.Spurs)Path(spur);
                    }
                    Path(HillMarket.CourtWay);Path(HillMarket.StoveWay);
                }
                for(int i=1;i<coast.Length;i++)MapPath(square,P(coast[i-1]),P(coast[i]),3,Aqua);
            }
            if(Area.petals!=null){
                void Lane(Vector3[] run,Color tone){
                    for(int k=1;k<run.Length;k++)MapPath(square,P(run[k-1]),P(run[k]),3,tone);
                }
                Lane(CityPetals.NorthWalk,Honey);Lane(CityPetals.Court,Honey);
                Lane(CityPetals.QuayWalk,Aqua);Lane(CityPetals.Bypass,Aqua);
                if(Area.rose!=null)foreach(var path in RoseDistrict.Lines)Lane(path,Honey);
            }
            if(Area.press!=null||Area.keel!=null){
                void Branch(Vector3[] lobes){
                    for(int k=1;k<lobes.Length;k++)MapPath(square,P(lobes[k-1]),P(lobes[k]),3,Aqua);
                }
                if(Area.press!=null){Branch(WindPress.Walk);Branch(WindPress.Pipe);Branch(WindPress.Side);}
                else Branch(KeelGauge.Walk);
            }
            if(!HasPoint||!guideValid)return;
            Vector2 last=P(pos);
            for(int i=guideIndex;i<guideLine.Count;i++){
                var b=P(guideLine[i]);
                if(i+1<guideLine.Count&&(b-last).sqrMagnitude<16)continue;
                MapPath(square,last,b,4,Salmon);last=b;
            }
            MapPath(square,last,P(raceOn?Checkpoint:mark),4,Salmon);
        }
    }
}
