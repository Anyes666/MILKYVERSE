using UnityEngine;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    internal static class CivicArchive
    {
        // All authored positions use the caller's level datum and are converted only at emission.
        internal static void Build(TideArt a, Vector3 o) => new Hall(a, o).Build();

        sealed class Hall
        {
            const float End = 9.90f;
            const float WallOuter = 5.34f;
            const float WallInner = 4.54f;
            const float Spring = 4.52f;
            const float VaultRadius = 4.59f;
            const float VaultRise = 3.58f;
            const int VaultSides = 20;
            const int RibSides = 17;

            static readonly Color Mortar = C("29333e"), Slate = C("46596b"),
                Stone = C("617583"), Cut = C("81949c"), Deep = C("374656"),
                Granite = C("687278"), Carving = C("657b87"), Brass = C("a18155"),
                Iron = C("453d38"), Rust = C("82523d"), Bronze = C("a18152"),
                Timber = C("534038"), WoodEdge = C("82634e"), WoodRib = C("6b5247"),
                Warm = C("e1a65e"), Amber = C("fac47b"), Pale = C("fff2c4"),
                Green = C("83d780"), Phosphor = C("d6f9ae"), Cool = C("a3c7da"),
                Moss = C("465d39"), Lichen = C("7f9251");

            static readonly Color[] Bindings = {
                C("95664b"), C("735347"), C("ad7954"), C("65514a"), C("69494a"),
                C("856846"), C("4b5962"), C("657064"), C("a18363"), C("593f42")
            };

            static readonly float[] Shelves = { 7.77f, 4.18f, .49f };
            static readonly float[] RibStations = { 9.53f, 5.98f, 2.31f, -1.37f, -5.53f, -9.53f };
            static readonly float[] RoofCuts = { -End, 1.88f, 3.56f, 6.78f, 7.91f, End };
            static readonly Vector3[] GreenSconces = {
                new Vector3(-4.12f, 2.62f, -2.00f), new Vector3(4.12f, 2.78f, -3.10f),
                new Vector3(4.12f, 2.70f, -6.36f), new Vector3(-4.12f, 2.64f, -7.58f)
            };
            static readonly Vector3 FlowerCage = new Vector3(-3.18f, 1.90f, -4.05f);

            readonly TideArt art;
            readonly Vector3 origin;
            readonly System.Random rng = new System.Random(47069);

            internal Hall(TideArt art, Vector3 origin)
            {
                this.art = art;
                this.origin = origin;
            }

            internal void Build()
            {
                Floor();
                for (int side = -1; side <= 1; side += 2) Wall(side);
                Vault();
                for (int i = 0; i < RibStations.Length; i++)
                    Rib(RibStations[i], i == 0 || i == RibStations.Length - 1);
                for (int side = -1; side <= 1; side += 2)
                    foreach (float z in Shelves) Bookcase(side, z);
                GreenGallery();
            }

            static Vector3 P(float x, float y, float z) => new Vector3(x, y, z);
            static Color Tone(Color color, float value) => new Color(color.r * value,
                color.g * value, color.b * value, color.a);

            float Between(float lo, float hi) => lo + (hi - lo) * (float)rng.NextDouble();

            static float Patch(float u, float v, float scaleU, float scaleV)
            {
                float d = Mathf.Clamp01(1f - u * u / scaleU - v * v / scaleV);
                return d * d;
            }

            static Color Lit(Vector3 p, Color color)
            {
                float sky = Mathf.Max(Patch(p.x - .24f, p.z - 2.73f, 10f, 5.6f),
                    .88f * Patch(p.x + .28f, p.z - 7.30f, 8.0f, 4.6f));
                float entry = .34f * Mathf.SmoothStep(0f, 1f, Mathf.Clamp01((p.z - 7.3f) / 2.6f));
                float heat = 0f;
                foreach (float z in Shelves)
                {
                    float side = Mathf.Abs(p.x) - 3.64f;
                    heat = Mathf.Max(heat, Patch(side, p.z - z - .67f, 7f, 7f) *
                        Mathf.Clamp01(1f - Mathf.Abs(p.y - .84f) * .35f));
                }
                float jade = 0f;
                foreach (Vector3 lamp in GreenSconces)
                {
                    Vector3 d = p - lamp;
                    float h = Patch(d.x, d.z, 9.8f, 5.5f) * Mathf.Clamp01(1f - Mathf.Abs(d.y) * .28f);
                    jade = Mathf.Max(jade, h * h);
                }
                jade = Mathf.Max(jade, .35f * Patch(p.x + 3.18f, p.z + 4.05f, 5.5f, 3.0f) *
                    Mathf.Clamp01(1f - Mathf.Abs(p.y - 1.9f) * .43f));

                color = Color.Lerp(color, Cool, Mathf.Min(.48f, sky * .46f + entry));
                color = Color.Lerp(color, Warm, .48f * heat);
                return Color.Lerp(color, Green, .51f * jade);
            }

            void Box(Vector3 at, Vector3 size, Color tint) => art.Box(origin + at, size, tint);
            void Block(Vector3 at, Vector3 size) => art.Block(origin + at, size);
            void Rod(Vector3 from, Vector3 to, float start, float end, Color tint, int sides = 6)
                => art.Rod(origin + from, origin + to, start, end, tint, sides);
            void Beam(Vector3 from, Vector3 to, float w, float d, Color tint)
                => art.Beam(origin + from, origin + to, w, d, tint);

            void Face(Vector3 a, Vector3 b, Vector3 c, Vector3 d, Vector3 normal, Color tint, bool light = false)
            {
                if (Vector3.Dot(Vector3.Cross(b - a, c - a), normal) < 0f) (b, d) = (d, b);
                if (light)
                    art.WashQuad(origin + a, origin + b, origin + c, origin + d,
                        Lit(a, tint), Lit(b, tint), Lit(c, tint), Lit(d, tint));
                else
                    art.Quad(origin + a, origin + b, origin + c, origin + d, tint);
            }

            void Triangle(Vector3 a, Vector3 b, Vector3 c, Vector3 normal, Color tint)
            {
                if (Vector3.Dot(Vector3.Cross(b - a, c - a), normal) < 0f) (b, c) = (c, b);
                art.Tri(origin + a, origin + b, origin + c, tint);
            }

            void Floor()
            {
                Box(P(0, -.061f, 0), P(10.67f, .102f, 19.80f), Mortar);
                art.Walk(origin + P(0, -.040f, 0), P(10.67f, .122f, 19.80f), Quaternion.identity);
                const int rows = 24;
                const int columns = 7;
                for (int row = 0; row < rows; ++row)
                {
                    float z0 = -End + 2f * End * row / rows + .020f;
                    float z1 = -End + 2f * End * (row + 1) / rows - .020f;
                    float x = -WallOuter + .02f;
                    for (int col = 0; col < columns; col++)
                    {
                        float next = col == columns - 1 ? WallOuter - .02f :
                            -WallOuter + 2f * WallOuter * (col + 1) / columns +
                            (row % 2 == 0 ? -.33f : .27f) + Between(-.23f, .23f);
                        Flag(x + .017f, next - .016f, z0, z1, row, col);
                        x = next;
                    }
                }

                // Worn twin metal stringers underfoot echo the lamps and shoulder ribs.
                foreach (float x in new[] { -2.74f, 2.74f })
                for (int row = 0; row < 18; row++)
                {
                    float z = -9.33f + row * 1.095f;
                    Vector3 p = P(x, .026f, z);
                    Face(p, p + P(-.047f, 0, .33f), p + P(0, 0, .77f), p + P(.047f, 0, .33f),
                        Vector3.up, Lit(p, Tone(Brass, .75f)));
                }
            }

            void Flag(float x0, float x1, float z0, float z1, int row, int col)
            {
                float y = .015f + Between(0, .008f);
                Vector3 p = P(x0 + Between(.015f, .069f), y, z0 + Between(.004f, .040f));
                Vector3 q = P(x0 + Between(.023f, .091f), y, z1 - Between(.004f, .051f));
                Vector3 r = P(x1 - Between(.025f, .082f), y, z1 - Between(.002f, .042f));
                Vector3 s = P(x1 - Between(.014f, .063f), y, z0 + Between(.002f, .048f));
                Color color = Color.Lerp(Slate, Granite, Between(.12f, .78f));
                Color edge = Tone(color, .64f);
                Vector3 low = Vector3.down * .034f;
                Face(p, q, r, s, Vector3.up, color, true);
                Face(p + low, q + low, q, p, Vector3.left, edge);
                Face(q + low, r + low, r, q, Vector3.forward, edge);
                Face(r + low, s + low, s, r, Vector3.right, edge);
                Face(s + low, p + low, p, s, Vector3.back, edge);

                // Broken sheen stays on the stone itself and follows the window pools.
                if (col < 1 || col > 5 || (row + col) % 3 == 0) return;
                Vector3 u = Vector3.Lerp(p, s, Between(.26f, .46f)) + .0015f * Vector3.up;
                Vector3 v = Vector3.Lerp(q, r, Between(.47f, .63f)) + .0015f * Vector3.up;
                Vector3 delta = v - u;
                Color shine = Color.Lerp(Lit(u, color), Cool, Mathf.Abs(u.x) < 2.0f ? .30f : .15f);
                for (int fleck = 0; fleck < 2; fleck++)
                {
                    Vector3 start = u + delta * (fleck * .44f + Between(.11f, .21f));
                    Vector3 crest = start + .065f * Vector3.right + delta * .092f;
                    Vector3 end = start + delta * Between(.17f, .27f);
                    Triangle(start, crest, end, Vector3.up, Tone(shine, 1f + fleck * .07f));
                }
            }

            void Wall(int side)
            {
                float x = side * (WallInner + WallOuter) * .5f;
                Box(P(x, Spring * .5f, 0), P(WallOuter - WallInner, Spring, 2f * End), Mortar);
                Block(P(x - side * .054f, Spring * .5f, 0), P(.91f, Spring, 2f * End));
                for (int face = -1; face <= 1; face += 2)
                {
                    float faceX = side * (face < 0 ? WallInner : WallOuter);
                    Vector3 normal = P(side * face, 0, 0);
                    int rows = face < 0 ? 7 : 6;
                    float course = Spring / rows;
                    for (int row = 0; row < rows; row++)
                    {
                        float z = -End + .021f;
                        while (z < End - .04f)
                        {
                            float next = z + Between(.87f, 1.83f);
                            if (next > End - .62f) next = End - .021f;
                            float y = row * course + Between(.012f, .033f);
                            Color tint = Color.Lerp(Deep, face < 0 ? Stone : Granite, Between(.31f, .93f));
                            StoneFace(faceX, y, (row + 1) * course - .031f,
                                z, next, normal, tint, face < 0);
                            z = next + .027f;
                        }
                    }
                }

                // Outer foundation, spring cornice and three shallow buttresses remain on the mass.
                Box(P(side * 5.15f, .13f, 0), P(.65f, .26f, 19.75f), Deep);
                Box(P(side * 5.08f, Spring - .10f, 0), P(.74f, .18f, 19.73f), Granite);
                foreach (float z in new[] { -7.75f, -1.42f, 5.95f })
                {
                    Box(P(side * 5.17f, 1.92f, z), P(.60f, 3.84f, .86f), Slate);
                    Box(P(side * 5.16f, .23f, z), P(.66f, .45f, 1.06f), Stone);
                    Box(P(side * 5.16f, 3.85f, z), P(.64f, .17f, .99f), Stone);
                }
            }

            void StoneFace(float x, float y0, float y1, float z0, float z1, Vector3 n, Color tint, bool light)
            {
                Vector3 a = P(x, y0, z0), b = P(x, y0, z1), c = P(x, y1, z1), d = P(x, y1, z0);
                Vector3 depth = n * Between(.022f, .079f);
                Vector3 p = a + depth + P(0, .037f, .045f);
                Vector3 q = b + depth + P(0, .032f, -.042f);
                Vector3 r = c + depth + P(0, -.041f, -.041f);
                Vector3 s = d + depth + P(0, -.033f, .045f);
                Face(p, q, r, s, n, tint, light);
                Face(a, b, q, p, Vector3.down, Tone(tint, .72f), light);
                Face(b, c, r, q, Vector3.forward, Tone(tint, .82f), light);
                Face(c, d, s, r, Vector3.up, Tone(tint, 1.13f), light);
                Face(d, a, p, s, Vector3.back, Tone(tint, .80f), light);
            }

            static Vector3 Arc(float t, float z, float radius, float rise) =>
                P(-radius * Mathf.Cos(t), Spring + rise * Mathf.Sin(t), z);

            static Vector3 VaultPoint(int i, float z, float shell = 0f) =>
                Arc(Mathf.PI * i / VaultSides, z, VaultRadius + shell, VaultRise + shell);

            void Vault()
            {
                for (int cell = 0; cell < RoofCuts.Length - 1; cell++)
                {
                    float z0 = RoofCuts[cell], z1 = RoofCuts[cell + 1];
                    bool window = cell == 1 || cell == 3;
                    for (int i = 0; i < VaultSides; i++)
                    {
                        if (window && i >= 8 && i < 12) continue;
                        Vector3 n = (P(0, Spring, z0) - VaultPoint(i + 1, z0)).normalized;
                        Vector3 a = VaultPoint(i, z0), b = VaultPoint(i + 1, z0);
                        Vector3 c = VaultPoint(i + 1, z1), d = VaultPoint(i, z1);
                        Color tint = Color.Lerp(Slate, Deep, i % 3 * .11f + (z1 < 0 ? .30f : .07f));
                        Face(a, b, c, d, n, tint, true);
                        Face(VaultPoint(i, z0, .39f), VaultPoint(i + 1, z0, .39f),
                            VaultPoint(i + 1, z1, .39f), VaultPoint(i, z1, .39f), -n, Granite);

                        // Surface bricks use the shell's facets, including the mortar behind each seam.
                        int tiles = Mathf.CeilToInt((z1 - z0) / 1.05f);
                        for (int j = 0; j < tiles; j++)
                        {
                            float u = (j + .023f) / tiles, v = (j + .977f) / tiles;
                            float phase = (i % 2 == 0 ? .18f : -.18f) / tiles;
                            if (j > 0) u += phase;
                            if (j < tiles - 1) v += phase;
                            Vector3 lip = n * .019f;
                            Face(Vector3.Lerp(a, d, u) + (b - a) * .036f + lip,
                                Vector3.Lerp(b, c, u) + (a - b) * .036f + lip,
                                Vector3.Lerp(b, c, v) + (a - b) * .036f + lip,
                                Vector3.Lerp(a, d, v) + (b - a) * .036f + lip,
                                n, Color.Lerp(tint, Stone, Between(.16f, .49f)), true);
                        }
                    }
                    if (window)
                    {
                        Skylight(z0, z1);
                    }
                    else
                    {
                        VaultBlock(8, 12, z0, z1);
                    }
                }
                for (int i = 0; i < 8; i += 2)
                {
                    VaultBlock(i, i + 2, -End, End);
                    VaultBlock(18 - i, 20 - i, -End, End);
                }
                // Exposed shell ends, including the wall-to-barrel shoulders.
                for (int side = -1; side <= 1; side += 2)
                for (int i = 0; i < VaultSides; i++)
                {
                    float z = side * End;
                    Face(VaultPoint(i, z), VaultPoint(i + 1, z), VaultPoint(i + 1, z, .39f),
                        VaultPoint(i, z, .39f), side * Vector3.forward, Stone);
                }
            }

            void VaultBlock(int i, int j, float z0, float z1)
            {
                Vector3 a = VaultPoint(i, z0), b = VaultPoint(j, z1);
                float low = Mathf.Min(a.y, b.y) - .024f;
                float high = i == 8 ? Spring + VaultRise + .40f : Mathf.Max(a.y, b.y) + .45f;
                Block(P((a.x + b.x) * .5f, (low + high) * .5f, (z0 + z1) * .5f),
                    P(b.x - a.x + .012f, high - low, z1 - z0));
            }

            void Skylight(float z0, float z1)
            {
                // Dark, open stone rebates and an upstand around each through-cut.
                for (int side = -1; side <= 1; side += 2)
                {
                    int i = side < 0 ? 8 : 12;
                    Face(VaultPoint(i, z0), VaultPoint(i, z1), VaultPoint(i, z1, .39f),
                        VaultPoint(i, z0, .39f), -side * Vector3.right, Cut);
                    float x = VaultPoint(i, z0, .39f).x;
                    Box(P(x, 8.44f, (z0 + z1) * .5f), P(.17f, .45f, z1 - z0 + .18f), Stone);
                    float z = side < 0 ? z0 : z1;
                    for (int k = 8; k < 12; k++)
                        Face(VaultPoint(k, z), VaultPoint(k + 1, z), VaultPoint(k + 1, z, .39f),
                            VaultPoint(k, z, .39f), -side * Vector3.forward, Cut);
                    Box(P(0, 8.62f, z), P(3.22f, .32f, .17f), Stone);
                }
            }

            void Rib(float z, bool portal)
            {
                float radius = portal ? 3.13f : z < 0 ? 3.68f : 3.78f;
                float rise = z < 0 ? 3.02f : 3.14f;
                float outerRadius = portal ? 3.83f : 4.61f;
                float outerRise = z < 0 ? 3.49f : 3.60f;
                float halfDepth = portal ? .32f : .245f;
                for (int i = 0; i < RibSides; i++)
                {
                    float t0 = i * Mathf.PI / RibSides, t1 = (i + 1) * Mathf.PI / RibSides;
                    float tm = (t0 + t1) * .5f;
                    Vector3 n = P(-Mathf.Cos(tm), Mathf.Sin(tm), 0);
                    // A continuous dark bedding ring closes the joints between separate voussoirs.
                    Wedge(t0, t1, z, radius + .048f, rise + .045f, outerRadius, outerRise,
                        halfDepth - .07f, n, Deep);
                    bool crown = i == RibSides / 2;
                    float lip = crown ? .081f : 0f;
                    float depth = halfDepth + (crown ? .055f : 0f);
                    Color tint = crown ? Cut : Color.Lerp(Slate, Stone, Between(.35f, .87f));
                    Wedge(t0 + .006f, t1 - .006f, z, radius - lip, rise - lip,
                        outerRadius - .013f, outerRise - .013f, depth, n, tint);
                    for (int face = -1; face <= 1; face += 2)
                    {
                        float on = z + face * (depth + .004f);
                        Vector3 normal = face * Vector3.forward;
                        float a0 = t0 + .014f, a1 = t1 - .014f;
                        Face(Arc(a0, on, radius + .088f, rise + .074f),
                            Arc(a1, on, radius + .088f, rise + .074f),
                            Arc(a1, on, radius + .173f, rise + .126f),
                            Arc(a0, on, radius + .173f, rise + .126f), normal,
                            Lit(Arc(tm, z, radius, rise), Color.Lerp(Carving, Brass, portal ? .48f : .26f)));
                        if (i % 2 != 0 && !crown) continue;
                        Vector3 center = Vector3.Lerp(Arc(tm, on, radius, rise),
                            Arc(tm, on, outerRadius, outerRise), .54f);
                        if (crown)
                            Rosette(center + normal * .013f, Vector3.right, Vector3.up, normal,
                                portal ? .218f : .174f, Brass, Cut);
                        else
                            Petal(center, n, Vector3.Cross(normal, n), normal, .119f, .051f, Lit(center, Carving));
                    }
                }
                for (int side = -1; side <= 1; side += 2) Pier(side, z, radius, halfDepth, portal);
                if (portal) Portal(z, radius, rise, outerRadius, outerRise);
            }

            void Wedge(float t0, float t1, float z, float radius, float rise, float outerRadius,
                float outerRise, float halfDepth, Vector3 n, Color tint)
            {
                float front = z + halfDepth, back = z - halfDepth;
                Vector3 a = Arc(t0, front, radius, rise), b = Arc(t1, front, radius, rise);
                Vector3 c = Arc(t1, front, outerRadius, outerRise), d = Arc(t0, front, outerRadius, outerRise);
                Vector3 span = 2f * halfDepth * Vector3.back;
                Face(a, b, c, d, Vector3.forward, tint, true);
                Face(a + span, b + span, c + span, d + span, Vector3.back, tint, true);
                Face(a, b, b + span, a + span, -n, Tone(tint, .78f), true);
                Face(c, d, d + span, c + span, n, Tone(tint, 1.05f));
                Vector3 tangent = Vector3.Cross(Vector3.forward, n);
                Face(a, d, d + span, a + span, tangent, Tone(tint, .84f));
                Face(b, c, c + span, b + span, -tangent, Tone(tint, .84f));
            }

            void Pier(int side, float z, float radius, float halfDepth, bool portal)
            {
                float x = side * (radius + .26f);
                float width = portal ? .77f : .68f, depth = 2f * halfDepth + (portal ? .08f : .20f);
                Box(P(x + side * .04f, 2.29f, z), P(width, 4.48f, depth), Lit(P(x, 2.1f, z), Slate));
                Box(P(x, .15f, z), P(width + .23f, .29f, depth + .18f), Deep);
                Box(P(x, .35f, z), P(width + .12f, .12f, depth + .15f), Lit(P(x, .35f, z), Stone));
                Box(P(x, 4.37f, z), P(width + .22f, .20f, depth + .20f), Stone);
                Box(P(x, 4.20f, z), P(width + .115f, .096f, depth + .14f), Slate);
                Box(P(x, 4.48f, z), P(width + .17f, .10f, depth + .17f), Cut);
                Block(P(x, 2.25f, z), P(width + .23f, 4.50f, depth + .20f));
                for (int face = -1; face <= 1; face += 2)
                {
                    float fz = z + face * (depth * .5f + (portal ? -.003f : .031f));
                    Vector3 normal = face * Vector3.forward;
                    float shaft = x - side * .061f;
                    Rod(P(shaft, .46f, fz), P(shaft, 4.20f, fz), .107f, .080f,
                        Lit(P(x, 2.08f, z), Color.Lerp(Stone, Carving, .27f)), 7);
                    for (int i = 0; i < 5; i++)
                    {
                        Vector3 at = P(x + side * .219f, 1.06f + i * .52f, fz + face * .006f);
                        Petal(at, Vector3.up, Vector3.right, normal, .129f, .047f,
                            Lit(at, i % 2 == 0 ? Brass : Cut));
                    }
                }
            }

            void Portal(float z, float radius, float rise, float ringRadius, float ringRise)
            {
                int side = z > 0 ? 1 : -1;
                float front = side * (End - .014f), back = z - side * .32f;
                float centreZ = (front + back) * .5f, depth = Mathf.Abs(front - back);
                Vector3 normal = Vector3.forward * side;
                for (int xSide = -1; xSide <= 1; xSide += 2)
                {
                    float edge = radius + .09f;
                    float x = xSide * (WallOuter + edge) * .5f;
                    Box(P(x, Spring * .5f, centreZ), P(WallOuter - edge, Spring, depth), Deep);
                    Block(P(x, Spring * .5f, centreZ), P(WallOuter - edge, Spring, depth));
                    for (int i = 0; i < 7; i++)
                    {
                        float y = .035f + i * .635f;
                        var p = P(xSide * (edge + .18f), y, front + side * .003f);
                        var q = P(xSide * (WallOuter - .016f), y + .014f, p.z);
                        Face(p, q, q + .584f * Vector3.up, p + .588f * Vector3.up,
                            normal, Color.Lerp(Deep, Stone, .52f + (i % 3) * .12f));
                    }
                }
                for (int i = 0; i < RibSides; i++)
                {
                    float lo = i * Mathf.PI / RibSides, hi = (i + 1) * Mathf.PI / RibSides;
                    for (int face = -1; face <= 1; face += 2)
                    {
                        float fz = face > 0 ? front : back;
                        Face(Arc(lo, fz, ringRadius - .025f, ringRise - .025f),
                            Arc(hi, fz, ringRadius - .025f, ringRise - .025f),
                            Arc(hi, fz, VaultRadius + .17f, VaultRise + .20f),
                            Arc(lo, fz, VaultRadius + .17f, VaultRise + .20f),
                            face * normal, Color.Lerp(Slate, Stone, .19f + (i % 4) * .095f), face < 0);
                    }
                }
                // Three steps approximate the portal head while retaining a tall rectangular clear zone.
                for (int i = -1; i <= 1; i++)
                {
                    float width = i == 0 ? 1.76f : 1.65f;
                    float mx = i == 0 ? .88f : 2.53f;
                    float low = Spring + (rise - .08f) * Mathf.Sqrt(1f - mx * mx / (radius * radius)) - .08f;
                    const float high = 8.21f;
                    Block(P(i * 1.70f, (low + high) * .5f, z), P(width, high - low, .65f));
                }
            }

            void Petal(Vector3 at, Vector3 along, Vector3 cross, Vector3 normal,
                float length, float width, Color tint)
            {
                Face(at - along * length * .79f, at + cross * width,
                    at + along * length, at - cross * width, normal, tint);
            }

            void Rosette(Vector3 at, Vector3 x, Vector3 y, Vector3 n, float radius, Color ring, Color center)
            {
                for (int i = 0; i < 6; i++)
                {
                    float t = i * Mathf.PI / 3f;
                    Vector3 along = Mathf.Cos(t) * x + Mathf.Sin(t) * y;
                    Vector3 across = Vector3.Cross(n, along);
                    Petal(at + along * radius * .64f, along, across, n, radius * .60f,
                        radius * .24f, i % 2 == 0 ? ring : Tone(ring, .82f));
                }
                Rod(at + n * .006f, at + n * .046f, radius * .29f, radius * .25f, center, 6);
            }

            void Bookcase(int side, float z)
            {
                const float width = 2.74f, panelX = 4.24f;
                Box(P(side * 4.49f, 1.91f, z), P(.14f, 3.65f, width), Tone(Timber, .72f));
                Box(P(side * panelX, .205f, z), P(.82f, .39f, width + .03f), Timber);
                Box(P(side * 4.16f, .28f, z), P(.85f, .07f, width + .045f), WoodRib);
                Box(P(side * panelX, 3.70f, z), P(.79f, .20f, width + .07f), WoodRib);
                Box(P(side * 4.17f, 3.82f, z), P(.87f, .085f, width + .13f), WoodEdge);
                Block(P(side * 4.10f, 1.93f, z), P(.98f, 3.86f, width + .13f));
                for (int rail = -1; rail <= 1; rail++)
                {
                    float anchor = z + 1.33f * rail;
                    float thickness = rail == 0 ? .084f : .132f;
                    Box(P(side * panelX, 2.04f, anchor), P(.67f, 3.28f, thickness), WoodRib);
                    Box(P(side * 3.921f, 2.04f, anchor), P(.068f, 3.21f, thickness * .74f), WoodEdge);
                    if (rail == 0) continue;
                    Rosette(P(side * 3.877f, 3.58f, anchor), Vector3.forward, Vector3.up,
                        -side * Vector3.right, .12f, Brass, WoodEdge);
                }
                for (int row = 0; row < 5; row++)
                {
                    float y = .43f + row * .635f;
                    Color edge = Lit(P(side * 3.92f, y, z + .35f), WoodEdge);
                    Box(P(side * 4.21f, y - .047f, z), P(.68f, .094f, width - .065f), Timber);
                    Box(P(side * 3.89f, y - .041f, z), P(.095f, .066f, width + .027f), edge);
                    for (int col = 0; col < 14; col++)
                    {
                        float cz = z + (col < 7 ? -1.211f + col * .174f : .113f + (col - 7) * .173f);
                        if ((row * 5 + col + (side < 0 ? 4 : 0)) % 13 == 4)
                            Scroll(side, y, cz);
                        else
                            Book(side, y, cz, row, col);
                    }
                }
                CandleAlcove(side, z + .67f);
            }

            void Book(int side, float y, float z, int row, int col)
            {
                float thickness = Between(.093f, .153f), height = Between(.26f, .525f);
                float startX = Between(3.968f, 4.139f), depth = Between(.244f, .388f);
                z += Between(-.010f, .010f);
                var center = P(side * (startX + depth * .5f), y + height * .5f, z);
                Quaternion lean = Quaternion.Euler(col % 5 == 2 ? Between(-5f, 5f) : 0f, 0, 0);
                Color binding = Lit(center, Bindings[rng.Next(Bindings.Length)]);
                art.Cube(origin + center, P(depth, height, thickness), lean, binding);
                Vector3 spine = center - side * (depth * .5f + .002f) * Vector3.right;
                Vector3 n = -side * Vector3.right;
                Vector3 u = lean * Vector3.up, across = lean * Vector3.forward;
                Color stamp = (row + col) % 3 == 0 ? Tone(Brass, 1.14f) : Lit(spine, Tone(Brass, .89f));
                Vector3 half = across * thickness * .37f;
                int bands = col % 4 == 2 ? 1 : 2;
                for (int i = 0; i < bands; i++)
                {
                    var at = spine + u * (i == 0 ? height * .29f : -height * .27f);
                    Face(at - half, at + half, at + half + u * .012f, at - half + u * .012f, n, stamp);
                }
            }

            void Scroll(int side, float y, float z)
            {
                for (int i = 0; i < 2; i++)
                {
                    Vector3 at = P(side * (3.995f + i * .038f), y + .046f + i * .084f, z);
                    Rod(at, at + side * .32f * Vector3.right, .046f, .046f, Lit(at, C("b69a6c")), 7);
                    Rod(at, at - side * .007f * Vector3.right, .021f, .016f, C("72583f"), 5);
                }
            }

            void CandleAlcove(int side, float z)
            {
                Vector3 ledge = P(side * 3.80f, .53f, z);
                Box(ledge, P(.50f, .086f, .51f), Lit(ledge, Deep));
                for (int i = 0; i < 3; i++)
                {
                    var p = ledge + P(-side * (i == 1 ? .126f : .078f), .053f, (i - 1) * .132f);
                    float h = i == 1 ? .174f : .117f;
                    Rod(p, p + h * Vector3.up, .044f, .042f, Tone(Pale, .92f), 6);
                    Rod(p + h * Vector3.up, p + (h + .063f) * Vector3.up, .027f, 0, Amber, 5);
                    if (i == 1) art.Glow(origin + p + (h + .033f) * Vector3.up, .34f, C("ffc579b9"));
                }
            }

            void GreenGallery()
            {
                for (int i = 0; i < GreenSconces.Length; i++) Sconce(GreenSconces[i], i);
                Cage(FlowerCage, .438f, 1.26f, true);
                Cage(P(3.20f, 2.26f, -4.38f), .47f, 1.42f, false);
                Cage(P(3.22f, 3.67f, -7.24f), .39f, 1.21f, false);
                Cage(P(-3.32f, 2.87f, -7.29f), .34f, 1.05f, false);
                Bench(1, -2.43f);
                Bench(-1, -8.47f);
                for (int side = -1; side <= 1; side += 2)
                {
                    Plaque(side, -4.53f);
                    Plaque(side, -8.27f);
                    for (int joint = 0; joint < 9; joint++)
                        MossJoint(side, -2.20f - joint * .79f + Between(-.13f, .13f));
                    for (int vine = 0; vine < 5; vine++)
                    {
                        float z = -2.66f - vine * 1.43f + side * .20f;
                        Ivy(side, z, 4.18f + Between(-.15f, .26f), Between(1.19f, 2.41f));
                    }
                }
            }

            void Sconce(Vector3 light, int index)
            {
                int side = light.x < 0f ? -1 : 1;
                Vector3 n = -side * Vector3.right;
                Vector3 wall = P(side * 4.43f, light.y - .193f, light.z);
                Vector3 u = Vector3.up;
                var crest = wall + .21f * u;
                Box(wall, P(.24f, .77f, .42f), Lit(wall, Slate));
                Rosette(crest + .096f * n, Vector3.forward, u, n, .205f, Lit(crest, Brass), Iron);
                Vector3 foot = light - .25f * u;
                Beam(wall - .21f * u, foot, .063f, .079f, Bronze);
                Rod(foot - .095f * u, foot, .033f, .152f, Iron, 7);
                Rod(foot, light - .049f * u, .127f, .127f, Rust, 7);
                Rod(light - .12f * u, light + .13f * u, .091f, .081f, Green, 6);
                Rod(light + .07f * u, light + (.253f + .028f * (index % 2)) * u + .039f * n,
                    .075f, 0f, Phosphor, 5);
                for (int i = 0; i < 6; i++)
                {
                    float t = i * Mathf.PI / 3;
                    Vector3 d = P(Mathf.Cos(t), 0, Mathf.Sin(t));
                    Rod(foot + d * .106f, light + .083f * u + d * .151f, .016f, .013f, Iron, 4);
                }
                Loop(light + .075f * u, Vector3.right, Vector3.forward, .147f, .147f, .018f, Iron, 9);
                art.Glow(origin + light + .048f * n + .059f * u, .52f, C("9bf774ae"));
                Block(P(side * 4.31f, light.y - .06f, light.z), P(.56f, .79f, .48f));
            }

            void Loop(Vector3 center, Vector3 x, Vector3 y, float rx, float ry, float thickness,
                Color tint, int segments)
            {
                // Rings and links are hollow tubes with no occluding disc between the bars.
                Vector3 n = Vector3.Cross(x, y);
                const int sides = 3;
                Vector3 Ring(float angle, int corner)
                {
                    float c = Mathf.Cos(angle), s = Mathf.Sin(angle);
                    float t = (corner + .20f) * 2f * Mathf.PI / sides;
                    Vector3 radial = x * c + y * s;
                    return center + x * (rx * c) + y * (ry * s) +
                        thickness * (radial * Mathf.Cos(t) + n * Mathf.Sin(t));
                }
                for (int i = 0; i < segments; i++)
                {
                    float lo = i * 2f * Mathf.PI / segments, hi = (i + 1) * 2f * Mathf.PI / segments;
                    Vector3 radial = x * Mathf.Cos((lo + hi) * .5f) + y * Mathf.Sin((lo + hi) * .5f);
                    for (int side = 0; side < sides; side++)
                    {
                        float t = (side + .70f) * 2f * Mathf.PI / sides;
                        Color edge = Tone(tint, side == 1 ? 1.20f : .85f + .075f * side);
                        Face(Ring(lo, side), Ring(hi, side), Ring(hi, side + 1), Ring(lo, side + 1),
                            radial * Mathf.Cos(t) + n * Mathf.Sin(t), edge);
                    }
                }
            }

            void Cage(Vector3 at, float radius, float height, bool flowers)
            {
                const int bars = 10;
                Vector3 u = Vector3.up;
                Vector3 baseAt = at - u * (height * .48f), shoulder = at + u * (height * .28f);
                Vector3 crown = at + u * (height * .59f);
                Rod(baseAt - .077f * u, baseAt - .010f * u, radius * .82f, radius, Rust, bars);
                Rod(baseAt - .011f * u, baseAt + .033f * u, radius, radius * .98f, Iron, bars);
                for (int i = 0; i < bars; i++)
                {
                    float t = i * 2f * Mathf.PI / bars;
                    Vector3 d = P(Mathf.Cos(t), 0, Mathf.Sin(t));
                    Vector3 low = baseAt + d * radius;
                    Vector3 high = shoulder + d * radius;
                    Vector3 bend = Vector3.Lerp(shoulder, crown, .62f) + d * radius * .69f;
                    Color tint = i % 3 == 0 ? Rust : Iron;
                    Rod(low, high, .018f, .017f, tint, 5);
                    Rod(high, bend, .017f, .014f, tint, 4);
                    Rod(bend, crown + d * .041f, .014f, .011f, tint, 4);
                }
                Loop(baseAt + u * .081f, Vector3.right, Vector3.forward, radius, radius, .023f, Rust, bars);
                Loop(at - u * height * .15f, Vector3.right, Vector3.forward, radius, radius, .023f, Rust, bars);
                Loop(shoulder, Vector3.right, Vector3.forward, radius, radius, .021f, Rust, bars);
                Rod(crown - .068f * u, crown + .051f * u, .088f, .071f, Bronze, 6);
                float topY = Spring + VaultRise * Mathf.Sqrt(1f - at.x * at.x / (VaultRadius * VaultRadius));
                Chain(crown + .065f * u, P(at.x, topY, at.z));

                Vector3 n = Mathf.Sign(-at.x) * Vector3.right;
                Vector3 door = at + n * (radius - .037f), zSpan = Vector3.forward * (radius * .42f);
                Vector3 d0 = door - .36f * height * u, d1 = door + .20f * height * u;
                Beam(d0 - zSpan, d1 - zSpan, .036f, .046f, Rust);
                Beam(d0 + zSpan, d1 + zSpan, .036f, .046f, Rust);
                Beam(d0 - zSpan, d0 + zSpan, .030f, .039f, Rust);
                Beam(d1 - zSpan, d1 + zSpan, .030f, .039f, Rust);
                Box(door + .052f * n + .91f * zSpan, P(.061f, .133f, .092f), Bronze);
                if (flowers)
                {
                    Vector3 pot = baseAt + .040f * u;
                    Rod(pot, pot + .21f * u, .13f, .225f, C("766971"), 9);
                    Rod(pot + .205f * u, pot + .247f * u, .228f, .221f, Bronze, 9);
                    Rod(pot + .247f * u, pot + .259f * u, .207f, .204f, Mortar, 9);
                    art.Flowers(origin + pot + u * .263f, .157f, 7, C("e7cae5"), 6947);
                    art.Glow(origin + at + n * .094f - .12f * u, .42f, C("8edd88a0"));
                }

                float width = 2f * radius + .078f;
                Vector3 center = Vector3.Lerp(baseAt - .077f * u, crown, .5f);
                Block(center, P(width, crown.y - baseAt.y + .077f, width));
            }

            void Chain(Vector3 bottom, Vector3 top)
            {
                float length = top.y - bottom.y;
                int links = Mathf.Clamp(Mathf.CeilToInt(length / .219f), 1, 24);
                for (int i = 0; i < links; i++)
                {
                    Vector3 at = bottom + Vector3.up * (length * (i + .5f) / links);
                    Loop(at, i % 2 == 0 ? Vector3.right : Vector3.forward, Vector3.up,
                        .063f, .132f, .015f, i % 5 == 0 ? Rust : Iron, 7);
                }
                Rod(top - .185f * Vector3.up, top + .035f * Vector3.up, .086f, .090f, Iron, 6);
            }

            void Bench(int side, float z)
            {
                float x = side * 3.99f;
                Vector3 top = P(x, .544f, z);
                Box(top, P(.76f, .144f, 1.56f), Lit(top, Granite));
                Box(top + .079f * Vector3.up, P(.66f, .065f, 1.42f), Lit(top, Cut));
                for (int i = -1; i <= 1; i += 2)
                {
                    Box(P(x, .272f, z + i * .54f), P(.63f, .52f, .23f), Deep);
                    Box(P(x, .09f, z + i * .54f), P(.73f, .18f, .31f), Slate);
                }
                Block(P(x, .326f, z), P(.76f, .655f, 1.56f));
            }

            void Plaque(int side, float z)
            {
                Vector3 n = -side * Vector3.right;
                Vector3 p = P(side * 4.42f, 2.17f, z);
                Rod(p - n * .07f, p + n * .026f, .60f, .58f, Lit(p, Mortar), 12);
                Rod(p + n * .026f, p + n * .057f, .57f, .51f, Lit(p, Stone), 12);
                Loop(p + n * .065f, Vector3.up, Vector3.forward, .42f, .42f, .018f, Lit(p, Bronze), 12);
                Rosette(p + n * .084f, Vector3.forward, Vector3.up, n, .28f, Lit(p, Carving), Brass);
            }

            void MossJoint(int side, float z)
            {
                Vector3 n = -side * Vector3.right;
                for (int tuft = 0; tuft < 4; tuft++)
                {
                    Vector3 p = P(side * 4.455f, Between(.10f, .36f), z + Between(-.27f, .27f));
                    Vector3 peak = p + n * Between(.023f, .069f);
                    float h = Between(.029f, .082f), w = Between(.050f, .12f);
                    Color tint = Lit(peak, Color.Lerp(Moss, Lichen, Between(.04f, .64f)));
                    for (int edge = 0; edge < 5; edge++)
                    {
                        float lo = edge * 2f * Mathf.PI / 5f, hi = (edge + 1) * 2f * Mathf.PI / 5f;
                        Vector3 a = p + P(0, h * Mathf.Sin(lo), w * Mathf.Cos(lo));
                        Vector3 b = p + P(0, h * Mathf.Sin(hi), w * Mathf.Cos(hi));
                        Triangle(a, b, peak, n, Tone(tint, .78f + edge * .09f));
                    }
                }
            }

            void Ivy(int side, float z, float start, float drop)
            {
                Vector3 n = -side * Vector3.right;
                Vector3 last = P(side * 4.45f, start, z);
                for (int i = 1; i <= 8; i++)
                {
                    Vector3 p = P(side * (4.44f - .13f * Mathf.Sin(i * .75f)),
                        start - drop * i / 8f, z + .18f * Mathf.Sin(i * 1.09f + z) + .034f * i);
                    Rod(last, p, .018f - i * .001f, .017f - i * .001f, Moss, 4);
                    Vector3 d = (i % 2 == 0 ? Vector3.forward : Vector3.back) * Between(.091f, .205f)
                        - Vector3.up * Between(.062f, .153f) + n * Between(.026f, .073f);
                    Vector3 blade = p + d * .47f + .039f * n;
                    Vector3 half = Vector3.Cross(d, n).normalized * Between(.033f, .078f);
                    Color tint = Lit(p, Color.Lerp(Moss, Lichen, Between(.25f, .88f)));
                    Triangle(p, blade - half - n * .013f, blade, n, Tone(tint, .80f));
                    Triangle(blade, blade - half - n * .013f, p + d, n, tint);
                    Triangle(p, blade, blade + half - n * .013f, n, tint);
                    Triangle(blade, p + d, blade + half - n * .013f, n, Tone(tint, 1.12f));
                    last = p;
                }
            }
        }
    }
}
