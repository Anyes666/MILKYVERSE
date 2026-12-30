using System;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.AssetImporters;
using UnityEngine;

namespace Milk.Tide
{
    public sealed partial class TideModelImporter
    {
        static void AddSail(AssetImportContext context, GameObject obj, Transform root,
                            Geometry g, Model model, Mesh mesh, Matrix4x4[] bind)
        {
            if (context.selectedBuildTarget != BuildTarget.Android || !obj || !root ||
                !int.TryParse(Path.GetFileNameWithoutExtension(context.assetPath), out int id) ||
                !TideSailData.Allows(id) || model.meshes.Length != 1 || g.shapes.Length != 0 ||
                g.tangents || model.portrait?.right?.Length == 4 || g.parts.Any(p => p.detail) ||
                bind.Length < 1 || bind.Length > TideSailData.MaxBones ||
                obj.transform.parent != root || obj.transform.localPosition != Vector3.zero ||
                obj.transform.localRotation != Quaternion.identity ||
                model.nodes.Any(n => n.s.Any(x => x != 1f)) ||
                model.clips.Any(c => c.tracks.Any(t => t.path == "scale" || t.node == g.node))) return;
            foreach (var p in g.parts)
            {
                var s = model.materials[p.mat];
                if (s.normal.Length > 0 || s.mask.Length > 0 || s.glow.Length > 0 ||
                    s.cutoff > 0 || s.blend || s.eye) return;
            }
            try
            {
                // Read the values actually stored by Unity, including its quantization.
                // These NativeArrays are borrowed views. Read both before changing the mesh.
                var counts = mesh.GetBonesPerVertex();
                var influences = mesh.GetAllBoneWeights();
                if (counts.Length != mesh.vertexCount) return;
                var weights = new Vector4[counts.Length];
                var indices = new Vector2[counts.Length];
                int at = 0;
                for (int v = 0; v < counts.Length; ++v)
                {
                    int n = counts[v];
                    if (n < 1 || n > 4) return;
                    float sum = 0, last = 1;
                    int packed = 0;
                    for (int j = 0; j < n; ++j)
                    {
                        var b = influences[at++];
                        if ((uint)b.boneIndex >= bind.Length || !(b.weight > 0 && b.weight <= last)) return;
                        packed |= b.boneIndex << (4*j);
                        weights[v][j] = last = b.weight;
                        sum += b.weight;
                    }
                    if (Mathf.Abs(sum - 1) > .0001f) return;
                    // Byte-valued floats are lossless even in a half precision UV slot.
                    indices[v] = new Vector2(packed & 255, packed >> 8);
                }
                if (at != influences.Length) return;
                mesh.SetUVs(1, weights);
                mesh.SetUVs(2, indices);
                var data = obj.AddComponent<TideSailData>();
                data.source = mesh;
                data.bind = bind;
                data.joints = g.joints;
            }
            catch (Exception e)
            {
                Debug.LogWarning($"TIDE SAIL import fallback {id}: {e.GetType().Name}");
            }
        }
    }
}
