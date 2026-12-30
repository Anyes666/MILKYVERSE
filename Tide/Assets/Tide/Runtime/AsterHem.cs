using System.Collections.Generic;
using UnityEngine;

namespace Milk.Tide
{
    internal sealed partial class TideMotionIntent
    {
        const float AsterDiagonal = .70710678f;
        const float AsterHemLimit = 23f;
        Transform asterHip, asterKneeLeft, asterKneeRight;
        AsterHemPanel[] asterHem;
        float[] asterSpread;
        void ResetAsterHem()
        {
            if (asterSpread != null) System.Array.Clear(asterSpread,0,asterSpread.Length);
        }

        readonly struct AsterHemPanel
        {
            readonly Transform upper, lower;
            readonly Vector3 axis;
            readonly Vector2 influence;

            internal AsterHemPanel(Transform upper, Transform lower, Vector3 axis, Vector2 influence)
            {
                this.upper = upper;
                this.lower = lower;
                this.axis = axis;
                this.influence = influence;
            }

            internal void Open(Vector2 lead,ref float spread,float dt)
            {
                float degrees = Mathf.Min(AsterHemLimit, Vector2.Dot(lead, influence));
                // Follow the knee immediately on lift. Settle over a few
                // fixed steps instead of snapping shut at the end of a kick.
                if(dt>0) degrees = Mathf.Max(degrees, spread - 600f * dt);
                spread = degrees;
                if (degrees <= 0f) return;
                Quaternion sampled = upper.localRotation;
                upper.localRotation = Quaternion.AngleAxis(degrees, axis) * sampled;
                // Fold back at the lower seam so the skirt keeps its downward drape.
                Quaternion fold = Quaternion.AngleAxis(-1.35f * degrees, axis);
                lower.localRotation = Quaternion.Inverse(sampled) * fold * sampled * lower.localRotation;
            }
        }

        internal void BindAsterHem(Dictionary<string, Transform> bones)
        {
            if (id != "aster") return;
            if (!bones.TryGetValue("Hips", out asterHip) ||
                !bones.TryGetValue("Shin.L", out asterKneeLeft) ||
                !bones.TryGetValue("Shin.R", out asterKneeRight)) return;

            var panels = new List<AsterHemPanel>(7);
            Add("F", Vector3.left, .56f, .56f);
            Add("FL", new Vector3(-AsterDiagonal, 0, -AsterDiagonal), 1, 0);
            Add("L", Vector3.back, .40f, 0);
            Add("BL", new Vector3(AsterDiagonal, 0, -AsterDiagonal), .10f, 0);
            Add("BR", new Vector3(AsterDiagonal, 0, AsterDiagonal), 0, .10f);
            Add("R", Vector3.forward, 0, .40f);
            Add("FR", new Vector3(-AsterDiagonal, 0, AsterDiagonal), 0, 1);
            if (panels.Count == 7) { asterHem = panels.ToArray(); asterSpread = new float[7]; }

            void Add(string suffix, Vector3 axis, float left, float right)
            {
                if (bones.TryGetValue("Skirt1." + suffix, out var upper) &&
                    bones.TryGetValue("Skirt2." + suffix, out var lower) &&
                    upper.parent == asterHip && lower.parent == upper)
                    panels.Add(new AsterHemPanel(upper, lower, axis, new Vector2(left, right)));
            }
        }

        internal void ApplyAsterHem(float dt)
        {
            if (asterHem == null) return;
            var lead = new Vector2(
                AsterKneeLead(asterHip.InverseTransformPoint(asterKneeLeft.position)),
                AsterKneeLead(asterHip.InverseTransformPoint(asterKneeRight.position)));
            // Compose with this frame's clip and cloth motion. The animation
            // samples both skirt rotations again before the next application.
            for(int i=0;i<asterHem.Length;++i)asterHem[i].Open(lead,ref asterSpread[i],dt);
        }

        static float AsterKneeLead(Vector3 knee)
        {
            float angle = Mathf.Atan2(knee.z, -knee.y) * Mathf.Rad2Deg;
            float forward = Mathf.Max(0, angle - 15f);
            return Mathf.Min(AsterHemLimit, .60f * forward)
                * Mathf.SmoothStep(0, 1, forward / 8f);
        }
    }
}
