using UnityEngine;

namespace Milk.Tide
{
    public sealed partial class TideCast
    {
        Actor ride;
        Actor returningWing;
        Vector3 departure;
        float elapsed, returnTime;
        public bool Riding => ride != null;
        public int Vehicle => Riding ? Mathf.Max(0, ride.site.id) : 0;
        public Vector3 Rider { get; private set; }
        public float Yaw { get; private set; }
        public float Progress { get; private set; }
        public string Pose { get; private set; } = "Idle";

        static float Bearing(Vector3 d) => Mathf.Atan2(d.x, d.z) * Mathf.Rad2Deg;
        static bool Transport(Spot s) => s.type == Site.Boat || s.type == Site.Whale ||
            s.type == Site.Ride || s.type == Site.Current || s.id == 1862 || s.id == 1931;
        static Vector3 WingSide(Spot s) =>
            2.15f * Vector3.Cross(Vector3.up, Flat(s.target - s.pos).normalized);

        // Station coordinates in the city are on dry paving. At sea the two
        // timbers of each jetty have separate, authored passenger and keel points.
        static Vector3 Landing(Spot s, bool end)
        {
            if (s.type == Site.Whale) return s.target;
            if (s.id == 1875 || s.id == 1922) return SeaGarden.BoatLanding(s.id, end);
            if (s.id == 1862 && !end) return s.pos - 1.2f * Vector3.right;
            if (s.id == 1931 && !end) return s.pos + 1.6f * Vector3.right;
            if (s.id == 1908 && !end) return s.pos + WingSide(s);
            if (s.id == 1937) return new Vector3(end ? -16.85f : 16.85f, 0, 18.5f);
            if (s.id == 1942) return new Vector3(0, 0, end ? 56.85f : 37.65f);
            return end ? s.target : s.pos;
        }

        static Vector3 Berth(Spot s, bool end)
        {
            if (s.id == 1937) return new Vector3(end ? -14.36f : 14.36f, -1.03f, 18.5f);
            if (s.id == 1942) return new Vector3(0, -1.24f, end ? 53.6f : 40.9f);
            // The upper terrace ends at x=26. Stay outside its slab until dismount.
            if (s.id == 1862) return new Vector3(s.pos.x, end ? s.target.y : s.pos.y, s.pos.z);
            return end ? s.target : s.pos;
        }

        // Foot points measured in the bind mesh before playback. Preserve them
        // relative to the torso or hull, including the whale's pitch and heave.
        static void Dock(Actor a)
        {
            Spot s = a.site;
            if (!a.root) return;
            a.Place(Berth(s, a.atEnd), s.yaw);
            if (a.support) return;
            switch (s.id)
            {
                case 1896: a.seat = new Vector3(0, 3.23f, 1.92f); break;
                case 1875: a.seat = new Vector3(0, 1.26f, 1.88f); break;
                case 1922: a.seat = new Vector3(0, 1.07f, .57f); break;
                case 1937: a.seat = new Vector3(0, 1.89f, -.36f); break;
                case 1942: a.seat = new Vector3(0, 1.82f, .16f); break;
                case 1908: a.seat = new Vector3(0, .85f, -.14f); break;
                case 1862: a.seat = new Vector3(0, .38f, .54f); break;
            }
            a.support = a.root.Find(s.id == 1896 ? "base/float" : "base/hull");
            if (!a.support) a.support = a.root;
            a.seat = a.support.InverseTransformPoint(a.root.TransformPoint(a.seat));
        }

        void Begin(Actor a, Vector3 player)
        {
            if (a == returningWing)
            {
                returningWing = null;
                Dock(a);
            }
            ride = a;
            elapsed = Progress = 0;
            departure = Rider = player;
            Spot s = a.site;
            a.remaining = 0;
            a.Play(s.id == 1896 ? "swim" : "work");
            Yaw = s.yaw;
            if (s.id == 1931) Yaw = Bearing(s.target - s.pos);
            if (s.type == Site.Boat && a.atEnd) Yaw += 180;
            Pose = "Jump";
        }

