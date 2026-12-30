using UnityEngine;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        // Explicitly opt in on launch. No input injection, preference changes,
        // external telemetry, or player files. These are game loop intervals,
        // not display present events or GPU timings.
        [System.Serializable]
        sealed class FrameWindow
        {
            public string zone, reason, segment;
            public int serial, actorEnd, seatChanges, over16, over25, streak16, streak33, run16, run33, trialFrames, homeFrames, guestFrames, drillFrames;
            public float low1, cpuUsedMiB, cpuReservedMiB, monoMiB, clockAt, elapsedAt, lifeMin;
            public int n, cap, actor, width, height, over33, over50, over100, battleFrames, hudDraws;
            public bool light, syncScreen;
            public int maxEngaged,groupFrames,championFrames,hits,enemyActions;
            public int released,skillUses,burstUses,logicSteps;
            public float exitCssHeight;
            public float seconds, fps, p50Ms, p95Ms, p99Ms, maxMs, x0, z0, x1, z1, distance, turn;
        }

        float[] frameTimes;
        FrameWindow window;
        double firstTime, previousTime;
        float priorYaw;
        Field measuredField;
        int frameSerial, sampleIndex, startContacts;
        long startAttacks;
        // Opt-in measurement. F6 closes a timing window without taking focus,
        // rendering a screenshot, or sending any commands to the player motor.
        void FrameMarker()
        {
            if(frameTimes==null)return;
            EndFrameWindow("mark");
            meterSegment="sample-"+(++sampleIndex);
            Debug.LogFormat(LogType.Log,LogOption.NoStacktrace,null,"TIDE MARK {0} at={1:F5}",sampleIndex,Time.realtimeSinceStartupAsDouble);
#if UNITY_ANDROID && !UNITY_EDITOR
            if(stalls32!=null)stalls32.Marker(sampleIndex);
#endif
        }
        // Catalogue positions are ambiguous at the 22 pairs of co-located
        // addresses. Check the public key at the map, and on both sides of
        // the handoff. Never expose a receipt, party or journal in diagnostics.
        void MeasureAddress(string action,string id)
        {
            if(frameTimes==null)return;
            Debug.LogFormat(LogType.Log,LogOption.NoStacktrace,null,"TIDE ADDRESS {0} {1}",action,id);
        }
        void RecordPractice(string kind,Course route)
        {
            if(frameTimes==null)return;
            Debug.LogFormat(LogType.Log,LogOption.NoStacktrace,null,"{0}",
                System.FormattableString.Invariant($"TIDE TRIAL {kind} id={TrialCode[route.route]}.{route.stage+1-route.first} layout={route.layout} wrong={route.errors} safe={route.intact} actor={current} t={Time.realtimeSinceStartupAsDouble:F3}"));
        }
        string meterSegment="";
        double travelBegan=-1;
        string travelGoal;

        void InitFrameMeasure()
        {
            bool enabled = false;
#if UNITY_EDITOR
            enabled=Checking&&System.Environment.GetEnvironmentVariable("TIDE_BENCHMARK")=="1";
#elif UNITY_ANDROID && !UNITY_EDITOR
            try
            {
                using var unity = new AndroidJavaClass("com.unity3d.player.UnityPlayer");
                using var activity = unity.GetStatic<AndroidJavaObject>("currentActivity");
                using var intent = activity.Call<AndroidJavaObject>("getIntent");
                enabled = intent.Call<bool>("getBooleanExtra","tideMeasure",false);
                try {
                    if(enabled && intent.Call<bool>("getBooleanExtra","tideStalls",false))
                        stalls32 = new StallProbe32();
                } catch(System.Exception) { stalls32 = null; }
            }
            catch (System.Exception) { return; }
#elif UNITY_WEBGL && !UNITY_EDITOR
            string url = (Application.absoluteURL ?? "").Split('#')[0];
            int query = url.IndexOf('?');
            if (query >= 0)
                foreach (string entry in url.Substring(query+1).Split('&'))
                    if (entry == "tideMeasure=1") enabled = true;
#endif
            if (!enabled) return;
            frameTimes = new float[4096];
            Debug.Log("TIDE frame sampling enabled");
            Debug.LogFormat(LogType.Log,LogOption.NoStacktrace,null,
                "TIDE DEVICE api={0} hardware={1} compute={2} threads={3} hz={4} msaa={5}",
                SystemInfo.graphicsDeviceType,SystemInfo.graphicsDeviceName,SystemInfo.supportsComputeShaders,
                SystemInfo.processorCount,Screen.currentResolution.refreshRateRatio.value,QualitySettings.antiAliasing);
        }

        void EndFrameWindow(string reason)
        {
            var w = window;
            window = null;
            measuredField = null;
            if (w == null || w.n == 0) return;
            // Integer microseconds preserve interval order and allow exact
            // aggregation across windows. The Unity Android player splits long
            // messages at 1023 bytes, even when logcat accepts larger payloads.
            const int blockSize=88; // <= 88 * 11 bytes even for 10-digit samples
            var line=new System.Text.StringBuilder(1024);
            for(int i=0;i<w.n;i+=blockSize){
                line.Clear();line.Append("TIDE RAW ").Append(w.serial).Append(' ').Append(i).Append(' ');
                int stop=Mathf.Min(i+blockSize,w.n);
                for(int j=i;j<stop;j++){
                    if(j>i)line.Append(',');
                    line.Append(Mathf.RoundToInt(1000*frameTimes[j]));
                }
                Debug.LogFormat(LogType.Log,LogOption.NoStacktrace,null,"{0}",line.ToString());
            }
            System.Array.Sort(frameTimes,0,w.n);
            w.reason = reason;
            w.hits=contactsLanded-startContacts;
            w.enemyActions=(int)(attackSerial-startAttacks);
            w.seconds = (float)(previousTime-firstTime);
            w.fps = w.n/w.seconds;
            w.elapsedAt=(float)previousTime;
            // 1% low = inverse mean of the slowest ceil(n/100) frame intervals.
            int count=(w.n+99)/100;
            double sum=0;for(int j=w.n-count;j<w.n;j++)sum+=frameTimes[j];
            w.low1=(float)(1000*count/sum);
            w.cpuUsedMiB=UnityEngine.Profiling.Profiler.GetTotalAllocatedMemoryLong()/1048576f;
            w.cpuReservedMiB=UnityEngine.Profiling.Profiler.GetTotalReservedMemoryLong()/1048576f;
            w.monoMiB=UnityEngine.Profiling.Profiler.GetMonoUsedSizeLong()/1048576f;
            w.p50Ms = frameTimes[(w.n*50+99)/100-1];
            w.p95Ms = frameTimes[(w.n*95+99)/100-1];
            w.p99Ms = frameTimes[(w.n*99+99)/100-1];
            w.maxMs = frameTimes[w.n-1];
            string payload=JsonUtility.ToJson(w);
#if UNITY_ANDROID && !UNITY_EDITOR
            if(payload.Length>935){
                // Unity can expand single precision values to 17 decimal
                // places. Keep six places for window summaries, including
                // seconds, and never alter the per-frame microseconds above.
                line.Clear();
                bool inside=false;
                int decimalDigits=-1;
                for(int i=0;i<payload.Length;i++){
                    char c=payload[i];
                    if(c=='"')inside=!inside; // only fixed tags in this schema
                    if(!inside&&c>='0'&&c<='9'){
                        if(decimalDigits>=0&&++decimalDigits>6)continue;
                    }else decimalDigits=(!inside&&c=='.')?0:-1;
                    line.Append(c);
                }
                payload=line.ToString();
            }
#endif
            // Number exceptionally long records to detect lost pieces.
            if(payload.Length<=985)
                Debug.LogFormat(LogType.Log,LogOption.NoStacktrace,null,"TIDE FRAME {0}",payload);
            else {
                const int slice=840;
                int countParts=(payload.Length+slice-1)/slice;
                for(int i=0;i<countParts;i++){
                    string part=payload.Substring(i*slice,Mathf.Min(slice,payload.Length-i*slice));
                    Debug.LogFormat(LogType.Log,LogOption.NoStacktrace,null,
                        "TIDE FRAMEPART {0} {1} {2} {3}",w.serial,i,countParts,part);
                }
            }
        }

        void MeasureJourney(string to)
        {
            if(frameTimes==null)return;
            if(travelBegan>=0)MeasureArrival("interrupted");
            EndFrameWindow("travel");
            travelGoal=to;travelBegan=Time.realtimeSinceStartupAsDouble;
        }
        void MeasureArrival(string status)
        {
            if(travelBegan<0)return;
            double ms=(Time.realtimeSinceStartupAsDouble-travelBegan)*1000;
            Debug.LogFormat(LogType.Log,LogOption.NoStacktrace,null,"{0}",
               System.FormattableString.Invariant($"TIDE LOAD {travelGoal} outcome={status} ms={ms:F2}"));
            travelBegan=-1;
        }
        void MeasurePlayFrame()
        {
            if (frameTimes == null) return;
#if UNITY_EDITOR
            if(Checking&&meterSegment.Length==0)return;
#endif
            if ((!Application.isFocused&&!Application.isBatchMode) || field == null || loading || west || page != Page.Play || fault != "")
            {
                EndFrameWindow("interrupted");
                return;
            }
            double now = Time.realtimeSinceStartupAsDouble;
            if (window != null && (field != measuredField || window.cap != frameCap ||
                window.light != smallEffects || window.width != UiW || window.height != UiH))
                EndFrameWindow("changed");
#if UNITY_ANDROID && !UNITY_EDITOR
            if(stalls32!=null && stalls32.Active && (window==null || now>previousTime))
                stalls32.Sample(now,window==null?0:window.serial,window==null?-1:window.n,
                    window==null?0:Mathf.RoundToInt(1000*(float)(1000*(now-previousTime))),
                    window==null?0:window.logicSteps);
#endif
            if (window != null && now > previousTime)
            {
                var w = window;
                float ms = (float)(1000*(now-previousTime));
                frameTimes[w.n++] = ms;
                if(ms>1000f/60){w.over16++;w.streak16=Mathf.Max(++w.run16,w.streak16);}else w.run16=0;
                if(ms>25)w.over25++;
                if(ms>1000f/30){w.over33++;w.streak33=Mathf.Max(++w.run33,w.streak33);}else w.run33=0;
                if(current!=w.actorEnd){w.seatChanges++;w.actorEnd=current;}
                if(TrialActive)w.trialFrames++;
                if(HearthOpen)w.guestFrames++;
                if(TrainingBattle)w.drillFrames++;
                if(Zone==0&&!Inside)w.homeFrames++;
                w.lifeMin=Mathf.Min(w.lifeMin,hp[current]);
                if (ms > 50) w.over50++;
                if (ms > 100) w.over100++;
                if (InBattle||TrainingBattle||TrialCombat) w.battleFrames++;
                int count=0;bool facingBoss=false;
                foreach(var a in field.foes){
                    if(!a.active||!a.engaged)continue;
                    count++;facingBoss|=a.boss;
                }
                w.maxEngaged=Mathf.Max(w.maxEngaged,count);
                if(count>=2)w.groupFrames++;
                if(facingBoss)w.championFrames++;
                w.distance += Vector2.Distance(new Vector2(w.x1,w.z1),new Vector2(pos.x,pos.z));
                w.turn += Mathf.Abs(Mathf.DeltaAngle(priorYaw,camYaw));
                w.x1 = pos.x; w.z1 = pos.z;
                w.hudDraws = playBatch?.Draws ?? 0;
                priorYaw = camYaw;
                previousTime = now;
                if (now-firstTime >= 10 || w.n == frameTimes.Length) EndFrameWindow("interval");
            }
            if (window == null)
            {
                startContacts=contactsLanded;startAttacks=attackSerial;
                window = new FrameWindow {
                    exitCssHeight=Inside?exitHeight*scale/uiDensity:0,
                    segment=meterSegment,serial=++frameSerial,actorEnd=current,clockAt=(float)now,lifeMin=hp[current],
                    zone = Area.zone.ToString(), actor = current, cap = frameCap, light = smallEffects, syncScreen = Application.targetFrameRate < 0,
                    width = UiW, height = UiH, x0 = pos.x, z0 = pos.z, x1 = pos.x, z1 = pos.z
                };
                measuredField = field;
                priorYaw = camYaw;
                firstTime = previousTime = now;
            }

        }
    }
}
