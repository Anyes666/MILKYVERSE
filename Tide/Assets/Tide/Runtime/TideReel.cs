#if UNITY_EDITOR
using System.Collections;
using System.IO;
using System.Text;
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        // Editor-only contact sheet in motion. This drives the runtime turntable
        // and motor, two physics ticks per image, with no pose or eyelid override.
        IEnumerator MotionReel()
        {
            while(loading)yield return null;
            Verify(field==hub&&page==Page.Title,"reel title");
            if(System.Environment.GetEnvironmentVariable("MILK_TIDE_REEL")=="motion13"){
                var takes=MotionTakes();
                while(takes.MoveNext())yield return takes.Current;
                yield break;
            }
            bool rosterReel=System.Environment.GetEnvironmentVariable("MILK_TIDE_REEL")=="roster";
            string folder=Path.Combine(Proof,rosterReel?"MotionRoster":"Motion");
            Directory.CreateDirectory(folder);
            int frame=0;
            int w=rosterReel?768:1440,h=rosterReel?432:810;
            var rt=RenderTexture.GetTemporary(w,h,24,RenderTextureFormat.ARGB32,RenderTextureReadWrite.Default,rosterReel?2:4);
            var tex=new Texture2D(w,h,TextureFormat.RGB24,false);
            var before=RenderTexture.active;
            bool cameraWasEnabled=cam.enabled;
            if(rosterReel)cam.enabled=false; // Shoot explicitly, once per output image.
            Time.captureFramerate=30;
            void Shoot()
            {
                cam.targetTexture=rt;cam.aspect=(float)w/h;
                cam.Render();RenderTexture.active=rt;
                tex.ReadPixels(new Rect(0,0,w,h),0,0,false);
                File.WriteAllBytes(Path.Combine(folder,frame.ToString("D4")+".jpg"),tex.EncodeToJPG(rosterReel?92:96));
                frame++;
                RenderTexture.active=before;cam.targetTexture=null;
            }
            try{
                cam.aspect=(float)w/h; // Size the stage backdrop for the capture before its first tick.
                Begin();TickQA(25);
                if(rosterReel){
                    var shots=RosterReel(folder,Shoot);
                    while(shots.MoveNext())yield return shots.Current;
                    Verify(frame==13*180,"roster reel frame count");
                    Debug.Log("TIDE QA roster motion reel frames="+frame);
                    yield break;
                }
                Panel(Page.Party);
                Preview(23);portraitZoom=targetZoom=1;
                for(int i=0;i<150;i++){
                    galleryYaw=-30+56*SmoothStep(0,1,i/132f);
                    if(i==105)portraitZoom=0;
                    TickQA(2);yield return null;Shoot();
                }
                for(int i=0;i<210;i++){
                    if(i==0)PreviewMove(1);
                    if(i==76)PreviewMove(2);
                    if(i==138)PreviewMove(3);
                    galleryYaw=26+63*SmoothStep(0,1,i/135f)-41*SmoothStep(0,1,(i-150)/61f);
                    TickQA(2);yield return null;Shoot();
                }
                foreach(int hero in new[]{21,22,24,23}){
                    Preview(hero);
                    for(int i=0;i<93;i++){
                        galleryYaw=-23+40*SmoothStep(0,1,i/93f);
                        if(i==8)PreviewMove(4);
                        if(i==48)PreviewMove(7);
                        TickQA(2);yield return null;Shoot();
                    }
                }
                Choose();Verify(current==23,"reel party");
                TickQA(20);
                for(int i=0;i<240;i++){
                    heldSprint=i>=39&&i<78;
                    if(i==95)AskMove(4);
                    if(i==146){power[current]=100;AskMove(5);}
                    TickQA(2,i<78?Vector2.up:Vector2.zero);
                    Verify(field==hub&&!loading,"reel movement");
                    yield return null;Shoot();
                }
                Debug.Log("TIDE QA motion reel frames="+frame);
            }finally{
                RenderTexture.active=before;cam.targetTexture=null;cam.ResetAspect();cam.enabled=cameraWasEnabled;
                RenderTexture.ReleaseTemporary(rt);Destroy(tex);Time.captureFramerate=0;
            }
        }

        IEnumerator RosterReel(string folder,System.Action shoot)
        {
            const int portraitFrames=32,travelFrames=66,fightFrames=82;
            const int walkEnd=16,runEnd=32,sprintEnd=54;
            var index=new StringBuilder("id\tname\tportrait\tmove\tcombat\tend\n");
            int next=0;
            for(int hero=12;hero<roster.cards.Length;hero++){
                var card=roster.cards[hero];
                // Independent takes at unbuffed speed. The paper swallow's
                // tailwind intentionally persists across swaps in ordinary play.
                Calm();ResetTrail();ClearEffects();FreshParty();
                ResetPlace(Area.spawn,Area.yaw);
                Panel(Page.Party);
                Preview(hero);
                Verify(exhibit&&samplePose!=null,"reel portrait "+card.id);
                portraitZoom=targetZoom=1;
                WarmRosterPortrait();
                for(int i=0;i<portraitFrames;i++){
                    galleryYaw=-22+44*SmoothStep(0,1,i/(portraitFrames-1f));
                    TickQA(2);yield return null;shoot();
                }
                Choose();
                Verify(current==hero&&page==Page.Play,"reel equipped "+card.id);
                ResetPlace(Area.spawn,Area.yaw);

                for(int i=0;i<travelFrames;i++){
                    walking=i<walkEnd;
                    heldSprint=i>=runEnd&&i<sprintEnd;
                    TickQA(2,i<sprintEnd?Vector2.up:Vector2.zero);
                    if(i==walkEnd-1)Verify(pace>.8f&&pace<1.9f,"reel walk "+card.id);
                    if(i==runEnd-1)Verify(pace>2.6f&&pace<3.5f,"reel run "+card.id);
                    if(i==sprintEnd-1)Verify(pace>4.7f,"reel sprint "+card.id);
                    yield return null;ShootReelSide(shoot,false,1-SmoothStep(0,1,i/32f));
                }
                Verify(grounded&&pace<.1f&&field==hub&&page==Page.Play,"reel stop "+card.id);

                bool skillSeen=false,burstAsked=false,burstSeen=false;
                AskMove(4);
                for(int i=0;i<fightFrames;i++){
                    if(skillSeen&&act<0&&!burstAsked){power[current]=100;AskMove(5);burstAsked=true;}
                    TickQA(2);
                    skillSeen|=act==4;
                    burstSeen|=act==5;
                    yield return null;ShootReelSide(shoot,true);
                }
                Verify(skillSeen&&burstSeen&&act<0,"reel combat recovery "+card.id);
                int move=next+portraitFrames,combat=move+travelFrames,end=combat+fightFrames;
                index.AppendLine($"{card.id}\t{card.display}\t{next}\t{move}\t{combat}\t{end}");
                next=end;
                Debug.Log($"TIDE QA roster reel {hero-11}/13 {card.id} frames={next}");
            }
            File.WriteAllText(Path.Combine(folder,"chapters.tsv"),index.ToString());
        }

        // Start the portrait before its first authored blink; StudioTick still
        // advances the standard preview clock and samples each pose at 60 Hz.
        void WarmRosterPortrait()
        {
            foreach(var renderer in exhibit.GetComponentsInChildren<Renderer>()){
                foreach(var material in renderer.sharedMaterials){
                    if(!material||!material.IsKeywordEnabled("TIDE_PORTRAIT"))continue;
                    float first=material.GetVector("_BlinkTiming").x;
                    TickQA(Max(0,FloorToInt((first-.37f)/Step)));
                    return;
                }
            }
        }

        void ShootReelSide(System.Action shoot,bool combat,float arrival=0)
        {
            var camera=cam.transform;
            Vector3 previousEye=camera.position;
            Quaternion previousAngle=camera.rotation;
            float previousFov=cam.fieldOfView;
            Vector3 forward=Ahead(Area.yaw),side=Ahead(Area.yaw+90);
            float stature=Hero.height;
            Vector3 subject=pivot.position+Up*(stature*.50f)+(combat?forward*.65f:Vector3.zero);
            Vector3 offset=combat?side*2.45f+forward*1.6f+Up*1.46f:side*2.6f+forward*.92f+Up*.63f;
            // Avoid the lamp beyond the third lunge and look past the
            // stationary courier during the opening half-turn.
            if(!combat)offset=Quaternion.AngleAxis(-43*arrival,Up)*offset;
            if(Physics.SphereCast(subject,.10f,offset.normalized,out var hit,offset.magnitude,Walls,QueryTriggerInteraction.Ignore))
                offset=offset.normalized*Max(.55f,hit.distance-.12f);
            camera.position=subject+offset;
            camera.LookAt(subject);
            // A turn in the camp lane puts a short fence behind the camera.
            // Preserve head and toe room even when the sphere cast shortens the arm.
            float radius=combat?Clamp(stature*.90f,1.16f,1.49f):Max(1.30f,stature*.80f);
            cam.fieldOfView=Clamp(2*Rad2Deg*Atan(radius/Max(offset.magnitude,.1f)),combat?43:54,72);
            try{
                field.beacon.Tick(0,cam,pos,false);
                fx.Tick(0,cam,false);
                shoot();
            }
            finally{camera.SetPositionAndRotation(previousEye,previousAngle);cam.fieldOfView=previousFov;}
        }
    }
}
#endif
