using System;
using UnityEngine;

namespace Milk.Tide
{
    internal static class WisteriaGate
    {
        internal static void Build(TideArt a, Vector3 o) => new Gate(a, o).Build();

        sealed class Gate
        {
            static readonly Vector3 R = Vector3.right;
            static readonly Vector3 U = Vector3.up;
            static readonly Vector3 F = Vector3.forward;

            static readonly Color Mortar = TideArt.C("806464");
            static readonly Color Stone = TideArt.C("B88D78");
            static readonly Color Chalk = TideArt.C("D7B89B");
            static readonly Color Sand = TideArt.C("E4C2A5");
            static readonly Color Slate = TideArt.C("786A78");
            static readonly Color Plaster = TideArt.C("BA8071");
            static readonly Color Brick = TideArt.C("A6625A");
            static readonly Color Wood = TideArt.C("6C4944");
            static readonly Color DarkWood = TideArt.C("483743");
            static readonly Color Honey = TideArt.C("AC7661");
            static readonly Color Brass = TideArt.C("CF9A61");
            static readonly Color Enamel = TideArt.C("447D85");
            static readonly Color Ink = TideArt.C("342D43");
            static readonly Color DeepGreen = TideArt.C("435F4B");
            static readonly Color Green = TideArt.C("638651");
            static readonly Color LeafGold = TideArt.C("9CA764");
            static readonly Color Lavender = TideArt.C("9A79D0");
            static readonly Color Violet = TideArt.C("7256B6");
            static readonly Color Iris = TideArt.C("666AC2");
            static readonly Color Lilac = TideArt.C("CEA6DD");
            static readonly Color Petal = TideArt.C("E3C4EA");

            const float FirstArch = -5.80f;
            const float StoneArch = 3.55f;

            readonly TideArt a;
            readonly Vector3 o;

            public Gate(TideArt art, Vector3 origin)
            {
                a = art;
                o = origin;
            }

            public void Build()
            {
                Cobblestones();
                Porch();
                StoneVault();
                for (int side = -1; side <= 1; side += 2)
                {
                    Houses(side);
                    Plants(side);
                }
                Bell();
            }

            Vector3 P(float x, float y, float z) => o + new Vector3(x, y, z);

            static float Variation(int index) => .5f + .5f * Mathf.Sin(29.17f * index + .81f);

            static Color Mix(Color low, Color high, int index) => Color.Lerp(low, high, Variation(index));

            void Box(float x, float y, float z, float w, float h, float d, Color color)
                => a.Box(P(x, y, z), new Vector3(w, h, d), color);

            void Block(float x, float y, float z, float w, float h, float d)
                => a.Block(P(x, y, z), new Vector3(w, h, d));

            void Side(Vector3 p, Vector3 q, Vector3 r, Vector3 s, Vector3 normal, Color color)
            {
                if (Vector3.Dot(Vector3.Cross(q - p, r - p), normal) > 0)
                    a.Quad(p, q, r, s, color);
                else
                    a.Quad(p, s, r, q, color);
            }

            void FaceBox(Vector3 center, Vector3 normal, float width, float height, float depth, Color color)
                => a.Cube(center, new Vector3(width, height, depth), Quaternion.LookRotation(normal), color);

            void Cobblestones()
            {
                // The host's continuous y=0 surface remains the walk collider.
                for (int row = 0; row < 18; row++)
                {
                    float z0 = -8.22f + .91f * row;
                    float z1 = z0 + .878f;
                    for (int col = 0; col < 7; col++)
                    {
                        int key = row * 11 + col;
                        float x0 = -2.88f + .82f * col + ((row & 1) == 0 ? -.11f : .11f);
                        float x1 = x0 + .789f;
                        float corner = .043f * Variation(key + 866);
                        float y = .019f + .0025f * Variation(key);
                        bool light = row < 3 || row > 14;
                        Color high = Mix(light ? Stone : Slate, light ? Sand : Chalk, key);
                        Color low = Color.Lerp(high, Mortar, .25f);
                        a.WashQuad(P(x0 + corner, y, z0), P(x0, y, z1 - corner),
                            P(x1 - corner, y, z1), P(x1, y, z0 + corner), low, high, high, low);
                    }
                }

                for (int side = -1; side <= 1; side += 2)
                {
                    for (int row = 0; row < 19; row++)
                    {
                        float z = -7.92f + row * .88f;
                        Paving(side * 2.99f, .027f, z, .16f, .852f, Mix(Slate, Stone, row + side));
                    }
                    for (int row = 0; row < 4; row++)
                    for (int col = 0; col < 6; col++)
                    {
                        float z = (row < 2 ? -7.83f : 6.08f) + (row % 2) * .92f;
                        float x = side * (3.50f + col * .69f);
                        Paving(x, .024f, z, .653f, .884f, Mix(Stone, Chalk, 78 + row * 5 + col));
                    }
                }

                // The inset repeats the shape cast into the hanging bell.
                for (int i = 0; i < 12; i++)
                {
                    float t = i * Mathf.PI / 6;
                    float end = t + Mathf.PI / 6;
                    Vector3 p = P(0, .030f, -3.07f);
                    Vector3 d = R * Mathf.Cos(t) + F * Mathf.Sin(t);
                    Vector3 e = R * Mathf.Cos(end) + F * Mathf.Sin(end);
                    a.Quad(p + d * .57f, p + e * .57f, p + e * .73f, p + d * .73f,
                        i % 3 == 0 ? Chalk : Enamel);
                    a.Tri(p, p + e * .48f, p + d * .48f, i % 3 == 0 ? Brass : Slate);
                }
            }

            void Paving(float x, float y, float z, float width, float depth, Color color)
            {
                Vector3 p = P(x, y, z);
                Vector3 dx = R * (.5f * width);
                Vector3 dz = F * (.5f * depth);
                a.Quad(p - dx - dz, p - dx + dz, p + dx + dz, p + dx - dz, color);
            }

            Vector3 ArchPoint(float angle, float rx, float ry, float spring, float z)
                => P(rx * Mathf.Cos(angle), spring + ry * Mathf.Sin(angle), z);

