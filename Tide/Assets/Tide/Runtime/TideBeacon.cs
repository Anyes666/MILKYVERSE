using System.Collections.Generic;
using System.Runtime.InteropServices;
using UnityEngine;
using UnityEngine.Rendering;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    // One owner per area. All positions passed by gameplay are in world metres.
    public sealed class TideBeacon : MonoBehaviour
    {
        readonly BeaconInk ink = new BeaconInk();
        readonly Plane[] frustum = new Plane[6];
        Shore zone;

        public void Set(TideLayout area)
        {
            zone=area.zone;
            ink.light.Open(transform,"Beacons/Pearl","门影与星贝");
            ink.warning.Open(transform,"Beacons/Warning","地面预警");
        }

        public void Shell(int id,Vector3 foot,bool visible) => ink.Shell(id,foot,visible);
        public void Pulse(Vector3 point,Color tint,float size) => ink.Pulse(point,tint,size);
        public void Danger(int id,Vector3 ground,Vector3 forward,int shape,float radius,float width,float progress)
            => ink.Danger(id,ground,forward,shape,radius,width,progress);

        public void Tick(float dt,Camera cam,Vector3 player,bool reduced)
        {
            if (!cam) { OnDisable(); return; }
            var culling=cam.cullingMatrix;
#if UNITY_EDITOR
            // The screenshot verifier may widen the gameplay camera after this tick.
            if (cam.aspect<1.8f) culling.SetRow(0,culling.GetRow(0)*(cam.aspect/1.8f));
#endif
            GeometryUtility.CalculateFrustumPlanes(culling,frustum);
            var eye=cam.transform;
            ink.Draw(zone,Max(0,dt),eye.position,eye.right,eye.up,player,reduced,transform.worldToLocalMatrix,frustum);
            ink.light.Show();
            ink.warning.Show();
        }

        void OnDisable() { ink.light.Hide(); ink.warning.Hide(); }
        void OnDestroy() { ink.light.Close(); ink.warning.Close(); }
    }

    // Pre-indexed quads. A triangular facet uses a collapsed fourth corner.
    internal sealed class BeaconBatch
    {
        [StructLayout(LayoutKind.Sequential)]
        internal struct Vertex
        {
            public Vector3 point;
            public Color32 color;
            public Vector4 uv;
        }

        const MeshUpdateFlags Fast=MeshUpdateFlags.DontRecalculateBounds | MeshUpdateFlags.DontValidateIndices;
        internal readonly Vertex[] data;
        internal int used;
        internal Matrix4x4 toLocal;
        Mesh mesh;
        Material material;
        MeshRenderer layer;

        internal BeaconBatch(int capacity) { data=new Vertex[capacity]; }
        internal void Open(Transform owner,string resource,string title)
        {
            var shader=Resources.Load<Shader>(resource);
            if (!shader || !shader.isSupported) { Debug.LogError("Shader unavailable: "+resource); return; }
            material=new Material(shader) { name=title };
            mesh=new Mesh { name=title };
            mesh.MarkDynamic();
            mesh.SetVertexBufferParams(data.Length,
                new VertexAttributeDescriptor(VertexAttribute.Position,VertexAttributeFormat.Float32,3),
                new VertexAttributeDescriptor(VertexAttribute.Color,VertexAttributeFormat.UNorm8,4),
                new VertexAttributeDescriptor(VertexAttribute.TexCoord0,VertexAttributeFormat.Float32,4));
            var indices=new ushort[data.Length/4*6];
            for (int i=0,j=0;i<data.Length;i+=4)
            {
                indices[j++]=(ushort)i; indices[j++]=(ushort)(i+1); indices[j++]=(ushort)(i+2);
                indices[j++]=(ushort)i; indices[j++]=(ushort)(i+2); indices[j++]=(ushort)(i+3);
            }
            mesh.SetIndexBufferParams(indices.Length,IndexFormat.UInt16);
            mesh.SetIndexBufferData(indices,0,0,indices.Length,Fast);
            mesh.subMeshCount=1;
            var node=new GameObject(title,typeof(MeshFilter),typeof(MeshRenderer));
            node.transform.SetParent(owner,false);
            node.GetComponent<MeshFilter>().sharedMesh=mesh;
            layer=node.GetComponent<MeshRenderer>();
            layer.enabled=false;
            layer.sharedMaterial=material;
            layer.shadowCastingMode=ShadowCastingMode.Off;
            layer.receiveShadows=false;
            layer.lightProbeUsage=LightProbeUsage.Off;
            layer.reflectionProbeUsage=ReflectionProbeUsage.Off;
            layer.motionVectorGenerationMode=MotionVectorGenerationMode.ForceNoMotion;
            layer.allowOcclusionWhenDynamic=false;
        }

        internal void Put(Vector3 point,Color32 color,Vector4 uv=default)
        {
            data[used++]=new Vertex { point=toLocal.MultiplyPoint3x4(point),color=color,uv=uv };
        }

        internal void Show()
        {
            if (!layer) return;
            if (used==0) { Hide(); return; }
            var bounds=new Bounds(data[0].point,Vector3.zero);
            for (int i=1;i<used;i++) bounds.Encapsulate(data[i].point);
            bounds.Expand(.1f);
            mesh.SetVertexBufferData(data,0,0,used,0,Fast);
            mesh.SetSubMesh(0,new SubMeshDescriptor(0,used/4*6){bounds=bounds,vertexCount=used},Fast);
            mesh.bounds=bounds;
            layer.enabled=true;
        }

        internal void Hide() { if (layer) layer.enabled=false; }
        internal void Close()
        {
            if (layer) Object.Destroy(layer.gameObject);
            if (mesh) Object.Destroy(mesh);
            if (material) Object.Destroy(material);
        }
    }

    internal sealed partial class BeaconInk
    {
        const float Turn=2*PI;
        static readonly Vector3 X=Vector3.right,Y=Vector3.up,Z=Vector3.forward;
        // Budget includes all 31 nearby shells, all gates and all 12 echoes at once.
        internal readonly BeaconBatch light=new BeaconBatch(24576),warning=new BeaconBatch(256);
        Vector3 right,up,eye,look;
        Plane[] frustum;
        float clock;
        bool low;

        struct Mark
        {
            public int id,shape;
            public Vector3 origin,forward;
            public float radius,width,progress,fade;
            public bool fresh;
        }
        readonly List<Mark> marks=new List<Mark>(8);

        internal void Danger(int id,Vector3 ground,Vector3 forward,int shape,float radius,float width,float progress)
        {
            int i=0;
            while (i<marks.Count && marks[i].id!=id) ++i;
            if (progress<0 || radius<=0 || shape<0 || shape>3 ||
                ((shape==1 || shape==2) && width<=0) || (shape==3 && width>=radius))
            {
                if (i<marks.Count)
                {
                    var old=marks[i]; old.fresh=false; marks[i]=old;
                }
                return;
            }
            forward.y=0;
            var item=new Mark
            {
                id=id,origin=ground+Y*.063f,forward=forward.sqrMagnitude>.00001f?forward.normalized:Z,
                shape=(shape==1 && width>=Turn || shape==3 && width<=0) ? 0:shape,
                radius=radius,width=width,progress=Clamp01(progress),fade=1,fresh=true
            };
            if (i==marks.Count) marks.Add(item);
            else marks[i]=item;
        }

        void Warnings(float dt)
        {
            for (int i=marks.Count-1;i>=0;i--)
            {
                var m=marks[i];
                if (!m.fresh) m.fade-=dt/.12f;
                if (m.fade<=0) { marks.RemoveAt(i); continue; }
                // The analytic boundary uses the same tangent plane as gameplay.
                // UV.xy is the actual right/forward distance relative to the attack.
                float r=m.radius,w=m.width;
                float half=m.shape==2 ? w*.5f:r;
                float start=m.shape==2 ? 0:-r;
                var x=Vector3.Cross(Y,m.forward)*half;
                var a=m.origin+m.forward*start;
                var b=m.origin+m.forward*r;
                var flags=new Color32((byte)m.shape,(byte)RoundToInt(m.progress*255),
                    (byte)(m.fresh ? (low ? 128:255):0),(byte)RoundToInt(255*m.fade));
                if (warning.used<warning.data.Length)
                {
                    warning.Put(a-x,flags,new Vector4(-half,start,r,w));
                    warning.Put(a+x,flags,new Vector4( half,start,r,w));
                    warning.Put(b+x,flags,new Vector4( half,r,r,w));
                    warning.Put(b-x,flags,new Vector4(-half,r,r,w));
                }
                m.fresh=false;
                marks[i]=m;
            }
        }

        internal void Draw(Shore zone,float dt,Vector3 camera,Vector3 cameraRight,Vector3 cameraUp,
                           Vector3 player,bool reduced,Matrix4x4 toLocal,Plane[] cameraFrustum=null)
        {
            low=reduced;
            eye=camera; right=cameraRight; up=cameraUp; look=Vector3.Cross(right,up);
            frustum=cameraFrustum;
            clock+=dt;
            light.toLocal=warning.toLocal=toLocal;
            light.used=warning.used=0;
            Warnings(dt);
            if (zone==Shore.Pier)
                for (int i=0;i<TideLayout.Gates.Length;i++) Gate(i,TideLayout.Gates[i],player);
            Collectibles();
            Pulses(dt);
        }

        bool InFrame(Vector3 center,Vector3 extents)
        {
            if (frustum==null) return true;
            for (int i=0;i<frustum.Length;i++)
            {
                var plane=frustum[i];
                var n=plane.normal;
                float reach=Abs(n.x)*extents.x+Abs(n.y)*extents.y+Abs(n.z)*extents.z;
                if (plane.GetDistanceToPoint(center)<-reach) return false;
            }
            return true;
        }

        static Color Ink(int rgb) => new Color32((byte)(rgb>>16),(byte)(rgb>>8),(byte)rgb,255);
        static Color A(Color color,float opacity) { color.a=Clamp01(opacity); return color; }
        static float Cycle(float t) => t-Floor(t);
        static Vector3 V(float x,float y,float z=0) => new Vector3(x,y,z);

        void Quad(Vector3 a,Vector3 b,Vector3 c,Vector3 d,Color start,Color end)
        {
            if (light.used>=light.data.Length) return;
            Color32 ca=start,cb=end;
            light.Put(a,ca); light.Put(b,ca); light.Put(c,cb); light.Put(d,cb);
        }
        void Tri(Vector3 a,Vector3 b,Vector3 c,Color edge,Color tip) => Quad(a,b,c,c,edge,tip);

        void Glow(Vector3 p,Vector3 x,Vector3 y,Color color)
        {
            if (light.used>=light.data.Length) return;
            Color32 tint=color;
            light.Put(p-x-y,tint,new Vector4(-1,-1,1,0));
            light.Put(p+x-y,tint,new Vector4( 1,-1,1,0));
            light.Put(p+x+y,tint,new Vector4( 1, 1,1,0));
            light.Put(p-x+y,tint,new Vector4(-1, 1,1,0));
        }

        void Glint(Vector3 p,float r,Color c,float angle=0)
        {
            var x=(right*Cos(angle)+up*Sin(angle))*r;
            var y=(up*Cos(angle)-right*Sin(angle))*r;
            if (!low) Glow(p,x*1.48f,y*1.48f,A(c,c.a*.45f));
            Quad(p-x*.78f,p+y*.14f,p+x*.78f,p-y*.14f,c,c);
            Quad(p-y,p-x*.14f,p+y,p+x*.14f,c,c);
        }

        void Arc(Vector3 p,Vector3 x,Vector3 y,float start,float sweep,float width,Color c,int count)
        {
            Vector3 a=default,b=default;
            Color prior=default;
            for (int i=0;i<=count;i++)
            {
                float t=(float)i/count,u=start+t*sweep;
                float q=sweep==Turn ? 1:4*t*(1-t);
                var d=x*Cos(u)+y*Sin(u);
                var v=d.normalized*(width*q*.5f);
                var col=A(c,c.a*q);
                if (i>0) Quad(a,b,p+d+v,p+d-v,prior,col);
                a=p+d-v; b=p+d+v; prior=col;
            }
        }
    }
}
