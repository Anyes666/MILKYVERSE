#if UNITY_EDITOR
using System;
using System.Collections;
using System.IO;
using Unity.Collections;
using UnityEngine;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        // Record only Unity's own master bus. No loopback, microphone or host
        // volume controls. Saved separately for verification with the frames.
        sealed class FilmMix : IDisposable
        {
            readonly FileStream audio;
            readonly int rate,channels;
            readonly string folder;
            readonly bool running;
            float[] values=Array.Empty<float>();
            byte[] buffer=Array.Empty<byte>();
            float crest;
            long count,above;
            internal long Cursor=>count/channels;
            public FilmMix(string path)
            {
                folder=path;
                var config=AudioSettings.GetConfiguration();
                rate=config.sampleRate;
                channels=config.speakerMode switch {
                    AudioSpeakerMode.Mono=>1, AudioSpeakerMode.Quad=>4,
                    AudioSpeakerMode.Surround=>5,AudioSpeakerMode.Mode5point1=>6,
                    AudioSpeakerMode.Mode7point1=>8,_=>2
                };
                audio=File.Create(Path.Combine(path,"mix.f32le"));
                running=AudioRenderer.Start();
                Debug.Log($"TIDE MIX begin recording={running} rate={rate} channels={channels}");
            }
            public void Capture(bool keep)
            {
                if(!running)return;
                int samples=AudioRenderer.GetSampleCountForCaptureFrame()*channels;
                if(samples<=0)return;
                using var data=new NativeArray<float>(samples,Allocator.Temp,NativeArrayOptions.UninitializedMemory);
                if(!AudioRenderer.Render(data))throw new InvalidOperationException("Mix capture");
                if(!keep)return;
                if(values.Length!=samples){values=new float[samples];buffer=new byte[samples*4];}
                data.CopyTo(values);
                foreach(float v in values){
                    float m=Mathf.Abs(v);
                    if(m>crest)crest=m;
                    if(m>1)above++;
                }
                Buffer.BlockCopy(values,0,buffer,0,buffer.Length);
                audio.Write(buffer,0,buffer.Length);count+=samples;
            }
            public void Dispose()
            {
                if(running)AudioRenderer.Stop();
                audio.Dispose();
                string info=FormattableString.Invariant($"{rate},{channels},{count/channels},{crest:F7},{above}");
                File.WriteAllText(Path.Combine(folder,"mix.csv"),"rate,channels,samplesPerChannel,peak,overOne\n"+info+"\n");
                Debug.Log("TIDE MIX end "+info);
            }
        }

        // Matched dry demonstration. Same actor, same two normal attacks.
        // Fixture-only resets place the player in reach. Damage detection and
        // actual audio routing go through PlayFrame, not a sound lookup.
        IEnumerator ContactProof()
        {
            while(loading)yield return null;
            Verify(Checking&&page==Page.Title&&field==hub,"contact harness");
            int[] surfaces={0,1874,1878,1865,1889,1924};
            const int width=1440,height=810,span=84;
            var old=RenderTexture.active;
            var rt=RenderTexture.GetTemporary(width,height,24,RenderTextureFormat.ARGB32,RenderTextureReadWrite.Default,2);
            var image=new Texture2D(width,height,TextureFormat.RGB24,false);
            bool isolate=Environment.GetEnvironmentVariable("TIDE_CONTROL_HITS")=="1";
            var folder=Path.Combine(Proof,isolate?"PlayMaterials":"PlayContacts");
            Directory.CreateDirectory(folder);
            Time.captureFramerate=FilmHz;
            bool enabledBefore=cam.enabled;
            var audio=new FilmMix(folder);
            try{
                Begin();cam.enabled=false;inspectBatch=true;
                cam.targetTexture=rt;cam.aspect=(float)width/height;
                int serial=0;
                foreach(var receiver in surfaces){
                    int shore=receiver==1878||receiver==1865?1:receiver==1889||receiver==1924?2:0;
                    if(Zone!=shore){
                        if(Inside)ReturnHome();
                        NearGate(shore-1);
                        while(loading){yield return null;audio.Capture(false);}
                    }
                    Guard();ResetTrail();ResetWorkshop();Calm();
                    foreach(var a in field.foes)a.Home();
                    sound.StopForTravel();sound.Volumes(0,.83f,0,0);sound.StartMusic();
                    if(receiver==0){
                        book.party[0]=22;FreshParty();Equip(0,true);ResetPlace(Area.spawn,Area.yaw);
                    }else{
                        var target=field.foes.Find(a=>a.id==receiver);
                        Verify(target!=null,"material target "+receiver);
                        CombatSetup(target,22,receiver==1878?2f:1.42f);
                    }
                    int start=contactsLanded;
                    cameraTilt=camPitch=14;cameraZoom=4.6f;fade=delayNote=delayBanner=0;
                    yield return null;audio.Capture(false);
                    for(int i=0;i<span;i++){
                        // Also offer a matched control. Delay enemy counterattacks
                        // only for the second recording, preserving actual contacts.
                        if(isolate)foreach(var foe in field.foes)foe.cool=5;
                        if(i==12||i==27)AskMove(0);
                        PlayFrame(1f/FilmHz,false);
                        field.cast.PrepareView(cam,false);
                        yield return null;
                        cam.Render();audio.Capture(true);
                        RenderTexture.active=rt;
                        image.ReadPixels(new Rect(0,0,width,height),0,0,false);
                        File.WriteAllBytes(Path.Combine(folder,(serial++).ToString("D5")+".jpg"),image.EncodeToJPG(95));
                        RenderTexture.active=old;
                    }
                    int hits=contactsLanded-start;
                    Debug.Log($"TIDE DRY target={receiver} actor={current} hits={hits} isolated={isolate} begin={serial-span} end={serial}");
                    Verify(page==Page.Play&&current==22&&(receiver==0?hits==0:hits==2),"dry contact "+receiver);
                }
            }finally{
                audio.Dispose();
                inspectBatch=false;cam.targetTexture=null;cam.enabled=enabledBefore;
                RenderTexture.active=old;RenderTexture.ReleaseTemporary(rt);Time.captureFramerate=0;
                Destroy(image);
            }
        }
    }
}
#endif

