using System;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.SceneManagement;
#if UNITY_ANDROID
using UnityEditor.Android;
#endif

namespace Milk.Tide
{
    public static class TideBuild
    {
        public const string ScenePath = "Assets/Scenes/EchoValley.unity";
        const string IconPath = "Assets/Brand/StarCat.png";

        static void SetPlayerIcons()
        {
            var avatar=AssetDatabase.LoadAssetAtPath<Texture2D>(IconPath);
            if(!avatar || avatar.width!=avatar.height || avatar.width<432 || !avatar.isReadable)
                throw new InvalidOperationException("星柚头像或导入设置缺失，请同步 "+IconPath+" 和 .meta。");
            PlayerSettings.SetIcons(NamedBuildTarget.Unknown,new[]{avatar},IconKind.Application);
#if UNITY_ANDROID
            SetAndroidIcons(AndroidPlatformIconKind.Legacy,avatar);
            SetAndroidIcons(AndroidPlatformIconKind.Round,LauncherTexture(avatar,true));
            // Unity orders the layers background first. The opaque foreground
            // extends to every edge so launcher motion cannot expose a seam.
            SetAndroidIcons(AndroidPlatformIconKind.Adaptive,avatar,LauncherTexture(avatar,false));
#endif
        }

#if UNITY_ANDROID
        static void SetAndroidIcons(PlatformIconKind kind,params Texture2D[] layers)
        {
            var slots=PlayerSettings.GetPlatformIcons(NamedBuildTarget.Android,kind);
            if(slots.Length==0)throw new InvalidOperationException("缺少 Android 图标槽位 "+kind);
            foreach(var slot in slots)slot.SetTextures(layers);
            PlayerSettings.SetPlatformIcons(NamedBuildTarget.Android,kind,slots);
            var saved=PlayerSettings.GetPlatformIcons(NamedBuildTarget.Android,kind);
            if(saved.Length!=slots.Length || saved.Any(slot=>!slot.GetTextures().SequenceEqual(layers)))
                throw new InvalidOperationException("Android 图标未正确写入 "+kind);
            Debug.Log($"TIDE ICON {kind} sizes={saved.Length} layers={layers.Length}");
        }

        static Texture2D LauncherTexture(Texture2D avatar,bool round)
        {
            // Keep the portrait inside the central 66 dp of Android's 108 dp
            // adaptive canvas. Only the API 25 round icon gets a baked mask.
            const int size=1024;
            float scale=round?1f:108f/66f;
            var pixels=new Color32[size*size];
            for(int y=0;y<size;y++)for(int x=0;x<size;x++){
                float u=(x+.5f)/size-.5f,v=(y+.5f)/size-.5f;
                var color=avatar.GetPixelBilinear(Mathf.Clamp01(.5f+u*scale),Mathf.Clamp01(.5f+v*scale));
                if(round)color.a=Mathf.Clamp01((.5f-Mathf.Sqrt(u*u+v*v))*size+.5f);
                pixels[y*size+x]=color;
            }
            // Persist only the derived textures in the isolated Android build
            // project so PlayerSettings survives a reload. Never write IconPath.
            const string folder="Assets/Brand/Editor";
            if(!AssetDatabase.IsValidFolder(folder))AssetDatabase.CreateFolder("Assets/Brand","Editor");
            string path=folder+(round?"/StarCatRound.png":"/StarCatAdaptive.png");
            var image=new Texture2D(size,size,TextureFormat.RGBA32,false);
            try{
                image.SetPixels32(pixels);
                image.Apply();
                File.WriteAllBytes(path,image.EncodeToPNG());
            }finally{UnityEngine.Object.DestroyImmediate(image);}
            AssetDatabase.ImportAsset(path,ImportAssetOptions.ForceSynchronousImport);
            var importer=(TextureImporter)AssetImporter.GetAtPath(path);
            importer.textureCompression=TextureImporterCompression.Uncompressed;
            importer.mipmapEnabled=false;
            importer.alphaIsTransparency=round;
            importer.SaveAndReimport();
            var result=AssetDatabase.LoadAssetAtPath<Texture2D>(path);
            if(!result)throw new InvalidOperationException("图标导入失败 "+path);
            return result;
        }
#endif

