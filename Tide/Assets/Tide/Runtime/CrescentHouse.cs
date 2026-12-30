using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    internal static class CrescentHouse
    {
        const float Side = 7.84f, End = 5.82f, Wall = .29f, Spring = 4.64f;
        const float Eave = 8.48f, Overhang = 6.67f, Floor = .024f;
        static readonly Color
            Chalk = C("eee0bb"), Clay = C("e4cda4"), Shadow = C("b8aa88"),
            Cedar = C("815438"), Oak = C("b78657"), Reed = C("d3a16a"),
            Umber = C("513a33"), Gold = C("e6ac5a"), Brass = C("a97042"),
            Ink = C("343e3b"), Teal = C("4d7774"), Sky = C("81a19c"),
            Moss = C("647044"), Fern = C("7e9052"), DarkLeaf = C("3d6352"),
            Oat = C("e1d5b8"), Linen = C("f5e9d4"), ClayRed = C("b46c56"),
            Rose = C("cb896f"), Saffron = C("cfaa60"), Plum = C("755b5c");
        static readonly Color[] Books = { Moss, Rose, Sky, Umber, Saffron, Plum, Clay, Teal, ClayRed };

        static Color C(string hex) => TideArt.C(hex);
        static Vector3 V(float x, float y, float z) => new Vector3(x, y, z);
        static Vector3 X(float x) => Vector3.right * x;
        static Vector3 Y(float y) => Vector3.up * y;
        static Vector3 Z(float z) => Vector3.forward * z;
        static Color Mix(Color a, Color b, float t) => Color.Lerp(a, b, t);

        internal static void Build(TideArt a, Vector3 o)
        {
            Deck(a, o);
            Envelope(a, o);
            Vault(a, o);
            LibraryLounge(a, o);
            WindowSeat(a, o);
            Kitchen(a, o);
            Bedroom(a, o);
        }

        // All meshes go through the zone's existing cells. The desired direction
        // keeps bowed surfaces and flipped end walls correctly culled.
        static void Face(TideArt a, Vector3 p, Vector3 q, Vector3 r, Vector3 s,
            Vector3 facing, Color color)
        {
            if (Vector3.Dot(Vector3.Cross(q - p, r - p), facing) < 0)
                a.Quad(p, s, r, q, color);
            else
                a.Quad(p, q, r, s, color);
        }

        static void Paint(TideArt a, Vector3 p, Vector3 q, Vector3 r, Vector3 s,
            Vector3 facing, Color cp, Color cq, Color cr, Color cs)
        {
            if (Vector3.Dot(Vector3.Cross(q - p, r - p), facing) < 0)
                a.WashQuad(p, s, r, q, cp, cs, cr, cq);
            else
                a.WashQuad(p, q, r, s, cp, cq, cr, cs);
        }

        static void Deck(TideArt a, Vector3 o)
        {
            a.Floor(o + Y(Floor), new Vector2(15.77f, 11.91f), .047f, Cedar);
            for (int i = 0; i < 38; i++)
            {
                float x = -7.83f + i * .412f;
                float z = -5.94f;
                for (int j = 0; j < 4; j++)
                {
                    float end = j == 3 ? 5.94f : -3.75f + j * 3.27f + .39f * (i % 4);
                    float shade = ((i * 17 + j * 13) % 23) / 27f;
                    Color tone = Mix(Cedar, Oak, .23f + shade * .68f);
                    Paint(a, o + V(x, .025f, z), o + V(x, .025f, end - .009f),
                        o + V(x + .403f, .025f, end - .009f), o + V(x + .403f, .025f, z),
                        Vector3.up, tone, Mix(tone, Oak, .18f), tone, Mix(tone, Umber, .12f));
                    if ((i + j) % 3 == 0)
                    {
                        float grain = Lerp(z, end, .14f);
                        a.Quad(o + V(x + .12f, .026f, grain), o + V(x + .14f, .026f, end - .12f),
                            o + V(x + .155f, .026f, end - .14f), o + V(x + .13f, .026f, grain),
                            Mix(tone, Reed, .18f));
                    }
                    z = end;
                }
            }
            // Shallow stone apron presents a continuous walkable threshold.
            a.Floor(o + V(0, .019f, -6.25f), new Vector2(4.13f, .71f), .05f, Shadow);
            for (int i = -3; i <= 3; i++)
                a.Box(o + V(i * .56f, .021f, -6.24f), V(.547f, .009f, .69f), i % 2 == 0 ? Clay : Chalk);
            a.Box(o + V(0, .029f, -5.86f), V(3.91f, .012f, .14f), Brass);
        }

        static void Envelope(TideArt a, Vector3 o)
        {
            for (int side = -1; side <= 1; side += 2)
            {
                Vector3 outward = X(side);
                Vector3 wall = o + X(side * Side);
                OpenBay(a, wall - Z(2.91f), outward, Vector3.forward, 2.91f,
                    2.19f, .61f, 3.18f, .72f, false);
                OpenBay(a, wall + Z(2.91f), outward, Vector3.forward, 2.91f,
                    2.20f, .70f, 3.21f, .64f, false);
                a.Box(wall + Y(.26f), V(.49f, .52f, 11.86f), Shadow);
                a.Box(wall + Y(.53f), V(.52f, .055f, 11.86f), Clay);
                a.Box(wall + Y(4.59f), V(.47f, .25f, 11.95f), Cedar);
                a.Box(wall - outward * .19f + Y(4.45f), V(.114f, .095f, 11.63f), Oak);
                for (int post = -1; post <= 1; post++)
                {
                    var p = wall + Z(post * 5.72f) + outward * .13f;
                    Fillet(a, p + Y(2.35f), V(.40f, 4.55f, .38f), .075f, .05f, Cedar);
                    a.Box(p + Y(.51f), V(.43f, .31f, .46f), Shadow);
                    a.Beam(p + Y(3.78f), p + outward * .42f + Y(4.45f), .14f, .14f, Oak);
                }
                a.Block(wall + Y(2.31f), V(.45f, 4.62f, 11.64f));

                Vector3 end = o + Z(side * End);
                Vector3 n = Z(side);
                if (side < 0)
                {
                    OpenBay(a, end, n, Vector3.right, 2.29f, 1.94f, 0, 3.45f, .94f, true);
                    a.Block(end + Y(4.85f), V(3.88f, 2.72f, .54f));
                    for (int j = -1; j <= 1; j += 2)
                        a.Block(end + V(j * 4.9625f, 2.32f, 0), V(6.045f, 4.64f, .46f));
                }
                else
                {
                    OpenBay(a, end, n, Vector3.right, 2.29f, 1.47f, 1.39f, 3.22f, .77f, false);
                    a.Box(end + n * .093f + Y(.26f), V(15.84f, .52f, .32f), Shadow);
                    a.Block(end + Y(2.32f), V(15.84f, 4.64f, .45f));
                }

                for (int j = -1; j <= 1; j += 2)
                {
                    var bay = end + X(j * 5.065f);
                    OpenBay(a, bay, n, Vector3.right, 2.775f, 1.69f,
                        side > 0 ? 1.31f : .94f, 3.18f, .72f, false);
                    a.Box(bay + Y(.25f), V(5.55f, .50f, .47f), Shadow);
                    a.Box(bay + Y(.52f), V(5.55f, .075f, .52f), Clay);
                    a.Box(end + V(j * 7.70f, 2.39f, 0), V(.33f, 4.54f, .46f), Cedar);

                    if (side < 0)
                        Sconce(a, end + n * .27f + V(j * 2.34f, 2.37f, 0), n);
                }
                Gable(a, end, n);
            }
        }

        static void OpenBay(TideArt a, Vector3 p, Vector3 n, Vector3 u, float span,
            float radius, float sill, float shoulder, float rise, bool entry)
        {
            Vector3 P(float x, float y, float depth = 0) => p + u * x + Y(y) + n * depth;
            void BeamBox(float x, float lo, float hi, float width, float depth, Color color, float d = 0)
            {
                Vector3 size = n.x == 0 ? V(width, hi - lo, depth) : V(depth, hi - lo, width);
                a.Box(P(x, (lo + hi) * .5f, d), size, color);
            }

            float trim = entry ? .233f : .14f;
            float outer = radius + trim;
            for (int sign = -1; sign <= 1; sign += 2)
            {
                BeamBox(sign * (span + outer) * .5f, 0, Spring, span - outer, Wall, Chalk);
                BeamBox(sign * (radius + trim * .5f), sill, shoulder, trim, .43f, Cedar);
                BeamBox(sign * (radius + .027f), sill, shoulder, .054f, .46f, Oak);
                BeamBox(sign * (radius + trim * .58f), shoulder - .08f, shoulder + .035f,
                    trim + .07f, .49f, Reed);
                if (!entry) continue;
                for (int block = 0; block < 7; block++)
                    BeamBox(sign * (radius + trim * .58f), .08f + block * .479f,
                        .541f + block * .479f, trim * 1.05f, .14f,
                        block % 3 == 1 ? Clay : Chalk, .222f);
            }
            if (!entry)
                BeamBox(0, 0, sill, 2 * outer, Wall, Chalk);

            const int archSteps = 14;
            Vector3 Arc(int i, float extra, float depth)
            {
                float t = PI * (i / (float)archSteps - .5f);
                return P((radius + extra) * Sin(t), shoulder + (rise + extra) * Cos(t), depth);
            }

            for (int i = 0; i < archSteps; i++)
            {
                for (int side = -1; side <= 1; side += 2)
                {
                    float depth = side * Wall * .5f;
                    Vector3 p0 = Arc(i, trim, depth), p1 = Arc(i + 1, trim, depth);
                    Vector3 s0 = V(p0.x, p.y + Spring, p0.z);
                    Vector3 s1 = V(p1.x, p.y + Spring, p1.z);
                    Face(a, p0, p1, s1, s0, side * n, Chalk);

                    depth = side * (entry && side > 0 ? .29f : .22f);
                    Color tone = entry && side > 0 ? (i % 4 == 0 ? Clay : Chalk) : Oak;
                    Face(a, Arc(i, 0, depth), Arc(i + 1, 0, depth), Arc(i + 1, trim, depth),
                        Arc(i, trim, depth), side * n, tone);
                    float outerEdge = side * Wall * .5f;
                    Vector3 outside = Arc(i, trim, depth) + Arc(i + 1, trim, depth) - 2 * P(0, shoulder);
                    Face(a, Arc(i, trim, outerEdge), Arc(i + 1, trim, outerEdge),
                        Arc(i + 1, trim, depth), Arc(i, trim, depth), outside, Mix(tone, Cedar, .14f));
                }
                Vector3 mid = P(0, shoulder);
                Vector3 inward = 2 * mid - Arc(i, 0, 0) - Arc(i + 1, 0, 0);
                Face(a, Arc(i, 0, -.22f), Arc(i + 1, 0, -.22f),
                    Arc(i + 1, 0, entry ? .29f : .22f), Arc(i, 0, entry ? .29f : .22f), inward, Cedar);
            }

            if (entry)
            {
                BeamBox(0, 4.37f, 4.67f, .29f, .15f, Gold, .313f);
                return;
            }

            BeamBox(0, sill - .08f, sill + .016f, 2 * outer + .13f, .59f, Oak);
            BeamBox(0, sill + .013f, sill + .062f, 2 * outer + .17f, .65f, Reed);
            BeamBox(0, shoulder - .044f, shoulder + .027f, 2 * radius, .145f, Cedar);
            for (int mullion = -1; mullion <= 1; mullion++)
            {
                float shift = mullion * radius * .51f;
                BeamBox(shift, sill, shoulder, mullion == 0 ? .075f : .058f, .14f, Cedar);
            }
            for (int i = 3; i < archSteps; i += 3)
                a.Beam(P(0, shoulder, .02f), Arc(i, 0, .02f), .041f, .054f, Oak);
            for (int sign = -1; sign <= 1; sign += 2)
            {
                float x = sign * radius * .72f;
                a.Beam(P(x, sill - .42f, .163f), P(x, sill - .077f, .274f), .109f, .102f, Cedar);
            }
        }

        static float Ceiling(float x) => 4.30f + 3.37f * Cos(PI * x / (2 * Eave));

        static void Gable(TideArt a, Vector3 p, Vector3 n)
        {
            const int segments = 36;
            for (int side = -1; side <= 1; side += 2)
            {
                Vector3 offset = n * (side * Wall * .5f);
                for (int i = 0; i < segments; i++)
                {
                    float x0 = Lerp(-Side, Side, i / (float)segments);
                    float x1 = Lerp(-Side, Side, (i + 1f) / segments);
                    var s = p + offset + V(x0, Spring - .029f, 0);
                    var q = p + offset + V(x1, Spring - .029f, 0);
                    Color tone = side < 0 ? Chalk : Mix(Chalk, Clay, .24f + .13f * (i % 3));
                    Face(a, s, q, p + offset + V(x1, Ceiling(x1) + .054f, 0),
                        p + offset + V(x0, Ceiling(x0) + .054f, 0), n * side, tone);
                }
            }

            for (int i = -9; i <= 9; i++)
            {
                if (i >= -1 && i <= 1) continue;
                float x = i * .80f;
                var low = p + X(x) + n * .169f + Y(4.67f);
                var high = p + X(x) + n * .169f + Y(Ceiling(x) - .16f);
                a.Beam(low, high, .062f, .077f, Mix(Oak, Clay, .36f));
            }
            a.Box(p + n * .174f + Y(4.67f), V(15.84f, .204f, .19f), Cedar);
            a.Box(p + n * .227f + Y(4.558f), V(15.84f, .046f, .11f), Reed);
            for (int i = 0; i < 7; i++)
            {
                float x0 = Lerp(-Side, Side, i / 7f), x1 = Lerp(-Side, Side, (i + 1f) / 7);
                float top = Min(Ceiling(x0), Ceiling(x1)) + .028f;
                a.Block(p + V((x0 + x1) * .5f, (Spring + top) * .5f, 0),
                    V(x1 - x0 + .006f, top - Spring + .026f, .37f));
            }
            var moon = p + Y(5.89f);
            Crescent(a, moon + n * .297f, n, .61f);
            Crescent(a, moon - n * .174f, -n, .53f);
        }

        static void Crescent(TideArt a, Vector3 p, Vector3 n, float radius)
        {
            a.Rod(p - n * .02f, p + n * .049f, radius * 1.20f, radius * 1.20f, Teal, 24);
            a.Rod(p + n * .046f, p + n * .067f, radius * 1.12f, radius * 1.10f, Umber, 24);
            for (int i = 0; i < 22; i++)
            {
                float t = Lerp(-2.18f, 2.18f, i / 22f);
                float t1 = Lerp(-2.18f, 2.18f, (i + 1f) / 22);
                Vector3 P(float angle, float r, float shift, float depth)
                    => p + V((shift - Cos(angle) * r) * radius, Sin(angle) * r * radius, 0) + n * depth;
                var l = P(t, .86f, 0, .101f);
                var r = P(t1, .86f, 0, .101f);
                var j = P(t1, .83f, .27f * Cos(t1) + .172f, .101f);
                var k = P(t, .83f, .27f * Cos(t) + .172f, .101f);
                Face(a, l, r, j, k, n, Mix(Gold, Reed, .23f + .20f * Sin(t)));
            }
            for (int i = 0; i < 3; i++)
                a.Rod(p + n * .071f + V(.41f * radius, (i - 1) * .28f * radius, 0),
                    p + n * .097f + V(.41f * radius, (i - 1) * .28f * radius, 0),
                    .025f, .018f, Chalk, 6);
        }

        static void Vault(TideArt a, Vector3 o)
        {
            const int steps = 44;
            for (int i = 0; i < steps; i++)
            {
                float x0 = Lerp(-Eave, Eave, i / (float)steps);
                float x1 = Lerp(-Eave, Eave, (i + 1f) / steps);
                var left = o + V(x0, Ceiling(x0), 0);
                var right = o + V(x1, Ceiling(x1), 0);
                var south = Z(-Overhang);
                var north = Z(Overhang);
                Color baseTone = Mix(Chalk, Clay, .28f + .12f * Cos(i * .81f));
                Face(a, left + south, right + south, right + north, left + north, Vector3.down, baseTone);
                var thickness = Y(.175f);
                Face(a, left + south + thickness, right + south + thickness, right + north + thickness,
                    left + north + thickness, Vector3.up, Teal);
                for (int s = -1; s <= 1; s += 2)
                {
                    Vector3 end = Z(s * Overhang);
                    Face(a, left + end, right + end, right + end + thickness, left + end + thickness,
                        Z(s), Cedar);
                }
            }

            for (int side = -1; side <= 1; side += 2)
            {
                var edge = o + V(side * Eave, Ceiling(Eave) + .081f, 0);
                a.Box(edge, V(.171f, .211f, 2 * Overhang + .055f), Umber);
                a.Box(edge + X(side * .026f) + Y(.074f), V(.17f, .065f, 2 * Overhang + .085f), Teal);
                Tiles(a, o, side);
            }

            foreach (float z in new[] { -6.66f, -4.51f, -1.87f, .78f, 3.53f, 5.31f, 6.66f })
            {
                bool fascia = Abs(z) > End;
                RoofRib(a, o + Z(z), fascia);
            }

            for (int i = 0; i < 14; i++)
            {
                float x0 = Lerp(-Eave, Eave, i / 14f);
                float x1 = Lerp(-Eave, Eave, (i + 1f) / 14);
                float low = Min(Ceiling(x0), Ceiling(x1)) - .055f;
                float high = Ceiling((x0 + x1) * .5f) + .41f;
                a.Block(o + V((x0 + x1) * .5f, (low + high) * .5f, 0),
                    V(x1 - x0 + .007f, high - low, 2 * Overhang));
            }
            for (int i = -12; i < 12; i++)
            {
                float z = (i + .5f) * .552f;
                a.Rod(o + V(0, Ceiling(0) + .237f, z - .274f), o + V(0, Ceiling(0) + .237f, z + .274f),
                    .151f, .151f, i % 4 == 0 ? Sky : Teal, 10);
            }
        }

        static void Tiles(TideArt a, Vector3 o, int side)
        {
            const int rows = 14, columns = 23;
            const float margin = .07f;
            for (int row = 0; row < rows; row++)
            {
                float outer = Lerp(Eave - margin, .04f, row / (float)rows);
                float inner = Lerp(Eave - margin, .04f, (row + 1f) / rows) - .059f;
                for (int col = -1; col < columns; col++)
                {
                    float width = (Overhang - .062f) * 2 / columns;
                    float raw = -Overhang + .062f + (col + (row % 2) * .5f) * width;
                    float z0 = Max(raw, -Overhang + .047f) + .009f;
                    float z1 = Min(raw + width, Overhang - .047f) - .006f;
                    if (z1 - z0 < .035f) continue;

                    float shade = (row * 11 + (col + 1) * 7 + side * 3 + 61) % 13 / 12f;
                    Color tile = Mix(Teal, Sky, .11f + .34f * shade);
                    bool pale = row >= 11 && (col + (row - 11) * 2 + side + 30) % 11 < row - 9;
                    if (pale) tile = Mix(tile, Chalk, .44f);
                    Vector3 P(float x, float z, float height) => o + V(x * side, Ceiling(x) + height, z);
                    float mid = (z0 + z1) * .5f;
                    var p = P(outer, z0, .222f);
                    var q = P(outer, mid, .282f);
                    var r = P(outer, z1, .222f);
                    var u = P(inner, z0, .207f);
                    var v = P(inner, mid, .258f);
                    var w = P(inner, z1, .207f);
                    Face(a, p, q, v, u, Vector3.up, Mix(tile, Umber, .10f));
                    Face(a, q, r, w, v, Vector3.up, tile);
                    var low = Y(-.049f);
                    Face(a, p, p + low, q + low, q, X(side), Mix(tile, Ink, .28f));
                    Face(a, q, q + low, r + low, r, X(side), Mix(tile, Ink, .17f));
                    if (col <= 0) Face(a, p, u, u + low, p + low, Vector3.back, Mix(tile, Ink, .16f));
                    if (col == columns - 1) Face(a, r, w, w + low, r + low, Vector3.forward, Mix(tile, Ink, .16f));
                }
            }
        }

        static void RoofRib(TideArt a, Vector3 p, bool fascia)
        {
            const int count = 24;
            for (int i = 0; i < count; i++)
            {
                float half = fascia ? Eave - .06f : Side - .12f;
                float x0 = Lerp(-half, half, i / (float)count);
                float x1 = Lerp(-half, half, (i + 1f) / count);
                Vector3 j = p + V(x0, Ceiling(x0) + (fascia ? .158f : .037f), 0);
                Vector3 k = p + V(x1, Ceiling(x1) + (fascia ? .158f : .037f), 0);
                Vector3 drop = Y(fascia ? -.236f : -.192f);
                var back = Z(fascia ? -.084f : -.095f);
                var front = -back;
                Face(a, j + back, k + back, k + drop + back, j + drop + back, Vector3.back, Cedar);
                Face(a, j + front, k + front, k + drop + front, j + drop + front, Vector3.forward, Cedar);
                Face(a, j + drop + back, k + drop + back, k + drop + front, j + drop + front,
                    Vector3.down, Oak);
                if (fascia)
                {
                    Vector3 rim = Y(.049f);
                    Face(a, j + back, k + back, k + front, j + front, Vector3.up, Teal);
                    var z = Z(.002f);
                    Face(a, j + drop + front + z, k + drop + front + z,
                        k + drop + front + z + rim, j + drop + front + z + rim, Vector3.forward, Reed);
                    Face(a, j + drop + back - z, k + drop + back - z,
                        k + drop + back - z + rim, j + drop + back - z + rim, Vector3.back, Reed);
                }
            }
        }

        static void Sconce(TideArt a, Vector3 p, Vector3 n)
        {
            a.Rod(p - n * .09f, p + n * .043f, .142f, .121f, Cedar, 12);
            a.Beam(p + n * .021f - Y(.06f), p + n * .30f + Y(.13f), .074f, .063f, Brass);
            var center = p + n * .32f + Y(.09f);
            a.Rod(center - Y(.236f), center + Y(.20f), .145f, .113f, Gold, 10);
            a.Rod(center + Y(.195f), center + Y(.32f), .19f, .056f, Umber, 10);
            a.Rod(center - Y(.26f), center - Y(.21f), .166f, .153f, Umber, 10);
            for (int i = 0; i < 6; i++)
            {
                float t = 2 * PI * i / 6;
                Vector3 ray = V(Cos(t), 0, Sin(t));
                a.Rod(center - Y(.212f) + ray * .141f,
                    center + Y(.197f) + ray * .119f, .016f, .016f, Brass, 5);
            }
            a.Glow(center, .37f, new Color(1, .65f, .31f, .27f));
        }

        // Rounded horizontal rings give timber cuts and fabric piping their own bevel.
        static void Fillet(TideArt a, Vector3 c, Vector3 size, float radius, float bevel, Color color,
            float yaw = 0, float pitch = 0, float roll = 0)
        {
            const int verts = 12;
            var rotation = Quaternion.Euler(pitch, yaw, roll);
            float half = size.y * .5f;
            bevel = Min(bevel, half * .85f, size.x * .18f, size.z * .18f);
            var profile = new[] { -half, -half + bevel, half - bevel, half };
            var points = new Vector3[profile.Length, verts];
            for (int ring = 0; ring < profile.Length; ring++)
            {
                float inset = ring == 0 || ring == profile.Length - 1 ? bevel : 0;
                float hx = size.x * .5f - inset, hz = size.z * .5f - inset;
                float r = Clamp(radius - inset * .65f, .001f, Min(hx, hz) * .98f);
                for (int i = 0; i < verts; i++)
                {
                    int corner = i / 3;
                    float angle = (corner + (i % 3) * .5f) * PI * .5f;
                    int sx = corner == 0 || corner == 3 ? 1 : -1;
                    int sz = corner < 2 ? 1 : -1;
                    points[ring, i] = c + rotation * V(sx * (hx - r) + r * Cos(angle),
                        profile[ring], sz * (hz - r) + r * Sin(angle));
                }
            }

            for (int i = 0; i < verts; i++)
            {
                int j = (i + 1) % verts;
                a.Tri(c + rotation * Y(half), points[3, j], points[3, i], color);
                a.Tri(c - rotation * Y(half), points[0, i], points[0, j], Mix(color, Umber, .12f));
                for (int r = 0; r < profile.Length - 1; r++)
                {
                    var p = points[r, i];
                    var q = points[r, j];
                    var u = points[r + 1, j];
                    var v = points[r + 1, i];
                    Color low = Mix(color, Umber, r == 0 ? .20f : r == 1 ? .10f : .025f);
                    Color high = r == 2 ? Mix(color, Linen, .09f) : color;
                    Paint(a, p, q, u, v, p + q + u + v - 4 * c, low, low, high, high);
                }
            }
        }

        static void LibraryLounge(TideArt a, Vector3 o)
        {
            var setting = o + V(-4.61f, 0, -2.86f);
            WaveRug(a, setting, 2.70f, 2.22f);
            Sofa(a, o + V(-6.76f, 0, -2.79f), 1, true);
            Sofa(a, o + V(-2.29f, 0, -2.85f), -1, false);
            AmberTable(a, setting + Z(-.12f));

            var shelves = o + V(-5.36f, 0, .36f);
            Bookcase(a, shelves, 3.15f);
            Plant(a, o + V(-7.18f, Floor, -.55f), 1.34f, 8);
            Plant(a, shelves + V(1.30f, 2.34f, -.01f), .68f, 5);
            FloorLamp(a, o + V(-7.04f, Floor, -4.99f), 1);
            a.Block(o + V(-7.04f, .41f, -4.99f), V(.44f, .78f, .44f));

            Album(a, shelves + V(-.79f, 2.46f, .05f), -.21f, Teal);
            Album(a, shelves + V(-.22f, 2.46f, .052f), -.15f, ClayRed);
            Album(a, shelves + V(.31f, 2.44f, .06f), -.18f, Oak);
        }

        static void WaveRug(TideArt a, Vector3 c, float rx, float rz)
        {
            const int edges = 64;
            float[] rings = { .00f, .22f, .34f, .46f, .58f, .70f, .82f, .93f, 1f };
            Color[] dyes = { Oat, Saffron, Moss, Clay, ClayRed, Clay, Teal, Oat };
            Vector3 At(float t, float r)
            {
                float wave = (.046f * Sin(3 * t + r * 6.9f) + .029f * Cos(t * 5 - r * 11)) * r;
                return c + V(rx * (r + wave) * Cos(t), .032f + (1 - r) * .0026f,
                    rz * (r + wave * .87f) * Sin(t));
            }

            for (int j = 0; j < edges; j++)
            {
                float t = 2 * PI * j / edges, t1 = 2 * PI * (j + 1) / edges;
                a.Tri(At(t, 0), At(t1, rings[1]), At(t, rings[1]), dyes[0]);
                for (int i = 1; i < rings.Length - 1; i++)
                {
                    var color = Mix(dyes[i], Linen, (i + j * 7) % 9 * .009f);
                    Face(a, At(t, rings[i]), At(t1, rings[i]), At(t1, rings[i + 1]),
                        At(t, rings[i + 1]), Vector3.up, color);
                }
                if (j % 2 == 0)
                {
                    float e = .02f + .012f * (j % 5);
                    a.Beam(At(t, .991f), At(t + .009f, 1 + e), .017f, .011f, dyes[7]);
                }
            }
        }

        static void Sofa(TideArt a, Vector3 c, int facing, bool velvet)
        {
            Color body = velvet ? Moss : Oat;
            Color piping = velvet ? Fern : Linen;
            Vector3 P(float x, float y, float z) => c + V(x * facing, y, z);
            Fillet(a, P(-.03f, .36f, 0), V(1.28f, .49f, 3.16f), .38f, .128f, Mix(body, Umber, .14f));
            Fillet(a, P(.105f, .655f, 0), V(1.06f, .27f, 2.82f), .31f, .081f, body);
            const int sections = 18, sides = 12;
            Vector3 At(int i, int j)
            {
                float u = i / (float)sections * 2 - 1;
                float t = PI * 2 * j / sides;
                float curl = Pow(Abs(u), 3.2f);
                float x = -.427f + .575f * curl;
                float lift = .47f - .214f * curl + .08f * u;
                float swell = 1 - .34f * Pow(Abs(u), 8);
                return P(x + .237f * Cos(t) * swell, .83f + lift * Sin(t) * swell
                    + .16f * (1 - curl), u * 1.55f + .04f * Sin(t) * curl);
            }

            for (int i = 0; i < sections; i++)
                for (int j = 0; j < sides; j++)
                {
                    Vector3 p = At(i, j), q = At(i + 1, j), r = At(i + 1, j + 1), s = At(i, j + 1);
                    float angle = PI * 2 * (j + .5f) / sides;
                    Vector3 n = V(facing * Cos(angle), Sin(angle), 0);
                    Color tone = Mix(body, piping, Max(0, Sin(angle)) * .31f);
                    Paint(a, p, q, r, s, n, tone, tone, Mix(tone, body, .19f), Mix(tone, body, .19f));
                }

            for (int side = 0; side <= sections; side += sections)
                for (int j = 0; j < sides; j++)
                {
                    var p = At(side, j);
                    var q = At(side, j + 1);
                    var hub = (At(side, 0) + At(side, sides / 2)) * .5f;
                    if ((side == 0) == (facing > 0)) a.Tri(hub, q, p, body);
                    else a.Tri(hub, p, q, body);
                }

            for (int i = 0; i < sections; i++)
                a.Rod(At(i, 1), At(i + 1, 1), .015f, .015f, piping, 4);
            for (int side = -1; side <= 1; side += 2)
                for (int j = -1; j <= 1; j += 2)
                    a.Rod(P(side * .40f, Floor, j * 1.20f), P(side * .388f, .17f, j * 1.15f),
                        .063f, .085f, Cedar, 7);

            Pillow(a, P(.16f, .99f, -.92f), facing, velvet ? Rose : Sky, .29f, .33f, true);
            Pillow(a, P(.18f, .98f, -.18f), facing, velvet ? Saffron : Clay, -.14f, .29f, velvet);
            Pillow(a, P(.17f, .98f, .82f), facing, velvet ? Linen : Teal, .19f, .32f, velvet);
            if (velvet)
            {
                var trim = P(.20f, .817f, 1.02f);
                Fold(a, trim, Vector3.forward, X(facing), .65f, .59f, ClayRed, Oat);
            }
            a.Block(P(-.015f, .61f, 0), V(1.39f, 1.22f, 3.21f));
        }

        static void Pillow(TideArt a, Vector3 c, int facing, Color color, float tilt, float size, bool tuft)
        {
            var rotation = Quaternion.Euler(tilt * 70, 0, facing * -12);
            Vector3 P(float t, float u)
            {
                float corrugation = 1f + (tuft ? .058f : .023f) * Cos(6 * t) * Sin(u);
                float shape = tuft ? 1 : 1 / Pow(Pow(Abs(Cos(t)), 4) + Pow(Abs(Sin(t)), 4), .25f);
                float roll = Sin(u) * shape * corrugation;
                float dent = tuft ? .038f * Exp(-roll * roll * 12) : 0;
                return c + rotation * V(facing * (.13f * Cos(u) - Sign(Cos(u)) * dent),
                    size * .89f * Cos(t) * roll, size * Sin(t) * roll);
            }

            const int around = 14, across = 6;
            for (int i = 0; i < around; i++)
                for (int j = 0; j < across; j++)
                {
                    float t0 = 2 * PI * i / around, t1 = 2 * PI * (i + 1) / around;
                    float u0 = Max(.001f, PI * j / across), u1 = Min(PI - .001f, PI * (j + 1) / across);
                    var p = P(t0, u0);
                    var q = P(t1, u0);
                    var r = P(t1, u1);
                    var s = P(t0, u1);
                    Color tone = Mix(color, Umber, (tuft ? .06f : .017f) * (i % 2));
                    Face(a, p, q, r, s, p + q + r + s - 4 * c, tone);
                }
            if (tuft)
                a.Ball(c + rotation * X(facing * .10f), V(.029f, .036f, .035f), Mix(color, Brass, .45f), 6);
        }

        static void AmberTable(TideArt a, Vector3 c)
        {
            float[] h = { .068f, .10f, .167f, .34f, .530f, .636f, .684f, .700f };
            float[] r = { .55f, .67f, .84f, .967f, 1, .992f, .937f, .88f };
            var brown = C("874626");
            var amber = C("c27433");
            var raw = C("e09246");
            var light = C("ffd597");
            const int count = 44;
            Vector3 At(int i, int ring)
            {
                float t = 2 * PI * i / count;
                return c + V(.81f * Cos(t) * r[ring], h[ring],
                    1.29f * Sin(t) * r[ring]);
            }

            Color Tint(float t, int ring)
            {
                float ribbon = Pow(Max(0, Cos(t * 2 + .62f)), 7);
                float speckle = .11f * (1 + Sin(t * 17 + ring * 3.4f));
                Color tint = Mix(brown, raw, .27f + .44f * ring / (h.Length - 1f) + speckle);
                return Mix(tint, light, ribbon * (.20f + .19f * Abs(Sin((ring + 1) * .73f))));
            }

            for (int i = 0; i < count; i++)
            {
                float t0 = 2 * PI * i / count, t1 = 2 * PI * (i + 1) / count;
                for (int j = 0; j < h.Length - 1; j++)
                    Paint(a, At(i, j), At(i + 1, j), At(i + 1, j + 1), At(i, j + 1),
                        V(Cos((t0 + t1) * .5f), 0, Sin((t0 + t1) * .5f)),
                        Tint(t0, j), Tint(t1, j), Tint(t1, j + 1), Tint(t0, j + 1));
                a.Tri(c + Y(h[h.Length - 1]), At(i + 1, h.Length - 1), At(i, h.Length - 1), raw);
                a.Tri(c + Y(h[0]), At(i, 0), At(i + 1, 0), brown);
            }

            for (int i = 0; i < 12; i++)
            {
                float z = -.81f + .143f * i;
                float x = -.28f + .09f * Sin(i * 1.2f);
                var p = c + V(x, .701f, z);
                Face(a, p, p + V(.33f, 0, .025f + .04f * Cos(i)), p + V(.38f, 0, .045f),
                    p + Z(.01f), Vector3.up, Mix(raw, light, .24f + .21f * Sin(i)));
            }
            a.Block(c + Y(.36f), V(1.53f, .72f, 2.43f));
            ClosedBook(a, c + V(.18f, .726f, -.47f), .32f, .44f, Teal, 14);
            ClosedBook(a, c + V(.14f, .783f, -.45f), .27f, .35f, Oat, -8);
            Cup(a, c + V(.08f, .703f, .41f), Gold, .79f);
            Plant(a, c + V(-.31f, .702f, .01f), .46f, 5, amber);
        }

        static void Bookcase(TideArt a, Vector3 c, float width)
        {
            a.Box(c + V(0, 1.15f, .226f), V(width, 2.24f, .105f), Cedar);
            for (int side = -1; side <= 1; side += 2)
                a.Box(c + V(side * (width * .5f - .056f), 1.14f, -.029f),
                    V(.111f, 2.23f, .556f), Oak);
            Fillet(a, c + Y(2.306f), V(width + .16f, .118f, .62f), .093f, .036f, Oak);
            a.Box(c + V(0, .145f, -.24f), V(width + .065f, .23f, .095f), Oak);
            for (int stile = -1; stile <= 1; stile++)
            {
                var x = stile * (width * .5f - .076f);
                a.Box(c + V(x, 1.18f, -.293f), V(.103f, 2.17f, .148f), Oak);
                a.Box(c + V(x, 1.18f, .258f), V(.086f, 2.17f, .052f), Oak);
            }

            for (int j = 0; j < 4; j++)
            {
                float y = .28f + .475f * j;
                a.Box(c + V(0, y - .022f, -.079f), V(width - .066f, .065f, .568f), Oak);
                float edge = -width * .5f + .14f;
                for (int i = 0; i < 23; i++)
                {
                    float wide = .092f + (i * 11 + j * 7) % 7 * .008f;
                    float tall = .238f + (i * 19 + j * 16) % 11 * .014f;
                    float gap = (i == 5 || i == 16 || i == 21) ? .069f : .018f;
                    edge += (wide + gap) * .5f;
                    if (Abs(edge) < .087f) edge += .144f;
                    Color tone = Books[(i * 7 + j * 4) % Books.Length];
                    if (edge < width * .5f - .10f)
                        Binding(a, c + V(edge, y, -.341f), wide, tall, tone, i + j);
                    edge += (wide + gap) * .5f;
                }
            }
            for (int i = -2; i <= 2; i++)
                a.Box(c + V(i * .58f, 1.20f, .266f), V(.053f, 1.84f, .031f), Mix(Oak, Cedar, .43f));
            a.Block(c + Y(1.185f), V(width + .16f, 2.37f, .73f));
        }

        static void Binding(TideArt a, Vector3 p, float width, float height, Color tone, int id)
        {
            a.Box(p + Y(height * .5f) + Z(.096f), V(width, height, .217f), tone);
            a.Box(p + Y(height - .012f) + Z(.089f), V(width * .78f, .020f, .174f), Oat);
            for (int i = 0; i < 2; i++)
            {
                float y = height * (.19f + i * .55f);
                var s = p + Y(y) - Z(.019f);
                Face(a, s - X(width * .36f), s + X(width * .36f), s + V(width * .38f, .011f, 0),
                    s + V(-width * .38f, .011f, 0), Vector3.back, id % 3 == 0 ? Gold : Mix(tone, Oat, .45f));
            }
        }

        static void ClosedBook(TideArt a, Vector3 c, float x, float z, Color color, float yaw)
        {
            a.Box(c, V(x, .041f, z), Oat, yaw);
            a.Box(c + Y(.029f), V(x + .014f, .019f, z + .011f), color, yaw);
            a.Box(c - Y(.027f), V(x + .015f, .012f, z + .013f), color, yaw);
            var q = Quaternion.Euler(0, yaw, 0);
            a.Box(c + Y(.041f) + q * Z(-z * .24f), V(x * .67f, .005f, .017f), Gold, yaw);
            a.Box(c + Y(.041f) + q * Z(-z * .13f), V(x * .43f, .005f, .012f), Mix(color, Gold, .49f), yaw);
        }

        static void Album(TideArt a, Vector3 c, float tilt, Color color)
        {
            Quaternion rotation = Quaternion.Euler(tilt * 45, 0, 0);
            a.Cube(c + Y(.093f), V(.39f, .45f, .039f), rotation, color);
            Vector3 P(float x, float y) => c + Y(.093f) + rotation * V(x, y, -.022f);
            a.Tri(P(-.144f, -.119f), P(-.041f, .098f), P(.147f, -.119f), Mix(color, Gold, .46f));
            a.Tri(P(-.06f, -.121f), P(.08f, .049f), P(.141f, -.124f), Mix(color, Umber, .46f));
            Face(a, P(-.127f, .134f), P(.123f, .134f), P(.123f, .154f), P(-.127f, .154f), Vector3.back, Oat);
        }

        static void WindowSeat(TideArt a, Vector3 o)
        {
            var c = o + V(6.76f, 0, -2.71f);
            Fillet(a, c + Y(.367f), V(1.22f, .50f, 3.29f), .154f, .061f, Cedar);
            Fillet(a, c + V(-.03f, .69f, 0), V(1.17f, .28f, 3.16f), .272f, .077f, Oat);
            Fillet(a, c + V(.471f, .973f, 0), V(.27f, .73f, 3.17f), .122f, .055f, Linen);
            for (int j = -1; j <= 1; j += 2)
            {
                a.Beam(c + V(-.49f, .16f, j * 1.37f), c + V(-.54f, .06f, j * 1.31f),
                    .126f, .14f, Cedar);
                Fillet(a, c + V(-.045f, .879f, j * 1.50f), V(.98f, .237f, .29f),
                    .14f, .078f, Linen);
            }
            Pillow(a, c + V(.095f, .996f, -.96f), -1, Sky, -.12f, .34f, false);
            Pillow(a, c + V(.080f, .996f, -.44f), -1, Clay, .21f, .30f, false);
            Pillow(a, c + V(.097f, 1.000f, 1.03f), -1, Moss, .16f, .34f, false);
            a.Block(c + V(.018f, .62f, 0), V(1.26f, 1.24f, 3.34f));

            var table = o + V(5.20f, 0, -2.71f);
            a.Rod(table + Y(.049f), table + Y(.105f), .32f, .25f, Cedar, 12);
            a.Rod(table + Y(.096f), table + Y(.63f), .122f, .096f, Brass, 12);
            a.Rod(table + Y(.626f), table + Y(.72f), .427f, .451f, Oak, 20);
            a.Rod(table + Y(.72f), table + Y(.739f), .452f, .426f, Reed, 20);
            a.Block(table + Y(.365f), V(.84f, .73f, .84f));
            ClosedBook(a, table + V(-.071f, .763f, -.103f), .225f, .29f, Plum, -18);
            Cup(a, table + V(.12f, .741f, .081f), Teal, .80f);

            Plant(a, o + V(7.04f, Floor, -.42f), 1.70f, 11);
            Plant(a, o + V(7.17f, Floor, -4.88f), .89f, 6);
            FloorLamp(a, o + V(5.5f, Floor, -.27f), -1);
            a.Block(o + V(5.50f, .36f, -.27f), V(.40f, .71f, .40f));

            var chest = o + V(4.19f, 0, -5.25f);
            Fillet(a, chest + Y(.419f), V(1.75f, .79f, .59f), .102f, .069f, Cedar);
            Fillet(a, chest + Y(.835f), V(1.8f, .105f, .646f), .089f, .032f, Oak);
            for (int i = -1; i <= 1; i++)
            {
                a.Box(chest + V(i * .54f, .45f, .31f), V(.461f, .49f, .044f), Oak);
                a.Box(chest + V(i * .54f, .51f, .348f), V(.18f, .045f, .047f), Brass);
            }
            ClosedBook(a, chest + V(.24f, .918f, -.014f), .29f, .40f, Sky, 11);
            Plant(a, chest + V(-.57f, .888f, -.014f), .53f, 6);
            a.Block(chest + Y(.445f), V(1.8f, .89f, .66f));
        }

        static void Kitchen(TideArt a, Vector3 o)
        {
            var island = o + V(-1.65f, 0, 3.11f);
            Fillet(a, island + Y(.483f), V(2.84f, .935f, 1.05f), .17f, .079f, Teal);
            Fillet(a, island + Y(.978f), V(3.079f, .157f, 1.17f), .156f, .052f, Linen);
            Fillet(a, island + Y(.089f), V(2.86f, .129f, 1.07f), .164f, .044f, Cedar);
            a.Block(island + Y(.531f), V(3.079f, 1.062f, 1.17f));
            for (int i = -2; i <= 2; i++)
            {
                var p = island + V(i * .50f, .469f, -.523f);
                Fillet(a, p, V(.433f, .65f, .042f), .024f, .008f, Mix(Teal, Sky, .24f));
                a.Box(p + V(0, .128f, -.027f), V(.165f, .036f, .042f), Brass);
            }
            for (int i = -3; i <= 3; i++)
            {
                float x = i * .341f;
                a.Box(island + V(x, .485f, .533f), V(.048f, .729f, .019f), Sky);
            }
            var board = island + V(.593f, 1.066f, -.21f);
            Fillet(a, board, V(.77f, .045f, .49f), .11f, .018f, Oak, -5);
            TeaPot(a, o + V(-1.05f, 1.101f, 2.87f));
            Cup(a, island + V(.96f, 1.065f, -.16f), Linen, .86f);
            Cup(a, island + V(.23f, 1.065f, -.22f), Teal, .83f);
            Plant(a, island + V(-1.18f, 1.06f, .101f), .49f, 6);
            ClosedBook(a, island + V(-.59f, 1.085f, -.244f), .31f, .41f, Rose, -9);
            ClosedBook(a, island + V(-.61f, 1.142f, -.256f), .26f, .36f, Oat, 7);

            for (int s = -1; s <= 1; s += 2)
                Pendant(a, island + X(s * .83f) + Y(2.83f), Ceiling(-1.65f + s * .83f) - 2.83f);
            Stool(a, o + V(-2.63f, 0, 1.93f));
            Stool(a, o + V(-3.72f, 0, 3.44f));
            var hutch = o + V(-3.35f, 0, 5.18f);
            Fillet(a, hutch + Y(.479f), V(4.33f, .916f, .73f), .061f, .056f, Cedar);
            Fillet(a, hutch + Y(.970f), V(4.43f, .112f, .84f), .105f, .036f, Oat);
            a.Block(hutch + Y(.51f), V(4.43f, 1.02f, .84f));
            for (int i = -3; i <= 3; i++)
            {
                var p = hutch + V(i * .587f, .44f, -.365f);
                a.Box(p, V(.523f, .68f, .061f), Mix(Oak, Cedar, .18f * (i + 3) / 6));
                a.Box(p + V(0, .123f, -.037f), V(.136f, .043f, .049f), Brass);
            }
            a.Rod(hutch + V(1.29f, 1.025f, -.081f), hutch + V(1.29f, 1.323f, -.081f), .021f, .021f, Brass, 8);
            a.Rod(hutch + V(1.29f, 1.322f, -.081f), hutch + V(1.29f, 1.305f, -.373f), .024f, .019f, Brass, 8);
            Fillet(a, hutch + V(1.28f, 1.026f, -.164f), V(.61f, .035f, .40f), .091f, .012f, Teal);
            a.Box(hutch + V(1.28f, 1.044f, -.164f), V(.495f, .013f, .29f), Ink);
            for (int i = 0; i < 4; i++)
            {
                float d = i * .214f;
                a.Rod(hutch + V(-.61f + d, 1.026f, -.061f), hutch + V(-.61f + d, 1.172f + .035f * i, -.061f),
                    .078f, .067f, Books[8 - i], 9);
                a.Rod(hutch + V(-.61f + d, 1.164f + .035f * i, -.061f), hutch + V(-.61f + d, 1.209f + .035f * i, -.061f),
                    .088f, .065f, Oat, 9);
            }
            Plant(a, hutch + V(-1.74f, 1.027f, -.023f), .76f, 7);
            Cup(a, hutch + V(1.96f, 1.024f, -.02f), Rose, .84f);
        }

        static void Stool(TideArt a, Vector3 c)
        {
            for (int i = 0; i < 4; i++)
            {
                float q = (i + .5f) * PI * .5f;
                float t = (i + 1.5f) * PI * .5f;
                var outwards = V(Cos(q), 0, Sin(q));
                var next = V(Cos(t), 0, Sin(t));
                a.Rod(c + outwards * .302f + Y(Floor), c + outwards * .221f + Y(.624f),
                    .042f, .055f, Oak, 8);
                a.Rod(c + outwards * .279f + Y(.24f), c + next * .279f + Y(.24f),
                    .034f, .034f, Cedar, 8);
            }
            a.Rod(c + Y(.616f), c + Y(.69f), .289f, .315f, Cedar, 16);
            a.Rod(c + Y(.686f), c + Y(.731f), .312f, .281f, Reed, 16);
            a.Block(c + Y(.35f), V(.58f, .70f, .58f));
        }

        static void Bedroom(TideArt a, Vector3 o)
        {
            var c = o + V(4.64f, 0, 4.13f);
            BedScreen(a, o + V(5.69f, 0, 1.44f));
            var mat = c + Z(-1.27f);
            Fillet(a, mat + Y(.035f), V(3.65f, .021f, 2.99f), .41f, .005f, Mix(Clay, Oat, .53f));
            Fillet(a, mat + Y(.048f), V(3.55f, .015f, 2.88f), .39f, .004f, Oat);
            Fillet(a, c + Y(.272f), V(2.58f, .442f, 2.71f), .175f, .071f, Cedar);
            Fillet(a, c + Y(.572f), V(2.63f, .331f, 2.77f), .182f, .094f, Oat);
            Fillet(a, c + Z(1.381f) + Y(.914f), V(2.83f, 1.55f, .245f), .114f, .057f, Oak);
            Fillet(a, c + Z(1.253f) + Y(1.069f), V(2.72f, 1.11f, .12f), .053f, .021f, Clay);
            for (int ring = -5; ring <= 5; ring++)
                a.Ball(c + V(ring * .203f, 1.297f - .051f * (ring % 2), 1.186f),
                    V(.030f, .029f, .014f), Oak, 6);

            Fillet(a, c + V(0, .737f, -.055f), V(2.58f, .198f, 2.52f), .189f, .068f, Linen);
            var runner = c + V(0, .843f, -.73f);
            Fold(a, runner, Vector3.right, Vector3.back, 2.70f, .73f, ClayRed, Rose);
            for (int j = -8; j <= 8; j++)
            {
                float x = j * .149f;
                a.Beam(runner + X(x) - Z(.07f) + Y(.006f),
                    runner + X(x + .03f) - Z(.435f) + Y(.007f), .013f, .008f, Rose);
            }
            for (int side = -1; side <= 1; side += 2)
            {
                var pale = c + V(side * .625f, .904f, .87f);
                Fillet(a, pale, V(.95f, .253f, .63f), .225f, .09f, Linen, side * 4);
                Fillet(a, pale + V(side * -.065f, .166f, -.217f), V(.63f, .53f, .17f),
                    .071f, .057f, Oat, side * -7, -18, side * -8);
                Fillet(a, pale + V(side * .019f, .006f, -.437f), V(.61f, .209f, .424f),
                    .133f, .075f, side > 0 ? Saffron : Clay, side * -9);
                Bedside(a, c + V(side * 1.877f, 0, 1.045f), side);
            }
            a.Block(c + Y(.431f), V(2.62f, .86f, 2.78f));
            a.Block(c + Y(.849f) + Z(1.38f), V(2.83f, 1.70f, .27f));

            Curtain(a, o + V(7.632f, 3.93f, 4.53f), .67f, 2.98f);
            Curtain(a, o + V(7.632f, 3.93f, 1.23f), .46f, 2.98f);
            Plant(a, o + V(6.98f, Floor, 2.34f), 1.31f, 7);
        }

        static void BedScreen(TideArt a, Vector3 c)
        {
            Fillet(a, c + Y(1.395f), V(3.64f, 2.74f, .22f), .098f, .068f, Cedar);
            for (int i = -8; i <= 8; i++)
            {
                float x = i * .202f;
                a.Box(c + V(x, 1.41f, -.131f), V(.122f, 2.58f, .084f), i % 3 == 0 ? Reed : Oak);
                a.Box(c + V(x, 1.40f, .122f), V(.092f, 2.61f, .06f), Oak);
            }
            for (int i = -1; i <= 1; i += 2)
            {
                Fillet(a, c + V(i * 1.78f, 1.45f, 0), V(.227f, 2.83f, .34f),
                    .055f, .039f, Umber);
                a.Box(c + V(i * 1.79f, .12f, 0), V(.298f, .19f, .34f), Brass);
            }
            a.Box(c + Y(2.81f), V(3.84f, .155f, .357f), Oak);
            var art = c - Z(.211f) + Y(1.81f);
            Fillet(a, art, V(1.246f, .704f, .10f), .047f, .018f, Cedar);
            var p = art - Z(.056f);
            Face(a, p + V(-.576f, -.308f, 0), p + V(.576f, -.308f, 0), p + V(.576f, .308f, 0),
                p + V(-.576f, .308f, 0), Vector3.back, Teal);
            var q = p - Z(.004f);
            a.Tri(q + V(-.55f, -.249f, 0), q + V(-.083f, .207f, 0), q + V(.35f, -.249f, 0), Sky);
            a.Tri(q + V(-.187f, -.251f, 0), q + V(.314f, .116f, 0), q + V(.55f, -.251f, 0), Oak);
            a.Tri(q + V(-.197f, .099f, -.002f), q + V(-.083f, .207f, -.002f),
                q + V(.054f, .073f, -.002f), Oat);
            a.Rod(q + V(.309f, .209f, 0), q + V(.309f, .209f, -.011f), .06f, .06f, Gold, 14);
            a.Block(c + Y(1.42f), V(3.84f, 2.84f, .49f));
        }

        static void Bedside(TideArt a, Vector3 c, int side)
        {
            Fillet(a, c + Y(.389f), V(.74f, .73f, .64f), .085f, .05f, Clay);
            Fillet(a, c + Y(.784f), V(.83f, .079f, .72f), .087f, .027f, Oak);
            for (int j = 0; j < 2; j++)
            {
                float y = .284f + .254f * j;
                var p = c + V(0, y, -.324f);
                Fillet(a, p, V(.656f, .210f, .045f), .038f, .011f, Linen);
                a.Beam(p + V(-.11f, .03f, -.025f), p + V(-.067f, -.008f, -.062f), .027f, .032f, Brass);
                a.Beam(p + V(.11f, .03f, -.025f), p + V(.067f, -.008f, -.062f), .027f, .032f, Brass);
                a.Beam(p + V(-.067f, -.008f, -.062f), p + V(.067f, -.008f, -.062f), .025f, .031f, Brass);
            }
            var lamp = c + V(side * .071f, .83f, .048f);
            a.Rod(lamp, lamp + Y(.045f), .162f, .149f, Brass, 14);
            a.Rod(lamp + Y(.043f), lamp + Y(.37f), .050f, .037f, Sky, 10);
            a.Rod(lamp + Y(.366f), lamp + Y(.641f), .233f, .147f, Linen, 18);
            a.Rod(lamp + Y(.364f), lamp + Y(.38f), .231f, .231f, Reed, 18);
            a.Glow(lamp + Y(.47f), .27f, new Color(1, .77f, .45f, .25f));
            if (side > 0) ClosedBook(a, c + V(.175f, .848f, -.18f), .21f, .21f, Moss, -17);
            else Cup(a, c + V(-.17f, .824f, -.19f), ClayRed, .61f);
            a.Block(c + Y(.42f), V(.84f, .84f, .77f));
        }

        static void Curtain(TideArt a, Vector3 c, float width, float drop)
        {
            const int folds = 16;
            Vector3 P(float t, float v)
            {
                float gather = .59f + .41f * Pow(Abs(v - .51f) * 1.97f, 1.58f);
                return c + V(-.064f - (.022f + .044f * v) * Sin(t * 9 * PI) - .093f * Sin(v * PI),
                    -drop * v + .032f * Sin(t * 7 * PI) * v, width * (t - .5f) * gather);
            }
            for (int i = 0; i < folds; i++)
                for (int j = 0; j < 6; j++)
                {
                    float u0 = i / (float)folds, u1 = (i + 1f) / folds;
                    float v0 = j / 6f, v1 = (j + 1f) / 6;
                    Color c0 = Mix(Oat, Cedar, .17f + .12f * Sin(u0 * 9 * PI));
                    Color c1 = Mix(Oat, Cedar, .17f + .12f * Sin(u1 * 9 * PI));
                    var p = P(u0, v0);
                    var q = P(u1, v0);
                    var r = P(u1, v1);
                    var s = P(u0, v1);
                    Paint(a, p, q, r, s, Vector3.left, c0, c1, c1, c0);
                    Paint(a, p + X(.012f), q + X(.012f), r + X(.012f), s + X(.012f),
                        Vector3.right, c0, c1, c1, c0);
                }
            a.Rod(c - Z(width * .5f + .11f), c + Z(width * .5f + .11f), .036f, .036f, Cedar, 7);
            a.Beam(P(0, .513f) - X(.019f), P(1, .513f) - X(.019f), .045f, .071f, Brass);
        }

        static void Fold(TideArt a, Vector3 c, Vector3 across, Vector3 along, float width,
            float length, Color dye, Color hem)
        {
            const int count = 20;
            Vector3 P(float u, float v)
            {
                float hanging = Max(0, (v - .59f) / .41f);
                float ripple = Cos(u * PI * 17) * (.009f + .048f * hanging);
                return c + across * ((u - .5f) * width * (1 - .026f * hanging))
                    + along * (length * v + ripple * hanging)
                    + Y(ripple - .235f * hanging * hanging - .010f * v);
            }

            float[] rows = { 0, .36f, .59f, .71f, .86f, .95f, 1 };
            for (int i = 0; i < count; i++)
            {
                float u0 = i / (float)count, u1 = (i + 1f) / count;
                for (int j = 0; j < rows.Length - 1; j++)
                {
                    float v0 = rows[j], v1 = rows[j + 1];
                    var upper = P(u0, v0);
                    var lower = P(u1, v0);
                    var far = P(u1, v1);
                    var near = P(u0, v1);
                    Color tone = j == rows.Length - 2 ? hem : Mix(dye, hem, .065f * (i % 3));
                    Face(a, upper, lower, far, near, Vector3.up + along * (j * .18f), tone);
                    Face(a, upper - Y(.014f), lower - Y(.014f), far - Y(.014f), near - Y(.014f),
                        Vector3.down - along * (j * .18f), Mix(tone, Umber, .17f));
                    if (j == rows.Length - 2)
                        Face(a, far, near, near - Y(.014f), far - Y(.014f), along, hem);
                }
                if (i % 2 == 0)
                    a.Rod(P(u0, .99f), P(u0, 1.028f) - Y(.038f), .009f, .006f, hem, 4);
            }
        }

        static void Plant(TideArt a, Vector3 c, float height, int branches, Color? ceramic = null)
        {
            Color pot = ceramic ?? Teal;
            float r = height * .145f;
            float lip = height * .255f;
            a.Rod(c, c + Y(lip * .23f), r * .64f, r * .73f, pot, 10);
            a.Rod(c + Y(lip * .225f), c + Y(lip * .96f), r * .73f, r, pot, 10);
            a.Rod(c + Y(lip * .96f), c + Y(lip * 1.12f), r * 1.05f, r * 1.07f,
                Mix(pot, Oat, .16f), 10);
            a.Rod(c + Y(lip * 1.12f), c + Y(lip * 1.13f), r * .91f, r * .88f, Umber, 10);
            if (height > .97f)
                a.Block(c + Y(lip * .55f), V(r * 1.99f, lip * 1.10f, r * 1.99f));

            for (int i = 0; i < branches; i++)
            {
                float t = i * 2.399963f;
                float reach = height * (.17f + .027f * (i % 4));
                float tall = height * (.60f + .051f * ((i * 7 + 2) % 8));
                var ray = V(Cos(t), 0, Sin(t));
                var root = c + Y(lip * 1.13f) + ray * r * .26f;
                var tip = c + Y(tall) + ray * reach;
                var kink = Vector3.Lerp(root, tip, .51f) - ray * (reach * .21f);
                a.Rod(root, kink, .016f * height, .011f * height, DarkLeaf, 4);
                a.Rod(kink, tip, .011f * height, .004f * height, Moss, 4);
                for (int j = 0; j < 3; j++)
                {
                    float angle = t + j * 2.05f;
                    var vector = V(Cos(angle), .21f + .12f * (j % 3), Sin(angle)).normalized;
                    var node = Vector3.Lerp(kink, tip, .13f + j * .29f);
                    Leaf(a, node, vector, height * (.195f - .018f * j),
                        Mix(Moss, Fern, .33f + .17f * (i % 4)));
                }
            }
        }

        static void Leaf(TideArt a, Vector3 p, Vector3 along, float length, Color tone)
        {
            var side = Vector3.Cross(along, Vector3.up).normalized;
            Vector3 end = p + along * length - Y(.13f * length);
            Vector3 waist = p + along * (length * .48f);
            Vector3 edge1 = waist + side * (.212f * length);
            Vector3 edge2 = waist - side * (.212f * length);
            Vector3 vein = waist + Y(.111f * length);
            Face(a, p, edge1, end, vein, Vector3.up, tone);
            Face(a, p, vein, end, edge2, Vector3.up, Mix(tone, DarkLeaf, .29f));
            Face(a, p, edge1, end, edge2, Vector3.down, Mix(tone, DarkLeaf, .43f));
        }

        static void FloorLamp(TideArt a, Vector3 c, int face)
        {
            var foot = c + Y(.023f);
            a.Rod(foot, foot + Y(.063f), .228f, .192f, Oak, 16);
            a.Rod(foot + Y(.060f), foot + Y(1.64f), .034f, .029f, Brass, 10);
            for (int i = 0; i < 9; i++)
            {
                Vector3 At(int j)
                {
                    float t = PI * j / 9;
                    return c + V(face * .41f * (1 - Cos(t)), 1.663f + .41f * Sin(t), 0);
                }
                a.Rod(At(i), At(i + 1), .026f, .026f, Brass, 7);
            }
            var end = c + V(face * .82f, 1.666f, 0);
            a.Rod(end - Y(.248f), end + Y(.031f), .235f, .071f, Gold, 16);
            a.Rod(end - Y(.26f), end - Y(.245f), .236f, .235f, Oak, 16);
            a.Ball(end - Y(.238f), V(.083f, .072f, .083f), Linen, 10);
            a.Glow(end - Y(.24f), .32f, new Color(1, .69f, .35f, .28f));
        }

        static void Pendant(TideArt a, Vector3 c, float roofHeight)
        {
            a.Rod(c + Y(.17f), c + Y(roofHeight), .022f, .022f, Umber, 7);
            a.Rod(c - Y(.038f), c + Y(.187f), .294f, .118f, Teal, 16);
            a.Rod(c - Y(.052f), c - Y(.035f), .298f, .292f, Brass, 16);
            a.Ball(c - Y(.058f), V(.195f, .048f, .195f), Linen, 12);
            a.Glow(c - Y(.113f), .31f, new Color(1, .75f, .45f, .27f));
        }

        static void TeaPot(TideArt a, Vector3 p)
        {
            a.Rod(p, p + Y(.041f), .114f, .139f, Teal, 16);
            a.Ball(p + Y(.149f), V(.182f, .132f, .177f), Teal, 18);
            a.Rod(p + Y(.239f), p + Y(.281f), .117f, .087f, Sky, 16);
            a.Ball(p + Y(.297f), V(.042f, .028f, .042f), Brass, 10);

            var joints = new[]
            {
                p + V(.135f, .102f, .018f), p + V(.229f, .126f, .019f),
                p + V(.291f, .207f, .020f), p + V(.35f, .257f, .023f),
            };
            float[] widths = { .073f, .054f, .035f, .028f };
            for (int i = 0; i < joints.Length - 1; i++)
                a.Rod(joints[i], joints[i + 1], widths[i], widths[i + 1], Teal, 10);
            Handle(a, p + V(-.135f, .155f, .002f), -.117f, .104f, .026f, Teal);
        }

        static void Cup(TideArt a, Vector3 c, Color color, float scale)
        {
            a.Rod(c + Y(.002f), c + Y(.021f), .129f * scale, .141f * scale, Oat, 10);
            a.Rod(c + Y(.021f), c + Y(.152f) * scale, .062f * scale, .099f * scale, color, 10);
            a.Rod(c + Y(.148f) * scale, c + Y(.162f) * scale, .10f * scale, .097f * scale,
                Mix(color, Linen, .48f), 10);
            a.Rod(c + Y(.163f) * scale, c + Y(.166f) * scale, .077f * scale, .076f * scale, Umber, 10);
            Handle(a, c + V(.084f, .097f, 0) * scale, .075f * scale, .046f * scale, .014f * scale, color);
        }

        static void Handle(TideArt a, Vector3 p, float width, float height, float thickness, Color color)
        {
            for (int i = 0; i < 6; i++)
            {
                float t0 = PI * i / 6, t1 = PI * (i + 1f) / 6;
                a.Rod(p + V(width * Sin(t0), height * Cos(t0), 0),
                    p + V(width * Sin(t1), height * Cos(t1), 0), thickness, thickness, color, 5);
            }
        }
    }
}


