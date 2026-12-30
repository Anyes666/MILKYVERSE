using System.Collections.Generic;
using UnityEngine;

namespace Milk.Tide
{
    internal sealed partial class TideMotionIntent
    {
        // Both thighs and all eight first pleats are direct children of Hips.
        // Sample relative to that frame so a slope or a turn cannot lift the skirt.
        sealed class ShioriPleats
        {
            public Transform left, right, front, frontL, frontR, sideL, sideR, backL, back, backR;
            public Transform edge, edgeL, edgeR;
        }

        ShioriPleats shioriPleats;

        void BindShioriHem(Dictionary<string,Transform> bones)
        {
            if (id != "shiori") return;
            var p = new ShioriPleats();
            if (bones.TryGetValue("Thigh.L",out p.left) && bones.TryGetValue("Thigh.R",out p.right) &&
                bones.TryGetValue("Skirt1.F",out p.front) && bones.TryGetValue("Skirt2.F",out p.edge) &&
                bones.TryGetValue("Skirt1.FL",out p.frontL) && bones.TryGetValue("Skirt2.FL",out p.edgeL) &&
                bones.TryGetValue("Skirt1.FR",out p.frontR) && bones.TryGetValue("Skirt2.FR",out p.edgeR) &&
                bones.TryGetValue("Skirt1.L",out p.sideL) && bones.TryGetValue("Skirt1.R",out p.sideR) &&
                bones.TryGetValue("Skirt1.BL",out p.backL) && bones.TryGetValue("Skirt1.B",out p.back) &&
                bones.TryGetValue("Skirt1.BR",out p.backR))
                shioriPleats = p;
        }

        static float ShioriPitch(Quaternion q)
        {
            var up = q * Vector3.up;
            return Mathf.Atan2(up.z, up.y) * Mathf.Rad2Deg;
        }

        // Smooth positive part. Outside the contact band the authored rotation is untouched.
        static float ShioriLift(float delta, float radius)
        {
            if (delta <= -radius) return 0;
            if (delta >= radius) return delta;
            float x = delta + radius;
            return x*x/(4*radius);
        }

        static void ShioriFront(Transform pleat, Transform edge, float target)
        {
            var root = pleat.localRotation;
            var end = root * edge.localRotation;
            float lift = ShioriLift(target + ShioriPitch(root),4);
            float hem = ShioriLift(.54f*target + ShioriPitch(end),4)
                        - .35f*lift*Mathf.InverseLerp(35,65,target);
            if (lift == 0 && hem == 0) return;
            // The lower section can still hang from the knee during the highest stride.
            root = Quaternion.AngleAxis(-lift,Vector3.right)*root;
            pleat.localRotation = root;
            edge.localRotation = Quaternion.Inverse(root) * Quaternion.AngleAxis(-hem,Vector3.right) * end;
        }

        static void ShioriFan(Transform pleat, float target, float direction)
        {
            var q = pleat.localRotation;
            float d = ShioriLift(target - direction*ShioriPitch(q),3);
            if (d > 0) pleat.localRotation = Quaternion.AngleAxis(direction*d,Vector3.right)*q;
        }

        internal void ApplyShioriHem()
        {
            var p = shioriPleats;
            if (p == null) return;
            float l = -ShioriPitch(p.left.localRotation), r = -ShioriPitch(p.right.localRotation);
            float knee = Mathf.Max(l,r), rear = -Mathf.Min(l,r);
            if (knee < 6 && rear < 5) return;
            // The centre supports either knee. The unloaded side falls farther under gravity.
            float centre = knee-13 + .34f*Mathf.Max(0,knee-45);
            ShioriFront(p.front,p.edge,centre);
            ShioriFront(p.frontL,p.edgeL,Mathf.Max(.61f*centre,l-11 + .40f*Mathf.Max(0,l-45)));
            ShioriFront(p.frontR,p.edgeR,Mathf.Max(.61f*centre,r-11 + .40f*Mathf.Max(0,r-45)));
            ShioriFan(p.sideL,.55f*l-12,-1);
            ShioriFan(p.sideR,.55f*r-12,-1);
            if (rear > 5)
            {
                ShioriFan(p.backL,rear-9,1);
                ShioriFan(p.back,rear-9,1);
                ShioriFan(p.backR,rear-9,1);
            }
        }
    }
}

