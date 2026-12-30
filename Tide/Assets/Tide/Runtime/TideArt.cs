using System;
using System.Collections.Generic;
using System.Globalization;
using UnityEngine;
using UnityEngine.Rendering;

namespace Milk.Tide
{
    // Positions are relative to the owning zone, in metres. Small animated
    // assemblies can use an independent pivot and share the zone's materials.
    public sealed partial class TideArt
    {
        readonly TideLayout layout;
        readonly TideArtLease owner;
        readonly TideArt shared;
        readonly Dictionary<(int, Quaternion), GameObject> groups = new Dictionary<(int, Quaternion), GameObject>();
        readonly Dictionary<int, Batch> cells = new Dictionary<int, Batch>();
        readonly List<Batch> batches = new List<Batch>();
        readonly Material[] materials = new Material[4];
        Texture2D wash;
        bool finished;

        public TideArt(TideLayout w) : this(w, null) {}
        public TideArt(TideLayout w, TideArt parent)
        {
            layout = w;
            shared = parent;
            owner = w.root.GetComponent<TideArtLease>();
            if (!owner) owner = w.root.gameObject.AddComponent<TideArtLease>();
        }

        public void Own(UnityEngine.Object obj)
        {
            if (obj) owner.Keep(obj);
        }

        // A user setting shared across visits, including animated child pivots.
        // No scene references or per-frame material updates are required.
        public static void ReduceMotion(bool reduced)
            => Shader.SetGlobalFloat("_MilkTideStill", reduced ? 1f : 0f);

        public static Color C(string hex)
        {
            if (hex == null) throw new ArgumentNullException(nameof(hex));
            if (hex.StartsWith("#", StringComparison.Ordinal)) hex = hex.Substring(1);
            uint n = uint.Parse(hex, NumberStyles.HexNumber, CultureInfo.InvariantCulture);
            if (hex.Length == 3)
                return new Color((n >> 8) / 15f, ((n >> 4) & 15) / 15f, (n & 15) / 15f);
            if (hex.Length == 6) n = (n << 8) | 255u;
            else if (hex.Length != 8) throw new FormatException("Expected rgb, rrggbb or rrggbbaa.");
            return new Color32((byte)(n >> 24), (byte)(n >> 16), (byte)(n >> 8), (byte)n);
        }

        enum Kind { Solid, Silk, Water, Glow }

        sealed class Batch
        {
            public readonly Kind kind;
            public readonly List<Vector3> points = new List<Vector3>();
            public readonly List<Vector3> normals = new List<Vector3>();
            public readonly List<Color32> colors = new List<Color32>();
            readonly List<Vector2> uv;
            public readonly List<int> indices = new List<int>();
            public float padding;
            public Bounds extents;
            public Batch(Kind kind)
            {
                this.kind = kind;
                // Solid has no wind or leaf mask. Silk, water and glow keep their channels.
                if (kind != Kind.Solid) uv = new List<Vector2>();
            }

            public int Add(Vector3 p, Vector3 n, Color color, float x = 0, float y = 0)
            {
                int index = points.Count;
                points.Add(p);
                normals.Add(n);
                colors.Add(color);
                UnityEngine.Assertions.Assert.IsTrue(uv != null || (x == 0 && y == 0));
                uv?.Add(new Vector2(x, y));
                return index;
            }

            public void Face(int a, int b, int c)
            {
                indices.Add(a);
                indices.Add(b);
                indices.Add(c);
            }

            public void Panel(int a, int b, int c, int d)
            {
                Face(a,b,c);
                Face(a,c,d);
            }

            public Mesh Build(string name,SunPalette study,int id)
            {
                var mesh = new Mesh { name = name };
                mesh.SetVertices(points);
                mesh.SetNormals(normals);
                if(kind!=Kind.Solid||study==null||!study.Put(mesh,this,id))mesh.SetColors(colors);
                if (uv != null) mesh.SetUVs(0, uv);
                mesh.SetTriangles(indices, 0);
                if (padding > 0)
                {
                    Bounds expanded = mesh.bounds;
                    expanded.Expand(padding * 2);
                    mesh.bounds = expanded;
                }
                extents=mesh.bounds;
                mesh.UploadMeshData(true);
                return mesh;
            }
        }

        // Leave a margin for a whole primitive before rolling over to the next
        // 16-bit buffer. One renderer can hold hundreds of distant decorations.
        Batch At(Vector3 p, Kind kind = Kind.Solid)
        {
            if (finished) throw new InvalidOperationException("The zone is already built.");
            float span = kind == Kind.Solid ? 30 : 44;
            // Native and editor trig differ slightly at exact cell boundaries.
            // Give the boundary to its positive neighbour within half a millimetre.
            // Only the renderer key is affected. Keep geometry and colliders exact.
            const float tie = .0005f;
            int x = Mathf.FloorToInt((p.x + span*.5f + tie) / span);
            int z = Mathf.FloorToInt((p.z + (span*.5f - 15) + tie) / span);
            int key = 65536 * (int)kind + (z + 128) * 256 + x + 128;
            if (!cells.TryGetValue(key, out var result) || result.points.Count > 62000)
            {
                result = new Batch(kind);
                cells[key] = result;
                batches.Add(result);
            }
            return result;
        }

        GameObject Child(string name)
        {
            var child = new GameObject(name);
            child.transform.SetParent(layout.root, false);
            return child;
        }

        void Collision(Vector3 center, Vector3 size, Quaternion rotation, int layer)
        {
            if (size.x <= 0 || size.y <= 0 || size.z <= 0) return;
            // BoxCollider has a local centre but no local rotation. Reuse one
            // transform per orientation, even on long runs of separate stairs.
            var key = (layer, rotation);
            if (!groups.TryGetValue(key, out var group))
            {
                group = Child(layer == 8 ? "Walk" : "Barrier");
                group.layer = layer;
                group.transform.localRotation = rotation;
                groups.Add(key, group);
            }
            var box = group.AddComponent<BoxCollider>();
            box.size = size;
            box.center = Quaternion.Inverse(rotation) * center;
        }

