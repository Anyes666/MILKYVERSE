using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideArt
    {
        // The existing pool owns water contact, the shoreline and the depth
        // buffer. Only the air between its surface and the stones is drawn here.
        internal void MarketSpring(Vector3 head, float waterY)
        {
            if (finished) throw new InvalidOperationException("The zone is already built.");
            var shader = Resources.Load<Shader>("ArtKit/TideSpring");
            if (!shader) throw new InvalidOperationException("Missing ArtKit/TideSpring");
            var mat = new Material(shader) { name = "Tide spring" };
            Own(mat);
            mat.SetTexture("_Brush", Surface(Kind.Water).GetTexture("_Brush"));
            mat.SetColor("_Mist", layout.mist);
            mat.SetColor("_Sky", layout.sky);
            mat.SetVector("_Air", new Vector4(layout.fogStart,
                1 / Max(1f, layout.fogEnd - layout.fogStart), 0, 0));
            var node = Child("Market spring");
            node.transform.localPosition = new Vector3(head.x, waterY, head.z);
            var mesh = new SpringMesh().Build(waterY - head.y);
            Own(mesh);
            node.AddComponent<MeshFilter>().sharedMesh = mesh;
            var r = node.AddComponent<MeshRenderer>();
            r.sharedMaterial = mat;
            r.shadowCastingMode = ShadowCastingMode.Off;
            r.receiveShadows = false;
            r.lightProbeUsage = LightProbeUsage.Off;
            r.reflectionProbeUsage = ReflectionProbeUsage.Off;
            r.motionVectorGenerationMode = MotionVectorGenerationMode.ForceNoMotion;
        }
    }

    internal sealed class SpringMesh
    {
        const float Tau = 2*PI;
        readonly List<Vector3> vertices = new List<Vector3>(3400);
        readonly List<Vector3> normals = new List<Vector3>(3400);
        readonly List<Vector4> flow = new List<Vector4>(3400);
        readonly List<Vector4> shape = new List<Vector4>(3400);
        readonly List<int> indices = new List<int>(17000);

        internal Mesh Build(float lip)
        {
            // Each starting ring lies inside the original seeded rock stack.
            // Offsets in metres relative to the foot of the stack.
            Jet(-.16f, 1.565f, -.214f, 1.175f, -.14f, .084f, .14f, lip);
            Jet(-.353f, 1.430f, .070f, .797f, .019f, .068f, .53f, lip);
            Jet(-.312f, 1.257f, .313f, .603f, .092f, .034f, .87f, lip);
            var m = new Mesh { name = "Market spring" };
            m.SetVertices(vertices);
            m.SetNormals(normals);
            m.SetUVs(0, flow);
            m.SetUVs(1, shape);
            m.SetTriangles(indices, 0);
            var bounds = m.bounds;
            bounds.Expand(new Vector3(.86f, .48f, .86f));
            m.bounds = bounds;
            m.UploadMeshData(true);
            return m;
        }

        void Add(Vector3 p, Vector3 normal, Vector4 f, Vector4 s)
        {
            vertices.Add(p);
            normals.Add(normal);
            flow.Add(f);
            shape.Add(s);
        }

        void Tri(int a, int b, int c)
        {
            indices.Add(a); indices.Add(b); indices.Add(c);
        }

        void Panel(int i, int stride)
        {
            Tri(i, i+1, i+stride);
            Tri(i+1, i+stride+1, i+stride);
        }

        void Jet(float x, float y, float z, float run, float skew, float radius, float seed, float lip)
        {
            float h = y-lip;
            var source = new Vector3(x,h,z);
            var span = new Vector3(-run,0,skew);
            var side = Vector3.Cross(span,Vector3.up).normalized;
            float duration = Sqrt(2*h/9.81f);
            bool thread = radius<.05f;
            int sides = thread ? 8 : 14;
            const int steps = 32;
            for (int j=0;j<=steps;++j)
            {
                // Equal time steps. Continue into the pool so its depth masks
                // the open end. A*v is constant before the small surface waves.
                float t = 1.026f*j/steps;
                var centre = source+span*t-Vector3.up*(h*t*t);
                var velocity = span-Vector3.up*(2*h*t);
                var crown = Vector3.Cross(side,velocity).normalized;
                float r = radius*Sqrt(span.magnitude/velocity.magnitude);
                float aspect = Lerp(1.23f,1.04f,t);
                for (int i=0;i<=sides;++i)
                {
                    float u = i/(float)sides;
                    float a = i==sides ? 0 : u*Tau;
                    float curl = 1+.052f*Sin(3*a+3.5f*t+seed*15)+.032f*Sin(5*a-7*t);
                    var radial = crown*(Cos(a)/aspect)+side*(Sin(a)*aspect);
                    var n = (crown*(Cos(a)*aspect)+side*(Sin(a)/aspect)).normalized;
                    if (j<steps && i<sides) Panel(vertices.Count,sides+1);
                    Add(centre+radial*(r*curl),n,new Vector4(u,duration*t,seed,0),
                        new Vector4(r,t,0,0));
                }
            }

            var hit = source+span-Vector3.up*h;
            float scale = radius/.084f;
            Rim(hit,scale,seed);
            for (int i=0;i<(thread ? 10 : 21);++i) Drop(hit,scale,seed,i);
        }

        // Irregular annular crown. A narrow ridge rises above a broken,
        // shallow outer skirt. The inner and outer edges sink below the pool.
        void Rim(Vector3 hit, float scale, float seed)
        {
            const int sides = 46, width = 5;
            for (int j=0;j<width;++j)
            {
                float r = j==0 ? .024f : j==1 ? .063f : j==2 ? .095f : j==3 ? .143f : .211f;
                float y = j==0 || j==4 ? -.011f : j==1 ? .029f : j==2 ? .043f : .009f;
                for (int i=0;i<=sides;++i)
                {
                    float u = i/(float)sides;
                    float a = i==sides ? 0 : u*Tau;
                    var dir = new Vector3(Cos(a),0,Sin(a));
                    float wobble = 1+.14f*Sin(5*a+seed*10)+.12f*Sin(9*a-seed*8);
                    float peaks = Max(0,Sin(7*a+seed*32)) * (.78f+.54f*Cos(a*4));
                    float rise = y>0 ? y*(.79f+peaks*peaks) : y;
                    var p = hit+(dir*(r*wobble)+Vector3.up*rise)*scale;
                    var n = (Vector3.up+dir*(j==2 ? .06f : j<2 ? -.79f : .58f)).normalized;
                    if (i<sides && j<width-1) Panel(vertices.Count,sides+1);
                    Add(p,n,new Vector4(u,j*.25f,seed,1),new Vector4(rise*scale,0,0,0));
                }
            }
        }

        // Droplets are small closed solids. Their launch phase, range and
        // flight time are baked into the mesh, with no CPU simulation.
        void Drop(Vector3 hit, float scale, float seed, int i)
        {
            float Grain(float x) => Repeat(seed*8.13f+i*x,1);
            float a = Tau*Grain(.618034f);
            var dir = new Vector3(Cos(a),0,Sin(a));
            float duration = (.179f+.175f*Grain(.471f))*Sqrt(scale);
            float distance = (.078f+.193f*Grain(.374f))*scale;
            float radius = (.005f+.011f*Grain(.318f))*Sqrt(scale);
            var root = hit+dir*(.049f*scale);
            var f = new Vector4(Grain(.724f),duration,seed,2);
            var s = new Vector4(dir.x*distance,dir.z*distance,radius,Grain(.158f));
            int start = vertices.Count;
            const int n = 5;
            Add(root,Vector3.up,f,s);
            for (int j=0;j<2;++j)
            for (int k=0;k<n;++k)
            {
                float b = Tau*k/n;
                var normal = new Vector3(.8660254f*Cos(b),j==0 ? .5f : -.5f,.8660254f*Sin(b));
                Add(root,normal,f,s);
            }
            Add(root,Vector3.down,f,s);
            for (int k=0;k<n;++k)
            {
                int l = start+1+k, r = start+1+(k+1)%n;
                Tri(start,r,l);
                Tri(l,r,r+n); Tri(l,r+n,l+n);
                Tri(start+2*n+1,l+n,r+n);
            }
        }
    }
}
