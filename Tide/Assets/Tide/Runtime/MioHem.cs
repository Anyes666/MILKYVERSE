// Mio's slit coat is skinned across eight two-joint panels. Use the
// planted knees to support it without changing the grip or the stride.
using System.Collections.Generic;
using UnityEngine;

namespace Milk.Tide
{
    internal sealed partial class TideMotionIntent
    {
        sealed class MioCoat
        {
            struct FoldHistory
            {
                public Quaternion upper, lower;
                public bool ready;
            }

            readonly struct Fold
            {
                readonly Transform waist, hem;
                public Fold(Dictionary<string, Transform> bones, string suffix)
                {
                    waist = bones["Skirt1." + suffix];
                    hem = bones["Skirt2." + suffix];
                }

                public float Pitch => MioPitch(waist.localRotation * Vector3.down);

                public void ClearFerrule(Vector3 shaft)
                {
                    // Only the hem of a raised fold needs to draw in as the
                    // end of the parasol passes the right side of the knee.
                    var hip = waist.localRotation;
                    float clearance = Mathf.SmoothStep(0, 1, ((hip * Vector3.down).z - .395f) / .11f)
                                    * Mathf.SmoothStep(0, 1, (shaft.z - .245f) / .065f)
                                    * Mathf.SmoothStep(0, 1, (.435f - shaft.z) / .065f)
                                    * Mathf.SmoothStep(0, 1, (.275f - shaft.x) / .054f)
                                    * Mathf.SmoothStep(0, 1, (shaft.x - .103f) / .057f)
                                    * Mathf.SmoothStep(0, 1, (-.335f - shaft.y) / .055f);
                    if (clearance > 0)
                        hem.localRotation = Quaternion.Inverse(hip) * Quaternion.AngleAxis(-6f * clearance, Vector3.forward)
                                          * hip * hem.localRotation;
                }

                // A kick can lift the hem immediately. On the return, limit
                // the fold and its child together in hip space. Leaving the
                // child in parent space would apply the turn twice.
                public void Settle(ref FoldHistory memory, float dt)
                {
                    var upper = waist.localRotation;
                    var lower = upper * hem.localRotation;
                    if (memory.ready && dt > 0f)
                    {
                        float change = Quaternion.Angle(memory.upper, upper);
                        float cap = 720f * dt;
                        if (change > cap && MioPitch(upper * Vector3.down) < MioPitch(memory.upper * Vector3.down))
                        {
                            float fraction = cap / change;
                            upper = Quaternion.Slerp(memory.upper, upper, fraction);
                            lower = Quaternion.Slerp(memory.lower, lower, fraction);
                            waist.localRotation = upper;
                            hem.localRotation = Quaternion.Inverse(upper) * lower;
                        }
                    }
                    memory.upper = upper;
                    memory.lower = lower;
                    memory.ready = true;
                }

                public void Bend(float pitch, float flare, float tip = 0, float follow = .38f)
                {
                    var axis = new Vector3(-pitch, 0, flare);
                    float angle = axis.magnitude;
                    if (angle < .0001f) return;
                    // Both corrections are expressed relative to Hips. Preserve
                    // the sampled flutter while bending the lower half less.
                    var before = waist.localRotation;
                    var after = Quaternion.AngleAxis(angle, axis) * before;
                    var lower = Quaternion.AngleAxis(angle * follow, axis);
                    if (tip != 0) lower = Quaternion.AngleAxis(tip, Vector3.forward) * lower;
                    waist.localRotation = after;
                    hem.localRotation = Quaternion.Inverse(after) * lower * before * hem.localRotation;
                }
            }

            const float ReferenceScale = 1.508f;
            readonly Transform hips, thighL, thighR, shinL, shinR, footL, footR, umbrella, wristL;
            readonly Fold front, fl, fr, sideL, sideR, bl, br, back;

            public MioCoat(Dictionary<string, Transform> bones)
            {
                hips = bones["Hips"];
                thighL = bones["Thigh.L"]; thighR = bones["Thigh.R"];
                shinL = bones["Shin.L"]; shinR = bones["Shin.R"];
                footL = bones["Foot.L"]; footR = bones["Foot.R"];
                umbrella = bones["Umbrella"]; wristL = bones["Hand.L"];
                front = new Fold(bones, "F"); back = new Fold(bones, "B");
                fl = new Fold(bones, "FL"); fr = new Fold(bones, "FR");
                bl = new Fold(bones, "BL"); br = new Fold(bones, "BR");
                sideL = new Fold(bones, "L"); sideR = new Fold(bones, "R");
            }

            static float MioPitch(Vector3 v) => Mathf.Atan2(v.z, -v.y) * Mathf.Rad2Deg;