        static void SetUp(bool probe)
        {
            PlayerSettings.companyName="奶家";
            PlayerSettings.productName=probe?"Tide QA":TideGame.ProductTitle;
            PlayerSettings.bundleVersion="1.3.2";
            PlayerSettings.SetApplicationIdentifier(NamedBuildTarget.Android,probe?"game.milkwa.echovalley.tideprobe":"game.milkwa.echovalley.tideunity");
            PlayerSettings.colorSpace=ColorSpace.Gamma;
            if(!probe)SetPlayerIcons();
            PlayerSettings.defaultInterfaceOrientation=UIOrientation.AutoRotation;
            PlayerSettings.allowedAutorotateToLandscapeLeft=true;
            PlayerSettings.allowedAutorotateToLandscapeRight=true;
            PlayerSettings.allowedAutorotateToPortrait=false;
            PlayerSettings.allowedAutorotateToPortraitUpsideDown=false;
            PlayerSettings.Android.minSdkVersion=AndroidSdkVersions.AndroidApiLevel26;
            PlayerSettings.Android.targetSdkVersion=AndroidSdkVersions.AndroidApiLevel36;
            PlayerSettings.Android.applicationEntry = AndroidApplicationEntry.Activity;
            PlayerSettings.Android.bundleVersionCode=32;
            PlayerSettings.Android.useCustomKeystore=false;
            PlayerSettings.Android.targetArchitectures=AndroidArchitecture.ARM64 | AndroidArchitecture.X86_64;
            PlayerSettings.SetScriptingBackend(NamedBuildTarget.Android,ScriptingImplementation.IL2CPP);
            PlayerSettings.SetManagedStrippingLevel(NamedBuildTarget.Android,ManagedStrippingLevel.Low);
            PlayerSettings.SetManagedStrippingLevel(NamedBuildTarget.WebGL,ManagedStrippingLevel.Low);
            PlayerSettings.SetUseDefaultGraphicsAPIs(BuildTarget.Android,false);
            PlayerSettings.SetGraphicsAPIs(BuildTarget.Android,Environment.GetEnvironmentVariable("TIDE_COMPARE_API")=="vulkan"
                ?new[]{GraphicsDeviceType.Vulkan,GraphicsDeviceType.OpenGLES3}
                :new[]{GraphicsDeviceType.OpenGLES3});
            PlayerSettings.Android.renderOutsideSafeArea=true;
            if(EditorUserBuildSettings.activeBuildTarget==BuildTarget.Android){
                var requested=Environment.GetEnvironmentVariable("TIDE_COMPARE_PACING");
                bool was=PlayerSettings.Android.optimizedFramePacing;
                PlayerSettings.Android.optimizedFramePacing=requested=="1";
                var deformation=Environment.GetEnvironmentVariable("TIDE_COMPARE_DEFORM");
                PlayerSettings.meshDeformation=deformation=="batch"?MeshDeformation.GPUBatched:
                    deformation=="cpu"?MeshDeformation.CPU:MeshDeformation.GPU;
                Debug.Log($"TIDE PACING was={was} optimized={PlayerSettings.Android.optimizedFramePacing} deformation={PlayerSettings.meshDeformation}");
            }
            EditorUserBuildSettings.buildAppBundle=false;
            PlayerSettings.WebGL.compressionFormat=WebGLCompressionFormat.Disabled;
            PlayerSettings.WebGL.dataCaching=false;
            PlayerSettings.WebGL.nameFilesAsHashes=false;
            PlayerSettings.runInBackground=false;
            PlayerSettings.fullScreenMode=FullScreenMode.Windowed;
            PlayerSettings.defaultScreenWidth=1600;
            PlayerSettings.defaultScreenHeight=900;
            PlayerSettings.SetIl2CppCompilerConfiguration(NamedBuildTarget.Android,Il2CppCompilerConfiguration.Release);
            PlayerSettings.SetIl2CppCompilerConfiguration(NamedBuildTarget.WebGL,Il2CppCompilerConfiguration.Release);
            if(!File.Exists(ScenePath)){
                Directory.CreateDirectory("Assets/Scenes");
                Scene scene=EditorSceneManager.NewScene(NewSceneSetup.EmptyScene,NewSceneMode.Single);
                if(probe) new GameObject("Probe",typeof(Camera));
                else {
                    var type=AppDomain.CurrentDomain.GetAssemblies().Select(a=>a.GetType("Milk.Tide.TideGame")).FirstOrDefault(t=>t!=null);
                    if(type==null) throw new Exception("Missing TideGame");
                    new GameObject("回响谷",type);
                }
                EditorSceneManager.SaveScene(scene,ScenePath);
            }
            EditorBuildSettings.scenes=new[]{new EditorBuildSettingsScene(ScenePath,true)};
            AssetDatabase.SaveAssets();
        }

