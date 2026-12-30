using UnityEngine;

namespace Milk.Tide
{
    internal static class DuskYard
    {
        internal static void Build(TideArt a, Vector3 o) => new Yard(a, o).Build();

        sealed class Yard
        {
            static readonly Vector3 Up = Vector3.up;
            static readonly Vector3 East = Vector3.right;
            static readonly Vector3 North = Vector3.forward;
            static readonly Color Mortar = TideArt.C("79676c");
            static readonly Color Slate = TideArt.C("867b82");
            static readonly Color Sand = TideArt.C("baa18b");
            static readonly Color Lime = TideArt.C("e9ccb2");
            static readonly Color DarkWood = TideArt.C("4f3a44");
            static readonly Color Oak = TideArt.C("835749");
            static readonly Color HoneyWood = TideArt.C("af7853");
            static readonly Color Iron = TideArt.C("44383e");
            static readonly Color Terracotta = TideArt.C("a86253");
            static readonly Color Oxide = TideArt.C("596172");
            static readonly Color LeafDark = TideArt.C("42635c");
            static readonly Color LeafLight = TideArt.C("829476");
            static readonly Color Rose = TideArt.C("df9c9c");
            static readonly Color Apricot = TideArt.C("efb67b");
            static readonly Color LampGold = TideArt.C("ffc674");
            static readonly Color LampCore = TideArt.C("fff2c3");
            static readonly Color WarmStone = TideArt.C("ffc286");

            readonly TideArt a;
            readonly Vector3 o;

            public Yard(TideArt art, Vector3 origin)
            {
                a = art;
                o = origin;
            }

            public void Build()
            {
                Paving(-2.66f, 2.66f, -11.67f, 11.67f, 40, 7, false);
                Paving(2.67f, 8.39f, -9.22f, 2.08f, 19, 8, true);
                House(-1, 8.87f, 4.45f, 4.62f, 0);
                House(1, 8.87f, 4.48f, 4.35f, 1);
                House(-1, 4.27f, 4.65f, 3.87f, 2);
                House(1, 4.19f, 4.56f, 4.08f, 3);
                House(-1, -2.02f, 6.99f, 3.64f, 4);
                Court();
                Tower();
            }

            static float Noise(int seed)
            {
                uint n = unchecked((uint)seed * 747796405u + 2891336453u);
                n = unchecked(((n >> ((int)(n >> 28) + 4)) ^ n) * 277803737u);
                return ((n >> 22) ^ n) / (float)uint.MaxValue;
            }

            static Color Tint(Color color, float light)
                => new Color(color.r * light, color.g * light, color.b * light, color.a);

            static Color Warm(Color color, float amount)
                => Color.Lerp(color, WarmStone, amount);

            Vector3 P(float x, float y, float z) => o + new Vector3(x, y, z);

            readonly struct Face
            {
                public readonly Vector3 origin, normal, axis;
                public readonly float yaw;

                public Face(Vector3 origin, Vector3 normal)
                {
                    this.origin = origin;
                    this.normal = normal;
                    axis = Vector3.Cross(Up, normal);
                    yaw = Mathf.Atan2(normal.x, normal.z) * Mathf.Rad2Deg;
                }

                public Vector3 At(float u, float y, float depth = 0)
                    => origin + axis * u + Up * y + normal * depth;
            }

            readonly struct Opening
            {
                public readonly float u, width, bottom, top;
                public float Left => u - width * .5f;
                public float Right => u + width * .5f;

                public Opening(float u, float width, float bottom, float top)
                {
                    this.u = u;
                    this.width = width;
                    this.bottom = bottom;
                    this.top = top;
                }
            }

            void Quad(Vector3 p, Vector3 q, Vector3 r, Vector3 s, Vector3 normal, Color color)
            {
                if (Vector3.Dot(Vector3.Cross(q - p, s - p), normal) >= 0)
                    a.Quad(p, q, r, s, color);
                else
                    a.Quad(p, s, r, q, color);
            }

            void FaceBox(Face f, float u, float y, float d, float w, float h, float deep, Color color)
                => a.Box(f.At(u, y, d), new Vector3(w, h, deep), color, f.yaw);

            static Vector2 Corner(int side, float halfX, float halfY, float bevel)
            {
                switch (side)
                {
                    case 0: return new Vector2(-halfX + bevel, -halfY);
                    case 1: return new Vector2(halfX - bevel, -halfY);
                    case 2: return new Vector2(halfX, -halfY + bevel);
                    case 3: return new Vector2(halfX, halfY - bevel);
                    case 4: return new Vector2(halfX - bevel, halfY);
                    case 5: return new Vector2(-halfX + bevel, halfY);
                    case 6: return new Vector2(-halfX, halfY - bevel);
                    default: return new Vector2(-halfX, -halfY + bevel);
                }
            }

            static Vector2 SquareCorner(int side, float halfX, float halfY)
                => new Vector2(side == 0 || side == 3 ? -halfX : halfX, side < 2 ? -halfY : halfY);

            void Paving(float minX, float maxX, float minZ, float maxZ, int rows, int cols, bool courtyard)
            {
                float dx = (maxX - minX) / cols, dz = (maxZ - minZ) / rows;
                a.Box(P((minX + maxX) * .5f, -.009f, (minZ + maxZ) * .5f),
                    new Vector3(maxX - minX, .022f, maxZ - minZ), Mortar);
                for (int row = 0; row < rows; ++row)
                {
                    float left = minX;
                    for (int col = 1; col <= cols; ++col)
                    {
                        int seed = row * 131 + col + (courtyard ? 925 : 183);
                        float offset = (row % 2 == 0 ? -.17f : .17f) + .20f * (Noise(seed) - .5f);
                        float right = col == cols ? maxX : minX + (col + offset) * dx;
                        float x = (left + right) * .5f;
                        float z = minZ + (row + .5f) * dz;
                        float heat = .21f / (1 + .4f * Mathf.Pow(z - 8.02f, 2) + .62f * Mathf.Pow(x - 1.8f, 2))
                            + .13f / (1 + .32f * Mathf.Pow(z - 4.6f, 2) + .52f * Mathf.Pow(x + 1.61f, 2));
                        Color tint = Color.Lerp(Slate, Sand, (courtyard ? .39f : .23f) + .46f * Noise(seed + 93));
                        if (Mathf.Abs(x) < .64f && !courtyard) tint = Color.Lerp(tint, Mortar, .14f);
                        Paver(x, z, right - left - .018f, dz - .016f, Warm(tint, heat), seed);
                        left = right;
                    }
                }
            }

            void Paver(float x, float z, float width, float depth, Color tint, int seed)
            {
                float halfX = width * .5f, halfZ = depth * .5f;
                float bevel = .052f + .038f * Noise(seed + 766);
                float height = .020f + .013f * Noise(seed + 12);
                int points = seed % 11 == 0 ? 8 : 4;
                Vector3 Top(int side, float shrink, float y)
                {
                    Vector2 p = points == 8 ? Corner(side, halfX - shrink, halfZ - shrink, bevel)
                        : SquareCorner(side, halfX - shrink, halfZ - shrink);
                    return P(x + p.x, y, z + p.y + .013f * (Noise(seed + side * 67) - .5f));
                }
                Vector3 first = Top(0, .023f, height);
                for (int side = 0; side < points; ++side)
                {
                    int next = (side + 1) % points;
                    Vector3 t = Top(side, .023f, height), n = Top(next, .023f, height);
                    if (side > 0 && side < points - 1)
                        a.Tri(first, n, t, Tint(tint, .96f + .08f * Noise(seed + side)));
                    Quad(t, n, Top(next, 0, .002f), Top(side, 0, .002f), Up, Tint(tint, .83f));
                }
            }

