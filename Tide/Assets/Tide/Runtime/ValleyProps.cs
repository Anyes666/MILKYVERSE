using System;
using System.Collections.Generic;
using System.IO;
using UnityEngine;
using UnityEngine.Rendering;

namespace Milk.Tide
{
    // ValleyProps.mjs converts the actual valley kit and rule-space placements.
    // A visit owns only the meshes seen during that visit. No static scene cache.
    [DefaultExecutionOrder(600)]
    [DisallowMultipleComponent]
    public sealed partial class ValleyProps : MonoBehaviour
    {
        const string Path = "ValleyProps/";
        const float TreeRange = 35;
        const int BatchSize = 96;
        const float CellSize = 40;
        const MeshUpdateFlags Direct = MeshUpdateFlags.DontRecalculateBounds | MeshUpdateFlags.DontValidateIndices;
        static readonly VertexAttributeDescriptor[] Format = {
            new VertexAttributeDescriptor(VertexAttribute.Position,VertexAttributeFormat.Float32,3),
            new VertexAttributeDescriptor(VertexAttribute.Normal,VertexAttributeFormat.SNorm8,4),
            new VertexAttributeDescriptor(VertexAttribute.Color,VertexAttributeFormat.UNorm8,4)
        };

        sealed class Shape
        {
            public string name;
            public int vertices,indices,count;
            public Bounds bounds;
            public Mesh mesh;
            public Material paint;
            public Matrix4x4[] batch;
        }

        struct Placement
        {
            public Shape near,far;
            public int kind;
            public Vector3 foot;
            public Matrix4x4 transform;
            public Bounds box;
            public float end2,split2;
        }

        sealed class Cell
        {
            public Vector3 center;
            public float range2;
            public readonly List<Placement> items = new List<Placement>();
        }

        struct Crown { public Vector3 foot; public int variant; public float scale; }
        readonly Dictionary<Vector2Int,Cell> cells = new Dictionary<Vector2Int,Cell>();
        readonly List<Crown> crowns = new List<Crown>();
        readonly Shape[] trees = new Shape[6], middle = new Shape[6];
        readonly Plane[] planes = new Plane[6];
        readonly List<UnityEngine.Object> owned = new List<UnityEngine.Object>();
        Shape[] shapes;
        Shape cottageTiles;
        TideLayout layout;
        Material[] paints;
        Material atlas,bedrock;
        Mesh woodland;
        Camera view;
        static readonly int BrushSight=Shader.PropertyToID("_BrushSight");
        Transform traveller;
        internal void BindView(Camera camera,Transform actor)
        {
            view=camera;traveller=actor;
            // Build may yield between props, the port and the valley. Start
            // can see the temporary horizon. Binding follows the last stage.
            SyncHorizon();
        }
#if UNITY_EDITOR
        internal static int sightComparison;
#endif
        bool dirty,instanced;
        int shadowCursor;
        float forestRange;
        static readonly float[] treeHeight={8.33f,7.62f,7.78f,8.60f,8.48f,8.95f};

        public static void Build(TideLayout w, Vector3 offset)
        {
            var garden=w.root.gameObject.AddComponent<ValleyProps>();
            foreach(var step in garden.ReadSteps(w,offset)){}
        }

        // A small garden only reads mesh declarations, never the valley's
        // placements, terrain or collision stream. All state is local to w.root.
        static ValleyProps Orchard(TideLayout w)
        {
            var garden=w.root.GetComponent<ValleyProps>();
            if(garden)return garden;
            garden=w.root.gameObject.AddComponent<ValleyProps>();
            foreach(var step in garden.ReadSteps(w,Vector3.zero,true)){}
            return garden;
        }

        internal static void GardenTree(TideLayout w,TideArt art,Vector3 foot,float height,int variant,float yaw,bool outskirts)
        {
            var g=Orchard(w);
            float scale=height/treeHeight[variant];
            g.Plant(g.trees[variant],g.middle[variant],variant,1,foot,yaw,Vector3.one*scale,g.forestRange,
                outskirts?8:Mathf.Min(15,height*1.85f));
            // The pier planted its avenue directly before the outer belt was
            // built. Stamp those trees once as well, before TideArt.Finish.
            while(g.shadowCursor<g.crowns.Count){
                var c=g.crowns[g.shadowCursor++];
                art.TreeShade(c.foot,treeHeight[c.variant]*Mathf.Abs(c.scale));
            }
        }

