#if UNITY_EDITOR
using UnityEngine;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        // Numeric fixtures for the optional player-facing meter. They never
        // enter the external acceptance traces or any saved book.
        void VerifyMinutes()
        {
            Verify(!loading&&page==Page.Play&&field!=null,"minute home");
            bool prior=inspectBatch;
            try{
                inspectBatch=true;
                Panel(Page.Settings);Dispatch(Key.OpenMeter,0);
                Verify(page==Page.Meter&&runningMinute==null,"minute visit");
                Picture("01-minute-empty",1440,810);
                Dispatch(Key.TestMinute,0);
                Verify(page==Page.Play&&runningMinute!=null,"minute begin");
                var m=runningMinute;
                long start=40000000000;
                m.Sample(minuteTimes,start,false,0,pos);
                for(int i=1;i<=1800;i++){
                    long end=start+i*1000000L/60;
                    var ready=m.Sample(minuteTimes,end,true,0,pos);
                    if(ready)Verify(false,"minute ended early");
                }
                Verify(m.n==1800&&m.elapsed==30000000&&m.battle==m.elapsed,"minute 30 seconds");
                Panel(Page.Settings);TrackMinute();TrackMinute();
                Verify(m.prior==-1&&m.pauses==1,"minute suspension gap");
                Back();start+=135000000;
                m.Sample(minuteTimes,start,false,0,pos);
                bool done=false;
                for(int i=1;i<=1800;i++)
                    done=m.Sample(minuteTimes,start+i*1000000L/60,false,0,pos);
                m.Finish(minuteTimes);
                Verify(done&&m.n==3600&&m.elapsed==60000000&&m.battle==30000000&&m.peakUs==16667&&
                    m.p95Us==16667&&m.late==0&&m.Average==60&&Mathf.Abs(m.low-60)<.002f,"minute aggregate");
                for(int i=0;i<6;i++)Verify(m.buckets[i]==600&&m.time[i]==10000000,"minute part "+i);
                m.afterMiB=EngineMiB();KeepMinute(m);
                runningMinute=null;
                var spike=new Minute{serial=2,cap=60,width=2400,height=1080,slot=journey,light=false,
                    beforeMiB=421,afterMiB=422};
                long at=0;
                spike.Sample(minuteTimes,at,false,0,pos);
                int[] first={33333,33334,50000,50001};
                foreach(int t in first)spike.Sample(minuteTimes,at+=t,true,2,new Vector3(-36,0,84));
                Verify(spike.over33==3&&spike.late==1,"minute long boundaries");
                while(!spike.Sample(minuteTimes,at+=16667,false,0,pos)){}
                spike.Finish(minuteTimes);
                int a=(spike.n+99)/100;
                var low=(float)(a*1e6/(166668+(a-4)*16667));
                Verify(spike.peakZone==2&&spike.peakUs==50001&&spike.peakWhere.z==84&&
                    Mathf.Abs(spike.low-low)<.0001f&&spike.p95Us==16667,"minute sorted tail");
                KeepMinute(spike);
                Panel(Page.Settings);Dispatch(Key.OpenMeter,0);
                Picture("01-minute-example-test-data",1440,810);
                Picture("01-minute-example-test-wide",2400,1080);
                Dispatch(Key.MinutePage,1);Dispatch(Key.MinutePage,1);
                Verify(minutes[minutePage]==m&&minutePage==1,"minute history edge");
                for(int i=3;i<=38;i++)KeepMinute(new Minute{serial=i});
                Verify(minutes.Count==32&&minutes[0].serial==38&&minutes[31].serial==7,"minute history cap");
                Dispatch(Key.TestMinute,0);
                TrackMinute();
                Verify(runningMinute!=null&&runningMinute.prior>=0,"minute realtime clock");
                runningMinute.width++;TrackMinute();
                Verify(runningMinute==null&&minutes.Count==32&&minuteReason!=null,"minute size change");
                Back();Dispatch(Key.OpenMeter,0);Dispatch(Key.TestMinute,0);
                Back();Dispatch(Key.OpenMeter,0);Dispatch(Key.TestMinute,0);
                Verify(page==Page.Meter&&runningMinute==null&&minutes.Count==32,"minute stop");
                Back();Verify(page==Page.Settings,"minute settings back");Back();
                ClearMinutes();
                Verify(page==Page.Play&&minutes.Count==0&&minuteTimes==null,"minute stays out of save");
            }finally{
                inspectBatch=prior;ClearMinutes();
                if(page!=Page.Play)Panel(Page.Play);
            }
        }
    }
}
#endif
