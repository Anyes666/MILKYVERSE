using System.Collections.Generic;
using UnityEngine;

namespace Milk.Tide
{
    // All target points are in metres. Only bones below the prefab root are
    // adjusted. The motor and the camera never inherit the visual hip drop.
    internal sealed class TidePoseGround
    {
        const float Clearance = .0025f;
        readonly Transform actor, root, hips, spine;
        readonly Leg left, right;
        readonly Vector3[] shell;
        readonly Panel[] train;
        Vector3 normal,bodyShift;
        float gather;
        float stopAge = 1, restartAge, restartTime;

        readonly bool onStage;
        Quaternion priorStage;
        readonly float mass;

        // PoseData orders Slam, Burst and Charged after the three basics.
        // Positive side means the right boot. Follow the rule marker, even
        // when a short hit stop freezes the action midway through recovery.
        internal readonly struct Balance
        {
            public readonly bool attack;
            public readonly float load, side, sink, bank, lead, lift, advance, shuffle, moving, brace, rest;
            public Balance(int move,float time,float mark,float duration,float phase,float weight,float turn,float brake,float transfer)
            {
                this=default;
                bank=turn;
                brace=brake;
                rest=transfer;
                if(move<0||duration<=0)return;
                attack=true;
                float wind=Mathf.Clamp01(time/Mathf.Max(mark,.01f));
                float returnTime=Mathf.Clamp01((time-mark)/Mathf.Max(duration-mark,.01f));
                float prepare=Mathf.Sin(Mathf.PI*wind);
                float strike=Mathf.SmoothStep(0,1,(wind-.43f)/.57f)*(1-Mathf.SmoothStep(0,1,returnTime));
                float force=move<2?.61f:move==4?.79f:1;
                lead=move==1||move==3?-1:1;
                load=(strike-.57f*prepare)*force;
                side=lead*(strike-.8f*prepare)*force;
                sink=(.68f*prepare+strike)*force;
                advance=strike*force;
                lift=(Mathf.Sin(Mathf.PI*Mathf.Clamp01((wind-.27f)/.68f))+
                      .72f*Mathf.Sin(Mathf.PI*Mathf.Clamp01((returnTime-.15f)/.77f)))*force;
                moving=weight;
                shuffle=phase;
            }
        }
        internal TidePoseGround(Transform actor, Dictionary<string, Transform> nodes, PoseProfile profile, bool onStage=false)
        {
            this.onStage=onStage;
            this.actor = actor;
            priorStage=actor.rotation;
            mass=profile.id=="tide_hammer"||profile.id=="dune"?1.19f:
                 profile.id=="tide_petal"||profile.id=="serenna"?.71f:
                 profile.id=="tide_swift"||profile.id=="mouse"?.83f:1;
            root = nodes["Root"];
            if (profile.id == "egg") { shell = profile.shell; return; }
            hips = nodes["Hips"];
            spine = nodes["Spine"];
            bool soleEdges=TideMotionIntent.HasProfile(profile.id);
            left = new Leg(nodes, ".L", profile.left,soleEdges,profile.id=="milu");
            right = new Leg(nodes, ".R", profile.right,soleEdges,profile.id=="milu");
            if (profile.train != null && profile.train.Length > 0)
            {
                train = new Panel[profile.train.Length];
                for (int i = 0; i < train.Length; i++)
                {
                    var h = profile.train[i];
                    train[i] = new Panel { hem = nodes[h.bone], waist = nodes[h.waist], probes = h.points };
                }
            }
        }

        internal void Reset()
        {
            RestoreTrain();
            gather = 0;
            bodyShift=Vector3.zero;
            stopAge = 1;
            restartTime = 0;
            if (left == null) return;
            left.Reset();
            right.Reset();
        }

        internal void BeginStop()
        {
            stopAge = 0;
            restartTime = 0;
            if (left == null) return;
            bool supportLeft = left.Gap <= right.Gap;
            left.Close(actor, supportLeft);
            right.Close(actor, !supportLeft);
        }

        internal void CancelStop(float seconds)
        {
            restartTime = 0;
            if (stopAge < .3f && left != null && seconds > 0)
            {
                // Retain the part of the settling step actually shown. The
                // uncorrected Stop clip may have both feet at rest already.
                left.Close(actor, false);
                right.Close(actor, false);
                restartTime = seconds;
                restartAge = 0;
            }
            stopAge = 1;
        }

