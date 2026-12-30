using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Text;
using Unity.Collections;
using UnityEditor;
using UnityEditor.AssetImporters;
using UnityEngine;
using UnityEngine.Rendering;

namespace Milk.Tide
{
    // Content preparation writes a compact stream. The imported object is a normal
    // Unity model prefab with native mesh, material and Legacy AnimationClip subassets.
    [ScriptedImporter(9, "tideactor")]
    public sealed partial class TideModelImporter : ScriptedImporter
    {
        internal const string Folder = "Assets/Resources/Actors/";
        internal const string ShaderPath = "Assets/Tide/Shaders/ActorToon.shader";

#pragma warning disable 0649 // JsonUtility populates the stream metadata.
        [Serializable] class Model
        {
            public Node[] nodes;
            public Surface[] materials;
            public Geometry[] meshes;
            public Motion[] clips;
            public Portrait portrait;
        }
        [Serializable] class Portrait
        {
            public float[] right, left, face, iris, skin, ink, rhythm;
            public float slope;
        }
        [Serializable] class Node
        {
            public string name;
            public int[] children;
            public float[] p, q, s;
        }
        [Serializable] class Surface
        {
            public string name, albedo, normal, mask, glow, closeup;
            public float[] color, emission, st;
            public float metal, roughness, normalScale, cutoff;
            public bool eye, twoSided, blend;
        }
        [Serializable] class Geometry
        {
            public int node;
            public int[] joints;
            public Part[] parts;
            public string[] shapes;
            public float[] defaults;
            public bool tangents;
        }
        [Serializable] class Part
        {
            public int count, indices, mat;
            public bool uv, colors, detail;
        }
        [Serializable] class Motion
        {
            public string name;
            public float duration;
            public Track[] tracks;
        }
        [Serializable] class Track
        {
            public string path;
            public int node, count;
            public bool step;
        }
#pragma warning restore 0649

        public override void OnImportAsset(AssetImportContext context)
        {
            using var file = File.OpenRead(context.assetPath);
            var signature = new byte[8];
            if (file.Read(signature, 0, 8) != 8 || Encoding.ASCII.GetString(signature) != "TIDEACT1")
                throw new InvalidDataException("Unexpected Tide actor format");
            using var compressed = new DeflateStream(file, CompressionMode.Decompress);
            using var stream = new MemoryStream();
            compressed.CopyTo(stream);
            stream.Position = 0;
            using var input = new BinaryReader(stream);
            var source = JsonUtility.FromJson<Model>(Encoding.UTF8.GetString(input.ReadBytes(input.ReadInt32())));
            var root = new GameObject(Path.GetFileNameWithoutExtension(context.assetPath));
            var nodes = source.nodes.Select(n => new GameObject(n.name).transform).ToArray();
            try
            {
                for (int i = 0; i < nodes.Length; i++)
                {
                    var n = source.nodes[i];
                    if (!nodes[i].parent) nodes[i].SetParent(root.transform, false);
                    nodes[i].SetLocalPositionAndRotation(Vec(n.p), new Quaternion(n.q[0], n.q[1], n.q[2], n.q[3]));
                    nodes[i].localScale = Vec(n.s);
                    foreach (int child in n.children) nodes[child].SetParent(nodes[i], false);
                }
                // glTF channels use node indices. Unity uses sibling names when resolving
                // curves. Some scanned residents have four children all called SourcePart.
                var siblings = new HashSet<(Transform,string)>();
                for (int i = 0; i < nodes.Length; i++)
                {
                    var child=nodes[i];
                    if (!siblings.Add((child.parent,child.name)))
                    {
                        child.name += "_" + i;
                        while (!siblings.Add((child.parent,child.name))) child.name += "_";
                    }
                }
                var shader = Dependency<Shader>(context, ShaderPath);
                var materials = source.materials.Select((s, i) => MakeMaterial(context, shader, s, i)).ToArray();
                bool portrait = source.portrait?.right?.Length == 4;
                if (portrait) SetPortrait(materials[0], source.portrait, root.name);
                var shapes = new Dictionary<int, string[]>();
                foreach (var geometry in source.meshes)
                {
                    shapes.Add(geometry.node, geometry.shapes);
                    BuildMesh(context, input, geometry, nodes, root.transform, materials, source);
                }
                if (source.clips.Length > 0)
                {
                    var animation = root.AddComponent<Animation>();
                    animation.playAutomatically = false;
                    animation.cullingType = AnimationCullingType.AlwaysAnimate;
                    string[] paths = nodes.Select(t => AnimationUtility.CalculateTransformPath(t, root.transform)).ToArray();
                    if (paths.Distinct().Count() != paths.Length)
                        throw new InvalidDataException($"Duplicate bone paths in {root.name}");
                    foreach (Motion motion in source.clips)
                    {
                        var clip = ReadClip(input, motion, paths, shapes);
                        context.AddObjectToAsset("clip-" + clip.name, clip);
                        animation.AddClip(clip, clip.name);
                        if (!animation.clip || clip.name.Equals("idle", StringComparison.OrdinalIgnoreCase))
                            animation.clip = clip;
                    }
                }
                if (stream.Position != stream.Length)
                    throw new InvalidDataException("Tide actor payload size mismatch");
                context.AddObjectToAsset("actor", root);
                context.SetMainObject(root);
            }
            catch
            {
                foreach (var node in nodes)
                    if (node && !node.parent) DestroyImmediate(node.gameObject);
                DestroyImmediate(root);
                throw;
            }
        }

