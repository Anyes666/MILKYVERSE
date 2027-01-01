using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        public const string ProductTitle="风起千屿";
        static readonly Color Night=new Color32(12,42,58,255),Ink=new Color32(19,66,80,255),
            Mist=new Color32(210,237,236,255),Milk=new Color32(255,251,234,255),Honey=new Color32(255,218,135,255),
            Aqua=new Color32(113,245,218,255),Salmon=new Color32(255,138,101,255),Snow=Color.white;
        static Color Alpha(Color c,float alpha){c.a=Clamp01(alpha);return c;}
        static Color Dark(float alpha)=>Alpha(Night,alpha);
        float scale,offsetX,offsetY,W,H,hintWidth;
        float frames,seconds,lastFps,frameMs,maxFrame;
        float uiDensity=1;
        int densityWidth,densityHeight;
        float exitHeight=>Max(63,49*uiDensity/scale);
        float exitWidth=>Max(184,exitHeight*1.66f);
        float exitEdge=>22+exitWidth;
        float exitY=>Max(1,50.5f-exitHeight*.5f);
        float trayStep=>Inside?Max(0,exitY+exitHeight-92):0;
#if UNITY_WEBGL && !UNITY_EDITOR
        [System.Runtime.InteropServices.DllImport("__Internal")]static extern float TideCanvasDensity();