        // World-space foot, Unity degrees.
        public static void Tree(TideLayout w,Vector3 worldBase,int variant,float scale=1f,float yaw=0f,bool solid=true)
        {
            var g=Orchard(w);
            if(variant<0||variant>5||scale<=0)throw new ArgumentOutOfRangeException(nameof(variant));
            g.Plant(g.trees[variant],g.middle[variant],variant,1,worldBase,yaw,Vector3.one*scale,g.forestRange,15);
            if(!solid)return;
            var trunk=new GameObject("谷木 · 树干"){layer=9};
            trunk.transform.SetParent(w.root,false);
            trunk.transform.position=worldBase;
            var wall=trunk.AddComponent<CapsuleCollider>();
            wall.radius=.34f*scale;wall.height=6.7f*scale;wall.center=Vector3.up*(2.65f*scale);
        }

        static byte[] ReadBytes(string key,string folder=Path)
        {
            var asset=Resources.Load<TextAsset>(folder+key);
            if(!asset)throw new InvalidDataException("Missing valley mesh "+key);
            var bytes=asset.bytes;
            Resources.UnloadAsset(asset);
            return bytes;
        }

        static Vector3 V(BinaryReader r)=>new Vector3(r.ReadSingle(),r.ReadSingle(),r.ReadSingle());

        internal System.Collections.IEnumerable ReadSteps(TideLayout w,Vector3 offset,bool gardenOnly=false)
        {
            instanced=SystemInfo.supportsInstancing;
            var template=Resources.Load<Material>(Path+"Paint");
            layout=w;
            paints=new Material[gardenOnly?4:7];
            for(int i=0;i<paints.Length;i++){
                paints[i]=new Material(template){enableInstancing=instanced};
                paints[i].SetFloat("_Kind",i>=4?1:i);
                if(i==2&&!gardenOnly)paints[i].EnableKeyword("VALLEY_HERB");
                if(i>=4){
                    paints[i].EnableKeyword("VALLEY_GRAFT");
                    paints[i].SetFloat("_Species",i-4);
                    paints[i].SetTexture("_Brush",Resources.Load<Texture2D>("ValleyGround/Trail"));
                }
                owned.Add(paints[i]);
            }
            atlas=new Material(Resources.Load<Shader>(Path+"Crowns"));
            owned.Add(atlas);
            atlas.mainTexture=Resources.Load<Texture2D>(Path+"Canopy");
            forestRange=gardenOnly&&w.zone!=Shore.Pier?65:TreeRange;
            atlas.SetFloat("_Near",forestRange);

            using var r=new BinaryReader(new MemoryStream(ReadBytes("Map")));
            if(r.ReadInt32()!=0x3150564d)throw new InvalidDataException("Valley props version");
            shapes=new Shape[r.ReadInt32()];
            for(int i=0;i<shapes.Length;i++){
                var shape=new Shape{name=r.ReadString(),vertices=r.ReadInt32(),indices=r.ReadInt32()};
                shape.bounds.SetMinMax(V(r),V(r));
                shape.bounds.Expand(.4f);
                if(!gardenOnly&&shape.name.Length==5&&shape.name.StartsWith("Tree",StringComparison.Ordinal))
                    shape.bounds.Expand(.68f);
                shapes[i]=shape;
                if(gardenOnly&&shape.name.StartsWith("Tree",StringComparison.Ordinal)){
                    int variant=shape.name[shape.name.Length-1]-'0';
                    shape.paint=paints[1];
                    if(shape.name.Length==5)trees[variant]=shape;
                    else middle[variant]=shape;
                }
            }
            if(gardenOnly)yield break;
            yield return "ValleyProps.shapes";
            // Share one mineral wash across the original escarpments.
            // Cliff plants, old footprints and the two climbing surfaces
            // retain the original geometry and vertex streams.
            bedrock=new Material(paints[0]){enableInstancing=instanced};
            bedrock.EnableKeyword("VALLEY_STRATA");
            bedrock.SetTexture("_Brush",Resources.Load<Texture2D>("ValleyGround/Trail"));
            owned.Add(bedrock);
            int n=r.ReadInt32();
            for(int i=0;i<n;i++){
                if(i>0 && i%6500==0)yield return "ValleyProps.plants";
                var near=shapes[r.ReadInt32()];var far=shapes[r.ReadInt32()];
                int variant=r.ReadInt32(),kind=r.ReadInt32();
                Vector3 foot=V(r)+offset;
                float yaw=r.ReadSingle()*Mathf.Rad2Deg;
                Vector3 scale=V(r);
                float range=r.ReadSingle(),split=r.ReadSingle();
                r.ReadSingle(); // reserved
                if(kind==2&&ValleyCraft.ClearApron(foot))continue;
                near.paint=far.paint=paints[kind>3?0:kind];
                if(near.name.StartsWith("Cliff",StringComparison.Ordinal)&&
                    near.name.EndsWith("stone",StringComparison.Ordinal))near.paint=far.paint=bedrock;
                // Keep all five original tiers of overlapping ceramic tiles.
                // Only this instance has a walkable room below.
                if(near.name=="SupperHouse"&&ValleyCraft.IsCottage(foot)){
                    cottageTiles=new Shape{name=near.name,paint=near.paint,bounds=near.bounds,
                        vertices=near.vertices,indices=near.indices};
                    near=far=cottageTiles;
                }
                if(variant>=0){
                    trees[variant]=near;middle[variant]=far;
                    // Reserve the denser canopy for close inspection. The
                    // original mid mesh and distant atlas do not change.
                    split=Mathf.Min(split,12.75f);
                }
                foot=TideGame.RidgeFoot(foot);
                Plant(near,far,variant,kind,foot,yaw,scale,range,split);
            }
            shadowCursor=crowns.Count;
            for(int i=0;i<6;i++)
                trees[i].paint=paints[i==2||i==4?5:i==5?6:4];
            foreach(var step in ReadWalls(r,offset))yield return step;
            if(r.BaseStream.Position!=r.BaseStream.Length)throw new InvalidDataException("Valley props payload");
            yield return "ValleyProps.finish";
        }

