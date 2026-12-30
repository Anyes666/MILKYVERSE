using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using UnityEditor.AssetImporters;
using UnityEngine;

namespace Milk.Tide
{
    // Each index points into exactly one version of a .tideactor file. Reuse
    // vertex channels and bind poses instead of round-tripping a second rig.
    [ScriptedImporter(3, "tidelod")]
    public sealed class TideTravelImporter : ScriptedImporter
    {
        public override void OnImportAsset(AssetImportContext context)
        {
            string path = TideModelImporter.Folder + Path.GetFileNameWithoutExtension(context.assetPath) + ".tideactor";
            context.DependsOnSourceAsset(path);
            using var selection = new BinaryReader(File.OpenRead(context.assetPath));
            if (Encoding.ASCII.GetString(selection.ReadBytes(8)) != "TIDELOD1")
                throw new InvalidDataException("Unexpected Tide travel index");
            using var file = File.OpenRead(path);
            using var hash = SHA256.Create();
            if (!selection.ReadBytes(32).SequenceEqual(hash.ComputeHash(file)))
                throw new InvalidDataException("Regenerate indices for the current actor with Tools/Actors/travel.mjs");
            file.Position = 0;
            var signature = new byte[8];
            if (file.Read(signature, 0, 8) != 8 || Encoding.ASCII.GetString(signature) != "TIDEACT1")
                throw new InvalidDataException("Unexpected Tide actor format");
            using var compressed = new DeflateStream(file, CompressionMode.Decompress);
            using var input = new BinaryReader(compressed);
            TideModelImporter.ReadTravel(context, input, selection);
        }

        static T[] Pick<T>(T[] source, List<int> kept)
        {
            if (source == null) return null;
            var result = new T[kept.Count];
            for (int i = 0; i < result.Length; i++) result[i] = source[kept[i]];
            return result;
        }

        internal static void Compact(BinaryReader r, ref Vector3[] positions, ref Vector3[] normals,
            ref Vector2[] uv, ref Vector3[] detail, ref Color32[] colors, ref byte[] sizes,
            ref List<BoneWeight1> weights, List<int[]> triangles)
        {
            if (r.ReadInt32() != positions.Length || r.ReadInt32() != triangles.Count)
                throw new InvalidDataException("Unmatched travel mesh");
            var lookup = new int[positions.Length];
            Array.Fill(lookup, -1);
            var kept = new List<int>();
            for (int part = 0; part < triangles.Count; ++part)
            {
                int count = r.ReadInt32();
                if (count <= 0 || count % 3 != 0 || count > triangles[part].Length)
                    throw new InvalidDataException("Invalid travel index count");
                var indices = new int[count];
                for (int i = 0; i < count; ++i)
                {
                    int vertex = r.ReadInt32();
                    if ((uint)vertex >= lookup.Length) throw new InvalidDataException("Travel index out of range");
                    if (lookup[vertex] == -1)
                    {
                        lookup[vertex] = kept.Count;
                        kept.Add(vertex);
                    }
                    indices[i] = lookup[vertex];
                }
                triangles[part] = indices;
            }
            if (r.BaseStream.Position != r.BaseStream.Length) throw new InvalidDataException("Trailing travel data");
            var offset = new int[sizes.Length+1];
            for (int i = 0; i < sizes.Length; ++i) offset[i+1] = offset[i] + sizes[i];
            if (offset[sizes.Length] != weights.Count) throw new InvalidDataException("Mismatched skin weights");
            var packed = new List<BoneWeight1>(kept.Count*4);
            foreach (int i in kept)
                for (int j = offset[i]; j < offset[i+1]; ++j) packed.Add(weights[j]);
            positions = Pick(positions, kept);
            normals = Pick(normals, kept);
            uv = Pick(uv, kept);
            detail = Pick(detail, kept);
            colors = Pick(colors, kept);
            sizes = Pick(sizes, kept);
            weights = packed;
        }
    }
}
