using System;
using System.Diagnostics;
using System.IO;
using System.Text;
using UnityEditor;
using UnityEngine;

namespace Milk.Tide
{
    public static class TideModelImport
    {
        [MenuItem("Milk/Tide/Sync actors")]
        public static void Sync() => SyncModels(true);

        internal static void SyncModels(bool includeTravel)
        {
            string project = Directory.GetParent(Application.dataPath).FullName;
            Prepare(project, "python", "-B -X utf8 Tools/Actors/prepare.py");
            if (includeTravel) Prepare(project, "node", "Tools/Actors/travel.mjs");
            AssetDatabase.Refresh(ImportAssetOptions.ForceSynchronousImport);
            foreach (var file in Directory.GetFiles(TideModelImporter.Folder, "*.tideactor"))
            {
                string path = file.Replace('\\', '/');
                if (AssetDatabase.GetMainAssetTypeAtPath(path) != typeof(GameObject))
                    throw new InvalidDataException($"Actor did not import as a native prefab: {path}");
            }
            if (includeTravel)
                foreach (var file in Directory.GetFiles("Assets/Resources/Travel", "*.tidelod"))
                    if (!AssetDatabase.LoadAssetAtPath<Mesh>(file.Replace('\\', '/')))
                        throw new InvalidDataException("Travel mesh failed to import: " + file);
            Shader actor = AssetDatabase.LoadAssetAtPath<Shader>(TideModelImporter.ShaderPath);
            if (!actor || ShaderUtil.ShaderHasError(actor)) throw new InvalidDataException("Actor shader failed");
        }

        static void Prepare(string project, string tool, string args)
        {
            var info = new ProcessStartInfo
            {
                FileName = tool,
                Arguments = args,
                WorkingDirectory = project,
                CreateNoWindow = true,
                UseShellExecute = false,
                RedirectStandardOutput = true, RedirectStandardError = true,
                StandardOutputEncoding = Encoding.UTF8, StandardErrorEncoding = Encoding.UTF8
            };
            using (var process = Process.Start(info))
            {
                var output = process.StandardOutput.ReadToEndAsync();
                var errors = process.StandardError.ReadToEndAsync();
                process.WaitForExit();
                if (process.ExitCode != 0)
                    throw new InvalidOperationException("Actor preparation failed. " + errors.Result);
                UnityEngine.Debug.Log(output.Result.Trim());
                if (!string.IsNullOrWhiteSpace(errors.Result)) UnityEngine.Debug.LogWarning(errors.Result);
            }
        }
    }
}