        // A missed probe can mean a free foot over a ledge or a floating
        // display actor. Never follow an unrelated floor on another deck.
        static bool Surface(Vector3 p, float y, out RaycastHit hit)
        {
            p.y = y + .43f;
            return Physics.Raycast(p, Vector3.down, out hit, .86f, 1 << 8,
                QueryTriggerInteraction.Ignore) && hit.normal.y > .58f;
        }

        static float Bottom(Vector3[] probes, Quaternion q, Vector3 scale, Vector3 normal)
        {
            Vector3 down = Vector3.Scale(Quaternion.Inverse(q) * normal, scale);
            float low = float.PositiveInfinity;
            for (int i = 0; i < probes.Length; i++) low = Mathf.Min(low, Vector3.Dot(down, probes[i]));
            return low;
        }

        internal void Apply(PoseProfile.Step step, float phase, float dt, bool idle,
                            float compression, bool blending, float distance, Balance balance)
        {
            stopAge += dt;
            restartAge += dt;
            var origin = actor.position;
            var up = Vector3.up;
            if (!onStage && Surface(origin, origin.y, out var floor) && Mathf.Abs(floor.point.y - origin.y) < .085f)
                up = floor.normal;
            var grade = Quaternion.FromToRotation(Vector3.up, up);
            normal = up;
            if (left == null)
            {
                root.position = origin + grade * (root.position - origin);
                root.rotation = grade * root.rotation;
                if (step != null || stopAge < .3f || balance.attack)
                {
                    float low = Vector3.Dot(root.position - origin, up)
                        + Bottom(shell, root.rotation, root.lossyScale, up);
                    // Keep the authored hop between contacts.
                    root.position += up * Mathf.Clamp(Clearance - low, 0, .12f);
                }
                return;
            }

            // Establish goals on the sampled, level pose before banking the
            // pelvis. The spine returns to the authored world orientation.
            float resume = restartAge < restartTime ? Mathf.SmoothStep(0, 1, restartAge / restartTime) : 1;
            if(onStage){
                var spin=actor.rotation*Quaternion.Inverse(priorStage);
                var belt=actor.forward*distance;
                left.Stage(origin,spin,belt);
                right.Stage(origin,spin,belt);
                priorStage=actor.rotation;
            }
            left.Target(actor, grade, step, phase, idle, stopAge, blending, dt, resume,onStage,balance);
            right.Target(actor, grade, step, phase, idle, stopAge, blending, dt, resume,onStage,balance);
            // Move the body over already-established soles. Keep both upper
            // limbs, the grip and the face in their authored relative pose.
            float scale=left.Length*mass;
            var shift=new Vector3(balance.side*.041f+balance.rest,
                balance.sink*.037f+balance.brace*.051f,balance.load*.045f-balance.brace*.026f)*scale;
            // An interrupt blends out the previous weight shift even though
            // the next action starts immediately on the rule clock.
            bodyShift=blending?Vector3.Lerp(bodyShift,shift,1-Mathf.Exp(-32*dt)):shift;
            root.position+=grade*(actor.right*(bodyShift.x+balance.bank*.054f*scale)
                           +actor.forward*bodyShift.z);
            if (up.y < .99999f)
            {
                var spineRotation = spine.rotation;
                var bank = Quaternion.Slerp(Quaternion.identity, grade, left.Short ? .77f : .29f);
                Vector3 lever = hips.position - origin;
                root.position += (bank * lever - lever) * (left.Short ? .57f : 1);
                hips.rotation = bank * hips.rotation;
                spine.rotation = Quaternion.Slerp(Quaternion.identity, grade, .075f) * spineRotation;
            }
            float drop = Mathf.Max(left.Drop(), right.Drop());
            drop = Mathf.Clamp(drop, 0, left.Short ? .098f : .225f);
            drop += compression * (left.Short ? .028f : .052f);
            drop += bodyShift.y+Mathf.Abs(balance.bank)*.018f*scale;
            if (drop > 0) root.position += Vector3.down * drop;
            left.Solve(actor);
            right.Solve(actor);
        }