            void ArchSlice(float begin, float end, float rx, float ry, float ox, float oy,
                float spring, float near, float far, Color color, bool ends)
            {
                Vector3 a0 = ArchPoint(begin, rx, ry, spring, near);
                Vector3 a1 = ArchPoint(end, rx, ry, spring, near);
                Vector3 b0 = ArchPoint(begin, ox, oy, spring, near);
                Vector3 b1 = ArchPoint(end, ox, oy, spring, near);
                Vector3 depth = F * (far - near);
                Color edge = Color.Lerp(color, DarkWood, .26f);
                a.Quad(a0, a1, b1, b0, color);
                a.Quad(b0 + depth, b1 + depth, a1 + depth, a0 + depth, color);
                a.Quad(a0, a0 + depth, a1 + depth, a1, edge);
                a.Quad(b0, b1, b1 + depth, b0 + depth, color);
                if (!ends) return;
                a.Quad(a0, b0, b0 + depth, a0 + depth, edge);
                a.Quad(b1, a1, a1 + depth, b1 + depth, edge);
            }

            void Arch(float rx, float ry, float ox, float oy, float spring, float near, float far,
                int chords, Color color, bool joints = false)
            {
                float step = Mathf.PI / chords;
                float gap = joints ? .0026f : 0;
                for (int i = 0; i < chords; i++)
                {
                    Color seam = Color.Lerp(color, Chalk, joints ? .18f * Variation(i + 79) : 0);
                    ArchSlice(i * step + gap, (i + 1) * step - gap, rx, ry, ox, oy,
                        spring, near, far, seam, joints);
                }
            }

            void Spandrel(float rx, float ry, float spring, float top, float z, Vector3 normal,
                int chords, Color low, Color high)
            {
                for (int i = 0; i < chords; i++)
                {
                    Vector3 p = ArchPoint(Mathf.PI * i / chords, rx, ry, spring, z);
                    Vector3 q = ArchPoint(Mathf.PI * (i + 1) / chords, rx, ry, spring, z);
                    Vector3 r = q + U * (top - (q.y - o.y));
                    Vector3 s = p + U * (top - (p.y - o.y));
                    Side(p, q, r, s, normal, Mix(low, high, 226 + i));
                }
            }

            void Porch()
            {
                const float near = FirstArch - .36f;
                const float far = -1.16f;
                const float spring = 3.38f;
                for (int i = 0; i < 3; i++)
                {
                    float z = i == 0 ? FirstArch : i == 1 ? -3.47f : far;
                    float thickness = i == 1 ? .20f : .34f;
                    Arch(2.52f, 2.29f, 2.87f, 2.57f, spring, z - thickness, z + thickness, 20, Wood);
                    for (int rim = 0; rim < 2; rim++)
                    {
                        float face = z + (rim == 0 ? -thickness : thickness);
                        Arch(2.49f, 2.245f, 2.57f, 2.335f, spring, face - .023f, face + .023f, 20, Honey);
                        if (i == 0)
                            Arch(2.65f, 2.40f, 2.70f, 2.458f, spring, face - .027f, face + .027f, 20, DarkWood);
                    }
                }

                for (int side = -1; side <= 1; side += 2)
                {
                    float x = side * 2.75f;
                    for (int i = 0; i < 2; i++)
                    {
                        float z = i == 0 ? FirstArch : far;
                        Box(x, 1.78f, z, .45f, 3.56f, .56f, Wood);
                        Box(x, .17f, z, .59f, .34f, .70f, Slate);
                        Box(x, 3.22f, z, .56f, .20f, .69f, Honey);
                        Block(x, 1.79f, z, .54f, 3.58f, .64f);
                        for (int g = 0; g < 3; g++)
                        {
                            float u = side * (-.15f + .14f * g);
                            a.CityTrim(P(x + u, .45f, z - .283f), P(x + u * .79f, 3.10f, z - .283f),
                                -F, .026f, .008f, g == 1 ? Honey : DarkWood);
                            a.CityTrim(P(x - side * .228f, .47f, z + .09f * (g - 1)),
                                P(x - side * .228f, 2.83f, z + .099f * (g - 1)), -side * R,
                                .019f, .008f, Mix(DarkWood, Honey, g + 7));
                        }
                    }

                    a.Beam(P(x, 3.47f, near), P(x, 3.47f, far + .32f), .30f, .29f, Honey);
                    a.Beam(P(x, 3.69f, near + .08f), P(x, 3.69f, far + .15f), .23f, .16f, DarkWood);
                    CurvedBracket(P(x, 2.43f, FirstArch + .08f), F, .79f, Wood);
                    CurvedBracket(P(x, 2.43f, far - .08f), -F, .79f, Wood);

                    // Long boards follow the dark ceiling's barrel instead of a flat lid.
                    for (int board = 0; board < 11; board++)
                    {
                        float b0 = Mathf.PI * board / 22;
                        float b1 = Mathf.PI * (board + 1) / 22 - .008f;
                        if (side < 0)
                        {
                            b0 = Mathf.PI - b0;
                            b1 = Mathf.PI - b1;
                        }
                        Vector3 p = ArchPoint(b0, 2.66f, 2.44f, spring, near + .15f);
                        Vector3 q = ArchPoint(b1, 2.66f, 2.44f, spring, near + .15f);
                        Vector3 along = F * (far - near - .15f);
                        Vector3 n = (o + U * spring + F * near) - p;
                        Side(p, q, q + along, p + along, n, Mix(DarkWood, Wood, board * 6 + side));
                    }
                }

                // Sloped copper cap, narrow standing seams and ridge flashing.
                for (int side = -1; side <= 1; side += 2)
                {
                    float x = side * 3.15f;
                    Side(P(0, 6.39f, near - .18f), P(x, 4.72f, near - .18f),
                        P(x, 4.72f, far + .29f), P(0, 6.39f, far + .29f), U, Slate);
                    Side(P(0, 6.30f, near - .18f), P(x, 4.63f, near - .18f),
                        P(x, 4.63f, far + .29f), P(0, 6.30f, far + .29f), -U, DarkWood);
                    for (int i = 0; i < 12; i++)
                    {
                        float z = near - .12f + i * .47f;
                        a.Beam(P(0, 6.41f, z), P(x, 4.74f, z), .042f, .043f, Mix(Slate, Enamel, i + 22));
                    }
                    a.Beam(P(x, 4.68f, near - .2f), P(x, 4.68f, far + .30f), .13f, .17f, DarkWood);
                }
                a.Beam(P(0, 6.43f, near - .24f), P(0, 6.43f, far + .33f), .16f, .13f, Enamel);
                a.Beam(P(0, 5.59f, near + .04f), P(0, 5.59f, far + .34f), .19f, .21f, Wood);

                for (int face = -1; face <= 1; face += 2)
                {
                    float z = face < 0 ? near - .02f : far + .34f;
                    var crest = P(0, 5.83f, z);
                    a.CityBloom(crest - face * F * .012f, face * F, .238f, Brass, .37f, true);
                    for (int side = -1; side <= 1; side += 2)
                    {
                        Side(P(0, 6.32f, z), P(2.75f * side, 4.86f, z),
                            P(2.49f * side, 4.68f, z), P(0, 6.20f, z), face * F, Wood);
                        LoftCarving(z, face, side);
                    }
                }
            }

