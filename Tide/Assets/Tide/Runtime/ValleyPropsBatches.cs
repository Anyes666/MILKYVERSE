using System.Collections.Generic;
using System.IO;
using UnityEngine;
using UnityEngine.Rendering;

namespace Milk.Tide
{
    public sealed partial class ValleyProps
    {
        // Two spare bytes in the source layout preserve the original blade
        // coordinates. The small terminal leaves extend the same submesh.
        static byte[] Graft(Shape s,byte[] raw)
        {
            var data=ReadBytes(s.name,"ValleyCraft/");
            int before=System.BitConverter.ToInt32(data,0),nv=System.BitConverter.ToInt32(data,4),
                ni=System.BitConverter.ToInt32(data,8),start=12+before*2,bytes=20*nv;
            if(before!=s.vertices||before+nv>=65536||start+bytes+ni*2!=data.Length)
                throw new InvalidDataException("Mismatched valley canopy "+s.name);
            var buffer=new byte[raw.Length+bytes+ni*2];
            System.Buffer.BlockCopy(raw,0,buffer,0,20*before);
            for(int i=0;i<before;i++){
                buffer[20*i+15]=data[12+2*i];
                buffer[20*i+19]=data[13+2*i];
            }
            System.Buffer.BlockCopy(data,start,buffer,20*before,bytes);
            System.Buffer.BlockCopy(raw,20*before,buffer,20*before+bytes,2*s.indices);
            System.Buffer.BlockCopy(data,start+bytes,buffer,raw.Length+bytes,2*ni);
            s.vertices+=nv;s.indices+=ni;
            return buffer;
        }

        // One atlas pass for all distant trees, including additional trees planted
        // on the pier. Each tree uses the four corners verified against TreeFarN.
        void BuildWoodland()
        {
            dirty=false;
            if(!woodland){
                woodland=new Mesh{name="回响谷 · 远林"};
                owned.Add(woodland);
            }else woodland.Clear();
            int n=crowns.Count;
            var positions=new Vector3[n*4];
            var uv=new Vector2[n*4];
            var offsets=new Vector2[n*4];
            var indices=new int[n*6];
            for(int i=0;i<n;i++){
                Crown tree=crowns[i];
                int b=i*4;
                for(int j=0;j<4;j++){
                    bool right=j==1||j==2,top=j>=2;
                    positions[b+j]=tree.foot;
                    uv[b+j]=new Vector2((tree.variant%3+(right?1:0))/3f,1-(tree.variant/3+(top?0:1))*.5f);
                    offsets[b+j]=new Vector2((right?4.3f:-4.3f)*tree.scale,(top?9.25f:-.2f)*Mathf.Abs(tree.scale));
                }
                indices[6*i]=b;indices[6*i+1]=b+1;indices[6*i+2]=b+2;
                indices[6*i+3]=b;indices[6*i+4]=b+2;indices[6*i+5]=b+3;
            }
            woodland.indexFormat=positions.Length>65535?IndexFormat.UInt32:IndexFormat.UInt16;
            woodland.vertices=positions;woodland.uv=uv;woodland.uv2=offsets;
            woodland.triangles=indices;
            var box=woodland.bounds;box.Expand(48);woodland.bounds=box;
        }

        // Static octagonal stems and round building footprints share a collider
        // per 80 m cell. Door posts have separate rings, so arches stay open.
        struct Wall
        {
            public Vector3 foot;
            public float radius,height;
        }

        System.Collections.IEnumerable ReadWalls(BinaryReader r,Vector3 offset)
        {
            var groups=new Dictionary<Vector2Int,List<Wall>>();
            int count=r.ReadInt32();
            for(int i=0;i<count;i++){
                var wall=new Wall{foot=V(r)+offset,radius=r.ReadSingle(),height=r.ReadSingle()};
                wall.foot=TideGame.RidgeFoot(wall.foot);
                if(Mathf.Abs(wall.radius-2.91f)<.01f&&ValleyCraft.IsCottage(wall.foot))continue;
                var key=new Vector2Int(Mathf.FloorToInt(wall.foot.x/80),Mathf.FloorToInt(wall.foot.z/80));
                if(!groups.TryGetValue(key,out var group)){group=new List<Wall>();groups.Add(key,group);}
                group.Add(wall);
            }
            var vertices=new List<Vector3>();
            var triangles=new List<int>();
            int done=0;
            foreach(var pair in groups){
                if(done>=2300){
                    done=0;
                    yield return "ValleyProps.walls";
                }
                done+=pair.Value.Count;
                vertices.Clear();triangles.Clear();
                var center=new Vector3(pair.Key.x*80,0,pair.Key.y*80);
                foreach(var wall in pair.Value){
                    int b=vertices.Count,sides=wall.radius>1?16:8;
                    for(int i=0;i<sides;i++){
                        float angle=2*Mathf.PI*i/sides;
                        var p=wall.foot-center+new Vector3(Mathf.Cos(angle)*wall.radius,0,Mathf.Sin(angle)*wall.radius);
                        vertices.Add(p-Vector3.up*1.7f);vertices.Add(p+Vector3.up*(wall.height-.05f));
                        int a=b+i*2,c=b+((i+1)%sides)*2;
                        triangles.Add(a);triangles.Add(a+1);triangles.Add(c);
                        triangles.Add(c);triangles.Add(a+1);triangles.Add(c+1);
                        if(i>0&&i<sides-1){
                            triangles.Add(b+1);triangles.Add(c+1);triangles.Add(a+1);
                        }
                    }
                }
                var mesh=new Mesh{name="回响谷 · 树干与屋脚"};
                owned.Add(mesh);
                mesh.SetVertices(vertices);mesh.SetTriangles(triangles,0);
                var child=new GameObject(mesh.name){layer=9};
                child.transform.SetParent(transform,false);
                child.transform.position=center;
                child.AddComponent<MeshCollider>().sharedMesh=mesh;
                mesh.UploadMeshData(true);
            }
        }
    }
}