        struct Panel
        {
            public Transform hem, waist;
            public Vector3[] probes;
            public Vector3 saved;
        }

        // Verna's double train and Serenna's dress each share a waist seam.
        // Gather every panel by the same factor, including the outer cape.
        // Length channels are sparse, so restore them before the next sample.
        internal void RestoreTrain()
        {
            if (train == null || gather == 0) return;
            foreach (var panel in train) panel.waist.localScale = panel.saved;
        }

        internal void GatherTrain(float dt)
        {
            if (train == null) return;
            float needed = 0;
            Vector3 origin = actor.position;
            foreach (var panel in train)
            {
                var m = panel.hem.localToWorldMatrix;
                var belt = panel.waist.position;
                var axis = panel.waist.up;
                foreach (var probe in panel.probes)
                {
                    Vector3 p = m.MultiplyPoint3x4(probe);
                    float low = Vector3.Dot(normal, p - origin);
                    if (low > .012f) continue;
                    float lever = Vector3.Dot(normal, axis) * Vector3.Dot(belt - p, axis);
                    needed = Mathf.Max(needed, (.012f - low) / Mathf.Max(.17f, lever));
                }
            }
            gather = Mathf.Clamp(Mathf.Max(needed, gather * Mathf.Exp(-14 * dt)), 0, .28f);
            if (gather < .0005f) { gather = 0; return; }
            for (int i = 0; i < train.Length; i++)
            {
                ref var panel = ref train[i];
                var s = panel.saved = panel.waist.localScale;
                s.y *= 1 - gather;
                panel.waist.localScale = s;
            }
        }

        sealed class Leg
        {
            readonly Transform hip, knee, foot, sleeve;
            readonly bool left,soleEdges,milu;
            readonly Vector3[] probes;
            readonly float length, splay;
            Vector3 goal, savedPos, anchor, correction;
            Quaternion angle, savedRot, anchorRot, twist;
            bool pinned;
            float delay, savedGap, release;
            internal float Gap { get; private set; }
            internal bool Short => length < .4f;
            internal float Length => length;
            internal void Stage(Vector3 origin,Quaternion spin,Vector3 belt)
            {
                // A planted sole travels backward at belt speed. Rotation
                // belongs to the turntable, including a partially closed stop.
                anchor=origin+spin*(anchor-origin)-belt;
                anchorRot=spin*anchorRot;
                savedPos=spin*savedPos;
                savedRot=spin*savedRot;
                correction=spin*correction;
                twist=spin*twist*Quaternion.Inverse(spin);
            }

            internal Leg(Dictionary<string, Transform> nodes, string side, Vector3[] probes,bool soleEdges,bool milu)
            {
                hip = nodes["Thigh" + side];
                knee = nodes["Shin" + side];
                foot = nodes["Foot" + side];
                if (nodes.TryGetValue("Knee" + side, out var joint) && joint.parent == hip) sleeve = joint;
                this.probes = probes;
                this.soleEdges = soleEdges;
                this.milu = milu;
                left = side == ".L";
                length = (knee.position - hip.position).magnitude + (foot.position - knee.position).magnitude;
                splay = (left ? -1 : 1) * (Short ? .16f : .1f);
            }

            internal void Reset() { pinned = false; Gap = release = 0; }

            internal void Close(Transform actor, bool support)
            {
                // Return the higher foot first, then transfer the load. A
                // restart can interrupt either step and keep the shown pose.
                savedPos = foot.position - actor.position;
                savedRot = foot.rotation;
                savedGap = Gap;
                delay = support ? .143f : 0;
                release = 0;
                pinned = false;
            }

