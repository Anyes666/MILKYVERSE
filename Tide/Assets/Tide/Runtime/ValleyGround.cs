using System;
using System.Collections.Generic;
using System.IO;
using UnityEngine;
using UnityEngine.Rendering;
using Unity.Collections;

namespace Milk.Tide
{
    // The same triangle list drives the visual surface, player rays and the
    // placement queries used by props. Only Unity objects receive the offset.
    [DisallowMultipleComponent]
    public sealed partial class ValleyGround : MonoBehaviour
    {
        const string Path = "ValleyGround/";
        const int Ridge=1, Rock=2, Detail=3, Water=4, Barrier=5, Seabed=6;
        static HeightField field;
        static ValleyGround owner;

        public static float Height(float x, float z)
        {
            if(field==null)foreach(var step in PrepareHeights()){}
            return field.At(x,z);
        }

        // Publish only a fully indexed surface, including during synchronous editor queries.
        internal static System.Collections.IEnumerable PrepareHeights()
        {
            if(field!=null)yield break;
            var next=new HeightField();
            foreach(var step in next.ReadSteps())yield return step;
            if(field==null)field=next;
        }

        // StopCoroutine need not dispose nested iterators. The root also owns
        // the temporary relief asset while its borrowed words span frames.
        TerrainReader pending;
        void OnDestroy()
        {
            pending?.Dispose();
            pending=null;
            if(owner!=this)return;
            field=null;
            owner=null;
        }

        static T Load<T>(string name) where T:UnityEngine.Object
        {
            var item=Resources.Load<T>(Path+name);
            if(!item)throw new InvalidDataException("Missing "+Path+name);
            return item;
        }

        static BinaryReader Open(string name)
        {
            var source=Load<TextAsset>(name);
            var stream=new MemoryStream(source.bytes,false);
            Resources.UnloadAsset(source);
            return new BinaryReader(stream);
        }

        public static void Build(TideLayout w,Vector3 offset)
        {
            foreach(var step in BuildSteps(w,offset)){}
        }

        internal static System.Collections.IEnumerable BuildSteps(TideLayout w,Vector3 offset)
        {
            var root=new GameObject("原谷 · 山川");
            root.transform.SetParent(w.root,false);
            root.transform.localPosition=offset;
            var site=owner=root.AddComponent<ValleyGround>();
            var art=new TideArt(w);
            var shader=Load<Shader>("ValleyPaint");
            var water=Load<Shader>("ValleyWater");
            var materials=new Material[Water+1];
            var ground=Load<Texture2D>("Ground");
            yield return "ValleyGround.ground";
            var stone=Load<Texture2D>("Stone");
            var trail=Load<Texture2D>("Trail");
            var source=Resources.Load<TextAsset>("OldValley/Footpaths");
            var tracks=new Texture2D(2048,2048,TextureFormat.R8,true,true){name="原谷 · 旧径",wrapMode=TextureWrapMode.Clamp};
            art.Own(tracks);
            if(!source)throw new InvalidDataException("Missing path mask");
            try{
                var mask=source.GetData<byte>();
                if(mask.Length!=tracks.width*tracks.height)throw new InvalidDataException("Invalid path mask size");
                tracks.SetPixelData(mask,0);tracks.Apply(true,true);
            }finally{Resources.UnloadAsset(source);}
            ground.wrapMode=TextureWrapMode.Clamp;
            trail.wrapMode=stone.wrapMode=TextureWrapMode.Repeat;
            trail.anisoLevel=stone.anisoLevel=4;
            for(int i=0;i<materials.Length;i++){
                var m=materials[i]=new Material(i==Water?water:shader);
                art.Own(m);
                m.SetTexture("_Trail",trail);
                m.SetTexture("_Ground",ground);
                if(i==Water)continue;
                m.SetTexture("_Tracks",tracks);
                m.SetTexture("_Stone",stone);
                if(i==Ridge)m.EnableKeyword("VALLEY_RIDGE");
                if(i==Rock||i==Detail)m.EnableKeyword("VALLEY_DETAIL");
            }

            yield return "ValleyGround.materials";
            using(var br=site.pending=new TerrainReader()){
                if(br.ReadInt32()!=0x56473131)throw new InvalidDataException("Unexpected valley relief format");
                int count=br.ReadInt32();
                int begin=br.cursor;
                for(int i=0;i<count;i++){
                    Tile(br,root.transform,art,materials);
                    // Tile sizes and collider work vary widely. Stop only after
                    // mesh upload, never while borrowing a scratch vertex range.
                    if(i+1<count && br.cursor-begin>=650000 && br.words.Length-br.cursor>=390000){
                        begin=br.cursor;
                        yield return "ValleyGround.relief";
                        if(!site||site!=owner)throw new InvalidOperationException("Stale valley relief");
                    }
                }
                int buildings=br.ReadInt32();
                for(int i=0;i<buildings;i++){
                    Vector3 foot=Point(br)+offset;
                    float radius=br.ReadSingle(),height=br.ReadSingle();
                    art.Block(foot+Vector3.up*(height*.5f),new Vector3(radius*1.53f,height,radius*1.53f));
                }
                // Frame, planks and ford boulders come from the original GLBs.
                Vector3 deck=Point(br)+offset;
                art.Walk(deck-Vector3.up*.09f,new Vector3(15.22f,.18f,2.51f),Quaternion.identity);
                for(int side=-1;side<=1;side+=2)
                    art.Block(deck+new Vector3(0,.51f,side*1.39f),new Vector3(15.12f,1.13f,.19f));
                int stones=br.ReadInt32();
                for(int i=0;i<stones;i++)
                    art.Walk(Point(br)+offset-Vector3.up*.14f,new Vector3(1.57f,.28f,2.46f),Quaternion.identity);
                if(!br.Complete)throw new InvalidDataException("Unexpected end of valley relief");
            }
            site.pending=null;
            yield return "ValleyGround.crossings";
        }

