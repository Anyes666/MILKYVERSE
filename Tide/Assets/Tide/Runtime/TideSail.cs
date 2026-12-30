using System;
using UnityEngine;
using UnityEngine.Rendering;
using Object = UnityEngine.Object;

namespace Milk.Tide
{
    // For the simple, opaque Tide rigs only. Keep the original renderer as the
    // canonical state for fallback; its disabled mesh is never baked or copied.
    internal sealed class TideSail
    {
        static readonly int Rows = Shader.PropertyToID("_TideRows");
        static readonly int Two = Shader.PropertyToID("_TideTwo");
        readonly Vector4[] rows = new Vector4[3*TideSailData.MaxBones];
        readonly MaterialPropertyBlock block = new MaterialPropertyBlock();
        MeshFilter filter;
        MeshRenderer output;
        Material[] materials;
        Transform root;
        Transform[] bones;
        TideSailData near, far;
        Bounds bounds;
        bool simplified;

        static bool Valid(TideSailData data, Mesh mesh, int count)
        {
            if (!data || !mesh || data.source != mesh || mesh.blendShapeCount != 0 ||
                data.bind == null || data.bind.Length != count || data.joints == null ||
                data.joints.Length != count || mesh.bindposeCount != count ||
                mesh.GetVertexAttributeDimension(VertexAttribute.TexCoord1) != 4 ||
                mesh.GetVertexAttributeFormat(VertexAttribute.TexCoord1) != VertexAttributeFormat.Float32 ||
                mesh.GetVertexAttributeDimension(VertexAttribute.TexCoord2) != 2) return false;
            var f = mesh.GetVertexAttributeFormat(VertexAttribute.TexCoord2);
            return f == VertexAttributeFormat.Float32 || f == VertexAttributeFormat.Float16;
        }

        internal static TideSail Attach(int id, Transform owner, SkinnedMeshRenderer source,
                                        Mesh distant, Material[] originals)
        {
#if UNITY_ANDROID && !UNITY_EDITOR
            if (SystemInfo.graphicsDeviceType != GraphicsDeviceType.OpenGLES3 ||
                SystemInfo.graphicsShaderLevel < 35 || !TideSailData.Allows(id)) return null;
            TideSail sail = null;
            try
            {
                var n = source.GetComponent<TideSailData>();
                var bones = source.bones;
                if (!n || source.rootBone != owner || source.transform.parent != owner ||
                    source.quality != SkinQuality.Bone4 || source.HasPropertyBlock() ||
                    source.forceRenderingOff || !source.enabled || owner.GetComponent<Renderer>() ||
                    owner.GetComponent<MeshFilter>() || bones.Length < 1 ||
                    bones.Length > TideSailData.MaxBones || !Valid(n, source.sharedMesh, bones.Length) ||
                    originals.Length != n.source.subMeshCount) return null;
                TideSailData f = null;
                if (distant)
                {
                    var carrier = Resources.Load<GameObject>("Distant/" + id);
                    if (!carrier) return null;
                    f = carrier.GetComponentInChildren<TideSailData>();
                    if (!Valid(f, distant, bones.Length)) return null;
                    for (int i = 0; i < bones.Length; ++i)
                        if (f.joints[i] != n.joints[i] || !f.bind[i].Equals(n.bind[i])) return null;
                }
                foreach (var m in originals)
                    if (!m || !m.shader || m.shader.name != "Milk/Tide/ActorToon" ||
                        m.shaderKeywords.Length != 0 || m.renderQueue > 2500) return null;
                Shader shader = Resources.Load<Shader>("TideSail");
                if (!shader || !shader.isSupported || shader.passCount != 3) return null;
                sail = new TideSail { root = owner, bones = bones, near = n, far = f,
                    bounds = source.localBounds, materials = new Material[originals.Length] };
                for (int i = 0; i < originals.Length; ++i)
                {
                    var mat = sail.materials[i] = new Material(shader);
                    mat.CopyPropertiesFromMaterial(originals[i]);
                    if (mat.FindPass("PORCELAIN") < 0 || mat.FindPass("INK") < 0 ||
                        mat.FindPass("SHADOW") < 0) throw new InvalidOperationException("pass");
                }
                sail.filter = owner.gameObject.AddComponent<MeshFilter>();
                sail.filter.sharedMesh = n.source;
                var r = sail.output = owner.gameObject.AddComponent<MeshRenderer>();
                r.enabled = false;
                r.sharedMaterials = sail.materials;
                r.localBounds = sail.bounds;
                r.shadowCastingMode = source.shadowCastingMode;
                r.receiveShadows = source.receiveShadows;
                r.motionVectorGenerationMode = source.motionVectorGenerationMode;
                r.reflectionProbeUsage = source.reflectionProbeUsage;
                r.lightProbeUsage = source.lightProbeUsage;
                r.allowOcclusionWhenDynamic = source.allowOcclusionWhenDynamic;
                r.renderingLayerMask = source.renderingLayerMask;
                r.sortingLayerID = source.sortingLayerID;
                r.sortingOrder = source.sortingOrder;
                if (!sail.Sync(source, false, false)) throw new InvalidOperationException("initial pose");
                source.enabled = false;
                return sail;
            }
            catch (Exception e)
            {
                sail?.Release();
                source.enabled = true;
                Debug.LogWarning($"TIDE SAIL fallback {id}: {e.GetType().Name}");
            }
#endif
            return null;
        }

        internal bool Sync(SkinnedMeshRenderer source, bool hidden, bool small)
        {
            try
            {
                if (!output || !root || !filter || !near || source.forceRenderingOff ||
                    source.HasPropertyBlock() || source.gameObject.layer != root.gameObject.layer) return false;
                if (hidden)
                {
                    if (output.enabled) output.enabled = false;
                    return true;
                }
                var pose = small && far ? far : near;
                if (source.sharedMesh != pose.source || source.quality != (small ? SkinQuality.Bone2 : SkinQuality.Bone4))
                    return false;
                if (small != simplified)
                {
                    simplified = small;
                    filter.sharedMesh = pose.source;
                    output.localBounds = bounds;
                    foreach (var m in materials) m.SetShaderPassEnabled("Always", !small);
                }
                if (output.shadowCastingMode != source.shadowCastingMode)
                    output.shadowCastingMode = source.shadowCastingMode;
                var inv = root.worldToLocalMatrix;
                for (int i = 0; i < bones.Length; ++i)
                {
                    if (!bones[i]) return false;
                    Matrix4x4 matrix = inv * bones[i].localToWorldMatrix * pose.bind[i];
                    rows[i*3] = matrix.GetRow(0);
                    rows[i*3+1] = matrix.GetRow(1);
                    rows[i*3+2] = matrix.GetRow(2);
                }
                block.SetVectorArray(Rows, rows);
                block.SetFloat(Two, small ? 1 : 0);
                output.SetPropertyBlock(block);
                if (!output.enabled) output.enabled = true;
                return true;
            }
            catch (Exception e)
            {
                Debug.LogWarning("TIDE SAIL pose fallback " + e.GetType().Name);
                return false;
            }
        }

        internal void Release()
        {
            if (output) { output.enabled = false; Object.Destroy(output); }
            if (filter) Object.Destroy(filter);
            if (materials != null) foreach (var mat in materials) if (mat) Object.Destroy(mat);
        }
    }
}