#endif
        void RefreshDensity()
        {
            if(densityWidth==UiW&&densityHeight==UiH)return;
            densityWidth=UiW;densityHeight=UiH;uiDensity=1;
#if UNITY_WEBGL && !UNITY_EDITOR
            uiDensity=Max(1,TideCanvasDensity());
#elif UNITY_ANDROID && !UNITY_EDITOR
            uiDensity=Max(1,Screen.dpi/160f);
            try{
                using var unity=new AndroidJavaClass("com.unity3d.player.UnityPlayer");
                using var activity=unity.GetStatic<AndroidJavaObject>("currentActivity");
                using var resources=activity.Call<AndroidJavaObject>("getResources");
                using var dm=resources.Call<AndroidJavaObject>("getDisplayMetrics");
                uiDensity=Max(1,dm.Get<float>("density"));
            }catch(System.Exception){/* Screen.dpi is the fallback on old Android shells. */}
#endif
        }
        bool showStats;
        string displayStats;
        (int rate,int ms,int width,int height,int x,int y,int z) lastDisplay;
        string FrameDisplay()
        {
            var key=(RoundToInt(lastFps),RoundToInt(frameMs),UiW,UiH,
                RoundToInt(pos.x*10),RoundToInt(pos.y*10),RoundToInt(pos.z*10));
            if(displayStats!=null&&lastDisplay.Equals(key))return displayStats;
            lastDisplay=key;
            displayStats=lastDisplay.rate+" FPS   "+lastDisplay.ms+" ms   "+lastDisplay.width+" × "+lastDisplay.height+
                "    "+pos.x.ToString("0.0")+"   "+pos.y.ToString("0.0")+"   "+pos.z.ToString("0.0");
            return displayStats;
        }
        readonly Dictionary<string,Texture2D> pictures=new Dictionary<string,Texture2D>();
        readonly Dictionary<int,GUIStyle> faces=new Dictionary<int,GUIStyle>();
        Texture2D shadeLeft,shadeRight,shadeDown,shadeUp,hudBoard;
        readonly Dictionary<string,Rect> boardRects=new Dictionary<string,Rect>(64);
        void ReadBoard()
        {
            var layout=Resources.Load<TextAsset>("HudArt/BoardLayout");
            var tex=Resources.Load<Texture2D>("HudArt/Board");
            if(!layout||!tex||tex.width!=2048||tex.height!=2048)return;
            foreach(string row in layout.text.Split('\n')){
                if(row.Length==0)continue;
                var parts=row.Split(' ');
                if(parts.Length!=5||!int.TryParse(parts[1],out int x)||!int.TryParse(parts[2],out int y)||
                   !int.TryParse(parts[3],out int w)||!int.TryParse(parts[4],out int h)||
                   x<0||y<0||w<=0||h<=0||w>2048-x||h>2048-y||boardRects.ContainsKey(parts[0])){
                    boardRects.Clear();
                    return;
                }
                boardRects.Add(parts[0],new Rect(x/2048f,y/2048f,w/2048f,h/2048f));
            }
            hudBoard=tex;
        }
        Texture2D Icon(string name,out Rect uv)
        {
            if(drawing!=null&&hudBoard&&boardRects.TryGetValue(name,out uv))return hudBoard;
            uv=default;
            return Tex(name);
        }
        Font handwriting;
        TideHudBatch playBatch, drawing;

        void CountFrames(float dt)
        {
            seconds+=Time.unscaledDeltaTime;frames++;maxFrame=Max(maxFrame,Time.unscaledDeltaTime);
            if(seconds>=1){
                lastFps=frames/seconds;frameMs=maxFrame*1000;frames=seconds=maxFrame=0;
                if(showStats&&page==Page.Play&&field!=null&&!loading){
                    Debug.LogFormat(LogType.Log,LogOption.NoStacktrace,null,"{0}",
                        System.FormattableString.Invariant($"TIDE meter {Area.zone} x={pos.x:F2} z={pos.z:F2} yaw={camYaw:F1} fps={lastFps:F1} maxMs={frameMs:F1} actor={current}"));
                    if(TrialActive&&frameTimes!=null){
                        // This is the same interaction caption shown above the button.
                        Debug.LogFormat(LogType.Log,LogOption.NoStacktrace,null,"TIDE PROMPT {0} | {1} | {2}",TrialTitle,goName,TrialGuide);
                    }
                }
            }
        }
        int UiW=>inspectBatch&&cam&&cam.targetTexture?cam.targetTexture.width:Screen.width;
        int UiH=>inspectBatch&&cam&&cam.targetTexture?cam.targetTexture.height:Screen.height;
        void UpdateMetrics()
        {
            RefreshDensity();
            Rect inset=inspectBatch&&cam&&cam.targetTexture?new Rect(0,0,UiW,UiH):Screen.safeArea;
            if(inset.width<8||inset.height<8)inset=new Rect(0,0,UiW,UiH);
            var nextScale=Max(.1f,Min(inset.width/1360f,inset.height/770f));
            if(scale>0&&(scale!=nextScale||offsetX!=inset.x||offsetY!=UiH-inset.yMax||
                Abs(W-inset.width/nextScale)>.1f||Abs(H-inset.height/nextScale)>.1f)){
                ReleaseLayoutPointer(true);targets.Clear();hudOrder.Clear();
                if(stick!=-101){stick=-101;move=head=Vector2.zero;}
            }
            scale=nextScale;
            offsetX=inset.x;offsetY=UiH-inset.yMax;
            W=inset.width/scale;H=inset.height/scale;
        }
        void InitHud()
        {
            thumb=Application.isMobilePlatform;
            handwriting=Resources.Load<Font>("HarborNote");
            playBatch=TideHudBatch.Create(handwriting);
            if(playBatch!=null)ReadBoard();
            Camera.onPostRender+=FinishHud;
            shadeLeft=FadeTex(false,false);shadeRight=FadeTex(false,true);
            shadeDown=FadeTex(true,false);shadeUp=FadeTex(true,true);
            UpdateMetrics();
        }
        static Texture2D FadeTex(bool vertical,bool reverse)
        {
            var t=new Texture2D(vertical?1:128,vertical?128:1,TextureFormat.RGBA32,false);
            t.wrapMode=TextureWrapMode.Clamp;
            Color[] colors=new Color[128];
            for(int i=0;i<128;i++)colors[i]=Alpha(Snow,SmoothStep(0,1,(reverse?i:127-i)/127f));
            t.SetPixels(colors);t.Apply(false,true);return t;
        }
        void DisposeHud()
        {
            Camera.onPostRender-=FinishHud;
            ReleasePicture();
            playBatch?.Dispose();
            if(chartMask)Destroy(chartMask);
            foreach(var tex in new[]{shadeLeft,shadeRight,shadeDown,shadeUp})if(tex)Destroy(tex);
            Time.timeScale=1;
        }
        Texture2D Tex(string name)
        {
            if(!pictures.TryGetValue(name,out var t)){
                t=Resources.Load<Texture2D>(name.Contains("/")?name:"HudArt/"+name);
                pictures.Add(name,t);
            }
            return t;
        }
        Rect Px(Rect r)=>new Rect(Round(offsetX+r.x*scale),Round(offsetY+r.y*scale),Round(r.width*scale),Round(r.height*scale));
        static Rect Box(float x,float y,float w,float h)=>new Rect(x,y,w,h);
        static Rect Mid(float x,float y,float w,float h)=>new Rect(x-w*.5f,y-h*.5f,w,h);
        static Rect Wide(Rect r,float n)=>Box(r.x-n,r.y-n,r.width+2*n,r.height+2*n);
        static Rect Shift(Rect r,float x,float y)=>Box(r.x+x,r.y+y,r.width,r.height);
        void ColorRect(Rect r,Color c,float radius=0)
        {
            r=HudRect(r);c=HudTint(c);radius=HudLength(radius);
            if(c.a<=.003f||r.width<=.05f||r.height<=.05f)return;
            if(drawing!=null){drawing.Quad(Px(r),null,c,radius*scale);return;}
            GUI.DrawTexture(Px(r),Texture2D.whiteTexture,ScaleMode.StretchToFill,true,0,c,0,radius*scale);
        }
        void SpotDot(Vector2 center,float r,Color c)=>ColorRect(Mid(center.x,center.y,r*2,r*2),c,r);
        void FadeArea(Rect r,Texture2D t,Color c)
        {
            r=HudRect(r);c=HudTint(c);
            if(drawing!=null){drawing.Quad(Px(r),t,c);return;}
            GUI.DrawTexture(Px(r),t,ScaleMode.StretchToFill,true,0,c,0,0);
        }
        void Cover(Color c)=>ColorRect(Box(-offsetX/scale,-offsetY/scale,UiW/scale,UiH/scale),c);
        void Bleed(Rect r,Texture2D t,Color c)
        {
            if(r.x<=0)r.xMin=Min(r.xMin,-offsetX/scale);
            if(r.y<=0)r.yMin=Min(r.yMin,-offsetY/scale);
            if(r.xMax>=W-.1f)r.xMax=Max(r.xMax,(UiW-offsetX)/scale);
            if(r.yMax>=H-.1f)r.yMax=Max(r.yMax,(UiH-offsetY)/scale);
            FadeArea(r,t,c);
        }
        void Image(Rect r,string asset,Color c,float radius=0)
        {
            r=HudRect(r);c=HudTint(c);radius=HudLength(radius);
            if(c.a<=.01f)return;
            Texture2D t=Icon(asset,out var uv);
            if(!t)return;
            if(drawing!=null){drawing.Quad(Px(r),t,c,radius*scale,source:uv);return;}
            GUI.DrawTexture(Px(r),t,ScaleMode.StretchToFill,true,0,c,0,radius*scale);
        }
        void Glyph(float x,float y,float size,string asset,Color c,float angle=0)
        {
            if(angle==0){Image(Mid(x,y,size,size),asset,c);return;}
            if(drawing!=null){
                var tex=Icon(asset,out var uv);
                if(tex&&c.a>.01f)drawing.Quad(Px(HudRect(Mid(x,y,size,size))),tex,HudTint(c),0,angle,HudPivot(x,y),uv);
                return;
            }
            var matrix=GUI.matrix;
            GUIUtility.RotateAroundPivot(angle,HudPivot(x,y));
            Image(Mid(x,y,size,size),asset,c);
            GUI.matrix=matrix;
        }
        void Line(Vector2 a,Vector2 b,float thickness,Color tint)
        {
            Vector2 d=b-a;
            if(drawing!=null){
                drawing.Quad(Px(HudRect(Box(a.x,a.y-thickness*.5f,d.magnitude,thickness))),null,HudTint(tint),HudLength(thickness)*.5f*scale,
                    Atan2(d.y,d.x)*Rad2Deg,HudPivot(a.x,a.y));
                return;
            }
            var matrix=GUI.matrix;
            GUIUtility.RotateAroundPivot(Atan2(d.y,d.x)*Rad2Deg,HudPivot(a.x,a.y));
            ColorRect(Box(a.x,a.y-thickness*.5f,d.magnitude,thickness),tint,thickness*.5f);
            GUI.matrix=matrix;
        }
        GUIStyle Face(float size,TextAnchor anchor,bool wrap)
        {
            int pts=Max(9,RoundToInt(size*scale)),id=pts*32+(int)anchor+(wrap?16:0);
            if(!faces.TryGetValue(id,out var s)){
                s=new GUIStyle{font=handwriting,fontSize=pts,alignment=anchor,clipping=TextClipping.Overflow,
                    wordWrap=wrap,richText=false};
                faces.Add(id,s);
            }
            return s;
        }
        void Txt(Rect r,string value,float size,Color c,TextAnchor anchor=TextAnchor.MiddleCenter,bool shadow=false,bool wrap=false)
        {
            r=HudRect(r);c=HudTint(c);size=HudLength(size);
            if(string.IsNullOrEmpty(value)||c.a<.01f)return;
            if(drawing!=null){
                drawing.Text(Px(r),value,Max(9,RoundToInt(size*scale)),c,anchor,shadow?Max(1,scale*1.8f):0,wrap);
                return;
            }
            var style=Face(size,anchor,wrap);Rect box=Px(r);
            if(shadow){
                style.normal.textColor=Dark(c.a*.77f);GUI.Label(Shift(box,0,Max(1,scale*1.8f)),value,style);
            }
            style.normal.textColor=c;
            GUI.Label(box,value,style);
        }
        void Left(float x,float y,string text,float size,Color color,bool shadow=false)
            =>Txt(Box(x,y-size,480,2*size),text,size,color,TextAnchor.MiddleLeft,shadow);
        void Center(float x,float y,string text,float size,Color color,bool shadow=false)
            =>Txt(Mid(x,y,480,2*size),text,size,color,TextAnchor.MiddleCenter,shadow);
        void Plate(Rect r,Color fill,float radius=17,bool border=true)
        {
            ColorRect(Shift(r,0,3),Dark(.17f),radius);
            if(border)ColorRect(Wide(r,1.34f),Alpha(Milk,.54f),radius+1.4f);
            ColorRect(r,fill,radius);
        }
        bool IsOver(Key k,int n)=>hover.key==k&&hover.value==n&&!thumb;
        void Button(Rect r,string label,Key key,int v=0,string icon="",bool light=false,float size=20)
        {
            bool hot=IsOver(key,v);
            var text=light?Night:Milk;
            Plate(r,light?(hot?Milk:Honey):hot?Ink:Dark(.91f),r.height*.43f);
            if(icon!=""){
                float dia=Min(37,r.height*.63f);
                float advance=0;
                foreach(char ch in label)advance+=size*(ch<128?(ch==' '?.34f:.63f):1);
                float gx=Max(r.x+dia*.5f+8,r.center.x-advance*.5f-8);
                Glyph(gx,r.center.y,dia,icon,text);
            }
            Txt(Shift(r,icon==""?0:16,-1),label,size,text);
            Hot(r,key,v);
        }
        void RoundKey(float x,float y,float d,string icon,Key key,int v=0,bool marked=false)
        {
            var r=Mid(x,y,d,d);bool lit=marked||IsOver(key,v);
            Plate(r,lit?Honey:Dark(.73f),d*.5f);
            Glyph(x,y,d*.61f,icon,lit?Ink:Milk);
            Hot(Wide(r,3),key,v);
        }
        void Fill(Rect r,float value,Color fill)
        {
            ColorRect(r,Dark(.63f),r.height*.5f);
            var w=Clamp01(value)*r.width;
            if(w>0)ColorRect(Box(r.x,r.y,w,r.height),fill,Min(r.height,w)*.5f);
        }
        void Head(Rect r,int index,bool active=false)
        {
            var card=roster.cards[index];
            ColorRect(Wide(r,active?3:1.5f),active?Honey:Alpha(Milk,.62f),r.height*.5f+3);
            ColorRect(r,Color.Lerp(Ink,card.Tint,.57f),r.height*.5f);
            Image(r,"Heads/"+card.id,Snow,r.height*.5f);
        }
        int hudFrame=-1;
        bool BatchReady=>playBatch!=null&&fault==""&&
            (loading||field!=null);