            void Masonry(Face f, float width, float height, Color color, int seed,
                int courses, float stoneWidth, float lampU, float lampY, params Opening[] openings)
            {
                // Cut exact openings into every horizontal slice. Dark joints are full
                // depth, and the recessed surface remains visible from either approach.
                float[] heights = new float[courses + 1 + 2 * openings.Length];
                for (int row = 0; row <= courses; ++row) heights[row] = height * row / courses;
                for (int i = 0; i < openings.Length; ++i)
                {
                    heights[courses + 1 + 2 * i] = openings[i].bottom;
                    heights[courses + 2 + 2 * i] = openings[i].top;
                }
                System.Array.Sort(heights);
                for (int row = 0; row + 1 < heights.Length; ++row)
                {
                    float low = heights[row], high = heights[row + 1];
                    if (high - low < .0001f) continue;
                    float left = -width * .5f;
                    foreach (Opening cut in openings)
                    {
                        if (low + .0001f >= cut.bottom && high <= cut.top + .0001f)
                        {
                            StoneCourse(f, left, cut.Left, low, high, color, seed + row * 71,
                                stoneWidth, lampU, lampY);
                            left = cut.Right;
                        }
                    }
                    StoneCourse(f, left, width * .5f, low, high, color, seed + row * 71 + 19,
                        stoneWidth, lampU, lampY);
                }
            }

            void StoneCourse(Face f, float start, float end, float low, float high, Color color, int seed,
                float stoneWidth, float lampU, float lampY)
            {
                if (end - start < .025f) return;
                FaceBox(f, (start + end) * .5f, (low + high) * .5f, -.144f,
                    end - start, high - low, .288f, Color.Lerp(color, Mortar, .55f));
                // Slivers created by the corner of a window are covered by its solid edge.
                if (high - low < .105f) return;
                int count = Mathf.Max(1, Mathf.RoundToInt((end - start) / stoneWidth));
                float width = (end - start) / count;
                float left = start;
                for (int i = 1; i <= count; ++i)
                {
                    float right = i == count ? end : start + (i + .36f * (Noise(seed + i * 9) - .5f)) * width;
                    float u = (left + right) * .5f, y = (low + high) * .5f;
                    float glow = .38f / (1 + Mathf.Pow((u - lampU) * 1.85f, 2) + Mathf.Pow((y - lampY) * 1.63f, 2));
                    Color stone = Warm(Tint(color, .83f + .26f * Noise(seed + i * 33)), glow);
                    Ashlar(f, u, y, (right - left) * .5f - .009f, (high - low) * .5f - .009f,
                        .015f + .027f * Noise(seed + i * 7), stone, (seed + i) % 11 == 0);
                    left = right;
                }
            }

            void Ashlar(Face f, float u, float y, float halfX, float halfY, float rise, Color color, bool chipped)
            {
                float cut = Mathf.Min(.049f, Mathf.Min(halfY, halfX) * .39f);
                int points = chipped ? 8 : 4;
                Vector3 At(int side, float inset, float depth)
                {
                    Vector2 p = chipped ? Corner(side, halfX - inset, halfY - inset, cut)
                        : SquareCorner(side, halfX - inset, halfY - inset);
                    p.y += .011f * (Noise(side * 51 + Mathf.RoundToInt(125 * u)) - .5f);
                    return f.At(u + p.x, y + p.y, depth);
                }
                Vector3 first = At(0, .012f, rise);
                for (int i = 0; i < points; ++i)
                {
                    int next = (i + 1) % points;
                    Vector3 top = At(i, .012f, rise), adjacent = At(next, .012f, rise);
                    if (i > 0 && i < points - 1)
                        a.Tri(first, top, adjacent, color);
                    Color edge = Tint(color, i == points / 2 ? 1.055f : .85f);
                    a.Quad(top, At(i, 0, 0), At(next, 0, 0), adjacent, edge);
                }
            }

            void House(int side, float z, float length, float y, int style)
            {
                const float inside = 2.82f, outside = 7.98f;
                float x = side * (inside + outside) * .5f;
                float depth = outside - inside;
                Color stone = Color.Lerp(Sand, Lime, style == 0 ? .35f : style == 3 ? .24f : .10f);
                Color tile = Color.Lerp(style % 2 == 0 ? Terracotta : Oxide, Oak, .11f * (style % 3));
                Color shutters = style == 0 ? TideArt.C("716d6b") : style == 2 ? TideArt.C("8e695d") : TideArt.C("6a7977");
                var alley = new Face(P(side * inside, 0, z), -side * East);
                var back = new Face(P(side * outside, 0, z), side * East);
                float lampU = style == 1 ? -.85f : side > 0 ? .85f : .32f;
                float lampY = style == 4 ? 2.05f : 1.95f;
                var door = new Opening(style == 1 ? .015f : -.72f, 1.19f, .075f, 2.15f);
                var lower = new Opening(1.05f, .73f, 1.00f, 1.72f);
                var upper = new Opening(style == 0 ? -.47f : .38f, style == 4 ? 1.22f : 1.08f, 2.54f, y - .41f);
                var rearWindow = new Opening(.28f, 1.13f, y - 1.61f, y - .42f);
                a.Box(P(x, y * .5f, z), new Vector3(depth - .564f, y, length - .56f), Tint(stone, .72f));
                a.Block(P(x, y * .5f, z), new Vector3(depth, y, length));
                Masonry(alley, length, y, stone, 110 * style, 6, .88f, lampU, lampY, door, lower, upper);
                Masonry(back, length, y, Tint(stone, .87f), 83 * style, 5, 1.34f, 20, 5, rearWindow);
                Door(alley, door, DarkWood, false);
                Window(alley, lower, shutters, false);
                Window(alley, upper, shutters, true);
                Window(back, rearWindow, shutters, style % 2 == 1);
                // Threshold and its shallow tread both stay behind the lane's clearance.
                FaceBox(alley, door.u, .066f, .145f, door.width + .14f, .132f, .37f, Slate);
                a.Walk(alley.At(door.u, .063f, .145f),
                    new Vector3(door.width + .14f, .126f, .37f), Quaternion.Euler(0, alley.yaw, 0));

                float halfLength = length * .5f;
                for (int s = -1; s <= 1; s += 2)
                {
                    var end = new Face(P(x, 0, z + s * halfLength), s * North);
                    // The paired north houses leave only a thin shadow joint at
                    // their shared sides. Keep the other gable walls fully dressed.
                    if ((style < 2 && s < 0) || ((style == 2 || style == 3) && s > 0))
                        FaceBox(end, 0, y * .5f, -.14f, depth - .56f, y, .28f, Tint(stone, .78f));
                    else
                        Masonry(end, depth - .56f, y, Tint(stone, .93f), 123 + 22 * style + s, 5, 1.4f, 20, 5);
                    var e1 = P(side * inside, y, z + s * halfLength);
                    var e2 = P(side * outside, y, z + s * halfLength);
                    var apex = P(x, y + 1.11f, z + s * halfLength);
                    if (s * side > 0) a.Tri(e1, e2, apex, stone);
                    else a.Tri(e2, e1, apex, stone);
                    a.Beam(e1, e2, .194f, .177f, Oak);
                    a.Beam(P(x, y, z + s * (halfLength + .008f)), apex + s * North * .008f, .158f, .154f, Oak);
                }
                LaneRoof(side, z, length, y, tile, style);
                a.Block(P(x, y + .54f, z), new Vector3(depth, 1.08f, length));
                Lantern(alley, lampU, lampY, style == 1 || style == 2);
                Vine(alley, style == 1 ? -.14f : -1.66f, .37f, style == 0 ? 3.05f : 2.43f,
                    style == 1 ? Apricot : Rose, 920 + style * 18);
                if (style == 0 || style == 2 || style == 3)
                    WindowBox(alley, upper.u, upper.bottom - .06f, .93f, style == 2 ? Apricot : Rose, style * 261);
            }