        static Vector3 Vec(float[] a) => new Vector3(a[0], a[1], a[2]);
        static Vector4 V4(float[] a) => new Vector4(a[0], a[1], a[2], a[3]);
        static Vector3 Vec(BinaryReader r) => new Vector3(r.ReadSingle(), r.ReadSingle(), r.ReadSingle());

        static void SetPortrait(Material mat, Portrait face, string id)
        {
            mat.EnableKeyword("TIDE_PORTRAIT");
            mat.SetVector("_EyeR", V4(face.right));
            mat.SetVector("_EyeL", V4(face.left));
            mat.SetVector("_Face", V4(face.face));
            mat.SetVector("_Iris", V4(face.iris));
            mat.SetVector("_Complexion", Vec(face.skin));
            mat.SetVector("_Lash", Vec(face.ink));
            // Iris-to-lash occlusion differs for side locks, blue fringes and fine eyes.
            int hairstyle = id switch
            {
                "mio" => 1, "shiori" => 2, "serenna" => 3, "verna" => 4,
                "sunny" or "aster" => 5, "peach" => 6, "milu" => 7,
                "tide_reel" => 8, "tide_petal" => 9, "tide_swift" => 10,
                "tide_hammer" => 11, _ => 0
            };
            mat.SetVector("_BlinkTiming", new Vector4(face.rhythm[0], face.rhythm[1], face.slope, hairstyle));
        }

        static T Dependency<T>(AssetImportContext context, string path) where T : UnityEngine.Object
        {
            context.DependsOnArtifact(path);
            T asset = AssetDatabase.LoadAssetAtPath<T>(path);
            if (!asset) throw new InvalidDataException($"Missing actor dependency {path}");
            return asset;
        }

        static Material MakeMaterial(AssetImportContext context, Shader shader, Surface s, int i)
        {
            var mat = new Material(shader) { name = s.name };
            mat.SetVector("_Tint", new Vector4(s.color[0], s.color[1], s.color[2], s.color[3]));
            mat.SetVector("_Emission", Vec(s.emission));
            mat.SetVector("_Surface", new Vector4(s.metal, s.roughness,
                s.normal.Length > 0 ? s.normalScale : 0, s.eye ? 1 : 0));
            mat.SetFloat("_Cull", (float)(s.twoSided ? CullMode.Off : CullMode.Back));
            mat.SetFloat("_InkWidth", s.eye ? 0.42f : 1.15f);
            mat.SetFloat("_Cutoff", s.cutoff);
            if (s.blend)
            {
                // The translucent fish is a closed mesh. Keep depth writes to stop
                // the back of its fins showing through the front of its body.
                mat.SetFloat("_SrcBlend", (float)BlendMode.SrcAlpha);
                mat.SetFloat("_DstBlend", (float)BlendMode.OneMinusSrcAlpha);
                mat.renderQueue = (int)RenderQueue.Transparent;
                mat.SetOverrideTag("RenderType", "Transparent");
            }
            if (s.cutoff > 0) mat.EnableKeyword("TIDE_MASKED");
            if (s.normal.Length > 0 || s.mask.Length > 0) mat.EnableKeyword("TIDE_SURFACE");
            if (s.glow.Length > 0) mat.EnableKeyword("TIDE_GLOW");
            void Bind(string slot, string file)
            {
                if (file.Length > 0) mat.SetTexture(slot, Dependency<Texture2D>(context, Folder + file));
            }
            Bind("_MainTex", s.albedo);
            if (!string.IsNullOrEmpty(s.closeup)) Bind("_Closeup", s.closeup);
            Bind("_DetailNormal", s.normal);
            Bind("_Mask", s.mask);
            Bind("_Glow", s.glow);
            mat.mainTextureScale = new Vector2(s.st[0], s.st[1]);
            mat.mainTextureOffset = new Vector2(s.st[2], s.st[3]);
            context.AddObjectToAsset("mat-" + i, mat);
            return mat;
        }

