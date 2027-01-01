#if UNITY_EDITOR
using System.Collections;
using System.Collections.Generic;
using System;
using System.IO;
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        // Run without touching the current party, cameras, save or world clock.
        void VerifyMotion()
        {
            // The first twelve models remain available for archived journeys.
            // They are not an eligible party or a selectable motion take.
            for (int i=0;i<12;i++)
            {
                var archive=Resources.Load<GameObject>("Actors/"+roster.cards[i].id);
                Verify(archive&&archive.GetComponent<Animation>()["Idle"]!=null,"archive model "+roster.cards[i].id);
            }
            for (int hero=12; hero<=24; ++hero)
            {
                var card=roster.cards[hero];
                var source=Resources.Load<GameObject>("Actors/"+card.id);
                Verify(source,"motion prefab "+card.id);
                var actor=Instantiate(source);
                actor.transform.localScale=Vector3.one*card.scale;
                actor.transform.position=Up*200;
                try
                {
                    var rig=new TidePose(actor,card.id);
                    var clips=actor.GetComponent<Animation>();
                    foreach (var key in new[]{"Walk","Run","Sprint","Start","Stop","TurnL","TurnR","Jump","Glide","Hurt","Idle","JabL","JabR","Bash","Charged","Slam","Burst"})
                        Verify(clips[key]!=null&&clips[key].length>0,card.id+" "+key);
                    var nodes=MotionNodes(actor);
                    foreach(int hz in new[]{30,60,120})
                    {
                        rig.Snap();
                        float dt=1f/hz;
                        foreach(float speed in new[]{0f,1.6f,3.23f,6.38f,0f})
                        {
                            for(int i=0;i<hz/6;i++)
                            {
                                var v=actor.transform.forward*speed;
                                actor.transform.position+=v*dt;
                                rig.Tick(dt,v,0,true,false,"",0,0);
                            }
                            int gear=speed==0?-1:speed<2?0:speed<4?1:2;
                            Verify(rig.GearQA==gear,card.id+" "+hz+"Hz gait "+speed);
                        }
                        rig.Tick(dt,Up*6,0,false,false,"",0,0);
                        rig.Tick(dt,Vector3.forward*5,-15,false,true,"",0,0);
                        rig.Tick(dt,Vector3.zero,0,true,false,"",0,0);
                        foreach(var name in new[]{"Head","Foot.L","Foot.R","Hand.L","Hand.R"})
                            Verify((nodes[name].position-actor.transform.position).sqrMagnitude<10,card.id+" contact "+name);
                    }
                }
                finally{actor.SetActive(false);Destroy(actor);}
            }
        }

        static Dictionary<string,Transform> MotionNodes(GameObject actor)
        {
            var result=new Dictionary<string,Transform>();
            foreach(var node in actor.GetComponentsInChildren<Transform>(true))result[node.name]=node;
            return result;
        }

        void MotionFrame(string file,int w=768,int h=432)
        {
            var rt=RenderTexture.GetTemporary(w,h,24,RenderTextureFormat.ARGB32,RenderTextureReadWrite.Default,2);
            var before=RenderTexture.active;
            var tex=new Texture2D(w,h,TextureFormat.RGB24,false);
            try
            {
                cam.targetTexture=rt;cam.aspect=(float)w/h;
                cam.Render();RenderTexture.active=rt;
                tex.ReadPixels(new Rect(0,0,w,h),0,0,false);
                File.WriteAllBytes(file,file.EndsWith(".png")?tex.EncodeToPNG():tex.EncodeToJPG(94));
            }
            finally
            {
                RenderTexture.active=before;cam.targetTexture=null;
                RenderTexture.ReleaseTemporary(rt);Destroy(tex);
            }
        }

        void MotionStudioCamera(Vector3 target,float height,float angle,float aspect)
        {
            cam.aspect=aspect;
            var q=Quaternion.Euler(0,angle,0);
            cam.transform.SetPositionAndRotation(target-q*Vector3.forward*4,q);
            cam.fieldOfView=2*Rad2Deg*Atan(height/8);
            var board=studio.transform.GetChild(0);
            board.SetPositionAndRotation(cam.transform.position+cam.transform.forward*12,cam.transform.rotation);
            board.localScale=new Vector3(height*3*aspect,height*3,1);
        }

        void MotionJawStress(GameObject bound,string dir,bool light=false)
        {
            var nodes=MotionNodes(bound);
            var skull=nodes["Head"];
            var renderer=bound.GetComponentInChildren<SkinnedMeshRenderer>();
            var mat=renderer.sharedMaterial;
            var a=mat.GetVector("_EyeL");var b=mat.GetVector("_EyeR");
            var eye=(a+b)*.5f;
            var size=mat.GetVector("_Face");
            float slope=mat.GetVector("_BlinkTiming").z;
            var baked=new Mesh();
            var saved=skull.localRotation;
            var scale=bound.transform.localScale;
            var pose=bound.transform.localRotation;
            bound.transform.localScale=Vector3.one;
            bound.transform.localRotation=Quaternion.identity;
            var samples=new List<int>();
            var initial=new List<Vector3>();
            var measure=new List<float>();
            try
            {
                renderer.BakeMesh(baked);
                var points=baked.vertices;
                var rest=new List<Vector3>();baked.GetUVs(1,rest);
                Verify(rest.Count==points.Length,"rest references "+selected);
                for(int i=0;i<points.Length;i++)
                {
                    var point=renderer.transform.TransformPoint(points[i]);
                    var p=rest[i];
                    float dx=p.x-eye.x;
                    float h=(p.y-eye.y-dx*slope)/size.y;
                    float depth=InverseLerp(size.z,size.w,p.z);
                    if(Abs(dx)>.46f*size.x || h>-.32f || h<-.85f || depth<.40f || p.z>size.w+size.y*.14f)continue;
                    samples.Add(i);initial.Add(skull.InverseTransformPoint(point));
                }
                Verify(samples.Count>10,"lower face references "+selected);
                using var trace=new StreamWriter(Path.Combine(dir,light?"jaw_travel.csv":"jaw.csv"));
                trace.WriteLine("headYaw,vertices,medianMm,p99Mm,worstMm");
                foreach(float side in new[]{-26f,26f})
                {
                    skull.localRotation=Quaternion.Euler(7,side,0)*saved;
                    renderer.BakeMesh(baked);points=baked.vertices;
                    measure.Clear();
                    for(int i=0;i<samples.Count;i++)
                    {
                        var now=renderer.transform.TransformPoint(points[samples[i]]);
                        measure.Add(scale.x*1000*Vector3.Distance(now,skull.TransformPoint(initial[i])));
                    }
                    measure.Sort();
                    int n=measure.Count;
                    trace.WriteLine(FormattableString.Invariant($"{side},{n},{measure[n/2]:F5},{measure[FloorToInt(.99f*(n-1))]:F5},{measure[n-1]:F5}"));
                }
            }
            finally
            {
                skull.localRotation=saved;
                bound.transform.localRotation=pose;
                bound.transform.localScale=scale;
                Destroy(baked);
            }
        }

        void MotionFieldHeads(string dir,int hero)
        {
            var card=roster.cards[hero];
            using var reader=new BinaryReader(File.OpenRead(Path.GetFullPath("Builds/HeadCache/"+card.id+".head")));
            reader.BaseStream.Position=12;
            var eye=new Vector3(reader.ReadSingle(),reader.ReadSingle(),reader.ReadSingle());
            float span=2*reader.ReadSingle()*card.scale;
            var center=body.transform.TransformPoint(eye);
            var camera=cam.transform;
            var origin=camera.position;var rotation=camera.rotation;
            float fov=cam.fieldOfView,aspect=cam.aspect;
            try
            {
                foreach(int angle in new[]{-45,0,45,180})
                {
                    var q=body.transform.rotation*Quaternion.Euler(0,180+angle,0);
                    camera.SetPositionAndRotation(center-q*Vector3.forward*4,q);
                    cam.fieldOfView=2*Rad2Deg*Atan(span/8);
                    MotionFrame(Path.Combine(dir,$"head_{angle}_3.png"),416,416);
                    if(card.id is "milu" or "serenna")
                    {
                        camera.position+=Up*(card.id=="milu"?.01f:-.05f);
                        cam.fieldOfView=2*Rad2Deg*Atan(.67f/8);
                        MotionFrame(Path.Combine(dir,$"wide_{angle}_3.png"),512,512);
                    }
                }
            }
            finally{camera.SetPositionAndRotation(origin,rotation);cam.fieldOfView=fov;cam.aspect=aspect;}
        }

        void MotionHeads(string dir)
        {
            var card=roster.cards[selected];
            string path=Path.GetFullPath("Builds/HeadCache/"+card.id+".head");
            if(!File.Exists(path))throw new FileNotFoundException("Run Tools/QA/Motion/prepare_heads.py first",path);
            using var stream=new BinaryReader(File.OpenRead(path));
            int count=stream.ReadInt32(),indices=stream.ReadInt32(),bytes=stream.ReadInt32();
            Vector3 Point()=>new Vector3(stream.ReadSingle(),stream.ReadSingle(),stream.ReadSingle());
            Vector3 eye=Point();
            float span=2*stream.ReadSingle()*card.scale;
            var vertices=new Vector3[count];var normals=new Vector3[count];var uvs=new Vector2[count];
            for(int i=0;i<count;i++){
                vertices[i]=Point();normals[i]=Point();
                uvs[i]=new Vector2(stream.ReadSingle(),stream.ReadSingle());
            }
            var faces=new int[indices];
            for(int i=0;i<indices;i++)faces[i]=stream.ReadInt32();
            var texture=new Texture2D(2,2,TextureFormat.RGBA32,true);
            var mesh=new Mesh{indexFormat=UnityEngine.Rendering.IndexFormat.UInt32};
            var raw=Child("QA Source",studio.transform);
            var bound=Instantiate(Resources.Load<GameObject>("Actors/"+card.id),studio.transform,false);
            var light=Instantiate(Resources.Load<GameObject>("Actors/"+card.id),studio.transform,false);
            var paint=new Material(Shader.Find("Milk/Tide/ActorToon"));
            try
            {
                Verify(texture.LoadImage(stream.ReadBytes(bytes),true),"source texture "+card.id);
                mesh.vertices=vertices;mesh.normals=normals;mesh.uv=uvs;mesh.triangles=faces;
                mesh.RecalculateBounds();mesh.UploadMeshData(true);
                raw.AddComponent<MeshFilter>().sharedMesh=mesh;
                paint.mainTexture=texture;paint.SetFloat("_InkWidth",0);
                raw.AddComponent<MeshRenderer>().sharedMaterial=paint;
                bound.GetComponent<Animation>().Stop();
                light.GetComponent<Animation>().Stop();
                var actors=new[]{raw,bound,exhibit,light};
                foreach(var obj in actors)
                {
                    obj.transform.localScale=Vector3.one*card.scale;
                    obj.transform.localRotation=Quaternion.Euler(0,180,0);
                }
                MotionJawStress(bound,dir);
                var surface=bound.GetComponentInChildren<SkinnedMeshRenderer>();
                var primary=surface.sharedMesh;
                var travel=Resources.Load<Mesh>("Travel/"+card.id);
                Verify(travel&&primary.bindposeCount==travel.bindposeCount&&
                    primary.subMeshCount==travel.subMeshCount,"travel rig "+card.id);
                // Keep distinct renderers. Unity's skin buffer cannot switch
                // vertex stride after a camera has drawn it in this frame.
                light.GetComponentInChildren<SkinnedMeshRenderer>().sharedMesh=travel;
                MotionJawStress(light,dir,true);
                Shader.SetGlobalFloat(PreviewSeconds,.01f);
                Vector3 center=bound.transform.TransformPoint(eye);
                foreach(int angle in new[]{-45,0,45,180})
                {
                    MotionStudioCamera(center,span,angle,1);
                    for(int k=0;k<actors.Length;k++){
                        for(int j=0;j<actors.Length;j++)actors[j].SetActive(j==k);
                        string column=k==3?"travel":k.ToString();
                        MotionFrame(Path.Combine(dir,$"head_{angle}_{column}.png"),416,416);
                        if(card.id is "milu" or "serenna")
                        {
                            if(card.id=="serenna"&&k==1)
                            {
                                var ink=new MaterialPropertyBlock();
                                ink.SetFloat("_InkWidth",0);
                                var originalLight=sun.transform.rotation;
                                try
                                {
                                    surface.SetPropertyBlock(ink);
                                    MotionFrame(Path.Combine(dir,$"edge_{angle}.png"),416,416);
                                    surface.SetPropertyBlock(null);
                                    sun.transform.rotation=Quaternion.LookRotation(new Vector3(.09f,-.10f,1));
                                    MotionFrame(Path.Combine(dir,$"light_{angle}.png"),416,416);
                                }
                                finally
                                {
                                    surface.SetPropertyBlock(null);
                                    sun.transform.rotation=originalLight;
                                }
                            }
                            var higher=center+Up*(card.id=="milu"?.01f:-.05f);
                            MotionStudioCamera(higher,.67f,angle,1);
                            MotionFrame(Path.Combine(dir,$"wide_{angle}_{column}.png"),512,512);
                            MotionStudioCamera(center,span,angle,1);
                        }
                    }
                }
            }
            finally
            {
                raw.SetActive(false);bound.SetActive(false);light.SetActive(false);exhibit.SetActive(true);
                Destroy(raw);Destroy(mesh);Destroy(paint);Destroy(texture);Destroy(bound);Destroy(light);
            }
        }

        sealed class GripTrace
        {
            readonly Transform prop;
            readonly Vector3 original;
            public float error, clearance=float.MaxValue;
            public GripTrace(GameObject avatar,string id)
            {
                var socket=id switch
                {
                    "mio"=>"Umbrella","milu"=>"Lantern","tide_hammer"=>"Hammer.R",
                    "tide_swift"=>"Letter.L","tide_reel"=>"Rod.R",_=>null
                };
                if(socket==null)return;
                prop=MotionNodes(avatar)[socket];
                original=MotionNodes(Resources.Load<GameObject>("Actors/"+id))[socket].localPosition;
            }
            public void Read(float y)
            {
                if(!prop)return;
                error=Max(error,Vector3.Distance(prop.position,prop.parent.TransformPoint(original)));
                if(prop.name=="Umbrella")
                    clearance=Min(clearance,prop.TransformPoint(new Vector3(-.0007f,-.649f,.003f)).y-y);
            }
            public string Record()=>prop?FormattableString.Invariant($"{prop.name},{error*1000:F4},")+
                (clearance==float.MaxValue?"":(clearance*1000).ToString("F3",System.Globalization.CultureInfo.InvariantCulture)):",,";
        }

        sealed class SoleTrace
        {
            readonly Transform foot;
            readonly Vector3[] probes;
            readonly bool left;
            Vector3 anchor;
            bool held;
            int previous=-1;
            public float worstDrift,lowest;
            public int samples;
            public SoleTrace(Dictionary<string,Transform> nodes,PoseProfile profile,bool left)
            {
                this.left=left;foot=nodes[left?"Foot.L":"Foot.R"];probes=left?profile.left:profile.right;
            }
            public void Read(TidePose rig,PoseProfile profile,float height,bool straight)
            {
                int gear=rig.GearQA;
                bool hold=false;
                if(gear>=0&&straight){
                    var step=profile.steps[gear];
                    float u=Repeat(rig.PhaseQA-(left?step.left:step.right)+.5f,1)-.5f;
                    hold=Abs(u)<=step.half;
                }
                if(hold){
                    var p=foot.position;p.y=0;
                    if(!held||previous!=gear)anchor=p;
                    worstDrift=Max(worstDrift,(p-anchor).magnitude);
                    foreach(var probe in probes)lowest=Min(lowest,foot.TransformPoint(probe).y-height);
                    samples++;
                }
                held=hold;previous=gear;
            }
        }

        IEnumerator MotionTrack(string dir,bool full,bool ruler=false,bool gesture=false)
        {
            var card=roster.cards[selected];
            exhibit.SetActive(false);Destroy(exhibit);
            exhibit=Instantiate(Resources.Load<GameObject>("Actors/"+card.id),studio.transform,false);
            exhibit.transform.localScale=Vector3.one*card.scale;
            var tr=exhibit.transform;
            var rig=new TidePose(exhibit,card.id);
            var profile=PoseProfile.Find(card.id);
            var nodes=MotionNodes(exhibit);
            var grip=new GripTrace(exhibit,card.id);
            // Select two independent visible ends. The hammer bearer wears
            // shorts, so probe her loose ribbon instead of a skirt joint.
            var (lockName,fabricName)=card.id switch
            {
                "sunny"=>("Curl2.L","Skirt2.B"),
                "eve"=>("Braid4.R","Skirt2.B"),
                "verna"=>("Hair4.C","Skirt4.L"),
                "peach"=>("Hair3.C","Skirt1.BL"),
                "aster"=>("Hair2.C","Skirt2.B"),
                "shiori"=>("Hair4.C","Skirt2.B"),
                "mio"=>("Braid4.L","Skirt2.B"),
                "milu"=>("Braid2.L","Cape2.L"),
                "serenna"=>("Hair3.C","Cape2.B"),
                "tide_hammer"=>("Hair3.L","Ribbon2.L"),
                "tide_swift"=>("Hair2.L","Cape2.L"),
                "tide_petal"=>("Hair3.C","Ribbon3.L"),
                "tide_reel"=>("Hair4.R","Ribbon3.R"),
                _=>throw new ArgumentException(card.id)
            };
            var lockTip=nodes[lockName];var fabricTip=nodes[fabricName];
            Quaternion lockBind=lockTip.localRotation,fabricBind=fabricTip.localRotation;
            using var lag=new StreamWriter(Path.Combine(dir,"settle.csv"));
            lag.WriteLine("tick,fromStop,speed,hair,fabric,hairDeg,fabricDeg,hipsYaw,chestYaw");
            var l=new SoleTrace(nodes,profile,true);var r=new SoleTrace(nodes,profile,false);
            var position=new Vector3(0,20,0);
            float speed=0,heading=180;
            tr.SetPositionAndRotation(position,Quaternion.Euler(0,heading,0));
            rig.Snap();
            using var meter=ruler||gesture?new MotionRuler(studio.transform,position.y):null;
            using var poses=new MotionGestureTrace(nodes,tr,dir);
            using var skin=gesture||full?new MotionSkinTrace(exhibit,card.id):null;
            using var trace=new StreamWriter(Path.Combine(dir,"track.csv"));
            trace.WriteLine("tick,x,y,z,yaw,speed,gear,phase,headY,footLY,footRY");
            for(int tick=0;tick<1440;tick++)
            {
                float t=tick*Step;
                float ask=t<3?0:t<7?1.6f:t<10?3.23f:t<17?6.38f:0;
                float face=t<8.3f?180:t<13?200:t<15?290:110;
                float change=Clamp(DeltaAngle(heading,face),-940*Step,940*Step);
                heading+=change;
                speed=MoveTowards(speed,ask,(ask>0?30:27)*Step);
                var v=Ahead(heading)*speed;
                position+=v*Step;
                tr.SetPositionAndRotation(position,Quaternion.Euler(0,heading,0));
                // Same clip span and lead-in as the motor after quarter-second stun.
                bool hit=!ruler&&!gesture&&tick>=1380&&tick<1395;
                rig.Tick(Step,v,change,true,false,hit?"Hurt":"",hit?.03f+(tick-1380)*Step:0,hit?.28f:0);
                bool cruise=(t>3.45f&&t<7)||(t>7.4f&&t<8.3f)||(t>8.7f&&t<10)||(t>10.5f&&t<13)||(t>13.5f&&t<15)||(t>15.5f&&t<17);
                grip.Read(position.y);
                if(tick>=990&&tick<=1140)
                {
                    var lockAngle=Quaternion.Angle(lockBind,lockTip.localRotation);
                    var clothAngle=Quaternion.Angle(fabricBind,fabricTip.localRotation);
                    float hips=DeltaAngle(heading,nodes["Hips"].eulerAngles.y);
                    float chest=DeltaAngle(heading,nodes["Chest"].eulerAngles.y);
                    lag.WriteLine(FormattableString.Invariant($"{tick},{t-17:F5},{speed:F4},{lockName},{fabricName},{lockAngle:F4},{clothAngle:F4},{hips:F4},{chest:F4}"));
                }
                l.Read(rig,profile,position.y,cruise);r.Read(rig,profile,position.y,cruise);
                trace.WriteLine(FormattableString.Invariant($"{tick},{position.x:F5},{position.y:F5},{position.z:F5},{heading:F4},{speed:F5},{rig.GearQA},{rig.PhaseQA:F6},{nodes["Head"].position.y:F6},{nodes["Foot.L"].position.y:F6},{nodes["Foot.R"].position.y:F6}"));
                poses.Read(tick);skin?.Read(tick);
                if(tick%2==0)continue;
                int frame=tick/2;
                bool key=frame is 307 or 314 or 321 or 357 or 386 or 409 or 433 or 502 or 515 or 520 or 530 or 540 or 589 or 620 or 640 or 705;
                if(gesture&&!key&&frame%15!=0&&!(frame>=299&&frame<=321)&&!(frame>=507&&frame<=541))continue;
                if(!full&&!ruler&&!gesture&&frame%10!=0&&!(frame>=504&&frame<534))continue;
                Shader.SetGlobalFloat(PreviewSeconds,t+Step);
                if(ruler||gesture&&key)MotionRulerShot(dir,frame,position,card.height);
                // SkinnedMeshRenderer may reuse an evaluated skin for an engine
                // frame. Angles of one pose may share it. Adjacent poses must not.
                if(ruler){yield return null;continue;}
                if(meter!=null)meter.Hide();
                if(key&&(full||gesture))MotionAngles(dir,frame,heading,position+Up*card.height*.52f,card.height*(card.id=="tide_reel"?1.86f:1.57f));
                float azimuth=SmoothStep(0,-82,(t-2)/3)+SmoothStep(0,-98,(t-6)/4);
                MotionStudioCamera(position+Up*card.height*.52f,card.height*1.48f,azimuth,16f/9);
                MotionFrame(Path.Combine(dir,$"move_{frame:D4}.jpg"));
                if(meter!=null)meter.Show();
                yield return null;
            }
            Verify(grip.error<=.001f&&grip.clearance>=-.001f,"track prop clearance "+card.id);
            File.WriteAllText(Path.Combine(dir,"grip.csv"),"take,socket,maxGripDriftMm,minFerruleHeightMm\ntrack,"+grip.Record()+"\n");
            File.WriteAllText(Path.Combine(dir,"contact.csv"),"id,side,supportSamples,maxHorizontalDriftMm,lowestRelativeMm\n"+
                FormattableString.Invariant($"{card.id},L,{l.samples},{l.worstDrift*1000:F3},{l.lowest*1000:F3}\n{card.id},R,{r.samples},{r.worstDrift*1000:F3},{r.lowest*1000:F3}\n"));
        }

        void MotionRehearsal(string dir)
        {
            using var log=new StreamWriter(Path.Combine(dir,"stage.csv"));
            log.WriteLine("hz,code,clip,age,expected,delayFrames");
            float fuel=runFuel;
            int hero=current,worldAction=act;
            float charge=power[selected],cooldown=coolE[selected],ultimate=coolQ[selected];
            foreach(int hz in new[]{30,60,120})
            {
                int plays=0;float dt=1f/hz;
                for(int request=4;request<=7;request++)
                {
                    PreviewMove(request);
                    for(int step=0;step<hz*4&&previewType>=0;step++)
                    {
                        StudioTick(dt);
                        if(!stageContact||stageAttack<0||(plays&(1<<stageAttack))!=0)continue;
                        plays|=1<<stageAttack;
                        var target=RelayMark(selected,stageAttack);
                        var clip=stageAttack==3?"Charged":roster.cards[selected].Move(stageAttack).clip;
                        Verify(recital==clip&&Abs(previewTime-target)<=dt+.00011f&&previewTime+.00011f>=target,
                               $"preview {selected} {stageAttack} at {hz}Hz");
                        log.WriteLine(FormattableString.Invariant($"{hz},{stageAttack},{recital},{previewTime:F6},{target:F6},{(previewTime-target)*hz:F4}"));
                    }
                    Verify(previewType<0,"preview recovery "+selected);
                }
                Verify(plays==63,"preview six releases "+selected);
            }
            Verify(current==hero&&act==worldAction&&runFuel==fuel&&power[selected]==charge&&
                coolE[selected]==cooldown&&coolQ[selected]==ultimate,"preview isolated "+selected);
        }

        IEnumerator MotionTakes()
        {
            string range=System.Environment.GetEnvironmentVariable("MILK_TIDE_MOTION_RANGE")??"12-24";
            string[] ids=range.Split('-');
            int start=int.Parse(ids[0]),stop=int.Parse(ids[ids.Length-1]);
            string mode=System.Environment.GetEnvironmentVariable("MILK_TIDE_MOTION_MODE")??"sample";
            bool full=mode=="full",ruler=mode=="ruler",gesture=mode=="gesture";
            Verify(start>=12&&stop<=24&&start<=stop,"motion range");
            string root=Path.Combine(Proof,full?"Motion13":ruler?"MotionRuler":gesture?"Gesture":mode=="before"?"JawBefore":"Motion13Sample");
            string take=Environment.GetEnvironmentVariable("TIDE_MOTION_TAKE");
            if(!string.IsNullOrEmpty(take)){
                Verify(System.Text.RegularExpressions.Regex.IsMatch(take,"^[a-zA-Z0-9_-]{2,40}$"),"motion path");
                root=Path.Combine(root,take);
                Verify(!Directory.Exists(root),"unique motion path");
            }
            bool enabledBefore=cam.enabled;
            cam.enabled=false;Time.captureFramerate=30;
            try
            {
                VerifyMotion();
                if(mode=="surfaces"||(full&&start==12))
                {
                    Directory.CreateDirectory(root);
                    var checks=MotionSurfaces(root);
                    while(checks.MoveNext())yield return checks.Current;
                    if(!full)yield break;
                }
                Begin();TickQA(25);frameCap=60;smallEffects=false;reduced=false;
                for(int hero=start;hero<=stop;hero++)
                {
                    var card=roster.cards[hero];
                    string dir=Path.Combine(root,card.id);
                    Directory.CreateDirectory(dir);
                    Calm();ResetTrail();ClearEffects();
                    book=new TideBook();FreshParty();
                    for(int seat=0;seat<4;seat++)book.party[seat]=12+(hero-12+seat)%13;
                    Equip(0,true);
                    ResetPlace(Area.spawn,Area.yaw);
                    Panel(Page.Party);Preview(hero);
                    Verify(exhibit&&samplePose!=null,"motion preview "+card.id);
                    portraitZoom=targetZoom=1;galleryYaw=0;TickQA(1);
                    if(mode=="rehearsal")
                    {
                        MotionRehearsal(dir);Panel(Page.Play);Trim();yield return null;continue;
                    }
                    if(gesture||full)MotionInterruptions(dir,hero);
                    if(gesture||ruler)
                    {
                        var strip=MotionTrack(dir,false,ruler,gesture);
                        while(strip.MoveNext())yield return strip.Current;
                        Panel(Page.Play);ResetPlace(Area.spawn,Area.yaw);TickQA(5);
                        Debug.Log("TIDE QA motion strip "+card.id);
                        Trim();yield return null;continue;
                    }
                    if(mode!="track")MotionHeads(dir);
                    yield return null;
                    if(mode=="faces"||mode=="before")
                    {
                        Panel(Page.Play);ResetPlace(Area.spawn,Area.yaw);TickQA(5);
                        yield return null; // Let the valley refresh chunks after leaving the studio.
                        MotionFieldHeads(dir,hero);
                        Trim();yield return null;continue;
                    }
                    if(full)
                    {
                        MotionRehearsal(dir);
                        Preview(hero);portraitZoom=targetZoom=1;galleryYaw=0;TickQA(1);
                    }
                    WarmRosterPortrait();
                    for(int frame=0;frame<60;frame++)
                    {
                        galleryYaw=-24+48*SmoothStep(0,1,frame/59f);
                        TickQA(2);
                        if(full||frame%3==0||frame>=10&&frame<=22)
                            MotionFrame(Path.Combine(dir,$"blink_{frame:D4}.jpg"));
                        yield return null;
                    }
                    var track=MotionTrack(dir,full);
                    while(track.MoveNext())yield return track.Current;
                    Panel(Page.Play);ResetPlace(Area.spawn,Area.yaw);TickQA(5);
                    yield return null; // Refresh the valley before taking a close-up.
                    if(mode!="track")MotionFieldHeads(dir,hero);
                    var fieldShot=MotionField(dir,full);
                    while(fieldShot.MoveNext())yield return fieldShot.Current;
                    Debug.Log("TIDE QA motion complete "+card.id);
                    Trim();
                    yield return null;
                }
            }
            finally{cam.enabled=enabledBefore;cam.ResetAspect();Time.captureFramerate=0;}
        }

        IEnumerator MotionField(string dir,bool full)
        {
            int original=current,mask=0;
            var from=pos;var facingBefore=yaw;
            ResetPlace(new Vector3(-97,2.646f,-20.6f),180);
            bool glideSeen=false,foldSeen=false,relaySeen=false;
            int combo=0;
            var grip=new GripTrace(body,Hero.id);
            var joints=MotionNodes(body);
            using var hands=new StreamWriter(Path.Combine(dir,"hands.csv"));
            hands.WriteLine("frame,act,age,mark,leftX,leftY,leftZ,rightX,rightY,rightZ");
            using var contacts=new StreamWriter(Path.Combine(dir,"release.csv"));
            contacts.WriteLine("code,tick,time,mark,errorSteps");
            using var log=new StreamWriter(Path.Combine(dir,"field.csv"));
            log.WriteLine("frame,hero,x,y,z,yaw,speed,grounded,span,sail,act,age,mark,fired");
            // One continuous take. Run up the ridge, jump off its lip, open
            // after the apex and deliberately fold over the lower platform.
            for(int i=-60;i<300;i++)
            {
                walking=i>=-33&&i<18;heldSprint=i>=37&&i<53;
                var input=i< -33?Vector2.zero:i< -17?Vector2.left:i<0?Vector2.right:
                          i<52||i>=66&&i<83||i>=277?Vector2.up:Vector2.zero;
                if(i==66||i==79||i==83||i==97)tapJump=true;
                if(i>=124&&combo<3&&(combo==0||act<0||fired&&CanCut)&&queued<0){AskMove(0);combo++;}
                if(i==187)AskMove(3);
                if(i==216)AskMove(4);
                if(i==248){power[current]=100;AskMove(5);} // Isolated QA fixture only.
                if(i==285)AskSeat(1);
                if(i==287)AskMove(0);
                for(int j=0;j<2;j++)
                {
                    TickQA(1,input);
                    if(current==original)grip.Read(pos.y);
                    else relaySeen|=act==0&&fired;
                    if(current==original&&act>=0&&fired&&(mask&(1<<act))==0)
                    {
                        contacts.WriteLine(FormattableString.Invariant($"{act},{i*2+j},{age:F6},{markTime:F6},{(age-markTime)/Step:F4}"));
                        mask|=1<<act;
                    }
                }
                Verify(field==hub&&!loading&&page==Page.Play,"motion field");
                if(current==original&&i>=120)
                {
                    Quaternion facing=Quaternion.Inverse(body.transform.rotation);
                    Vector3 l=facing*(joints["Hand.L"].position-body.transform.position);
                    Vector3 r=facing*(joints["Hand.R"].position-body.transform.position);
                    hands.WriteLine(FormattableString.Invariant($"{i},{act},{age:F4},{markTime:F4},{l.x:F4},{l.y:F4},{l.z:F4},{r.x:F4},{r.y:F4},{r.z:F4}"));
                }

                if(i>=66&&i<83)Verify(!gliding&&!wings.Visible,"motion launch stowed");
                if(i==79)Verify(GlidePrimed,"motion first falling tap");
                if(i==83)Verify(gliding&&wings.Visible,"motion second falling tap");
                if(i==97)Verify(!grounded&&!gliding&&!wings.Visible,"motion manual fold");
                glideSeen|=gliding&&wings.Visible&&wings.Glide==1;
                foldSeen|=glideSeen&&grounded&&!wings.Visible&&Abs(pos.y+.65f)<.1f;
                log.WriteLine(FormattableString.Invariant($"{i},{current},{pos.x:F4},{pos.y:F4},{pos.z:F4},{yaw:F3},{pace:F3},{grounded},{wings.Span:F3},{wings.Glide:F3},{act},{age:F4},{markTime:F4},{fired}"));
                if(!full&&i%5!=0)continue;
                string file=Path.Combine(dir,i<0?$"lead_{i+60:D4}.jpg":$"field_{i:D4}.jpg");
                if(i>=66&&i<124||i>=277)MotionFrame(file);
                else ShootReelSide(()=>MotionFrame(file),i>=124,SmoothStep(0,1,-i/32f));
                yield return null;
            }
            if(original==18)Verify(grip.clearance>=-.001f,"umbrella clears landing plane");
            Debug.Log($"TIDE QA motion field hero={original} contacts={mask} glide={glideSeen} fold={foldSeen} swapped={current!=original} relay={relaySeen}");
            File.AppendAllText(Path.Combine(dir,"grip.csv"),"field,"+grip.Record()+"\n");
            Verify(grip.error<=.001f,"field prop grip "+original);
            Verify(glideSeen&&foldSeen&&current!=original&&mask==63&&relaySeen,"motion jump glide combo swap");
            ResetPlace(from,facingBefore);
        }
    }
}
#endif
