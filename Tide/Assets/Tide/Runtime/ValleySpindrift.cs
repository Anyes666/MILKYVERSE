using System.Collections.Generic;
using System.Runtime.InteropServices;
using UnityEngine;
using UnityEngine.Rendering;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    [DisallowMultipleComponent]
    public sealed class ValleySpindrift : MonoBehaviour
    {
        internal const string Label="水帘邮路 · 碎浪";
        static readonly int Still=Shader.PropertyToID("_MilkTideStill");
        readonly Plane[] planes=new Plane[6];
        Mesh mesh;
        MeshRenderer draw;
        Camera view;
        int tick=-2,opacity=-1;

        internal static void Build(TideLayout w,TideArt a)
        {
            var shader=Resources.Load<Shader>("Beacons/Pearl");
            if(!shader||!shader.isSupported)return;
            var node=new GameObject(Label);
            node.transform.SetParent(w.root,false);
            node.transform.localPosition=HomeValley.Offset;
            node.AddComponent<ValleySpindrift>().Open(a,shader);
        }

        void Open(TideArt a,Shader shader)
        {
            var faces=new List<int>(7200);
            Shape(faces);
            mesh=new Mesh{name=Label};
            a.Own(mesh);
            mesh.MarkDynamic();
            mesh.SetVertexBufferParams(data.Length,
                new VertexAttributeDescriptor(VertexAttribute.Position,VertexAttributeFormat.Float32,3),
                new VertexAttributeDescriptor(VertexAttribute.Color,VertexAttributeFormat.UNorm8,4),
                new VertexAttributeDescriptor(VertexAttribute.TexCoord0,VertexAttributeFormat.Float32,3));
            Frame(0,1,true);
            Upload();
            mesh.SetTriangles(faces,0,false);
            mesh.bounds=new Bounds(new Vector3(-29,.88f,12.1f),new Vector3(13,2.4f,4.8f));
            gameObject.AddComponent<MeshFilter>().sharedMesh=mesh;
            draw=gameObject.AddComponent<MeshRenderer>();
            var mat=new Material(shader){name=Label};
            a.Own(mat);
            draw.sharedMaterial=mat;
            draw.shadowCastingMode=ShadowCastingMode.Off;
            draw.receiveShadows=false;
            draw.lightProbeUsage=LightProbeUsage.Off;
            draw.reflectionProbeUsage=ReflectionProbeUsage.Off;
            draw.motionVectorGenerationMode=MotionVectorGenerationMode.ForceNoMotion;
        }
        void Upload()=>mesh.SetVertexBufferData(data,0,0,data.Length,0,MeshUpdateFlags.DontRecalculateBounds);
        void OnEnable()=>Camera.onPreCull+=BeforeCull;
        void OnDisable()=>Camera.onPreCull-=BeforeCull;
        void BeforeCull(Camera cam)
        {
            if(!view)view=Camera.main;
            if(cam!=view||!draw||draw.forceRenderingOff)return;
            var b=draw.bounds;
            float d2=(cam.transform.position-b.center).sqrMagnitude;
            if(d2>=44*44){if(draw.enabled)draw.enabled=false;return;}
            if(!draw.enabled)draw.enabled=true;
            GeometryUtility.CalculateFrustumPlanes(cam,planes);
            if(!GeometryUtility.TestPlanesAABB(planes,b))return;
            bool still=Shader.GetGlobalFloat(Still)>.5f;
            int next=still?-1:FloorToInt(Time.time*30);
            int alpha=d2<=28*28?32:RoundToInt(2*(44-Sqrt(d2)));
            if(next==tick&&alpha==opacity)return;
            tick=next;opacity=alpha;
            Frame(still?0:Time.time,alpha/32f,still);
            Upload();
        }

        // x,z on the last mesh interval, sampled against Relief.bytes (falls[1]).
        // The first three western columns stop above the water and are omitted.
        static readonly Vector2[][] Mouths={
            new[]{new Vector2(-34.1534f,12.9985f),new Vector2(-34.0459f,12.9794f),new Vector2(-33.9472f,12.9544f),new Vector2(-33.8594f,12.9226f),new Vector2(-33.7758f,12.8916f)},
            new[]{new Vector2(-33.1466f,12.6026f),new Vector2(-32.9536f,12.5604f),new Vector2(-32.7538f,12.5613f),new Vector2(-32.5314f,12.6050f),new Vector2(-32.2801f,12.6775f),new Vector2(-32.0045f,12.7564f),new Vector2(-31.7187f,12.8169f),new Vector2(-31.4406f,12.8401f)},
            new[]{new Vector2(-31.1073f,12.5790f),new Vector2(-30.6386f,12.4682f),new Vector2(-30.2426f,12.3110f),new Vector2(-29.7899f,12.2887f),new Vector2(-29.2303f,12.4311f),new Vector2(-28.6675f,12.5768f),new Vector2(-28.2104f,12.5611f),new Vector2(-27.8160f,12.4069f)},
            new[]{new Vector2(-27.3532f,12.6538f),new Vector2(-27.0175f,12.5757f),new Vector2(-26.6232f,12.5857f),new Vector2(-26.2048f,12.6756f),new Vector2(-25.8155f,12.7873f),new Vector2(-25.4859f,12.8495f),new Vector2(-25.2009f,12.8219f),new Vector2(-24.9108f,12.7212f)},
            new[]{new Vector2(-24.1996f,12.8659f),new Vector2(-24.1302f,12.8418f),new Vector2(-24.0582f,12.8191f),new Vector2(-23.9834f,12.7983f),new Vector2(-23.9059f,12.7802f),new Vector2(-23.8261f,12.7653f),new Vector2(-23.7441f,12.7540f),new Vector2(-23.6602f,12.7465f)},
        };
        [StructLayout(LayoutKind.Sequential)]
        struct Vertex { public Vector3 p; public Color32 color; public Vector3 uv; }
        struct Stroke { public int start,count; public float phase,speed; public bool curl; }
        struct Drop { public int start; public Vector3 a,b,side; public float height,phase,rate; }
        struct Knot { public Vector3 p,travel; public float opacity; }
        readonly List<Stroke> strokes=new List<Stroke>(54);
        readonly List<Drop> drops=new List<Drop>(64);
        Vertex[] data;
        Knot[] knots;
        static readonly Color32 Sea=new Color32(64,183,193,255),Mint=new Color32(144,231,225,255),
            Pearl=new Color32(221,251,247,255),Snow=new Color32(250,255,248,255);
        static Vector3 Surface(Vector3 p)
        {
            p.y=ValleyGround.WaterLevel(p);
            return p;
        }
        void Shape(List<int> faces)
        {
            var vertices=new List<Vertex>(2000);
            var points=new List<Knot>(2000);
            int Put(Vector3 p,Vector3 travel,Color32 color,float alpha,float edge=0)
            {
                int i=vertices.Count;
                vertices.Add(new Vertex{color=color,uv=new Vector3(edge,0,0)});
                points.Add(new Knot{p=p,travel=travel,opacity=alpha});
                return i;
            }
            void Face(int a,int b,int c){faces.Add(a);faces.Add(b);faces.Add(c);}
            void Join(int start,int rows)
            {
                for(int j=start;j<start+rows-1;j++){
                    Face(j-rows,j,j+1);
                    Face(j-rows,j+1,j+1-rows);
                }
            }

            // Fans curl towards the viewer's bank (-Z), then spill east with
            // the old outlet. Keep gaps between crests and vary the arc length.
            int seed=0;
            for(int k=0;k<Mouths.Length;k++){
                var edge=Mouths[k];
                int n=RoundToInt((edge[edge.Length-1].x-edge[0].x)/.465f);
                float scale=n==1?.59f:k==2?1.06f:.89f;
                for(int part=0;part<n;part++){
                    float phase=1.34f+2.39996f*seed++;
                    float u=(part+.49f+.11f*Sin(phase))*(edge.Length-1)/n;
                    int index=(int)u;
                    var q=Vector2.Lerp(edge[index],edge[index+1],u-index);
                    var foot=Surface(new Vector3(q.x,0,q.y));
                    float lean=.13f+.35f*Cos(phase)+(k==0?.38f:0);
                    float height=scale*(.36f+.118f*Cos(phase*2.31f));
                    int first=vertices.Count;
                    for(int j=0;j<=6;j++){
                        float t=j/6f,arc=Sin(PI*t),angle=lean+(t-.5f)*2.62f;
                        var dir=new Vector3(Sin(angle),0,-Cos(angle));
                        float tooth=.84f+.18f*Sin(16*t+phase)+.11f*Cos(39*t-phase);
                        float h=height*tooth*(.34f+.66f*arc);
                        var reach=dir*(scale*(.38f+.074f*Cos(phase))*tooth);
                        var root=Surface(foot+reach*.07f);
                        var end=Surface(foot+reach*1.25f);
                        var rise=Vector3.up*h;
                        var lip=foot+.81f*reach+rise;
                        float wet=.36f+.64f*arc;
                        Put(root,Vector3.zero,Sea,.04f);
                        Put(foot+reach*.28f+rise*.57f,rise*.16f,Mint,.56f*wet);
                        Put(lip,.19f*rise+.09f*reach,Pearl,.91f*wet);
                        Put(foot+1.08f*reach+rise*.79f,.17f*rise+.13f*reach,Snow,.73f*wet);
                        Put(end,Vector3.zero,Mint,.014f);
                        if(j>0)Join(vertices.Count-5,5);
                    }
                    strokes.Add(new Stroke{start=first,count=vertices.Count-first,phase=phase,speed=6.8f+Sin(phase),curl=true});

                    // Irregular broken wavelets. The central ridge catches light,
                    // the translucent shoulders hug the sloping edges of the pool.
                    for(int ring=0;ring<2;ring++){
                        first=vertices.Count;
                        float offset=phase+ring*2.74f;
                        float radius=scale*(.57f+ring*.52f+.105f*Cos(offset));
                        float span=ring==0?2.48f:1.29f;
                        for(int j=0;j<=7;j++){
                            float t=j/7f,angle=lean+.54f*Sin(offset)+span*(t-.5f);
                            var dir=new Vector3(Sin(angle),0,-Cos(angle));
                            float edgeWeight=Sin(PI*t);
                            float width=scale*(.088f+.048f*Sin(13*t+offset))*(1-.29f*ring);
                            var center=foot+dir*(radius+.06f*Cos(12*t+offset))+Vector3.right*(ring*.15f);
                            var inner=Surface(center-width*dir);
                            var outer=Surface(center+width*dir);
                            float light=edgeWeight*(.72f+.25f*Sin(20*t+offset));
                            Put(inner,Vector3.zero,Mint,.015f*edgeWeight,.36f);
                            Put(Surface(center)+Vector3.up*(.023f+.024f*edgeWeight),Vector3.up*.017f,
                                ring==0?Pearl:Mint,light*(1-.19f*ring));
                            Put(outer,Vector3.zero,Sea,.018f*edgeWeight,.36f);
                            if(j>0)Join(vertices.Count-3,3);
                        }
                        strokes.Add(new Stroke{start=first,count=vertices.Count-first,phase=offset,speed=4.3f+.78f*Cos(offset)});
                    }

                    // Small tapered drops. Lift and flight duration are tied
                    // by gravity. A vanishing envelope conceals each restart.
                    for(int j=0;j<3;j++){
                        float angle=lean+(j-1)*.67f+.3f*Sin(phase*3+j*4);
                        var dir=new Vector3(Sin(angle),0,-Cos(angle));
                        float altitude=height*(1.07f+.71f*Abs(Sin(phase+2*j)));
                        var start=Surface(foot+dir*.12f);
                        var end=Surface(foot+dir*scale*(.84f+.31f*Cos(phase+j))+Vector3.right*.13f);
                        int s=vertices.Count;
                        drops.Add(new Drop{start=s,a=start,b=end,side=new Vector3(-dir.z,0,dir.x)*(.029f+.009f*Cos(phase+7*j)),
                            phase=phase*.17f+.37f*j,rate=Sqrt(9.81f/(8*altitude)),height=altitude});
                        for(int i=0;i<6;i++)Put(start,Vector3.zero,i<2?Mint:Snow,i<2?.26f:.76f);
                        for(int i=0;i<4;i++){
                            int here=s+2+i,next=s+2+(i+1)%4;
                            Face(s,here,next);Face(s+1,next,here);
                        }
                    }
                }
            }
            data=vertices.ToArray();
            knots=points.ToArray();
        }

        void Frame(float time,float fade,bool still)
        {
            foreach(var band in strokes){
                float pulse=Sin(band.phase+time*band.speed);
                float light=fade*(band.curl?.88f+.12f*pulse:.67f+.33f*pulse);
                for(int i=band.start;i<band.start+band.count;i++){
                    data[i].p=knots[i].p+knots[i].travel*pulse;
                    data[i].color.a=(byte)(255*Clamp01(knots[i].opacity*light));
                }
            }
            foreach(var d in drops){
                float t=Repeat(d.phase+time*d.rate,1);
                float s=4*t*(1-t);
                var p=Vector3.Lerp(d.a,d.b,t)+Vector3.up*(d.height*s);
                var axis=(d.b-d.a+Vector3.up*(4*d.height*(1-2*t)))*(.043f*s);
                var side=d.side*s;
                var across=Vector3.Cross(axis,d.side).normalized*side.magnitude;
                int i=d.start;
                data[i].p=p-axis;data[i+1].p=p+axis*.78f;
                data[i+2].p=p+side;data[i+3].p=p+across;
                data[i+4].p=p-side;data[i+5].p=p-across;
                for(int j=i;j<i+6;j++)data[j].color.a=still?(byte)0:(byte)(255*knots[j].opacity*fade*s);
            }
        }
    }
}
