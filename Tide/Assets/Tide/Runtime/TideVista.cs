using System;
using System.Collections.Generic;
using System.IO;
using UnityEngine;
using UnityEngine.Rendering;

namespace Milk.Tide
{
    // The near, lower midpoint is local (0,0,0). Look from -Z. Never a walk surface.
    // Releases shared resources with the last view, including duplicate views in the scope.
    [DisallowMultipleComponent]
    public sealed class TideVista : MonoBehaviour
    {
        sealed class Part
        {
            public int users;
            public Mesh mesh;
            public Texture2D image;
            public Material surface;

            public void Release()
            {
                if (surface) { if (Application.isPlaying) Destroy(surface); else DestroyImmediate(surface); }
                if (mesh) { if (Application.isPlaying) Destroy(mesh); else DestroyImmediate(mesh); }
                if (image) Resources.UnloadAsset(image);
            }
        }

        static readonly Dictionary<int, Part> active = new Dictionary<int, Part>();
        int key;
        Part part;

        public static GameObject Place(Transform parent, int id, Vector3 center, float width, float yaw = 0)
        {
            if (id < 1 || id > 97) throw new ArgumentOutOfRangeException(nameof(id));
            if (!(width > 0f) || float.IsInfinity(width)) throw new ArgumentOutOfRangeException(nameof(width));

            if (!active.TryGetValue(id, out Part piece))
            {
                piece = new Part();
                try
                {
                    Load(id, piece);
                    active.Add(id, piece);
                }
                catch (Exception error)
                {
                    piece.Release();
                    Debug.LogWarning($"Vista {id:000} unavailable. {error.Message}");
                    return null;
                }
            }
            // Attach the owner while active, even if the destination area is still hidden.
            GameObject go = new GameObject($"Vista-{id:000}");
            TideVista owner = go.AddComponent<TideVista>();
            owner.key = id;
            owner.part = piece;
            piece.users++;
            Transform tr = go.transform;
            tr.SetParent(parent, false);
            tr.localPosition = center;
            tr.localRotation = Quaternion.Euler(0f, yaw, 0f);
            tr.localScale = Vector3.one * width;
            go.AddComponent<MeshFilter>().sharedMesh = piece.mesh;
            MeshRenderer display = go.AddComponent<MeshRenderer>();
            display.sharedMaterial = piece.surface;
            display.shadowCastingMode = ShadowCastingMode.Off;
            display.receiveShadows = false;
            display.lightProbeUsage = LightProbeUsage.Off;
            display.reflectionProbeUsage = ReflectionProbeUsage.Off;
            return go;
        }

        void OnDestroy()
        {
            if (part == null) return;
            if (--part.users == 0)
            {
                active.Remove(key);
                part.Release();
            }
            part = null;
        }

        static void Load(int id, Part piece)
        {
            string path = $"Vistas/v{id:000}";
            Shader shader = Resources.Load<Shader>("Vistas/VistaSurface");
            if (!shader || !shader.isSupported) throw new InvalidDataException("Vista shader missing or unsupported");
            TextAsset packed = Resources.Load<TextAsset>(path);
            if (!packed) throw new FileNotFoundException(path);
            try
            {
                using (var file = new BinaryReader(new MemoryStream(packed.bytes, false)))
                {
                    // VST2 / vertex count / face count / flags / interleaved vertices / u16 indices.
                    if (file.ReadUInt32() != 0x32545356) throw new InvalidDataException("Vista header");
                    int count = file.ReadUInt16(), faces = file.ReadUInt16(), flags = file.ReadUInt16();
                    if (count < 3 || faces == 0 || file.BaseStream.Length != 10 + count*14 + faces*6)
                        throw new InvalidDataException("Vista length");
                    if ((flags & 1) != 0)
                    {
                        piece.image = Resources.Load<Texture2D>(path + "_light");
                        if (!piece.image) throw new FileNotFoundException(path + "_light");
                    }
                    Vector3[] vertices = new Vector3[count];
                    Vector2[] uv = new Vector2[count];
                    Color32[] tint = new Color32[count];
                    int[] indices = new int[faces * 3];
                    for (int i = 0; i < count; i++)
                    {
                        vertices[i] = new Vector3(file.ReadInt16(), file.ReadInt16(), file.ReadInt16()) / 32767f;
                        uv[i] = new Vector2(file.ReadUInt16(), file.ReadUInt16()) / 65535f;
                        tint[i] = new Color32(file.ReadByte(), file.ReadByte(), file.ReadByte(), file.ReadByte());
                    }
                    for (int i = 0; i < indices.Length; i++)
                    {
                        indices[i] = file.ReadUInt16();
                        if (indices[i] >= count) throw new InvalidDataException("Vista index");
                    }
                    piece.mesh = new Mesh { name = path };
                    piece.mesh.vertices = vertices;
                    piece.mesh.uv = uv;
                    piece.mesh.colors32 = tint;
                    piece.mesh.triangles = indices;
                    piece.mesh.UploadMeshData(true);
                    piece.surface = new Material(shader) { name = path };
                    if (piece.image) piece.surface.mainTexture = piece.image;
                }
            }
            finally { Resources.UnloadAsset(packed); }
        }
    }
}
