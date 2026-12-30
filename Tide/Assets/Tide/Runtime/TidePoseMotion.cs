using System.Collections.Generic;
using UnityEngine;

namespace Milk.Tide
{
    // Secondary motion augments the authored gait. Never move a hand, the
    // head, a weapon socket, a front pleat or a sleeve attached to an arm.
    internal sealed class TidePoseMotion
    {
        struct Spring
        {
            public Vector3 value;
            Vector3 velocity;

            // Exact damped oscillator with constant target during the frame.
            // x = yaw, y = speed impulse, z = landing response.
            public void Step(float dt, float rate, float damping, Vector3 target, float impulse)
            {
                float a = rate * dt;
                float c = Mathf.Cos(a), s = Mathf.Sin(a), decay = Mathf.Exp(-a * damping);
                Vector3 x = value - target;
                Vector3 v = velocity / rate + Vector3.up * impulse;
                value = target + decay * (c * x + s * (damping * x + v));
                velocity = rate * decay * (c * v - s * ((1 + damping * damping) * x + damping * v));
            }
        }

        enum Part { Lock, Braid, Hem, Ear, Plume, Tail, Fin }
        struct End
        {
            public Transform bone;
            public Part part;
            public float gain, side;
            public bool tip;
        }

        readonly Transform actor;
        readonly End[] ends;
        readonly float clothRate;
        Spring inner, tip, cloth;
        float weight = 1;

        internal TidePoseMotion(Transform actor, Dictionary<string, Transform> nodes, string id)
        {
            this.actor = actor;
            var parts = new List<End>();
            clothRate = id == "serenna" ? 11.3f : id == "verna" || id == "tide_petal" ? 13f
                : id == "peach" || id == "aster" || id == "tide_swift" ? 18.7f : 15f;
            foreach (var pair in nodes)
            {
                string key = pair.Key;
                string[] split = key.Split('.');
                string name = split[0], side = split.Length == 1 ? "" : split[1];
                char digit = name[name.Length - 1];
                int layer = char.IsDigit(digit) ? digit - '0' : 0;
                float sign = side.EndsWith("L") ? -1 : 1;
                Part part;
                float gain;
                bool outer = layer >= 2;
                if (name == "Tail")
                {
                    part = Part.Tail;
                    outer = side == "04" || side == "05" || side == "06";
                    gain = id == "mouse" ? 3.3f : id == "moss" ? 16 : id == "ember" ? 12
                        : id == "dune" ? 3 : id == "brook" ? 5 : 7;
                }
                else if (name.StartsWith("Ear"))
                {
                    part = Part.Ear;
                    outer = name == "EarTip" || id == "frost";
                    gain = id == "frost" ? 14 : id == "mouse" ? 5 : id == "milu" ? 6
                        : id == "dune" ? 2 : id == "ember" ? 8 : 4;
                }
                else if (name == "Plume")
                {
                    part = Part.Plume;
                    gain = id == "gale" ? 11 : 7;
                    outer = true;
                }
                else if (name == "FishTail" || name == "FishFin")
                {
                    part = Part.Fin;
                    outer = name == "FishFin";
                    gain = outer ? 9 : 6;
                }
                else if (name.StartsWith("Skirt") || name.StartsWith("Cape"))
                {
                    if (side.StartsWith("F")) continue;
                    bool cloak = name.StartsWith("Cape");
                    if (cloak && id != "milu" && id != "tide_swift" && id != "serenna") continue;
                    if (id == "verna" && layer < 3) continue;
                    if (layer == 1 && id != "milu" && id != "peach" && !id.StartsWith("tide_")) continue;
                    part = Part.Hem;
                    gain = id == "sunny" ? 6.1f : id == "eve" ? 4.8f : id == "verna" ? 2.9f
                        : id == "peach" ? 1.9f : id == "aster" ? 4.4f : id == "shiori" ? 3.7f
                        : id == "mio" ? 3.1f : id == "milu" ? 5.6f : id == "serenna" ? 2.2f
                        : id == "tide_swift" && cloak ? 5.9f : id == "tide_petal" ? 4.2f : 2.8f;
                    if (!side.StartsWith("B") && !cloak) gain *= .53f;
                    if (cloak && layer == 1) gain *= .42f;
                }
                else if (name.StartsWith("Braid") && layer >= (id == "milu" ? 2 : 3))
                {
                    part = Part.Braid;
                    outer = layer == 4 || id == "milu";
                    gain = id == "eve" ? 4.3f : id == "mio" ? 3 : 3.6f;
                }
                else if (name == "Curl2" || (name.StartsWith("Hair") || name.StartsWith("Ribbon")) && layer >= 2)
                {
                    if (name == "Hair2" && (id == "shiori" || id == "verna" || id == "tide_reel")) continue;
                    part = Part.Lock;
                    outer = layer >= 3 || name == "Curl2" || id == "tide_swift";
                    gain = id == "verna" ? 5.8f : id == "peach" ? 3.7f : id == "serenna" ? 4.4f
                        : id == "tide_petal" ? 4.5f : id == "tide_hammer" ? 3.4f : 3.8f;
                    if (name.StartsWith("Ribbon")) gain *= 1.18f;
                }
                else continue;
                parts.Add(new End { bone = pair.Value, part = part, tip = outer, gain = gain, side = sign });
            }
            ends = parts.ToArray();
        }

