using System;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace Milk.Tide
{
    [InitializeOnLoad] public static class TideCheck
    {
        const string Key="Milk.Tide.PlayTest";
        static bool pending;
        static double launchAt;
        static TideCheck(){EditorApplication.update+=Watch;}
        [MenuItem(TideGame.ProductTitle+"/进入试玩")]
        public static void Play()
        {
            if(EditorApplication.isPlayingOrWillChangePlaymode||!EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo())return;
            EditorSceneManager.OpenScene(TideBuild.ScenePath);
            EditorApplication.EnterPlaymode();
        }
        public static void Launch()
        {
            if(Application.isBatchMode)throw new InvalidOperationException("Use Run for batch testing");
            launchAt=EditorApplication.timeSinceStartup+2.5;
        }
        public static void Run()
        {
            if(!Application.isBatchMode)throw new InvalidOperationException("Batch only");
            EditorSceneManager.OpenScene(TideBuild.ScenePath);
            SessionState.SetBool(Key,true);
            SessionState.SetFloat(Key+".clock",(float)EditorApplication.timeSinceStartup);
            // Let the asset database finish its initial indexing before the
            // Play Mode domain reload. A fresh domain has pending=false.
            pending=true;
        }
        public static void Reel()
        {
            if(!Application.isBatchMode)throw new InvalidOperationException("Batch only");
            SessionState.SetBool(Key+".reel",true);
            Run();
        }
        static void Watch()
        {
            if(launchAt>0&&EditorApplication.timeSinceStartup>=launchAt&&
               !EditorApplication.isCompiling&&!EditorApplication.isUpdating){
                launchAt=0;Play();
            }
            if(!SessionState.GetBool(Key,false))return;
            double elapsed=EditorApplication.timeSinceStartup-SessionState.GetFloat(Key+".clock",0);
            if(pending&&elapsed>=2.5&&!EditorApplication.isCompiling&&!EditorApplication.isUpdating){
                pending=false;EditorApplication.EnterPlaymode();
            }
            if(elapsed>(Environment.GetEnvironmentVariable("TIDE_LONG_PLAY")=="1"?4500:Environment.GetEnvironmentVariable("TIDE_EAR")=="full"?1800:
                Environment.GetEnvironmentVariable("TIDE_FIELD_COMBAT")=="full"?1200:300)){
                Debug.LogError("TIDE QA editor time limit");
                SessionState.SetBool(Key,false);EditorApplication.Exit(4);
            }
        }
    }
}
