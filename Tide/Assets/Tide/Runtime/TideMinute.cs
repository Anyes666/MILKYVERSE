using System;
using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        // Local, opt-in measurements for phones without an attached host. The
        // samples are consecutive LateUpdate intervals, never display events.
        // Timing neither reads nor writes the player's book or any other file.
        sealed class Minute
        {
            public const int MaxSamples=30000;
            public const int Length=60000000;
            public int width,height,cap,slot,serial,n,pauses,late,over33,peakUs,p95Us,peakZone;
            public bool light,lowMotion;
            public float beforeMiB,afterMiB,low;
            public int[] buckets=new int[6];
            public long[] time=new long[6];
            public long elapsed,battle;
            public long prior=-1;
            public Vector3 peakWhere;
            public double Average=>n*1000000d/Math.Max(1L,elapsed);
            public void Suspend()
            {
                if(prior>=0)pauses++;
                prior=-1;
            }
            public bool Sample(int[] samples,long now,bool fighting,int area,Vector3 feet)
            {
                if(prior<0){prior=now;return false;}
                if(now<=prior)return false;
                int dt=(int)Math.Min(int.MaxValue,now-prior);
                prior=now;
                int bin=(int)(elapsed/10000000L);
                buckets[bin]++;time[bin]+=dt;elapsed+=dt;
                samples[n++]=dt;
                if(fighting)battle+=dt;
                if(dt>33333)over33++;
                if(dt>50000)late++;
                if(dt>peakUs){peakUs=dt;peakZone=area;peakWhere=feet;}
                return elapsed>=Length;
            }
            public void Finish(int[] samples)
            {
                Array.Sort(samples,0,n);
                p95Us=samples[(95*n+99)/100-1];
                int worst=(n+99)/100;
                long total=0;
                for(int i=n-worst;i<n;i++)total+=samples[i];
                low=(float)(1000000d*worst/total);
            }
        }
        Minute runningMinute;
        readonly List<Minute> minutes=new List<Minute>(32);
        int[] minuteTimes;
        int minuteSerial,minutePage,minuteShown;
        string minuteBadge,minuteReason;
        static float EngineMiB()=>UnityEngine.Profiling.Profiler.GetTotalAllocatedMemoryLong()/1048576f;
        void ClearMinutes()
        {
            runningMinute=null;minutes.Clear();minuteTimes=null;
            minuteSerial=minutePage=0;minuteReason=minuteBadge=null;
        }
        void KeepMinute(Minute sample)
        {
            if(minutes.Count==32)minutes.RemoveAt(31);
            minutes.Insert(0,sample);minutePage=0;
        }
        void ToggleMinute()
        {
            if(page!=Page.Meter||loading||field==null||!field.root)return;
            if(runningMinute!=null){
                runningMinute=null;minuteReason="本次已停止，之前的记录仍在";return;
            }
            minuteTimes??=new int[Minute.MaxSamples];
            runningMinute=new Minute{
                width=UiW,height=UiH,cap=frameCap,slot=journey,serial=minuteSerial+1,
                light=smallEffects,lowMotion=reduced,beforeMiB=EngineMiB()};
            minuteReason=null;minuteShown=-1;minuteBadge=null;
            Panel(Page.Play);
        }
        void TrackMinute()
        {
            var s=runningMinute;
            if(s==null)return;
            if(page==Page.Title||journey!=s.slot){ClearMinutes();return;}
            if(field==null||page!=Page.Play||loading||west||fault!=""||
                (!Application.isFocused&&!Application.isBatchMode)){
                s.Suspend();return;
            }
            if(s.light!=smallEffects||s.lowMotion!=reduced||s.cap!=frameCap||s.width!=UiW||s.height!=UiH){
                runningMinute=null;minuteReason="画面设置或尺寸改变，请重新自测";return;
            }
            long us=(long)(Time.realtimeSinceStartupAsDouble*1000000+.5);
            bool ready=s.Sample(minuteTimes,us,InBattle,Zone,pos);
            if(!ready&&s.n==Minute.MaxSamples){
                runningMinute=null;minuteReason="采样已达上限，请重新自测";return;
            }
            if(ready){
                s.afterMiB=EngineMiB();s.Finish(minuteTimes);
                minuteSerial=s.serial;KeepMinute(s);
                runningMinute=null;minuteReason=null;
                if(delayNote<=0&&!TrialActive&&!InBattle)Note("自测已记下，可在旅行设置中查看",2.6f);
                return;
            }
            int shown=(int)(s.elapsed/1000000);
            if(minuteShown!=shown){
                minuteShown=shown;minuteBadge="自测  "+shown+" / 60 秒";
            }
        }
        void DrawMinuteBadge()
        {
            if(runningMinute==null||page!=Page.Play||loading||west||minuteBadge==null)return;
            float x=W*.5f-(showStats?307:0);
            ColorRect(Mid(x,H-15,154,27),Dark(.93f),9);
            Center(x,H-15,minuteBadge,16,Honey);
        }

        void MinutePage()
        {
            Cover(Dark(.93f));Top("60 秒自测");
            float x=W*.5f-551,y=H*.5f-280;
            var now=runningMinute;
            bool any=minutes.Count>0;
            string title=now!=null?"已记录 "+(now.elapsed*.000001).ToString("0.0")+" 秒，回到场景后继续":
                minuteReason??(any?"上次自测已完成":"选好路线后开始，照常游玩一分钟");
            Left(x+12,y+25,title,25,Honey);
            Left(x+12,y+67,"仅测游戏循环。菜单、加载和切到后台时暂停。",19,Milk);
            Button(Box(x+795,y+6,301,65),now==null?"开始一次自测":"停止本次自测",Key.TestMinute,0,"",now==null,23);
            Plate(Box(x,y+108,1102,384),Dark(.89f),25);
            if(!any){
                Center(W*.5f,y+188,"建议先跑一遍，再按相同路线测三次",25,Honey);
                Center(W*.5f,y+248,"环视营地     进出红屋     东岭折返     多人交战",20,Milk);
                Center(W*.5f,y+314,"结果会标出最慢时的位置和交战秒数",19,Mist);
                Center(W*.5f,y+355,"更改画质、帧率或画面尺寸时，本次自测会停止",19,Mist);
                Center(W*.5f,y+414,"自测期间仍能从左上角退出副本",18,Milk);
            }else{
                var s=minutes[minutePage];
                string cap=s.cap==0?"随屏幕":s.cap+" 帧";
#if UNITY_WEBGL && !UNITY_EDITOR
                cap=s.cap!=30?"随屏幕":"30 帧";
#endif
                string settings=$"第 {s.serial} 次    ·    {(s.light?"轻量":"精细")}    {cap}    {s.width} × {s.height}    {(s.lowMotion?"减弱动态":"标准动态")}";
                Left(x+31,y+149,settings,19,Honey);
                Txt(Box(x+565,y+125,506,48),$"{s.elapsed*.000001:0.0} 秒    {s.n} 帧    交战 {s.battle*.000001:0.0} 秒    暂停 {s.pauses} 次",18,Mist,TextAnchor.MiddleRight);
                void Number(int i,string label,string value,bool accent=false){
                    float at=x+110+i*220.5f;
                    Center(at,y+210,label,18,Mist);
                    Center(at,y+250,value,29,accent?Honey:Milk);
                }
                Number(0,"平均帧率",s.Average.ToString("0.00"));
                Number(1,"最慢 1% 帧率",s.low.ToString("0.00"));
                Number(2,"帧间隔  P95",$"{s.p95Us*.001:0.00} ms");
                Number(3,"最长一帧",$"{s.peakUs*.001:0.000} ms",s.late>0);
                Number(4,"超过 50 毫秒",s.late+" 次",s.late>0);
                ColorRect(Box(x+31,y+290,1040,1.3f),Alpha(Mist,.26f));
                Left(x+31,y+325,"每十秒帧率",19,Mist);
                for(int i=0;i<6;i++){
                    double fps=s.buckets[i]*1e6/Math.Max(1L,s.time[i]);
                    Center(x+225+i*153,y+325,s.time[i]>0?fps.ToString("0.00"):"—",21,Milk);
                }
                Left(x+31,y+388,$"最长一帧    {Region[s.peakZone]}    X {s.peakWhere.x:0.0}    Z {s.peakWhere.z:0.0}",19,Milk);
                Left(x+590,y+388,$"超过 33.33 毫秒    {s.over33} 次",19,Milk);
                Left(x+31,y+446,$"引擎已分配内存    {s.beforeMiB:0} → {s.afterMiB:0} MiB",18,Mist);
                Left(x+590,y+446,"内存取开始和结束时的读数",18,Mist);
            }
            Left(x+9,y+545,"最近 32 次仅在本次旅程中保留，回标题清空。",18,Mist);
            if(any){
                if(minutePage+1<minutes.Count)Button(Box(x+580,y+514,146,60),"早一次",Key.MinutePage,1);
                Center(x+840,y+545,(minutes.Count-minutePage)+" / "+minutes.Count,21,Milk);
                if(minutePage>0)Button(Box(x+954,y+514,146,60),"晚一次",Key.MinutePage,-1);
            }
        }
    }
}