        internal void Reset() { inner = tip = cloth = default; weight = 1; }

        internal void Apply(float dt, float yawRate, float speedDelta, float landing, bool action, float wind)
        {
            if (ends.Length == 0) return;
            weight = Mathf.MoveTowards(weight, action ? .37f : 1, dt * 9);
            // Sustained air pressure lifts loose ends even at constant speed.
            // Inner locks recover first on touchdown, followed by the free ends.
            var goal = new Vector3(Mathf.Clamp(yawRate / 650f, -1, 1), .64f*wind, landing);
            float impulse = Mathf.Clamp(speedDelta / 3.15f, -2, 2);
            inner.Step(dt, 20, .71f, goal, impulse);
            tip.Step(dt, 13, .56f, new Vector3(goal.x,wind,goal.z), impulse);
            cloth.Step(dt, clothRate, .84f, goal, impulse);
            var basis = actor.rotation;
            var inverse = Quaternion.Inverse(basis);
            foreach (var end in ends)
            {
                if (action && (end.part == Part.Tail || end.part == Part.Fin)) continue;
                var v = end.part == Part.Hem ? cloth.value : end.tip ? tip.value : inner.value;
                if (v.sqrMagnitude < 1e-6f) continue;
                float t = v.x, f = v.y, l = v.z, swing = Mathf.Abs(t);
                Vector3 turn;
                switch (end.part)
                {
                    case Part.Tail: turn = new Vector3(-f + .45f*l, t, -.24f*t); break;
                    case Part.Ear: turn = new Vector3(-f + .82f*l, -.25f*t, t + end.side*.24f*l); break;
                    case Part.Plume: turn = new Vector3(-f, end.side*Mathf.Max(0, -end.side*t), .42f*t); break;
                    case Part.Fin: turn = new Vector3(.54f*f, t, -.32f*t); break;
                    case Part.Braid: turn = new Vector3(Mathf.Min(.06f, f) - .69f*swing, 0, t); break;
                    case Part.Hem: turn = new Vector3(Mathf.Max(f*.29f, f) + .48f*swing + .38f*l,
                                                      .43f*t, -t*(1 - .5f*Mathf.Max(0, -f))); break;
                    default: turn = new Vector3(Mathf.Max(f*.19f, f) + .68f*swing + .22f*l, 0, -t); break;
                }
                end.bone.rotation = basis * Quaternion.Euler(turn * (end.gain * weight)) * inverse * end.bone.rotation;
            }
        }
    }
}
