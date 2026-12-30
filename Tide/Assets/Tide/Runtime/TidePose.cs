using System;
using System.Collections.Generic;
using UnityEngine;

namespace Milk.Tide
{
    // Render clock only. The motor owns the parent, including position, yaw,
    // grounded state and the unmodified combat clock.
    public sealed class TidePose
    {
        readonly Transform actor;
        readonly bool onStage;
        Vector3 previousPosition;
        float shuffle, shuffleWeight, bank;
        float ruleMark;
        // The original twelve profiles have legacy fallback fractions for
        // cast and ultimate. Runtime and preview own precise release times.
        internal void SetMark(float seconds) => ruleMark=seconds;
        readonly PoseProfile profile;
        readonly TidePoseBlend mixer;
        readonly TidePoseGround ground;
        readonly TidePoseMotion motion;
        readonly TideMotionIntent intent;
        readonly Dictionary<string, AnimationClip> clips = new Dictionary<string, AnimationClip>();
        readonly AnimationClip[] gait = new AnimationClip[3];
        readonly AnimationClip idle, stop, jump, sail, start, turnL, turnR, climb, drive;
        AnimationClip current, accent, pivot;
        float phase, clock, air, takeoff, stopTime, accentTime, strength, forcedTime, pivotTime;
        float lastSpeed, lastFall, landTime, landing;
        bool fresh, onGround, inAction;
        int pace;
#if UNITY_EDITOR
        internal float PhaseQA=>phase;
        internal int GearQA=>pace;
#endif
        SkinnedMeshRenderer surface, traveller;
        bool triedTravel, usingTravel;

        // Share the animated skeleton and materials. A second renderer keeps
        // Unity's per-frame skinning buffer valid even when the camera has
        // already drawn the other mesh at a different vertex stride.
        internal void FieldDetail(bool light)
        {
            if (usingTravel == light) return;
            if (!triedTravel)
            {
                triedTravel = true;
                surface = actor.GetComponentInChildren<SkinnedMeshRenderer>(true);
                var original = surface ? surface.sharedMesh : null;
                var travel = Resources.Load<Mesh>("Travel/" + profile.id);
                if (!original || !travel || travel.subMeshCount != original.subMeshCount ||
                    travel.bindposeCount != original.bindposeCount) return;
                var child = new GameObject("Travel") { layer = surface.gameObject.layer };
                child.transform.SetParent(surface.transform, false);
                traveller = child.AddComponent<SkinnedMeshRenderer>();
                traveller.sharedMesh = travel;
                traveller.sharedMaterials = surface.sharedMaterials;
                traveller.bones = surface.bones;
                traveller.rootBone = surface.rootBone;
                traveller.localBounds = surface.localBounds;
                traveller.quality = surface.quality;
                traveller.skinnedMotionVectors = surface.skinnedMotionVectors;
                traveller.motionVectorGenerationMode = surface.motionVectorGenerationMode;
                traveller.reflectionProbeUsage = surface.reflectionProbeUsage;
                traveller.lightProbeUsage = surface.lightProbeUsage;
                traveller.shadowCastingMode = surface.shadowCastingMode;
                traveller.receiveShadows = surface.receiveShadows;
            }
            if (!traveller) return;
            surface.enabled = !light;
            traveller.enabled = light;
            usingTravel = light;
        }

        public TidePose(GameObject body, string id, bool onStage=false)
        {
            actor = body.transform;
            this.onStage=onStage;
            profile = PoseProfile.Find(id);
            var animation = body.GetComponent<Animation>();
            if (!animation) throw new ArgumentException("Missing legacy Animation on " + id);
            animation.playAutomatically = false;
            animation.Stop();
            foreach (AnimationState state in animation) clips[state.name] = state.clip;
            var nodes = new Dictionary<string, Transform>();
            foreach (var child in body.GetComponentsInChildren<Transform>(true)) nodes[child.name] = child;
            idle = clips["Idle"];
            jump = clips["Jump"];
            sail = clips["Glide"];
            climb = clips["Climb"];
            drive = clips["Drive"];
            stop = clips["Stop"];
            start = clips["Start"];
            turnL = clips["TurnL"];
            turnR = clips["TurnR"];
            gait[0] = clips["Walk"];
            gait[1] = clips["Run"];
            gait[2] = clips["Sprint"];
            mixer = new TidePoseBlend(body, nodes["Root"], profile);
            ground = new TidePoseGround(actor, nodes, profile, onStage);
            motion = new TidePoseMotion(actor, nodes, id);
            intent = TideMotionIntent.Create(id,actor,nodes);
            Snap();
        }

        // Discard world-space contacts on swaps, warps and respawns.
        public void Snap()
        {
            fresh = true;
            onGround = true;
            inAction = false;
            pace = -1;
            phase = .25f;
            previousPosition=actor.position;
            shuffle=shuffleWeight=bank=ruleMark=0;
            current = accent = pivot = null;
            lastSpeed = lastFall = landing = air = takeoff = clock = forcedTime = 0;
            stopTime = stop.length;
            ground.Reset();
            motion.Reset();
            intent?.Reset();
            mixer.Reset(idle);
        }

