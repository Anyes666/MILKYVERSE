using System;
using System.IO;
using System.Text;
using System.Collections.Generic;
using System.Linq;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using Object=UnityEngine.Object;

namespace Milk.Tide
{
    public static class TideSurvey
    {
        static string output;
        public static void Check()
        {
            output=Environment.GetEnvironmentVariable("MILKWA_SHOTS")??Path.GetFullPath("Builds/Survey");
            Directory.CreateDirectory(output);
            EditorSceneManager.NewScene(NewSceneSetup.EmptyScene,NewSceneMode.Single);
            var cam = new GameObject("镜头").AddComponent<Camera>();
            cam.fieldOfView=54;cam.nearClipPlane=.06f;cam.farClipPlane=280;
            cam.allowMSAA=true;cam.renderingPath=RenderingPath.Forward;
            cam.clearFlags=CameraClearFlags.Skybox;
            var key = new GameObject("日光").AddComponent<Light>();
            key.type=LightType.Directional;key.shadows=LightShadows.Soft;
            key.shadowStrength=.58f;key.shadowNormalBias=.28f;
            RenderSettings.sun=key;
            QualitySettings.antiAliasing=2;QualitySettings.shadows=ShadowQuality.All;
            QualitySettings.shadowDistance=42;
            foreach(Shore z in Enum.GetValues(typeof(Shore))){
                var root=new GameObject("地形 "+z);
                var area=TideFields.Create(z,root.transform);
                var sky=root.AddComponent<TideSky>();sky.Set(area,cam,key);
                foreach(var p in area.views)
                    if(Resources.Load<TextAsset>("Vistas/v"+p.id.ToString("000")))
                        TideVista.Place(root.transform,p.id,p.pos,p.width,p.yaw);
                Physics.SyncTransforms();
                var report=new StringBuilder();
                var meshes=root.GetComponentsInChildren<MeshFilter>();
                long triangles=meshes.Where(m=>m.sharedMesh).Sum(m=>Enumerable.Range(0,m.sharedMesh.subMeshCount).Sum(i=>(long)m.sharedMesh.GetIndexCount(i)/3));
                report.AppendLine($"{z} {meshes.Length} meshes {triangles} triangles, {area.walk.Count} waypoints, {area.spots.Count} spots, {area.views.Count} views");
                foreach(var s in area.spots)report.AppendLine($"spot {s.id} {s.name} {s.type} {s.pos} {s.action} -> {s.target}");
                for(int i=0;i<area.walk.Count;i++){
                    var a=area.walk[i];var b=area.walk[(i+1)%area.walk.Count];
                    float gap=Vector3.Distance(a,b);
                    report.AppendLine($"step {i} {a} -> {b}");
                    for(float f=0;f<gap;f+=.25f){
                        Vector3 p=Vector3.Lerp(a,b,f/gap);
                        if(!Physics.Raycast(p+Vector3.up*1.1f,Vector3.down,out var foot,2.4f,1<<8)){
                            report.AppendLine($"unsupported {i} {p}");break;
                        }
                        if(Physics.CheckCapsule(foot.point+Vector3.up*.39f,foot.point+Vector3.up*1.25f,.315f,1<<9)){
                            report.AppendLine($"blocked {i} {foot.point}");break;
                        }
                    }
                }
                File.WriteAllText(Path.Combine(output,z+".txt"),report.ToString());
                void snap(string tag,Vector3 eye,Vector3 toward){
                    cam.transform.position=eye;cam.transform.LookAt(toward);sky.Tick(0,false);
                    Frame(cam,Path.Combine(output,z+"-"+tag+".jpg"));
                }
                snap("start",area.spawn+new Vector3(0,2.82f,-4.55f),area.spawn+new Vector3(0,1.12f,1.3f));
                snap("above",new Vector3(0,58,-36),new Vector3(0,0,z==Shore.Pier?0:31));
                if(z==Shore.Pier){
                    snap("bridge",new Vector3(0,2,3),new Vector3(7,1.2f,13));
                    snap("lodge",new Vector3(-17,1.7f,21),new Vector3(-17,1,27));
                    snap("bench",new Vector3(20,2,2),new Vector3(20,1,-3));
                }
                for(int i=0;i<area.labels.Count;i++){
                    var p=area.labels[i].pos;
                    snap("label"+i,p+new Vector3(2,2.75f,-4.6f),p+Vector3.up*1.15f);
                }
                Object.DestroyImmediate(root);
            }
        }
        static void Frame(Camera cam,string file)
        {
            var rt=RenderTexture.GetTemporary(1280,720,24,RenderTextureFormat.ARGB32,RenderTextureReadWrite.Default,2);
            var prev=RenderTexture.active;cam.targetTexture=rt;cam.Render();RenderTexture.active=rt;
            var img=new Texture2D(1280,720,TextureFormat.RGB24,false);
            img.ReadPixels(new Rect(0,0,1280,720),0,0);img.Apply();
            File.WriteAllBytes(file,img.EncodeToJPG(93));Object.DestroyImmediate(img);
            cam.targetTexture=null;RenderTexture.active=prev;RenderTexture.ReleaseTemporary(rt);
        }
    }
}
