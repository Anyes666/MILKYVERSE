using UnityEngine;

namespace Milk.Tide
{
    // Sample on the visual clock. Keep the pose before procedural rotations
    // so a chain of interrupts cannot accumulate a slope or a hair offset.
    internal sealed class TidePoseBlend
    {
        struct Frame
        {
            public Vector3 p, s;
            public Quaternion q;
            public Frame(Transform t)
            {
                t.GetLocalPositionAndRotation(out p, out q);
                s = t.localScale;
            }
            public void Set(Transform t)
            {
                t.SetLocalPositionAndRotation(p, q);
                t.localScale = s;
            }
            public void Mix(Frame source, float w, Vector3 pivot)
            {
                if (pivot != Vector3.zero)
                {
                    // Interpolating the translation of an egg rolling through
                    // 180 degrees would push its shell into the floor. Blend
                    // the centre of mass and reconstruct the origin instead.
                    source.p += source.q * Vector3.Scale(source.s, pivot);
                    p += q * Vector3.Scale(s, pivot);
                }
                p = Vector3.LerpUnclamped(source.p, p, w);
                q = Quaternion.SlerpUnclamped(source.q, q, w);
                s = Vector3.LerpUnclamped(source.s, s, w);
                if (pivot != Vector3.zero) p -= q * Vector3.Scale(s, pivot);
            }
        }

        struct Joint
        {
            public Transform node;
            public Frame rest, shown, source;
            public bool accent;
            public Quaternion basis, delta;
        }

        readonly Joint[] joints;
        readonly GameObject body;
        readonly Vector3 pivot;
        AnimationClip outgoing, accentClip;
        float age, duration;
        bool resetTracks;
        internal bool Blending => age < duration;

        internal TidePoseBlend(GameObject body, Transform root, PoseProfile profile)
        {
            this.body = body;
            pivot = profile.pivot;
            var bones = root.GetComponentsInChildren<Transform>(true);
            joints = new Joint[bones.Length];
            for (int i = 0; i < bones.Length; i++)
            {
                var t = bones[i];
                string name = t.name;
                bool upper = name == "Spine" || name == "Chest" || name == "Neck" || name == "Head"
                    || name.StartsWith("Ear") || name.StartsWith("Tail") || name.StartsWith("Plume")
                    || name.StartsWith("Hair") || name.StartsWith("Braid") || name.StartsWith("Ribbon")
                    || name.StartsWith("Ahoge") || name.StartsWith("Curl") || name.StartsWith("Hood");
                // Preserve the relative pose between both hands and a held
                // tool. On the shell the entire torso is a single pivot.
                if (profile.id == "egg") upper = t == root;
                joints[i] = new Joint { node = t, rest = new Frame(t), accent = upper };
            }
        }

        internal void Reset(AnimationClip idle)
        {
            age = duration = 0;
            accentClip = outgoing = null;
            resetTracks = true;
            Draw(idle, 0, 0, 0, -1, null, 0, 0);
        }

        internal void Begin(float seconds, AnimationClip previousGait)
        {
            outgoing = Blending ? null : previousGait;
            age = 0;
            duration = seconds;
            resetTracks = true;
            for (int i = 0; i < joints.Length; i++) joints[i].source = joints[i].shown;
        }

        void Accent(AnimationClip clip, float t, float strength)
        {
            if (clip != accentClip)
            {
                clip.SampleAnimation(body, 0);
                for (int i = 0; i < joints.Length; i++)
                    if (joints[i].accent) joints[i].basis = Quaternion.Inverse(joints[i].node.localRotation);
                accentClip = clip;
            }
            clip.SampleAnimation(body, t);
            float w = strength * Mathf.SmoothStep(0, 1, (1 - t / clip.length) * 4);
            for (int i = 0; i < joints.Length; i++)
            {
                ref var joint = ref joints[i];
                if (joint.accent) joint.delta = Quaternion.Slerp(Quaternion.identity,
                    joint.basis * joint.node.localRotation, w);
            }
        }

        internal void Draw(AnimationClip clip, float t, float phase, float dt, float actionTime,
                           AnimationClip accent, float accentTime, float strength)
        {
            age = Mathf.Max(age + dt, actionTime);
            if (accent) Accent(accent, accentTime, strength);
            if (outgoing && Blending)
            {
                // Sample both paces at the same support phase throughout the
                // crossfade. Freezing the old shoe would carry it forward.
                outgoing.SampleAnimation(body, phase * outgoing.length);
                for (int i = 0; i < joints.Length; i++)
                    joints[i].source = new Frame(joints[i].node);
            }
            // Hips translation, some finger rotations and accessory scales
            // are sparse in older clips. Clear their previous blend once
            // more when the transition has just finished.
            if (resetTracks)
                for (int i = 0; i < joints.Length; i++) joints[i].rest.Set(joints[i].node);
            resetTracks = Blending;
            clip.SampleAnimation(body, t);
            float w = Blending ? Mathf.SmoothStep(0, 1, age / duration) : 1;
            for (int i = 0; i < joints.Length; i++)
            {
                ref var joint = ref joints[i];
                var pose = new Frame(joint.node);
                if (Blending) pose.Mix(joint.source, w, i == 0 ? pivot : Vector3.zero);
                if (accent && joint.accent)
                {
                    Vector3 origin = pose.q * pivot;
                    pose.q *= joint.delta;
                    if (i == 0) pose.p += origin - pose.q * pivot;
                }
                if (Blending || (accent && joint.accent)) pose.Set(joint.node);
                joint.shown = pose;
            }
        }
    }
}