        public void Tick(float dt, Vector3 velocity, float yawDelta, bool grounded, bool glide,
                         string clip, float time, float duration)
        {
            ground.RestoreTrain();
            if (dt < 0 || dt > .22f) { Snap(); dt = 0; }
            float speed = new Vector2(velocity.x, velocity.z).magnitude;
            float yawRate = dt > 0 && !fresh ? yawDelta / dt : 0;
            float impulse = fresh ? 0 : speed - lastSpeed;
            var forced = Resolve(clip, out float contact, out int move);
            // Render updates and 60 Hz rule steps need not be one-to-one.
            // A repeated motor position contributes no distance, even if its
            // last recorded speed was nonzero. A gallery has a virtual floor.
            var delta=actor.position-previousPosition;
            previousPosition=actor.position;
            float horizontal=new Vector2(delta.x,delta.z).magnitude;
            float distance=onStage?speed*dt:fresh?0:Mathf.Min(delta.magnitude,1.42f*horizontal);
            if(distance>1.7f){distance=0;ground.Reset();}
            int oldPace = pace;
            bool wasMoving = oldPace >= 0;
            bool action = forced != null;
            bool justLanded = !fresh && grounded && !onGround;
            if (justLanded)
            {
                landing = Mathf.Clamp01(-lastFall / 7f);
                landTime = 0;
            }
            landTime += dt;
            float compression = landing * Mathf.Sin(Mathf.PI * Mathf.Clamp01(landTime / .19f));
            if (!grounded) { landing = compression = 0; stopTime = stop.length; }
            pace = grounded && !action && speed > (wasMoving ? .028f : .057f)
                ? Gear(speed, oldPace) : -1;
            var step = pace >= 0 ? profile.steps[pace] : null;
            if (action || !grounded || step != null || wasMoving) pivot = null;
            AnimationClip next;
            float sample;
            bool restarting = action && inAction && forced == current && time + .001f < forcedTime;
            if (action)
            {
                next = forced;
                stopTime = stop.length;
                float span = duration > 0 ? duration : next.length;
                sample = duration > 0 ? Mathf.Clamp01(time / span) * next.length : Mathf.Repeat(time, span);
                float authoredContact = contact;
                contact = move>=0&&ruleMark>0 ? Mathf.Min(ruleMark,span) : contact*span;
                // If a rules revision moved the strike, preserve the actual contact
                // pose. Map preparation and recovery separately, never delay input.
                if (intent != null && move >= 0 && contact > 0 && contact < span)
                    sample = next.length*(time <= contact
                        ? authoredContact*Mathf.Clamp01(time/contact)
                        : Mathf.Lerp(authoredContact,1,(time-contact)/(span-contact)));
            }
            else if (!grounded)
            {
                if (onGround || fresh) { air = 0; takeoff = Mathf.Max(velocity.y, 1f); }
                air += dt;
                next = glide ? sail : jump;
                // Hold the tuck at the apex. Walking off a ledge starts on
                // the falling half and a prolonged fall never repeats takeoff.
                float rise = Mathf.Max(air * 1.8f, .47f * (1 - velocity.y / takeoff));
                float fall = .47f + .42f * Mathf.Clamp01(-velocity.y / 7.5f);
                sample = glide ? Mathf.Repeat(air, sail.length)
                    : jump.length * (velocity.y > 0 ? Mathf.Min(.47f, rise) : fall);
            }
            else if (step != null)
            {
                next = gait[pace];
                if (!wasMoving && (current == idle || fresh)) phase = .25f;
                phase = Mathf.Repeat(phase + distance / step.length, 1);
                sample = phase * next.length;
                stopTime = stop.length;
            }
            else
            {
                if (wasMoving) stopTime = 0;
                if (stopTime < stop.length)
                {
                    next = stop;
                    sample = stopTime = Mathf.Min(stop.length, stopTime + dt);
                }
                else if (pivot || Mathf.Abs(yawRate) > 304f)
                {
                    // At rest both legs can take the authored pivot. In
                    // motion only its upper-body accent is superimposed.
                    if (!pivot) { pivot = yawRate > 0 ? turnR : turnL; pivotTime = 0; }
                    next = pivot;
                    sample = pivotTime = Mathf.Min(pivot.length, pivotTime + dt);
                    if (pivotTime >= pivot.length) pivot = null;
                }
                else
                {
                    next = idle;
                    clock = next == current ? Mathf.Repeat(clock + dt, idle.length) : 0;
                    sample = clock;
                }
            }

            bool change = next != current || restarting || action != inAction;
            if (change)
            {
                float seconds = action ? Mathf.Clamp(.68f * contact, .012f, .076f)
                    : inAction ? .114f : justLanded ? .119f : next == stop ? .109f
                    : wasMoving && step != null ? .094f : next == idle ? .106f : .088f;
                // Entering a new action midway through a visual frame can
                // already be at its release marker. Never ease past that.
                mixer.Begin(fresh ? 0 : seconds, wasMoving && step != null ? current : null);
                if (next == stop && !action) ground.BeginStop();
                else if (next != idle || current != stop)
                {
                    float spent = action ? Mathf.Max(0, time - dt) : 0;
                    ground.CancelStop(grounded ? Mathf.Min(.082f, seconds) - spent : 0);
                }
            }
            if (step == null || fresh) accent = null;
            else if (Mathf.Abs(yawRate) > 304f && (!accent || accent == start ||
                     (yawRate>0 ? accent==turnL : accent==turnR)))
            {
                accent = yawRate > 0 ? turnR : turnL;
                strength = Mathf.Clamp(Mathf.Abs(yawRate) / 690f, .43f, 1);
                accentTime = 0;
            }
            else if (!wasMoving && onGround && !inAction)
            {
                accent = start;
                accentTime = 0;
                strength = pace == 0 ? .59f : 1;
            }
            accentTime += dt;
            if (accent && accentTime >= accent.length) accent = null;
            float elapsed = action ? Mathf.Max(0, time) : -1;
            intent?.RestoreLine();
            mixer.Draw(next, sample, phase, dt, elapsed, accent, accentTime, strength);
            bool planted = grounded && next != climb && next != drive;
            intent?.Advance(dt,speed,impulse,yawRate,grounded,glide,next==idle,action,change&&next==stop);
            if (planted)
            {
                if(change||move<0){shuffle=0;shuffleWeight=0;}
                if(move>=0){
                    shuffle=Mathf.Repeat(shuffle+distance/profile.steps[0].length,1);
                    shuffleWeight=Mathf.MoveTowards(shuffleWeight,speed>.29f||distance>.01f?1:0,dt*10);
                }
                float turn=step!=null?Mathf.Clamp(yawRate/700,-1,1)*Mathf.Clamp01(speed/3.2f):0;
                bank=Mathf.Lerp(bank,turn,1-Mathf.Exp(-17*dt));
                var balance=new TidePoseGround.Balance(move,time,contact,duration,shuffle,shuffleWeight,bank,
                    intent?.Compression??0,intent?.RestShift??0);
                ground.Apply(step, phase, dt, next == idle, compression, mixer.Blending, distance, balance);
            }
            else ground.Reset();
            intent?.Stroke(dt,move,time,contact,duration);
            intent?.Apply(phase,compression,dt,planted&&!onStage);
            motion.Apply(dt, yawRate, impulse, compression, action, intent?.Wind??0);
            intent?.ApplySerennaHem();
            intent?.ApplyShioriHem();
            intent?.ApplyMiluHem();
            intent?.ApplyMioHem(dt);
            intent?.ApplyAsterHem(dt);
            if (planted) ground.GatherTrain(dt);
            fresh = false;
            lastSpeed = speed;
            lastFall = velocity.y;
            inAction = action;
            forcedTime = time;
            current = next;
            onGround = grounded;
        }