            void Door(Face f, Opening cut, Color stain, bool detailed)
            {
                float mid = (cut.bottom + cut.top) * .5f, height = cut.top - cut.bottom;
                FaceBox(f, cut.u, mid, -.188f, cut.width, height, .079f, Iron);
                int planks = detailed ? 7 : 5;
                float w = (cut.width - .12f) / planks;
                for (int i = 0; i < planks; ++i)
                {
                    float u = cut.u + (i + .5f - planks * .5f) * w;
                    FaceBox(f, u, mid, -.132f, w - .010f, height - .075f, .069f,
                        Color.Lerp(stain, HoneyWood, .14f + .30f * Noise(136 + i * 37)));
                }
                for (int side = -1; side <= 1; side += 2)
                {
                    float u = cut.u + side * (cut.width * .5f + .039f);
                    FaceBox(f, u, mid - .011f, -.018f, .139f, height + .023f, .233f, DarkWood);
                    FaceBox(f, cut.u, mid + .62f * side, -.075f, cut.width - .11f, .10f, .064f, Oak);
                }
                FaceBox(f, cut.u, cut.top + .044f, -.009f, cut.width + .31f, .144f, .24f, Oak);
                Vector3 handle = f.At(cut.u + .174f, cut.bottom + .99f, -.058f);
                a.Ball(handle, new Vector3(.045f, .045f, .045f), LampGold, 6);
                if (detailed)
                {
                    a.Rod(handle, handle + f.normal * .024f, .078f, .066f, Iron, 8);
                    a.Rod(handle + f.normal * .027f, handle + f.normal * .058f, .038f, .037f, LampGold, 8);
                }
            }

            void Window(Face f, Opening cut, Color stain, bool open)
            {
                float h = cut.top - cut.bottom, mid = cut.bottom + h * .5f;
                FaceBox(f, cut.u, mid, -.223f, cut.width, h, .065f, Iron);
                var glass = f.At(cut.Right - .045f, cut.bottom + .051f, -.186f);
                a.CityGlass(glass, -f.axis * (cut.width - .09f), h - .102f, f.normal,
                    TideArt.C("504854"), TideArt.C("766271"), TideArt.C(open ? "e5aa7f" : "9a8290"));
                FaceBox(f, cut.u, mid, -.167f, .058f, h, .059f, DarkWood);
                FaceBox(f, cut.u, cut.bottom + h * .39f, -.158f, cut.width, .061f, .06f, DarkWood);
                FaceBox(f, cut.u, cut.bottom - .016f, .087f, cut.width + .31f, .126f, .46f, Lime);
                FaceBox(f, cut.u, cut.top + .046f, -.014f, cut.width + .18f, .133f, .21f, Sand);
                for (int side = -1; side <= 1; side += 2)
                {
                    float u = cut.u + side * cut.width * .5f;
                    FaceBox(f, u, mid, -.087f, .129f, h, .225f, Oak);
                    if (!open) continue;
                    Vector3 hinge = f.At(u + side * .025f, cut.bottom + .046f, .049f);
                    float angle = side < 0 ? .61f : .37f;
                    float width = cut.width * .47f;
                    Vector3 edge = (side * f.axis * Mathf.Cos(angle) + f.normal * Mathf.Sin(angle)) * width;
                    Vector3 normal = Vector3.Cross(side * edge, Up).normalized;
                    Quaternion rotation = Quaternion.LookRotation(normal, Up);
                    float boardH = h - .085f;
                    for (int board = 0; board < 4; ++board)
                        a.Cube(hinge + edge * ((board + .5f) / 4) + Up * boardH * .5f,
                            new Vector3(width * .24f, boardH, .065f), rotation,
                            Tint(stain, .85f + .06f * board));
                    for (int rail = 0; rail < 2; ++rail)
                        a.Cube(hinge + edge * .5f + Up * boardH * (.19f + rail * .63f) + normal * .043f,
                            new Vector3(width + .019f, .09f, .05f), rotation, DarkWood);
                }
            }

            void LaneRoof(int side, float z, float length, float y, Color tile, int seed)
            {
                float left = z - length * .5f - .18f, right = z + length * .5f + .18f;
                float ridge = side * 5.40f;
                Vector3 va = P(ridge, y + 1.23f, left), vb = P(ridge, y + 1.23f, right);
                for (int slope = 0; slope < 2; ++slope)
                {
                    float x = side * (slope == 0 ? 2.46f : 8.32f);
                    Vector3 ea = P(x, y + .08f, left), eb = P(x, y + .08f, right);
                    TiledSlope(ea, eb, va, vb, 4, seed == 4 ? 10 : 7, .106f, tile, seed + slope * 67);
                    for (int i = 0; i < 5; ++i)
                    {
                        float zz = Mathf.Lerp(left, right, (i + .5f) / 5);
                        Vector3 end = P(x, y - .045f, zz);
                        Vector3 root = end + East * (side * (slope == 0 ? .60f : -.60f)) + Up * .195f;
                        a.Beam(root, end, .126f, .119f, Oak);
                        FaceBox(new Face(end, slope == 0 ? -side * East : side * East),
                            0, 0, .028f, .093f, .087f, .05f, HoneyWood);
                    }
                }
                Ridge(va, vb, tile, seed == 4 ? 10 : 7);
            }

