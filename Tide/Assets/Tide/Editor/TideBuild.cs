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
        static void SetUp(bool probe)
        {
            PlayerSettings.companyName="奶家";
            PlayerSettings.productName=probe?"Tide QA":TideGame.ProductTitle;
            PlayerSettings.bundleVersion="1.3.0";
            PlayerSettings.SetApplicationIdentifier(NamedBuildTarget.Android,probe?"game.milkwa.echovalley.tideprobe":"game.milkwa.echovalley.tideunity");
            PlayerSettings.colorSpace=ColorSpace.Gamma;
            PlayerSettings.defaultInterfaceOrientation=UIOrientation.AutoRotation;
            PlayerSettings.allowedAutorotateToLandscapeLeft=true;
            PlayerSettings.allowedAutorotateToLandscapeRight=true;
            PlayerSettings.allowedAutorotateToPortrait=false;
            PlayerSettings.allowedAutorotateToPortraitUpsideDown=false;
            PlayerSettings.Android.minSdkVersion=AndroidSdkVersions.AndroidApiLevel26;
            PlayerSettings.Android.targetSdkVersion=AndroidSdkVersions.AndroidApiLevel36;
            PlayerSettings.Android.applicationEntry = AndroidApplicationEntry.Activity;
            PlayerSettings.Android.bundleVersionCode=30;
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