            internal void Target(Transform actor, Quaternion grade, PoseProfile.Step step, float phase,
                                 bool idle, float stopping, bool blending, float dt, float resume,bool onStage,Balance balance)
            {
                Vector3 origin=actor.position;
                var p = foot.position;
                var q = foot.rotation;
                var scale = foot.lossyScale;
                float y = p.y - origin.y + Bottom(probes, q, scale, Vector3.up);
                float gap = Mathf.Max(Clearance, y);
                goal = origin + grade * (p - origin);
                angle = grade * q;
                bool plant = idle && !blending;
                if (step != null)
                {
                    // Ease only the excess height of the forward swing.
                    // Horizontal reach, stance and terrain clearance stay intact.
                    if (milu && gap > Clearance)
                    {
                        float pitch = TideMotionIntent.MiluPitch(hip.parent, knee.position - hip.position);
                        float tuck = Mathf.SmoothStep(0f, .55f, Mathf.InverseLerp(30f, 60f, pitch));
                        gap = Mathf.Lerp(gap, Clearance, tuck);
                    }
                    float u = Mathf.Repeat(phase - (left ? step.left : step.right) + .5f, 1f) - .5f;
                    plant = Mathf.Abs(u) <= step.half;
                }
                else if(balance.attack&&gap<length*.092f)
                {
                    float side=left?-1:1;
                    bool lead=side==balance.lead;
                    float u=Mathf.Repeat(balance.shuffle+(lead?0:.5f),1);
                    float swing=Mathf.Sin(Mathf.PI*Mathf.Clamp01(u*2));
                    float lift=Mathf.Lerp(lead?balance.lift:0,swing,balance.moving);
                    float advance=Mathf.Lerp(lead?balance.advance*.11f:0,
                        -Mathf.Cos(2*Mathf.PI*u)*.13f,balance.moving);
                    goal+=grade*actor.forward*(length*advance);
                    gap+=Mathf.Max(0,lift)*length*.071f;
                    plant=lift<.025f&&y<length*.034f;
                }
                if (plant)
                {
                    if (!pinned) { anchor = goal; anchorRot = angle; }
                    // Ease out on a sharp pivot instead of pulling one knee
                    // through the other. The next stance gets a fresh anchor.
                    // The motor steps up before the back foot lifts. A height
                    // change alone must not unlock a planted boot.
                    var delta=goal-anchor;
                    if(soleEdges)delta=Vector3.ProjectOnPlane(delta,grade*Vector3.up);
                    float deviation = delta.magnitude / length;
                    float turn=Quaternion.Angle(anchorRot,angle);
                    float hold = (1 - Mathf.SmoothStep(0, 1, (deviation - .105f) / .145f))
                               * (1 - Mathf.SmoothStep(0,1,(turn-24)/27));
                    if(hold<=.001f){anchor=goal;anchorRot=angle;}
                    correction = (anchor - goal) * hold;
                    twist = Quaternion.Slerp(Quaternion.identity, anchorRot * Quaternion.Inverse(angle), hold);
                    release = .058f;
                    goal = Vector3.Lerp(goal, anchor, hold);
                    angle = Quaternion.Slerp(angle, anchorRot, hold);
                    gap = Clearance;
                }
                else if ((step != null||balance.attack) && release > 0)
                {
                    // Carry just the remaining correction through toe-off.
                    // A turning boot is then free to recover in the air
                    // without jumping back to the uncorrected lateral arc.
                    release = Mathf.Max(0, release - dt);
                    float w = Mathf.SmoothStep(0, 1, release / .058f);
                    goal += correction * w;
                    angle = Quaternion.Slerp(Quaternion.identity, twist, w) * angle;
                }
                else release = 0;
                pinned = plant;
                if (stopping < .3f)
                {
                    float u = Mathf.Clamp01((stopping - delay) / .155f);
                    float w = Mathf.SmoothStep(0, 1, u);
                    float dist = (goal - origin - savedPos).magnitude;
                    float arc = Mathf.Min(Short ? .031f : .054f, dist * .32f) * Mathf.Sin(Mathf.PI * u);
                    float start = delay == 0 ? savedGap : Mathf.Lerp(savedGap, Clearance, stopping / .061f);
                    gap = Mathf.Lerp(start, gap, w) + Mathf.Max(0, arc - .47f * start * (1 - w));
                    goal = Vector3.Lerp(origin + savedPos, goal, w);
                    angle = Quaternion.Slerp(savedRot, angle, w);
                }
                else if (resume < 1)
                {
                    gap = Mathf.Lerp(savedGap, gap, resume);
                    goal = Vector3.Lerp(origin + savedPos, goal, resume);
                    angle = Quaternion.Slerp(savedRot, angle, resume);
                }
                Gap = gap;
                Vector3 normal = grade * Vector3.up;
                Vector3 surface = origin;
                if (!onStage && Surface(goal, origin.y, out var hit))
                {
                    // Let a foot rest on a tread, but do not snap onto a
                    // high wall or the deck above the motor's grounding.
                    if (Mathf.Abs(Vector3.Dot(hit.point - origin, normal)) < (Short ? .13f : .22f))
                    {
                        surface = hit.point;
                        angle = Quaternion.FromToRotation(normal, hit.normal) * angle;
                        normal = hit.normal;
                    }
                }
                float low = Vector3.Dot(goal - surface, normal) + Bottom(probes, angle, scale, normal);
                goal.y += (gap - low) / normal.y;
                if(soleEdges&&!onStage&&gap<.16f)
                    ClearTread(actor.forward,origin,scale,normal,surface);
            }

