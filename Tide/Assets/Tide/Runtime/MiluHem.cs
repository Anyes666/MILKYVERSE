// Milu's two front pleats have no separate knee joints. Their pitch is
// evaluated after foot placement, using the pose actually on screen.
using System.Collections.Generic;
using UnityEngine;

namespace Milk.Tide
{
    internal sealed partial class TideMotionIntent
    {
        Transform miluHips, miluThighL, miluThighR, miluShinL, miluShinR, miluFrontL, miluFrontR;

        void BindMiluHem(Dictionary<string, Transform> bones)
        {
            if (id != "milu") return;
            miluHips = bones["Hips"];
            miluThighL = bones["Thigh.L"];
            miluThighR = bones["Thigh.R"];
            miluShinL = bones["Shin.L"];
            miluShinR = bones["Shin.R"];
            miluFrontL = bones["Skirt1.FL"];
            miluFrontR = bones["Skirt1.FR"];
        }

        internal static float MiluPitch(Transform hips, Vector3 direction)
        {
            var v = hips.InverseTransformDirection(direction);
            return Mathf.Atan2(v.z, -v.y) * Mathf.Rad2Deg;
        }

        static float MiluLift(float thigh, float panel)
        {
            // Fitted to the inset fold near each front knee. A smaller
            // allowance at low pitch keeps the fold clear during pivots.
            float free = Mathf.SmoothStep(14.4f, 16f, Mathf.InverseLerp(28f, 50f, thigh));
            return Mathf.Clamp(.9f * thigh - free - panel, 0f, 29f);
        }

        internal void ApplyMiluHem()
        {
            if (!miluHips) return;
            float l = MiluPitch(miluHips, -miluFrontL.up);
            float r = MiluPitch(miluHips, -miluFrontR.up);
            float a = MiluLift(MiluPitch(miluHips, miluShinL.position - miluThighL.position), l);
            float b = MiluLift(MiluPitch(miluHips, miluShinR.position - miluThighR.position), r);
            // Adjacent folds share a centre seam. Carry a fraction of the
            // leading fold with it instead of splitting at the midline.
            float dl = Mathf.Max(a, b * .36f), dr = Mathf.Max(b, a * .36f);
            if (dl > 0) miluFrontL.localRotation = Quaternion.AngleAxis(-dl, Vector3.right) * miluFrontL.localRotation;
            if (dr > 0) miluFrontR.localRotation = Quaternion.AngleAxis(-dr, Vector3.right) * miluFrontR.localRotation;

            // The lamp rides low when leaning into a sprint. Bring both
            // upper arms around their common axis, preserving the grip.
            if (!prop || !armL || !armR) return;
            float lamp = miluHips.InverseTransformPoint(prop.position).y;
            float lift = Mathf.SmoothStep(0f, 17f, (.242f - lamp) / .055f)
                       * Mathf.SmoothStep(0f, 1f, Mathf.Max(l + dl, r + dr) / 22f);
            if (lift <= 0) return;
            var together = Quaternion.AngleAxis(-lift, armR.position - armL.position);
            armL.rotation = together * armL.rotation;
            armR.rotation = together * armR.rotation;
        }
    }
}
