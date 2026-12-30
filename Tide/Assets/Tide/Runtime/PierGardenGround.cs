using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public sealed partial class PierGarden
    {
        static float Stream(float z) => 8 + .81f * Sin(.212f*z) - .37f * Sin(.397f*z + .6f);
        static float Bank(float z, int side) => Stream(z) + side*(3.27f + .38f*Sin(.35f*z+side*.9f));
        static float Hill(float x, float z) => Max(0, Abs(x)-44)*.41f + Max(0,z-55)*.4f +
            Max(0,-z-30)*.48f*Clamp01((x<0 ? -x-5 : x-14)/8);

        void Surface()
        {
            // Shared indexed strip. The walk collider follows the exact asymmetric banks,
            // including the stony shallows and the rising lane to the north.
            var vertices = new List<Vector3>(3000);
            var triangles = new List<int>(15000);
            var grass = C("8ebf74");
            var moss = C("39795a");
            var shingle = C("a6a783");
            var bed = C("398586");
            for (int z = -40; z <= 65; ++z)
            {
                float lo = Bank(z,-1), hi = Bank(z,1), mid = Stream(z);
                float[] x = { -56,-49,-44,-40,-36,-32,-28,-24,-20,-16,-12,-9,-6,-3,0,
                    lo,(lo+mid)*.5f,mid,(hi+mid)*.5f,hi,16,20,24,28,32,36,40,44,49,56 };
                int stride = x.Length;
                for (int i=0; i<stride; ++i)
                {
                    float dx = i>=15 && i<=19 || i==2 || i==27 ? 0 : R(-.88f,.88f);
                    float h = Rise(z)+Hill(x[i]+dx,z);
                    if (i>=16 && i<=18) h -= (i==17 ? .94f : .79f)*Clamp01((41-z)*.2f);
                    int t = vertices.Count;
                    var p = P(x[i]+dx,h,z);
                    vertices.Add(p);
                    if (z==-40 || i==0) continue;
                    var c = Color.Lerp(moss, grass, .54f + .23f*Sin(.33f*p.x+.41f*z) + .21f*Cos(p.x*.55f-z*.22f));
                    if (z<41 && i>=16 && i<=19)
                        c = i==16 || i==19 ? shingle : bed;
                    // +Z crossed with +X points up.
                    int l = t-stride-1;
                    triangles.Add(l); triangles.Add(t-1); triangles.Add(t);
                    triangles.Add(l); triangles.Add(t); triangles.Add(l+1);
                    c = Tint(c,.065f);
                    a.Tri(vertices[l],vertices[t-1],p,c);
                    a.Tri(vertices[l],p,vertices[l+1],c);
                }
            }
            var mesh = new Mesh {name="晾潮埠 · 溪床与岸坡"};
            mesh.SetVertices(vertices);
            mesh.SetTriangles(triangles,0);
            a.Own(mesh);
            var owner = new GameObject("晾潮埠 · 溪床与岸坡") {layer=8};
            owner.transform.SetParent(w.root,false);
            owner.AddComponent<MeshCollider>().sharedMesh=mesh;

            foreach(int s in new[]{-1,1})
                a.Block(P(s*(EastLimit+.5f),5,12),P(1,24,100));
            a.Block(P(0,5,NorthLimit+.5f),P(101,24,1));
            // The old ridge road continues south at ground level.
            foreach(int side in new[]{-1,1})
                a.Block(P(side*27.75f,5,SouthLimit-.5f),P(45.5f,24,1));
        }

        // Polygon in the XZ plane, with clipped and offset corners. Reused for cobbles,
        // flecks of sand, small wood inlays and scattered petals, without one object per tile.
        void Fleck(Vector3 p, Vector3 right, Vector3 up, Color c)
        {
            var q = p-right;
            var r = p+right;
            var v0 = q-up*.55f;
            var v1 = q+up*.74f;
            var v2 = p+up+right*.23f;
            var v3 = r+up*.47f;
            var v4 = r-up*.63f;
            var v5 = p-up-right*.24f;
            a.Quad(v0,v1,v2,v3,c);
            a.Quad(v0,v3,v4,v5,c);
        }

        void Lanes()
        {
            // Broad north lane on the left bank, traversing the main square in full view of the gate.
            Lane(4.5f,1, G(0,-36),G(0,-19),w.spawn,G(-1,-9),G(-.3f,-4),G(0,3),G(0,8),G(0,22),G(-1.55f,29),
                 G(-3.2f,36),G(-3.2f,40),G(-.95f,47),G(-.95f,50),G(-.95f,53));
            Lane(4.2f,2,G(-31,4),G(-23,5),G(-14,3),G(-6,3.5f),G(0,3),G(3,3));
            Lane(3.95f,3,G(-23,5),G(-23,22),G(-17,25));
            Lane(3.6f,4,G(-23,5),G(-18,8),G(-13,14),G(-12,20),G(-17,24));
            Lane(3.4f,5,G(-1,-9),G(-6,-11),G(-14,-14),G(-20,-12),G(-23,-5),G(-23,5));
            Lane(2.8f,6,G(-20,-12),G(-28,-10),G(-36,-10));
            Lane(3.6f,7,G(-17,24),G(-9,22),G(-3,24),G(3,24));
            Lane(3.7f,8,G(-23,22),G(-30,20),G(-34,15),G(-34,8),G(-30,4));
            Lane(3.7f,9,G(13,3),G(17,3),G(22,4),G(29,2),G(35,-4),G(39,-10));
            Lane(3.85f,10,G(22,4),G(23,9),G(23,19),G(21,24),G(13,24));
            Lane(3.25f,11,G(16,3),G(18,8),G(17.5f,15),G(16,20),G(16,24));
            Lane(3.3f,12,G(16,3),G(14.5f,-3),G(14.4f,-9),G(16.6f,-14),G(14,-19),G(13,-19));
            Lane(3.2f,13,G(14,-19),G(21,-20),G(30,-18),G(36,-13),G(39,-10));
            Lane(3.5f,14,G(0,-19),G(3,-19));
            Lane(3.1f,15,G(21,24),G(28,25),G(36,22),G(36,14),G(32,7),G(29,2));
            Lane(3.2f,16,G(36,22),G(34,30),G(27,36),G(19,43),G(11,50),G(0,52));
            Lane(3.1f,17,G(-34,15),G(-34,27),G(-31,36),G(-17,43),G(-9,50),G(0,52));
            // Dry aprons around the woodwork.
            foreach(var g in TideLayout.Gates)
            {
                var c = g+Y(.027f);
                Fleck(c,X(4.1f),Z(3.28f),C("b69770"));
                Fleck(c+Y(.004f),X(3.9f),Z(3.1f),C("c0a27e"));
                CompassCourt(c);
                for(int i=-3;i<=3;i++)
                {
                    var stone=Tint(chalk);
                    if(Abs(i)<=1)Fleck(c+P(i*.62f,.009f,.01f),X(.321f),Z(.48f),stone);
                    else if(Abs(i)==3)Fleck(c+P(i,.009f,.01f),X(.52f),Z(.48f),stone);
                }
            }
        }

        // Dry-set voussoirs around each gate. Brass ticks and local
        // material colours share the door frame's motif on both approaches.
        void CompassCourt(Vector3 c)
        {
            var tint=c.x< -1?C("4d9481"):c.x>1?C("438193"):C("b96850");
            const int count=32;
            Vector3 Ray(float u)=>P(Sin(u*2*PI/count),0,Cos(u*2*PI/count));
            for(int i=0;i<count;i++)
            {
                var n=Ray(i+.043f);var m=Ray(i+.956f);
                var q=c+Y(.009f);
                var stone=Color.Lerp(granite,chalk,.63f+.22f*Cos(i*4.7f));
                a.Quad(q+n*1.19f,q+n*1.86f,q+m*1.86f,q+m*1.19f,stone);
                a.Quad(q+n*1.89f,q+n*2.04f,q+m*2.04f,q+m*1.89f,i%4==0?brass:tint);
                a.Quad(q+n*2.06f,q+n*2.38f,q+m*2.38f,q+m*2.06f,stone);
                if(i%4!=0)continue;
                var axis=Ray(i+.5f);
                var wing=Vector3.Cross(Vector3.up,axis)*.127f;
                var mark=q+Y(.002f)+axis*1.55f;
                a.Quad(mark-wing,mark+axis*.237f,mark+wing,mark-axis*.237f,tint);
                var glint=mark+Y(.002f);
                a.Quad(glint-wing*.51f,glint+axis*.128f,glint+wing*.51f,glint-axis*.128f,brass);
            }
        }

        void Lane(float width, int index, params Vector3[] points)
        {
            bool paved=index==1||index==2||index==3||index==7||index==10;
            Color clay=paved?C("ae956f"):C("c7ad7e");
            var curb = C("b39161");
            Vector3 prevL=default, prevR=default, prevIL=default, prevIR=default;
            int row = 0;
            // Different strips have small height offsets at junctions to avoid coincident triangles.
            // At intersections a complete course must clear the tops of
            // lower stones. The highest surface remains under both aprons.
            float lift=index switch
            {
                1 or 3 => .0201f,
                2 or 7 or 10 => .0131f,
                _ => .0031f+index*.000249f
            };
            for(int section=0;section<points.Length-1;section++)
            {
                var from = points[section];
                var to = points[section+1];
                var dir = (to-from).normalized;
                var right = Vector3.Cross(Vector3.up,dir).normalized;
                int steps = CeilToInt(Vector3.Distance(from,to)/1.18f);
                for(int i=section==0 ? 0 : 1;i<=steps;i++,row++)
                {
                    var p = Vector3.Lerp(from,to,(float)i/steps)+Y(lift);
                    var edge = right;
                    if (i==steps && section+2<points.Length)
                        edge = (right+Vector3.Cross(Vector3.up,(points[section+2]-to)).normalized).normalized;
                    if (Abs(p.z-36)<.001f || Abs(p.z-50)<.001f)
                        edge = Vector3.right*Sign(edge.x);
                    var l = p-edge*(width*R(.47f,.54f));
                    var r = p+edge*(width*R(.47f,.54f));
                    var il = l+edge*R(.08f,.24f);
                    var ir = r-edge*R(.08f,.24f);
                    // The hill slope changes at exact z cross-sections.
                    if(p.z>34)
                    {
                        l.y=Rise(l.z)+lift; r.y=Rise(r.z)+lift;
                        il.y=Rise(il.z)+lift; ir.y=Rise(ir.z)+lift;
                    }
                    if(row>0)
                    {
                        a.Quad(prevL,l,il,prevIL,curb);
                        a.Quad(prevIL,il,ir,prevIR,Tint(clay,.065f));
                        a.Quad(prevIR,ir,r,prevR,curb);
                        if (p.z<35)
                        {
                            float span = width/(index==1?5:4);
                            int cols = index==1 ? 5 : 4;
                            float len = (p-(prevL+prevR)*.5f).magnitude;
                            for(int j=0;j<cols;j++)
                            {
                                if(rng.Next(100)>(index==1 ? 91:52)) continue;
                                var c = p-dir*len*.5f+right*((j+.5f-cols*.5f+R(-.11f,.11f))*span);
                                var fc = Tint(Color.Lerp(C("d8af82"),C("f1d5a1"),R(.18f,.93f)),.14f);
                                // Preserve the seed sequence used by placing the original grove.
                                var h=.003f+R(0,.0019f);
                                var w=R(.32f,.49f);var d=R(.24f,.49f);
                                if(!paved)
                                    Fleck(c+Y(h),right*span*w,dir*len*d,Color.Lerp(fc,clay,.27f));
                            }
                            if(paved&&p.z> -19.2f)
                            {
                                // Sample the two moving edges per course. This leaves the same
                                // width to walk on when the road bends towards the mill.
                                int stones=cols+(row&1);
                                Vector3 Slab(float u,float v)=>
                                    Vector3.Lerp(Vector3.Lerp(prevIL,prevIR,u),Vector3.Lerp(il,ir,u),v);
                                float cut=0;
                                for(int j=0;j<stones;j++)
                                {
                                    float end=j==stones-1?1:(j+1-.47f*(row&1)+.107f*Sin(j*6.7f+row*13.78f))/cols;
                                    float low=cut+.0051f,high=end-.0051f;
                                    var hue=Color.Lerp(C("c4ac89"),C("e4cc9e"),.52f+.408f*Sin(j*4.61f+row*2.3f));
                                    if(j==0||j==stones-1)hue=Color.Lerp(hue,granite,.27f);
                                    var up=Y(.0046f+.0012f*Sin(j+row*1.65f));
                                    var x0=Slab(low,.021f)+up;var x1=Slab(high,.021f)+up;
                                    var z0=Slab(low,.976f)+up;var z1=Slab(high,.976f)+up;
                                    var heel=Vector3.Lerp(x0,z0,.081f);
                                    var clip=Vector3.Lerp(x0,x1,.108f);
                                    a.Quad(heel,z0,z1,x1,hue);
                                    a.Tri(heel,x1,clip,hue);
                                    a.Quad(clip-up,clip,x1,x1-up,Color.Lerp(hue,shade,.48f));
                                    var lip=Vector3.Lerp(clip,z0,.021f)+Y(.001f);
                                    a.Tri(clip+Y(.001f),lip,x1+Y(.001f),Color.Lerp(hue,ivory,.44f));
                                    if((j*13+row)%9==0)
                                    {
                                        var scar=Vector3.Lerp(z0,z1,.64f)+Y(.0011f);
                                        a.Tri(scar,scar+(z1-z0)*.109f,scar+(x1-z1)*.076f,Color.Lerp(hue,granite,.31f));
                                    }
                                    cut=end;
                                }
                                if(row%3==1&&Abs(p.x)>2.42f&&Abs(p.z-3)>2.25f)
                                {
                                    var shoulder=(row%2==0?l:r)-Y(lift);
                                    a.Grass(shoulder,.232f,5,leaf,index*71+row);
                                    var wing=right*(row%2==0?-1:1);
                                    Fleck(shoulder+wing*.18f+Y(.007f),right*.218f,dir*.31f,C("749653"));
                                }
                            }
                            if(!paved&&row%2==0)Fleck(l+Y(.004f),right*.17f,dir*.12f,chalk);
                        }
                    }
                    prevL=l; prevR=r; prevIL=il; prevIR=ir;
                }
            }
        }
    }
}
