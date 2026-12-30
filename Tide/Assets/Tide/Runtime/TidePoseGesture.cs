using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    // All targets live in the actor frame. Arm lengths come from the live
    // joints. Socket coordinates are taken from the unmodified bind mesh.
    internal sealed partial class TideMotionIntent
    {
        Transform shoulderL, hammerHead, rod, lineEnd;
        Transform skirt, skirtFront, skirtBack, ribbon, hairL, hairR, hairC;
        Vector3 lineScale, endScale;
        float carry, sprintAge, releaseAge, returnWeight, turnBack, glanceTime;
        bool carrying, longLook;

        void BindGesture(Dictionary<string,Transform> bones)
        {
            Transform Find(string key)=>bones.TryGetValue(key,out var found)?found:null;
            shoulderL=Find("Shoulder.L");hammerHead=Find("HammerTip.R");
            rod=Find("Rod.R");lineEnd=Find("LineEnd.C");
            skirt=Find("Skirt1.L");skirtFront=Find("Skirt1.FL");skirtBack=Find("Skirt1.BL");
            ribbon=Find("Ribbon1.L");hairL=Find("Hair1.L");hairR=Find("Hair1.R");hairC=Find("Hair1.C");
            if(line&&lineEnd){lineScale=line.localScale;endScale=lineEnd.localScale;}
        }

        // The line has sparse scale channels. Never feed the previous
        // shortened filament into a sampled clip or an interrupted cast.
        internal void RestoreLine()
        {
            if(!line||!lineEnd)return;
            line.localScale=lineScale;lineEnd.localScale=endScale;
            line.localPosition=lineRest;
        }

        void ResetGesture()
        {
            carry=sprintAge=returnWeight=turnBack=glanceTime=0;releaseAge=10;
            longLook=carrying=false;RestoreLine();
        }

        void AdvanceGesture(float dt,float speed,bool grounded,bool action,bool stopping)
        {
            bool dash=grounded&&!action&&speed>(carrying?3.82f:4.23f);
            if(dash)
            {
                if(!carrying)sprintAge=0;
                sprintAge+=dt;
                carry=MoveTowards(carry,1,dt/(id=="tide_hammer"?.22f:id=="tide_reel"?.37f:.19f));
                releaseAge=10;
            }
            else
            {
                if(carrying){releaseAge=0;returnWeight=carry;}
                releaseAge+=dt;
                // Keep the loaded wrist moving after the last stride. An
                // attack, dodge or take-off cancels the recovery immediately.
                float duration=id=="tide_hammer"?.85f:id=="tide_reel"?.60f:.36f;
                float rest=id=="tide_hammer"?.30f:.045f;
                carry=Min(carry,returnWeight*(1-SmoothStep(0,1,InverseLerp(rest,duration,releaseAge))));
                if(action||!grounded)carry=MoveTowards(carry,0,dt*(action?21:11));
            }
            carrying=dash;
            if(stopping)
            {
                longLook=stopLook>.30f;
                glanceTime=0;
            }
            if(action||!grounded||speed>.07f||glanceTime>5.5f)longLook=false;
            if(longLook)glanceTime+=dt;
            // A short settling beat precedes one deliberate look back. A new
            // input cancels it even between two samples of an idle cycle.
            turnBack=MoveTowards(turnBack,longLook?1:0,dt*(action?20:8));
        }

        void LookOverShoulder()
        {
            if(turnBack<=0||glanceTime<2.46f)return;
            float Sweep(float delay)=>turnBack*SmoothStep(0,1,(glanceTime-2.46f-delay)/.69f)
                                     *(1-SmoothStep(0,1,(glanceTime-4.08f-delay)/.92f));
            float eyes=Sweep(0),collar=Sweep(.10f),body=Sweep(.22f);
            float torque=id switch {
                "tide_hammer"=>-72, "tide_swift"=>-66, "tide_petal"=>-64, "tide_reel"=>-70,
                "mio"=>-44,"milu"=>-42,"serenna"=>-38,_=>-48};
            Rotate(spine,-1.3f*body,.105f*torque*body,.7f*body);
            Rotate(chest,-1.1f*body,.17f*torque*body,-1.2f*body);
            Rotate(neck,1.5f*collar,.265f*torque*collar,2*collar);
            Rotate(head,-2.5f*eyes,.46f*torque*eyes,-2.8f*eyes);
            if(id=="tide_swift")
            {
                Rotate(armR,12*collar,13*body,0);
                Rotate(handR,3*eyes,0,0);
            }
            // Long locks drag behind the skull; the same delayed return
            // avoids flinging the lower half through the shoulder.
            if(id=="tide_petal"||id=="tide_reel"||id=="tide_hammer")
            {
                float yaw=torque*(.43f*Sweep(.34f)-.71f*eyes);
                Rotate(hairC,2*eyes,yaw,0);
                Rotate(hairL,2*eyes,yaw,0);
                // The angler's ponytail is on the same side as the rod. Let
                // its base trail behind while the chin crosses the shoulder.
                if(id=="tide_reel")Rotate(hairR,9*eyes,yaw+33*eyes,0);
                else Rotate(hairR,2*eyes,yaw,0);
            }
        }

        // Reach a wrist target with a fixed elbow plane. Clamp to the actual
        // annulus of the two bones, leaving the final few degrees unlocked.
        // Blend in joint space so partial grips never stretch an arm.
        void Reach(Transform upper,Transform lower,Transform hand,Vector3 target,
                   Vector3 guide,Quaternion wrist,float weight)
        {
            if(weight<=.0001f)return;
            var a=upper.position;
            var v=target-a;
            float length=v.magnitude;
            if(length<.0001f)return;
            var axis=v/length;
            float u=Vector3.Distance(a,lower.position),l=Vector3.Distance(lower.position,hand.position);
            float reach=Clamp(length,Abs(u-l)+.001f,u+l-.001f);
            float along=(u*u-l*l+reach*reach)/(2*reach);
            var side=Vector3.ProjectOnPlane(basis*guide,axis);
            if(side.sqrMagnitude<.00001f)side=Vector3.ProjectOnPlane(lower.position-a,axis);
            var elbow=axis*along+side.normalized*Sqrt(Max(.00001f,u*u-along*along));
            var top=upper.localRotation;var mid=lower.localRotation;var end=hand.localRotation;
            upper.rotation=Quaternion.FromToRotation(lower.position-a,elbow)*upper.rotation;
            lower.rotation=Quaternion.FromToRotation(hand.position-lower.position,axis*reach-elbow)*lower.rotation;
            hand.rotation=wrist;
            if(weight>=1)return;
            upper.localRotation=Quaternion.Slerp(top,upper.localRotation,weight);
            lower.localRotation=Quaternion.Slerp(mid,lower.localRotation,weight);
            hand.localRotation=Quaternion.Slerp(end,hand.localRotation,weight);
        }

        void CarryHammer(float phase,float bank)
        {
            if(carry<=0||!hammerHead||!prop)return;
            float w=SmoothStep(0,1,carry);
            float swing=Sin(2*PI*phase-.93f);
            float brace=(1-SmoothStep(0,1,(sprintAge-.83f)/.42f))*(1-SmoothStep(0,1,releaseAge<1?releaseAge/.18f:0));
            float dip=Sin(PI*Clamp01(releaseAge/.58f));
            if(releaseAge>=.58f)dip=0;
            var shaft=hammerHead.localPosition.normalized;
            var direction=new Vector3(.62f+.25f*brace+.10f*Abs(bank),-.10f+.055f*swing-.75f*dip,-.78f+.30f*brace);
            var aim=basis*Quaternion.FromToRotation(shaft,direction);
            var grip=chest.position+basis*new Vector3(.222f-.103f*brace+.047f*Abs(bank),
                -.097f+.023f*brace+.012f*swing-.062f*dip,.080f+.086f*brace+.014f*swing+.055f*dip);
            Reach(armR,foreR,handR,grip-aim*(prop.localPosition*actor.lossyScale.x),
                new Vector3(.46f,-.72f,-1),aim,w);
            float touch=w*brace;
            if(touch<=0)return;
            Rotate(shoulderL,0,20* touch,0);
            // Cross-section at 14 cm below the main grip, including the
            // measured offset between the carved shaft and HammerTip.R.
            var wood=prop.TransformPoint(new Vector3(-.051f,-.034f,.074f));
            var palm=new Vector3(.001f,-.046f,.023f);
            var cup=basis*Quaternion.FromToRotation(palm,new Vector3(.78f,-.29f,.58f));
            Reach(armL,foreL,handL,wood-cup*(palm*actor.lossyScale.x),new Vector3(-.84f,-1,-.18f),cup,touch);
        }

        void ShieldBrim(float phase,float bank)
        {
            if(carry<=0)return;
            float w=SmoothStep(0,1,carry);
            float gust=Sin(2*PI*phase-.44f);
            // The folded bird shares Hand.R with the fingertips. Press at
            // the outer edge first, then lead it clear of the eye line.
            float touch=1-SmoothStep(0,1,(sprintAge-.38f)/.38f);
            var target=head.position+basis*new Vector3(.153f-.002f*touch+.012f*Abs(bank),
                -.184f+.390f*touch+(.014f-.010f*touch)*gust,.314f-.199f*touch+(.022f-.018f*touch)*gust);
            var wrist=basis*Quaternion.Euler(14-48*touch,-27+16*touch,-4+5*gust);
            Reach(armR,foreR,handR,target,new Vector3(.74f,-.68f,.68f),wrist,w);
        }

        void GatherPetals(float phase,float bank)
        {
            if(carry<=0||!skirt||!skirtFront)return;
            float w=SmoothStep(0,1,carry);
            float lift=(28+2*Sin(2*PI*phase-.7f)+5*Abs(bank))*w;
            Rotate(skirt,1.2f*w,4*w,-lift);
            Rotate(skirtFront,-3*w,0,-.56f*lift);
            Rotate(skirtBack,4*w,0,-.65f*lift);
            Rotate(ribbon,6*w,0,-.29f*lift);
            // The edge stitch spans two panels; use the same weights as
            // the visible skirt so it does not slide when those parts fan.
            var hem=.8211185f*skirt.TransformPoint(new Vector3(-.137958f,-.112115f,.028552f))+
                    .1788815f*skirtFront.TransformPoint(new Vector3(-.156703f,-.112115f,-.016703f));
            var fingers=new Vector3(-.029857f,-.056421f,.005983f);
            var wrist=basis*Quaternion.Euler(4,-16,39);
            Reach(armL,foreL,handL,hem-wrist*(fingers*actor.lossyScale.x),
                  new Vector3(-.86f,-.15f,-.66f),wrist,w);
        }

        static readonly Vector3 RodSeam=new Vector3(-.087f,.077f,-.103f);
        static readonly Vector3 LineSeam=new Vector3(.072f,-.055f,.050f);
        static readonly Vector3 Tether=new Vector3(-.568f,-.149f,.495f);
        void ReelIn(float phase,float bank)
        {
            if(!rod||!line||!lineEnd||!tail||!tip)return;
            if(turnBack>0&&glanceTime>2.46f)
            {
                float look=turnBack*SmoothStep(0,1,(glanceTime-2.46f)/.69f)*(1-SmoothStep(0,1,(glanceTime-4.30f)/.91f));
                var offset=basis*new Vector3(-.17f,.099f,.085f)*look;
                var mount=tip.TransformPoint(RodSeam);
                Rotate(armR,-look,-4*look,8*look);
                line.position+=tip.TransformPoint(RodSeam)-mount;
                Rotate(lineMid,-19*look,0,0);
                tail.position+=offset;
            }
            if(carry<=0)return;
            float w=SmoothStep(0,1,carry);
            float glide=Sin(2*PI*phase-.87f);
            // Roll the curved upper section out of the ponytail and lay the
            // tip behind the runner. The rod stays on its original socket.
            var anchor=tip.TransformPoint(RodSeam);
            var grip=basis*Quaternion.Euler(-46+2.8f*glide,-4-7*bank,-6);
            handR.rotation=Quaternion.Slerp(handR.rotation,grip,w);
            var joint=tip.TransformPoint(RodSeam);
            var aim=new Vector3(.079f-.27f*bank,-.282f+.024f*glide,.083f+.044f*glide);
            // Three connected spans move as one shortening curve. Anchor the
            // first blended ring at the physical tip, then move the fish so
            // the last ring still meets the animated fin.
            var initial=line.rotation;
            var coil=basis*Quaternion.AngleAxis(63,aim)*Quaternion.FromToRotation(Tether,aim);
            var rotation=Quaternion.Slerp(initial,coil,w);
            var span=Tether*actor.lossyScale.x;
            var oldTip=line.TransformPoint(LineSeam);
            var error=lineEnd.position-anchor-initial*span;
            float ratio=Lerp(1,aim.magnitude/span.magnitude,w);
            // Route the returning fish around the back of the body. A straight
            // blend from the left palm to the trailing tip would cross the torso.
            var curve=rotation*(span*ratio);
            var arc=curve+basis*new Vector3(-.06f,.055f,-.29f)*(4*w*(1-w));
            rotation=Quaternion.FromToRotation(curve,arc)*rotation;
            ratio=arc.magnitude/span.magnitude;
            line.rotation=rotation;
            line.localScale=lineScale*ratio;
            line.position+=joint+(oldTip-anchor)*(1-w)-line.TransformPoint(LineSeam);
            lineEnd.rotation=Quaternion.Slerp(lineEnd.rotation,rotation,w);
            lineEnd.localScale=endScale*ratio;
            tail.position+=joint+arc+error*(1-w)-lineEnd.position;
            Rotate(armL,12*w,-3*w,-7*w);
        }
    }
}