            void TiledSlope(Vector3 e0, Vector3 e1, Vector3 r0, Vector3 r1, int rows, int columns,
                float sag, Color tile, int seed)
            {
                Vector3 Point(float u, float t)
                    => Vector3.LerpUnclamped(Vector3.LerpUnclamped(e0, e1, u),
                        Vector3.LerpUnclamped(r0, r1, u), t) - Up * (sag * Mathf.Sin(t * Mathf.PI));

                Vector3 along = (e1 - e0).normalized;
                const float thickness = .145f;
                for (int row = 0; row < rows; ++row)
                {
                    float lower = row / (float)rows, upper = (row + 1f) / rows;
                    Vector3 pl = Point(0, lower), pr = Point(1, lower);
                    Vector3 ql = Point(0, upper), qr = Point(1, upper);
                    Vector3 down = Up * thickness;
                    Quad(pl, pr, qr, ql, Up, Tint(tile, .69f));
                    Quad(pl - down, pr - down, qr - down, ql - down, -Up, DarkWood);
                    Quad(pl, ql, ql - down, pl - down, -along, Oak);
                    Quad(pr, qr, qr - down, pr - down, along, Oak);
                    for (int col = 0; col < columns; ++col)
                    {
                        float u0 = (col + .044f) / columns, u1 = (col + .956f) / columns;
                        int variation = seed + row * 67 + col * 19;
                        Color paint = Tint(tile, .75f + .42f * Noise(variation));
                        float front = lower - (row == 0 ? .005f : .019f);
                        float arch = .058f + .033f * Noise(variation + 1024);
                        for (int facet = 0; facet < 3; ++facet)
                        {
                            float t0 = facet / 3f, t1 = (facet + 1f) / 3;
                            float s0 = Mathf.Lerp(u0, u1, t0), s1 = Mathf.Lerp(u0, u1, t1);
                            Vector3 h0 = Up * (.018f + arch * Mathf.Sin(t0 * Mathf.PI));
                            Vector3 h1 = Up * (.018f + arch * Mathf.Sin(t1 * Mathf.PI));
                            Vector3 p = Point(s0, front), q = Point(s1, front);
                            Quad(p + h0, q + h1, Point(s1, upper) + h1, Point(s0, upper) + h0,
                                Up, Tint(paint, facet == 1 ? 1.11f : facet == 0 ? .92f : 1));
                            Quad(p, q, q + h1, p + h0, (e0 - r0).normalized, Tint(paint, .68f));
                        }
                    }
                }
                a.Beam(e0 - .075f * Up, e1 - .075f * Up, .173f, .16f, Oak);
                a.Beam(e0 + .015f * Up, e1 + .015f * Up, .142f, .065f, Tint(tile, 1.17f));
            }

            void Ridge(Vector3 start, Vector3 end, Color tile, int pieces)
            {
                for (int i = 0; i < pieces; ++i)
                    a.Rod(Vector3.Lerp(start, end, i / (float)pieces) + Up * .033f,
                        Vector3.Lerp(start, end, (i + 1f) / pieces) + Up * .033f,
                        .119f, .105f, Tint(tile, .94f + .14f * Noise(i * 7)), 7);
            }

            void Lantern(Face f, float u, float y, bool ornate)
            {
                Vector3 attach = f.At(u, y + .38f, .056f);
                Vector3 c = f.At(u, y, .265f);
                FaceBox(f, u, y + .308f, .065f, .105f, .28f, .083f, Iron);
                a.Beam(attach, attach + f.normal * .21f, .052f, .045f, Iron);
                a.Rod(c + .23f * Up, c + .40f * Up, .026f, .022f, Iron, 6);
                if (ornate)
                {
                    Vector3 previous = f.At(u, y - .20f, .069f);
                    for (int i = 1; i <= 6; ++i)
                    {
                        float t = i / 6f, angle = t * 1.45f * Mathf.PI;
                        Vector3 next = f.At(u, y - .20f + t * .21f - .054f * Mathf.Sin(angle), .069f + t * .189f);
                        a.Beam(previous, next, .022f, .022f, Iron);
                        previous = next;
                    }
                }
                for (int i = 0; i < 4; ++i)
                {
                    Vector3 Radial(int corner)
                    {
                        float angle = (corner + .5f) * Mathf.PI * .5f;
                        return f.axis * Mathf.Cos(angle) + f.normal * Mathf.Sin(angle);
                    }
                    Vector3 p = Radial(i), q = Radial(i + 1);
                    Vector3 bl = c + p * .101f - Up * .139f, br = c + q * .101f - Up * .139f;
                    Vector3 tl = c + p * .158f + Up * .132f, tr = c + q * .158f + Up * .132f;
                    Vector3 lower = c + (p + q) * .053f - Up * .102f;
                    Vector3 upper = c + (p + q) * .073f + Up * .04f;
                    if (Vector3.Dot(Vector3.Cross(br - bl, tl - bl), p + q) > 0)
                        a.WashQuad(bl, br, tr, tl, LampGold, LampCore, LampCore, Tint(LampGold, .84f));
                    else
                        a.WashQuad(br, bl, tl, tr, LampCore, LampGold, Tint(LampGold, .84f), LampCore);
                    a.Beam(bl, tl, .027f, .028f, Iron);
                    a.Beam(bl, br, .032f, .031f, Oak);
                    a.Beam(tl, tr, .035f, .037f, Iron);
                    Vector3 glint = (tr - tl).normalized * .012f;
                    Quad(lower - glint, lower + glint, upper + glint * .36f, upper - glint * .36f, p + q, LampCore);
                }
                a.Rod(c - .163f * Up, c - .139f * Up, .091f, .102f, Iron, 4);
                a.Rod(c + .135f * Up, c + .238f * Up, .18f, .067f, Oak, 4);
                a.Rod(c + .225f * Up, c + .255f * Up, .059f, .042f, LampGold, 6);
                a.Glow(c + f.normal * .04f, .46f, new Color(1, .58f, .27f, .48f));
            }

            void Leaf(Vector3 foot, Vector3 end, Vector3 normal, float width, Color tint)
            {
                Vector3 side = Vector3.Cross(end - foot, normal).normalized * width;
                Vector3 middle = Vector3.Lerp(foot, end, .51f);
                Vector3 rib = middle + normal * (width * .27f);
                Vector3 left = middle + side, right = middle - side;
                a.Tri(foot, left, rib, tint);
                a.Tri(left, end, rib, Tint(tint, 1.07f));
                a.Tri(end, right, rib, tint);
                a.Tri(right, foot, rib, Tint(tint, .86f));
                a.Tri(foot, right, end, Tint(tint, .87f));
                a.Tri(foot, end, left, Tint(tint, .89f));
            }

            void Flower(Vector3 p, Vector3 front, float r, Color petals)
            {
                Vector3 axis = Vector3.Cross(Up, front).normalized;
                Vector3 rise = Vector3.Cross(front, axis).normalized;
                float radius = r * .235f;
                for (int i = 0; i < 5; ++i)
                {
                    float angle = 1.256637f * i;
                    Vector3 v = axis * Mathf.Cos(angle) + rise * Mathf.Sin(angle);
                    Vector3 sideways = Vector3.Cross(front, v);
                    Vector3 shoulder = p + v * (r * .69f);
                    a.Tri(p, shoulder - sideways * (.33f * r), shoulder + front * (.22f * r), petals);
                    a.Tri(shoulder + front * (.22f * r), shoulder - sideways * (.33f * r),
                        p + v * r, Tint(petals, 1.05f));
                    a.Tri(p, shoulder + front * (.22f * r), shoulder + sideways * (.33f * r), Tint(petals, .87f));
                    a.Tri(shoulder + front * (.22f * r), p + v * r,
                        shoulder + sideways * (.33f * r), petals);
                    float next = 1.256637f * (i + 1);
                    a.Tri(p + front * (.21f * r), p + front * (.09f * r) + radius * v,
                        p + front * (.09f * r) + radius * (axis * Mathf.Cos(next) + rise * Mathf.Sin(next)),
                        Tint(LampCore, .88f + .12f * Noise(i)));
                }
            }

