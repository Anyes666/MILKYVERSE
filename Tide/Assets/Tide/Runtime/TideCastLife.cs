using UnityEngine;

namespace Milk.Tide
{
    public sealed partial class TideCast
    {
        static Vector3 Flat(Vector3 d) => new Vector3(d.x, 0, d.z);
        static Vector3 Circle(float t) => new Vector3(Mathf.Sin(t), 0, Mathf.Cos(t));

        // Check once when choosing a step. In particular, do not cross the lip
        // of the lower arcade, walk off the jetty or sidestep into a workbench.
        static bool StepAllowed(Vector3 p)
        {
            if (!Physics.Raycast(p + .36f * Vector3.up, Vector3.down, out var hit, .54f, 1 << 8,
                    QueryTriggerInteraction.Ignore) || Mathf.Abs(hit.point.y - p.y) > .14f) return false;
            return !Physics.CheckCapsule(p + .38f * Vector3.up, p + 1.46f * Vector3.up,
                .34f, 1 << 9, QueryTriggerInteraction.Ignore);
        }

        static Vector3 YieldStep(Spot s, Vector3 d)
        {
            Vector3 away = d.sqrMagnitude > .001f ? -d.normalized : Circle(s.yaw * Mathf.Deg2Rad);
            Vector3 side = Vector3.Cross(away, Vector3.up);
            if ((s.id & 1) != 0) side = -side;
            Vector3 first = .42f * away + .61f * side;
            if (StepAllowed(s.pos + first)) return first;
            Vector3 second = .42f * away - .61f * side;
            if (StepAllowed(s.pos + second)) return second;
            return Vector3.zero;
        }

        void Neighbour(Actor a, Vector3 player)
        {
            Spot s = a.site;
            Vector3 delta = player - s.pos;
            float distance2 = delta.sqrMagnitude;
            bool near = Mathf.Abs(delta.y) < 1.4f && distance2 < (a.close ? 25 : 15);
            if (!a.aside && distance2 < 1.32f * 1.32f)
            {
                a.aside = true;
                a.step = YieldStep(s, Flat(delta));
                if (a.clip != "respond" || a.remaining <= 0) a.Play("yield", true);
            }
            else if (a.aside && distance2 > 2.15f * 2.15f)
            {
                a.aside = false;
                a.step = Vector3.zero;
            }
            if (near && !a.close && !a.aside && a.remaining <= 0) a.Play("respond", true);
            a.close = near;
            Vector3 p = Vector3.MoveTowards(a.root.position, s.pos + a.step, a.delay * (a.aside ? 2.2f : .85f));
            Vector3 look = Flat(player - p);
            float yaw = near && look.sqrMagnitude > .02f ? Bearing(look) : s.yaw;
            a.Place(p, Mathf.MoveTowardsAngle(a.yaw, yaw, a.delay * (near ? 165 : 85)));
            if (a.remaining <= 0)
            {
                float beat = Mathf.Repeat(clock + .79f * s.id, 12.8f);
                a.Play(!near && beat < 6.2f ? "work" : "idle");
            }
        }

        void Creature(Actor a, Vector3 player)
        {
            Spot s = a.site;
            float phase = clock + s.id % 23;
            if (s.id == 1855)
            {
                float angle = phase * .29f;
                Vector3 p = s.pos + s.span * Circle(angle) + Vector3.up * Mathf.Sin(2 * angle);
                a.Place(p, angle * Mathf.Rad2Deg + 90);
                a.Play("work");
                return;
            }
            Vector3 d = player - s.pos;
            float range = d.sqrMagnitude;
            bool near = range < (a.close ? 21 : 12);
            if (near && !a.close && a.remaining <= 0)
            {
                a.step = YieldStep(s, Flat(d));
                a.Play("respond", true);
            }
            a.close = near;
            bool bird = s.id == 1934;
            bool flee = near && (bird || range < 3.6f);
            Vector3 to = s.pos;
            if (flee)
            {
                to += a.step;
                if (bird) to += Vector3.up * (1.66f + .15f * Mathf.Sin(phase * 3));
            }
            Vector3 p2 = Vector3.MoveTowards(a.root.position, to, a.delay * (bird ? 3.3f : 1.52f));
            Vector3 look = Flat(player - p2);
            float yaw = near && look.sqrMagnitude > .05f ? Bearing(look) : s.yaw + 21 * Mathf.Sin(phase * .69f);
            bool flying = bird && p2.y > s.pos.y + .03f;
            if (flying)
            {
                a.remaining = 0;
                a.Play("fly");
            }
            else if (a.remaining <= 0) a.Play(near || Mathf.Repeat(phase, 9) < 4 ? "idle" : "work");
            a.Place(p2, Mathf.MoveTowardsAngle(a.yaw, yaw, a.delay * 175));
        }

        void ObjectMotion(Actor a, bool reduced)
        {
            Spot s = a.site;
            bool active = a.remaining > 0;
            if (s.type == Site.Scenic && s.span > 0)
            {
                // Continuous, bank-free oval between the two skyline markers.
                float t = Mathf.PI * clock / s.span;
                Vector3 v = (s.target - s.pos) * .5f;
                Vector3 side = Vector3.Cross(Vector3.up, v) * .21f;
                Vector3 p = s.pos + v * (1 - Mathf.Cos(t)) + side * Mathf.Sin(t);
                a.Place(p, Bearing(v * Mathf.Sin(t) + side * Mathf.Cos(t)));
                a.Play("work");
                return;
            }
            if (!active) a.Play(s.id == 1945 || s.id == 1925 || s.id == 1913 ? "work" : "idle");
            if (s.id == 1902 || s.id == 1913)
            {
                float wave = Mathf.Sin(clock * 1.52f);
                a.Place(s.pos + Vector3.up * (wave * (reduced ? .024f : .09f)), s.yaw + wave * 5);
            }
            else if (s.id == 1941 || s.id == 1898 || s.id == 1857 || s.id == 1880 || s.id == 1884)
            {
                float rotation = active ? Mathf.Sin(Mathf.PI * a.remaining / a.duration) : 0;
                float sweep = s.id == 1884 ? 52 : 32;
                if (s.target != Vector3.zero)
                    sweep = Mathf.Clamp(Mathf.DeltaAngle(s.yaw, Bearing(s.target - s.pos)), -92, 92);
                if (active || a.yaw != s.yaw) a.Place(s.pos, s.yaw + sweep * rotation);
            }
        }
    }
}
