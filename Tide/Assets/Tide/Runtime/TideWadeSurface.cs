using System.Collections.Generic;
using Unity.Collections;
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    // Cache only horizontal water from the render mesh before UploadMeshData
    // releases it. No colliders, new terrain assets, mesh reads or raycasts.
    public sealed partial class ValleyGround
    {
        readonly List<WadePatch> waterPatches=new List<WadePatch>(16);

        void IndexWade(Vector3[] vertices,int n,Color32[] colors,NativeArray<ushort> words,int start,int count)
        {
            var patch=new WadePatch(vertices,n,colors,words,start,count);
            if(patch.Ready)waterPatches.Add(patch);
        }

        // Input and result use original map coordinates, including the slope of the river.
        internal static float WaterLevel(Vector3 point)
        {
            float top=HillMarket.Water(point+HomeValley.Offset)-HomeValley.Offset.y;
            if(owner)foreach(var patch in owner.waterPatches)top=Max(top,patch.Level(point));
            return top;
        }

        sealed class WadePatch
        {
            const float Cell=3;
            readonly Vector3[] p;
            readonly ushort[] triangles,faces;
            readonly int[] offsets;
            readonly Vector3 low,high;
            readonly int width;
            public bool Ready=>faces!=null;
            int Column(float x)=>FloorToInt((x-low.x)/Cell);
            int Row(float z)=>FloorToInt((z-low.z)/Cell);

            internal WadePatch(Vector3[] vertices,int n,Color32[] colors,NativeArray<ushort> words,int start,int count)
            {
                low=new Vector3(float.MaxValue,0,float.MaxValue);
                high=new Vector3(float.MinValue,0,float.MinValue);
                // The waterfall shader branch is selected by the green vertex channel.
                for(int i=0;i<n;i++)if(colors[i].g<128){
                    low=Vector3.Min(low,vertices[i]);
                    high=Vector3.Max(high,vertices[i]);
                }
                if(low.x>high.x)return;
                width=Column(high.x)+1;
                int cells=width*(Row(high.z)+1);
                offsets=new int[cells+1];
                p=new Vector3[n];
                System.Array.Copy(vertices,p,n);
                triangles=new ushort[count];
                NativeArray<ushort>.Copy(words,start,triangles,0,count);
                // Count, prefix sum, then fill backwards. Cells are compact slices
                // of one array. A face stores its triangle ordinal, not a vertex.
                for(int pass=0;pass<2;pass++){
                    for(int j=0;j<count;j+=3){
                        int a=triangles[j],b=triangles[j+1],c=triangles[j+2];
                        if(colors[a].g>=128||colors[b].g>=128||colors[c].g>=128)continue;
                        var lo=Vector3.Min(p[a],Vector3.Min(p[b],p[c]));
                        var hi=Vector3.Max(p[a],Vector3.Max(p[b],p[c]));
                        int left=Column(lo.x),right=Column(hi.x),end=Row(hi.z);
                        for(int z=Row(lo.z);z<=end;z++)for(int x=left;x<=right;x++){
                            int k=z*width+x;
                            if(pass==0)offsets[k]++;
                            else faces[--offsets[k]]=checked((ushort)(j/3));
                        }
                    }
                    if(pass==0){
                        for(int i=1;i<=cells;i++)offsets[i]+=offsets[i-1];
                        faces=new ushort[offsets[cells]];
                    }
                }
            }

            internal float Level(Vector3 point)
            {
                float top=float.NegativeInfinity;
                if(point.x<low.x||point.x>high.x||point.z<low.z||point.z>high.z)return top;
                int k=Row(point.z)*width+Column(point.x);
                for(int i=offsets[k];i<offsets[k+1];i++){
                    int j=faces[i]*3;
                    Vector3 a=p[triangles[j]],b=p[triangles[j+1]]-a,c=p[triangles[j+2]]-a;
                    float dx=point.x-a.x,dz=point.z-a.z,d=b.x*c.z-c.x*b.z;
                    if(Abs(d)<1e-8f)continue;
                    float u=(dx*c.z-dz*c.x)/d,v=(dz*b.x-dx*b.z)/d;
                    if(u>=-.00001f&&v>=-.00001f&&u+v<=1.00001f)
                        top=Max(top,a.y+b.y*u+c.y*v);
                }
                return top;
            }
        }
    }
}
