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
        readonly Dictionary<int,HomeValley.Address> mapSites=new Dictionary<int,HomeValley.Address>();
        readonly Dictionary<int,string> mapNotes=new Dictionary<int,string>();
        readonly HashSet<int> sharedPlaces=new HashSet<int>();
        bool samePlaceOnly;
        int journalPin;
        string mapQuery="";
        int mapRegion;
        bool mapSearching,mapDragging;
        Vector2 mapPointer,mapDownAt;
        bool mapTap;
        TouchScreenKeyboard mapKeyboard;
        void MapIndex()
        {
            EndMapSearch();
            mapEntries.Clear();mapRegions.Clear();mapRegions.Add("全区");
            mapSites.Clear();mapNotes.Clear();sharedPlaces.Clear();samePlaceOnly=false;
            mapRegion=0;mapQuery="";mapDragging=false;field.chart.Reset();
            string next=Area.valley?book.JournalGoal():"";
            journalPin=-1;
            foreach(var item in pins){
                string region=Zone==0?item.id==14?"东岭环线":item.id==10000?"溪边营地":"晾潮埠":
                    Area.zone==Shore.City?(item.pos.y>=4?"上街":"下街"):Region[Zone];
                if(item.id==10000&&next=="camp"){
                    journalPin=mapEntries.Count;
                    mapNotes[item.id]="当前目标 · 长桌行记";
                }
                if(Area.valley&&item.id>10000&&item.id<11000){
                    foreach(var a in Area.valley.data.sites){
                        if((a.Point-item.pos).sqrMagnitude>=.01f||SiteName(a)!=item.title)continue;
                        region=a.region;mapSites[item.id]=a;
                        string note=SiteStatus(a);
                        if(a.id==next){
                            journalPin=mapEntries.Count;
                            note="当前目标 · "+note;
                        }else if(note=="等待回信"){
                            var needs=JournalData.Get(a.id)?.requires;
                            if(needs!=null)foreach(int n in needs){
                                if(book.training.received[n-1]!=0)continue;
                                note="先收第 "+n+" 站回信";break;
                            }
                            if(note=="等待回信")note="先完成行记当前目标";
                        }else if(a.kind=="supper"&&note=="第五只碗")note="先按饭帖顺序探访";
                        foreach(var b in Area.valley.data.sites)
                            if(a!=b&&a.x==b.x&&a.z==b.z){sharedPlaces.Add(item.id);break;}
                        mapNotes[item.id]=note;
                        break;
                    }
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
            pins.Clear();pinPage=0;samePlaceOnly=false;
            string q=mapQuery.Trim();
            foreach(var e in mapEntries){
                if(mapRegion!=0&&e.region!=mapRegions[mapRegion])continue;
                if(q.Length>0&&!e.title.Contains(q)&&!e.region.Contains(q)&&
                   !(mapNotes.TryGetValue(e.id,out var note)&&note.Contains(q))){
                    if(!mapSites.TryGetValue(e.id,out var site)||
                       !site.name.Contains(q)&&!site.id.Contains(q)&&
                       !(site.kind=="story"&&("第"+site.number+"站").Contains(q)))continue;
                }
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
                if(samePlaceOnly)FilterMap();
                mapSearching=true;StartCoroutine(ReadMapSearch());return;
            }
            EndMapSearch();
            if(value<=-100){
                int i=-100-value;
                if(i<pins.Count)InspectPlace(pins[i].pos);
                return;
            }
            switch(value){
                case -1:chart.Zoom(1.8f,chart.zoom==1?pos:chart.focus);break;
                case -2:chart.Zoom(1/1.8f,chart.focus);break;
                case -3:chart.Reset();break;
                case -4:case -7:
                    mapRegion=Rotate(mapRegion+(value==-4?1:-1),mapRegions.Count);
                    FilterMap();chart.Reset();break;
                case -6:mapQuery="";mapRegion=0;FilterMap();chart.Reset();break;
                case -8:chart.Zoom((Area.valley?8:2)/chart.zoom,pos);break;
                case -9:
                    if(journalPin<0)break;
                    mapQuery="";mapRegion=0;FilterMap();
                    pinPage=journalPin/6;
                    chart.Zoom(10/chart.zoom,mapEntries[journalPin].pos);
                    break;
            }
        }
        void InspectPlace(Vector3 point)
        {
            EndMapSearch();
            mapQuery="";mapRegion=pinPage=0;pins.Clear();samePlaceOnly=true;
            foreach(var e in mapEntries)
                if(mapSites.ContainsKey(e.id)&&e.pos.x==point.x&&e.pos.z==point.z)
                    pins.Add((e.title,e.pos,e.id));
            var chart=field.chart;
            chart.Zoom(Max(1,12/chart.zoom),point);
        }
        void MapPan(Rect square)
        {
            var chart=field.chart;
            bool touch=Input.touchCount>0;
            Vector2 p=GuiPoint(touch?(Vector3)Input.GetTouch(0).position:Input.mousePosition);
            bool start=touch?Input.GetTouch(0).phase==TouchPhase.Began:Input.GetMouseButtonDown(0);
            if(start){
                mapDownAt=p;
                mapTap=mapDragging=square.Contains(p)&&At(p).key==Key.None;
            }
            if(touch&&Input.touchCount>=2){
                mapTap=mapDragging=false;
                var a=Input.GetTouch(0);var b=Input.GetTouch(1);
                if(a.phase==TouchPhase.Began||b.phase==TouchPhase.Began||
                   a.phase==TouchPhase.Canceled||b.phase==TouchPhase.Canceled||
                   !square.Contains(p)||!square.Contains(GuiPoint(b.position)))return;
                float d=Vector2.Distance(a.position,b.position);
                float before=Vector2.Distance(a.position-a.deltaPosition,b.position-b.deltaPosition);
                var mid=(a.position+b.position)*.5f;
                if(before>8&&d>8)chart.ZoomAt(d/before,square,
                    GuiPoint(mid-(a.deltaPosition+b.deltaPosition)*.5f),GuiPoint(mid));
                return;
            }
            // An unnumbered point opens its own list after release. Do not
            // take the gesture away from someone panning or pinching the map.
            if(mapDragging&&(p-mapDownAt).sqrMagnitude>64)mapTap=false;
            if(mapDragging&&mapTap&&square.Contains(p)&&
               (touch?Input.GetTouch(0).phase==TouchPhase.Ended:Input.GetMouseButtonUp(0))){
                float best=16*16;int nearest=-1;
                for(int i=0;i<pins.Count;i++){
                    if(!mapSites.ContainsKey(pins[i].id))continue;
                    Vector2 dot=chart.Place(pins[i].pos,square);
                    float d=(dot-p).sqrMagnitude;
                    if(square.Contains(dot)&&d<best){nearest=i;best=d;}
                }
                if(nearest>=0)InspectPlace(pins[nearest].pos);
                mapDragging=false;
            }
            if(touch?Input.GetTouch(0).phase==TouchPhase.Canceled:!Input.GetMouseButton(0))mapDragging=false;
            if(mapDragging&&!start&&!mapTap)chart.Move(p-mapPointer,square.width);
            mapPointer=p;
            if(!touch&&square.Contains(p)&&Abs(Input.mouseScrollDelta.y)>.01f){
                float factor=Pow(1.34f,Sign(Input.mouseScrollDelta.y));
                chart.ZoomAt(factor,square,p,p);
            }
        }
        void MapPath(Rect r,Vector2 a,Vector2 b,float width,Color tint,bool mini=false)
        {
            var d=b-a;
            float lo=0,hi=1;
            bool Clip(float p,float q){
                if(Abs(p)<.0001f)return q>=0;
                if(p<0)lo=Max(lo,q/p);else hi=Min(hi,q/p);
                return lo<=hi;
            }
            if(!Clip(-d.x,a.x-r.x)||!Clip(d.x,r.xMax-a.x)||!Clip(-d.y,a.y-r.y)||!Clip(d.y,r.yMax-a.y))return;
            if(mini){
                // Intersect the chord with the dial, allowing for the dark stroke.
                float len2=d.sqrMagnitude;
                if(len2<.12f)return;
                var delta=r.center-a;
                float t=Vector2.Dot(delta,d)/len2;
                float radius=(r.width-width-2)*.5f;
                float h2=radius*radius-(delta-t*d).sqrMagnitude;
                if(h2<=0)return;
                float dt=Sqrt(h2/len2);
                lo=Max(lo,t-dt);hi=Min(hi,t+dt);
                if(hi<=lo)return;
            }
            var start=a+lo*d;var end=a+hi*d;
            if((end-start).sqrMagnitude<.12f)return;
            Line(start,end,width+2,Dark(.65f));Line(start,end,width,tint);
        }
        void MapTrails(Rect square,TideChart.View view,bool mini=false)
        {
            Vector2 P(Vector3 v)=>view.Place(v,square);
            float road=mini?1.5f:3;
            for(int i=1;i<Area.walk.Count;i++){
                var a=Area.walk[i-1];var b=Area.walk[i];
                bool upper=Area.zone==Shore.City&&a.y+b.y>=8;
                MapPath(square,P(a),P(b),mini?road:upper?4:2,upper?Honey:Aqua,mini);
            }
            if(Area.valley){
                var coast=Area.valley.coast;
                if(!mini&&view.width<=220){
                    foreach(var lane in Area.valley.data.lanes){
                        var points=lane.points;
                        if(points.Length<2)continue;
                        Vector2 from=P(HomeValley.Offset+points[0]);
                        for(int i=1;i<points.Length;i++){
                            var to=P(HomeValley.Offset+points[i]);
                            if(i+1<points.Length&&(to-from).sqrMagnitude<9)continue;
                            MapPath(square,from,to,2,Honey);from=to;
                        }
                    }
                }
                void Path(Vector3[] run){
                    for(int k=1;k<run.Length;k++)MapPath(square,P(run[k-1]),P(run[k]),road,Aqua,mini);
                }
                Path(ridgeWalk);
                if((book.ridgeFlags&4)!=0)Path(inspectionWalk);
                if(Area.market!=null){
                    Path(HillMarket.WestWay);Path(HillMarket.EastWay);
                    Path(HillMarket.Flowers);Path(HillMarket.Roots);
                    if(Area.frost!=null){
                        Path(FrostLanding.Front);Path(FrostLanding.Back);Path(FrostLanding.Gallery);
                        foreach(var spur in FrostLanding.Spurs)Path(spur);
                    }
                    Path(HillMarket.CourtWay);Path(HillMarket.StoveWay);
                }
                Path(coast);
            }
            if(Area.petals!=null){
                void Lane(Vector3[] run,Color tone){
                    for(int k=1;k<run.Length;k++)MapPath(square,P(run[k-1]),P(run[k]),road,tone,mini);
                }
                Lane(CityPetals.NorthWalk,Honey);Lane(CityPetals.Court,Honey);
                Lane(CityPetals.QuayWalk,Aqua);Lane(CityPetals.Bypass,Aqua);
                if(Area.rose!=null)foreach(var path in RoseDistrict.Lines)Lane(path,Honey);
            }
            if(Area.press!=null||Area.keel!=null){
                void Branch(Vector3[] lobes){
                    for(int k=1;k<lobes.Length;k++)MapPath(square,P(lobes[k-1]),P(lobes[k]),road,Aqua,mini);
                }
                if(Area.press!=null){Branch(WindPress.Walk);Branch(WindPress.Pipe);Branch(WindPress.Side);}
                else Branch(KeelGauge.Walk);
            }
            if(!HasPoint||!guideValid||guideArea!=Area||guideGoal!=(raceOn?Checkpoint:mark))return;
            Vector2 last=P(pos);
            int end=mini?Min(guideLine.Count,guideIndex+128):guideLine.Count;
            for(int i=guideIndex;i<end;i++){
                var b=P(guideLine[i]);
                if(i+1<guideLine.Count&&(b-last).sqrMagnitude<16)continue;
                MapPath(square,last,b,mini?2.75f:4,Salmon,mini);last=b;
            }
            if(end==guideLine.Count)MapPath(square,last,P(raceOn?Checkpoint:mark),mini?2.75f:4,Salmon,mini);
        }
        // Follow the lower flight on foot. The separate high lip is a launch,
        // not a continuous path. The inspection shortcut depends on the save.
        static readonly Vector3[] ridgeWalk={Ridge.Start,Ridge.Fork,new Vector3(-91.5f,0,-11),
            new Vector3(-91.5f,0,-45),new Vector3(-96,0,-45),new Vector3(-96,0,-62),
            new Vector3(-40,0,-62),new Vector3(-40.45f,0,-55.8f)};
        static readonly Vector3[] inspectionWalk={new Vector3(-91.5f,0,-33),new Vector3(-83,0,-33),new Vector3(-83,0,-62)};
    }
}
