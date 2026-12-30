using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;
namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        // Hand-over-sill climb. A normal upright capsule is too tall for the
        // aperture. Guide the feet and fold the legs only while traversing
        // the checked short span. Do not alter the wall collider or height.
        readonly Dictionary<string,Transform> vaultBones=new Dictionary<string,Transform>();
        Vector3 vaultFrom,vaultEdge,vaultGoal,vaultStartEye;
        Quaternion vaultStartView;
        bool vaulting,vaultIn;
        float vaultClock;
        const float VaultDuration=1.37f;
        void BeginVault(bool enter)
        {
            if(!WindowHeld||vaulting||!grounded||act>=0||evade>0)return;
            if(sashLift<.92f){Note("等窗扇抬稳",.73f);return;}
            var edge=enter?ValleyCraft.Outer:ValleyCraft.Inner;
            var dest=enter?ValleyCraft.Inner:ValleyCraft.Outer;
            if(!NextTo(pos,edge,1.19f)||!Landing(dest,out var stand)){
                Note("窗下还没有落稳的位置");return;
            }
            var normal=ValleyCraft.Out;
            if(Vector3.Dot(pos-ValleyCraft.Sill,normal)*(enter?1:-1)<.31f){
                Note("从窗框正面靠近");return;
            }
            Physics.SyncTransforms();
            if(Physics.Linecast(edge+Up*(ValleyCraft.Sill.y+.48f-edge.y),
                stand+Up*(ValleyCraft.Sill.y+.48f-stand.y),out var obstruction,Walls,QueryTriggerInteraction.Ignore)){
                Debug.Log($"TIDE window obstruction {obstruction.collider.transform.parent.name} at {obstruction.point} open={sashLift}");
                Note("窗扇还没有抬稳",.91f);return;
            }
            vaultStartEye=cam.transform.position;vaultStartView=cam.transform.rotation;
            lastSafe=pos;vaultFrom=pos;vaultEdge=edge;vaultGoal=stand;vaultClock=0;vaultIn=enter;vaulting=true;
            velocity=impulse=Vector3.zero;vertical=pace=0;goName="";expressLeft=0;Guard();
            vaultBones.Clear();foreach(var t in body.GetComponentsInChildren<Transform>(true))vaultBones[t.name]=t;
            sound.Latch(1874,1.08f);
        }
        static float Curve(float x,float a,float b)=>SmoothStep(0,1,InverseLerp(a,b,x));
        bool AdvanceVault(float dt)
        {
            if(!vaulting)return false;
            vaultClock+=dt;
            float t=Clamp01(vaultClock/VaultDuration);
            var from=Vector3.Lerp(vaultFrom,vaultEdge,Curve(t,0,.26f));
            var path=Vector3.Lerp(from,vaultGoal,Curve(t,.21f,.90f));
            var top=ValleyCraft.Sill.y+.19f;
            var arch=Curve(t,.125f,.419f)*(1-Curve(t,.717f,.964f));
            path.y=Lerp(path.y,top+.034f*Sin(PI*t),arch);
            yaw=MoveTowardsAngle(yaw,Heading(vaultGoal-vaultEdge),dt*647);
            pos=path;grounded=false;
            if(t<1)return true;
            bool success=Landing(vaultGoal,out var landed);
            pos=lastSafe=lastGround=success?landed:vaultEdge;
            vaulting=false;vaultBones.Clear();grounded=true;linger=.32f;
            camYaw=cameraYaw=Heading(cam.transform.forward);cameraTilt=camPitch=11;
            boom=Max(1.63f,Range(pos,cam.transform.position));focus=pos+Up*1.11f;
            landing=.15f;runFuel=Min(100,runFuel+10);pose.Snap();Guard();nextSearch=0;
            sound.Latch(1874,.84f);
            if(!success){Note("落脚处有阻挡，回到了窗下");return true;}
            if(vaultIn){
                var method=shadow==Press.Window?"借影接力，窗销已扣好":"撑杆接力，窗销已扣好";
                sillLatched=leverBrace=true;rackBrace=false;Erase(Press.Window);FinishedPractice(0,method);
            }else Note("从正门的架子能收回撑杆，再试一次");
            return true;
        }
        void FrameVault(ref Vector3 eye,ref Quaternion view)
        {
            // Hold the first view on the window frame, then reverse the
            // angle from the landing side. No spherecast enters the lintel.
            float t=Clamp01(vaultClock/VaultDuration);
            bool exterior=vaultIn?t<.562f:t>=.562f;
            var outward=ValleyCraft.Out;var tangent=Vector3.Cross(outward,Up);
            var lens=exterior?ValleyCraft.Sill+outward*3.45f+tangent*1.76f+Up*.29f:
                ValleyCraft.Sill-outward*2.58f+tangent*1.01f+Up*.17f;
            var look=Vector3.Lerp(pos+Up*(t<.26f||t>.78f?1f:.64f),ValleyCraft.Sill+Up*.38f,.27f);
            float approach=Curve(t,0,.21f);
            eye=Vector3.Lerp(vaultStartEye,lens,approach);
            view=Quaternion.Slerp(vaultStartView,Quaternion.LookRotation(look-eye),approach);
        }
        void WorkshopPose()
        {
            if(!vaulting||!vaultBones.TryGetValue("Hips",out var hips))return;
            float t=Clamp01(vaultClock/VaultDuration);
            var forward=pivot.forward;var right=pivot.right;
            float fold=Curve(t,.095f,.38f)*(1-Curve(t,.734f,.978f));
            hips.position+=Up*((.458f+pos.y)-hips.position.y)*fold;
            if(vaultBones.TryGetValue("Spine",out var spine))
                spine.rotation=Quaternion.AngleAxis(fold*57,right)*spine.rotation;
            if(vaultBones.TryGetValue("Neck",out var neck))
                neck.rotation=Quaternion.AngleAxis(-fold*24,right)*neck.rotation;
            // One knee leads, the second follows. Preserve the authored
            // longitudinal twist by rotating towards measured directions.
            void Flex(string part,string next,Vector3 direction,float weight)
            {
                if(!vaultBones.TryGetValue(part,out var a)||!vaultBones.TryGetValue(next,out var b))return;
                var q=Quaternion.FromToRotation(b.position-a.position,direction);
                a.rotation=Quaternion.Slerp(Quaternion.identity,q,weight)*a.rotation;
            }
            void Cross(string side,float s)
            {
                float lead=Sin((t-.48f)*PI*2)*s;
                Flex("Thigh"+side,"Shin"+side,forward+right*(s*.46f)+Up*(.04f+lead*.26f),fold);
                Flex("Shin"+side,"Foot"+side,-Up-forward*(.52f+lead*.34f),fold);
                Flex("UpperArm"+side,"Hand"+side,-Up+forward*(.63f-t)+right*(s*.21f),fold*.76f);
            }
            Cross(".L",-1);Cross(".R",1);
        }
    }
}