        void Advance(float dt)
        {
            Spot s = ride.site;
            elapsed += dt;
            Progress = Mathf.Clamp01(elapsed / s.span);
            if (elapsed + .0002f >= s.span)
            {
                Progress = 1;
                Finish(true);
                return;
            }
            float t = Progress;
            Vector3 foot, flightOffset = Vector3.zero;
            if (s.type == Site.Ride || s.type == Site.Current || s.id == 1931)
            {
                float gain = s.id == -11 ? 4.5f : s.id == 1931 ? 1.35f : 2.8f;
                // Match the two hoops on each wind lane, including their height.
                foot = Vector3.Lerp(s.pos, s.target, t) + Vector3.up * (gain * Mathf.Sin(Mathf.PI * t));
                // Maintain the lane's forward speed while settling the initial lateral
                // offset and seat height. Blending to a moving endpoint doubles speed.
                flightOffset = foot - (t < .5f ? s.pos : s.target);
                if (s.id == 1908)
                {
                    var slip = WingSide(s) * Mathf.SmoothStep(0, 1, 1 - (s.span - elapsed) / .4f);
                    ride.Place(foot + slip, Yaw);
                    foot = ride.support.TransformPoint(ride.seat);
                }
                Pose = "Glide";
            }
            else
            {
                float u = Mathf.SmoothStep(0, 1, t);
                if (s.type == Site.Whale)
                {
                    Yaw = Bearing(SeaGarden.WhalePosition(t + .001f) - SeaGarden.WhalePosition(t - .001f));
                    ride.Place(SeaGarden.WhalePosition(t), Yaw);
                }
                else
                {
                    Vector3 start = Berth(s, ride.atEnd), end = Berth(s, !ride.atEnd);
                    // Keep the long masts parallel to the narrow jetties. On the
                    // return leg the ferries back out and the passenger turns.
                    ride.Place(Vector3.Lerp(start, end, u), s.yaw);
                }
                foot = ride.support.TransformPoint(ride.seat);
                Pose = s.id == 1862 ? "Idle" : "Drive";
            }
            // Blend from the actual feet, not from an assumed centre of a button.
            float hop = s.type == Site.Whale ? .78f : s.type == Site.Boat ? .58f : .4f;
            float enter = Mathf.Clamp01(elapsed / hop);
            float exit = Mathf.Clamp01((s.span - elapsed) / hop);
            if (enter < 1 || exit < 1)
            {
                float k = Mathf.Min(enter, exit);
                Vector3 ground = enter < 1 ? departure : Landing(s, !ride.atEnd);
                foot = Vector3.Lerp(ground + flightOffset, foot, Mathf.SmoothStep(0, 1, k)) +
                    Vector3.up * (.53f * Mathf.Sin(Mathf.PI * k));
                Pose = "Jump";
            }
            Rider = foot;
        }

        public void CancelRide()
        {
            if (!Riding) return;
            var s = ride.site;
            Finish((Rider - Landing(s, !ride.atEnd)).sqrMagnitude <
                (Rider - Landing(s, ride.atEnd)).sqrMagnitude);
        }

        void Finish(bool arrived)
        {
            Spot s = ride.site;
            bool end = arrived != ride.atEnd;
            Rider = Landing(s, end);
            if (s.type == Site.Boat || s.id == 1862)
            {
                ride.atEnd = end;
                Yaw = Bearing(Rider - Berth(s, end));
            }
            else if (s.type == Site.Whale) Yaw = 180;
            if (s.id == 1908 && Progress == 1)
            {
                returningWing = ride;
                returnTime = 0;
            }
            else
            {
                Dock(ride);
                ride.Play("idle");
            }
            Pose = "Idle";
            ride = null;
        }

        // Release the glider into a higher return arc after the passenger has
        // jumped clear. It can be seen turning back from the lower platform.
        void ReturnWing(float dt)
        {
            Actor a = returningWing;
            Spot s = a.site;
            returnTime += dt;
            float t = Mathf.Clamp01(returnTime / s.span);
            float turn = Mathf.SmoothStep(0, 1, Mathf.Min(t, 1 - t) * 7);
            Vector3 p = Vector3.Lerp(s.target + WingSide(s), s.pos, Mathf.SmoothStep(0, 1, t));
            p.y += 10 * Mathf.Sin(t * Mathf.PI);
            a.Place(p, s.yaw + 180 * turn);
            if (t < 1) return;
            a.Play("idle");
            returningWing = null;
        }
    }
}
