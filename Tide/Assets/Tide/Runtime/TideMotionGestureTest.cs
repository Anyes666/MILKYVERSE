#if UNITY_EDITOR
using System.Collections.Generic;
using System.IO;
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        // Assert an actual sprint-to-attack interruption at each sampling
        // frequency, plus a warp straight out of the carry and a short tap.
        // No motor changes, cooldowns, rules, camera or save are involved.
        void MotionInterruptions(string dir,int hero)
        {
            var card=roster.cards[hero];
            var target=Instantiate(Resources.Load<GameObject>("Actors/"+card.id));
            var root=target.transform;
            root.localScale=Vector3.one*card.scale;
            root.position=Vector3.up*112;
            var rig=new TidePose(target,card.id);
            var spec=PoseProfile.Find(card.id);
            var nodes=MotionNodes(target);
            var skull=nodes["Head"];var left=nodes["Hand.L"];var right=nodes["Hand.R"];
            var line=nodes.TryGetValue("Line1.C",out var start)?start:null;
            var rest=nodes["Root"].GetComponentsInChildren<Transform>(true);
            var refP=new Vector3[rest.Length];var refQ=new Quaternion[rest.Length];var refS=new Vector3[rest.Length];
            for(int i=0;i<rest.Length;i++)
            {
                refP[i]=rest[i].localPosition;refQ[i]=rest[i].localRotation;refS[i]=rest[i].localScale;
            }
            using var csv=new StreamWriter(Path.Combine(dir,"interrupt.csv"));
            csv.WriteLine("hz,tapTicks,attackAt,attackProbeAge,peakHandStepMm,returnYaw,finalYaw,warpPositionMm,warpAngleDeg,warpScale,strokeLineScale");
            try
            {
                foreach(int hz in new[]{30,60,120})
                {
                    float dt=1f/hz,clock=0,distance=0,peak=0,angle=0,scale=0;
                    float Yaw()
                    {
                        var f=root.InverseTransformDirection(skull.forward);
                        return Atan2(f.x,f.z)*Rad2Deg;
                    }
                    float marker=RelayMark(hero,0);
                    var previousL=root.InverseTransformPoint(left.position);
                    var previousR=root.InverseTransformPoint(right.position);
                    void StepPose(float speed,float spin=0,float age=-1)
                    {
                        root.Rotate(0,spin,0);
                        var velocity=speed*root.forward;
                        root.position+=dt*velocity;
                        rig.Tick(dt,velocity,spin,true,false,age<0?"":spec.moves[0].clip,
                            Max(0,age),age<0?0:.42f);
                        var l=root.InverseTransformPoint(left.position);
                        var r=root.InverseTransformPoint(right.position);
                        peak=Max(peak,Max((l-previousL).magnitude,(r-previousR).magnitude)*card.scale*1000);
                        previousL=l;previousR=r;
                    }
                    rig.Snap();
                    StepPose(0);
                    int tap=RoundToInt(.067f*hz);
                    for(int i=0;i<tap;i++)StepPose(6.38f);
                    for(int i=0;i<hz/4;i++)StepPose(0);
                    for(int i=0;i<hz;i++)
                        StepPose(6.38f,i>=hz/3&&i<hz/3+hz/5?180f/(hz/5):0);
                    Verify(rig.GearQA==2,"sprint before interruption "+card.id+"/"+hz);
                    rig.SetMark(marker);
                    while(clock<marker-1e-6f)
                    {
                        clock+=dt;StepPose(0,0,clock);
                        Verify(rig.GearQA<0,"attack interrupted locomotion "+card.id+"/"+hz);
                    }
                    float cord=line?line.localScale.x:0;
                    Verify(!line||Abs(cord-1)<.0001f,"line recovered by attack "+card.id+"/"+hz);
                    for(int i=0;i<hz/2;i++)StepPose(6.38f);
                    root.SetPositionAndRotation(root.position+new Vector3(15,3,7),Quaternion.Euler(0,132,0));
                    rig.Snap();
                    for(int i=0;i<rest.Length;i++)
                    {
                        distance=Max(distance,1000*card.scale*(refP[i]-rest[i].localPosition).magnitude);
                        angle=Max(angle,Quaternion.Angle(refQ[i],rest[i].localRotation));
                        scale=Max(scale,(refS[i]-rest[i].localScale).magnitude);
                    }
                    Verify(distance<.1f&&angle<.12f&&scale<.0005f,"motion state after warp "+card.id+"/"+hz);
                    previousL=root.InverseTransformPoint(left.position);previousR=root.InverseTransformPoint(right.position);
                    for(int i=0;i<hz;i++)StepPose(6.38f);
                    float turn=0;
                    for(int i=0;i<6*hz;i++)
                    {
                        StepPose(0);
                        if(i>=3*hz&&i<4.5f*hz)turn=Min(turn,Yaw());
                    }
                    float finish=Yaw();
                    Verify(turn< -20&&Abs(finish)<26&&peak<1100,"recovery and finite wrists "+card.id+"/"+hz);
                    csv.WriteLine(System.FormattableString.Invariant($"{hz},{tap},{marker:F5},{clock:F5},{peak:F3},{turn:F3},{finish:F3},{distance:F5},{angle:F5},{scale:F7},{cord:F4}"));
                }
            }
            finally{target.SetActive(false);Destroy(target);}
        }

        // Optional, private analysis input. Only the selected test poses are
        // baked. Never package the resulting buffers or the head cache.
        sealed class MotionSkinTrace:System.IDisposable
        {
            readonly SkinnedMeshRenderer renderer;
            readonly Transform root;
            readonly Mesh baked;
            readonly BinaryWriter data;
            readonly List<Vector3> points=new List<Vector3>();
            public MotionSkinTrace(GameObject target,string id)
            {
                if(!id.StartsWith("tide_")||System.Environment.GetEnvironmentVariable("MILK_TIDE_SKIN_PROBES")!="1")return;
                var output=Path.GetFullPath("Builds/MotionSkin");
                Directory.CreateDirectory(output);
                root=target.transform;
                renderer=target.GetComponentInChildren<SkinnedMeshRenderer>();
                baked=new Mesh{indexFormat=UnityEngine.Rendering.IndexFormat.UInt32};
                data=new BinaryWriter(File.Create(Path.Combine(output,id+".bin")));
                renderer.BakeMesh(baked);
                baked.GetUVs(1,points);
                data.Write(points.Count);
                foreach(var p in points){data.Write(p.x);data.Write(p.y);data.Write(p.z);}
            }
            public void Read(int tick)
            {
                if(data==null||tick%2==0)return;
                int frame=tick/2;
                if(!(frame>=299&&frame<=325||frame>=508&&frame<=534||frame>=598&&frame<=656&&frame%4==0||
                     frame is 240 or 357 or 385 or 391 or 394 or 409 or 433 or 450 or 453 or 456 or 459 or 470 or 502))return;
                renderer.BakeMesh(baked);baked.GetVertices(points);
                var matrix=Matrix4x4.Rotate(Quaternion.Inverse(root.rotation))*Matrix4x4.Translate(-root.position)*renderer.localToWorldMatrix;
                data.Write(frame);
                foreach(var local in points)
                {
                    var p=matrix.MultiplyPoint3x4(local);
                    data.Write(p.x);data.Write(p.y);data.Write(p.z);
                }
            }
            public void Dispose()
            {
                data?.Dispose();
                if(baked)UnityEngine.Object.Destroy(baked);
            }
        }

        sealed class MotionGestureTrace:System.IDisposable
        {
            readonly StreamWriter csv;
            readonly Transform root,head,chest,handL,hammer,hammerTip,skirt,skirtFront,swallow,rodTip,lineA,lineB,lineC,end,fish;
            readonly float floor;
            public MotionGestureTrace(Dictionary<string,Transform> nodes,Transform root,string dir)
            {
                Transform Find(string key)=>nodes.TryGetValue(key,out var t)?t:null;
                this.root=root;floor=root.position.y;head=Find("Head");chest=Find("Chest");
                handL=Find("Hand.L");hammer=Find("Hammer.R");hammerTip=Find("HammerTip.R");
                skirtFront=Find("Skirt1.FL");skirt=Find("Corolla.C")?Find("Skirt1.L"):null;swallow=Find("Swallow.R");rodTip=Find("RodTip.R");lineA=Find("Line1.C");
                lineB=Find("Line2.C");lineC=Find("Line3.C");end=Find("LineEnd.C");fish=Find("Fish.C");
                csv=new StreamWriter(Path.Combine(dir,"gesture.csv"));
                csv.WriteLine("tick,headYaw,chestYaw,hammerHeight,hammerVsChest,shaftToPalmMm,skirtToFingersMm,birdAheadOfHead,tipVsHead,cordLength,fishHeight");
            }
            public void Dispose()=>csv.Dispose();
            public void Read(int tick)
            {
                float Yaw(Transform part)
                {
                    var f=root.InverseTransformDirection(part.forward);
                    return Atan2(f.x,f.z)*Rad2Deg;
                }
                string F(float n)=>n.ToString("F5",System.Globalization.CultureInfo.InvariantCulture);
                string height="",offset="",shaft="",petal="",bird="",tip="",cord="",low="";
                if(hammer&&hammerTip)
                {
                    height=F(hammerTip.position.y-floor);
                    offset=F(hammerTip.position.y-chest.position.y);
                    shaft=F(1000*Vector3.Distance(hammer.TransformPoint(new Vector3(-.051f,-.034f,.074f)),
                        handL.TransformPoint(new Vector3(.001f,-.046f,.023f))));
                }
                if(skirt&&skirtFront)
                {
                    var edge=.8211185f*skirt.TransformPoint(new Vector3(-.137958f,-.112115f,.028552f))+
                             .1788815f*skirtFront.TransformPoint(new Vector3(-.156703f,-.112115f,-.016703f));
                    petal=F(1000*Vector3.Distance(edge,handL.TransformPoint(new Vector3(-.029857f,-.056421f,.005983f))));
                }
                if(swallow)bird=F(Vector3.Dot(swallow.position-head.position,root.forward));
                if(rodTip&&lineA&&lineB&&lineC&&end&&fish)
                {
                    var join=rodTip.TransformPoint(new Vector3(-.087f,.077f,-.103f));
                    tip=F(join.y-head.position.y);
                    cord=F(Vector3.Distance(join,lineA.position)+Vector3.Distance(lineA.position,lineB.position)+
                        Vector3.Distance(lineB.position,lineC.position)+Vector3.Distance(lineC.position,end.position));
                    low=F(fish.position.y-floor);
                }
                csv.WriteLine($"{tick},{F(Yaw(head))},{F(Yaw(chest))},{height},{offset},{shaft},{petal},{bird},{tip},{cord},{low}");
            }
        }

        // Orthogonal checks use exactly the same skeleton sample and lens.
        void MotionAngles(string dir,int frame,float heading,Vector3 subject,float span)
        {
            foreach(int side in new[]{0,45,90,180,-90})
            {
                MotionStudioCamera(subject,span,heading+180+side,1);
                MotionFrame(Path.Combine(dir,$"pose_{frame:D4}_{side}.jpg"),512,512);
            }
        }

        // Fixed 1 metre grid, with 20 cm ticks cut into the major crossings.
        // Geometry is on the world floor. It never follows the camera or actor.
        sealed class MotionRuler:System.IDisposable
        {
            readonly GameObject stage;
            readonly Mesh mesh;
            readonly Material mat;
            public MotionRuler(Transform studio,float height)
            {
                stage=new GameObject("QA metre grid");
                stage.transform.SetParent(studio,false);
                stage.transform.position=Vector3.up*height;
                var points=new List<Vector3>();
                var colors=new List<Color32>();
                var indices=new List<int>();
                void Strip(float x,float z,float dx,float dz,float y,Color32 color)
                {
                    int k=points.Count;
                    points.Add(new Vector3(x,y,z));points.Add(new Vector3(x,y,z+dz));
                    points.Add(new Vector3(x+dx,y,z+dz));points.Add(new Vector3(x+dx,y,z));
                    for(int i=0;i<4;i++)colors.Add(color);
                    indices.Add(k);indices.Add(k+1);indices.Add(k+2);
                    indices.Add(k+2);indices.Add(k+3);indices.Add(k);
                }
                Color32 floor=new Color32(29,53,65,159),major=new Color32(139,204,201,137);
                Color32 minor=new Color32(94,157,164,89),tick=new Color32(196,232,216,165);
                Strip(-162,-166,324,320,-.006f,floor);
                for(int i=-31;i<19;i++)
                    Strip(i-.006f,-44,.012f,63,-.004f,i%5==0?major:minor);
                for(int j=-44;j<19;j++)
                    Strip(-31,j-.006f,50,.012f,-.004f,j%5==0?major:minor);
                for(int x=-31;x<19;x++)for(int z=-44;z<19;z++)
                {
                    Strip(x-.025f,z-.025f,.05f,.05f,-.002f,tick);
                    for(int i=1;i<5;i++)
                    {
                        Strip(x+.2f*i-.005f,z-.036f,.010f,.072f,-.002f,minor);
                        Strip(x-.036f,z+.2f*i-.005f,.072f,.010f,-.002f,minor);
                    }
                }
                mesh=new Mesh{indexFormat=UnityEngine.Rendering.IndexFormat.UInt32};
                mesh.SetVertices(points);mesh.SetColors(colors);mesh.SetTriangles(indices,0);
                mat=new Material(Shader.Find("Sprites/Default"));
                stage.AddComponent<MeshFilter>().sharedMesh=mesh;
                var renderer=stage.AddComponent<MeshRenderer>();renderer.sharedMaterial=mat;
                renderer.shadowCastingMode=UnityEngine.Rendering.ShadowCastingMode.Off;
                renderer.receiveShadows=false;
            }
            public void Show()=>stage.SetActive(true);
            public void Hide()=>stage.SetActive(false);
            public void Dispose()
            {
                stage.SetActive(false);
                UnityEngine.Object.Destroy(stage);UnityEngine.Object.Destroy(mesh);UnityEngine.Object.Destroy(mat);
            }
        }

        void MotionRulerShot(string dir,int frame,Vector3 position,float height)
        {
            float depth=height*2.38f;
            var axis=Quaternion.Euler(18.6f,-132,0);
            var target=position+Up*height*.52f;
            cam.transform.SetPositionAndRotation(target-axis*Vector3.forward*depth,axis);
            cam.fieldOfView=34;
            float span=24*Tan(17*Deg2Rad);
            var board=studio.transform.GetChild(0);
            board.SetPositionAndRotation(cam.transform.position+cam.transform.forward*12,axis);
            board.localScale=new Vector3(span*16/9,span,1);
            MotionFrame(Path.Combine(dir,$"ruler_{frame:D4}.jpg"),960,540);
        }
    }
}
#endif
