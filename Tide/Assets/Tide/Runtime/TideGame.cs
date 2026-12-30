using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;
using Card=Milk.Tide.TideRoster.Card;

namespace Milk.Tide
{
    [DefaultExecutionOrder(100)]
    public sealed partial class TideGame : MonoBehaviour
    {
        enum Page { Title, Play, Party, Map, Settings, Glass, Photo, Down, Memo, Meter }
        const float Step=1f/60f;
        static readonly string[] Region={"回响谷","纸风群岛","倒花城","无钟海"};
        static readonly string[] Portal={"纸门","花门","鲸门"};
        static readonly string[] Subregion={"晾潮埠","七岛风线","双层水街","鲸背湾"};
        static readonly string[] Icons={"home","bird","flower","whale"};
        static readonly Vector3 Up=Vector3.up;
        sealed class Field
        {
            public Shore zone;
            public GameObject root;
            public TideLayout layout;
            public TideCast cast;
            public TideBeacon beacon;
            public TideChart chart;
            public Ridge readyRidge;
            public readonly List<Foe> foes=new List<Foe>();
            public readonly List<Vector3> stars=new List<Vector3>();
            public Vector3 lens;
            public string lensName;
            public int number => (int)zone;
            public readonly bool reused;
            public Field(Shore z,TideLayout garden=null)
            {
                zone=z;root=new GameObject("岸 · "+Region[(int)z]);
                // Seeded scenery and unoccupied noncombat models may return.
                // The encounter, ride and interaction logic is new on each visit.
                if(z==Shore.Pier)layout=new TideLayout(z,root.transform);
                else if(garden!=null&&garden.zone==z&&garden.root){
                    reused=true;layout=garden;
                    garden.root.SetParent(root.transform,false);
                    garden.root.gameObject.SetActive(true);
                }else{
                    var child=new GameObject("景物 · "+Region[(int)z]).transform;
                    child.SetParent(root.transform,false);
                    layout=new TideLayout(z,child);
                }
            }
            public IEnumerator Draw()
            {
                if(!reused){
                    foreach(var part in TideFields.Draw(layout))yield return null;
                }
                cast=root.AddComponent<TideCast>();
                beacon=root.AddComponent<TideBeacon>();
                beacon.Set(layout);
                if(reused)yield break;
                foreach(var v in layout.views){
                    TideVista.Place(layout.root,v.id,v.pos,v.width,v.yaw);
                    yield return null;
                }
            }
        }
        TideRoster roster;
        TideBook book;
        TideSound sound;
        TideSky sky;
        TideFx fx;
        Camera cam;
        Light sun;
        Page page,underPage;
        Field field,hub,arriving;
        // At most one inactive garden, never the previous simulation. Evict
        // before building a different shore, on system pressure or on pause.
        TideLayout lastGarden;
        bool releaseOnExit;
        void ReleaseGarden()
        {
            if(lastGarden!=null&&lastGarden.root)Destroy(lastGarden.root.gameObject);
            lastGarden=null;
        }
        void MemoryWarning()
        {
            ReleaseGarden();
            if(Inside)releaseOnExit=true;
        }
        Field BeginShore(Shore shore)
        {
            releaseOnExit=false;
            if(lastGarden?.zone!=shore)ReleaseGarden();
            var next=new Field(shore,lastGarden);
            lastGarden=null;
            return next;
        }
        void EndShore(Field prior)
        {
            if(prior==null||prior==hub)return;
            if(!releaseOnExit&&!loading&&prior.zone!=Shore.Pier&&prior.layout?.root){
                var scenery=prior.layout.root;
                scenery.gameObject.SetActive(false);
                prior.cast.ParkModels(prior.layout);
                scenery.SetParent(null,false);
                ReleaseGarden();
                lastGarden=prior.layout;
            }
            Discard(prior);
        }
        readonly TideChart[] charts=new TideChart[4];
        TideLayout Area=>field.layout;
        int Zone=>field.number;
        int journey=1,gate=-1;
        bool loading,saveAllowed,enabledAudio,reduced,smallEffects,west,northUp,changed,keysReady;
        string fault="",notice="",banner="",lastArea="";
        float delayNote,delayBanner,fade,clock,debt,worldTime,autosave,nativeSkip,loadAmount;
        float music=.60f,volume=.83f,ambience=.4f,calls=.8f,lookSpeed=1;
        int frameCap=60;
        Coroutine task;
        Transform pivot;
        Vector3 pos;
        float yaw;
        GameObject body;
        TidePose pose;
        int current=-1;
        Card Hero=>roster.cards[current];
        readonly Dictionary<int,(GameObject model,TidePose motion)> bodies=new Dictionary<int,(GameObject,TidePose)>();
        bool Inside=>gate>=0;
        static float Ease(float speed,float dt)=>1-Exp(-speed*dt);
        static float Heading(Vector3 v)=>Atan2(v.x,v.z)*Rad2Deg;
        static Vector3 Ahead(float degrees)=>Quaternion.Euler(0,degrees,0)*Vector3.forward;
        static Vector3 Flat(Vector3 v)=>new Vector3(v.x,0,v.z);
        static float Range(Vector3 a,Vector3 b)=>Flat(b-a).magnitude;
        static GameObject Child(string label,Transform parent)
        {
            var obj=new GameObject(label);obj.transform.SetParent(parent,false);return obj;
        }