        static Vector3 Point(BinaryReader br)=>new Vector3(br.ReadSingle(),br.ReadSingle(),br.ReadSingle());
        // Relief is little-endian. Its index runs start on 2-byte, not
        // necessarily 4-byte, boundaries. The asset owns the backing words;
        // Mesh copies each range before we release it at the end of Build.
        sealed class TerrainReader : IDisposable
        {
            TextAsset source;
            internal readonly NativeArray<ushort> words;
            internal int cursor;
            internal Vector3[] vertices,normals;
            internal Color32[] colors;
            internal bool Complete=>cursor==words.Length;
            internal TerrainReader()
            {
                source=Load<TextAsset>("Relief");
                try{
                    if(!BitConverter.IsLittleEndian||source.GetData<byte>().Length%2!=0)
                        throw new InvalidDataException("Unsupported relief byte layout");
                    words=source.GetData<ushort>();
                }catch{
                    Resources.UnloadAsset(source);throw;
                }
            }
            public void Dispose()
            {
                if(source)Resources.UnloadAsset(source);
                source=null;
            }
            internal int ReadInt32()
            {
                if(cursor>words.Length-2)throw new EndOfStreamException("Truncated relief header");
                int i=cursor;cursor+=2;return words[i]|(words[i+1]<<16);
            }
            internal float ReadSingle()=>BitConverter.Int32BitsToSingle(ReadInt32());
            internal void Prepare(int n,int indices)
            {
                if(n<1||n>65535||indices<3||indices%3!=0||10L*n+indices>words.Length-cursor)
                    throw new InvalidDataException("Invalid relief tile size");
                if(vertices!=null&&vertices.Length>=n)return;
                int capacity=Mathf.NextPowerOfTwo(n);
                vertices=new Vector3[capacity];normals=new Vector3[capacity];colors=new Color32[capacity];
            }
        }
        static Vector3 Point(TerrainReader br)=>new Vector3(br.ReadSingle(),br.ReadSingle(),br.ReadSingle());
        static readonly string[] Names={"原野与小径","群山","湖岸","河畔与聚落","溪流与瀑布","山界"};
        // The outer three columns of the narrow west ribbon at 水帘邮路
        // ended above the sloping water. Continue their existing tangents
        // 24 mm past the surface intersection. These green-channel vertices
        // are excluded from the wading triangles. Match the original tips
        // exactly so a rebaked or moved curtain cannot acquire a stray tail.
        static void FinishCurtain(Vector3[] p,Color32[] paint,int count)
        {
            for(int i=0;i<count;i++){
                var c=paint[i];
                if(c.g<128||c.b!=255)continue;
                var v=p[i];
                if(v.x< -34.48f||v.x> -34.26f)continue;
                if((v-new Vector3(-34.476231f,.454926f,13.051555f)).sqrMagnitude<.000001f)
                    p[i]=new Vector3(-34.513608f,-.005721f,13.017833f);
                else if((v-new Vector3(-34.3675f,.436807f,13.037386f)).sqrMagnitude<.000001f)
                    p[i]=new Vector3(-34.388952f,.165566f,13.018046f);
                else if((v-new Vector3(-34.262127f,.418741f,13.017128f)).sqrMagnitude<.000001f)
                    p[i]=new Vector3(-34.269231f,.326288f,13.010685f);
            }
        }
        static void Tile(TerrainReader br,Transform root,TideArt art,Material[] materials)
        {
            int kind=br.ReadInt32(),n=br.ReadInt32(),count=br.ReadInt32();
            if(kind<0||kind>Seabed)throw new InvalidDataException("Invalid relief tile kind");
            bool seabed=kind==Seabed;
            if(seabed)kind=Ridge;
            var node=new GameObject(Names[kind]);
            node.transform.SetParent(root,false);
            var mesh=new Mesh{name=node.name};
            art.Own(mesh);
            br.Prepare(n,count);
            var pos=kind==Barrier?new Vector3[n]:br.vertices;
            var normals=br.normals;var colors=br.colors;
            var words=br.words;
            int k=br.cursor;
            for(int i=0;i<n;i++,k+=10){
                pos[i]=new Vector3(BitConverter.Int32BitsToSingle(words[k]|words[k+1]<<16),
                    BitConverter.Int32BitsToSingle(words[k+2]|words[k+3]<<16),
                    BitConverter.Int32BitsToSingle(words[k+4]|words[k+5]<<16));
                if(kind==Barrier)continue;
                int xy=words[k+6],z=words[k+7],rg=words[k+8],ba=words[k+9];
                normals[i]=new Vector3((xy&255)-128,(xy>>8)-128,(z&255)-128)/127f;
                colors[i]=new Color32((byte)rg,(byte)(rg>>8),(byte)ba,(byte)(ba>>8));
            }
            if(kind==Barrier)TideGame.RidgeBarrier(pos);
            if(kind==Water)FinishCurtain(pos,colors,n);
            mesh.SetVertices(pos,0,n);
            if(kind!=Barrier){mesh.SetNormals(normals,0,n);mesh.SetColors(colors,0,n);}
            if(kind==Water)owner.IndexWade(pos,n,colors,words,k,count);
            mesh.SetIndices(words,k,count,MeshTopology.Triangles,0);
            br.cursor=k+count;
            if(kind!=Barrier){
                node.AddComponent<MeshFilter>().sharedMesh=mesh;
                var renderer=node.AddComponent<MeshRenderer>();
                renderer.sharedMaterial=materials[kind];
                renderer.lightProbeUsage=LightProbeUsage.Off;
                renderer.reflectionProbeUsage=ReflectionProbeUsage.Off;
                renderer.shadowCastingMode=ShadowCastingMode.Off;
            }
            var b=mesh.bounds;
            if(kind==Barrier||!seabed&&kind<=Rock&&b.min.x<430&&b.max.x> -435&&b.min.z<656&&b.max.z> -261){
                node.layer=kind==Barrier?9:8;
                node.AddComponent<MeshCollider>().sharedMesh=mesh;
            }
            mesh.UploadMeshData(true);
        }

