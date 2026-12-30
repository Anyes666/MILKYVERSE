using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    internal sealed partial class TideMotionIntent
    {
        Transform serennaHip, serennaFrontBone, serennaKneeL, serennaKneeR;
        SerennaPanel[] serennaFront;

        readonly struct SerennaPanel
        {
            readonly Transform upper, lower;
            internal SerennaPanel(Dictionary<string,Transform> bones, string suffix, string panel="Skirt")
            {
                upper=bones[panel+"1."+suffix];
                lower=bones[panel+"2."+suffix];
            }

            // The upper panel opens about the hip. Counter-rotate the second
            // segment about its own seam so the hem falls back under gravity.
            internal void Lift(Quaternion raise, Quaternion fold)
            {
                var q=upper.localRotation;
                upper.localRotation=raise*q;
                lower.localRotation=(Quaternion.Inverse(q)*fold*q)*lower.localRotation;
            }
        }

        internal void BindSerennaHem(Dictionary<string,Transform> bones)
        {
            if(id!="serenna")return;
            serennaHip=bones["Hips"];
            serennaFrontBone=bones["Skirt1.F"];
            serennaKneeL=bones["Shin.L"];
            serennaKneeR=bones["Shin.R"];
            serennaFront=new[] {
                new SerennaPanel(bones,"F"), new SerennaPanel(bones,"FL"), new SerennaPanel(bones,"FR"),
                new SerennaPanel(bones,"FR","Cape"),
                new SerennaPanel(bones,"L"), new SerennaPanel(bones,"R"), new SerennaPanel(bones,"R","Cape")
            };
        }

        // Sample after leg IK and secondary motion, before floor gathering.
        // Every Serenna clip resamples both panel rotations on the next tick.
        internal void ApplySerennaHem()
        {
            if(serennaFront==null)return;
            var left=serennaHip.InverseTransformPoint(serennaKneeL.position);
            var right=serennaHip.InverseTransformPoint(serennaKneeR.position);
            float l=Atan2(left.z,-left.y)*Rad2Deg, r=Atan2(right.z,-right.y)*Rad2Deg;
            float leading=Max(l,r);
            if(leading<=7)return;
            // Round the handoff as the two knees exchange the lead. The first
            // seven degrees belong to idle sway, with a smooth onset after that.
            float overlap=Max(0,1-Abs(l-r)/12);
            var facing=serennaFrontBone.localRotation*Vector3.forward;
            float opening=Atan2(facing.y,facing.z)*Rad2Deg;
            float extra=Clamp(leading+3*overlap*overlap-3-opening,0,41)
                        *SmoothStep(0,1,(leading-7)/7);
            if(extra<=.001f)return;
            var raise=Quaternion.AngleAxis(-extra,Vector3.right);
            var fold=Quaternion.AngleAxis(1.16f*extra,Vector3.right);
            // The right-hand lining is shared by Skirt.FR and Cape.FR.
            // Raise these together to avoid exposing the reverse of the fold.
            for(int i=0;i<4;i++)serennaFront[i].Lift(raise,fold);
            // Carry a fraction into the adjacent side seams. Keep the rear
            // train on its authored tracks.
            extra*=.24f;
            raise=Quaternion.AngleAxis(-extra,Vector3.right);
            fold=Quaternion.AngleAxis(1.16f*extra,Vector3.right);
            for(int i=4;i<7;i++)serennaFront[i].Lift(raise,fold);
        }
    }
}