            void Vine(Face f, float u, float low, float height, Color petals, int seed)
            {
                Vector3 At(float t)
                    => f.At(u + Mathf.Sin(t * 7 + seed) * .152f,
                        low + height * t, .094f + .024f * Mathf.Sin(9 * t));

                Vector3 last = At(0);
                for (int i = 1; i <= 12; ++i)
                {
                    Vector3 next = At(i / 12f);
                    a.Beam(last, next, .022f, .019f, Tint(LeafDark, .77f));
                    for (int side = -1; side <= 1; side += 2)
                    {
                        int hash = seed + 39 * i + side;
                        Vector3 foot = Vector3.Lerp(last, next, side < 0 ? .39f : .74f);
                        Vector3 tip = foot + side * f.axis * (.128f + .159f * Noise(hash))
                            + Up * (.071f - .168f * Noise(hash + 8)) + f.normal * .054f;
                        Leaf(foot, tip, f.normal, .047f + .035f * Noise(hash + 41),
                            Color.Lerp(LeafDark, LeafLight, Noise(hash * 3)));
                        if (i % 3 == 1 && side < 0)
                            Flower(Vector3.Lerp(foot, tip, .61f) + f.normal * .038f, f.normal, .071f, petals);
                    }
                    last = next;
                }
            }

            void WindowBox(Face f, float u, float y, float width, Color petals, int seed)
            {
                FaceBox(f, u, y - .08f, .267f, width, .224f, .269f, Oak);
                FaceBox(f, u, y + .028f, .267f, width + .05f, .050f, .296f, HoneyWood);
                FaceBox(f, u, y + .055f, .271f, width - .063f, .023f, .215f, LeafDark);
                for (int i = 0; i < 7; ++i)
                {
                    float x = u + width * ((i + .5f) / 7 - .5f);
                    Vector3 p = f.At(x, y + .067f, .289f);
                    Vector3 tip = p + Up * (.169f + .132f * Noise(seed + i + 132)) + f.normal * (.085f * Noise(seed + i * 77))
                        + f.axis * (.078f * (Noise(seed + i * 22) - .5f));
                    a.Beam(p, tip, .014f, .014f, LeafDark);
                    Leaf(p + Up * .037f, p - f.axis * .097f + Up * .147f + f.normal * .074f, f.normal, .044f, LeafLight);
                    Leaf(p + Up * .051f, p + f.axis * .127f + Up * .151f, f.normal, .043f, LeafDark);
                    if (i % 2 == 0) Flower(tip, f.normal, .083f, petals);
                }
            }

            void Court()
            {
                const float sideX = 8.04f;
                var side = new Face(P(sideX, 0, -2.48f), -East);
                Masonry(side, 8.85f, 2.50f, Sand, 451, 5, .95f, .84f, 1.82f);
                a.Block(P(8.22f, 2.61f, -2.48f), new Vector3(.36f, 5.22f, 8.85f));
                FaceBox(side, 0, 3.68f, -.20f, 8.85f, 2.47f, .16f, DarkWood);
                for (int bay = 0; bay < 4; ++bay)
                {
                    float u = (bay - 1.5f) * 2.19f;
                    TimberBay(side, u, 2.49f, 4.94f, 2.19f, bay != 1, bay % 2 == 0);
                    Vector3 foot = side.At(u - .94f, 3.56f, .055f);
                    Corbel(foot, -East, 1.03f, 1.19f);
                    a.Beam(side.At(u, 4.867f, -.20f), side.At(u, 4.867f, 1.08f), .11f, .133f, Oak);
                }
                FaceBox(side, 0, 2.47f, .032f, 8.90f, .26f, .223f, Oak);
                FaceBox(side, 0, 4.95f, .115f, 8.92f, .235f, .32f, DarkWood);
                Lantern(side, .86f, 1.87f, false);
                Lantern(side, -3.61f, 3.80f, true);
                Vine(side, 3.63f, .21f, 2.55f, Apricot, 978);
                Vine(side, -1.46f, 2.46f, 1.77f, Rose, 869);
                var e0 = P(6.76f, 5.02f, -6.91f);
                var e1 = P(6.76f, 5.02f, 2.00f);
                var r0 = P(8.36f, 5.81f, -6.91f);
                var r1 = P(8.36f, 5.81f, 2.00f);
                TiledSlope(e0, e1, r0, r1, 4, 13, .04f, Oxide, 642);
                Ridge(r0, r1, Oxide, 13);
                a.Block(P(7.54f, 5.62f, -2.45f), new Vector3(1.55f, .56f, 8.78f));
                a.Box(P(8.32f, 3.71f, -2.48f), new Vector3(.27f, 4.07f, 8.85f), Sand);
                a.Block(P(8.32f, 2.79f, -2.48f), new Vector3(.27f, 5.58f, 8.85f));

                CourtWing();
                Stair();
                Barrel(P(4.45f, .027f, -2.77f), .37f, .83f, false, 338);
                Barrel(P(4.89f, .027f, -3.38f), .28f, .54f, true, 712);
                Barrel(P(7.688f, .027f, 1.31f), .292f, .56f, true, 532);
                Barrel(P(3.12f, .027f, -6.65f), .27f, .54f, true, 228);
                Barrel(P(7.63f, 2.04f, -6.55f), .238f, .445f, true, 991);
                PotPlant(P(3.32f, .028f, -.71f), .224f, 712);
                PotPlant(P(5.06f, .028f, -6.70f), .195f, 178);
            }

            void TimberBay(Face f, float u, float low, float high, float width, bool window, bool braceLeft)
            {
                float h = high - low, mid = low + h * .5f;
                var cut = new Opening(u + (braceLeft ? .24f : -.24f), width * .40f, low + h * .32f, high - .17f);
                if (window)
                {
                    FaceBox(f, u, (low + cut.bottom) * .5f, -.102f, width, cut.bottom - low, .194f, Lime);
                    FaceBox(f, u, (high + cut.top) * .5f, -.102f, width, high - cut.top, .194f, Lime);
                    TimberInfill(f, u - width * .5f, cut.Left, cut.bottom, cut.top);
                    TimberInfill(f, cut.Right, u + width * .5f, cut.bottom, cut.top);
                    Window(f, cut, HoneyWood, braceLeft);
                }
                else FaceBox(f, u, mid, -.109f, width, h, .204f, Lime);
                float post = u - width * .5f + .045f;
                FaceBox(f, post, mid, .025f, .152f, h, .162f, DarkWood);
                a.Beam(f.At(post, low + .10f, .052f), f.At(u, low + h * .35f, .055f),
                    .111f, .102f, Oak);
                FaceBox(f, u, low + h * .29f, .014f, width, .114f, .101f, Oak);
                float outside = u + width * .5f - .06f;
                if (braceLeft)
                    a.Beam(f.At(post, low + .13f, .064f), f.At(post + .43f, high - .11f, .067f), .106f, .10f, Oak);
                else
                    a.Beam(f.At(outside, low + .13f, .064f), f.At(outside - .38f, high - .11f, .067f), .091f, .102f, Oak);
            }

            void TimberInfill(Face f, float lowX, float highX, float lowY, float highY)
                => FaceBox(f, (lowX + highX) * .5f, (lowY + highY) * .5f, -.102f,
                    highX - lowX, highY - lowY, .194f, Lime);

