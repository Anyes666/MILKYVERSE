using UnityEngine;

namespace Milk.Tide
{
    public sealed partial class TideArt
    {
        const float Tau = 2 * Mathf.PI;

        static Color Dye(Color color, float value)
            => new Color(color.r * value, color.g * value, color.b * value, color.a);

        static Color FootShade(Color c)
            => new Color(c.r * .84f, c.g * .87f, c.b * .94f, c.a);

        static Vector3 Normal(Vector3 a, Vector3 b, Vector3 c)
        {
            var v = Vector3.Cross(b - a, c - a);
            float d = v.sqrMagnitude;
            return d > 1e-16f ? v * (1f / Mathf.Sqrt(d)) : Vector3.up;
        }

        public void Tri(Vector3 a, Vector3 b, Vector3 c, Color color)
        {
            var batch = At((a + b + c) / 3);
            Vector3 n = Normal(a,b,c);
            int i = batch.Add(a, n, color);
            batch.Add(b, n, color);
            batch.Add(c, n, color);
            batch.Face(i, i + 1, i + 2);
        }

        public void Quad(Vector3 a, Vector3 b, Vector3 c, Vector3 d, Color color)
        {
            var batch = At((a + b + c + d) * .25f);
            Flat(batch, a, b, c, d, color, color, color, color);
        }

        // Painted shading stays in the existing solid cells. No extra
        // material or extra pass for the many small book bindings.
        internal void WashQuad(Vector3 a,Vector3 b,Vector3 c,Vector3 d,Color ca,Color cb,Color cc,Color cd)
        {
            Flat(At((a+b+c+d)*.25f),a,b,c,d,ca,cb,cc,cd);
        }
        static void Flat(Batch batch, Vector3 a, Vector3 b, Vector3 c, Vector3 d,
            Color ca, Color cb, Color cc, Color cd)
        {
            Vector3 n = Normal(Vector3.zero, c - a, d - b);
            int i = batch.Add(a, n, ca);
            batch.Add(b, n, cb);
            batch.Add(c, n, cc);
            batch.Add(d, n, cd);
            batch.Panel(i, i + 1, i + 2, i + 3);
        }

        public void Sail(Vector3 a, Vector3 b, Vector3 c, Vector3 d, Color color,
            float wa, float wb, float wc, float wd)
        {
            var batch = At((a + b + c + d) * .25f, Kind.Silk);
            Vector3 n = Normal(Vector3.zero, c - a, d - b);
            int i = batch.Add(a, n, color, wa);
            batch.Add(b, n, color, wb);
            batch.Add(c, n, color, wc);
            batch.Add(d, n, color, wd);
            batch.Panel(i, i + 1, i + 2, i + 3);
            batch.padding = Mathf.Max(batch.padding, Mathf.Max(Mathf.Max(wa,wb), Mathf.Max(wc,wd)));
        }

        public void Box(Vector3 center, Vector3 size, Color color, float yaw = 0)
            => Cube(center, size, Quaternion.Euler(0, yaw, 0), color);

        public void Cube(Vector3 center, Vector3 size, Quaternion rotation, Color color)
        {
            if (size.x <= 0 || size.y <= 0 || size.z <= 0) return;
            var b = At(center);
            Vector3 x = rotation * Vector3.right * (size.x * .5f);
            Vector3 y = rotation * Vector3.up * (size.y * .5f);
            Vector3 z = rotation * Vector3.forward * (size.z * .5f);
            Vector3 p = center - y, q = center + y;
            Color baseColor = Color.Lerp(color, FootShade(color), Mathf.Min(size.y, 1));
            Flat(b, q-x-z, q-x+z, q+x+z, q+x-z, color, color, color, color);
            Flat(b, p-x-z, p+x-z, p+x+z, p-x+z, baseColor, baseColor, baseColor, baseColor);
            Flat(b, p-x+z, p+x+z, q+x+z, q-x+z, baseColor, baseColor, color, color);
            Flat(b, p+x-z, p-x-z, q-x-z, q+x-z, baseColor, baseColor, color, color);
            Flat(b, p+x+z, p+x-z, q+x-z, q+x+z, baseColor, baseColor, color, color);
            Flat(b, p-x-z, p-x+z, q-x+z, q-x-z, baseColor, baseColor, color, color);
            float r = Mathf.Min(size.x, size.z) * .5f;
            if (r > .09f && r < 2 && size.y > .28f && y.y > .46f * size.y)
                Contact(p, r * 1.65f + .16f, .23f);
        }

        public void Beam(Vector3 from, Vector3 to, float width, float depth, Color color)
        {
            Vector3 along = to - from;
            float length = along.magnitude;
            if (length < 1e-5f) return;
            Vector3 up = Mathf.Abs(along.y) > .9999f * length ? Vector3.forward : Vector3.up;
            Cube((from + to) * .5f, new Vector3(width, depth, length),
                Quaternion.LookRotation(along, up), color);
        }

        // Rings run counter-clockwise in a right-handed basis with axis up.
        // Wrap by index so the first and last triangles always share a seam.
        static void Belt(Batch b, int a, int next, int sides)
        {
            for (int i = 0; i < sides; ++i)
            {
                int j = i + 1 == sides ? 0 : i + 1;
                b.Panel(a+i, a+j, next+j, next+i);
            }
        }

        static void Fan(Batch b, int ring, int pole, int sides, bool top)
        {
            for (int i = 0; i < sides; ++i)
            {
                int j = i + 1 == sides ? 0 : i + 1;
                if (top) b.Face(ring+i, ring+j, pole);
                else b.Face(ring+j, ring+i, pole);
            }
        }