        void Awake()
        {
            useGUILayout=false;
            Application.runInBackground=false;
            ApplyPacing();
            Screen.sleepTimeout=SleepTimeout.NeverSleep;
            Input.simulateMouseWithTouches=false;
            QualitySettings.skinWeights=SkinWeights.Unlimited;
            QualitySettings.vSyncCount=0;
            QualitySettings.pixelLightCount=1;
            QualitySettings.shadowDistance=30;
            QualitySettings.shadowCascades=0;
            QualitySettings.shadows=ShadowQuality.HardOnly;
            QualitySettings.anisotropicFiltering=AnisotropicFiltering.Enable;
            cam=Child("旅途",transform).AddComponent<Camera>();
            cam.gameObject.tag="MainCamera";cam.gameObject.AddComponent<AudioListener>();
            cam.nearClipPlane=.07f;cam.farClipPlane=380;cam.fieldOfView=48;
            cam.allowHDR=false;cam.allowMSAA=true;cam.renderingPath=RenderingPath.Forward;
            sun=Child("晨光",transform).AddComponent<Light>();
            sun.type=LightType.Directional;sun.shadowStrength=.52f;sun.shadowBias=.035f;sun.shadowNormalBias=.28f;
            sky=gameObject.AddComponent<TideSky>();fx=gameObject.AddComponent<TideFx>();
            sound=gameObject.AddComponent<TideSound>();
            pivot=Child("此刻",transform).transform;
            roster=TideRoster.Read();
            InitHud();
            string url=Application.absoluteURL??"";
            int chosen=1;
#if UNITY_EDITOR
            if(!Checking)
#endif
            chosen=PlayerPrefs.GetInt("Milk.Harbor.last",1);
            bool returned=false;
            string path=url.Split('#')[0];int q=path.IndexOf('?');bool slotSeen=false,roadSeen=false;
            if(q>=0)foreach(string item in path.Substring(q+1).Split('&')){
                string param=Uri.UnescapeDataString(item);
                if(!slotSeen&&param.StartsWith("journey=")){
                    slotSeen=true;
                    if(int.TryParse(param.Substring(8),out int n)&&n>=1&&n<=3)chosen=n;
                }
                if(!roadSeen&&param.StartsWith("road=")){roadSeen=true;returned=param=="road=west";}
            }
#if UNITY_ANDROID && !UNITY_EDITOR
            int oldSlot=OldJourney();
            if(oldSlot>0){chosen=oldSlot;returned=true;}
#endif
#if UNITY_EDITOR
            if(!Checking)
#endif
            ReadOptions();
            SelectJourney(Clamp(chosen,1,3));
            if(returned){page=Page.Play;west=true;}
            else page=Page.Title;
            loading=true;
        }

        void Start()
        {
            ApplyOptions();
            InitFrameMeasure();
            Application.lowMemory+=MemoryWarning;
            nativeSkip=.15f;
            MeasureJourney("boot");task=StartCoroutine(Arrive(Shore.Pier));
#if UNITY_EDITOR
            if(Checking)StartCoroutine(Survey());
#endif
        }