            void LoftCarving(float z, int face, int side)
            {
                Vector3 normal = face * F;
                for (int k = 0; k < 4; k++)
                {
                    float t = .28f + k * .24f;
                    Vector3 p = P(side * (2.66f * Mathf.Sin(t)), 3.38f + 2.48f * Mathf.Cos(t), z);
                    var along = new Vector3(side * Mathf.Cos(t), -Mathf.Sin(t), 0);
                    var up = new Vector3(side * Mathf.Sin(t), Mathf.Cos(t), 0);
                    Carving(p, along, up, normal, .19f, .092f, k + side);
                }
            }

            void StoneVault()
            {
                const float near = 1.94f;
                const float far = 5.13f;
                const float spring = 3.38f;
                const float top = 7.17f;
                Arch(2.83f, 2.53f, 3.52f, 3.12f, spring, near + .08f, far - .08f, 24, Mortar);
                for (int course = 0; course < 5; course++)
                {
                    float z = Mathf.Lerp(near, far, course / 4f);
                    // The two faces have large voussoirs; thinner transverse ribs line the vault.
                    bool end = course == 0 || course == 4;
                    float rx = end ? 2.76f : 2.785f;
                    float ry = end ? 2.48f : 2.485f;
                    float depth = end ? .148f : .067f;
                    Arch(rx, ry, end ? 3.55f : 2.85f, end ? 3.16f : 2.58f, spring,
                        z - depth, z + depth, end ? 23 : 20, end ? Stone : Slate, true);
                    if (end)
                    {
                        Arch(2.79f, 2.505f, 2.89f, 2.59f, spring, z - .178f, z + .178f, 23, Slate);
                        Arch(3.32f, 2.99f, 3.56f, 3.185f, spring, z - .18f, z + .18f, 23, Chalk);
                    }
                }

                Box(0, 7.08f, StoneArch, 9.62f, .22f, 3.68f, Mortar);
                Box(0, 7.26f, StoneArch, 9.78f, .14f, 3.85f, Chalk);
                Box(0, 7.38f, StoneArch, 9.91f, .106f, 3.96f, Slate);
                for (int side = -1; side <= 1; side += 2)
                {
                    Box(side * 3.78f, 3.48f, StoneArch, 2.12f, 6.97f, 3.16f, Mortar);
                    Box(side * 3.82f, .195f, StoneArch, 2.31f, .39f, 3.44f, Slate);
                    Box(side * 3.82f, .475f, StoneArch, 2.26f, .17f, 3.36f, Stone);
                    Box(side * 3.82f, spring - .05f, StoneArch, 2.31f, .22f, 3.44f, Chalk);
                    Box(side * 3.82f, spring - .215f, StoneArch, 2.25f, .11f, 3.35f, Slate);
                    Block(side * 3.78f, 1.78f, StoneArch, 2.27f, 3.56f, 3.31f);
                    a.Block(P(side * 3.78f, 5.26f, StoneArch), new Vector3(2.12f, 3.55f, 3.14f));
                    Stonework(P(side * 2.708f, .54f, StoneArch), -side * R, 3.14f, 2.65f, 4, 5, side * 8);
                    Stonework(P(side * 4.847f, .54f, StoneArch), side * R, 3.14f, 6.46f, 4, 9, side * 9);
                }

                for (int end = -1; end <= 1; end += 2)
                {
                    float z = end < 0 ? near - .072f : far + .072f;
                    Spandrel(3.51f, 3.13f, spring, top, z, end * F, 24, Mortar, Stone);
                    for (int side = -1; side <= 1; side += 2)
                    {
                        Stonework(P(side * 3.79f, .55f, z + end * .028f), end * F, 2.08f, 2.60f,
                            3, 5, side * 7 + end);
                        Stonework(P(side * 4.21f, 3.70f, z + end * .029f), end * F, 1.15f, 3.27f,
                            2, 6, side * 19 + end);
                        for (int row = 0; row < 4; row++)
                        {
                            float y = 3.86f + row * .70f;
                            float dy = (y - spring) / 3.13f;
                            float inner = 3.52f * Mathf.Sqrt(1 - dy * dy) + .085f;
                            if (inner < 3.54f)
                            {
                                var from = P(side * inner, y, z + end * .013f);
                                var to = P(side * 3.67f, y, z + end * .013f);
                                a.CityTrim(from, to, end * F, .024f, .009f, Mortar);
                            }
                        }
                    }
                    Stonework(P(0, 6.61f, z + end * .034f), end * F, 9.59f, .36f, 12, 1, 151 + end);
                    Keystamp(P(0, 6.35f, z + end * .129f), end * F);
                }

                // Return seams at the transverse vault crown remain visible from either entrance.
                for (int row = 1; row <= 3; row++)
                for (int side = -1; side <= 1; side += 2)
                {
                    float angle = Mathf.PI * (.09f + row * .104f);
                    if (side < 0) angle = Mathf.PI - angle;
                    Vector3 p = ArchPoint(angle, 2.812f, 2.506f, spring, near + .18f);
                    Vector3 q = p + (far - near - .36f) * F;
                    a.Beam(p, q, .026f, .035f, Mortar);
                }
            }