        internal static void ReadTravel(AssetImportContext context, BinaryReader input, BinaryReader selection)
        {
            var source = JsonUtility.FromJson<Model>(Encoding.UTF8.GetString(input.ReadBytes(input.ReadInt32())));
            if (source.meshes.Length != 1 || source.portrait?.face == null ||
                source.meshes[0].shapes.Length != 0 || source.meshes[0].joints.Length == 0)
                throw new InvalidDataException("Travel meshes require one rigidly indexed portrait rig");
            BuildMesh(context, input, source.meshes[0], null, null, null, source, selection);
        }

        // Painted mouths and chins must turn with the skull. Restrict the correction
        // to the front of the jaw on each measured face, then taper under the chin
        // and behind the cheek. Keep the original pose, neck seam and all hair weights.
        // The high-detail and travel importers both call this after vertex selection.
        static void ProtectLowerFace(string path, Model source, Geometry geometry, Vector3[] vertices,
                                     byte[] counts, List<BoneWeight1> weights)
        {
            var face = source.portrait;
            int head = Array.FindIndex(geometry.joints, i => source.nodes[i].name == "Head");
            int neck = Array.FindIndex(geometry.joints, i => source.nodes[i].name == "Neck");
            int chest = Array.FindIndex(geometry.joints, i => source.nodes[i].name == "Chest");
            if (head < 0 || neck < 0) return;
            float cx = (face.left[0] + face.right[0]) * .5f;
            float cy = (face.left[1] + face.right[1]) * .5f;
            float Ease(float a, float b, float v) => Mathf.SmoothStep(0, 1, Mathf.InverseLerp(a,b,v));
            int write = 0, read = 0, fixedCount = 0;
            float maxBefore = 0, maxAfter = 0;
            for (int i = 0; i < vertices.Length; ++i)
            {
                int count = counts[i];
                // Quantized skinning on the paper courier retains a very small
                // third chest weight on the lip seam. Keep all other third and
                // fourth influences intact, especially overlapping hair locks.
                bool chestTrace = count == 3 && weights[read+2].boneIndex == chest && weights[read+2].weight < .003f;
                if (count == 2 || chestTrace)
                {
                    var a = weights[read]; var b = weights[read+1];
                    if ((a.boneIndex == neck && b.boneIndex == head) || (a.boneIndex == head && b.boneIndex == neck))
                    {
                        var p = vertices[i]*1000;
                        float x = -p.x-cx;
                        float height = (p.y-cy-x*face.slope)/face.face[1];
                        float depth = Mathf.InverseLerp(face.face[2],face.face[3],p.z);
                        float width = Mathf.Abs(x)/face.face[0];
                        float mask = Ease(.08f,.36f,depth)*Ease(-1.16f,-.96f,height)*Ease(.91f,.60f,width);
                        if (mask > 0 && height < 0)
                        {
                            float original = a.boneIndex == neck ? a.weight : b.weight;
                            float rest = original*(1-mask);
                            if (height > -.85f && width < .5f && depth > .36f)
                            {
                                maxBefore = Mathf.Max(maxBefore,original);
                                maxAfter = Mathf.Max(maxAfter,rest);
                            }
                            bool single = rest <= .00001f;
                            var h = new BoneWeight1 { boneIndex = head, weight = single ? 1 : 1-rest };
                            var n = new BoneWeight1 { boneIndex = neck, weight = rest };
                            weights[write++] = rest > .5f ? n : h;
                            if (!single) weights[write++] = rest > .5f ? h : n;
                            counts[i] = single ? (byte)1 : (byte)2;
                            read += count;
                            fixedCount++;
                            continue;
                        }
                    }
                }
                for (int j = 0; j < count; ++j) weights[write++] = weights[read++];
            }
            weights.RemoveRange(write,weights.Count-write);
            if (Application.isBatchMode)
                Debug.Log($"TIDE jaw {Path.GetFileName(path)} adjusted={fixedCount} peakNeck={maxBefore:F5}->{maxAfter:F5}");
        }