        // Core queries are O(1). The original outer fan is irregular. Index
        // its triangles once in 8 m cells and query the uppermost shore rock.
        sealed class HeightField
        {
            const int Width=236,Depth=262;
            readonly short[] cm=new short[Width*Depth];
            readonly Dictionary<int,List<int>> bins=new Dictionary<int,List<int>>();
            readonly List<Face> faces=new List<Face>(150000);
            readonly struct Face
            {
                public readonly Vector3 a,b,c;
                public Face(Vector3 a,Vector3 b,Vector3 c){this.a=a;this.b=b-a;this.c=c-a;}
                public float Sample(float x,float z)
                {
                    float dx=x-a.x,dz=z-a.z,d=b.x*c.z-b.z*c.x;
                    if(Mathf.Abs(d)<1e-8f)return float.NegativeInfinity;
                    float s=(dx*c.z-dz*c.x)/d,t=(dz*b.x-dx*b.z)/d;
                    return s>=-.00001f&&t>=-.00001f&&s+t<=1.00001f?a.y+s*b.y+t*c.y:float.NegativeInfinity;
                }
            }
            static int Cell(float x)=>Mathf.FloorToInt(x/8f);
            internal System.Collections.IEnumerable ReadSteps()
            {
                using(var br=Open("Heights")){
                    Buffer.BlockCopy(br.ReadBytes(cm.Length*2),0,cm,0,cm.Length*2);
                    Vector3[] v=null;
                    int start=0;
                    int count=br.ReadInt32();
                    for(int i=0;i<count;i++){
                        int n=br.ReadInt32(),indices=br.ReadInt32();
                        if(n<0)throw new InvalidDataException("Invalid heights vertex count");
                        if(v==null||v.Length<n)v=new Vector3[Mathf.NextPowerOfTwo(n)];
                        for(int j=0;j<n;j++)v[j]=Point(br);
                        for(int j=0;j<indices;j+=3){
                            int ia=br.ReadUInt16(),ib=br.ReadUInt16(),ic=br.ReadUInt16();
                            if(ia>=n||ib>=n||ic>=n)throw new InvalidDataException("Invalid heights index");
                            var a=v[ia];var b=v[ib];var c=v[ic];
                            Vector3 lo=Vector3.Min(a,Vector3.Min(b,c)),hi=Vector3.Max(a,Vector3.Max(b,c));
                            int index=faces.Count;
                            faces.Add(new Face(a,b,c));
                            for(int z=Cell(lo.z);z<=Cell(hi.z);z++)for(int x=Cell(lo.x);x<=Cell(hi.x);x++){
                                int id=x+512*z;
                                if(!bins.TryGetValue(id,out var list))bins.Add(id,list=new List<int>());
                                list.Add(index);
                            }
                        }
                        if(i+1<count && faces.Count-start>=48000 && count-i>5){
                            start=faces.Count;
                            yield return "HomeValley.height-index";
                        }
                    }
                }
            }
            public float At(float x,float z)
            {
                if((x< -238||x>232||z< -66||z>456)&&bins.TryGetValue(Cell(x)+512*Cell(z),out var list)){
                    float high=float.NegativeInfinity;
                    foreach(int index in list)high=Mathf.Max(high,faces[index].Sample(x,z));
                    if(!float.IsNegativeInfinity(high))return high;
                }
                float u=Mathf.Clamp((x+238)*.5f,0,Width-1),v=Mathf.Clamp((z+66)*.5f,0,Depth-1);
                int i=Mathf.Min(Width-2,Mathf.FloorToInt(u)),j=Mathf.Min(Depth-2,Mathf.FloorToInt(v)),k=i+Width*j;
                u-=i;v-=j;
                return .01f*(u+v<1?cm[k]*(1-u-v)+cm[k+1]*u+cm[k+Width]*v:
                    cm[k+Width+1]*(u+v-1)+cm[k+1]*(1-v)+cm[k+Width]*(1-u));
            }
        }
    }
}
