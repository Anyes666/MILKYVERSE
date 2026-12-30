#if UNITY_EDITOR
using System.Collections;
using UnityEditor;
using UnityEditor.Rendering;
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        // Editor-only, in-memory journey. Dispatch after the loading loop in RunSurvey.
        IEnumerator VerifyWade()
        {
            Verify(Checking&&field==hub&&Zone==0&&page==Page.Title,"in-memory valley");
            Debug.Log("WADE workers "+AssetDatabase.DesiredWorkerCount+" shader="+SystemInfo.graphicsDeviceType);
            Begin();TickQA(45);
            Debug.Log("WADE spawn="+(pos-HomeValley.Offset)+" hero="+Hero.id);
            Verify(!inShallows&&Range(pos,Area.spawn)<.08f,"dry spawn");
            var shader=Resources.Load<Shader>("ValleyGround/ValleyWater");
            Verify(shader&&shader.isSupported&&!ShaderUtil.ShaderHasError(shader),"supported water shader");
            yield return null;
            Vector3 wetPoint=default;
            foreach(int z in new[]{-44,-34,-36,-32}){
                if(z!=-44)ResetPlace(HomeValley.Point(3,z),0);
                TickQA(16);
                int wet=0,steps=0;
                bool was=false;
                for(int i=1;i<=390;i++){
                    TickQA(1,Vector2.left);
                    var feet=pos-HomeValley.Offset;
                    float surface=ValleyGround.WaterLevel(feet);
                    if(i%30==0||was!=inShallows)
                        Debug.Log($"WADE route z={z} i={i} p={feet:F3} grounded={grounded} pace={pace:F2} occupied={Occupied(pos)} water={surface:F3} wet={inShallows}");
                    if(inShallows){
                        wet++;
                        Verify(grounded&&surface>feet.y,"positive measured immersion");
                        if(z==-34&&wet==12)wetPoint=pos;
                    }
                    if(wadeStep){steps++;Verify(inShallows&&grounded,"step at water");}
                    was=inShallows;
                    if(i==(z==-44?143:222)){
                        yield return null;
                        WadePair($"{z}-game",inShallows);
                        var old=cam.transform.position;
                        var rotation=cam.transform.rotation;
                        cam.transform.position=pos+new Vector3(-.78f,2.56f,-3.22f);
                        cam.transform.LookAt(pos+Vector3.up*.78f);
                        WadePair($"{z}-near",inShallows);
                        if(z==-34){
                            TideArt.ReduceMotion(true);
                            var calm=Picture("wade-calm",1280,720,true);
                            Shader.SetGlobalVectorArray(WadeWaves,new Vector4[WadeSlots]);
                            var quiet=Picture(null,1280,720,true);
                            Shader.SetGlobalVectorArray(WadeWaves,wadeWaves);
                            int count=0;
                            for(int n=0;n<calm.Length;n++)if(PixelDelta(calm[n],quiet[n])>6)count++;
                            Verify(count==0,"calm suppresses traveling fronts");
                            TideArt.ReduceMotion(false);
                        }
                        cam.transform.SetPositionAndRotation(old,rotation);
                    }
                }
                Debug.Log($"WADE summary z={z} wet={wet} events={steps}");
                if(z==-34)Verify(wet>20&&steps>2,"bank to water via real motor");
                if(z==-44||z==-32)Verify(wet==0&&steps==0,"stone crossing remains dry");
            }
            ResetPlace(Area.spawn,0);TickQA(186,Vector2.up);TickQA(15);
            Debug.Log("WADE approach north="+(pos-HomeValley.Offset));
            TickQA(227,Vector2.left);
            Debug.Log("WADE approach west="+(pos-HomeValley.Offset)+" wet="+inShallows);
            Verify(grounded&&inShallows,"continuous walk from spawn to water");
            var latest=wadeWaves[(wadeNext+WadeSlots-1)%WadeSlots];
            int last=(wadeNext+WadeSlots-1)%WadeSlots;
            TickQA(4);
            Verify(wadeWaves[last].z>latest.z&&wadeWaves[last].y<latest.y,"expansion and downstream drift");
            TickQA(96);
            Verify(inShallows&&!wadeStep,"wet feet, still");
            for(int i=0;i<WadeSlots;i++)Verify(wadeWaves[i].w==0,"idle decay");
            Picture("wade-idle");
            tapJump=true;TickQA(1);
            Verify(!grounded&&!inShallows&&!wadeStep,"takeoff dry");
            int midair=0;
            while(!grounded&&midair<120){
                TickQA(1);midair++;
                if(!grounded)Verify(!inShallows&&!wadeStep,"no wake midair");
            }
            Verify(grounded&&inShallows&&wadeStep,"landing splash");
            Debug.Log($"WADE jump airborne={midair} landing={wadeStep}");
            WadePerf(wetPoint,true);
            ResetPlace(Area.spawn,0);
            Verify(!inShallows&&!wadeStep&&Shader.GetGlobalVector(WadeBounds)==Vector4.zero,"reset clears shader");
            WadePerf(Area.spawn,false);
            foreach(var bridge in new[]{new Vector3(-11.042f,.583f,-32),new Vector3(-4.958f,1.287f,248),new Vector3(-2.598f,3.713f,233)}){
                float clearance=float.PositiveInfinity;
                for(int k=-3;k<=3;k++){
                    ResetPlace(HomeValley.Offset+bridge+Vector3.right*(1.53f*k),0);
                    TickQA(4);
                    var feet=pos-HomeValley.Offset;
                    float top=ValleyGround.WaterLevel(feet);
                    clearance=Min(clearance,feet.y-top);
                    Verify(grounded&&!inShallows&&!wadeStep&&feet.y>top,"dry bridge or ford");
                }
                Debug.Log($"WADE bridge z={bridge.z} seven dry samples, min clearance={clearance:F3}");
            }
            Verify(ValleyGround.WaterLevel(new Vector3(-30,0,14))<2,"excluded waterfall");
            Verify(!ShaderUtil.ShaderHasError(shader),"no shader errors after render");
            ResetPlace(Area.spawn,0);TickQA(3);
            WadeCompile(shader);
            Debug.Log("WADE done");
        }

        void WadeCompile(Shader shader)
        {
            var pass=ShaderUtil.GetShaderData(shader).GetSubshader(0).GetPass(0);
            foreach(var target in new[]{BuildTarget.WebGL,BuildTarget.Android})
            foreach(var platform in new[]{ShaderCompilerPlatform.GLES3x,ShaderCompilerPlatform.Vulkan}){
                if(target==BuildTarget.WebGL&&platform==ShaderCompilerPlatform.Vulkan)continue;
                int compiled=0;
                foreach(var stage in new[]{ShaderType.Vertex,ShaderType.Fragment})
                foreach(string fog in new[]{"","FOG_LINEAR","FOG_EXP","FOG_EXP2"}){
                    var result=pass.CompileVariant(stage,fog==""?new string[0]:new[]{fog},platform,target);
                    if(!result.Success)foreach(var message in result.Messages)Debug.LogWarning(message.message);
                    // GLES and Vulkan package both stages in the vertex response.
                    Verify(result.Success,"compile "+target+" "+platform+" "+stage+" "+fog);
                    if(stage==ShaderType.Vertex){
                        Verify(result.ShaderData.Length>0,"nonempty shader program");
                        if(fog=="FOG_LINEAR")
                            System.IO.File.WriteAllBytes(System.IO.Path.Combine(Proof,$"wade-{target}-{platform}.bin"),result.ShaderData);
                        compiled++;
                    }
                    Debug.Log($"WADE stage {target} {platform} {stage} {fog} success={result.Success} bytes={result.ShaderData.Length}");
                }
                Debug.Log($"WADE compiled {target} {platform} variants={compiled}");
            }
        }

        void WadePair(string label,bool expectWet)
        {
            // The isolated rig may supply a renamed pre-change shader. Otherwise
            // compare the current pass with and without the local wake uniforms.
            var original=Resources.Load<Shader>("ValleyGround/ValleyWadeBaseline");
            var active=Resources.Load<Shader>("ValleyGround/ValleyWater");
            Material water=null;
            if(original)foreach(var renderer in field.root.GetComponentsInChildren<MeshRenderer>()){
                if(renderer.sharedMaterial&&renderer.sharedMaterial.shader==active){
                    water=renderer.sharedMaterial;break;
                }
            }
            var bounds=Shader.GetGlobalVector(WadeBounds);
            Color32[] before;
            try{
                if(water)water.shader=original;
                else Shader.SetGlobalVector(WadeBounds,Vector4.zero);
                before=Picture("wade-before-"+label,1280,720,true);
            }finally{
                if(water)water.shader=active;
                Shader.SetGlobalVector(WadeBounds,bounds);
            }
            var after=Picture("wade-after-"+label,1280,720,true);
            int changed=0;
            for(int i=0;i<after.Length;i++)if(PixelDelta(after[i],before[i])>24)changed++;
            Debug.Log($"WADE image {label} original={(bool)water} wet={expectWet} changed={changed}/{after.Length}");
            if(expectWet)Verify(changed>100&&changed<after.Length/3,"visible local water response");
            else Verify(changed==0,"dry view unchanged");
        }

        void WadePerf(Vector3 origin,bool wet)
        {
            const int n=10000;
            ResetPlace(origin,0);
            pace=3.23f;
            for(int i=0;i<100;i++)TickWade(Step);
            var timer=System.Diagnostics.Stopwatch.StartNew();
            long initial=System.GC.GetAllocatedBytesForCurrentThread();
            for(int i=0;i<n;i++){
                pos.z=origin.z+.01f*(i%10);
                TickWade(Step);
            }
            long bytes=System.GC.GetAllocatedBytesForCurrentThread()-initial;
            timer.Stop();
            Verify(inShallows==wet,"measurement state");
            Debug.Log($"WADE CPU wet={wet} ticks={n} elapsedMs={timer.Elapsed.TotalMilliseconds:F3} managedBytes={bytes}");
            Verify(bytes==0,"no managed tick allocations");
        }
    }
}
#endif