        static void BuildMesh(AssetImportContext context, BinaryReader r, Geometry g, Transform[] nodes,
                              Transform root, Material[] materials, Model source, BinaryReader selection = null)
        {
            bool portrait = source.portrait?.right?.Length == 4;
            var obj = selection == null ? nodes[g.node].gameObject : null;
            int size = g.parts.Sum(p => p.count);
            var bind = new Matrix4x4[g.joints.Length];
            for (int i = 0; i < bind.Length; ++i)
                for (int j = 0; j < 16; ++j) bind[i][j] = r.ReadSingle();

            var positions = new Vector3[size];
            var normals = new Vector3[size];
            var uv = g.parts.Any(p => p.uv) ? new Vector2[size] : null;
            var detail = g.parts.Any(p => p.detail) ? new Vector3[size] : null;
            var colors = g.parts.Any(p => p.colors) ? new Color32[size] : null;
            var sizes = new byte[size];
            var weights = new List<BoneWeight1>(bind.Length > 0 ? size*4 : 0);
            var triangles = new List<int[]>();
            var shapePos = g.shapes.Select(_ => new Vector3[size]).ToArray();
            var shapeNor = g.shapes.Select(_ => new Vector3[size]).ToArray();

            int start = 0;
            foreach (var p in g.parts)
            {
                int end = start + p.count;
                for (int i = start; i < end; ++i) positions[i] = Vec(r);
                for (int i = start; i < end; ++i) normals[i] = Vec(r);
                if (p.uv) for (int i = start; i < end; ++i) uv[i] = new Vector2(r.ReadSingle(), r.ReadSingle());
                if (p.detail) for (int i = start; i < end; ++i) detail[i] = Vec(r);
                if (colors != null)
                    for (int i = start; i < end; ++i)
                        colors[i] = p.colors ? new Color32(r.ReadByte(), r.ReadByte(), r.ReadByte(), r.ReadByte())
                                             : new Color32(255, 255, 255, 255);
                if (bind.Length > 0)
                {
                    int count = 0;
                    for (int i = start; i < end; ++i) count += sizes[i] = r.ReadByte();
                    for (int i = 0; i < count; ++i)
                        weights.Add(new BoneWeight1 { boneIndex = r.ReadUInt16(), weight = r.ReadSingle() });
                }
                for (int k = 0; k < g.shapes.Length; k++)
                {
                    for (int i = start; i < end; ++i) shapePos[k][i] = Vec(r);
                    for (int i = start; i < end; ++i) shapeNor[k][i] = Vec(r);
                }
                // A part with no new vertices references an earlier shared stream.
                var indices = new int[p.indices];
                for (int i = 0; i < indices.Length; ++i) indices[i] = start + r.ReadInt32();
                triangles.Add(indices);
                start = end;
            }
            if (selection != null)
            {
                TideTravelImporter.Compact(selection, ref positions, ref normals, ref uv, ref detail,
                    ref colors, ref sizes, ref weights, triangles);
                size = positions.Length;
            }
            if (portrait && bind.Length > 0)
                ProtectLowerFace(context.assetPath, source, g, positions, sizes, weights);
            var mesh = new Mesh
            {
                name = obj ? obj.name : Path.GetFileNameWithoutExtension(context.assetPath) + " · 轻量",
                indexFormat = size <= 65535 ? IndexFormat.UInt16 : IndexFormat.UInt32
            };
            mesh.vertices = positions;
            mesh.normals = normals;
            if (uv != null) mesh.uv = uv;
            if (detail != null) mesh.SetUVs(2,detail);
            // Unity deforms POSITION before vertex shading. Carry the measured rest
            // coordinates through skinning so eyelids never slide off a turning head.
            if (portrait)
                mesh.SetUVs(1, positions.Select(v => new Vector3(-v.x, v.y, v.z)*1000).ToList());
            if (colors != null) mesh.colors32 = colors;
            mesh.subMeshCount = triangles.Count;
            for (int i = 0; i < triangles.Count; i++) mesh.SetTriangles(triangles[i], i, false);
            if (g.tangents) mesh.RecalculateTangents();
            mesh.RecalculateBounds();
            if (bind.Length > 0)
            {
                mesh.bindposes = bind;
                using var counts = new NativeArray<byte>(sizes, Allocator.Temp);
                using var influences = new NativeArray<BoneWeight1>(weights.ToArray(), Allocator.Temp);
                mesh.SetBoneWeights(counts, influences);
            }
            for (int i = 0; i < g.shapes.Length; ++i)
                mesh.AddBlendShapeFrame(g.shapes[i], 100, shapePos[i], shapeNor[i], null);
            // Reorder triangles within each opaque character submesh to
            // reduce redundant vertex work. Vertex order, rest-face UVs,
            // morph targets, skin weights and the transparent line/fish keep
            // their original order. Do not touch the distant mesh selections.
            if(selection==null&&portrait&&g.parts.All(p=>!source.materials[p.mat].blend)){
                mesh.OptimizeIndexBuffers();
                if(Environment.GetEnvironmentVariable("TIDE_MESH_REPORT")=="1"){
                    int before=0,after=0;
                    for(int i=0;i<triangles.Count;i++){
                        var original=triangles[i];var optimized=mesh.GetIndices(i);
                        before+=CacheWork(original,size);after+=CacheWork(optimized,size);
                        var a=OrientedTriangles(original);var b=OrientedTriangles(optimized);
                        if(!a.SequenceEqual(b))
                            throw new InvalidDataException("Changed character triangles: "+context.assetPath);
                    }
                    Debug.Log("TIDE MESH "+mesh.name+" vertices="+size+" triangles="+triangles.Sum(t=>t.Length)/3+
                        " fifo24="+before+" after="+after+" oriented=identical");
                }
            }
            if (selection == null && bind.Length != 0)
                AddSail(context, obj, root, g, source, mesh, bind);
            context.AddObjectToAsset("mesh-" + g.node, mesh);
            if (selection != null)
            {
                mesh.UploadMeshData(true);
                context.SetMainObject(mesh);
                return;
            }

            Renderer renderer;
            if (bind.Length != 0 || g.shapes.Length != 0)
            {
                var skinned = obj.AddComponent<SkinnedMeshRenderer>();
                skinned.sharedMesh = mesh;
                skinned.bones = g.joints.Select(i => nodes[i]).ToArray();
                skinned.rootBone = root;
                skinned.quality = sizes.Any(x => x > 4) ? SkinQuality.Auto : SkinQuality.Bone4;
                skinned.skinnedMotionVectors = false;
                var bounds = mesh.bounds;
                // Give hands, gliding wings and loose accessories room beyond their bind pose.
                bounds.Expand(Mathf.Max(.4f, bounds.size.magnitude * .68f));
                skinned.localBounds = bounds;
                for (int i = 0; i < g.shapes.Length; ++i) skinned.SetBlendShapeWeight(i, g.defaults[i] * 100);
                renderer = skinned;
            }
            else
            {
                obj.AddComponent<MeshFilter>().sharedMesh = mesh;
                renderer = obj.AddComponent<MeshRenderer>();
            }
            renderer.sharedMaterials = g.parts.Select(p => materials[p.mat]).ToArray();
            renderer.motionVectorGenerationMode = MotionVectorGenerationMode.ForceNoMotion;
            renderer.reflectionProbeUsage = ReflectionProbeUsage.Off;
            renderer.lightProbeUsage = LightProbeUsage.Off;
            mesh.UploadMeshData(true);
        }