        void Plant(Shape near,Shape far,int variant,int kind,Vector3 foot,float yaw,Vector3 scale,float end,float split)
        {
            var transformMatrix=Matrix4x4.TRS(foot,Quaternion.Euler(0,yaw,0),scale);
            if(kind==1){
                crowns.Add(new Crown{foot=foot,variant=variant,scale=scale.x*Mathf.Sign(transformMatrix.m00)});
                dirty=true;
            }
            var key=new Vector2Int(Mathf.FloorToInt(foot.x/CellSize),Mathf.FloorToInt(foot.z/CellSize));
            if(!cells.TryGetValue(key,out var cell)){
                cell=new Cell{center=new Vector3((key.x+.5f)*CellSize,0,(key.y+.5f)*CellSize)};
                cells.Add(key,cell);
            }
            var bounds=near.bounds;bounds.Encapsulate(far.bounds);
            Vector3 size=Vector3.Scale(bounds.size,scale);
            float side=Mathf.Sqrt(size.x*size.x+size.z*size.z);
            var box=new Bounds(transformMatrix.MultiplyPoint3x4(bounds.center),new Vector3(side,size.y,side));
            if(kind>=4)box=new Bounds(foot,Vector3.one*(2*size.magnitude));
            float reach=end+CellSize*.71f;
            cell.range2=Mathf.Max(cell.range2,reach*reach);
            cell.items.Add(new Placement{foot=foot,transform=transformMatrix,near=near,far=far,kind=kind,
                box=box,end2=end*end,split2=split*split});
        }

        // A broad blade has five sections. Index reordering places its
        // midrib at 2,1,6,8,10. Match its full topology, not a vertex stride:
        // Meadow2 interleaves seed heads. Only the two spare bytes change.
        static readonly byte[] bladeFaces = {
            0,2,1, 3,4,2, 2,4,1, 4,5,1, 1,5,6, 5,7,6, 6,7,8, 7,9,8,
            9,10,8, 11,12,10, 10,12,8, 12,13,8, 8,13,6, 13,14,6, 6,14,1, 1,14,0
        };
        // Signed across the actual taper, and arc length along the midrib.
        static readonly sbyte[] bladeU = {4,0,0,-4,-100,-127,0,-79,0,-2,0,2,79,127,100};
        static readonly byte[] bushV = {0,71,0,0,71,144,144,192,192,224,224,224,192,144,71};
        static readonly byte[] grassV = {0,64,0,0,64,135,135,188,188,224,224,224,188,135,64};