            void Corbel(Vector3 foot, Vector3 front, float reach, float rise)
            {
                Vector3 last = foot;
                for (int i = 1; i <= 5; ++i)
                {
                    float t = i / 5f;
                    Vector3 next = foot + front * (reach * t * t) + Up * (rise * Mathf.Sin(t * Mathf.PI * .5f));
                    a.Beam(last, next, .16f - .047f * t, .184f - .077f * t, DarkWood);
                    a.Beam(last + Vector3.Cross(Up, front) * .088f, next + Vector3.Cross(Up, front) * .088f,
                        .019f, .051f, HoneyWood);
                    last = next;
                }
            }

            void CourtWing()
            {
                var front = new Face(P(5.50f, 0, -7.07f), North);
                const float left = 2.71f, right = 8.34f, backZ = -9.03f;
                const float eave = 4.78f;
                var rear = new Face(P(5.525f, 0, backZ), -North);
                Masonry(rear, right - left, eave, Tint(Sand, .89f), 231, 7, 1.22f, 40, 1);
                a.Block(P(5.525f, 2.39f, backZ + .145f), new Vector3(right - left, 4.78f, .29f));
                var alcoveBack = new Face(P(4.41f, 0, backZ + .30f), North);
                Masonry(alcoveBack, 2.44f, 2.37f, Slate, 217, 5, .79f, -.73f, 1.83f);
                Lantern(alcoveBack, -.80f, 1.83f, false);
                var leftSide = new Face(P(left, 0, -8.05f), -East);
                Masonry(leftSide, 1.96f, 2.46f, Sand, 153, 5, .83f, 20, 3);
                FaceBox(leftSide, 0, 3.62f, -.139f, 1.96f, 2.39f, .278f, Lime);
                a.Block(P(2.995f, 2.39f, -8.05f), new Vector3(.57f, 4.78f, 1.96f));
                a.Box(P(8.18f, 2.39f, -8.05f), new Vector3(.32f, 4.78f, 1.96f), Sand);
                a.Block(P(8.18f, 2.39f, -8.05f), new Vector3(.32f, 4.78f, 1.96f));
                var pier = new Face(P(5.91f, 0, -7.07f), North);
                Masonry(pier, .61f, 2.39f, Sand, 672, 6, .61f, 20, 3);
                a.Block(P(6.96f, 1.177f, -7.95f), new Vector3(2.72f, 2.354f, 1.78f));
                a.Box(P(6.96f, 1.177f, -7.95f), new Vector3(2.72f, 2.354f, 1.78f), Tint(Sand, .83f));
                a.Floor(P(4.43f, .08f, -7.92f), new Vector2(2.26f, 1.69f), .12f, Slate);
                a.Box(P(5.52f, 2.476f, -8.01f), new Vector3(5.69f, .239f, 2.04f), Oak);
                a.Block(P(5.52f, 2.48f, -8.02f), new Vector3(5.69f, .235f, 2.00f));
                for (int i = 0; i < 6; ++i)
                {
                    float z = -7.16f - i * .294f;
                    a.Beam(P(3.15f, 2.355f, z), P(5.74f, 2.355f, z), .09f, .13f, DarkWood);
                }
                Bench(P(4.44f, .08f, -8.49f));
                var door = new Opening(1.54f, 1.22f, 2.049f, 4.24f);
                TimberBay(front, -1.37f, 2.55f, eave, 2.65f, true, true);
                TimberInfill(front, -.045f, door.Left, 2.60f, eave);
                TimberInfill(front, door.Right, 2.80f, 2.52f, eave);
                TimberInfill(front, door.Left, door.Right, door.top, eave);
                Door(front, door, DarkWood, true);
                FaceBox(front, 0, eave - .045f, .035f, 5.69f, .216f, .18f, DarkWood);
                FaceBox(front, .36f, 3.68f, .021f, .151f, 2.24f, .157f, Oak);
                FaceBox(front, 2.72f, 3.65f, .033f, .168f, 2.29f, .189f, Oak);
                a.Box(P(5.51f, 3.69f, -8.12f), new Vector3(5.59f, 2.171f, 1.53f), Tint(Lime, .86f));
                a.Block(P(5.51f, 3.69f, -7.94f), new Vector3(5.59f, 2.171f, 1.86f));
                Lantern(front, .47f, 3.43f, false);
                Vine(front, -2.22f, .38f, 2.94f, Rose, 461);
                var va = P(2.61f, eave + 1.12f, -8.12f);
                var vb = P(8.36f, eave + 1.12f, -8.12f);
                TiledSlope(P(2.61f, eave + .065f, -6.81f), P(8.36f, eave + .065f, -6.81f),
                    va, vb, 4, 9, .068f, Terracotta, 874);
                TiledSlope(P(2.61f, eave + .065f, -9.28f), P(8.36f, eave + .065f, -9.28f),
                    va, vb, 4, 9, .068f, Terracotta, 832);
                Ridge(va, vb, Terracotta, 9);
                for (int side = -1; side <= 1; side += 2)
                {
                    float x = side < 0 ? left : right;
                    Vector3 p = P(x, eave, -9.03f), q = P(x, eave, -7.07f), top = P(x, eave + 1.04f, -8.12f);
                    if (side < 0) a.Tri(p, q, top, Lime);
                    else a.Tri(q, p, top, Lime);
                    a.Beam(p, top, .10f, .11f, Oak);
                    a.Beam(q, top, .10f, .11f, Oak);
                }
                a.Block(P(5.50f, 5.10f, -8.11f), new Vector3(5.68f, .62f, 2.01f));
            }

            void Bench(Vector3 foot)
            {
                a.Joinery(foot + Up * .416f, new Vector3(1.40f, .117f, .419f), .043f, HoneyWood,
                    Quaternion.identity);
                for (int side = -1; side <= 1; side += 2)
                {
                    Vector3 post = foot + East * (side * .504f);
                    a.Beam(post + .025f * Up - North * .133f, post + .84f * Up - North * .167f, .095f, .112f, DarkWood);
                    a.Beam(post + .016f * Up + North * .143f, post + .393f * Up + North * .143f, .095f, .106f, Oak);
                }
                a.Box(foot + .747f * Up - North * .157f, new Vector3(1.33f, .216f, .091f), Oak);
                a.Block(foot + Up * .32f, new Vector3(1.42f, .66f, .44f));
            }