            void Stonework(Vector3 sill, Vector3 normal, float width, float height, int columns, int rows, int seed)
            {
                Vector3 along = Vector3.Cross(normal, U);
                float dy = height / rows;
                float dx = width / columns;
                for (int row = 0; row < rows; row++)
                for (int col = -1; col < columns; col++)
                {
                    float offset = (row % 2 == 0 ? .17f : .59f) * dx;
                    float x0 = Mathf.Max(0, col * dx + offset) + .009f;
                    float x1 = Mathf.Min(width, (col + 1) * dx + offset) - .009f;
                    if (x1 <= x0) continue;
                    int key = seed + row * 31 + col;
                    float y = (row + .5f) * dy;
                    Vector3 p = sill + along * (.5f * (x0 + x1) - width * .5f) + y * U;
                    Color tone = Mix(Stone, Chalk, key);
                    float thickness = .019f + .017f * Variation(key + 175);
                    var across = .5f * (x1 - x0) * along;
                    var up = .5f * (dy - .025f) * U;
                    var at = p + normal * thickness;
                    var support = normal * .17f;
                    Color low = Color.Lerp(tone, Mortar, .28f);
                    a.WashQuad(at - across - up, at - across + up, at + across + up,
                        at + across - up, low, tone, Color.Lerp(tone, Sand, .18f), low);
                    Side(at - across + up, at + across + up, at + across + up - support,
                        at - across + up - support, U, tone);
                    Side(at + across - up, at + across + up, at + across + up - support,
                        at + across - up - support, along, low);
                    if ((row + col) % 3 == 0 && x1 - x0 > .22f)
                    {
                        var lip = at + U * (.5f * dy - .055f);
                        a.CityTrim(lip - along * ((x1 - x0) * .35f), lip + along * ((x1 - x0) * .36f),
                            normal, .024f, .007f, Color.Lerp(tone, Sand, .48f));
                    }
                }
            }

            void Keystamp(Vector3 p, Vector3 normal)
            {
                FaceBox(p, normal, .38f, .49f, .102f, Slate);
                FaceBox(p + normal * .059f, normal, .325f, .427f, .033f, Wood);
                a.CityBloom(p + normal * .083f, normal, .177f, Brass, .43f, true);
            }

            void Houses(int side)
            {
                Color walls = side < 0 ? Plaster : Color.Lerp(Plaster, Chalk, .33f);
                const float x = 5.83f;
                const float width = 3.28f;
                HouseMass(side, x, width, -2.50f, 8.21f, 5.74f, walls);
                HouseMass(side, x, width, 4.78f, 5.65f, 5.99f, Color.Lerp(walls, Stone, .37f));
                Roof(side, x, width, -2.50f, 8.40f, 5.77f, 1.18f);
                Roof(side, x, width, 4.78f, 5.88f, 6.02f, 1.17f);

                float inner = side * (x - .5f * width - .025f);
                float outer = side * (x + .5f * width + .016f);
                Vector3 inward = -side * R;
                for (int j = 0; j < 3; j++)
                {
                    float z = -5.62f + j * 1.82f;
                    Window(P(inner, 3.80f, z), inward, .93f, 1.40f, j + side);
                    Window(P(outer, 3.18f, z - .10f), side * R, 1.09f, 1.66f, j + 27);
                    if (j != 1) Window(P(outer, .91f, z - .10f), side * R, .83f, 1.48f, j + 17);
                }
                for (int end = -1; end <= 1; end += 2)
                {
                    float z = end < 0 ? -6.628f : 7.624f;
                    for (int i = 0; i < 2; i++)
                        Window(P(side * (x + .73f * (2 * i - 1)), 3.48f, z), end * F, .93f, 1.57f,
                            i + side + 28);
                    Window(P(side * x, .70f, z), end * F, 1.41f, 2.07f, end + 40);
                    Box(side * x, 2.93f, z + end * .02f, 3.21f, .12f, .27f, Stone);
                }
                Window(P(inner, .42f, -4.81f), inward, 1.17f, 2.17f, 41 + side);
                Window(P(inner, .82f, 6.31f), inward, 1.02f, 1.72f, 23 + side);
                Window(P(inner, 3.39f, 6.32f), inward, 1.11f, 1.56f, 24 + side);

                float z0 = side < 0 ? -6.37f : -6.04f;
                float z1 = side < 0 ? -2.15f : -4.13f;
                LongBalcony(side, 2.93f, z0, z1);
                StreetBalcony(side, 1.94f, -1);
                StreetBalcony(side, 5.16f, 1);
            }

            void HouseMass(int side, float x, float width, float z, float depth, float height, Color color)
            {
                Box(side * x, .5f * height, z, width, height, depth, color);
                Block(side * x, .5f * height, z, width, height, depth);
                Box(side * x, .29f, z, width + .14f, .58f, depth + .12f, Mortar);
                Box(side * x, .59f, z, width + .18f, .13f, depth + .14f, Stone);
                Box(side * x, height - .16f, z, width + .22f, .25f, depth + .19f, Chalk);
                for (int i = -1; i <= 1; i += 2)
                {
                    Vector3 n = R * side * i;
                    Vector3 p = P(side * (x + .5f * width * i) + n.x * .079f, .02f, z);
                    for (int j = -1; j <= 1; j += 2)
                    {
                        var edge = p + j * (.5f * depth - .075f) * F;
                        for (int row = 0; row < 7; row++)
                            FaceBox(edge + U * (.81f + row * .63f), n, .18f + .16f * (row % 2),
                                .27f, .13f, Mix(Stone, Chalk, row + side));
                    }
                }
            }

