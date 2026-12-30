using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideArt
    {
        // The whole hearth is a single renderer. As with other art cells,
        // the lease owns its GPU assets and destroys them with the zone.
        internal void HearthFire(Vector3 origin, Vector3 outward, Vector3 scale)
        {
            if (finished) throw new InvalidOperationException("The zone is already built.");
            if (!owner.hearthMaterial)
            {
                var shader = Resources.Load<Shader>("ArtKit/HearthFlame");
                if (!shader) throw new InvalidOperationException("Missing ArtKit/HearthFlame");
                owner.hearthMaterial = new Material(shader) { name = "Tide hearth" };
                owner.hearthMaterial.SetVector("_Air", new Vector4(layout.fogStart,
                    1 / Max(1f, layout.fogEnd - layout.fogStart), 0, 0));
                Own(owner.hearthMaterial);
            }
            if (!owner.hearthMesh)
            {
                owner.hearthMesh = HearthFlame.MakeMesh();
                Own(owner.hearthMesh);
            }

            var rotation = Quaternion.LookRotation(-outward, Vector3.up);
            HearthFlame.Charcoal(this, origin, rotation, scale);
            var child = Child("Tide hearth");
            child.transform.localPosition = origin;
            child.transform.localRotation = rotation;
            child.transform.localScale = scale;
            child.AddComponent<MeshFilter>().sharedMesh = owner.hearthMesh;
            var renderer = child.AddComponent<MeshRenderer>();
            renderer.sharedMaterial = owner.hearthMaterial;
            renderer.shadowCastingMode = ShadowCastingMode.Off;
            renderer.receiveShadows = false;
            renderer.lightProbeUsage = LightProbeUsage.Off;
            renderer.reflectionProbeUsage = ReflectionProbeUsage.Off;
            renderer.motionVectorGenerationMode = MotionVectorGenerationMode.ForceNoMotion;
        }
    }

    internal static class HearthFlame
    {
        const float Tau = 2 * PI;
        const int CoalCount = 11, SparkCount = 9;
        static readonly Color Charred = TideArt.C("35232a"), Fired = TideArt.C("6f302c");

        // Spread across two broken rows. Each cap shares the position and size
        // of its charcoal underneath it, and glows brightest near the top.
        static void Coal(int i, out Vector3 center, out Vector3 radii)
        {
            center = new Vector3((i % 6 - 2.5f) * .163f + .046f * Sin(i * 5.2f),
                .014f + .026f * Grain(i, .71f), (i < 6 ? -.16f : .12f) + .105f * Cos(i * 2.78f));
            radii = new Vector3(.068f + .062f * Grain(i, .22f),
                .035f + .035f * Grain(i, .81f), .115f + .125f * Grain(i, .4f));
        }

        internal static void Charcoal(TideArt art, Vector3 origin, Quaternion rotation, Vector3 scale)
        {
            bool side = Abs((rotation * Vector3.forward).x) > .5f;
            for (int i = 0; i < CoalCount; i++)
            {
                Coal(i, out var center, out var radii);
                var position = origin + rotation * Vector3.Scale(center, scale);
                var size = Vector3.Scale(radii, scale);
                if (side) size = new Vector3(size.z, size.y, size.x);
                art.Ball(position, size, Color.Lerp(Charred, Fired, .63f * Grain(i, .2f)), 6);
            }
        }

        static float Grain(int i, float phase) => Repeat(i * .618034f + phase, 1f);

        internal static Mesh MakeMesh()
        {
            var mesh = new Shape();
            // Rear tongues form the taller crown. Short glints in front
            // emerge from the char bed and leave gaps for the logs and grate.
            mesh.Tongue(new Vector3(-.31f,-.007f,.12f), .66f, .156f,.215f,  .46f,.73f, false);
            mesh.Tongue(new Vector3(-.15f, .028f,.16f), .87f, .183f,.255f, 1.28f,.79f, true);
            mesh.Tongue(new Vector3( .06f,-.013f,.21f),1.05f, .173f,.198f, 2.15f,.79f, true);
            mesh.Tongue(new Vector3( .28f, .014f,.17f), .74f, .16f, .225f, 3.69f,.71f, false);
            mesh.Tongue(new Vector3(-.37f,-.025f,-.01f), .43f,.116f,.176f, 3.90f,.53f, false);
            mesh.Tongue(new Vector3(-.13f,-.020f,-.04f), .70f,.148f,.206f, 5.12f,.85f, true);
            mesh.Tongue(new Vector3( .28f,-.015f,-.05f), .53f,.135f,.184f, 5.84f,.81f, false);
            mesh.Tongue(new Vector3(-.25f,-.018f,-.18f), .35f,.099f,.126f, 1.63f,.99f, false);
            mesh.Tongue(new Vector3( .02f,-.009f,-.24f), .43f,.115f,.164f,  .34f,.93f, false);
            mesh.Tongue(new Vector3( .20f,-.024f,-.18f), .35f,.104f,.131f, 2.73f,.97f, false);

            for (int i = 0; i < CoalCount; i++)
            {
                Coal(i, out var center, out var radii);
                mesh.Ember(center, radii, Grain(i, .93f), .46f + .47f * Grain(i, .07f));
            }
            for (int i = 0; i < SparkCount; i++) mesh.Spark(i);
            return mesh.Build();
        }

        sealed class Shape
        {
            readonly List<Vector3> vertices = new List<Vector3>(1024);
            readonly List<Vector4> profile = new List<Vector4>(1024);
            readonly List<Vector3> sparkRoot = new List<Vector3>(1024);
            readonly List<int> indices = new List<int>(5400);

            void Vertex(Vector3 point, float height, float phase, float kind, float heat, Vector3 root)
            {
                vertices.Add(point);
                profile.Add(new Vector4(height, phase, kind, heat));
                sparkRoot.Add(root);
            }

            void Triangle(int a, int b, int c)
            {
                indices.Add(a);
                indices.Add(b);
                indices.Add(c);
            }

            void Belt(int lower, int sides)
            {
                for (int j = 0; j < sides; j++)
                {
                    int i = lower + j, next = lower + (j + 1) % sides;
                    Triangle(i, i + sides, next);
                    Triangle(next, i + sides, next + sides);
                }
            }

            internal void Tongue(Vector3 foot, float height, float width, float depth,
                float phase, float heat, bool tall)
            {
                int rings = tall ? 11 : 8, sides = tall ? 10 : 8;
                int first = vertices.Count;
                for (int row = 0; row < rings; row++)
                {
                    float t = row / (rings - 1f);
                    float tip = t * t, turn = phase * .61f + 1.61f * t;
                    var axis = foot + new Vector3(
                        tip * (.133f * Sin(phase + 5.53f * t) + .06f * Cos(phase)), height * t,
                        tip * (.151f * Cos(phase + 4.49f * t) + .066f * Sin(phase)));
                    float lens = (.062f + .938f * Sin(PI * Pow(t, .63f))) * (1f - .47f * t);
                    for (int j = 0; j < sides; j++)
                    {
                        float a = j * Tau / sides;
                        float ripple = 1 + .11f * Sin(3 * a + phase + 3.65f * t);
                        float x = lens * width * ripple * Cos(a), z = lens * depth * ripple * Sin(a);
                        var rim = new Vector3(x * Cos(turn) - z * Sin(turn), 0, x * Sin(turn) + z * Cos(turn));
                        Vertex(axis + rim, t, phase / Tau, 0, heat, Vector3.zero);
                    }
                    if (row > 0) Belt(first + (row - 1) * sides, sides);
                }
            }

            internal void Ember(Vector3 center, Vector3 radii, float phase, float heat)
            {
                const int sides = 7, rings = 4;
                int first = vertices.Count;
                for (int j = 0; j < rings; j++)
                {
                    float t = j / (rings - 1f);
                    float elevation = Mathf.Lerp(.07f, 1.48f, t);
                    for (int i = 0; i < sides; i++)
                    {
                        float angle = i * Tau / sides;
                        // Lift the emissive cap above the underlying faceted coal.
                        float pulse = 1.037f + .053f * Sin(angle * 3 + phase * Tau);
                        var point = center + Vector3.Scale(radii, new Vector3(
                            Cos(elevation) * Cos(angle) * pulse, Sin(elevation) * 1.06f,
                            Cos(elevation) * Sin(angle) * pulse));
                        float glow = heat * (.37f + .63f * Grain(i + j * 7, phase));
                        Vertex(point, t, phase, 1, glow, Vector3.zero);
                    }
                    if (j > 0) Belt(first + (j - 1) * sides, sides);
                }
            }

            internal void Spark(int i)
            {
                float phase = Grain(i, .157f);
                float size = .008f + .009f * Grain(i, .53f);
                var root = new Vector3(((i % 5) - 2f) * .142f + .05f * Sin(i * 3.13f),
                    .105f + .165f * Grain(i, .75f), .022f + .154f * Cos(i * 2.76f));
                int first = vertices.Count;
                Vertex(new Vector3(0,-1.02f * size,0), 0, phase, 2, 1, root);
                for (int j = 0; j < 4; j++)
                {
                    float a = i * .79f + j * Tau / 4f;
                    Vertex(new Vector3(size * Cos(a), .20f * size * Cos(2 * a), 1.38f * size * Sin(a)),
                        .5f, phase, 2, 1, root);
                }
                Vertex(new Vector3(.32f * size,2.13f * size,-.38f * size), 1, phase, 2, 1, root);
                for (int j = 0; j < 4; j++)
                {
                    int a = first + 1 + j, b = first + 1 + (j + 1) % 4;
                    Triangle(a,b,first);
                    Triangle(b,a,first + 5);
                }
            }

            internal Mesh Build()
            {
                var result = new Mesh { name = "Curled flame, coals and sparks" };
                result.SetVertices(vertices);
                result.SetUVs(0, profile);
                result.SetUVs(1, sparkRoot);
                result.SetTriangles(indices, 0, false);
                result.RecalculateNormals();
                // Spark vertices store offsets prior to the vertex shader.
                // Include their full flight paths and the swaying flame above.
                result.bounds = new Bounds(new Vector3(0,.62f,0), new Vector3(1.49f,1.62f,1.30f));
                result.UploadMeshData(true);
                return result;
            }
        }
    }
}