        int Gear(float speed, int previous)
        {
            if (speed > (previous == 2 ? 3.83f : 4.23f)) return 2;
            // Even the short-legged cast has an explicit 1.6 m/s walk.
            float cut = Mathf.Clamp(1.95f * profile.steps[0].length, 1.8f, 2.12f);
            return speed < cut + (previous == 0 ? .135f : -.135f) ? 0 : 1;
        }

        AnimationClip Resolve(string name, out float contact, out int move)
        {
            move=-1;
            contact = 1;
            if (string.IsNullOrEmpty(name)) return null;
            if (name == "Groove") name = profile.dance;
            for (int i = 0; i < profile.moves.Length; i++)
            {
                var m = profile.moves[i];
                if (name != m.clip && name != PoseProfile.Aliases[i]) continue;
                move=i;
                contact = m.fraction;
                name = m.clip;
                break;
            }
            return clips.TryGetValue(name, out var found) ? found : null;
        }
    }

    // These nested fields are populated by Unity's serializer.
#pragma warning disable 0649
    [Serializable] internal sealed class PoseProfile
    {
        [Serializable] sealed class Roster { public PoseProfile[] actors; }
        [Serializable] public sealed class Step { public float length, left, right, half; }
        [Serializable] public sealed class Move { public string clip; public float fraction; }
        [Serializable] public sealed class Hem { public string bone, waist; public Vector3[] points; }
        internal static readonly string[] Aliases = { "JabL", "JabR", "Bash", "Slam", "Burst", "Charged" };
        static Roster roster;
        public string id, dance;
        public Step[] steps;
        public Move[] moves;
        public Hem[] train;
        public Vector3[] left, right, shell;
        public Vector3 pivot;

        public static PoseProfile Find(string id)
        {
            if (roster == null)
                roster = JsonUtility.FromJson<Roster>(Resources.Load<TextAsset>("PoseData/steps").text);
            foreach (var p in roster.actors) if (p.id == id) return p;
            throw new ArgumentException("No motion profile for " + id);
        }
    }
#pragma warning restore 0649
}