            void Roof(int side, float x, float width, float z, float depth, float eave, float rise)
            {
                float mid = side * x;
                float rim = .5f * width + .16f;
                float z0 = z - depth * .5f;
                float z1 = z + depth * .5f;
                Vector3 Ridge(float at) => P(mid, eave + rise, at);
                for (int slope = -1; slope <= 1; slope += 2)
                {
                    float end = mid + slope * rim;
                    Vector3 Edge(float at) => P(end, eave, at);
                    Side(Ridge(z0), Edge(z0), Edge(z1), Ridge(z1), U, Brick);
                    Side(Ridge(z0) - U * .089f, Edge(z0) - U * .089f,
                        Edge(z1) - U * .089f, Ridge(z1) - U * .089f, -U, Wood);
                    a.Beam(Edge(z0), Edge(z1), .12f, .15f, DarkWood);
                    int columns = Mathf.CeilToInt(depth / .53f);
                    for (int row = 0; row < 5; row++)
                    for (int i = 0; i < columns; i++)
                    {
                        float t0 = (row + .045f) / 5;
                        float t1 = (row + .974f) / 5;
                        float zi = z0 + depth * i / columns + .01f;
                        float zj = z0 + depth * (i + 1) / columns - .015f;
                        var shift = U * (.023f + .025f * Variation(i + 32 * row));
                        var p = Vector3.Lerp(Ridge(zi), Edge(zi), t0) + shift;
                        var q = Vector3.Lerp(Ridge(zj), Edge(zj), t0) + shift;
                        var r = Vector3.Lerp(Ridge(zj), Edge(zj), t1) + shift;
                        var s = Vector3.Lerp(Ridge(zi), Edge(zi), t1) + shift;
                        Color tint = Mix(Brick, side < 0 ? Stone : Plaster, i + 21 * row + side);
                        Color rimTone = Color.Lerp(tint, Brick, .25f);
                        if (slope > 0) a.WashQuad(p, q, r, s, tint, tint, rimTone, rimTone);
                        else a.WashQuad(p, s, r, q, tint, rimTone, rimTone, tint);
                    }
                }

                a.Beam(Ridge(z0 - .04f) + U * .022f, Ridge(z1 + .04f) + U * .022f, .155f, .14f, Slate);
                for (int end = -1; end <= 1; end += 2)
                {
                    float zz = end < 0 ? z0 : z1;
                    Vector3 p = P(mid - rim, eave - .06f, zz);
                    Vector3 q = P(mid + rim, eave - .06f, zz);
                    if (end < 0) a.Tri(p, Ridge(zz), q, Plaster);
                    else a.Tri(q, Ridge(zz), p, Plaster);
                    a.Beam(p, Ridge(zz), .114f, .125f, Wood);
                    a.Beam(q, Ridge(zz), .114f, .125f, Wood);
                }
            }

            void Window(Vector3 p, Vector3 normal, float width, float height, int seed)
            {
                Vector3 along = Vector3.Cross(normal, U);
                float radius = .50f * width;
                float curved = .46f * width;
                float stem = height - curved;
                var spring = p + stem * U;
                a.CityGlass(p - radius * along, width * along, stem, normal, Ink,
                    Color.Lerp(Ink, Enamel, .31f), Color.Lerp(Ink, Enamel, .63f));

                Vector3 previous = spring + along * radius;
                for (int i = 1; i <= 8; i++)
                {
                    float t = Mathf.PI * i / 8;
                    Vector3 next = spring + along * (radius * Mathf.Cos(t)) + U * (curved * Mathf.Sin(t));
                    a.Tri(spring, next, previous, Mix(Ink, Enamel, seed + i));
                    a.CityTrim(previous, next, normal, .132f, .061f, Chalk);
                    if (height > 1.75f && (i == 1 || i == 4 || i == 5 || i == 8))
                        a.CityTrim(previous + .018f * normal, next + .018f * normal, normal, .038f, .061f, Honey);
                    previous = next;
                }

                for (int s = -1; s <= 1; s += 2)
                {
                    var jamb = p + s * radius * along;
                    a.CityTrim(jamb, jamb + stem * U, normal, .136f, .067f, Chalk);
                    if (height > 1.75f)
                        a.CityTrim(jamb + normal * .019f, jamb + stem * U + normal * .019f,
                            normal, .045f, .063f, Wood);
                }
                var mullion = p + normal * .015f;
                a.CityTrim(mullion, mullion + (height - .03f) * U, normal, .050f, .025f, Honey);
                a.CityTrim(mullion - along * radius + stem * U, mullion + along * radius + stem * U,
                    normal, .045f, .033f, Wood);
                FaceBox(p - .055f * U + .051f * normal, normal, width + .23f, .14f, .225f, Slate);
                FaceBox(p + .037f * normal, normal, width + .25f, .055f, .193f, Chalk);
            }

            void LongBalcony(int side, float height, float z0, float z1)
            {
                float inside = side * 3.22f;
                float outside = side * 4.45f;
                Vector3 p = P(inside, height, z0);
                Vector3 q = P(inside, height, z1);
                Vector3 r = P(outside, height, z1);
                Vector3 s = P(outside, height, z0);
                Box(.5f * (inside + outside), height - .14f, .5f * (z0 + z1), 1.27f, .27f, z1 - z0 + .16f, Wood);
                Railing(p, q, -side * R, side < 0 ? 6 : 3);
                Railing(q, r, F, 2);
                Railing(s, p, -F, 2);
                for (int i = 0; i < 3; i++)
                {
                    float z = Mathf.Lerp(z0 + .12f, z1 - .12f, i / 2f);
                    CurvedBracket(P(outside, height - 1.06f, z), -side * R, .97f, Wood);
                }
            }

            void StreetBalcony(int side, float rootZ, int direction)
            {
                const float floor = 3.55f;
                float frontZ = rootZ + 1.06f * direction;
                float x0 = side * 2.59f;
                float x1 = side * 4.40f;
                float centerX = .5f * (x0 + x1);
                var front = direction * F;
                Box(centerX, floor - .126f, (rootZ + frontZ) * .5f, 1.90f, .24f, 1.23f, Wood);
                Box(centerX, floor - .247f, (rootZ + frontZ) * .5f, 1.81f, .086f, 1.17f, DarkWood);
                Railing(P(x0, floor, frontZ), P(x1, floor, frontZ), front, 3);
                Railing(P(x0, floor, rootZ), P(x0, floor, frontZ), -side * R, 2);
                for (int j = 0; j < 2; j++)
                {
                    float x = Mathf.Lerp(x0, x1, .12f + .72f * j);
                    CurvedBracket(P(x, floor - .97f, rootZ), front, .84f, Wood);
                    Box(x, 4.42f, frontZ, .114f, 1.82f, .125f, Honey);
                }
                a.Beam(P(x0 - side * .046f, 5.33f, frontZ) + front * .08f,
                    P(x1 + side * .04f, 5.33f, frontZ) + front * .08f, .21f, .14f, Honey);
                var back = P(centerX, 5.44f, rootZ - direction * .08f);
                Vector3 edge = R * side * .993f;
                var lip = P(centerX, 5.36f, frontZ + direction * .15f);
                Side(back - edge, back + edge, lip + edge, lip - edge, U, Slate);
                Side(back - edge - .076f * U, back + edge - .076f * U,
                    lip + edge - .076f * U, lip - edge - .076f * U, -U, DarkWood);
                for (int j = 0; j < 4; j++)
                {
                    Vector3 at = 2 * edge * (j / 3f - .5f);
                    a.Beam(back + at + .023f * U, lip + at + .025f * U, .035f, .036f, Enamel);
                }
                a.Beam(back - edge - .042f * U, lip - edge - .042f * U, .083f, .12f, Wood);
                a.Beam(back + edge - .042f * U, lip + edge - .042f * U, .083f, .12f, Wood);
            }