#if UNITY_EDITOR
        bool inspectBatch;
#else
        const bool inspectBatch=false;
#endif
        // Submit while the player camera still owns its color buffer. On mobile
        // and WebGL, IMGUI's repaint does not guarantee an active GL target.
        void FinishHud(Camera source)
        {
            if(source!=cam||!isActiveAndEnabled||!BatchReady||!handwriting)return;
#if UNITY_EDITOR
            if(!inspectBatch&&source.targetTexture)return;
#else
            if(source.targetTexture)return;
#endif
            UpdateMetrics();targets.Clear();
            drawing=playBatch;
            try{
                drawing.Begin();DrawHud();drawing.Draw(Night,UiW,UiH);
                hudFrame=Time.frameCount;
            }catch(System.Exception e){
                Debug.LogWarning("TIDE HUD batch disabled: "+e.Message);
                playBatch.Dispose();playBatch=null;
                targets.Clear();
            }finally{drawing=null;}
        }
        void OnGUI()
        {
            if(Event.current.type!=EventType.Repaint||!handwriting)return;
            if(BatchReady&&hudFrame==Time.frameCount&&cam&&!cam.targetTexture)return;
            GUI.depth=-5;targets.Clear();UpdateMetrics();
            if(lightPicture&&cam&&cam.targetTexture==lightPicture)
                GUI.DrawTexture(new Rect(0,0,UiW,UiH),lightPicture,ScaleMode.StretchToFill,false);
            DrawHud();
        }
        void DrawHud()
        {
            if(loading||fault!="")DrawLoad();
            else if(field!=null){
                switch(page){
                    case Page.Title:DrawTitle();break;
                    case Page.Journal:JournalHud();break;
                    case Page.Play:PlayHud();break;
                    case Page.Party:PartyHud();break;
                    case Page.Glass:GlassHud();break;
                    case Page.Map:MapHud();break;
                    case Page.Settings:SettingsHud();break;
                    case Page.Layout:LayoutHud();break;
                    case Page.Memo:MemoHud();break;
                    case Page.Meter:MinutePage();break;
                    case Page.Photo:PhotoHud();break;
                    case Page.Down:DownHud();break;
                }
                if(page==Page.Play&&delayBanner>0&&!HearthOpen&&!TrialActive&&!TrainingBattle){
                    float f=Min(1,delayBanner*2.5f);
                    Image(Mid(W*.5f,144,382,48),"divider",Alpha(Milk,f));
                    Center(W*.5f,115,banner,32,Alpha(Milk,f),true);
                }
                if(delayNote>0){
                    float f=Min(1,delayNote*4);
                    float y=page==Page.Title?H*.14f:HearthOpen?H-193:page==Page.Play?H*.735f:H-138;
                    float w=Min(820,Max(198,notice.Length*21+66));
                    ColorRect(Mid(W*.5f,y,w,44),Dark(.79f*f),22);
                    Center(W*.5f,y,notice,19,Alpha(Milk,f));
                }
                if(fade>0&&page==Page.Play)Cover(Alpha(Milk,SmoothStep(0,1,fade/.43f)*.90f));
            }
            if(Inside){
                Button(Box(22,exitY,exitWidth,exitHeight),"退出 · 回门外",Key.Exit,0,"leave",true,19);
            }
            if(hudEditing)return;
            DrawMinuteBadge();
            if(showStats&&field!=null){
                string label=FrameDisplay();
                ColorRect(Mid(W*.5f,H-14,440,26),Dark(.86f),8);Center(W*.5f,H-15,label,15,Milk);
            }
        }
        void DrawLoad()
        {
            Cover(Night);
            Bleed(Box(0,0,W,H),shadeUp,new Color(.09f,.49f,.53f,.7f));
            Image(Mid(W*.5f,H*.386f,328,246),"crest",Snow);
            string name=fault!=""?fault:Inside?Region[gate+1]:ProductTitle;
            Center(W*.5f,H*.62f,name,33,Milk);
            if(fault==""){
                Fill(Mid(W*.5f,H*.71f,372,5),loadAmount,Honey);
                Center(W*.5f,H*.79f,Inside?"穿过潮光，随时可返回原门外":"海风正穿过风车叶片",18,Mist);
            }
        }
        void DrawTitle()
        {
            float x=W*.251f,y=H*.44f;
            Bleed(Box(-80,-80,W*.69f,H+160),shadeLeft,Dark(.93f));
            Bleed(Box(-80,H*.68f,W+160,H*.42f),shadeDown,Dark(.46f));
            Image(Mid(x,y-167,272,204),"crest",Snow);
            Center(x,y-18,ProductTitle,72,Milk,true);
            Image(Mid(x,y+34,396,49),"divider",Snow);
            Center(x,y+88,"寄 往 明 天",35,Honey,true);
            Button(Mid(x,y+208,324,75),CanImportArchive&&Time.unscaledTimeAsDouble<declineArchiveUntil?"跳过接续，启程":"启程",Key.Start,0,"play",true,27);
            for(int j=0;j<3;j++){
                var r=Mid(x+(j-1)*115,y+290,105,48);
                ColorRect(r,Dark(journey==j+1?.88f:.42f),24);
                Txt(r,"旅程 "+(j+1),18,journey==j+1?Honey:Milk);
                Hot(r,Key.Slot,j+1);
            }
            if(!string.IsNullOrEmpty(ArchiveStatus)){
                float ax=W*.75f,ay=H*.72f;
                ColorRect(Mid(ax,ay,W*.415f,CanImportArchive?155:76),Dark(.75f),21);
                Txt(Mid(ax,ay-(CanImportArchive?35:0),W*.39f,60),ArchiveStatus,17,Milk);
                if(CanImportArchive)Button(Mid(ax,ay+29,295,53),"接续到旅程 "+journey,Key.Archive,journey,"check",true,20);
            }
            Txt(Box(W-450,H-55,422,37),"体验版 1.3.2",17,Alpha(Milk,.9f),TextAnchor.MiddleRight,true);
        }
    }
}
