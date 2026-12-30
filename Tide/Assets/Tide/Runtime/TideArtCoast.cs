using System.Collections.Generic;
using UnityEngine;

namespace Milk.Tide
{
    public sealed partial class TideArt
    {
        // One packed field covers the playable area plus a margin. R is the
        // distance to the real waterline. G and B hold contact shade and its
        // elevation, so a post on a bridge doesn't darken the street above.
        const int Field = 512;
        const float Density = 3.2f;
        const float Rim = 2.1f * Density;
        internal float AtlasAcross {get;set;}=.5f;
        internal float AtlasOffset {get;set;}=.275f;
        internal bool WalkingPool {get;set;}
        Vector4 Atlas => new Vector4(Density / Field, Density / Field, AtlasAcross, AtlasOffset);
        readonly List<Bounds> waters = new List<Bounds>();
        readonly List<(Vector3 p, float r, float strength)> stamps =
            new List<(Vector3, float, float)>();

        void Contact(Vector3 p, float r, float strength)
        {
            if (shared == null && r > 0) stamps.Add((p, Mathf.Min(8, r), strength));
        }

        Vector2 Texel(Vector3 p) => new Vector2(
            p.x * Density + Field * Atlas.z - .5f, p.z * Density + Field * Atlas.w - .5f);

        void Shade(Color32[] pixels, Vector3 p, float r, float strength)
        {
            Vector2 q = Texel(p);
            r = Mathf.Max(r * Density, 1.2f);
            float radius2 = 1 / (r * r);
            int x0 = Mathf.Max(0, Mathf.FloorToInt(q.x - r));
            int x1 = Mathf.Min(Field - 1, Mathf.CeilToInt(q.x + r));
            int y0 = Mathf.Max(0, Mathf.FloorToInt(q.y - r));
            int y1 = Mathf.Min(Field - 1, Mathf.CeilToInt(q.y + r));
            byte height = (byte)Mathf.Clamp(Mathf.RoundToInt((p.y + 12) * 6), 0, 255);
            for (int y = y0; y <= y1; ++y)
            for (int x = x0; x <= x1; ++x)
            {
                float dx = q.x - x, dy = q.y - y;
                float h = 1 - (dx * dx + dy * dy) * radius2;
                if (h <= 0) continue;
                byte value = (byte)(255 * h * h * strength);
                int index = y * Field + x;
                // Fill the height channel out to the falloff edge even for a
                // nearly exhausted imprint. Bilinear samples need valid ground
                // elevation on both sides of a small contact.
                if (pixels[index].g > 0 && value <= pixels[index].g) continue;
                pixels[index].g = value;
                pixels[index].b = height;
            }
        }

        static Vector3 Cut(Vector3 a, Vector3 b, float h)
            => a + (b - a) * ((h - a.y) / (b.y - a.y));

        // Work only on the thin ribbon touching the water. Long, oblique
        // intersections are split to keep raster cost proportional to length.
        static void Ripple(Color32[] pixels, Vector2 a, Vector2 b)
        {
            var d = b - a;
            float length2 = d.sqrMagnitude;
            if (length2 < 1e-6f) return;
            if (Mathf.Min(a.x,b.x) > Field + Rim || Mathf.Max(a.x,b.x) < -Rim ||
                Mathf.Min(a.y,b.y) > Field + Rim || Mathf.Max(a.y,b.y) < -Rim) return;
            if (Mathf.Abs(d.x) > 16 && Mathf.Abs(d.y) > 16)
            {
                var mid = (a + b) * .5f;
                Ripple(pixels, a, mid);
                Ripple(pixels, mid, b);
                return;
            }
            int x0 = Mathf.Max(0, Mathf.FloorToInt(Mathf.Min(a.x,b.x) - Rim));
            int x1 = Mathf.Min(Field - 1, Mathf.CeilToInt(Mathf.Max(a.x,b.x) + Rim));
            int y0 = Mathf.Max(0, Mathf.FloorToInt(Mathf.Min(a.y,b.y) - Rim));
            int y1 = Mathf.Min(Field - 1, Mathf.CeilToInt(Mathf.Max(a.y,b.y) + Rim));
            float inv = 1 / length2;
            for (int y = y0; y <= y1; ++y)
            for (int x = x0; x <= x1; ++x)
            {
                float dx = x - a.x, dy = y - a.y;
                float t = Mathf.Clamp01((dx * d.x + dy * d.y) * inv);
                dx -= t * d.x;
                dy -= t * d.y;
                float d2 = dx*dx + dy*dy;
                if (d2 >= Rim * Rim) continue;
                byte near = (byte)(255 * (1 - Mathf.Sqrt(d2) / Rim));
                int index = y * Field + x;
                if (near > pixels[index].r) pixels[index].r = near;
            }
        }

        void Coastline(Color32[] pixels, Batch b, Bounds water, int start, int stop)
        {
            float h = water.center.y;
            Vector3 min = water.min, max = water.max;
            for (int i = start; i < stop; i += 3)
            {
                Vector3 u = b.points[b.indices[i]], v = b.points[b.indices[i+1]], w = b.points[b.indices[i+2]];
                bool a = u.y > h, c = v.y > h, d = w.y > h;
                if (a == c && a == d) continue;
                // Place the lone above- or below-water vertex at u.
                if (a == c) (u, w) = (w, u);
                else if (a == d) (u, v) = (v, u);
                var p = Cut(u,v,h);
                var q = Cut(u,w,h);
                if ((p.x < min.x && q.x < min.x) || (p.x > max.x && q.x > max.x) ||
                    (p.z < min.z && q.z < min.z) || (p.z > max.z && q.z > max.z)) continue;
                Ripple(pixels, Texel(p), Texel(q));
            }
        }

        Texture2D readyCoast;
        System.Collections.IEnumerable CoastSteps()
        {
            if (waters.Count == 0 && stamps.Count == 0) yield break;
            var pixels = new Color32[Field * Field];
            int pending=0;
            foreach (var s in stamps){
                Shade(pixels,s.p,s.r,s.strength);
                if(++pending>=512){pending=0;yield return null;}
            }
            // A sloped edge can only meet a pool if its renderer bounds do.
            // Preserve original triangle order inside every retained batch.
            const int grain=3*3072;
            foreach (var water in waters){
                var ext=water;
                ext.Expand(.08f);
                foreach (var batch in batches){
                    if(batch.kind!=Kind.Solid)continue;
                    if(!batch.extents.Intersects(ext))continue;
                    int total=batch.indices.Count;
                    for(int start=0;start<total;start+=grain){
                        Coastline(pixels,batch,water,start,Mathf.Min(total,start+grain));
                        yield return null;
                    }
                }
            }
            var field = new Texture2D(Field, Field, TextureFormat.RGBA32, false, true)
            {
                name = "Tide shore and contacts", filterMode = FilterMode.Bilinear,
                wrapMode = TextureWrapMode.Clamp
            };
            Own(field);
#if UNITY_EDITOR
            RecordBank(pixels);
#endif
            field.SetPixels32(pixels);
            field.Apply(false, true);
            readyCoast=field;
        }
    }
}