            void Railing(Vector3 start, Vector3 end, Vector3 normal, int count)
            {
                Vector3 along = (end - start).normalized;
                float half = (end - start).magnitude / count;
                a.Beam(start + U * .12f, end + U * .12f, .157f, .131f, Wood);
                a.Beam(start + U * .95f, end + U * .95f, .190f, .138f, Honey);
                a.Beam(start + U * .856f, end + U * .856f, .143f, .085f, DarkWood);
                for (int i = 0; i <= count; i++)
                {
                    var post = Vector3.Lerp(start, end, i / (float)count);
                    a.Box(post + U * .48f, new Vector3(.136f, .96f, .136f), Wood);
                    if (i == count) continue;
                    var center = post + along * (.5f * half) + U * .49f + normal * .01f;
                    Carving(center, along, U, normal, .292f, Mathf.Min(.216f, .40f * half), 81 + i);
                }
            }

            void Carving(Vector3 p, Vector3 along, Vector3 up, Vector3 normal,
                float height, float width, int seed)
            {
                for (int side = -1; side <= 1; side += 2)
                {
                    Vector3 Point(float t)
                    {
                        float curl = t * (1.28f * Mathf.PI);
                        return p + side * up * (height * (1 - t * .93f))
                            + side * along * (Mathf.Sin(curl) * width * (1 - t * .29f));
                    }
                    for (int i = 0; i < 4; i++)
                        a.CityTrim(Point(i / 4f), Point((i + 1) / 4f), normal, .047f, .044f,
                            Mix(Wood, Honey, i + seed + side));
                }
                float flare = Mathf.Min(.043f, width * .50f);
                Vector3 field = p + normal * .042f;
                Vector3 crown = field + normal * .020f;
                Side(field - up * .059f, field - along * flare, field + up * .070f, crown, normal, Honey);
                Side(field + up * .070f, field + along * flare, field - up * .059f, crown, normal, Brass);
            }

            void CurvedBracket(Vector3 root, Vector3 direction, float reach, Color color)
            {
                Vector3 Curve(float t) => root + reach * (direction * (t * t) + U * (1.02f * t - .28f * t * t));
                Tube(Curve, 5, 4, .096f, .065f, color);
                a.Beam(root + U * (.74f * reach), Curve(1), .135f, .095f, Honey);
            }

            static Vector3 Bezier(Vector3 p, Vector3 q, Vector3 r, Vector3 s, float t)
            {
                float v = 1 - t;
                return p * (v * v * v) + q * (3 * v * v * t) + r * (3 * v * t * t) + s * (t * t * t);
            }

            void Tube(Func<float, Vector3> path, int segments, int sides, float radius, float taper, Color color)
            {
                Vector3 center = path(0);
                Vector3 axis = (path(.014f) - center).normalized;
                Vector3 right = Vector3.Cross(axis, Mathf.Abs(Vector3.Dot(axis, F)) < .90f ? F : R).normalized;
                Vector3 rim = Vector3.Cross(axis, right);
                float r = radius;
                for (int j = 1; j <= segments; j++)
                {
                    float t = j / (float)segments;
                    Vector3 next = path(t);
                    Vector3 tangent = (path(Mathf.Min(1, t + .013f)) - path(t - .013f)).normalized;
                    Vector3 nextRight = (right - tangent * Vector3.Dot(right, tangent)).normalized;
                    Vector3 nextRim = Vector3.Cross(tangent, nextRight);
                    float nextRadius = Mathf.Lerp(radius, taper, t);
                    for (int i = 0; i < sides; i++)
                    {
                        float b = 2 * Mathf.PI * i / sides;
                        float c = 2 * Mathf.PI * (i + 1) / sides;
                        Vector3 p = center + r * (right * Mathf.Cos(b) + rim * Mathf.Sin(b));
                        Vector3 q = center + r * (right * Mathf.Cos(c) + rim * Mathf.Sin(c));
                        Vector3 s = next + nextRadius * (nextRight * Mathf.Cos(b) + nextRim * Mathf.Sin(b));
                        Vector3 k = next + nextRadius * (nextRight * Mathf.Cos(c) + nextRim * Mathf.Sin(c));
                        a.Quad(p, q, k, s, color);
                    }
                    center = next;
                    right = nextRight;
                    rim = nextRim;
                    r = nextRadius;
                }
            }

            void Plants(int side)
            {
                PorchVines(side);
                HangingBower(side);
                StoneVines(side, -1);
                StoneVines(side, 1);
                Planter(P(side * 3.50f, 0, -7.27f), .88f, side + 66, true);
                Planter(P(side * 4.44f, 0, -7.18f), .54f, side + 81, false);
                Planter(P(side * 3.75f, 0, 6.11f), .77f, side + 18, true);
                Planter(P(side * 4.73f, 0, 7.54f), .64f, side + 71, false);
            }