            float Lift(Transform thigh, Transform knee, Fold panel)
            {
                float pitch = MioPitch(hips.InverseTransformDirection(knee.position - thigh.position));
                float engaged = Mathf.SmoothStep(0, 1, (pitch - 6f) / 7f);
                return engaged * Mathf.Clamp(pitch - panel.Pitch + 2.5f, 0, 45f);
            }

            float Trail(Transform knee, Transform ankle, Fold panel)
            {
                var calf = Vector3.Lerp(knee.position, ankle.position, .25f);
                return Mathf.Clamp(panel.Pitch - MioPitch(hips.InverseTransformPoint(calf)) - 4f, 0, 17f);
            }

            FoldHistory straight, leftFold, rightFold;

            public void Reset() { straight = leftFold = rightFold = default; }

            public void Apply(float dt)
            {
                float a = Lift(thighL, shinL, fl), b = Lift(thighR, shinR, fr);
                if (a > 0 || b > 0)
                {
                    // Keep a shared fold at the slit. On the right, tuck the
                    // outer edge inward as the closed canopy swings close.
                    float l = Mathf.Max(a, .25f * b), r = Mathf.Max(b, .25f * a);
                    var rod = umbrella.TransformPoint(new Vector3(0, -.22f, 0));
                    float gap = hips.InverseTransformPoint(rod).x * ReferenceScale;
                    // Use Mio's reference scale for all clearance probes.
                    float tuck = Mathf.SmoothStep(0, 1, (.346f - gap) / .074f);
                    // Let the left fold open when the free hand swings clear.
                    var wrist = hips.InverseTransformPoint(wristL.position) * ReferenceScale;
                    float space = -wrist.x;
                    // A hand resting on the coat leaves no room to raise that seam.
                    float handGap = (wrist - new Vector3(0, -.04f, .07f)).magnitude;
                    float clear = Mathf.SmoothStep(0, 1, (handGap - .211f) / .026f);
                    l *= clear;
                    r *= clear;
                    // When only the left knee drives through the slit, open the adjacent
                    // right seam just enough, retracting as the umbrella passes.
                    float release = 4f * Mathf.SmoothStep(0, 1, (l - r - 8f) / 14f)
                                    * (1f - tuck) * Mathf.SmoothStep(0, 1, (l - 20f) / 10f);
                    // During turns the ferrule can pass behind the front fold.
                    // Check the lower shaft separately and tuck only the hem.
                    var shaft = hips.InverseTransformPoint(umbrella.TransformPoint(new Vector3(0, -.32f, 0))) * ReferenceScale;
                    float margin = 7f * tuck * Mathf.SmoothStep(0, 1, (.115f - Mathf.Abs(shaft.z)) / .05f)
                                 * Mathf.SmoothStep(0, 1, (.287f - shaft.x) / .022f)
                                 * Mathf.SmoothStep(0, 1, r / 7f);
                    float free = Mathf.SmoothStep(0, 1, (space - .269f) / .027f);
                    front.Bend(Mathf.Max(l, r), 0);
                    fl.Bend(l, -.39f * l, -.14f * l);
                    sideL.Bend(.5f * l, -(.045f + .30f * free) * l, -.14f * l);
                    fr.Bend(r, (.39f + .11f * tuck) * r + release, -.26f * tuck * r);
                    sideR.Bend((.5f - .38f * tuck) * r, (.23f - .20f * tuck) * r + release, -.16f * tuck * r - margin);
                    // As the raised parasol swings out in front, its shaft
                    // clears the right knee. Let the side seam ease outward
                    // until either hand draws it back toward the body.
                    float room = 3.5f * Mathf.SmoothStep(0, 1, (shaft.z - .43f) / .12f)
                               * Mathf.SmoothStep(0, 1, (handGap - .32f) / .075f)
                               * Mathf.SmoothStep(0, 1, (.35f - gap) / .085f);
                    fr.Bend(0, room);
                    sideR.Bend(0, room);
                    fr.ClearFerrule(shaft);
                }
                front.Settle(ref straight, dt);
                fl.Settle(ref leftFold, dt);
                fr.Settle(ref rightFold, dt);
                float left = Trail(shinL, footL, bl), right = Trail(shinR, footR, br);
                bl.Bend(-left, -.12f * left, 0, .75f);
                br.Bend(-right, .12f * right, 0, .75f);
                back.Bend(-.78f * Mathf.Max(left, right), 0, 0, .75f);
            }
        }

        MioCoat mioCoat;

        void BindMioHem(Dictionary<string, Transform> bones)
        {
            if (id == "mio") mioCoat = new MioCoat(bones);
        }

        internal void ApplyMioHem(float dt) => mioCoat?.Apply(dt);
    }
}