            void ClearTread(Vector3 forward,Vector3 origin,Vector3 scale,Vector3 normal,Vector3 surface)
            {
                // A single ankle ray misses a toe that has already reached the
                // next riser. Test the two extremes first. Only a discontinuity
                // warrants probing the rest of the shoe; ignore unrelated decks.
                Vector3 axis=Vector3.Scale(Quaternion.Inverse(angle)*forward,scale);
                int heel=0,toe=0;
                float front=float.NegativeInfinity,rear=float.PositiveInfinity;
                for(int i=0;i<probes.Length;i++)
                {
                    float d=Vector3.Dot(axis,probes[i]);
                    if(d>front){front=d;toe=i;}
                    if(d<rear){rear=d;heel=i;}
                }
                float lift=0;
                bool edge=false;
                for(int i=-2;i<probes.Length;i++)
                {
                    if(i>=0&&(!edge||i==heel||i==toe))
                    {
                        if(!edge)break;
                        continue;
                    }
                    var local=probes[i==-2?toe:i==-1?heel:i];
                    var point=goal+angle*Vector3.Scale(local,scale);
                    if(!Surface(point,origin.y,out var support))continue;
                    float difference=Vector3.Dot(support.point-origin,normal);
                    if(Mathf.Abs(difference)>(Short?.13f:.22f))continue;
                    edge|=Mathf.Abs(Vector3.Dot(support.point-surface,normal))>.007f;
                    lift=Mathf.Max(lift,support.point.y+Clearance-point.y);
                }
                goal.y+=lift;
            }

            internal float Drop()
            {
                Vector3 delta = hip.position - goal;
                float reach = length * .9995f;
                return delta.y - Mathf.Sqrt(Mathf.Max(0, reach * reach - delta.x * delta.x - delta.z * delta.z));
            }

            internal void Solve(Transform actor)
            {
                var h = hip.position;
                var k = knee.position;
                var a = foot.position;
                if ((goal - a).sqrMagnitude < 1e-10f)
                {
                    foot.rotation = angle;
                    return;
                }
                Vector3 upper = k - h, lower = a - k, difference = goal - h;
                float l1 = upper.magnitude, l2 = lower.magnitude;
                float d = Mathf.Clamp(difference.magnitude, Mathf.Abs(l1-l2) + .00001f, (l1+l2)*.9998f);
                var ray = difference.normalized;
                // Transport the original knee plane with the new ankle ray.
                // At full extension the authored plane becomes ambiguous.
                Vector3 moved = Quaternion.FromToRotation(a - h, ray) * upper;
                Vector3 bend = Vector3.ProjectOnPlane(moved, ray);
                Vector3 guide = Vector3.ProjectOnPlane(actor.forward + actor.right * splay, ray);
                if (bend.sqrMagnitude < 1e-7f || Vector3.Dot(bend, guide) < 0) bend = guide;
                float along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
                Vector3 mid = along * ray + bend.normalized * Mathf.Sqrt(Mathf.Max(0, l1 * l1 - along * along));
                var shin = Quaternion.FromToRotation(lower, ray * d - mid) * knee.rotation;
                hip.rotation = Quaternion.FromToRotation(upper, mid) * hip.rotation;
                knee.rotation = shin;
                foot.rotation = angle;
                if (sleeve) sleeve.localRotation = Quaternion.Slerp(Quaternion.identity, knee.localRotation, .46f);
            }
        }
    }
}
