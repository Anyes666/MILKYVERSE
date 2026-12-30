#if UNITY_EDITOR
using System;
using System.IO;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;
namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        IEnumerator ReadingRooms(string leaf)
        {
            while(loading)yield return null;
            Verify(field!=null&&field==hub&&page==Page.Play,"real pier");
            Verify(Checking&&Path.GetFileName(leaf)==leaf,"isolated detail capture");
            var folder=Path.Combine(Proof,"ReadingRooms",leaf);
            Directory.CreateDirectory(folder);
            cam.aspect=16f/9;TickQA(45);yield return null;
            fade=delayBanner=delayNote=0;
            Calm();Guard();FreshParty();ResetTrail();
            var meshes=Area.root.GetComponentsInChildren<MeshFilter>(true);
            long tris=0,verts=0;int count=0;
            var materials=new HashSet<Material>();
            foreach(var m in meshes)if(m.name.StartsWith("Tide ")&&m.sharedMesh!=null){
                var mesh=m.sharedMesh;verts+=mesh.vertexCount;count++;tris+=mesh.GetIndexCount(0)/3;
                materials.Add(m.GetComponent<Renderer>().sharedMaterial);
            }
            var walls=Area.root.GetComponentsInChildren<BoxCollider>(true);
            Debug.Log($"BOOK pier mesh={count} vertices={verts} triangles={tris} materials={materials.Count} boxes={walls.Length}");
            using(var w=new BinaryWriter(File.Create(Path.Combine(folder,"solids.bin"))))
            {
                void V3(Vector3 p){w.Write(p.x);w.Write(p.y);w.Write(p.z);}
                foreach(var item in walls){
                    var q=item.transform.rotation;
                    w.Write(item.gameObject.layer);
                    V3(item.center);V3(item.size);V3(item.transform.position);V3(item.transform.lossyScale);
                    w.Write(q.x);w.Write(q.y);w.Write(q.z);w.Write(q.w);
                    w.Write(item.enabled);w.Write(item.isTrigger);
                }
            }
            Verify(PierGarden.AuditBookwork(),"non-degenerate bindings");
            yield return null;
            Calm();Guard();FreshParty();ResetTrail();walking=false;cameraZoom=2.32f;
            void Go(string key,float x,float z,float view,float tilt=4){
                var target=new Vector3(x,.072f,z);
                bool reached=WalkTo(target,false);heldSprint=false;TickQA(16);
                cameraYaw=view;cameraTilt=tilt;TickQA(42);
                bool feet=grounded&&!Occupied(pos)&&Range(pos,target)<.48f&&Abs(pos.y-target.y)<.22f;
                Debug.Log($"BOOK WALK {key} arrived={reached} grounded={feet} at={pos:F4} cam={cam.transform.position:F4}");
                Picture(Path.Combine(folder,"walk-"+key));
                if(!reached||!feet)routeFaults++;
            }
            ResetPlace(new Vector3(-17,0,20.8f),0);TickQA(18);
            Go("lodge-lobby",-17,28,3,-10);
            Go("lodge-left",-20.43f,32.6f,-38,-11);
            Go("lodge-fire",-17.34f,31.72f,15,-18);
            Go("lodge-shelf",-12.90f,33.41f,20,-10);
            Go("lodge-turn",-15.48f,32.07f,115,13);
            Go("lodge-sofa",-15.23f,29.26f,46,6);
            Go("lodge-tea",-13.93f,27.75f,20,18);
            Go("lodge-exit",-17,21,180);
            Calm();Guard();FreshParty();ResetTrail();
            ResetPlace(new Vector3(-34,0,4.45f),180);TickQA(18);
            Go("library-enter",-34,-1.23f,180,-12);
            Go("library-fire",-33.66f,-2.65f,142,-18);
            Go("library-shelf",-30.36f,-2.84f,112,-14);
            Go("library-lounge",-33.5f,-2.74f,54,5);
            Go("library-cross",-35.82f,-2.83f,162,-12);
            Go("library-desk",-36.5f,-4.35f,156,15);
            Go("library-back",-36.18f,-2.93f,27,21);
            Go("library-lobby",-34.05f,-2.56f,9);
            Go("library-exit",-34,4.45f,0);
            Debug.Log($"BOOK WALK faults={routeFaults}");
            var savePosition=cam.transform.position;
            var saveRotation=cam.transform.rotation;
            foreach(var v in new (string key,Vector3 eye,Vector3 target)[]{
              ("035-entry",new Vector3(-34,1.69f,.9f),new Vector3(-34,1.98f,-4.1f)),
              ("035-shelf",new Vector3(-31.21f,1.88f,-2.8f),new Vector3(-29.49f,1.69f,-3.85f)),
              ("035-spines",new Vector3(-30.32f,1.996f,-2.61f),new Vector3(-29.475f,1.714f,-3.18f)),
              ("035-chair",new Vector3(-32.86f,1.45f,-2.46f),new Vector3(-30.6f,.95f,-1.25f)),
              ("035-page",new Vector3(-35.34f,1.71f,-.58f),new Vector3(-35.74f,.84f,-1.08f)),
              ("035-window",new Vector3(-35.23f,1.54f,-3.05f),new Vector3(-36.38f,1.72f,-5.8f)),
              ("035-mantel",new Vector3(-33.41f,2.92f,-2.26f),new Vector3(-32.53f,3.43f,-4.41f)),
              ("035-fire",new Vector3(-34.3f,1.11f,-.38f),new Vector3(-32.66f,2.15f,-4.28f)),
              ("097-entry",new Vector3(-17.55f,1.61f,26.18f),new Vector3(-16.68f,2.28f,33.1f)),
              ("097-shelf",new Vector3(-20.77f,1.82f,32.28f),new Vector3(-21.84f,2.05f,35f)),
              ("097-spines",new Vector3(-22.45f,2.29f,33.94f),new Vector3(-22.95f,2.03f,35f)),
              ("097-desk",new Vector3(-22.89f,1.62f,29.36f),new Vector3(-22.61f,1.15f,30.48f)),
              ("097-page",new Vector3(-13.55f,1.69f,28.45f),new Vector3(-13.19f,.884f,29.13f)),
              ("097-sofa",new Vector3(-14.18f,1.42f,27.38f),new Vector3(-12.61f,.97f,30.64f)),
              ("097-arm",new Vector3(-15.41f,1.4f,29.17f),new Vector3(-13.98f,1.02f,30.86f)),
              ("097-mantel",new Vector3(-17.61f,2.97f,30.86f),new Vector3(-17,3.53f,33.41f)),
              ("097-fire",new Vector3(-15.55f,1.34f,29.36f),new Vector3(-17,2.10f,33.42f))
            }){
                cam.transform.position=v.eye;cam.transform.LookAt(v.target);
                var planes=GeometryUtility.CalculateFrustumPlanes(cam);long visible=0;int draws=0,submitted=0;
                foreach(var m in meshes)if(m&&m.name.StartsWith("Tide ")&&m.sharedMesh&&GeometryUtility.TestPlanesAABB(planes,m.GetComponent<Renderer>().bounds)){
                    draws++;submitted+=m.sharedMesh.vertexCount;visible+=m.sharedMesh.GetIndexCount(0)/3;
                }
                Debug.Log($"BOOK DETAIL {v.key} camera={v.eye} target={v.target} visibleTris={visible} meshes={draws} vertices={submitted}");
                Picture(Path.Combine(folder,"detail-"+v.key),1440,810);
            }
            cam.transform.SetPositionAndRotation(savePosition,saveRotation);
            Verify(routeFaults==0,"room walks");
        }
    }
    public sealed partial class PierGarden
    {
        internal static bool AuditBookwork()
        {
            bool ok=true;
            foreach(int which in new[]{35,97}){
                var staging=new GameObject("book-mesh-inspection");staging.SetActive(false);
                var layout=new TideLayout(Shore.Pier,staging.transform);
                var art=new TideArt(layout);
                var p=new PierGarden(layout,art);
                if(which==35)p.BuildLibrary();
                else {p.Lodge();p.Hearth();}
                Debug.Log($"BOOK mesh {which} next={p.rng.Next()} {p.rng.Next()} {p.rng.Next()}");
                ok&=art.CheckBookMesh(which);
                UnityEngine.Object.Destroy(staging);
            }
            return ok;
        }
    }
    public sealed partial class TideArt
    {
        internal bool CheckBookMesh(int key)
        {
            int invalidNormals=0,nonfinite=0,invalidIndices=0,tiny=0,tris=0,verts=0,peak=0;
            foreach(var batch in batches) {
                tris+=batch.indices.Count/3;verts+=batch.points.Count;peak=Max(peak,batch.points.Count);
                if(batch.kind==Kind.Glow)continue;
                for(int i=0;i<batch.points.Count;i++){
                    float xyz=batch.points[i].sqrMagnitude;
                    if(float.IsNaN(xyz)||float.IsInfinity(xyz))nonfinite++;
                    float n=batch.normals[i].sqrMagnitude;
                    if(n<.001f||float.IsNaN(n)||float.IsInfinity(n))invalidNormals++;
                }
                foreach(var idx in batch.indices) if(idx<0||idx>=batch.points.Count) invalidIndices++;
                for(int i=0;i<batch.indices.Count;i+=3){
                    var a=batch.points[batch.indices[i]];
                    var b=batch.points[batch.indices[i+1]];
                    var c=batch.points[batch.indices[i+2]];
                    if(Vector3.Cross(b-a,c-a).sqrMagnitude<1e-12f)tiny++;
                }
            }
            Debug.Log($"BOOK AUDIT {key} vertices={verts} triangles={tris} batches={batches.Count} peakVertices={peak} invalidNormals={invalidNormals} nonfinite={nonfinite} invalidIndices={invalidIndices} tiny={tiny}");
            return invalidNormals==0&&nonfinite==0&&invalidIndices==0&&peak<65535;
        }
    }
}
#endif