            // Drooping racemes are carried on a bowed vine, fixed to the
            // same timber as the chime. Keep the central sightline clear.
            void HangingBower(int side)
            {
                Vector3 Tendril(float t) => P(side * (2.62f + .285f * Mathf.Sin(9.7f*t+.3f*side)),
                    3.47f + .186f * Mathf.Sin(12.566f*t) + .56f*t,
                    -7.09f + 6.81f*t);
                Tube(Tendril,21,5,.062f,.025f,DarkWood);
                for(int j=0;j<9;++j){
                    float t=(j+.41f)/9;
                    var root=Tendril(t);
                    var end=root-.16f*U-side*R*(.34f+.50f*Variation(47+side-j));
                    a.Rod(root,end,.035f,.019f,DeepGreen,5);
                    Branch(root,(end-root+.41f*U-.58f*F).normalized,.77f+.21f*Variation(j),90+j);
                    Branch(end,(-side*R+.21f*U+.63f*F).normalized,.57f+.16f*Variation(j+2),31+j);
                    float len=.81f+.54f*Variation(11+j*3+side);
                    Raceme(end,len,.224f+.057f*Variation(j+2),j*.91f,j%2==0?Lavender:Iris,5);
                    if(j%3==1)Raceme(root-.13f*U,.68f,.168f,.57f*j,Lilac,4);
                }
                var q=P(side*2.904f,2.50f,-3.12f);
                for(int j=0;j<5;j++){
                    float z=(j-2)*.33f;
                    var start=q+F*z+U*(.07f*j+.095f*Mathf.Sin(4*j));
                    var anchor=start+side*R*.36f;
                    a.Rod(anchor,start,.052f,.025f,Wood,6);
                    Branch(start,(-R*side+.31f*U+F*.55f).normalized,.49f,21+j);
                    if(j!=2)Raceme(start,.37f+.17f*Variation(12+j),.112f+.03f*Variation(j+1),j,Lilac,4);
                }
            }
            void PorchVines(int side)
            {
                Vector3 Stem(float t) => Bezier(P(side * 3.61f, .47f, -7.21f), P(side * 3.73f, 1.54f, -6.83f),
                    P(side * 2.38f, 2.76f, -6.46f), P(side * 2.80f, 3.66f, -5.98f), t)
                    + .145f * R * Mathf.Sin(t * 11.3f) * Mathf.Sin(t * Mathf.PI);
                Tube(Stem, 15, 6, .105f, .061f, DarkWood);
                Tube(t => Stem(t) + .096f * (R * Mathf.Sin(t * 15) + F * Mathf.Cos(t * 15)),
                    11, 5, .053f, .018f, Honey);
                for (int j = 0; j < 6; j++)
                {
                    float t = .18f + .132f * j;
                    var p = Stem(t);
                    Branch(p, (-F + (j % 2 == 0 ? -side : side) * .36f * R + .63f * U).normalized,
                        .55f + .16f * Variation(j + side), j + 151);
                    if (j == 1 || j == 3)
                        a.CityBloom(p - .12f * F + .13f * side * R, -F, .15f, Lavender, j, true);
                }

                Vector3 Eave(float t) => P(side * (2.90f + .17f * Mathf.Sin(9 * t)),
                    3.90f + .21f * Mathf.Sin(t * 10.5f) + .31f * t, -6.19f + 5.37f * t);
                Tube(Eave, 15, 6, .081f, .033f, DarkWood);
                Tube(t => Eave(t) + .082f * (R * Mathf.Cos(21.5f * t) + U * Mathf.Sin(21.5f * t)),
                    12, 5, .041f, .017f, Honey);

                for (int j = 0; j < 7; j++)
                {
                    float t = .08f + j * .14f;
                    var p = Eave(t);
                    var dir = (-side * .65f * R + .28f * U + (j % 2 == 0 ? -.83f : .85f) * F).normalized;
                    Branch(p, dir, .65f + .11f * Variation(j + side), j + side + 44);
                    if (j == 0 || j == 2 || j == 4 || j == 6)
                        Raceme(p - .21f * side * R, .97f + .48f * Variation(j + side),
                            .198f + .084f * Variation(44 + j), .39f * (j + side), j % 4 == 2 ? Iris : Violet, 5);
                }

                Vector3 Lintel(float t) => Bezier(Eave(1), P(side * 2.38f, 5.12f, -.78f),
                    P(side * 1.62f, 5.85f, -.69f), P(side * .51f, 5.77f, -.79f), t)
                    + U * (.10f * Mathf.Sin(t * 10.1f));
                Tube(Lintel, 13, 6, .065f, .021f, Wood);
                for (int j = 0; j < 4; j++)
                {
                    var p = Lintel(.19f + j * .22f);
                    Branch(p, (-side * R + .15f * U + .46f * F).normalized, .46f, j + 55);
                    if (j == 1)
                        Raceme(p - .07f * F, .70f, .160f, side + 2, Lavender, 5);
                }

                // A small trailing stem exposes the pierced balcony rails between flowers.
                var rail = P(side * 3.26f, 3.93f, side < 0 ? -4.40f : -5.05f);
                Branch(rail, (F - .37f * side * R + .29f * U).normalized, .58f, 8 + side);
                Raceme(rail, .59f, .133f, 14 + side, Iris, 4);
            }

            void StoneVines(int side, int end)
            {
                float z = end < 0 ? 1.59f : 5.46f;
                Vector3 Runner(float t) => Bezier(P(side * 4.10f, .37f, z - end * .30f),
                    P(side * 2.74f, 3.79f, z + end * .18f), P(side * 4.39f, 5.65f, z - end * .04f),
                    P(side * 1.38f, 6.58f, z), t)
                    + .17f * R * Mathf.Sin(t * 12.7f) * Mathf.Sin(t * Mathf.PI);
                Tube(Runner, 18, 6, .111f, .028f, Wood);
                Tube(t => Runner(t) + .076f * (R * Mathf.Sin(18 * t) + F * Mathf.Cos(18 * t)),
                    12, 5, .051f, .018f, DeepGreen);

                for (int j = 0; j < 7; j++)
                {
                    var p = Runner(.10f + j * .138f);
                    float sway = j % 2 == 0 ? .44f : -.49f;
                    var spread = (side * sway * R + end * .82f * F + U * (.31f - .11f * (j % 3))).normalized;
                    Branch(p, spread, .64f + .15f * Variation(j + end + side), 90 + j * 2 + side);
                    if (j == 2 || j == 3 || j == 6)
                    {
                        float rotation = .87f * (j + end + side);
                        Raceme(p + spread * .16f, j == 6 ? .66f : .95f + .16f * Variation(j + side),
                            .15f + .044f * Variation(j), rotation, j == 3 ? Lavender : Iris, 5);
                    }
                }

                Vector3 Crook(float t) => Bezier(Runner(.56f), P(side * 3.31f, 4.49f, z + end * .35f),
                    P(side * 3.77f, 4.30f, z + end * .81f), P(side * 2.84f, 3.93f, z + end * .98f), t);
                Tube(Crook, 9, 5, .060f, .021f, Green);
                var tip = Crook(.86f);
                Branch(tip, (end * F + side * .41f * R + .35f * U).normalized, .56f, 59 + side);
                if (end < 0) Raceme(tip, .71f, .177f, 6 + side, Violet, 4);
            }

