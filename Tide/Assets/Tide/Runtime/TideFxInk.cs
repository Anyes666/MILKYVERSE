using UnityEngine;
using UnityEngine.Rendering;
using System.Runtime.InteropServices;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideFx
    {
        // UV rectangles in the numerical atlas baked by verification/valley/tide/fx/brushes.py.
        enum Brush
        {
            Wash, Star, Bubble, Dot, Silk, Dry, Paper, Foam,
            Petal, Plume, Shard, Flame, Comet, Spark, Flower, Seal
        }
        const float Tau = 2*PI;
        static readonly Vector3 U = Vector3.up, X = Vector3.right, Z = Vector3.forward;
        const int MaxVerts = 16384;
        const MeshUpdateFlags Fast = MeshUpdateFlags.DontRecalculateBounds | MeshUpdateFlags.DontValidateIndices;
        [StructLayout(LayoutKind.Sequential)]
        struct Vertex
        {
            public Vector3 point;
            public Color32 tint;
            public Vector2 uv;
        }
        readonly Vertex[] vertices = new Vertex[MaxVerts];
        int used;
        bool low;
        float exposure;
        Vector3 eyeRight, eyeUp, towardEye;
        Matrix4x4 toLocal;
        Mesh display;
        MeshRenderer surface;
        Material pass;
        Texture2D atlas;

        void Awake()
        {
            var shader = Resources.Load<Shader>("SpellArt/Brush");
            var data = Resources.Load<TextAsset>("SpellArt/Brushes");
            if (!shader || !data || !shader.isSupported)
            {
                Debug.LogError("SpellArt brush shader or packed masks unavailable.", this);
                return;
            }
            atlas = new Texture2D(512,512,TextureFormat.RGB24,4,true)
            {
                name = "拾光 · 笔触",
                wrapMode = TextureWrapMode.Clamp, filterMode = FilterMode.Trilinear
            };
            atlas.SetPixelData(data.bytes,0);
            atlas.Apply(true,true);
            pass = new Material(shader) { name = "拾光", mainTexture = atlas };
            display = new Mesh { name = "拾光 · 战斗轨迹" };
            display.MarkDynamic();
            display.SetVertexBufferParams(MaxVerts,
                new VertexAttributeDescriptor(VertexAttribute.Position,VertexAttributeFormat.Float32,3),
                new VertexAttributeDescriptor(VertexAttribute.Color,VertexAttributeFormat.UNorm8,4),
                new VertexAttributeDescriptor(VertexAttribute.TexCoord0,VertexAttributeFormat.Float32,2));
            var indices = new ushort[MaxVerts/4*6];
            for (int i=0, j=0; i<MaxVerts; i+=4)
            {
                indices[j++]=(ushort)i; indices[j++]=(ushort)(i+1); indices[j++]=(ushort)(i+2);
                indices[j++]=(ushort)i; indices[j++]=(ushort)(i+2); indices[j++]=(ushort)(i+3);
            }
            display.SetIndexBufferParams(indices.Length,IndexFormat.UInt16);
            display.SetIndexBufferData(indices,0,0,indices.Length,Fast);
            display.subMeshCount = 1;
            var layer = new GameObject("拾光 · 击",typeof(MeshFilter),typeof(MeshRenderer));
            layer.transform.SetParent(transform,false);
            layer.GetComponent<MeshFilter>().sharedMesh = display;
            surface = layer.GetComponent<MeshRenderer>();
            surface.enabled = false;
            surface.sharedMaterial = pass;
            surface.shadowCastingMode = ShadowCastingMode.Off;
            surface.receiveShadows = false;
            surface.lightProbeUsage = LightProbeUsage.Off;
            surface.reflectionProbeUsage = ReflectionProbeUsage.Off;
            surface.motionVectorGenerationMode = MotionVectorGenerationMode.ForceNoMotion;
            surface.allowOcclusionWhenDynamic = false;
        }

        void OnDisable()
        {
            Clear();
        }

        void OnDestroy()
        {
            if (surface) Destroy(surface.gameObject);
            if (display) Destroy(display);
            if (pass) Destroy(pass);
            if (atlas) Destroy(atlas);
        }

        void Prepare(Camera cam, bool reduced)
        {
            low = reduced;
            exposure = low ? .72f : 1;
            var tr = cam.transform;
            eyeRight = tr.right;
            eyeUp = tr.up;
            towardEye = -tr.forward;
            toLocal = transform.worldToLocalMatrix;
            used = 0;
        }

        void Flush()
        {
            if (used == 0) { surface.enabled = false; return; }
            var bb = new Bounds(vertices[0].point,Vector3.zero);
            for (int i=1;i<used;i++) bb.Encapsulate(vertices[i].point);
            bb.Expand(.2f);
            display.SetVertexBufferData(vertices,0,0,used,0,Fast);
            display.SetSubMesh(0,new SubMeshDescriptor(0,used/4*6)
            {
                bounds = bb, vertexCount = used
            },Fast);
            display.bounds = bb;
            surface.enabled = true;
        }

        static Vector3 Unit(Vector3 v,Vector3 fallback) =>
            v.sqrMagnitude > .000001f ? v.normalized : fallback;

        Vector3 Across(Vector3 along) => Unit(Vector3.Cross(towardEye,along),eyeRight);
        static float Ease(float q) { q=1-Clamp01(q); return 1-q*q; }
        static float Sine(float q) => Sin(Clamp01(q)*PI);
        static Color Rgb(int v) => new Color32((byte)(v>>16),(byte)(v>>8),(byte)v,255);
        static float Hash(int index)
        {
            uint v = unchecked((uint)index*2654435761u);
            v ^= v>>16;
            v = unchecked(v*2246822519u);
            return ((v^(v>>13))&65535)/65535f;
        }

        void Put(Vector3 p,Color32 c,float u,float v)
        {
            vertices[used++] = new Vertex { point=toLocal.MultiplyPoint3x4(p), tint=c, uv=new Vector2(u,v) };
        }

        // a,d are both on the starting edge. A collapsed end is a triangle.
        void Quad(Brush brush,Vector3 a,Vector3 b,Vector3 c,Vector3 d,
                  Color ca,Color cb,float aa,float ab,float start=0,float end=1)
        {
            if (used>=MaxVerts || Max(aa,ab)<.006f) return;
            const float span=119f/512;
            float u=((int)brush&3)*.25f+4.5f/512, v=((int)brush>>2)*.25f+4.5f/512;
            ca.a=Clamp01(aa*exposure); cb.a=Clamp01(ab*exposure);
            Color32 al=ca, bl=cb;
            Put(a,al,u+start*span,v); Put(b,bl,u+end*span,v);
            Put(c,bl,u+end*span,v+span); Put(d,al,u+start*span,v+span);
        }

        void Fold(Vector3 root,Vector3 a,Vector3 b,Color dark,Color edge,float opacity)
        {
            Quad(Brush.Paper,root,a,b,root,dark,edge,opacity*.76f,opacity);
        }

        void Card(Brush brush,Vector3 point,Vector3 x,Vector3 y,Color col,float alpha)
        {
            Quad(brush,point-x-y,point+x-y,point+x+y,point-x+y,col,col,alpha,alpha);
        }

        void Stamp(Brush brush,Vector3 p,float size,Color color,float alpha,float twist=0,float aspect=1)
        {
            if (size<=.001f || alpha<.006f) return;
            float c=Cos(twist)*size, s=Sin(twist)*size;
            Card(brush,p,(eyeRight*c+eyeUp*s)*aspect,eyeUp*c-eyeRight*s,color,alpha);
        }

        void Jewel(Vector3 p,float size,Color col,float alpha,float angle=0)
        {
            if (!low) Stamp(Brush.Wash,p,size*1.25f,col,alpha*.7f);
            Stamp(Brush.Star,p,size,col,alpha,angle);
        }

        void Line(Vector3 a,Vector3 b,float width,Color col,float alpha,Brush brush=Brush.Silk)
        {
            Vector3 n=Across(b-a)*width;
            Quad(brush,a-n,b-n,b+n,a+n,col,col,alpha,alpha);
        }

        struct Nib
        {
            public Vector3 left,right;
            public Color color;
            public float alpha,t;
            public Nib(Vector3 p,Vector3 half,Color c,float opacity,float q)
            {
                left=p-half; right=p+half; color=c; alpha=opacity; t=q;
            }
        }

        void Stroke(Brush brush,ref Nib prior,Vector3 p,Vector3 half,Color c,float alpha,float t)
        {
            var next = new Nib(p,half,c,alpha,t);
            if (t>0)
                Quad(brush,prior.left,next.left,next.right,prior.right,prior.color,c,prior.alpha,alpha,prior.t,t);
            prior = next;
        }

        // A stroked quadratic arc with pressure taper on both ends.
        void Sweep(Vector3 from,Vector3 to,Vector3 bow,float width,Color color,Color tip,
                   float alpha,Brush brush=Brush.Silk,int steps=10)
        {
            if (low) steps=Max(4,steps*2/3);
            Nib last = default;
            var d=to-from;
            for (int i=0;i<=steps;i++)
            {
                float t=(float)i/steps, q=4*t*(1-t);
                var p=from+d*t+bow*q;
                var side=Across(d+bow*(4-8*t));
                Stroke(brush,ref last,p,side*(width*(.07f+.93f*q)),Color.Lerp(color,tip,t),alpha*(.4f+.6f*q),t);
            }
        }

        void Crescent(Vector3 pivot,Vector3 x,Vector3 y,float start,float arc,float width,
                      Color color,Color tip,float alpha,Brush brush=Brush.Dry,int steps=14)
        {
            if (low) steps=Max(5,steps*2/3);
            Nib last=default;
            for (int i=0;i<=steps;i++)
            {
                float t=(float)i/steps, a=start+t*arc, c=Cos(a), s=Sin(a), q=4*t*(1-t);
                var radial=x*c+y*s;
                var n=Across(y*c-x*s);
                // Keep the broad edge in the plane of the sweep while retaining a readable rim edge-on.
                var outward=Unit(radial,eyeUp);
                var span=Vector3.Lerp(outward,Vector3.Dot(outward,n)<0 ? -n : n,.28f);
                Stroke(brush,ref last,pivot+radial,span*(width*(.03f+q)),Color.Lerp(color,tip,t),
                       alpha*(.3f+.7f*q),t);
            }
        }
    }
}