        public void Block(Vector3 center, Vector3 size, float yaw = 0)
            => Collision(center, size, Quaternion.Euler(0, yaw, 0), 9);

        public void Walk(Vector3 center, Vector3 size, Quaternion rotation)
            => Collision(center, size, rotation, 8);

        public void Floor(Vector3 top, Vector2 xzSize, float thickness, Color color, float yaw = 0)
        {
            var size = new Vector3(xzSize.x, thickness, xzSize.y);
            var center = top - Vector3.up * (.5f * thickness);
            var rotation = Quaternion.Euler(0, yaw, 0);
            Cube(center, size, rotation, color);
            Walk(center, size, rotation);
        }

        public void Path(Vector3 from, Vector3 to, float width, float thickness, Color color)
        {
            var along = to - from;
            if (along.x * along.x + along.z * along.z < 1e-8f) return;
            var rotation = Quaternion.LookRotation(along);
            var size = new Vector3(width, thickness, along.magnitude);
            // Subtract along the slope NORMAL so both end points are exactly
            // on the walkable top, including where opposite slopes meet.
            var center = (from + to) * .5f - rotation * Vector3.up * (.5f * thickness);
            Cube(center, size, rotation, color);
            // A ray at an exact join can otherwise slip between opposite slopes
            // on the city arch. Extend the collision ends by six millimetres.
            size.z+=.012f;
            Walk(center, size, rotation);
        }

        public Material Paint => Surface(Kind.Solid);

        internal Material ValleyPaint => Surface(Kind.Solid);
        Material Surface(Kind kind)
        {
            if (shared != null) return shared.Surface(kind);
            if (materials[(int)kind]) return materials[(int)kind];
            string shaderName = kind == Kind.Water ? "TidePool" : kind == Kind.Glow ? "TideLight" : "TidePaint";
            Shader shader = Resources.Load<Shader>("ArtKit/" + shaderName);
            if (!shader) throw new InvalidOperationException("Missing ArtKit/" + shaderName);
            var mat = new Material(shader) { name = "Tide " + kind };
            Own(mat);
            materials[(int)kind] = mat;
            if (kind == Kind.Solid) mat.EnableKeyword("TIDE_SOLID");
            if (kind == Kind.Water && WalkingPool)
            {
                mat.EnableKeyword("TIDE_WALKING_POOL");
                var o = HomeValley.Offset;
                mat.SetVector("_FootOrigin", new Vector4(o.x,o.z,0,0));
            }
            if (kind == Kind.Silk) mat.SetInt("_Cull", (int)CullMode.Off);
            if (kind != Kind.Glow)
            {
                if (!wash&&owner.brush) wash=owner.brush;
                if (!wash)
                {
                    var data = Resources.Load<TextAsset>("ArtKit/Watercolour");
                    wash = new Texture2D(256, 256, TextureFormat.RGBA32, true, true)
                    {
                        name = "Tide brushwork", filterMode = FilterMode.Trilinear,
                        wrapMode = TextureWrapMode.Repeat
                    };
                    owner.brush=wash;Own(wash);
                    wash.SetPixelData(data.bytes, 0);
                    wash.Apply(true, true);
                }
                mat.SetTexture("_Brush", wash);
            }
            return mat;
        }

        public void Finish()
        {
            foreach(var step in FinishSteps()) {}
        }
        internal System.Collections.IEnumerable FinishSteps()
        {
            if (finished) yield break;
            finished = true;
#if UNITY_EDITOR
            RecordSurvey();
#endif
            SunPalette study=LightStudy==null?null:new SunPalette(LightStudy,batches.Count);
            int id=-1;
            foreach (var b in batches)
            {
                id++;
                if (b.indices.Count == 0) continue;
                var mat = Surface(b.kind);
                var node = Child("Tide " + b.kind);
                var mesh = b.Build(node.name,study,id);
                Own(mesh);
                node.AddComponent<MeshFilter>().sharedMesh = mesh;
                var renderer = node.AddComponent<MeshRenderer>();
                renderer.sharedMaterial = mat;
                renderer.lightProbeUsage = LightProbeUsage.Off;
                renderer.reflectionProbeUsage = ReflectionProbeUsage.Off;
                if (b.kind == Kind.Water || b.kind == Kind.Glow)
                {
                    renderer.shadowCastingMode = ShadowCastingMode.Off;
                    renderer.receiveShadows = false;
                }
                yield return null;
            }
            var cached=shared==null?study?.RestoreBank(this):null;
            study?.End();
            if (shared == null)
            {
                // Material assignment completes before the zone can become active.
                if(cached)readyCoast=cached;
                else foreach (var bake in CoastSteps()) yield return null;
                var coast = readyCoast;
                float range = Mathf.Max(1f, layout.fogEnd - layout.fogStart);
                foreach (var mat in materials)
                {
                    if (!mat) continue;
                    mat.SetVector("_Air", new Vector4(layout.fogStart, 1 / range, 0, 0));
                    mat.SetColor("_Mist", layout.mist);
                    if (mat == materials[(int)Kind.Glow]) continue;
                    mat.SetColor("_Sky", layout.sky);
                    mat.SetColor("_Shade", layout.ambient);
                    if (coast) mat.SetTexture("_Coast", coast);
                    mat.SetVector("_Atlas", Atlas);
                }
            }
            cells.Clear();
            groups.Clear();
            batches.Clear();
            stamps.Clear();
            waters.Clear();
        }
    }
}
