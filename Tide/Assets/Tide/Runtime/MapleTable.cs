using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    internal static class MapleTable
    {
        const float WallX = 6.72f, WallZ = 5.46f, Top = 4.64f, Floor = .024f;
        const float RoofX = 7.44f, RoofZ = 6.09f, Door = 1.82f;
        const float WindowSill = 1.05f, WindowHead = 3.54f;
        static readonly Color Stone = C("d6ba9c"), Mortar = C("806659"), Lime = C("efd6ab");
        static readonly Color Lacquer = C("763d31"), Endgrain = C("4f2c28"), Cedar = C("a85438");
        static readonly Color Grain = C("ca8460"), WoodShadow = C("381f21"), Bronze = C("cb9254");
        static readonly Color Plum = C("983e54"), Rose = C("de858e"), Apricot = C("efac9c");
        static readonly Color Silk = C("f0cc91"), Pearl = C("fff1ca"), Amber = C("f9be67");
        static readonly Color Celadon = C("70a69b"), Bottle = C("326d69"), Porcelain = C("e8e5c3");
        static readonly Color Slate = C("364c56"), Tile = C("58737a"), Frost = C("c1d6d3");
        static readonly Color Stem = C("56734b"), Leaf = C("829459");

        static Vector3 V(float x, float y, float z) => new Vector3(x, y, z);
        static Vector3 Y(float y) => Vector3.up * y;
        static float Tone(int key) => .5f + .5f * Sin(key * 17.314f + .695f);

        static void Edged(TideArt a, Vector3 p, Vector3 size, float cut, Color color, Quaternion turn)
        {
            float x = size.x * .5f, y = size.y * .5f, z = size.z * .5f;
            var rim = new[] { V(x, 0, z - cut), V(x - cut, 0, z), V(cut - x, 0, z), V(-x, 0, z - cut),
                V(-x, 0, cut - z), V(cut - x, 0, -z), V(x - cut, 0, -z), V(x, 0, cut - z) };
            Vector3 At(int i, float h) => p + turn * (rim[i % 8] + Y(h));
            var lower = Color.Lerp(color, Endgrain, .22f);
            for (int i = 0; i < 8; i++)
            {
                var face = i % 2 == 0 ? Color.Lerp(color, Grain, .16f) : color;
                a.WashQuad(At(i, -y), At(i, y), At(i + 1, y), At(i + 1, -y), lower, face, face, lower);
            }
            for (int i = 1; i < 7; i++)
            {
                a.Tri(At(0, -y), At(i, -y), At(i + 1, -y), lower);
                a.Tri(At(0, y), At(i + 1, y), At(i, y), color);
            }
        }

        internal static void Build(TideArt a, Vector3 o)
        {
            Paving(a, o);
            for (int s = -1; s <= 1; s += 2)
            {
                SideWall(a, o, s);
                EndWall(a, o, s);
                RoofSide(a, o, s);
            }
            RoofRidge(a, o);
            Ceiling(a, o);
            Dining(a, o);
            WindowSeat(a, o);
            Cupboard(a, o + V(-6.22f, Floor, 4.83f), 1, true);
            Cupboard(a, o + V(6.22f, Floor, -4.83f), -1, false);
        }

        static void Paving(TideArt a, Vector3 o)
        {
            a.Floor(o + Y(.020f), new Vector2(13.44f, 10.92f), .06f, Mortar);
            for (int row = 0; row < 18; row++)
            for (int col = 0; col < 20; col++)
            {
                float x = -WallX + col * .672f + .006f;
                float z = -WallZ + row * (.6066667f) + .006f;
                Color baseStone = Color.Lerp(Stone, Lime, Tone(20 * row + col) * .63f);
                if (col == 7 || col == 12) baseStone = Color.Lerp(baseStone, Cedar, .26f);
                // Subdivide just the west window band for a diffuse reflected window pattern.
                int cuts = col >= 1 && col <= 6 ? 2 : 1;
                Vector3 Point(int u, int v) => o + V(x + .660f * u / cuts, Floor, z + .5946667f * v / cuts);
                for (int u = 0; u < cuts; u++)
                for (int v = 0; v < cuts; v++)
                {
                    var p = Point(u, v);
                    var q = Point(u, v + 1);
                    var r = Point(u + 1, v + 1);
                    var t = Point(u + 1, v);
                    a.WashQuad(p, q, r, t, WindowWash(p - o, baseStone), WindowWash(q - o, baseStone),
                        WindowWash(r - o, baseStone), WindowWash(t - o, baseStone));
                }
            }
            for (int s = -1; s <= 1; s += 2)
            {
                a.Floor(o + V(0, .020f, s * 5.58f), new Vector2(3.62f, .264f), .05f, Stone);
                for (int j = -1; j <= 1; j++)
                    a.Box(o + V(j * 1.206f, .015f, s * 5.62f), V(1.191f, .016f, .18f), j == 0 ? Lime : Stone);
            }
        }

        static Color WindowWash(Vector3 p, Color stone)
        {
            float y = (p.x + 6.48f) / 1.24f;
            float z = p.z - .36f * y;
            float bay = z - 3.54f * Round(z / 3.54f);
            float edge = Min(Min(y - WindowSill, WindowHead - y), 1.285f - Abs(bay));
            float reflection = Clamp01(edge * 4f);
            float bars = SmoothStep(.18f, 1f, Abs(Repeat(bay + .218f, .436f) - .218f) * 12f);
            return Color.Lerp(stone, Pearl, .34f * reflection * bars);
        }

        // Axis is horizontal in the elevation and axis × up faces outside.
        static void WallBox(TideArt a, Vector3 o, Vector3 outward, float x, float low, float high,
            float width, float depth, Color color, float offset = 0)
        {
            var axis = Vector3.Cross(Vector3.up, outward);
            Vector3 size = outward.x == 0 ? V(width, high - low, depth) : V(depth, high - low, width);
            a.Box(o + axis * x + Y((low + high) * .5f) + outward * offset, size, color);
        }

        static void SideWall(TideArt a, Vector3 o, int s)
        {
            Vector3 outward = Vector3.right * s;
            Vector3 wall = o + outward * WallX;
            void Frame(float x, float lo, float hi, float width, float depth, Color color, float d = 0)
                => WallBox(a, wall, outward, x, lo, hi, width, depth, color, d);

            Frame(0, 0, WindowSill, 2 * WallZ, .25f, Lime);
            Frame(0, WindowHead, Top + .17f, 2 * WallZ, .25f, Lime);
            Frame(0, -.015f, .20f, 2 * WallZ, .353f, Stone);
            Frame(0, .20f, .266f, 2 * WallZ, .33f, Bronze);
            Frame(0, 4.47f, Top, 2 * WallZ, .43f, Lacquer);
            a.Block(wall + Y(2.385f), V(.38f, 4.81f, 2 * WallZ + .14f));
            for (int j = -1; j <= 1; j++) Lattice(a, wall, outward, j * 3.54f, 1.31f);

            for (int s2 = -1; s2 <= 1; s2 += 2)
            {
                Frame(s2 * 1.77f, WindowSill, WindowHead, .92f, .25f, Lime);
                Frame(s2 * 5.155f, WindowSill, WindowHead, .61f, .25f, Lime);
                Post(a, wall + Vector3.Cross(Vector3.up, outward) * (s2 * 5.31f), outward);
            }
            for (int j = -2; j <= 2; j++)
            {
                float mid = j * 2.124f;
                Wainscot(a, wall, outward, mid, 2.07f);
                if (Abs(j) == 1) Post(a, wall + Vector3.Cross(Vector3.up, outward) * (1.77f * j), outward);
            }
        }

        static void EndWall(TideArt a, Vector3 o, int s)
        {
            Vector3 outward = Vector3.forward * s;
            Vector3 wall = o + outward * WallZ;
            void Frame(float x, float lo, float hi, float width, float depth, Color color, float d = 0)
                => WallBox(a, wall, outward, x, lo, hi, width, depth, color, d);

            Frame(0, 3.64f, 4.82f, 2 * WallX, .254f, Lime);
            Frame(0, 4.43f, Top, 2 * WallX + .26f, .462f, Endgrain);
            Frame(0, 4.52f, 4.584f, 2 * WallX + .16f, .472f, Cedar);
            Frame(0, 3.64f, 3.919f, 4.35f, .46f, Lacquer);
            Frame(0, 3.65f, 3.704f, 4.0f, .496f, Grain);
            Frame(0, 3.919f, 4.396f, 4.18f, .48f, Endgrain);
            a.Block(wall + Y(4.038f), V(2 * WallX + .22f, .876f, .52f));
            for (int j = -1; j <= 1; j += 2)
            {
                float mid = (WallX + Door) * .5f;
                float w = WallX - Door;
                Frame(j * mid, 0, WindowSill, w, .257f, Lime);
                Frame(j * mid, WindowHead, 3.64f, w, .257f, Lime);
                Frame(j * mid, -.018f, .206f, w, .365f, Stone);
                Frame(j * 2.315f, WindowSill, WindowHead, .99f, .255f, Lime);
                Frame(j * 6.289f, WindowSill, WindowHead, .862f, .255f, Lime);
                Lattice(a, wall, outward, j * 4.329f, 1.52f);
                Frame(j * 2.021f, .021f, 3.85f, .374f, .48f, Lacquer);
                Frame(j * 1.856f, .024f, 3.64f, .047f, .48f, Endgrain);
                Frame(j * 2.043f, .01f, .33f, .409f, .523f, Stone);
                Frame(j * 2.045f, 3.32f, 3.63f, .414f, .52f, Cedar);
                Frame(j * 2.115f, .397f, 3.305f, .039f, .022f, Grain, .248f);
                a.Block(wall + V(j * mid, 1.82f, 0), V(w, 3.64f, .54f));
                Post(a, wall + Vector3.right * (j * 6.59f), outward);
                Wainscot(a, wall, outward, j * 4.34f, 2.95f);
                Wainscot(a, wall, outward, j * 6.085f, .50f);
            }
            Frieze(a, wall + outward * .253f, outward);
            Frieze(a, wall - outward * .253f, -outward);
            Gable(a, o, s);
        }

        static void Post(TideArt a, Vector3 p, Vector3 outward)
        {
            Edged(a, p + Y(2.34f), V(.36f, 4.62f, .37f), .055f, Lacquer, Quaternion.identity);
            Edged(a, p + Y(.157f), V(.49f, .31f, .488f), .072f, Stone, Quaternion.identity);
            Edged(a, p + Y(.324f), V(.43f, .084f, .429f), .04f, Endgrain, Quaternion.identity);
            Edged(a, p + Y(4.40f), V(.49f, .20f, .488f), .045f, Cedar, Quaternion.identity);
            var face = p + outward * .185f;
            var side = Vector3.Cross(Vector3.up, outward);
            a.Beam(face + Y(.44f) + side * .094f, face + Y(4.24f) + side * .094f, .016f, .016f, Grain);
        }

        static void Wainscot(TideArt a, Vector3 o, Vector3 outward, float x, float width)
        {
            for (int s = -1; s <= 1; s += 2)
            {
                WallBox(a, o, outward, x, .268f, 1.025f, width, .042f, Lacquer, s * .142f);
                WallBox(a, o, outward, x, .333f, .963f, width - .113f, .025f, Endgrain, s * .174f);
                WallBox(a, o, outward, x, .385f, .916f, width - .203f, .021f, Cedar, s * .195f);
                if (width < 1) continue;
                for (int j = -1; j <= 1; j++)
                    WallBox(a, o, outward, x + j * (width - .28f) / 3f, .421f, .877f, .026f,
                        .018f, Lacquer, s * .208f);
            }
        }

        static void Lattice(TideArt a, Vector3 wall, Vector3 outward, float offset, float half)
        {
            var axis = Vector3.Cross(Vector3.up, outward);
            var p = wall + axis * offset;
            void Frame(float x, float lo, float hi, float w, float depth, Color c, float d = 0)
                => WallBox(a, p, outward, x, lo, hi, w, depth, c, d);

            Frame(0, .987f, 1.103f, 2 * half + .22f, .489f, Endgrain);
            Frame(0, 1.099f, 1.144f, 2 * half + .18f, .442f, Grain);
            Frame(0, 3.427f, 3.57f, 2 * half + .17f, .434f, Lacquer);
            Frame(0, 3.516f, 3.585f, 2 * half + .26f, .471f, Cedar);
            for (int s = -1; s <= 1; s += 2)
            {
                Frame(s * (half - .045f), 1.11f, 3.53f, .112f, .361f, Lacquer);
                Frame(s * (half - .102f), 1.14f, 3.44f, .028f, .329f, Grain);
            }
            float cell = (2 * half - .198f) / 6;
            Vector3 At(float x, float y, float d = 0) => p + axis * x + Y(y) + outward * d;
            void Rail(float x, float y, float toX, float toY, float thick, Color c, bool key = false)
            {
                // Every end lands inside a perimeter or crossing stile, so
                // revealed edges have thickness and no invisible end caps.
                var l = At(x, y);
                var r = At(toX, toY);
                var edge = Vector3.Cross(outward, r - l).normalized * (thick * .5f);
                var depth = outward * (key ? .027f : .038f);
                a.Quad(l - edge + depth, r - edge + depth, r + edge + depth, l + edge + depth, c);
                a.Quad(l + edge - depth, r + edge - depth, r - edge - depth, l - edge - depth, c);
                if (key) return;
                a.Quad(l - edge - depth, r - edge - depth, r - edge + depth, l - edge + depth, Lacquer);
                a.Quad(l + edge + depth, r + edge + depth, r + edge - depth, l + edge - depth, Grain);
            }
            for (int k = -3; k <= 3; k++) Rail(k * cell, 1.116f, k * cell, 3.465f, .051f, Cedar);
            for (int k = 0; k < 3; k++)
            {
                float y = 1.52f + .766f * k;
                Rail(-3 * cell, y - .235f, 3 * cell, y - .235f, .033f, Cedar);
                Rail(-3 * cell, y + .235f, 3 * cell, y + .235f, .033f, Cedar);
            }
            for (int k = 0; k < 6; k++)
            {
                float x = (k - 2.5f) * cell;
                float halfCell = cell * .5f;
                Rail(x, 1.13f, x, 3.449f, .027f, Grain);
                for (int tier = 0; tier < 3; tier++)
                {
                    float y = 1.52f + .766f * tier;
                    float l = x - halfCell, r = x + halfCell;
                    if ((tier + k) % 2 != 0) continue;
                    float step = halfCell * .61f;
                    float level = k % 2 == 0 ? .111f : -.111f;
                    Rail(l, y + level, x - step, y + level, .029f, Grain, true);
                    Rail(x + step, y - level, r, y - level, .029f, Grain, true);
                    Rail(x - step, y + level, x - step, y - level, .029f, Grain, true);
                    Rail(x + step, y - level, x + step, y + level, .029f, Grain, true);
                    Rail(x - step, y - level, x + step, y - level, .028f, Cedar, true);
                }
            }
        }

        static void Frieze(TideArt a, Vector3 p, Vector3 outward)
        {
            Vector3 axis = Vector3.Cross(Vector3.up, outward);
            a.Beam(p - axis * 1.98f + Y(4.33f), p + axis * 1.98f + Y(4.33f), .099f, .065f, Bronze);
            a.Beam(p - axis * 1.98f + Y(3.966f), p + axis * 1.98f + Y(3.966f), .099f, .056f, Cedar);
            for (int s = -1; s <= 1; s += 2)
            for (int i = 0; i < 4; i++)
            {
                var c = p + axis * (s * (.488f + i * .401f)) + Y(4.143f);
                var w = axis * .17f;
                var h = Y(.118f);
                var lip = Y(.019f);
                var trim = axis * .019f;
                a.Quad(c - w - h, c + w - h, c + w - h + lip, c - w - h + lip, Lacquer);
                a.Quad(c - w + h - lip, c + w + h - lip, c + w + h, c - w + h, Cedar);
                a.Quad(c - w - h, c - w - h + trim, c - w + h + trim, c - w + h, Cedar);
                a.Quad(c + w - h - trim, c + w - h, c + w + h, c + w + h - trim, Lacquer);
                a.Quad(c - w * .68f, c - h * .47f, c + w * .68f, c + h * .47f, Bronze);
            }
            Medallion(a, p + Y(4.167f), outward, .172f);
        }

        static void Medallion(TideArt a, Vector3 p, Vector3 face, float r)
        {
            var horizontal = Vector3.Cross(Vector3.up, face);
            a.Rod(p, p + face * .053f, r, r, Endgrain, 10);
            a.Rod(p + face * .052f, p + face * .072f, .96f * r, .89f * r, Bronze, 10);
            var center = p + face * .074f;
            a.Rod(center - face * .006f, center, .773f * r, .773f * r, Lacquer, 10);
            float[] outlineX = { -.09f, -.29f, -.51f, -.66f, -.43f, -.50f, -.22f, 0f,
                .22f, .50f, .43f, .66f, .51f, .29f, .09f, .037f, -.037f };
            float[] outlineY = { -.38f, -.26f, -.30f, -.04f, -.08f, .27f, .15f, .69f,
                .15f, .27f, -.08f, -.04f, -.30f, -.26f, -.38f, -.66f, -.66f };
            Vector3 Point(int i) => center + horizontal * (r * outlineX[i]) + Y(r * outlineY[i]);
            for (int i = 0; i < outlineX.Length; i++)
                a.Tri(center, Point((i + 1) % outlineX.Length), Point(i), i < 8 ? Silk : Amber);
        }

        static float RoofY(float u) => 4.79f + 2.23f * Pow(1f - u, 1.58f) + .19f * Pow(u, 9f);

        static void Gable(TideArt a, Vector3 o, int s)
        {
            var normal = Vector3.forward * s;
            for (int j = 0; j < 24; j++)
            {
                float x = (j - 12) * WallX / 12, next = (j - 11) * WallX / 12;
                float y = RoofY(Abs(x) / RoofX) - .067f;
                float high = RoofY(Abs(next) / RoofX) - .067f;
                Vector3 p = o + Vector3.forward * (s * WallZ);
                var l = p + V(x * s, Top - .012f, 0);
                var r = p + V(next * s, Top - .012f, 0);
                var up = p + V(next * s, high, 0);
                var peak = p + V(x * s, y, 0);
                Color c = Color.Lerp(Lime, Stone, .13f + .29f * Tone(j * 3));
                a.Quad(l + normal * .128f, r + normal * .128f, up + normal * .128f, peak + normal * .128f, c);
                a.Quad(peak - normal * .131f, up - normal * .131f, r - normal * .131f, l - normal * .131f, c);
                if (j % 3 == 0)
                {
                    a.Beam(l + normal * .156f, peak + normal * .156f, .111f, .087f, Lacquer);
                    a.Beam(l - normal * .151f, peak - normal * .151f, .084f, .077f, Cedar);
                }
            }
            for (int face = -1; face <= 1; face += 2)
            {
                Vector3 at = o + normal * (WallZ + face * .22f);
                a.Beam(at + V(-4.56f, 4.72f, 0), at + V(4.56f, 4.72f, 0), .15f, .137f, Cedar);
                for (int x = -1; x <= 1; x += 2)
                {
                    a.Beam(at + V(x * 4.56f, 4.72f, 0), at + V(x * .25f, 6.79f, 0), .138f, .165f, Lacquer);
                    a.Beam(at + V(x * 2.40f, 4.72f, 0), at + V(x * .25f, 6.14f, 0), .109f, .102f, Grain);
                }
                Medallion(a, at + Y(5.81f), normal * face, .445f);
            }
        }

        static void RoofSide(TideArt a, Vector3 o, int s)
        {
            Vector3 At(float u, float z, float lift = 0) => o + V(s * RoofX * u, RoofY(u) + lift, z);
            // Closed boards and fascia beneath the overlapping clay pans.
            for (int j = 0; j < 12; j++)
            {
                float u = j / 12f, v = (j + 1) / 12f;
                var p = At(u, -s * RoofZ);
                var q = At(u, s * RoofZ);
                var r = At(v, s * RoofZ);
                var t = At(v, -s * RoofZ);
                Color wash = Color.Lerp(Endgrain, Lacquer, .27f + .56f * Tone(j));
                a.Quad(p, q, r, t, Slate);
                a.Quad(t - Y(.149f), r - Y(.149f), q - Y(.149f), p - Y(.149f), wash);
                a.Quad(p - Y(.149f), p, t, t - Y(.149f), Lacquer);
                a.Quad(q, q - Y(.149f), r - Y(.149f), r, Lacquer);
                for (int z = -1; z <= 1; z += 2)
                {
                    a.Beam(At(u, z * RoofZ, -.185f), At(v, z * RoofZ, -.185f), .093f, .21f, Endgrain);
                    var l = At(u, z * (RoofZ + .047f), -.169f);
                    var h = At(v, z * (RoofZ + .047f), -.169f);
                    if (z == s) a.Quad(l, h, h + Y(.023f), l + Y(.023f), Grain);
                    else a.Quad(h, l, l + Y(.023f), h + Y(.023f), Grain);
                }
            }
            a.Beam(At(1, -RoofZ, -.12f), At(1, RoofZ, -.12f), .08f, .195f, Cedar);
            a.Beam(At(1, -RoofZ, -.242f), At(1, RoofZ, -.242f), .091f, .076f, Endgrain);

            const int channels = 27, rows = 10;
            float pitch = 2 * RoofZ / channels;
            for (int col = 0; col < channels; col++)
            {
                float z = -RoofZ + (col + .5f) * pitch;
                for (int j = 0; j < rows; j++)
                {
                    float outer = 1f - j / (float)rows;
                    float inner = Max(0, 1f - (j + 1.11f) / rows);
                    float lift = j == 0 ? .02f : .041f;
                    Color glaze = Color.Lerp(Slate, Tile, .24f + .68f * Tone(39 * col + j));
                    if (s == -1 && (col < 4 || col >= channels - 4) && j > 1)
                        glaze = Color.Lerp(glaze, Frost, .17f + .34f * Tone(col * 23 + j * 7));
                    Vector3 Edge(float u, int t, float seam)
                    {
                        float angle = (t - 1f) * PI / 2;
                        float bump = .064f * Cos(angle);
                        return At(u, z + s * angle * (.49f * pitch / (PI * .5f)), .007f + bump + seam);
                    }
                    for (int k = 0; k < 2; k++)
                    {
                        var l = Edge(inner, k, 0);
                        var r = Edge(inner, k + 1, 0);
                        var q = Edge(outer, k + 1, lift);
                        var p = Edge(outer, k, lift);
                        Color glint = Color.Lerp(glaze, Tile, k == 1 ? .23f : .06f);
                        a.WashQuad(l, r, q, p, glaze, glint, glint, glaze);
                        a.Tri(p, q, At(outer, z, -.008f), Slate);
                    }
                }
                // The hollow ends of the alternating eave pans catch a narrow raised rim.
                var rim = At(1, z, .018f);
                Vector3 Mouth(int j, float r) => rim + V(.003f * s, r * Sin(j * PI / 5), s * r * Cos(j * PI / 5));
                for (int j = 0; j < 5; j++)
                    a.Quad(Mouth(j, .069f), Mouth(j + 1, .069f), Mouth(j + 1, .113f), Mouth(j, .113f), Tile);
                if (col % 2 == 0)
                    a.Beam(At(.868f, z, -.127f), At(.996f, z, -.225f), .117f, .151f, Lacquer);
            }

            // The same barrier layer stops the orbit camera. The stepped volumes sit within
            // the pitch where possible, leaving room above the main transverse beams.
            for (int j = 0; j < 3; j++)
            {
                float low = j * RoofX / 3, high = (j + 1) * RoofX / 3;
                float y = RoofY(high / RoofX) - .17f;
                a.Block(o + V(s * (high + low) * .5f, y + .28f, 0), V(high - low + .025f, .56f, 2 * RoofZ));
            }
        }

        static void RoofRidge(TideArt a, Vector3 o)
        {
            Vector3 top = o + Y(RoofY(0) + .037f);
            for (int i = 0; i < 16; i++)
            {
                float z = -RoofZ + 2 * RoofZ * i / 16;
                var from = top + V(0, 0, z);
                var to = top + V(0, 0, -RoofZ + 2 * RoofZ * (i + 1) / 16);
                a.Rod(from, to, .142f, .139f, Color.Lerp(Tile, Slate, Tone(i)), 7);
                a.Rod(to - V(0, 0, .043f), to, .144f, .145f, Slate, 6);
            }
            for (int s = -1; s <= 1; s += 2)
            {
                var anchor = top + V(0, .009f, s * 5.76f);
                Vector3 Curl(int i)
                {
                    float t = i / 7f;
                    return anchor + V(0, .46f * t * t, s * (.344f * Sin(1.51f * t)));
                }
                for (int i = 0; i < 7; i++)
                    a.Rod(Curl(i), Curl(i + 1), .154f - .017f * i, .14f - .018f * i, i < 4 ? Slate : Tile, 7);
                a.Ball(Curl(7) + Y(.027f), V(.044f, .065f, .042f), Bronze, 6);
            }
        }

        static void Ceiling(TideArt a, Vector3 o)
        {
            for (int j = -3; j <= 3; j++)
            {
                float z = j * 1.76f;
                a.Beam(o + V(-6.65f, 4.45f, z), o + V(6.65f, 4.45f, z), .31f, .279f, Lacquer);
                a.Beam(o + V(-6.58f, 4.594f, z), o + V(6.58f, 4.594f, z), .368f, .084f, Cedar);
                if (Abs(j) < 3) a.Block(o + V(0, 4.449f, z), V(13.30f, .279f, .31f));
                for (int s = -1; s <= 1; s += 2)
                {
                    Bracket(a, o + V(s * 6.57f, 3.91f, z), -s);
                    if (j % 2 == 0)
                    {
                        a.Beam(o + V(s * 6.47f, 4.72f, z), o + V(s * .28f, 6.64f, z), .112f, .179f, Endgrain);
                        a.Beam(o + V(s * 3.04f, 4.61f, z), o + V(s * .28f, 6.64f, z), .107f, .113f, Cedar);
                    }
                }
            }
            for (int j = -4; j <= 4; j++)
            {
                float x = 1.43f * j;
                float y = RoofY(Abs(x) / RoofX) - .289f;
                a.Beam(o + V(x, y, -WallZ), o + V(x, y, WallZ), .115f, .172f, Lacquer);
            }
            for (int j = -1; j <= 1; j++)
            for (int s = -1; s <= 1; s += 2)
                Lantern(a, o + V(s * 3.35f, 3.12f + Abs(j) * .075f, j * 3.52f), .80f,
                    1.21f - Abs(j) * .075f);
            Lantern(a, o + V(0, 3.58f, 0), .91f, .75f);
        }

        static void Bracket(TideArt a, Vector3 p, int toward)
        {
            float[] down = { .0f, .015f, .090f, .194f, .329f, .385f, .410f };
            float[] offset = { 0f, .16f, .36f, .65f, .82f, 1.06f, 1.20f };
            Vector3 At(int i, int side, bool top) => p + V(toward * offset[i], top ? .463f : down[i],
                side * (.175f - .008f * i));
            for (int j = 0; j < down.Length - 1; j++)
            {
                var l = At(j, toward, false);
                var r = At(j + 1, toward, false);
                var u = At(j + 1, toward, true);
                var t = At(j, toward, true);
                var lp = At(j, -toward, false);
                var rp = At(j + 1, -toward, false);
                var up = At(j + 1, -toward, true);
                var tp = At(j, -toward, true);
                a.WashQuad(l, r, u, t, Endgrain, Cedar, Lacquer, Cedar);
                a.WashQuad(rp, lp, tp, up, Cedar, Endgrain, Cedar, Lacquer);
                a.Quad(lp, rp, r, l, WoodShadow);
                a.Quad(t, u, up, tp, Lacquer);
                var relief = Vector3.forward * (toward * .004f);
                a.Quad(l + Y(.028f) + relief, r + Y(.028f) + relief,
                    r + Y(.047f) + relief, l + Y(.047f) + relief, Grain);
                a.Quad(rp + Y(.028f) - relief, lp + Y(.028f) - relief,
                    lp + Y(.047f) - relief, rp + Y(.047f) - relief, Grain);
                if (j == down.Length - 2) a.Quad(r, rp, up, u, Endgrain);
            }
            a.Box(p + V(toward * .24f, .468f, 0), V(.64f, .10f, .437f), Cedar);
        }

        // A single continuous profile makes the turned rim, shoulder and foot
        // legible under the project's vertex-lit paint without stacked caps.
        static void Lathe(TideArt a, Vector3 p, int sides, params (float r, float y, Color c)[] profile)
        {
            Vector3 At(int j, int k)
            {
                float angle = 2 * PI * k / sides;
                return p + V(profile[j].r * Cos(angle), profile[j].y, profile[j].r * Sin(angle));
            }
            for (int k = 0; k < sides; k++)
            {
                for (int j = 0; j < profile.Length - 1; j++)
                {
                    var lo = profile[j].c;
                    var hi = profile[j + 1].c;
                    a.WashQuad(At(j, k), At(j + 1, k), At(j + 1, k + 1), At(j, k + 1), lo, hi, hi, lo);
                }
                int last = profile.Length - 1;
                a.Tri(p + Y(profile[0].y), At(0, k), At(0, k + 1), profile[0].c);
                a.Tri(p + Y(profile[last].y), At(last, k + 1), At(last, k), profile[last].c);
            }
        }

        static void Lantern(TideArt a, Vector3 p, float scale, float hanger)
        {
            Vector3 At(float x, float y, float z) => p + V(x * scale, y * scale, z * scale);
            Vector3 Shaft(float y) => At(0, y, 0);
            a.Beam(Shaft(.649f), p + Y(hanger), .039f, .039f, Endgrain);
            int sides = scale > .85f ? 10 : 8;
            Lathe(a, p, sides, (.172f * scale, 0f, Endgrain), (.312f * scale, .055f * scale, Bronze),
                (.30f * scale, .087f * scale, Lacquer), (.329f * scale, .563f * scale, Pearl),
                (.286f * scale, .613f * scale, Bronze), (.187f * scale, .662f * scale, Endgrain));
            // The narrow rings and corner staves are real silhouettes in the light.
            Lathe(a, p, sides, (.316f * scale, .087f * scale, WoodShadow), (.315f * scale, .126f * scale, Bronze));
            Lathe(a, p, sides, (.336f * scale, .512f * scale, Bronze), (.331f * scale, .550f * scale, Endgrain));
            for (int k = 0; k < sides; k++)
            {
                float theta = 2 * PI * k / sides;
                Vector3 Ring(float radius, float y) => At(radius * Cos(theta), y, radius * Sin(theta));
                a.Beam(Ring(.308f, .12f), Ring(.335f, .54f), .024f * scale, .024f * scale, Lacquer);
                if (k % 2 == 0)
                {
                    float t = theta + PI / sides;
                    var dir = V(Cos(t), 0, Sin(t));
                    var aim = p + dir * (.311f * scale) + Y(.31f * scale);
                    var perp = Vector3.Cross(Vector3.up, dir) * (.061f * scale);
                    var high = Y(.082f * scale);
                    a.Quad(aim - perp, aim - high, aim + perp, aim + high, Bronze);
                }
            }
            a.Rod(Shaft(-.234f), Shaft(-.199f), .043f * scale, .031f * scale, Bronze, 6);
            a.Rod(Shaft(-.327f), Shaft(.022f), .034f * scale, .012f * scale, Plum, 6);
            a.Glow(Shaft(.366f), .49f * scale, C("ffc97a9a"));
        }

        static void Dining(TideArt a, Vector3 o)
        {
            for (int s = -1; s <= 1; s += 2)
            for (int row = -1; row <= 1; row++)
            {
                var p = o + V(3.35f * s, Floor, row * 3.57f);
                bool round = s == -1 && row == 0;
                Table(a, p, round, (s + row) % 2 == 0 ? Rose : Apricot);
                if (round)
                {
                    DrumStool(a, p + V(-.03f, 0, -1.23f));
                    DrumStool(a, p + V(.08f, 0, 1.23f));
                    Tea(a, p + V(-.21f, .835f, -.13f));
                    Bouquet(a, p + V(.468f, .837f, .302f), 5, true);
                    continue;
                }

                for (int z = -1; z <= 1; z += 2)
                    Chair(a, p + V(-s * .045f + .092f * z, 0, z * 1.09f), z > 0 ? 171f : 9f,
                        row == 0 ? Apricot : Plum);
                Chair(a, p + V(s * 1.409f, 0, .049f), -s * 90f, row == 0 ? Apricot : Plum);
                Bouquet(a, p + V(s * .13f, .837f, -.018f), (s + 2) * 7 + row * 2, false);
                for (int z = -1; z <= 1; z += 2)
                {
                    var setting = p + V(-s * .08f + .17f * z, .837f, .391f * z);
                    Plate(a, setting, z > 0 ? Porcelain : Celadon);
                    Cup(a, setting + V(.29f, 0, -.064f * z), Pearl);
                    a.Beam(setting + V(-.202f, .014f, -.08f), setting + V(-.226f, .021f, .122f), .018f, .012f, Endgrain);
                    a.Beam(setting + V(-.186f, .016f, -.081f), setting + V(-.191f, .024f, .123f), .013f, .012f, Bronze);
                }
            }
        }

        static void Table(TideArt a, Vector3 p, bool round, Color cloth)
        {
            const float top = .834f;
            float rx = round ? 1.018f : 1.045f;
            float rz = round ? 1.018f : .755f;
            if (round)
            {
                Lathe(a, p, 14, (.36f, .018f, Endgrain), (.44f, .062f, Lacquer), (.407f, .114f, Grain),
                    (.295f, .162f, Cedar), (.174f, .261f, Lacquer), (.155f, .557f, Lacquer),
                    (.227f, .634f, Grain), (.374f, .692f, Endgrain));
                Lathe(a, p, 24, (.906f, .701f, Endgrain), (.998f, .736f, Cedar), (1.010f, .76f, Grain),
                    (1.013f, .815f, Lacquer));
                for (int leg = 0; leg < 4; leg++)
                {
                    float angle = PI * leg / 2 + PI * .25f;
                    Vector3 d = V(Cos(angle), 0, Sin(angle));
                    Cabriole(a, p + d * .63f, -d, .707f);
                }
            }
            else
            {
                Edged(a, p + Y(.729f), V(1.99f, .17f, 1.423f), .17f, Cedar, Quaternion.identity);
                Edged(a, p + Y(.64f), V(1.77f, .13f, 1.18f), .105f, Lacquer, Quaternion.identity);
                for (int x = -1; x <= 1; x += 2)
                for (int z = -1; z <= 1; z += 2)
                    Cabriole(a, p + V(x * .766f, 0, z * .557f), V(-x * .8f, 0, -z * .6f), .655f);
            }

            Linen(a, p + Y(top), rx, rz, round, round ? Silk : cloth);
            a.Block(p + Y(.405f), V(rx * (round ? 1.69f : 1.82f), .81f, rz * (round ? 1.69f : 1.78f)));
            a.Walk(p + Y(top - .012f), V(rx * (round ? 1.385f : 1.66f), .024f, rz * (round ? 1.385f : 1.62f)),
                Quaternion.identity);
        }

        static void Cabriole(TideArt a, Vector3 p, Vector3 inwards, float height)
        {
            var ankle = p + inwards * .011f + Y(.102f);
            var knee = p - inwards * .058f + Y(height * .578f);
            var block = p + inwards * .097f + Y(height);
            Spoke(a, (p, .044f, Endgrain), (ankle, .049f, Lacquer),
                (knee, .074f, Cedar), (block, .088f, Lacquer));
        }

        static void Spoke(TideArt a, params (Vector3 p, float r, Color c)[] path)
        {
            Vector3 At(int row, int k) => path[row].p + path[row].r * V(Cos(k * PI / 3), 0, Sin(k * PI / 3));
            for (int j = 0; j < path.Length - 1; j++)
            for (int k = 0; k < 6; k++)
                a.WashQuad(At(j, k), At(j + 1, k), At(j + 1, k + 1), At(j, k + 1),
                    path[j].c, path[j + 1].c, path[j + 1].c, path[j].c);
        }

        static void Linen(TideArt a, Vector3 p, float rx, float rz, bool round, Color fabric)
        {
            const int sectors = 24;
            Color rib = round ? Bronze : Color.Lerp(fabric, Plum, .64f);
            Color satin = Color.Lerp(fabric, Pearl, .32f);
            float Shape(float n) => round ? n : Sign(n) * Pow(Abs(n), .56f);
            Vector3 At(int i, float r, float d)
            {
                float t = i * 2 * PI / sectors;
                float fold = Cos(t * (round ? 8f : 4f));
                float flounce = 1 + d * .201f + d * .216f * fold;
                return p + V(rx * r * flounce * Shape(Cos(t)),
                    -d * (1f + .103f * Sin(t * 8f)), rz * r * flounce * Shape(Sin(t)));
            }
            for (int i = 0; i < sectors; i++)
            {
                Color bright = Color.Lerp(fabric, satin, .32f + .47f * Tone(i + 12));
                Color shade = Color.Lerp(fabric, rib, .42f * Tone(i + 3));
                a.Tri(p + Y(.001f), At(i + 1, .89f, 0), At(i, .89f, 0), bright);
                a.WashQuad(At(i, 1.016f, .025f), At(i, .89f, 0), At(i + 1, .89f, 0), At(i + 1, 1.016f, .025f),
                    shade, satin, bright, fabric);
                a.WashQuad(At(i, .989f, .197f), At(i, 1.016f, .025f), At(i + 1, 1.016f, .025f),
                    At(i + 1, .989f, .197f), shade, satin, bright, fabric);
                a.WashQuad(At(i, .982f, .241f), At(i, .989f, .197f), At(i + 1, .989f, .197f),
                    At(i + 1, .982f, .241f), rib, satin, satin, rib);
                a.Quad(At(i + 1, .982f, .241f), At(i + 1, .989f, .197f), At(i, .989f, .197f),
                    At(i, .982f, .241f), shade);
                if (round)
                {
                    var knot = At(i, .982f, .238f);
                    a.Rod(knot, knot - Y(.065f + .014f * Tone(i)), .012f, .008f, i % 2 == 0 ? Amber : Bronze, 3);
                }
            }
        }

        static void Chair(TideArt a, Vector3 p, float yaw, Color cushion)
        {
            var turn = Quaternion.Euler(0, yaw, 0);
            Vector3 At(float x, float y, float z) => p + turn * V(x, y, z);
            a.Block(At(0, .439f, -.015f), V(.557f, .878f, .621f), yaw);
            Edged(a, At(0, .446f, .021f), V(.565f, .088f, .558f), .106f, Cedar, turn);
            Edged(a, At(0, .503f, .028f), V(.494f, .043f, .452f), .115f, cushion, turn);

            for (int s = -1; s <= 1; s += 2)
            {
                a.Beam(At(s * .225f, .011f, .239f), At(s * .192f, .455f, .188f), .066f, .073f, Lacquer);
                a.Beam(At(s * .238f, .011f, -.258f), At(s * .211f, .463f, -.189f), .074f, .072f, Endgrain);
                a.Beam(At(s * .211f, .434f, -.189f), At(s * .246f, .872f, -.275f), .057f, .055f, Cedar);
                a.Beam(At(s * .212f, .176f, -.216f), At(s * .214f, .172f, .203f), .039f, .041f, Cedar);
            }
            for (int row = 0; row < 2; row++)
            {
                float y = .687f + .139f * row;
                Vector3 Bow(int j)
                {
                    float x = (j - 1.5f) / 1.5f;
                    return At(.246f * x, y + .036f * x * x + row * .014f, -.273f + .05f * x * x);
                }
                for (int j = 0; j < 3; j++)
                    a.Beam(Bow(j), Bow(j + 1), .054f, row == 0 ? .053f : .073f, row == 0 ? Lacquer : Cedar);
            }
            a.Beam(At(-.106f, .494f, -.202f), At(-.084f, .681f, -.265f), .035f, .041f, Lacquer);
            a.Beam(At(.106f, .494f, -.202f), At(.084f, .681f, -.265f), .035f, .041f, Lacquer);
        }

        static void DrumStool(TideArt a, Vector3 p)
        {
            a.Block(p + Y(.25f), V(.566f, .5f, .566f));
            Lathe(a, p, 12, (.238f, .013f, WoodShadow), (.261f, .028f, Lacquer), (.255f, .056f, Grain),
                (.223f, .092f, Endgrain));
            Lathe(a, p, 12, (.222f, .411f, Endgrain), (.261f, .442f, Cedar), (.27f, .475f, Grain),
                (.254f, .498f, Lacquer));
            for (int lobe = 0; lobe < 6; lobe++)
            {
                float t = lobe * PI / 3;
                Vector3 At(float r, float y) => p + V(r * Cos(t), y, r * Sin(t));
                Spoke(a, (At(.211f, .067f), .035f, Endgrain), (At(.258f, .168f), .044f, Lacquer),
                    (At(.272f, .276f), .043f, Cedar), (At(.245f, .382f), .04f, Lacquer),
                    (At(.213f, .434f), .033f, Endgrain));
            }
        }

        static void Plate(TideArt a, Vector3 p, Color glaze)
        {
            Lathe(a, p, 8, (.094f, .005f, Bottle), (.158f, .037f, Porcelain),
                (.153f, .044f, Bronze), (.131f, .036f, glaze), (.061f, .021f, Pearl));
        }

        static void Cup(TideArt a, Vector3 p, Color glaze)
        {
            Lathe(a, p, 7, (.038f, .003f, Bottle), (.083f, .081f, glaze),
                (.084f, .088f, Porcelain), (.071f, .088f, Porcelain), (.052f, .041f, Bottle));
        }

        static void Tea(TideArt a, Vector3 p)
        {
            Lathe(a, p, 16, (.352f, .003f, Lacquer), (.428f, .026f, Endgrain), (.423f, .050f, Bronze),
                (.395f, .045f, Lacquer), (.362f, .031f, Cedar));
            var pot = p + V(-.095f, .036f, .012f);
            Lathe(a, pot, 12, (.102f, .0f, Bottle), (.138f, .021f, Celadon), (.179f, .067f, Celadon),
                (.189f, .126f, Bottle), (.179f, .199f, Celadon), (.128f, .233f, Porcelain),
                (.128f, .243f, Bronze), (.103f, .274f, Celadon), (.065f, .290f, Porcelain));
            a.Ball(pot + Y(.307f), V(.036f, .027f, .036f), Bottle, 6);
            a.Rod(pot + V(.134f, .084f, 0), pot + V(.271f, .182f, .042f), .063f, .036f, Celadon, 8);
            a.Rod(pot + V(.271f, .182f, .042f), pot + V(.31f, .238f, .051f), .036f, .023f, Bottle, 8);
            Vector3 Grip(int i)
            {
                float t = i * PI / 6;
                return pot + V(-.142f - .134f * Sin(t), .146f + .092f * Cos(t), 0);
            }
            for (int i = 0; i < 6; i++) a.Rod(Grip(i), Grip(i + 1), .021f, .021f, Bottle, 6);
            Cup(a, p + V(.216f, .031f, -.149f), Porcelain);
            Cup(a, p + V(.008f, .031f, .262f), Celadon);
        }

        static void Bouquet(TideArt a, Vector3 p, int seed, bool broad)
        {
            var glaze = broad ? Plum : seed % 2 == 0 ? Bottle : Celadon;
            float width = broad ? 1.25f : 1f;
            Lathe(a, p, 9, (.069f * width, .002f, Bottle), (.097f * width, .04f, glaze),
                (.106f * width, .113f, Color.Lerp(glaze, Porcelain, .32f)), (.086f * width, .195f, glaze),
                (.048f * width, .23f, Bottle), (.058f * width, .289f, glaze),
                (.061f * width, .299f, Porcelain), (.045f * width, .299f, Bottle), (.035f * width, .245f, Bottle));
            for (int j = 0; j < 5; j++)
            {
                float t = seed * 1.734f + j * 2.399963f;
                var d = V(Cos(t), 0, Sin(t));
                float reach = (.12f + .138f * Tone(seed + j)) * width;
                var root = p + Y(.262f) + d * .024f;
                var elbow = root + d * (reach * .34f) + Y(.177f);
                var bud = root + d * reach + Y(.255f + .135f * Tone(seed + 2 * j));
                a.Rod(root, elbow, .008f, .007f, Stem, 4);
                a.Rod(elbow, bud, .007f, .004f, Leaf, 4);
                Leaflet(a, elbow, d, .129f, .036f);
                if (j % 2 == 0) Leaflet(a, Vector3.Lerp(elbow, bud, .55f), -d, .087f, .029f);
                Blossom(a, bud, t, j % 3 == 0 ? Pearl : broad ? Apricot : j % 2 == 0 ? Rose : Plum);
            }
        }

        static void Leaflet(TideArt a, Vector3 p, Vector3 along, float length, float width)
        {
            var wing = Vector3.Cross(along, Vector3.up) * width;
            var tip = p + along * length + Y(.044f);
            var mid = Vector3.Lerp(p, tip, .54f);
            var rib = mid + Y(.019f);
            a.Tri(p, mid + wing, rib, Stem);
            a.Tri(p, rib, mid - wing, Leaf);
            a.Tri(rib, mid + wing, tip, Stem);
            a.Tri(rib, tip, mid - wing, Leaf);
            a.Quad(p, mid - wing, tip, mid + wing, Stem);
        }

        static void Blossom(TideArt a, Vector3 p, float turn, Color dye)
        {
            for (int j = 0; j < 5; j++)
            {
                float angle = turn + j * 2 * PI / 5;
                var d = V(Cos(angle), 0, Sin(angle));
                var w = Vector3.Cross(Vector3.up, d) * .021f;
                var elbow = p + d * .037f + Y(.013f);
                var tip = p + d * .061f + Y(.022f);
                a.WashQuad(p, elbow - w, tip, elbow + w, Apricot, dye, Color.Lerp(dye, Pearl, .37f), dye);
            }
            a.Rod(p, p + Y(.025f), .016f, .013f, Amber, 5);
        }

        static void WindowSeat(TideArt a, Vector3 o)
        {
            var p = o + V(-6.066f, Floor, 0);
            var turn = Quaternion.Euler(0, 90, 0);
            Vector3 At(float x, float y, float z) => p + turn * V(x, y, z);
            a.Block(At(0, .498f, -.004f), V(2.87f, .996f, .770f), 90);
            Edged(a, At(0, .106f, 0), V(2.77f, .185f, .708f), .068f, Endgrain, turn);
            Edged(a, At(0, .364f, .005f), V(2.83f, .328f, .708f), .063f, Lacquer, turn);
            Edged(a, At(0, .697f, -.258f), V(2.81f, .59f, .132f), .052f, Cedar, turn);
            Edged(a, At(0, .524f, .016f), V(2.9f, .094f, .757f), .056f, Grain, turn);
            a.Joinery(At(0, .618f, .016f), V(2.74f, .125f, .701f), .105f, Plum, turn);
            for (int j = -2; j <= 2; j++)
            {
                var q = At(j * .52f, .33f, .366f);
                a.Box(q, V(.028f, .172f, .465f), Endgrain);
                var lip = q + Vector3.right * .019f;
                var w = Vector3.forward * -.158f;
                var h = Y(.046f);
                a.Quad(lip - w, lip - h, lip + w, lip + h, Bronze);
            }
            for (int s = -1; s <= 1; s += 2)
            {
                a.Joinery(At(s * .877f, .761f, -.05f), V(.52f, .192f, .293f), .108f,
                    s < 0 ? Silk : Apricot, Quaternion.Euler(14, 85 + 9 * s, 0));
                a.Rod(At(s * 1.297f, .598f, -.233f), At(s * 1.297f, .623f, .224f), .070f, .066f, Lacquer, 9);
            }

            var rail = o + V(-6.461f, 3.607f, 0);
            a.Rod(rail - Vector3.forward * 1.405f, rail + Vector3.forward * 1.405f, .035f, .035f, Bronze, 8);
            for (int s = -1; s <= 1; s += 2)
            {
                a.Ball(rail + Vector3.forward * (1.431f * s), V(.054f, .059f, .063f), Endgrain, 8);
                Curtain(a, rail, s);
            }
        }

        static void Curtain(TideArt a, Vector3 rail, int s)
        {
            const int across = 8, down = 8;
            Vector3 At(float u, float t)
            {
                float pinch = Exp(-30f * (t - .676f) * (t - .676f));
                float width = .716f - .544f * pinch - .06f * t;
                float fold = Cos(u * 8 * PI + .39f * Sin(t * PI));
                float bulge = .046f * fold * (1f - .67f * pinch) + .061f * Sin(t * PI);
                return rail + V(.076f + bulge, -.048f - 2.431f * t + .021f * fold * t,
                    s * (1.292f - width * u + .063f * Sin(t * PI)));
            }
            for (int u = 0; u < across; u++)
            for (int t = 0; t < down; t++)
            {
                float lo = u / (float)across, hi = (u + 1f) / across;
                float y = t / (float)down, next = (t + 1f) / down;
                var p = At(lo, y);
                var q = At(hi, y);
                var r = At(hi, next);
                var v = At(lo, next);
                Color Shade(float x) => Color.Lerp(t == down - 1 ? Bronze : Silk, Pearl,
                    .33f + .25f * Cos(x * 8 * PI));
                a.WashQuad(p, q, r, v, Shade(lo), Shade(hi), Shade(hi), Shade(lo));
                a.WashQuad(v, r, q, p, Shade(lo), Shade(hi), Shade(hi), Shade(lo));
            }
            for (int u = 0; u < across; u++)
            {
                var q = At(u / (float)across, .678f) + Vector3.right * .016f;
                var p = At((u + 1f) / across, .678f) + Vector3.right * .016f;
                a.Rod(q, p, .012f, .012f, Plum, 5);
            }
            var knot = At(.72f, .676f) + Vector3.right * .03f;
            a.Ball(knot, V(.033f, .036f, .047f), Bronze, 6);
            a.Rod(knot, knot + V(.036f, -.151f, s * .023f), .014f, .018f, Plum, 5);
        }

        static void Cupboard(TideArt a, Vector3 p, int facing, bool pale)
        {
            float yaw = facing * 90;
            var turn = Quaternion.Euler(0, yaw, 0);
            Vector3 At(float x, float y, float z) => p + turn * V(x, y, z);
            a.Block(At(0, 1.219f, 0), V(1.13f, 2.438f, .55f), yaw);
            a.Box(At(0, 1.227f, -.225f), V(.069f, 2.374f, 1.04f), WoodShadow);
            Edged(a, At(0, .099f, 0), V(1.101f, .15f, .539f), .048f, Endgrain, turn);
            a.Joinery(At(0, 2.373f, 0), V(1.12f, .125f, .541f), .062f, Cedar, turn);
            Edged(a, At(0, 2.438f, 0), V(1.117f, .035f, .539f), .049f, Grain, turn);
            for (int s = -1; s <= 1; s += 2)
            {
                a.Box(At(s * .481f, 1.227f, 0), V(.483f, 2.323f, .079f), Lacquer);
                a.Beam(At(s * .475f, .766f, .247f), At(s * .475f, 2.307f, .247f), .034f, .045f, Grain);
                Edged(a, At(s * .235f, .424f, .045f), V(.46f, .534f, .405f), .052f, Lacquer, turn);
                a.Box(At(s * .235f, .424f, .253f), V(.026f, .402f, .357f), Endgrain);
                a.Box(At(s * .235f, .424f, .267f), V(.022f, .343f, .298f), Cedar);
                a.Rod(At(s * .082f, .445f, .248f), At(s * .082f, .445f, .305f), .031f, .022f, Bronze, 6);
            }
            for (int row = 0; row < 3; row++)
            {
                float y = .693f + row * .553f;
                Edged(a, At(0, y, -.006f), V(.983f, .063f, .47f), .041f, Cedar, turn);
                a.Beam(At(-.47f, y + .014f, .238f), At(.47f, y + .014f, .238f), .019f, .022f, Bronze);
                for (int j = -1; j <= 1; j += 2)
                {
                    float scale = (.63f + .33f * Tone(row * 1 + j * facing * 7)) * (j < 0 ? 1f : .91f);
                    Color c = row == 1 ? (pale ? Plum : Porcelain) : j < 0 ? Celadon : Bottle;
                    GlazedJar(a, At(j * .235f, y + .0315f, j * .036f), scale, c, facing * Vector3.right);
                }
            }
        }

        static void GlazedJar(TideArt a, Vector3 p, float scale, Color glaze, Vector3 outward)
        {
            var reflected = Color.Lerp(glaze, Pearl, .23f);
            Lathe(a, p, 8, (.099f * scale, .003f, Bottle),
                (.175f * scale, .148f * scale, reflected), (.163f * scale, .232f * scale, glaze),
                (.102f * scale, .306f * scale, reflected), (.065f * scale, .401f * scale, glaze),
                (.083f * scale, .424f * scale, Bronze), (.052f * scale, .372f * scale, Bottle));
            var right = Vector3.Cross(Vector3.up, outward);
            var front = p + outward * (.161f * scale) + Y(.179f * scale);
            var w = right * (.038f * scale);
            var h = Y(.065f * scale);
            a.WashQuad(front - w, front - h, front + w, front + h, Porcelain, Bronze, Silk, Pearl);
        }
    }
}