            void Stair()
            {
                const float left = 6.05f, right = 8.07f, top = 2.04f, lip = .012f;
                const float start = .10f, end = -4.22f;
                const int count = 12;
                float tread = (start - end) / count, rise = top / count;
                float center = (left + right) * .5f;
                for (int i = 0; i < count; ++i)
                {
                    float z = start - (i + .5f) * tread, y = (i + 1) * rise;
                    a.Box(P(center, (y - .113f) * .5f, z), new Vector3(right - left - .10f, y - .113f, tread),
                        Tint(Slate, .76f + .10f * Noise(i + 472)));
                    Tread(center, y, z, right - left, tread + lip,
                        Color.Lerp(Slate, Sand, .28f + .19f * Noise(i + 973)));
                    a.Walk(P(center, y * .5f, z), new Vector3(right - left - .005f, y, tread + lip),
                        Quaternion.identity);
                }
                for (int i = 0; i <= 4; ++i)
                {
                    float z = start - i * (start - end) / 4;
                    float y = Mathf.Min(top, (i * 3 + 1) * rise);
                    a.Box(P(left + .012f, y + .42f, z), new Vector3(.145f, .83f, .14f), Oak);
                    a.Box(P(left + .012f, y + .862f, z), new Vector3(.182f, .103f, .172f), HoneyWood);
                    if (i == 4) continue;
                    float nextY = Mathf.Min(top, (i * 3 + 4) * rise);
                    float nextZ = z - 3 * tread;
                    a.Beam(P(left + .012f, y + .75f, z), P(left + .012f, nextY + .75f, nextZ),
                        .114f, .115f, HoneyWood);
                    a.Beam(P(left + .012f, y + .39f, z), P(left + .012f, nextY + .39f, nextZ),
                        .068f, .069f, DarkWood);
                    a.Block(P(left + .012f, (nextY + .67f) * .5f, (z + nextZ) * .5f),
                        new Vector3(.129f, nextY + .67f, z - nextZ + .005f));
                }
                const float back = -7.08f, outer = 5.75f;
                a.Box(P((outer + right) * .5f, .921f, (end + back) * .5f),
                    new Vector3(right - outer, 1.842f, end - back), Slate);
                a.Block(P((outer + right) * .5f, .922f, (end + back) * .5f),
                    new Vector3(right - outer, 1.844f, end - back));
                a.Floor(P((outer + right) * .5f, top, (end + back) * .5f),
                    new Vector2(right - outer, end - back + .012f), .20f, Sand);
                for (int j = 0; j < 8; ++j)
                {
                    float z = Mathf.Lerp(end, back, (j + .5f) / 8);
                    a.Box(P((outer + right) * .5f, top - .012f, z),
                        new Vector3(right - outer - .042f, .030f, (end - back) / 8 - .012f),
                        Tint(Oak, .91f + .14f * Noise(346 + 9 * j)));
                }
                Rail(P(outer + .025f, top, end), P(outer + .025f, top, back));
                Rail(P(outer + .025f, top, end), P(left + .012f, top, end));
            }

            void Tread(float x, float y, float z, float width, float depth, Color color)
            {
                Vector3 At(int side, float inset, float height)
                {
                    Vector2 p = Corner(side, width * .5f - inset, depth * .5f - inset, .045f);
                    return P(x + p.x, y + height, z + p.y);
                }
                Vector3 first = At(0, .023f, 0), basePoint = At(0, 0, -.114f);
                for (int side = 0; side < 8; ++side)
                {
                    int next = (side + 1) % 8;
                    var p = At(side, .023f, 0);
                    var q = At(next, .023f, 0);
                    var lower = At(side, 0, -.114f);
                    var lowerNext = At(next, 0, -.114f);
                    var outer = At(side, 0, -.034f);
                    var outerNext = At(next, 0, -.034f);
                    if (side > 0 && side < 7)
                    {
                        a.Tri(first, q, p, color);
                        a.Tri(basePoint, lower, lowerNext, Tint(color, .76f));
                    }
                    Quad(p, q, outerNext, outer, Up, Tint(color, 1.065f));
                    Vector3 outward = Vector3.Cross(Up, outerNext - outer);
                    Quad(outer, outerNext, lowerNext, lower, outward, Tint(color, .84f));
                }
            }

            void Rail(Vector3 start, Vector3 end)
            {
                float length = Vector3.Distance(start, end);
                int n = Mathf.Max(1, Mathf.CeilToInt(length / .71f));
                for (int i = 0; i <= n; ++i)
                {
                    Vector3 p = Vector3.Lerp(start, end, i / (float)n);
                    a.Box(p + Up * .42f, new Vector3(.138f, .84f, .142f), Oak);
                    a.Box(p + Up * .867f, new Vector3(.172f, .085f, .172f), HoneyWood);
                }
                a.Beam(start + Up * .746f, end + Up * .746f, .111f, .114f, HoneyWood);
                a.Beam(start + Up * .365f, end + Up * .365f, .077f, .084f, DarkWood);
                float yaw = Mathf.Atan2(end.x - start.x, end.z - start.z) * Mathf.Rad2Deg;
                a.Block((start + end) * .5f + .431f * Up, new Vector3(.146f, .86f, length + .08f), yaw);
            }

            void Barrel(Vector3 foot, float radius, float h, bool planter, int seed)
            {
                const int staves = 11;
                Vector3 Radial(float turn) => new Vector3(Mathf.Cos(turn), 0, Mathf.Sin(turn));
                Vector3 At(Vector3 normal, float ring, float r) => foot + normal * (r * radius) + Up * (ring * h);
                for (int i = 0; i < staves; ++i)
                {
                    float angle = 2 * Mathf.PI * i / staves;
                    Vector3 p = Radial(angle + .010f), q = Radial(angle + 2 * Mathf.PI / staves - .010f);
                    Vector3 normal = (p + q).normalized;
                    Color tint = Color.Lerp(Oak, HoneyWood, .16f + .49f * Noise(seed + i * 17));
                    Quad(At(p, 0, .81f), At(q, 0, .81f), At(q, .48f, 1), At(p, .48f, 1), normal, Tint(tint, .83f));
                    Quad(At(p, .48f, 1), At(q, .48f, 1), At(q, 1, .83f), At(p, 1, .83f), normal, tint);
                    Quad(At(p, 1, .83f), At(q, 1, .83f), At(q, 1, .71f), At(p, 1, .71f), Up, HoneyWood);
                    Quad(At(p, 1, .71f), At(q, 1, .71f), At(q, .79f, .74f), At(p, .79f, .74f), -normal, DarkWood);
                }
                for (int band = 0; band < 3; ++band)
                {
                    float t = band == 0 ? .14f : band == 1 ? .50f : .84f;
                    float r = radius * (band == 1 ? 1.02f : .902f);
                    for (int i = 0; i < staves; ++i)
                    {
                        Vector3 p = Radial(2 * Mathf.PI * i / staves), q = Radial(2 * Mathf.PI * (i + 1) / staves);
                        Vector3 low = foot + Up * (h * t - .027f), high = low + Up * .054f;
                        Quad(low + p * r, low + q * r, high + q * r, high + p * r, p + q,
                            Tint(Iron, band == 1 ? 1.26f : 1.08f));
                        Quad(high + p * r, high + q * r, high + q * (r - .016f), high + p * (r - .016f),
                            Up, Slate);
                    }
                }
                var top = foot + h * Up;
                if (planter)
                {
                    a.Rod(top - .12f * Up, top - .066f * Up, .735f * radius, .757f * radius, DarkWood, 11);
                    Sprout(top - .068f * Up, .38f + .30f * radius, seed, seed % 2 == 0 ? Apricot : Rose);
                }
                else
                {
                    a.Rod(top - .079f * Up, top - .036f * Up, .738f * radius, .748f * radius, HoneyWood, 11);
                    for (int s = -1; s <= 1; s += 2)
                    {
                        Vector3 p = top + s * North * (.26f * radius) - Up * .026f;
                        a.Beam(p - .63f * radius * East, p + .63f * radius * East, .091f, .031f, Oak);
                    }
                }
                a.Block(foot + Up * (h * .49f), new Vector3(radius * 1.86f, h * .98f, radius * 1.86f));
            }

