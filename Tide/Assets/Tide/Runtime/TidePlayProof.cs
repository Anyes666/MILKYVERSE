#if UNITY_EDITOR
using System;
using UnityEngine;
using System.Collections;
using System.IO;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        // A real rendered frame per editor step. Only the separate movie pass
        // runs with fixed capture time. No frame sampled for speed is read back.
        const int FilmHz=30;
        static readonly string[] BenchName={"supper","window","bridge","ridge","pack","boss"};
        static readonly float[] BenchLength={8.3f,6.7f,7.4f,9.7f,10.5f,10.1f};
        void PrepareBenchmark(int section)
        {
            if(HearthOpen)CloseMeal();
            Calm();foreach(var f in field.foes)f.Home();
            ResetTrail();Guard();FreshParty();Equip(0,true);
            if(!Inside)ResetWorkshop();
            walking=heldSprint=showControls=false;cameraZoom=5.26f;cameraIdle=0;
            if(section==0)ResetPlace(Area.spawn,Area.yaw);
            if(section==1){
                ResetPlace(ValleyCraft.Outer+ValleyCraft.Out*.125f,Heading(-ValleyCraft.Out));
                cameraYaw=camYaw=yaw+31;cameraTilt=camPitch=8;cameraZoom=3.78f;
            }
            if(section==2)ResetPlace(Drum,-90);
            if(section==3){
                ResetPlace(Ridge.Start,180);
                SetPoint(new Vector3(-40,1,-64),"观潮台");guideReady=false;
                autoRun=true;cameraTilt=camPitch=14;
            }
            if(section>=4){
                var enemy=field.foes.Find(a=>a.id==(section==4?1924:1910));
                ResetPlace(enemy.site.pos+Vector3.back*(section==4?1.75f:3.4f),0);
                cameraTilt=camPitch=16;cameraZoom=6.5f;
            }
            Physics.SyncTransforms();delayBanner=delayNote=fade=0;
            Verify(page==Page.Play&&grounded&&!Occupied(pos),"performance start "+section);
        }
        void BenchInput(int section,float previous,float t)
        {
            bool At(float when)=>previous<when&&t>=when;
            move=Vector2.zero;heldSprint=false;cameraIdle+=Max(0,t-previous);
            if(section==0){
                if(At(.5f))tapUse=true;
                if(At(3.05f))HearthChoice(0);
                if(At(5.32f))HearthChoice(1);
                if(At(6.04f))HearthChoice(2);
                if(At(7.36f))HearthChoice(4);
            }else if(section==1){
                if(At(.5f)||At(3.81f))tapUse=true;
                if(At(1.52f))tapEcho=true;
                if(t>1.77f&&t<1.96f)move=Vector2.right;
                if(t>2.89f&&t<3.04f)move=Vector2.left;
                if(t>5.53f)cameraYaw=Heading(ValleyCraft.Book-pos);
            }else if(section==2){
                if(At(.28f))tapUse=true;
                if(t>.36f&&t<1.19f)move=Vector2.up;
                if(t>1.77f&&t<1.88f)move=Vector2.down;
                if(At(1.81f))tapDash=true;
                if(At(2.14f)||At(2.32f))AskGuard();
                if(At(2.62f))AskSeat(1);
                if(At(3.88f))AskMove(4);
                if(t>4.95f&&t<5.84f)move=new Vector2(.36f,1);
                if(At(6.03f))tapUse=true;
                if(At(6.53f))AskSeat(2);
            }else if(section==3){
                if(At(3.74f)||At(4.05f))tapJump=true;
            }else{
                if(section==5&&At(.19f))tapUse=true;
                if(At(.46f)||At(3.08f)||At(5.33f)||At(7.65f))AskMove(4);
                if(At(1.17f)||At(1.71f)||At(2.20f)||At(3.84f)||At(4.22f)||At(6.12f)||At(8.76f)||At(9.57f))AskMove(0);
                if(At(2.71f))AskSeat(1);
                if(At(4.94f))AskSeat(2);
                if(At(6.81f))AskSeat(3);
                if(At(7.13f)||At(8.29f))tapDash=true;
                if(t>6.94f&&t<7.33f)move=Vector2.left;
                if(t>8.15f&&t<8.47f)move=Vector2.right;
                if(At(9.22f))AskMove(5);
            }
        }
        IEnumerator PlayProof(bool film)
        {
            while(loading)yield return null;
            Verify(page==Page.Title&&field==hub&&Checking,"render harness");
            int w=1920,h=1080;
            if(film){w=1600;h=900;}
            var rt=RenderTexture.GetTemporary(w,h,24,RenderTextureFormat.ARGB32,RenderTextureReadWrite.Default,2);
            var pixels=film?new Texture2D(w,h,TextureFormat.RGB24,false):null;
            var old=RenderTexture.active;
            int frame=0;bool wasEnabled=cam.enabled;
            string folder=Path.Combine(Proof,"PlayFilm");
            if(film){Directory.CreateDirectory(folder);Time.captureFramerate=FilmHz;}
            var mix=film?new FilmMix(folder):null;
            try{
                Begin();cam.enabled=false;inspectBatch=true;
                cam.targetTexture=rt;cam.aspect=(float)w/h;
                QualitySettings.antiAliasing=2;
                double last=Time.realtimeSinceStartupAsDouble;
                int passes=film?1:4;
                // Exercise the same six sections after a complete warm run.
                for(int run=0;run<passes;run++){
                    for(int section=0;section<BenchName.Length;section++){
                        if(section==0&&Inside){ReturnHome();yield return null;}
                        if(section==4){
                            if(drill)ResetDrill(false);
                            Guard();Calm();ResetTrail();NearGate(1);
                            while(loading)yield return null;
                            Verify(Inside&&Zone==2,"benchmark enters flower gate");
                        }
                        if(section==3)ResetDrill(false);
                        PrepareBenchmark(section);
                        int pictures=0,contacts=0,guards=0;float distance=0;
                        int maxEngaged=0;var from=pos;
                        int oldCount=book.suppers;
                        long start=attackSerial;
                        string id=run+"-"+BenchName[section];
                        Debug.Log($"TIDE SEGMENT begin={id} film={film} startFrame={frame} viewport={w}x{h} msaa={rt.antiAliasing}");
                        string currentSegment=id;meterSegment="";
                        yield return null;mix?.Capture(false);
                        double begin=Time.realtimeSinceStartupAsDouble;last=begin;
                        float prev=-.001f;
                        for(;;){
                            double now=Time.realtimeSinceStartupAsDouble;
                            float time=film?pictures/(float)FilmHz:(float)(now-begin);
                            if(time>=BenchLength[section])break;
                            float dt=film?1f/FilmHz:Clamp((float)(now-last),.000001f,.10f);
                            last=now;meterSegment=currentSegment;
                            BenchInput(section,prev,time);
                            PlayFrame(dt,false);prev=time;
                            if(page!=Page.Play||loading)throw new InvalidOperationException($"Play capture interrupted {id} {page} {time}");
                            int engaged=0;foreach(var f in field.foes)if(f.engaged&&f.active)engaged++;
                            maxEngaged=Max(maxEngaged,engaged);if(InBattle)contacts++;if(GuardArmed)guards++;
                            distance+=Range(pos,from);from=pos;
                            field.cast.PrepareView(cam,false);
                            // Submit this pose after Unity has refreshed any newly
                            // selected skinned mesh. Preserve one yield per frame.
                            yield return null;
                            cam.Render();mix?.Capture(true);
                            if(film){
                                RenderTexture.active=rt;pixels.ReadPixels(new Rect(0,0,w,h),0,0,false);
                                File.WriteAllBytes(Path.Combine(folder,frame.ToString("D5")+".jpg"),pixels.EncodeToJPG(94));
                                RenderTexture.active=old;
                            }
                            frame++;pictures++;
                        }
                        EndFrameWindow("section");
                        meterSegment="";
                        var seconds=(Time.realtimeSinceStartupAsDouble-begin);
                        Debug.Log(FormattableString.Invariant($"TIDE SEGMENT end={id} film={film} frames={pictures} wall={seconds:F4} distance={distance:F3} handoffs={book.practice} meals={book.suppers-oldCount} hp={hp[current]:F1} maxEngaged={maxEngaged} enemyAttacks={attackSerial-start} battle={contacts} armed={guards} blocked={drillGuard} player={current}"));
                        if(section==0)Verify(!HearthOpen&&book.suppers==oldCount+1,"served in performance route "+id);
                        if(section==1)Verify(leverBrace&&Range(pos,ValleyCraft.Inner)<.31f,"window used in performance route "+id);
                        if(section==2)Verify(drill&&guards>0,"bridge drill in performance route "+id);
                        if(section==3)Verify(distance>15,"travel in performance route "+id);
                        if(section==4)Verify(contacts>0&&maxEngaged>=2,"enemy group in performance route "+id);
                        if(section==5)Verify(contacts>0&&maxEngaged>0,"boss in performance route "+id);
                    }
                }
                Debug.Log($"TIDE BENCH finished film={film} total={frame}");
            }finally{
                mix?.Dispose();
                meterSegment="";inspectBatch=false;cam.targetTexture=null;cam.enabled=wasEnabled;
                RenderTexture.active=old;RenderTexture.ReleaseTemporary(rt);Time.captureFramerate=0;
                if(pixels)Destroy(pixels);
            }
        }
    }
}
#endif