        // Opt-in import audit. Comparison uses the oriented triangle multiset;
        // cyclic rotations preserve winding. The FIFO is a model, not GPU time.
        static long[] OrientedTriangles(int[] indices)
        {
            long[] keys=new long[indices.Length/3];
            for(int i=0;i<indices.Length;i+=3){
                int a=indices[i],b=indices[i+1],c=indices[i+2];
                if(a>2097151||b>2097151||c>2097151)throw new InvalidDataException("Oversize audit mesh");
                long x=((long)a<<42)|((long)b<<21)|(uint)c;
                long y=((long)b<<42)|((long)c<<21)|(uint)a;
                long z=((long)c<<42)|((long)a<<21)|(uint)b;
                keys[i/3]=Math.Min(x,Math.Min(y,z));
            }
            Array.Sort(keys);
            return keys;
        }
        static int CacheWork(int[] indices,int count)
        {
            int[] used=new int[count];
            int clock=25;
            foreach(int n in indices)if(clock-used[n]>24)used[n]=clock++;
            return clock-25;
        }

        static AnimationClip ReadClip(BinaryReader input, Motion motion, string[] paths,
                                      Dictionary<int, string[]> shapes)
        {
            string lower = motion.name.ToLowerInvariant();
            bool loop = lower is "idle" or "walk" or "run" or "sprint" or "waddle" or "swim" or "work" or "glide" or "climb";
            var clip = new AnimationClip
            {
                name = motion.name, legacy = true, frameRate = 60,
                wrapMode = loop ? WrapMode.Loop : WrapMode.ClampForever
            };
            var bindings = new List<EditorCurveBinding>();
            var curves = new List<AnimationCurve>();
            foreach (var track in motion.tracks)
            {
                string prefix = track.path switch
                {
                    "rotation" => "m_LocalRotation.",
                    "translation" => "m_LocalPosition.",
                    "scale" => "m_LocalScale.",
                    "weights" => "blendShape.",
                    _ => throw new InvalidDataException("Unsupported motion channel")
                };
                bool morph = track.path == "weights";
                int channels = morph ? shapes[track.node].Length : track.path == "rotation" ? 4 : 3;
                var time = new float[track.count];
                for (int i = 0; i < time.Length; i++) time[i] = input.ReadSingle();
                for (int c = 0; c < channels; c++)
                {
                    var keys = new Keyframe[time.Length];
                    for (int i = 0; i < keys.Length; ++i)
                    {
                        keys[i] = new Keyframe(time[i], input.ReadSingle());
                        if (i == 0) continue;
                        float tangent = track.step ? float.PositiveInfinity :
                            (keys[i].value - keys[i-1].value) / (time[i]-time[i-1]);
                        keys[i-1].outTangent = keys[i].inTangent = tangent;
                    }
                    string property = prefix + (morph ? shapes[track.node][c] : "xyzw"[c].ToString());
                    var type = morph ? typeof(SkinnedMeshRenderer) : typeof(Transform);
                    bindings.Add(EditorCurveBinding.FloatCurve(paths[track.node], type, property));
                    curves.Add(new AnimationCurve(keys));
                }
            }
            AnimationUtility.SetEditorCurves(clip, bindings.ToArray(), curves.ToArray());
            if (Mathf.Abs(clip.length - motion.duration) > 0.0001f)
                throw new InvalidDataException("Clip length changed: " + clip.name);
            return clip;
        }
    }

    // Unity handles platform texture compression. Numeric maps stay linear even if
    // the project switches color space, and no readable CPU bitmap is retained.
    sealed class TideModelTextures : AssetPostprocessor
    {
        void OnPreprocessTexture()
        {
            if (!assetPath.StartsWith(TideModelImporter.Folder + "_maps/", StringComparison.Ordinal)) return;
            var importer = (TextureImporter)assetImporter;
            string slot = Path.GetFileName(assetPath);
            bool color = slot.StartsWith("color", StringComparison.Ordinal);
            importer.sRGBTexture = color;
            importer.mipmapEnabled = true;
            importer.isReadable = false;
            importer.alphaIsTransparency = false;
            importer.maxTextureSize = color ? 2048 : 1024;
            importer.npotScale = TextureImporterNPOTScale.None;
            importer.textureCompression = slot == "colorFace.png" ? TextureImporterCompression.CompressedHQ : TextureImporterCompression.Compressed;
            importer.filterMode = FilterMode.Trilinear;
            importer.anisoLevel = 2;
            importer.wrapMode = TextureWrapMode.Repeat;
        }
    }
}