        static void Lid(Batch b, int ring, int sides, Vector3 n, Color color, bool top)
        {
            int cap = b.points.Count;
            for (int i = 0; i < sides; ++i)
                b.Add(b.points[ring + i], n, color);
            for (int i = 1; i < sides - 1; ++i)
            {
                if (top) b.Face(cap, cap+i, cap+i+1);
                else b.Face(cap, cap+i+1, cap+i);
            }
        }

        public void Rod(Vector3 from, Vector3 to, float r0, float r1, Color color, int sides = 8)
        {
            Vector3 along = to - from;
            float length = along.magnitude;
            if (length < 1e-5f || (r0 <= 0 && r1 <= 0)) return;
            r0 = Mathf.Max(0, r0);
            r1 = Mathf.Max(0, r1);
            sides = Mathf.Clamp(sides, 3, 64);
            Vector3 axis = along / length;
            Vector3 x = Vector3.Cross(axis, Mathf.Abs(axis.y) > .96f ? Vector3.forward : Vector3.up).normalized;
            Vector3 z = Vector3.Cross(axis, x);
            var b = At((from + to) * .5f);
            int lower = b.points.Count;
            Color low = Color.Lerp(color, FootShade(color), Mathf.Min(1, Mathf.Abs(along.y)));
            Color bottom = along.y < 0 ? color : low;
            Color top = along.y < 0 ? low : color;
            Vector3 tilt = axis * ((r0 - r1) / length);
            float inv = 1 / Mathf.Sqrt(1 + tilt.sqrMagnitude);
            for (int i = 0; i < sides; ++i)
            {
                float angle = Tau * i / sides;
                Vector3 outwards = x * Mathf.Cos(angle) + z * Mathf.Sin(angle);
                b.Add(from + outwards * r0, (outwards + tilt) * inv, bottom);
            }
            int upper = b.points.Count;
            for (int i = 0; i < sides; ++i)
            {
                Vector3 outwards = b.normals[lower + i] / inv - tilt;
                b.Add(to + outwards * r1, b.normals[lower + i], top);
            }
            if (r0 > 0 && r1 > 0) Belt(b, lower, upper, sides);
            else for (int i = 0; i < sides; ++i)
            {
                int j = i + 1 == sides ? 0 : i + 1;
                // Apex positions coincide, but each face keeps its own normal.
                if (r0 > 0) b.Face(lower+i,lower+j,upper+i);
                else b.Face(upper+j,upper+i,lower+i);
            }
            if (r0 > 0) Lid(b, lower, sides, -axis, bottom, false);
            if (r1 > 0) Lid(b, upper, sides, axis, top, true);
            if (Mathf.Abs(axis.y) > .86f && length > .24f)
            {
                float r = along.y > 0 ? r0 : r1;
                if (r > .065f && r < 2) Contact(along.y > 0 ? from : to, 2.24f * r + .18f, .25f);
            }
        }

        public void Ball(Vector3 center, Vector3 radii, Color color, int sides = 8)
        {
            if (radii.x <= 0 || radii.y <= 0 || radii.z <= 0) return;
            sides = Mathf.Clamp(sides, 3, 64);
            int layers = Mathf.Max(3, (sides + 1) / 2);
            var b = At(center);
            int bottom = b.Add(center - Vector3.up * radii.y, Vector3.down, FootShade(color));
            for (int row = 1; row < layers; ++row)
            {
                float latitude = Mathf.PI * (row / (float)layers - .5f);
                float y = Mathf.Sin(latitude), r = Mathf.Cos(latitude);
                Color tint = Color.Lerp(color, FootShade(color), -y);
                int start = b.points.Count;
                for (int i = 0; i < sides; ++i)
                {
                    float angle = Tau * i / sides;
                    float x = Mathf.Cos(angle) * r, z = -Mathf.Sin(angle) * r;
                    var n = new Vector3(x / radii.x, y / radii.y, z / radii.z);
                    b.Add(center + new Vector3(x*radii.x, y*radii.y, z*radii.z), n.normalized, tint);
                }
                if (row == 1) Fan(b, start, bottom, sides, false);
                else Belt(b, start - sides, start, sides);
            }
            int top = b.Add(center + Vector3.up * radii.y, Vector3.up, color);
            Fan(b, top - sides, top, sides, true);
        }

        public void Glow(Vector3 center, float radius, Color color)
        {
            if (radius <= 0) return;
            var b = At(center, Kind.Glow);
            int i = b.Add(center, Vector3.forward, color, -radius, -radius);
            b.Add(center, Vector3.forward, color, radius, -radius);
            b.Add(center, Vector3.forward, color, radius, radius);
            b.Add(center, Vector3.forward, color, -radius, radius);
            b.Panel(i, i+1, i+2, i+3);
            b.padding = Mathf.Max(b.padding, radius * 1.5f);
        }

        public void Water(Vector3 center, Vector2 xzSize, Color color)
        {
            if (xzSize.x <= 0 || xzSize.y <= 0) return;
            var b = At(center, Kind.Water);
            var x = Vector3.right * (xzSize.x * .5f);
            var z = Vector3.forward * (xzSize.y * .5f);
            int i = b.Add(center - x - z, Vector3.up, color);
            b.Add(center - x + z, Vector3.up, color);
            b.Add(center + x + z, Vector3.up, color);
            b.Add(center + x - z, Vector3.up, color);
            b.Panel(i, i+1, i+2, i+3);
            waters.Add(new Bounds(center, new Vector3(xzSize.x, 0, xzSize.y)));
        }
    }
}