        static void MarkBlades(Shape shape,byte[] data)
        {
            bool bush=shape.name=="Shrub1"||shape.name=="Shrub3";
            if(!bush&&shape.name!="Meadow0"&&shape.name!="Meadow1"&&shape.name!="Meadow2")return;
            if(shape.vertices>65535||data.Length!=shape.vertices*20+shape.indices*2)return;
            var along=bush?bushV:grassV;
            int span=2*bladeFaces.Length;
            for(int i=shape.vertices*20;i<=data.Length-span;i+=6){
                int first=BitConverter.ToUInt16(data,i);
                if(first+15>shape.vertices)continue;
                int j=1;
                while(j<bladeFaces.Length&&BitConverter.ToUInt16(data,i+2*j)==first+bladeFaces[j])j++;
                if(j!=bladeFaces.Length)continue;
                // Vary vein spacing per leaf. Alpha 255 still means unmarked.
                int pitch=213+(first*7+3)%23;
                for(int k=0;k<15;k++){
                    int p=(first+k)*20;
                    data[p+15]=unchecked((byte)bladeU[k]);
                    data[p+19]=(byte)((along[k]*pitch+112)/224);
                }
                i+=span-6;
            }
        }

        Mesh Upload(Shape shape)
        {
            byte[] data=ReadBytes(shape.name);
            if(shape.paint==paints[2])MarkBlades(shape,data);
            if(paints.Length>4&&(shape.paint==paints[4]||shape.paint==paints[5]||shape.paint==paints[6]))
                data=Graft(shape,data);
            int offset=shape.vertices*20;
            // Retain the peach-coloured trees of the flower city and the
            // islands. Only retint upper warm foliage, never the shared GLB.
            if((layout.zone==Shore.City||layout.zone==Shore.Isles)&&
                (shape.name=="Tree3"||shape.name=="TreeMid3")){
                for(int i=0;i<offset;i+=20){
                    if(BitConverter.ToSingle(data,i+4)<2.1f)continue;
                    int red=data[i+16],green=data[i+17],blue=data[i+18];
                    if(red-green<24||green-blue<14)continue;
                    data[i+16]=(byte)Mathf.Min(255,red+29);
                    data[i+17]=(byte)Mathf.Min(255,green+7);
                    data[i+18]=(byte)Mathf.Min(255,green+10);
                }
            }
            var mesh=new Mesh{name=shape.name};
            owned.Add(mesh);
            mesh.SetVertexBufferParams(shape.vertices,Format);
            mesh.SetVertexBufferData(data,0,0,offset,0,Direct);
            if(shape.vertices>65535){
                var indices=new uint[shape.indices];
                Buffer.BlockCopy(data,offset,indices,0,indices.Length*4);
                mesh.SetIndexBufferParams(indices.Length,IndexFormat.UInt32);
                mesh.SetIndexBufferData(indices,0,0,indices.Length,Direct);
            }else{
                var indices=new ushort[shape.indices];
                Buffer.BlockCopy(data,offset,indices,0,indices.Length*2);
                if(shape==cottageTiles){
                    int kept=0;
                    bool AtEaves(int vertex){
                        int start=vertex*20;
                        float y=BitConverter.ToSingle(data,start+4);
                        if(y<2.515f)return false;
                        // Exclude the old opaque cap at r=2.20, while
                        // retaining the rolled outer tiles at the same level.
                        if(Mathf.Abs(y-2.67f)>.002f)return true;
                        float x=BitConverter.ToSingle(data,start),z=BitConverter.ToSingle(data,start+8);
                        return x*x+z*z>5;
                    }
                    for(int j=0;j<indices.Length;j+=3){
                        if(!AtEaves(indices[j])||!AtEaves(indices[j+1])||!AtEaves(indices[j+2]))continue;
                        indices[kept++]=indices[j];indices[kept++]=indices[j+1];indices[kept++]=indices[j+2];
                    }
                    shape.indices=kept;
                }
                mesh.SetIndexBufferParams(shape.indices,IndexFormat.UInt16);
                mesh.SetIndexBufferData(indices,0,0,shape.indices,Direct);
            }
            mesh.subMeshCount=1;
            mesh.SetSubMesh(0,new SubMeshDescriptor(0,shape.indices){bounds=shape.bounds,vertexCount=shape.vertices},Direct);
            mesh.bounds=shape.bounds;
            mesh.UploadMeshData(true);
            return mesh;
        }