        void ReadOptions()
        {
            const string k="Milk.Harbor.";
            music=Clamp01(PlayerPrefs.GetFloat(k+"music",music));
            volume=Clamp01(PlayerPrefs.GetFloat(k+"sounds",volume));
            ambience=Clamp01(PlayerPrefs.GetFloat(k+"ambience",volume<=0f?0f:ambience));
            calls=Clamp01(PlayerPrefs.GetFloat(k+"calls",volume<=0f?0f:calls));
            lookSpeed=Clamp(PlayerPrefs.GetFloat(k+"camera",lookSpeed),.5f,2f);
            reduced=PlayerPrefs.GetInt(k+"calm",0)!=0;
            smallEffects=PlayerPrefs.GetInt(k+"low",0)!=0;
            northUp=PlayerPrefs.GetInt(k+"north",0)!=0;
            int target=PlayerPrefs.GetInt(k+"fps",60);frameCap=target==30||target==120?target:60;
        }
        void ApplyOptions()
        {
            sound.Volumes(music,volume,ambience,calls);
            QualitySettings.antiAliasing=smallEffects?0:2;
            QualitySettings.shadowResolution=smallEffects?ShadowResolution.Low:ShadowResolution.Medium;
            sun.shadows=smallEffects?LightShadows.None:LightShadows.Hard;
            TideArt.ReduceMotion(reduced||smallEffects);
            ApplyPacing();
        }
        // Let the browser synchronize with the display. A positive rate uses
        // browser timers which introduce extra delay on a busy WebGL thread.
        string FrameLabel {
            get {
#if UNITY_WEBGL && !UNITY_EDITOR
                return frameCap==30?"目标帧率  ·  30":"帧率  ·  跟随屏幕";
#else
                return frameCap==120?"120 帧  ·  试验":"目标帧率  ·  "+frameCap;
#endif
            }
        }
        void ApplyPacing()
        {
#if UNITY_WEBGL && !UNITY_EDITOR
            frameCap=frameCap==30?30:60;
            Application.targetFrameRate=frameCap==30?30:-1;
#else
            Application.targetFrameRate=frameCap;
#endif
        }
        void CycleFrames()
        {
#if UNITY_WEBGL && !UNITY_EDITOR
            frameCap=frameCap==30?60:30;
#else
            frameCap=frameCap==30?60:frameCap==60?120:30;
#endif
            ApplyPacing();
        }
#if UNITY_WEBGL && !UNITY_EDITOR
        [System.Runtime.InteropServices.DllImport("__Internal")] static extern int TideCanWrite();
        static bool WriteAccess=>TideCanWrite()==1;
#else
        static bool WriteAccess=>true;
#endif
        void WriteOptions()
        {
            if(!WriteAccess)return;
#if UNITY_EDITOR
            if(Checking)return;
#endif
            const string k="Milk.Harbor.";
            try{
                PlayerPrefs.SetFloat(k+"music",music);PlayerPrefs.SetFloat(k+"sounds",volume);
                PlayerPrefs.SetFloat(k+"ambience",ambience);PlayerPrefs.SetFloat(k+"calls",calls);
                PlayerPrefs.SetFloat(k+"camera",lookSpeed);PlayerPrefs.SetInt(k+"calm",reduced?1:0);
                PlayerPrefs.SetInt(k+"low",smallEffects?1:0);PlayerPrefs.SetInt(k+"north",northUp?1:0);
                PlayerPrefs.SetInt(k+"fps",frameCap);PlayerPrefs.Save();
            }catch(Exception){Note("设置暂时保留到本次离开");}
        }
#if UNITY_EDITOR
        ITideShelf qaShelf;
#endif
        void SelectJourney(int n)
        {
            LeaveHearth();ResetWorkshop();oldPartyPreviewUntil=0;journey=n;tracked=false;pin="";
#if UNITY_EDITOR
            if(Checking){if(qaShelf==null){saveAllowed=true;book=new TideBook();}else saveAllowed=TideBook.Open(qaShelf,n,out book);}
            else
#endif
            saveAllowed=TideBook.Open(n,out book)&&WriteAccess;
            changed=false;FreshParty();
            if(field!=null){
                Equip(book.active,true);
                Trim(false);
                ShowShells();if(Zone==0){RidgeLand();WorkshopLand();}
            }
        }
        void Remember(){changed=true;autosave=1.05f;}
        bool WriteJourney()
        {
#if UNITY_EDITOR
            if(Checking)return qaShelf==null||book.Store(qaShelf,journey);
#endif
            return book.Store(journey);
        }
        bool Save()
        {
            if(!changed)return true;
            if(discardPrompt&&page==Page.Settings)return false;
            // A borrowed trial body never changes the saved leader.
            int live=book.active;
            bool ok=false;
            try{
                if(TrialSeat>=0)book.active=TrialSeat;
                ok=saveAllowed&&WriteAccess&&WriteJourney();
            }finally{book.active=live;}
            if(!ok){
                Note("记录暂时无法写入，收集仍保留在本次游玩中",4);
                autosave=12;return false;
            }
            changed=false;return true;
        }
        void Note(string text,float time=2.6f){notice=text;delayNote=time;}
        void Announce(string text,float time=2.7f){banner=text;delayBanner=time;}
        void MusicOn()
        {
            if(enabledAudio)return;
            enabledAudio=true;sound.StartMusic();sound.LandMusic(district);
        }
        void KeepSlot()
        {
            if(!WriteAccess)return;
#if UNITY_EDITOR
            if(Checking)return;
#endif
            try{
                PlayerPrefs.SetInt("Milk.Harbor.last",journey);
                PlayerPrefs.Save();
#if UNITY_WEBGL && !UNITY_EDITOR
                TideRememberJourney(journey);
#endif
            }catch(Exception){Note("本次旅程编号未能写入，请留意下次选档");}
        }
        void Begin()
        {
            if(loading||field==null)return;
            MusicOn();page=Page.Play;Guard();fade=.38f;KeepSlot();
            ResetPlace(SavedSpot(Area),Area.yaw);RestoreGuide();nextSearch=0;ScanValley();sound.LandMusic(district);
            if(!WriteAccess)Note("本页只读。请关闭其他游戏页，用新版浏览器重新打开后再存档",7);
            else if(!saveAllowed)Note("这本手记暂时打不开。本次试游不会覆盖它",5);
            else if((book.practice&1)==0&&!tracked&&Range(pos,TableCenter)<15)Note("红屋的窗扇总往下滑。沿纸燕去扣好窗销吧",5.1f);
            Announce(Region[Zone]+"  ·  "+LocalName);
            sound.Cue("discover");
        }
        IEnumerator Arrive(Shore shore)
        {
            loadAmount=.04f;
            yield return null;
            yield return null;
            // The loader can be stopped on any frame, including while resident prefabs load.
            bool fail=false;
            try{
                arriving=BeginShore(shore);
                if(field!=null)field.root.SetActive(false);
            }catch(Exception e){Debug.LogException(e);fail=true;}
            if(fail){FailTravel();yield break;}
            var drawingWorld=arriving.Draw();
            double slice=Time.realtimeSinceStartupAsDouble;
            while(true){
                bool more=false;
                try{more=drawingWorld.MoveNext();}catch(Exception e){Debug.LogException(e);fail=true;}
                if(fail){FailTravel();yield break;}
                if(!more)break;
                if(Time.realtimeSinceStartupAsDouble-slice>.0055){
                    loadAmount=Lerp(loadAmount,.33f,.26f);
                    yield return null;
                    slice=Time.realtimeSinceStartupAsDouble;
                }
            }
            yield return null;loadAmount=.34f;
            IEnumerator load=arriving.cast.Load(arriving.layout);
            slice=Time.realtimeSinceStartupAsDouble;
            while(true){
                bool more=false;
                try{more=load.MoveNext();}catch(Exception e){Debug.LogException(e);fail=true;}
                if(fail){FailTravel();yield break;}
                if(!more)break;
                loadAmount=Lerp(.34f,.88f,arriving.cast.PreparedCount/(float)Max(1,arriving.layout.spots.Count));
                if(Time.realtimeSinceStartupAsDouble-slice>=.0042){
                    yield return null;
                    slice=Time.realtimeSinceStartupAsDouble;
                }
            }
            if(Time.realtimeSinceStartupAsDouble-slice>.0025)yield return null;
            try{
                PrepareSpots(arriving);
                Physics.SyncTransforms();
                RegisterFoes(arriving);
                loadAmount=.92f;
                Equip(book.active,true);
            }catch(Exception e){Debug.LogException(e);fail=true;}
            if(fail){FailTravel();yield break;}
            yield return null;
            // Stream only the other three seats before the first fight.
            // Loading a prefab and building the motion solver on the first
            // attack made the initial switch interrupt both the cue and frame.
            for(int i=0;i<4;i++){
                int id=book.party[i];if(bodies.ContainsKey(id))continue;
                try{
                    var prepared=PrepareBody(id);
                    if(shore==Shore.Pier)WarmCostume(prepared.model);
                }
                catch(Exception e){Debug.LogException(e);fail=true;}
                if(fail){FailTravel();yield break;}
                loadAmount=.93f+i*.014f;
                yield return null;
            }
            var chart=charts[(int)shore];
            if(chart==null||!chart.paper){
                chart=new TideChart();
                var owner=(hub??arriving).root.GetComponent<TideArtLease>();
                var steps=chart.Build(arriving.layout,owner);
                slice=Time.realtimeSinceStartupAsDouble;
                while(true){
                    bool more=false;
                    try{more=steps.MoveNext();}
                    catch(Exception e){Debug.LogException(e);fail=true;}
                    if(fail){FailTravel();yield break;}
                    if(!more)break;
                    if(Time.realtimeSinceStartupAsDouble-slice>.0055){
                        yield return null;
                        slice=Time.realtimeSinceStartupAsDouble;
                    }
                }
                charts[(int)shore]=chart;
            }
            arriving.chart=chart;
            // Keep the scene private until the ledges, railings and
            // inspection decks are ready. Cancelling disposes their field.
            if(shore==Shore.Pier&&arriving.layout.valley){
                if(Time.realtimeSinceStartupAsDouble-slice>.003)yield return null;
                slice=Time.realtimeSinceStartupAsDouble;
                IEnumerator terrace=null;
                try{
                    arriving.readyRidge=new Ridge(arriving.layout);
                    terrace=arriving.readyRidge.Build().GetEnumerator();
                }catch(Exception e){Debug.LogException(e);fail=true;}
                if(fail){FailTravel();yield break;}
                while(true){
                    bool more=false;
                    try{more=terrace.MoveNext();}
                    catch(Exception e){Debug.LogException(e);fail=true;}
                    if(fail){FailTravel();yield break;}
                    if(!more)break;
                    if(Time.realtimeSinceStartupAsDouble-slice>.0055){
                        loadAmount=Lerp(loadAmount,.994f,.24f);
                        yield return null;
                        slice=Time.realtimeSinceStartupAsDouble;
                    }
                }
                if(Time.realtimeSinceStartupAsDouble-slice>.0025)yield return null;
            }
            var next=arriving;task=null;
            bool homecoming=west;
            try{
                Land(next,homecoming?ReturnSpot(next.layout):next.layout.spawn,next.layout.yaw);
            }catch(Exception e){Debug.LogException(e);field=hub;FailTravel();yield break;}
            arriving=null;west=false;
            if(next.zone==Shore.Pier)hub=next;
            if(homecoming){
                RestoreGuide();ScanValley();KeepSlot();
#if UNITY_WEBGL && !UNITY_EDITOR
                TideConsumeRoad();
#endif
            }
            if(page!=Page.Title)Announce(Region[Zone]+"  ·  "+LocalName);
        }
        void FailTravel()
        {
            MeasureArrival("failed");
            task=null;
            if(hub!=null){ReturnHome();Note("路上起雾了，已退回原门外");}
            else {Discard(arriving);arriving=null;west=false;page=Page.Title;loading=false;Guard();fault="回响谷加载失败，点此重试";}
        }
        static void Discard(Field old)
        {
            if(old?.root){old.root.SetActive(false);Destroy(old.root);}
        }
        void Land(Field next,Vector3 spot,float face)
        {
            field=next;
            next.root.SetActive(true);pivot.gameObject.SetActive(true);
            if(Area.valley)Area.valley.BindView(cam,pivot);
            Physics.SyncTransforms();
            sky.Set(Area,cam,sun);sound.Enter(Area.zone);
            fade=.43f;loading=false;loadAmount=1;lastArea="";UpdateSceneCover();
            district=null;ClearEffects();ResetPlace(spot,face);ResetTrail();ShowShells();Guard();
            if(Zone==0){RidgeLand();WorkshopLand();HearthLand();}
            Area.petals?.Reset();Area.rose?.Reset();Area.press?.Reset();Area.keel?.Reset();
            TrialLand();
            nextSearch=0;
            if(page!=Page.Title){
                ScanValley();
                sound.LandMusic(district);
            }
            if(page==Page.Title){yaw=lastYaw=180;camYaw=0;camPitch=6;boom=3.24f;}
            renderClock=0;
            MeasureArrival("ready");
            Debug.Log("TIDE shore "+Area.zone+" x="+spot.x+" z="+spot.z+" slot="+journey);
            if(frameTimes!=null)Debug.Log("TIDE SAIL "+Area.zone+" batch="+field.cast.SailCount);
        }
        void Through(int i)
        {
            if(Inside||loading||field!=hub||i<0||i>2||page!=Page.Play)return;
            if(saveAllowed&&(!RecordHome(i)||!Save())){
                // Remain on the approach side, so a deliberate second crossing
                // can retry after the player fixes storage or frees space.
                var stand=GateLanding(i);ResetPlace(stand,Area.yaw);Guard();
                Note("门外落脚点还没存好，留在这里。检查存储后再穿门",4);
                return;
            }
            LeaveHearth();ResetWorkshop();oldPartyPreviewUntil=0;gate=i;loading=true;Guard();ClearEffects();delayNote=delayBanner=0;
            if(!saveAllowed)Note("只读试游，成绩只留在本次游戏中",3.4f);
            sound.Cue("portal");pivot.gameObject.SetActive(false);
            MeasureJourney(Portal[i]);task=StartCoroutine(Arrive((Shore)(i+1)));
        }
        void ReturnHome()
        {
            if(!Inside||hub==null)return;
            MeasureJourney("gate-"+gate+"-exit");
            int index=gate;TrialLeave();gate=-1;
            if(task!=null){StopCoroutine(task);task=null;}
            if(page==Page.Settings)WriteOptions();
            if(page==Page.Down)FreshParty();
            CloseStudio(false);
            Discard(arriving);arriving=null;
            EndShore(field);
            page=Page.Play;Time.timeScale=1;delayNote=0;showControls=false;
            hub.root.SetActive(true);Physics.SyncTransforms();
            Land(hub,GateLanding(index),180);
            RestoreGuide();RecordHome();Save();
            sound.Cue("leave");Announce("晾潮埠  ·  "+Portal[index]+"外",1.9f);
            Resources.UnloadUnusedAssets();
        }
        (GameObject model,TidePose motion) PrepareBody(int who)
        {
            if(bodies.TryGetValue(who,out var existing))return existing;
            var card=roster.cards[who];
            var prefab=Resources.Load<GameObject>("Actors/"+card.id);
            if(!prefab)throw new MissingReferenceException(card.id);
            var instance=Instantiate(prefab,pivot,false);
            try{
                instance.transform.localScale=Vector3.one*card.scale;
                var rig=new TidePose(instance,card.id);
                instance.SetActive(false);
                bodies.Add(who,(instance,rig));
                return (instance,rig);
            }catch{
                instance.SetActive(false);Destroy(instance);throw;
            }
        }
        // An inactive prefab has not submitted its meshes or textures yet.
        // Draw the other three seats while the journey cover is still up.
        // This camera never presents, posts audio or changes the main view.
        void WarmCostume(GameObject model)
        {
            if(!model || model.activeSelf || !pivot.gameObject.activeInHierarchy ||
               SystemInfo.graphicsDeviceType==UnityEngine.Rendering.GraphicsDeviceType.Null)return;
            var renderers=model.GetComponentsInChildren<Renderer>(true);
            if(renderers.Length==0)return;
            var saved=new Dictionary<GameObject,int>();
            var prior=RenderTexture.active;
            Camera lens=null;RenderTexture target=null;
            try{
                const int warmLayer=30;
                foreach(var r in renderers){
                    if(!r||!r.enabled||saved.ContainsKey(r.gameObject))continue;
                    saved.Add(r.gameObject,r.gameObject.layer);
                    r.gameObject.layer=warmLayer;
                }
                model.SetActive(true);
                lens=Child("Costume warm up",transform).AddComponent<Camera>();
                lens.enabled=false;lens.allowHDR=false;lens.allowMSAA=false;
                lens.renderingPath=RenderingPath.Forward;lens.clearFlags=CameraClearFlags.SolidColor;
                lens.nearClipPlane=.12f;lens.farClipPlane=10;lens.cullingMask=1<<warmLayer;
                lens.useOcclusionCulling=false;
                lens.transform.SetPositionAndRotation(model.transform.position+Up*1.1f+Vector3.forward*3.2f,
                    Quaternion.Euler(0,180,0));
                target=RenderTexture.GetTemporary(32,32,16,RenderTextureFormat.ARGB32);
                lens.targetTexture=target;
                lens.Render();
            }catch(Exception e){
                // On a driver without an off-screen target, use ordinary first draw.
                Debug.LogWarning("TIDE first draw deferred "+e.GetType().Name);
            }finally{
                model.SetActive(false);
                foreach(var x in saved)if(x.Key)x.Key.layer=x.Value;
                if(lens){lens.targetTexture=null;Destroy(lens.gameObject);}
                RenderTexture.active=prior;
                if(target)RenderTexture.ReleaseTemporary(target);
            }
        }
        void Equip(int seat,bool force=false)
        {
            if(seat<0||seat>=4)return;
            int who=book.party[seat];
            if(!force&&current==who)return;
            var entry=PrepareBody(who);
            if(body)body.SetActive(false);
            current=who;book.active=seat;body=entry.model;pose=entry.motion;
            body.SetActive(true);pose.Snap();
            fx.EndStrike();fx.Ward(wardId??Hero.id,body.transform,ward>0?wardTime:0);
            if(!force){
                sound.Cue("swap");field.beacon.Pulse(pos+Up*.53f,Hero.Tint,.96f);
                if(!TrialActive)Remember();
            }
        }
        void Trim(bool unload=true)
        {
            var drop=new List<int>();
            foreach(var pair in bodies)if(Array.IndexOf(book.party,pair.Key)<0)drop.Add(pair.Key);
            foreach(int i in drop){Destroy(bodies[i].model);bodies.Remove(i);}
            if(unload&&(drop.Count>0||previewCacheDirty))Resources.UnloadUnusedAssets();
            previewCacheDirty=false;
        }

