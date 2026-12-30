#if UNITY_EDITOR
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        // One exterior seed only. Every subsequent point uses the game's
        // locomotion, floor query, sliding capsule and follow camera.
        void VerifyCraft()
        {
            Verify(Checking&&!loading&&page==Page.Play&&Area.valley&&Area.valley.sash,"craft setup");
            foreach(string path in new[]{"ValleyCraft/Joinery","ValleyGround/ValleyPaint","ValleyGround/ValleyWater","ValleyProps/ValleyPaint"}){
                var shader=Resources.Load<Shader>(path);
                Verify(shader&&shader.isSupported&&!UnityEditor.ShaderUtil.ShaderHasError(shader),"craft shader "+path);
            }
            var start=pos;float face=yaw,zoom=cameraZoom,look=cameraYaw,tilt=cameraTilt;
            bool slow=walking,run=heldSprint;
            var hinge=Area.valley.sash;var closed=hinge.localRotation;
            var saved=book;float now=clock,world=worldTime,view=renderClock,delay=autosave;
            bool dirty=changed;
            void MoveTo(Vector3 goal,string label)
            {
                bool arrived=WalkTo(goal,false);
                TickQA(13);
                Debug.Log($"TIDE CRAFT {label} target={goal} at={pos} grounded={grounded} occupied={Occupied(pos)}");
                if(!arrived||!grounded||Occupied(pos))Picture("craft-fault-"+label);
                Verify(arrived&&grounded&&!Occupied(pos)&&Range(pos,goal)<.47f&&Abs(pos.y-goal.y)<.19f,"craft walk "+label);
            }
            void Look(Vector3 target,string label,float yawOffset=12)
            {
                var delta=target-(pos+Up*1.14f);
                cameraYaw=Heading(delta)+yawOffset;
                cameraTilt=Clamp(Atan2(-delta.y,Flat(delta).magnitude)*Rad2Deg,-15,26);
                TickQA(27);
                Picture("craft-"+label);
                var uv=cam.WorldToViewportPoint(target);
                Verify(uv.z>cam.nearClipPlane&&uv.x>.035f&&uv.x<.965f&&uv.y>.03f&&uv.y<.97f,"craft framing "+label);
                Verify(!Physics.CheckSphere(cam.transform.position,.045f,Walls,QueryTriggerInteraction.Ignore),"craft wall "+label);
            }
            try{
                book=JsonUtility.FromJson<TideBook>(JsonUtility.ToJson(saved));
                Guard();Calm();ResetTrail();walking=heldSprint=false;cameraZoom=3.6f;
                ResetPlace(ValleyCraft.Outer,Heading(-ValleyCraft.Out));TickQA(12);
                Verify(grounded&&SafeEdge(pos),"craft foothold");
                Verify(Occupied(ValleyCraft.At(.34f,.58f))&&Occupied(ValleyCraft.Sill-Up),"craft furniture");
                Verify(Vector3.Distance(hinge.position,ValleyCraft.Sill+1.27f*Up)<.008f,"craft upper pivot");
                Look(ValleyCraft.Sill+Up*.39f,"sash",8);
                hinge.localRotation=Quaternion.Euler(72,0,0);
                Physics.SyncTransforms();
                Verify(Vector3.Dot(hinge.TransformDirection(Vector3.down),ValleyCraft.Out)>.93f,"craft hinge opens out");
                Verify(!Physics.Linecast(ValleyCraft.Outer+Up*1.55f,ValleyCraft.Inner+Up*1.4f,Walls),"craft window clear");
                for(int j=0;j<=13;j++)
                    Verify(Occupied(ValleyCraft.Sill+Up*(j*.1f-1.01f)),"craft sill blocks ordinary jumps");
                Picture("craft-awning");
                MoveTo(ValleyCraft.Porch,"porch");
                Look(ValleyCraft.Door+Up*1.35f,"porch",0);
                MoveTo(ValleyCraft.Threshold,"enter");
                MoveTo(ValleyCraft.Inner,"window");
                Look(ValleyCraft.Sill+Up*.43f,"creek",6);
                MoveTo(ValleyCraft.Book,"book");
                Look(ValleyCraft.At(.34f,.21f)+Up*1.24f,"books",-10);
                MoveTo(ValleyCraft.At(2.0f,-.395f),"east");
                Look(ValleyCraft.At(1.16f,.58f)+Up*1.12f,"side");
                MoveTo(ValleyCraft.At(1.78f,1.65f),"corner");
                MoveTo(ValleyCraft.At(-1.19f,1.58f),"rear");
                Look(ValleyCraft.At(.36f,.84f)+Up*.98f,"back");
                cameraYaw=-170;cameraTilt=11.5f;TickQA(36);
                inspectBatch=true;fade=delayNote=delayBanner=0;
                try{
                    int initialSeat=book.active;
                    foreach(var seat in new[]{initialSeat,initialSeat==0?2:0}){
                    Equip(seat,true);TickQA(45);fade=delayNote=delayBanner=0;
                    foreach(var screen in new[]{(1280,720),(1600,720),(1024,768)}){
                        Picture("craft-aisle-"+(seat==initialSeat?"":current+"-")+screen.Item1,screen.Item1,screen.Item2);
                        cam.aspect=(float)screen.Item1/screen.Item2;
                        var frame=cam.WorldToViewportPoint(pos+Up*1.13f);
                        var step=cam.WorldToViewportPoint(pos+Ahead(camYaw)*.82f+Up*.034f);
                        var bottom=cam.WorldToViewportPoint(ValleyCraft.Threshold+Up*.08f);
                        cam.ResetAspect();
                        Debug.Log($"TIDE AISLE {screen.Item1} actor={current} pivot={frame} arm={boom} step={step} exit={bottom}");
                        Verify(bottom.z>.18f&&bottom.x>.08f&&bottom.x<.92f&&bottom.y>.08f&&bottom.y<.91f,"exit visible from aisle "+bottom);
                        Verify(step.z>.18f&&step.x>.08f&&step.x<.92f&&step.y>.09f&&step.y<.94f,"clear next step "+step);
                        Verify(frame.z>.18f&&frame.x>.105f&&frame.x<.895f&&frame.y>.1f&&frame.y<.9f,"visible shoulder in aisle");
                    }
                    }
                    Equip(initialSeat,true);
                }finally{inspectBatch=false;}
                MoveTo(ValleyCraft.At(-1.25f,-.395f),"west");
                Look(ValleyCraft.At(-2.29f,0)+Up*.934f,"ledger",33);
                MoveTo(ValleyCraft.Threshold,"leave");
                MoveTo(ValleyCraft.Porch,"out");
                MoveTo(ValleyCraft.Outer,"return");
                Debug.Log("TIDE CRAFT walk loop complete");
            }
            finally{
                hinge.localRotation=closed;
                Physics.SyncTransforms();
                book=saved;Calm();Guard();ResetTrail();walking=slow;heldSprint=run;
                cameraZoom=zoom;ResetPlace(start,face);camYaw=cameraYaw=look;camPitch=cameraTilt=tilt;
                worldTime=world;clock=now;renderClock=view;autosave=delay;changed=dirty;
                RenderPose(0);FollowCamera(Step);
            }
        }
    }
}
#endif