        void Flush(Shape shape)
        {
            if(!shape.mesh)shape.mesh=Upload(shape);
            var args=new RenderParams(shape.paint){camera=view,shadowCastingMode=ShadowCastingMode.Off,
                receiveShadows=false,lightProbeUsage=LightProbeUsage.Off,reflectionProbeUsage=ReflectionProbeUsage.Off};
            if(instanced&&shape.count>1)
                Graphics.RenderMeshInstanced(args,shape.mesh,0,shape.batch,shape.count);
            else for(int j=0;j<shape.count;j++)Graphics.RenderMesh(args,shape.mesh,0,shape.batch[j]);
            shape.count=0;
        }

        // Small orchards use their own layout and are never rebound.
        void Start()=>SyncHorizon();
        void SyncHorizon()
        {
            var air=new Vector4(layout.fogStart,1f/Mathf.Max(layout.fogEnd-layout.fogStart,1),0,0);
            foreach(var mat in paints){mat.SetColor("_Mist",layout.mist);mat.SetVector("_Air",air);}
            if(bedrock){bedrock.SetColor("_Mist",layout.mist);bedrock.SetVector("_Air",air);}
            atlas.SetColor("_Mist",layout.mist);
            atlas.SetVector("_Air",air);
        }

        void OnEnable(){Camera.onPreCull+=BeforeCull;}
        void OnDisable(){Camera.onPreCull-=BeforeCull;}

        // RenderMesh submissions belong to one render, even when several
        // portrait comparisons render the same camera pose in a single frame.
        void BeforeCull(Camera camera)
        {
            if(!view)view=Camera.main;
            if(camera!=view||shapes==null||!atlas)return;
            if(dirty)BuildWoodland();
            GeometryUtility.CalculateFrustumPlanes(view,planes);
            Vector3 eye=view.transform.position;
            // The actor's projected height is larger than their width. Use
            // the same vertical scale in the shader's sight-line metric.
            Vector4 focus=Vector4.zero;
            if(traveller&&traveller.gameObject.activeInHierarchy){
                Vector3 aim=traveller.position-eye;
                aim.y=(aim.y+.86f)*.54f;
                focus=new Vector4(aim.x,aim.y,aim.z,1f/Mathf.Max(.001f,aim.sqrMagnitude));
            }
#if UNITY_EDITOR
            if(sightComparison==1||sightComparison==2)focus=Vector4.zero;
#endif
            if(traveller){
                paints[1].SetVector(BrushSight,focus);
                paints[2].SetVector(BrushSight,focus);
                // Native valley trees select a species-specific close LOD.
                // The distant and garden meshes use the shared tree paint.
#if UNITY_EDITOR
                if(sightComparison==3)focus=Vector4.zero;
#endif
                for(int i=4;i<paints.Length;i++)paints[i].SetVector(BrushSight,focus);
            }
            float t=Shader.GetGlobalFloat("_MilkTideStill")>.5f?0:Time.time;
            foreach(var cell in cells.Values){
                float x=eye.x-cell.center.x,z=eye.z-cell.center.z;
                if(x*x+z*z>cell.range2)continue;
                foreach(var item in cell.items){
                    x=eye.x-item.foot.x;z=eye.z-item.foot.z;
                    float d=x*x+z*z;
                    if(d>=item.end2||!GeometryUtility.TestPlanesAABB(planes,item.box))continue;
#if UNITY_EDITOR
                    if(sightComparison==2&&(item.kind==1||item.kind==2))continue;
#endif
                    Shape shape=d<item.split2?item.near:item.far;
                    if(shape.batch==null)shape.batch=new Matrix4x4[BatchSize];
                    var matrix=item.transform;
                    if(item.kind>=4){
                        float angle=item.kind==4?t*.92f:t*.78f+.17f*Mathf.Sin(t*1.6f);
                        matrix*=Matrix4x4.Rotate(Quaternion.AngleAxis(angle*Mathf.Rad2Deg,Vector3.forward));
                    }
                    shape.batch[shape.count++]=matrix;
                    if(shape.count==BatchSize)Flush(shape);
                }
            }
            foreach(var shape in shapes)if(shape.count>0)Flush(shape);
            if(cottageTiles!=null&&cottageTiles.count>0)Flush(cottageTiles);
            if(woodland)Graphics.RenderMesh(new RenderParams(atlas){camera=view,shadowCastingMode=ShadowCastingMode.Off,
                receiveShadows=false,lightProbeUsage=LightProbeUsage.Off},woodland,0,Matrix4x4.identity);
        }

        void OnDestroy()
        {
            foreach(var value in owned)if(value){
                if(Application.isPlaying)Destroy(value);else DestroyImmediate(value);
            }
            owned.Clear();
        }
    }
}