            void PotPlant(Vector3 foot, float radius, int seed)
            {
                a.Rod(foot, foot + .267f * Up, radius * .73f, radius * .94f, Terracotta, 10);
                a.Rod(foot + .23f * Up, foot + .294f * Up, radius * .96f, radius, Tint(Terracotta, 1.16f), 10);
                a.Rod(foot + .287f * Up, foot + .299f * Up, radius * .85f, radius * .84f, DarkWood, 10);
                Sprout(foot + .297f * Up, .43f, seed, Rose);
                a.Block(foot + .147f * Up, new Vector3(radius * 1.7f, .293f, radius * 1.7f));
            }

            void Sprout(Vector3 root, float h, int seed, Color petals)
            {
                for (int i = 0; i < 9; ++i)
                {
                    float angle = i * 2.399963f;
                    Vector3 front = East * Mathf.Cos(angle) + North * Mathf.Sin(angle);
                    Vector3 foot = root + front * .047f;
                    Vector3 elbow = foot + Up * (.36f * h) + front * (.14f * h);
                    Vector3 tip = foot + Up * (h * (.44f + .65f * Noise(seed + 31 * i))) + front * (h * .56f);
                    Color color = Color.Lerp(LeafDark, LeafLight, Noise(seed + 23 * i));
                    a.Beam(foot, elbow, .016f, .015f, LeafDark);
                    Leaf(elbow, tip, (front + Up).normalized, .089f + .023f * Noise(seed + i), color);
                    if (i % 3 == 1)
                        Flower(tip + Up * .016f, (front + Up).normalized, .068f, petals);
                }
            }

            void Tower()
            {
                Vector3 center = P(-3.89f, 0, -9.62f);
                const float half = 1.19f, foundation = 5.61f;
                a.Box(center + Up * (foundation * .5f), new Vector3(2.12f, foundation, 2.12f), Mortar);
                a.Block(center + Up * (foundation * .5f), new Vector3(2.38f, foundation, 2.38f));
                for (int side = 0; side < 4; ++side)
                {
                    float angle = side * Mathf.PI * .5f;
                    var normal = new Vector3(Mathf.Cos(angle), 0, Mathf.Sin(angle));
                    var f = new Face(center + normal * half, normal);
                    var slit = new Opening(.095f, .48f, 3.78f, 4.61f);
                    if (side == 0)
                    {
                        var door = new Opening(0, 1.16f, .07f, 2.19f);
                        Masonry(f, 2.38f, foundation, Sand, 102 + side * 31, 8, .84f, .82f, 2.02f, door, slit);
                        Door(f, door, DarkWood, false);
                        Lantern(f, .76f, 2.04f, false);
                        Vine(f, -.89f, .16f, 2.87f, Apricot, 367);
                    }
                    else Masonry(f, 2.38f, foundation, Sand, 102 + side * 31, 7, .89f, 20, 2, slit);
                    Window(f, slit, DarkWood, false);
                    ArchBand(f, 6.59f);
                }
                a.Box(center + Up * 5.58f, new Vector3(2.57f, .21f, 2.57f), Tint(Sand, .75f));
                a.Box(center + Up * 5.72f, new Vector3(2.63f, .122f, 2.63f), Lime);
                a.Box(center + Up * 7.66f, new Vector3(2.48f, .29f, 2.48f), Sand);
                a.Box(center + Up * 7.86f, new Vector3(2.72f, .13f, 2.72f), DarkWood);
                a.Block(center + Up * 7.99f, new Vector3(2.56f, .68f, 2.56f));
                for (int s = -1; s <= 1; s += 2)
                    for (int t = -1; t <= 1; t += 2)
                    {
                        Vector3 pier = center + East * (.96f * s) + North * (.96f * t);
                        a.Box(pier + 6.69f * Up, new Vector3(.46f, 1.88f, .46f), Sand);
                        a.Block(pier + 6.69f * Up, new Vector3(.46f, 1.88f, .46f));
                        a.Box(pier + 6.62f * Up, new Vector3(.51f, .135f, .51f), Lime);
                    }
                var bell = center + 6.24f * Up;
                a.Rod(bell + .08f * Up, bell + .19f * Up, .42f, .341f, HoneyWood, 13);
                a.Rod(bell + .18f * Up, bell + .44f * Up, .341f, .224f, Oak, 13);
                a.Rod(bell + .44f * Up, bell + .63f * Up, .224f, .109f, HoneyWood, 13);
                a.Rod(bell + .60f * Up, bell + 1.21f * Up, .043f, .045f, Iron, 7);
                a.Rod(bell, bell + .11f * Up, .065f, .044f, Iron, 6);
                a.Beam(center + East * 1.07f + 7.43f * Up, center - East * 1.07f + 7.43f * Up, .144f, .148f, DarkWood);
                for (int s = 0; s < 4; ++s)
                {
                    float angle = s * Mathf.PI * .5f;
                    Vector3 f = East * Mathf.Cos(angle) + North * Mathf.Sin(angle);
                    Vector3 edge = Vector3.Cross(Up, f);
                    Vector3 e = center + 1.34f * f + 7.902f * Up;
                    Vector3 r = center + .09f * f + 9.07f * Up;
                    TiledSlope(e - edge * 1.34f, e + edge * 1.34f, r - edge * .09f, r + edge * .09f,
                        2, 4, .064f, Oxide, s * 37 + 523);
                }
                a.Rod(center + Up * 9.05f, center + Up * 9.26f, .155f, .068f, HoneyWood, 8);
                a.Rod(center + Up * 9.25f, center + Up * 9.70f, .039f, .012f, Iron, 7);
                a.Ball(center + Up * 9.70f, Vector3.one * .082f, LampGold, 6);
                a.Beam(center - East * .29f + Up * 9.52f, center + East * .34f + Up * 9.52f, .033f, .033f, HoneyWood);
            }

            void ArchBand(Face f, float spring)
            {
                const int stones = 9;
                const float inside = .695f, outside = .935f, front = .020f, back = -.278f;
                for (int i = 0; i < stones; ++i)
                {
                    float t0 = (i + .018f) / stones * Mathf.PI, t1 = (i + .982f) / stones * Mathf.PI;
                    Vector3 At(float r, float t, float d) => f.At(r * Mathf.Cos(t), spring + r * Mathf.Sin(t), d);
                    Vector3 l0 = At(inside, t0, front), l1 = At(inside, t1, front);
                    Vector3 r0 = At(outside, t0, front), r1 = At(outside, t1, front);
                    Vector3 inward = -f.axis * Mathf.Cos((t0 + t1) * .5f) - Up * Mathf.Sin((t0 + t1) * .5f);
                    Color color = Color.Lerp(Sand, Lime, i == 4 ? .75f : .26f + .23f * Noise(i * 153));
                    Quad(l0, l1, r1, r0, f.normal, color);
                    Quad(At(inside, t0, back), At(inside, t1, back), At(outside, t1, back), At(outside, t0, back),
                        -f.normal, Tint(color, .94f));
                    Quad(l0, l1, At(inside, t1, back), At(inside, t0, back), inward, Tint(color, .71f));
                    Quad(r0, r1, At(outside, t1, back), At(outside, t0, back), -inward, color);
                }
            }
        }
    }
}