        float renderClock;
        void Update()
        {
#if UNITY_EDITOR
            if(Checking)return;
#endif
#if UNITY_ANDROID && !UNITY_EDITOR
            if(stalls32!=null && stalls32.Active)stalls32.Begin();
#endif
            PlayFrame(Clamp(Time.unscaledDeltaTime,0,.1f),true);
#if UNITY_ANDROID && !UNITY_EDITOR
            if(stalls32!=null && stalls32.Active)stalls32.Finish();
#endif
        }
        void PlayFrame(float dt,bool humanInput)
        {
            clock+=dt;fade=Max(0,fade-dt);delayNote-=dt;delayBanner-=dt;nativeSkip-=dt;
            if((positionDelay-=dt)<=0){positionDelay=4;RecordHome();}
            if(changed&&(autosave-=dt)<=0)Save();
            if(humanInput)CollectInput(dt);
            if(west&&field!=null&&!loading&&nativeSkip<=0)BackFromWest();
            if(loading||field==null||west)return;
            if(page==Page.Play){
                debt+=dt;
                while(debt+.0000001f>=Step){
                    if(humanInput)cameraIdle+=Step;
                    debt-=Step;previousPos=pos;previousYaw=yaw;StepWorld(Step);ClearTaps();
                    if(page!=Page.Play||loading||west)break;
                    AdvanceOrbit(Step);
                }
            }else if(page==Page.Title){field.cast.Tick(dt,pos,reduced);}
            if(loading||west)return;
            bool live=page==Page.Play;
            float play=live?dt:0;
            if(!live)debt=0;
            if(page==Page.Party||page==Page.Glass)StudioTick(dt);
            else {
                if(live||page==Page.Title||page==Page.Photo)RenderPose(page==Page.Photo?0:dt);
                FollowCamera(dt,live);
                sky.Tick(live||page==Page.Title?dt:0,reduced||smallEffects);
                RenderFight(play);
                field.beacon.Tick(play,cam,pos,reduced||smallEffects);
                fx.Tick(play,cam,reduced||smallEffects);
            }
            bool fighting=InBattle||TrainingBattle||TrialCombat;
            int ear=-1;float hint=0;
            if(live&&!Inside&&!fighting&&district=="晾潮埠"){
                for(int i=0;i<TideLayout.Gates.Length;i++){
                    float r2=(pos-TideLayout.Gates[i]).sqrMagnitude;
                    if(r2>=121)continue;
                    ear=i;hint=InverseLerp(11,2.8f,Sqrt(r2));break;
                }
            }
            sound.Approach(ear,hint);
            sound.Footing(valleySoil,inShallows);
            sound.Boss(HasBossEncounter());
            sound.Tick(dt,pace,grounded&&live&&!field.cast.Riding&&!HearthOpen&&!vaulting,fighting,!live,district);
            CountFrames(dt);
        }
        void StepWorld(float dt)
        {
            if(window!=null)window.logicSteps++;
            worldTime+=dt;
            bool on=field.cast.Riding;
            field.cast.Tick(dt,pos,reduced);
            if(on||field.cast.Riding){
                RideTick(dt,on);TickWade(dt);
                TickFight(dt,false);
                return;
            }
            if(Zone==0&&HearthStep(dt))return;
            if(Zone==0&&AdvanceVault(dt))return;
            if(webbing&&Zone==0)controlLock=.12f;
            PrimeEvade();
            TickFight(dt,true);
            if(page!=Page.Play)return;
            Drive(dt);
            if(loading||west)return;
            TickWade(dt);
            if(wadeStep)sound.SplashFoot(pace);
            if(Zone==0){RidgeTick(dt);WorkshopTick(dt);if(page!=Page.Play||vaulting)return;}
            // A nearby rehearsal sign can consume this step before Explore.
            linger=Max(0,linger-dt);
            if(TrialStep(dt))return;
            if(Zone==2){PetalStep(dt);RoseTick(dt);}
            else if(Zone==1||Zone==3)CloudStep(dt);
            Explore(dt);
        }
        bool HasBossEncounter()
        {
            if(field==null||page!=Page.Play||loading||west)return false;
            foreach(var foe in field.foes)
                if(foe.boss&&foe.engaged&&foe.hp>0&&foe.mind!=Mind.Yield)return true;
            return false;
        }
        bool returnAfterPause;
        void OnApplicationPause(bool paused)
        {
            if(paused){runningMinute?.Suspend();MemoryWarning();if(page==Page.Settings)WriteOptions();Guard();RecordHome();Save();
#if UNITY_ANDROID || UNITY_EDITOR
                returnAfterPause=Inside&&hub!=null;
#endif
            }
            else if(returnAfterPause){returnAfterPause=false;if(Inside&&hub!=null){ReturnHome();Note("旅程恢复，已在原门外落脚");}}
            else if(west&&field!=null&&!loading)BackFromWest();
        }
        void OnApplicationFocus(bool active)
        {
            if(!active){runningMinute?.Suspend();Guard();RecordHome();Save();}
        }
        void OnApplicationQuit(){EndFrameWindow("quit");if(page==Page.Settings)WriteOptions();RecordHome();Save();}
        void OnDestroy(){Application.lowMemory-=MemoryWarning;ReleaseGarden();ClearWade();Shader.SetGlobalFloat(PreviewSeconds,0);DisposeHud();}
    }
}