            void Branch(Vector3 p, Vector3 dir, float length, int seed)
            {
                Vector3 side = Vector3.Cross(dir, Mathf.Abs(dir.y) > .88f ? F : U).normalized;
                Vector3 rise = Vector3.Cross(side, dir);
                Vector3 Path(float t) => p + length * (dir * t + rise * (.18f * t * (1 - t)));
                a.Rod(p, Path(1), .024f, .004f, DeepGreen, 4);
                for (int j = 0; j < 5; j++)
                {
                    float t = .22f + .17f * j;
                    float span = length * (.40f - .20f * t);
                    var root = Path(t);
                    float sign = j % 2 == 0 ? 1 : -1;
                    Vector3 axis = (side * sign + .57f * dir + rise * (.11f + .27f * Variation(seed + j))).normalized;
                    Vector3 width = Vector3.Cross(rise, axis).normalized * (.31f * span);
                    a.CityLeaf(root, root + axis * span, width, rise * (.17f * span),
                        Mix(DeepGreen, j % 3 == 0 ? LeafGold : Green, seed + j), j < 2);
                }
            }

            void Raceme(Vector3 root, float length, float breadth, float phase, Color tint, int rows)
            {
                Vector3 Spine(float t) => root + length * (-U * t + .097f * R * t * Mathf.Sin(phase + 5 * t)
                    + .073f * F * t * Mathf.Cos(phase + 4.2f * t));
                Tube(Spine, 5, 3, .026f, .006f, DeepGreen);
                for (int row = 0; row < rows; row++)
                {
                    float t = (row + .57f) / rows;
                    float band = 1 - .72f * t;
                    int blooms = row < 2 ? 3 : row == rows - 1 ? 1 : 2;
                    Vector3 at = Spine(t);
                    for (int i = 0; i < blooms; i++)
                    {
                        float angle = phase + row * 1.52f + i * (2 * Mathf.PI / blooms);
                        Vector3 dir = R * Mathf.Cos(angle) + F * Mathf.Sin(angle);
                        float offset = band * breadth * (1 + .18f * Variation(i + row * 3));
                        Vector3 cup = at + offset * dir - length * (.064f + .02f * i) * U;
                        if (row == 0) a.Rod(at, cup, .010f, .006f, DeepGreen, 3);
                        Vector3 facing = (dir - (.28f + .64f * t) * U).normalized;
                        Color petal = Color.Lerp(tint, i % 2 == 0 ? Lilac : Lavender, .14f + .57f * t);
                        float open = breadth * (1.105f - .583f * t);
                        a.CityBloom(cup, facing, open, petal, angle, row == 0 && i == 0);
                    }
                }
                a.CityBloom(Spine(1) - .014f * U, -U, breadth * .21f, Petal, phase, false);
            }

            void Planter(Vector3 root, float size, int seed, bool collides)
            {
                Vector3 H(float y) => root + y * size * U;
                a.Rod(H(0), H(.56f), .27f * size, .49f * size, Brick, 9);
                a.Rod(H(.56f), H(.65f), .50f * size, .50f * size, Stone, 9);
                a.Rod(H(.65f), H(.667f), .43f * size, .43f * size, Ink, 8);
                if (collides)
                    a.Block(H(.32f), new Vector3(.99f, .65f, .99f) * size);

                for (int j = 0; j < 6; j++)
                {
                    float angle = j * 2.40f + seed * .62f;
                    Vector3 outwards = R * Mathf.Cos(angle) + F * Mathf.Sin(angle);
                    Vector3 axis = (outwards + (.49f + .68f * Variation(j + seed)) * U).normalized;
                    Vector3 p = H(.64f) + outwards * (.13f * size);
                    float stem = (.55f + .33f * Variation(j + seed + 27)) * size;
                    if (j % 2 == 0) Branch(p, axis, stem, seed + j);
                    else a.Rod(p, p + stem * axis, .024f, .012f, Green, 4);
                    a.CityBloom(p + axis * stem, (.69f * U + outwards).normalized,
                        size * (.138f + .073f * Variation(j * 2 + seed)),
                        Mix(Violet, j % 2 == 0 ? Iris : Lilac, j + seed), angle, j % 3 == 0);
                }
            }

            void Bell()
            {
                const float z = -3.10f;
                Vector3 p = P(2.82f, 1.46f, z);
                Vector3 post = P(3.33f, 0, z);
                Box(3.33f, .14f, z, .48f, .28f, .52f, Slate);
                Box(3.33f, .98f, z, .19f, 1.75f, .20f, Wood);
                Box(3.33f, 1.86f, z, .27f, .17f, .28f, Honey);
                Block(3.33f, .94f, z, .47f, 1.88f, .51f);
                CurvedBracket(post + 1.49f * U, -R, .56f, Wood);
                a.Beam(post + 1.89f * U, p + .43f * U, .116f, .092f, Honey);
                a.Rod(p + .41f * U, p + .22f * U, .022f, .019f, Brass, 6);

                const int sides = 12;
                Vector3 Ring(int i, float h, float r)
                {
                    float angle = i * (2 * Mathf.PI / sides);
                    return p + h * U + r * (R * Mathf.Cos(angle) - F * Mathf.Sin(angle));
                }
                void Band(float h, float r, float y, float s, Color color)
                {
                    for (int i = 0; i < sides; i++)
                        a.Quad(Ring(i, h, r), Ring(i + 1, h, r), Ring(i + 1, y, s), Ring(i, y, s), color);
                }
                Band(-.12f, .163f, -.091f, .164f, Brass);
                Band(-.091f, .164f, -.059f, .147f, Honey);
                Band(-.059f, .147f, .024f, .112f, Brass);
                Band(.024f, .112f, .164f, .083f, Enamel);
                Band(.164f, .083f, .214f, .047f, Brass);
                Band(-.104f, .138f, -.12f, .163f, Slate);
                Band(-.023f, .097f, -.104f, .138f, Ink);
                a.Rod(p + .011f * U, p - .157f * U, .012f, .012f, Honey, 5);
                a.Ball(p - .137f * U, new Vector3(.035f, .035f, .035f), Brass, 5);
                for (int face = -1; face <= 1; face += 2)
                {
                    var icon = post + U * 1.04f + .107f * face * F;
                    a.CityBloom(icon, face * F, .078f, Brass, .27f, true);
                }
            }
        }
    }
}
