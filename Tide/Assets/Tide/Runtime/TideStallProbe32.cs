#if UNITY_ANDROID && !UNITY_EDITOR
using System;
using System.Runtime.InteropServices;
using System.Text;
using UnityEngine;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        StallProbe32 stalls32;

        // QA scratch build only. No files, identifiers, input, positions or network.
        sealed class StallProbe32
        {
            // Android NDK 27 linux/resource.h, LP64 only. 2 timeval + 14 longs.
            [StructLayout(LayoutKind.Sequential)]
            struct Usage
            {
                public long us, uu, ss, su, rss, ix, id, isr, minor, major;
                public long swap, input, output, sent, received, signals, voluntary, forced;
                public long Cpu { get { return (us+ss)*1000000L+uu+su; } }
            }
            [DllImport("libc.so", EntryPoint="getrusage", CallingConvention=CallingConvention.Cdecl)]
            static extern int ReadUsage(int who, out Usage value);

            struct Totals
            {
                public int n, timed, observed, collections;
                public long raw, main, play, timedRaw;
                public void Add(int wall, long cpu, long game, int gc)
                {
                    n++; raw+=wall;
                    if(cpu>=0){timed++; main+=cpu; timedRaw+=wall;}
                    if(game>=0){observed++; play+=game;}
                    if(gc>=0)collections+=gc;
                }
                public void Write(StringBuilder b)
                {
                    b.Append(' ').Append(n).Append(' ').Append(raw).Append(' ').Append(timed)
                     .Append(' ').Append(timedRaw).Append(' ').Append(main).Append(' ').Append(observed)
                     .Append(' ').Append(play).Append(' ').Append(collections);
                }
            }
            struct Incident
            {
                public int serial, index, wall, frame, steps, gc;
                public long main, before, play, minor, major, voluntary, forced, lag, priorLag;
                public long procSpan, procCpu, procMinor, procMajor;
                public long prevMain, prevPlay, nextMain, nextPlay;
                public void Write(StringBuilder b)
                {
                    b.Append(' ').Append(serial).Append(' ').Append(index).Append(' ').Append(wall)
                     .Append(' ').Append(frame).Append(' ').Append(steps).Append(' ').Append(gc)
                     .Append(' ').Append(main).Append(' ').Append(before).Append(' ').Append(play)
                     .Append(' ').Append(minor).Append(' ').Append(major).Append(' ').Append(voluntary)
                     .Append(' ').Append(forced).Append(' ').Append(lag).Append(' ').Append(priorLag)
                     .Append(' ').Append(procSpan).Append(' ').Append(procCpu)
                     .Append(' ').Append(procMinor).Append(' ').Append(procMajor)
                     .Append(' ').Append(prevMain).Append(' ').Append(prevPlay)
                     .Append(' ').Append(nextMain).Append(' ').Append(nextPlay);
                }
            }
            const int Limit=8;
            readonly Incident[] worst=new Incident[Limit];
            readonly StringBuilder line=new StringBuilder(768);
            bool threadOK, procOK, gcOK;
            int events, kept, pending, lastSteps, lastGC, playFrame;
            double last, begun, finished, procStart;
            long priorMain, priorPlay, priorLag, maxLag;
            Usage thread, process;
            Totals fast, slow;
            public bool Active { get; private set; }

            public StallProbe32()
            {
                // Resolve native symbols and exercise the sampling code before measuring.
                if(IntPtr.Size==8 && Marshal.SizeOf(typeof(Usage))==144)
                {
                    try {
                        threadOK=ReadUsage(1,out thread)==0;
                        procOK=ReadUsage(0,out process)==0;
                    } catch(Exception){threadOK=procOK=false;}
                }
                try {gcOK=GC.CollectionCount(0)>=0;} catch(Exception){gcOK=false;}
                Marker(1);
                Begin();Finish();
                Sample(Time.realtimeSinceStartupAsDouble,0,-1,0,0);
                Sample(Time.realtimeSinceStartupAsDouble,1,0,0,0);
                Active=false;
            }

            public void Marker(int marker)
            {
                // compare.py uses paired F6 markers from a fresh process.
                if((marker&1)!=0)
                {
                    fast=slow=default(Totals);
                    pending=-1; events=kept=0; maxLag=0;
                    begun=finished=last=-1;
                    Active=true;
                    return;
                }
                if(!Active)return;
                Active=false;
                // The end MARK has already been emitted. Never format or log inside a lap.
                int start=marker-1;
                line.Length=0;
                line.Append("TIDE ST32 S ").Append(start).Append(' ').Append(events)
                    .Append(' ').Append(kept).Append(' ').Append(threadOK?1:0).Append(' ').Append(procOK?1:0)
                    .Append(' ').Append(gcOK?1:0).Append(' ').Append(maxLag);
                fast.Write(line);slow.Write(line);
                Debug.LogFormat(LogType.Log,LogOption.NoStacktrace,null,"{0}",line.ToString());
                for(int j=0;j<kept;j++){
                    line.Length=0;line.Append("TIDE ST32 E ").Append(start).Append(' ').Append(j);
                    worst[j].Write(line);
                    Debug.LogFormat(LogType.Log,LogOption.NoStacktrace,null,"{0}",line.ToString());
                }
            }

            public void Begin()
            {
                playFrame=Time.frameCount;
                begun=Time.realtimeSinceStartupAsDouble;finished=-1;
            }
            public void Finish(){finished=Time.realtimeSinceStartupAsDouble;}
            static long Us(double dt){return (long)(dt*1000000.0+0.5);}
            int Slot(int wall)
            {
                if(kept<Limit)return kept++;
                int p=0;
                for(int j=1;j<Limit;j++)if(worst[j].wall<=worst[p].wall)p=j;
                return wall>worst[p].wall?p:-1;
            }

            public void Sample(double now, int serial, int index, int wall, int steps)
            {
                Usage old=thread;
                if(threadOK && ReadUsage(1,out thread)!=0)threadOK=false;
                int gc=gcOK?GC.CollectionCount(0):-1;
                long lag=Us(Time.realtimeSinceStartupAsDouble-now);
                if(lag>maxLag)maxLag=lag;
                int slot=-1;
                if(index<0){
                    // Fresh or interrupted window. Ordinary 10 s rolls have no gap.
                    priorMain=priorPlay=-1; pending=-1;
                }else{
                    long main=threadOK?thread.Cpu-old.Cpu:-1;
                    int frame=Time.frameCount;
                    bool ok=frame==playFrame && begun>=last && finished>=begun && finished<=now;
                    long play=ok?Us(finished-begun):-1;
                    int delta=gcOK?gc-lastGC:-1;
                    if(wall<=18000)fast.Add(wall,main,play,delta);
                    else slow.Add(wall,main,play,delta);
                    if(pending>=0){
                        worst[pending].nextMain=main;
                        worst[pending].nextPlay=play;
                        pending=-1;
                    }
                    if(wall>25000){events++;slot=Slot(wall);}
                    if(slot>=0){
                        worst[slot]=new Incident {
                            serial=serial,index=index,wall=wall,frame=frame,steps=index==0?steps:steps-lastSteps,
                            main=main,gc=delta,before=ok?Us(begun-last):-1,play=play,
                            minor=threadOK?thread.minor-old.minor:-1,major=threadOK?thread.major-old.major:-1,
                            voluntary=threadOK?thread.voluntary-old.voluntary:-1,forced=threadOK?thread.forced-old.forced:-1,
                            lag=lag,priorLag=priorLag,procSpan=-1,procCpu=-1,procMinor=-1,procMajor=-1,
                            prevMain=priorMain,prevPlay=priorPlay,nextMain=-1,nextPlay=-1
                        };
                        pending=slot;
                    }
                    priorMain=main;priorPlay=play;
                }
                // SELF is cumulative across threads. Keep the preceding sample as
                // baseline even when several incidents fall within the same second.
                if(procOK && (index<0 || now-procStart>=1 || slot>=0)){
                    Usage p;
                    if(ReadUsage(0,out p)!=0)procOK=false;
                    else {
                        if(slot>=0){
                            worst[slot].procSpan=Us(now-procStart);
                            worst[slot].procCpu=p.Cpu-process.Cpu;
                            worst[slot].procMinor=p.minor-process.minor;
                            worst[slot].procMajor=p.major-process.major;
                        }
                        if(index<0 || now-procStart>=1){process=p;procStart=now;}
                    }
                }
                last=now;lastSteps=steps;lastGC=gc;priorLag=lag;
            }
        }
    }
}
#endif