        public static void Prepare(){SetUp(false);}
        public static void Probe(){SetUp(true); Compile("Probe");}
        public static void Player(){SetUp(false); Compile("Tide");}

        static void Compile(string tag)
        {
            // Old installations may still have the retired web game in StreamingAssets.
            // Refuse to bundle it, without touching the owner's archived files.
            if(Directory.Exists("Assets/StreamingAssets/game"))
                throw new InvalidOperationException("请用独立构建副本，排除 Assets/StreamingAssets/game。");
            BuildTarget platform=EditorUserBuildSettings.activeBuildTarget;
            string dest=Path.GetFullPath("Builds/"+(platform==BuildTarget.Android?tag+".apk":platform==BuildTarget.WebGL?"Web":tag+".exe"));
            Directory.CreateDirectory(Path.GetDirectoryName(dest));
            var cfg=new BuildPlayerOptions {
                target=platform, scenes=new[]{ScenePath}, locationPathName=dest,
                options=BuildOptions.CompressWithLz4
            };
            if(platform==BuildTarget.WebGL) cfg.options=BuildOptions.None;
#if UNITY_ANDROID
            string oldSdk=AndroidExternalToolsSettings.sdkRootPath;
            string oldNdk=AndroidExternalToolsSettings.ndkRootPath;
            string oldJdk=AndroidExternalToolsSettings.jdkRootPath;
            string sdk=Environment.GetEnvironmentVariable("ANDROID_HOME");
            string ndk=Environment.GetEnvironmentVariable("ANDROID_NDK_ROOT");
            string jdk=Environment.GetEnvironmentVariable("JAVA_HOME");
#endif
            try{
#if UNITY_ANDROID
                if(Directory.Exists(sdk))AndroidExternalToolsSettings.sdkRootPath=sdk;
                if(Directory.Exists(ndk))AndroidExternalToolsSettings.ndkRootPath=ndk;
                if(Directory.Exists(jdk))AndroidExternalToolsSettings.jdkRootPath=jdk;
#endif
                BuildReport r=BuildPipeline.BuildPlayer(cfg);
                Debug.Log("TIDE BUILD "+platform+" "+r.summary.result+" "+r.summary.totalSize+" bytes, "+r.summary.totalTime);
                if(r.summary.result!=BuildResult.Succeeded)throw new Exception("Build failed: "+r.summary.totalErrors);
            }finally{
#if UNITY_ANDROID
                if(Directory.Exists(oldSdk))AndroidExternalToolsSettings.sdkRootPath=oldSdk;
                if(Directory.Exists(oldJdk))AndroidExternalToolsSettings.jdkRootPath=oldJdk;
                // A moved toolchain can leave an invalid previous path. Setting that
                // through the Android validator throws even after a successful build.
                if(Directory.Exists(oldNdk))AndroidExternalToolsSettings.ndkRootPath=oldNdk;
                else if(!string.IsNullOrEmpty(oldNdk))EditorPrefs.SetString("AndroidNdkRootR27C",oldNdk);
#endif
            }
        }
    }
}
