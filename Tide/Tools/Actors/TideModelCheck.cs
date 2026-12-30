// Copy to Assets/Tide/Editor only in an isolated QA project. Never load a player scene.
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using Unity.Collections;
using UnityEditor;
using UnityEngine;
using UnityEngine.Profiling;
using Object = UnityEngine.Object;

namespace Milk.Tide
{
    public static class TideModelCheck
    {
        [Serializable] class Result
        {
            public string id;
            public int vertices, triangles, morphs, meshes, bones;
            public string[] names;
            public long textureBytes, meshBytes;
            public Vector3 min, max;
            public float maxTransition, maxBlendShape;
        }

        static void Require(bool condition, string message)
        {
            if (!condition) throw new InvalidDataException(message);
        }

        public static void Run()
        {
            Require(Application.isBatchMode && new DirectoryInfo(".").Name == "QaProject", "QA project only");
            TideModelImport.SyncModels(false);
            string report = Path.GetFullPath("../report");
            Directory.CreateDirectory(report);
            QualitySettings.skinWeights = SkinWeights.Unlimited;
            RenderSettings.fog = false;
            var cam = new GameObject("Camera").AddComponent<Camera>();
            cam.orthographic = true;
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = new Color(.67f, .79f, .81f);
            cam.allowHDR = false;
            cam.targetTexture = new RenderTexture(512, 512, 24, RenderTextureFormat.ARGB32) { antiAliasing = 4 };
            var light = new GameObject("Sun").AddComponent<Light>();
            light.type = LightType.Directional;
            light.intensity = 1.1f;
            var results = new List<Result>();
            foreach (var path in Directory.GetFiles(TideModelImporter.Folder, "*.tideactor").OrderBy(p => p))
            {
                string id = Path.GetFileNameWithoutExtension(path);
                var prefab = Resources.Load<GameObject>("Actors/" + id);
                Require(prefab && prefab.transform.localScale == Vector3.one, id + " load or scale");
                var actor = Object.Instantiate(prefab);
                var anim = actor.GetComponent<Animation>();
                Require(anim && anim.clip && !anim.playAutomatically, id + " missing animation");
                var bones = actor.GetComponentsInChildren<Transform>();
                var skinned = actor.GetComponentsInChildren<SkinnedMeshRenderer>();
                var renderers = actor.GetComponentsInChildren<Renderer>();
                var clips = anim.Cast<AnimationState>().ToArray();
                var result = new Result { id = id, names = clips.Select(s => s.name).ToArray(), bones = bones.Length - 1 };
                var textures = new HashSet<Texture>();
                foreach (var rend in renderers)
                {
                    foreach (var mat in rend.sharedMaterials)
                    {
                        Require(mat && mat.shader && mat.shader.name == "Milk/Tide/ActorToon" && mat.shader.isSupported,
                                id + " missing shader");
                        foreach (var p in mat.GetTexturePropertyNames())
                            if (mat.GetTexture(p)) textures.Add(mat.GetTexture(p));
                    }
                    var mesh = rend is SkinnedMeshRenderer skin ? skin.sharedMesh : rend.GetComponent<MeshFilter>().sharedMesh;
                    result.meshes++;
                    result.meshBytes += Profiler.GetRuntimeMemorySizeLong(mesh);
                    result.vertices += mesh.vertexCount;
                    result.morphs += mesh.blendShapeCount;
                    for (int j = 0; j < mesh.subMeshCount; j++) result.triangles += (int)mesh.GetIndexCount(j) / 3;
                }
                result.textureBytes = textures.Sum(t => Profiler.GetRuntimeMemorySizeLong(t));
                foreach (var s in clips)
                {
                    Require(s.clip.legacy && s.length > 0 && anim.Play(s.name), id + " play " + s.name);
                    s.speed = 0;
                    s.time = 0;
                    anim.Sample();
                    var rest = bones.Select(t => t.localRotation).ToArray();
                    s.normalizedTime = .373f;
                    anim.Sample();
                    var pose = bones.Select(t => t.localRotation).ToArray();
                    for (int i = 0; i < bones.Length; ++i)
                    {
                        Require(float.IsFinite(bones[i].localPosition.sqrMagnitude) &&
                                float.IsFinite(Quaternion.Dot(pose[i], rest[i])), id + " invalid pose " + s.name);
                        result.maxTransition = Mathf.Max(result.maxTransition, Quaternion.Angle(rest[i], pose[i]));
                    }
                    s.clip.SampleAnimation(actor, .373f*s.length);
                    for (int i = 0; i < bones.Length; ++i)
                        Require(Quaternion.Angle(pose[i], bones[i].localRotation) < .2f, id + " sample mismatch " + s.name);
                    if (result.morphs > 0)
                    {
                        for (int j = 0; j < 20; ++j)
                        {
                            s.normalizedTime = j/20f;
                            anim.Sample();
                            foreach (var skin in skinned)
                                for (int k = 0; k < skin.sharedMesh.blendShapeCount; ++k)
                                    result.maxBlendShape = Mathf.Max(result.maxBlendShape, skin.GetBlendShapeWeight(k));
                        }
                    }
                    anim.Blend(anim.clip.name, .5f, 0);
                    anim.Sample();
                }
                Require(result.morphs == 0 || result.maxBlendShape > 0, id + " shape did not animate");
                anim.Stop();
                anim.Play(anim.clip.name);
                anim[anim.clip.name].time = 0;
                anim.Sample();
                bool first = true;
                Bounds bounds = default;
                foreach (var rend in renderers)
                {
                    Bounds b = rend.bounds;
                    if (rend is SkinnedMeshRenderer skin)
                    {
                        var mesh = new Mesh();
                        skin.BakeMesh(mesh);
                        mesh.RecalculateBounds();
                        b = mesh.bounds;
                        b.center = skin.transform.TransformPoint(b.center);
                        Object.DestroyImmediate(mesh);
                    }
                    else
                    {
                        // The world AABB of a rotated rectangular local bound overstates
                        // the circular handheld mirror. Measure the actual vertices.
                        var mesh = rend.GetComponent<MeshFilter>().sharedMesh;
                        using var data = MeshUtility.AcquireReadOnlyMeshData(mesh);
                        using var verts = new NativeArray<Vector3>(mesh.vertexCount, Allocator.Temp);
                        data[0].GetVertices(verts);
                        b = new Bounds(rend.transform.TransformPoint(verts[0]), Vector3.zero);
                        foreach (var p in verts) b.Encapsulate(rend.transform.TransformPoint(p));
                    }
                    if (first) bounds = b;
                    else bounds.Encapsulate(b);
                    first = false;
                }
                result.min = bounds.min;
                result.max = bounds.max;
                Require(bounds.size.y > .01f && bounds.size.y < 50f, id + " size " + bounds);
                var head = skinned.FirstOrDefault(m => m.sharedMaterial.IsKeywordEnabled("TIDE_PORTRAIT"));
                for (int side = 0; side < (head ? 6 : 2); ++side)
                {
                    ShaderUtil.allowAsyncCompilation = false;
                    var ray = side == 0 ? new Vector3(0, .04f, 1) : new Vector3(1, .3f, -.8f);
                    cam.orthographicSize = Mathf.Max(bounds.size.x, bounds.size.y,
                        side == 1 ? bounds.size.z : 0) * .60f;
                    cam.transform.position = bounds.center + ray * 12f;
                    cam.transform.LookAt(bounds.center);
                    light.transform.rotation = Quaternion.LookRotation(new Vector3(.45f, -.83f, -.65f));
                    if (head)
                    {
                        var block = new MaterialPropertyBlock();
                        block.SetFloat("_Lid", side == 3 ? .52f : side == 4 ? 1 : 0);
                        head.SetPropertyBlock(block);
                        if (side >= 2)
                        {
                            var mat = head.sharedMaterial;
                            var mid = (mat.GetVector("_EyeL") + mat.GetVector("_EyeR")) * .5f;
                            var region = mat.GetVector("_Face");
                            int j = Array.FindIndex(head.bones, t => t.name == "Head");
                            var bone = head.bones[j].localToWorldMatrix * head.sharedMesh.bindposes[j];
                            var focal = bone.MultiplyPoint3x4(new Vector3(-mid.x, mid.y, region.w) * .001f);
                            cam.orthographicSize = region.y * .00118f;
                            cam.transform.position = focal + new Vector3(side == 5 ? .48f : 0f, .03f, 1f);
                            cam.transform.LookAt(focal);
                            if (side == 5) light.transform.rotation = Quaternion.LookRotation(new Vector3(.38f,-.45f,.82f));
                        }
                    }
                    cam.Render();
                    RenderTexture.active = cam.targetTexture;
                    var img = new Texture2D(512, 512, TextureFormat.RGB24, false);
                    img.ReadPixels(new Rect(0, 0, 512, 512), 0, 0);
                    img.Apply();
                    File.WriteAllBytes(Path.Combine(report, id + "-" + side + ".png"), img.EncodeToPNG());
                    Object.DestroyImmediate(img);
                    RenderTexture.active = null;
                }
                Object.DestroyImmediate(actor);
                results.Add(result);
                Debug.Log("Tide QA " + JsonUtility.ToJson(result));
            }
            File.WriteAllText(Path.Combine(report, "native.json"),
                "[\n" + string.Join(",\n", results.Select(r => JsonUtility.ToJson(r))) + "\n]\n");
            Require(!ShaderUtil.ShaderHasError(AssetDatabase.LoadAssetAtPath<Shader>(TideModelImporter.ShaderPath)), "Portrait shader");
            Debug.Log("Tide QA finished " + results.Count);
        }
    }
}
