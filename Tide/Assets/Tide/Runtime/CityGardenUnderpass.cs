using UnityEngine;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public static partial class CityGarden
    {
        sealed partial class Garden
        {
            // 052. A short circuit below the west end of the promenade.
            // The 091 sightline, the upper slab and both quays stay in place.
            // All points are in authored metres. Nothing uses the garden RNG.
            // House() sinks the upper shop basements to y=2. The closest
            // facade is at z=-6.70. Leave .45 m of stone in front of it.
            const float CellarWest=-37.4f, CellarEast=-16.8f, QuayJamb=-23.2f,
                CellarBack=-6.25f, CellarFront=5.35f, WindowWest=-31.2f, WindowEast=-23.2f,
                WindowBack=-1.55f, WindowFront=.65f, Spring=3.6f;
            static readonly Color
                grout=C("373349"), ashlar=C("686881"), copper=C("cd7950"),
                dusk=C("565573"), coal=C("413950"), kiln=C("ff9039"), wick=C("fff6b5");

            // The original shell has a 10.2 m wide recess in front of the
            // bamboo. Its centre is still closed to the actor and camera.
            void UnderpassShell()
            {
                void Stone(float x0,float x1,float z0,float z1)
                    => a.Box(V((x0+x1)*.5f,2.48f,(z0+z1)*.5f),V(x1-x0,7.78f,z1-z0),shade);
                Stone(CellarEast,38.9f,-9.9f,3.9f);
                Stone(5.1f,38.9f,3.9f,8.8f);
                Stone(CellarEast,-5.1f,3.9f,8.8f);
                Stone(-38.9f,CellarEast,-9.9f,CellarBack);
                Stone(-38.9f,CellarWest,CellarBack,8.8f);
                Stone(CellarWest,QuayJamb,CellarFront,8.8f);

                // Continuous stops at the toes of the dressed masonry. At a
                // wall the motor adds .285 and the eye may retract to .58.
                // Keep the mouldings and fire cups behind that minimum orbit.
                const float toe=.75f;
                void Stop(float x0,float x1,float z0,float z1,float low=-1.35f)
                    => a.Block(V((x0+x1)*.5f,(low+6.35f)*.5f,(z0+z1)*.5f),
                        V(x1-x0,6.35f-low,z1-z0));
                Stop(CellarEast-toe,38.9f,-9.95f,8.85f);
                Stop(-38.9f,CellarWest+toe,-9.95f,8.85f);
                Stop(CellarWest,CellarEast,-9.95f,CellarBack+toe);
                Stop(CellarWest,QuayJamb+toe,CellarFront-toe,8.85f);
                Stop(WindowWest-toe,WindowEast+toe,WindowBack-toe,WindowFront+toe);
                // The lowest spring is 3.60 m. Stop steep upward orbits
                // before the voussoirs, leaving the y=7 lane completely free.
                Stop(CellarWest,CellarEast,CellarBack,8.85f,3.46f);
                void Base(float x0,float x1,float z0,float z1)
                {
                    var mid=V((x0+x1)*.5f,-.36f,(z0+z1)*.5f);
                    var size=V(x1-x0,.72f,z1-z0);
                    a.Box(mid,size,grout);
                    // As on TideArt.Path, overlap only the collision ends.
                    a.Walk(mid,size+.012f*F,Quaternion.identity);
                }
                Base(CellarWest,CellarEast,CellarBack,CellarFront);
                Base(QuayJamb,CellarEast,CellarFront,9);
            }

            // Torch positions also paint the falloff into the stone corners
            // once at build time. No point lights, extra materials or updates.
            static readonly Vector3[] fires={
                V(-23.00f,1.32f,7.54f), V(-17.00f,1.68f,6.43f),
                V(-23.00f,1.50f,.24f), V(-31.40f,1.27f,-1.14f),
                V(-25.03f,1.03f,5.15f), V(-29.51f,1.54f,-6.05f),
                V(-35.82f,1.47f,5.15f), V(-37.20f,1.08f,-3.48f),
                V(-20.54f,1.13f,-6.05f)
            };
            static Color FireWash(Vector3 p,Color c)
            {
                float heat=0;
                foreach(var lamp in fires)
                {
                    var d=lamp-p;
                    float weight=1f-Mathf.Min(1,(d.x*d.x+d.z*d.z+.63f*d.y*d.y)/11);
                    heat=Mathf.Max(heat,weight*weight);
                }
                // The quay admits daylight only at the entrance.
                float day=Mathf.Clamp01((p.z-5.45f)*.29f);
                return Color.Lerp(Color.Lerp(c,kiln,.77f*heat),poolTile,.66f*day);
            }
            void FiredStone(Vector3 p,Vector3 q,Vector3 r,Vector3 s,Color c)
                => a.WashQuad(p,q,r,s,FireWash(p,c),FireWash(q,c),FireWash(r,c),FireWash(s,c));

            void VaultMasonry()
            {
                // A dark soffit below the untouched high street. Face down.
                a.Quad(V(CellarWest,6.34f,CellarBack),V(CellarEast,6.34f,CellarBack),
                    V(CellarEast,6.34f,8.8f),V(CellarWest,6.34f,8.8f),coal);
                // A small independent stream keeps every original flower,
                // awning and bamboo stem reproducible across this addition.
                var rng=new System.Random(52);
                float Unit()=>(float)rng.NextDouble();
                void Pave(float x0,float x1,float z0,float z1,int rows)
                {
                    float pitch=(z1-z0)/rows;
                    for(int j=0;j<rows;j++)
                    {
                        float x=x0;
                        while(x<x1)
                        {
                            float next=x+1.12f+Unit()*.84f;
                            if(next>x1-.64f)next=x1;
                            float z=z0+pitch*j, height=.008f+.011f*Unit();
                            var p=V(x+.025f,height,z+.024f);
                            var q=V(x+.02f+.045f*Unit(),height,z+pitch-.021f);
                            var r=V(next-.023f,height,z+pitch-.026f);
                            var s=V(next-.02f-.048f*Unit(),height,z+.017f);
                            if(x<WindowWest||next>WindowEast||z<WindowBack||z+pitch>WindowFront)
                                FiredStone(p,q,r,s,Color.Lerp(ashlar,slate,.18f+.6f*Unit()));
                            x=next;
                        }
                    }
                }
                Pave(CellarWest,CellarEast,CellarBack,CellarFront,12);
                Pave(QuayJamb,CellarEast,CellarFront,9,4);

                // The positive face of each course is on the room side.
                void Wall(float x0,float z0,float x1,float z1)
                {
                    var p=V(x0,0,z0);var q=V(x1,0,z1);
                    float span=(q-p).magnitude;
                    var along=(q-p)/span;var inward=Vector3.Cross(along,U);
                    var root=p+inward*.012f;
                    a.Quad(root,root+along*span,root+along*span+6.38f*U,root+6.38f*U,grout);
                    for(int j=0;j<6;j++)
                    {
                        float d=0;
                        while(d<span)
                        {
                            float end=d+1.02f+.73f*Unit();
                            if(end>span-.57f)end=span;
                            var corner=root+inward*(.008f+.013f*Unit())+along*(d+.021f)+U*(j*.61f+.022f);
                            var edge=corner+along*(end-d-.044f);
                            var height=U*(.558f+.018f*Unit());
                            FiredStone(corner,edge,edge+height,corner+height,Color.Lerp(dusk,slate,Unit()*.46f));
                            d=end;
                        }
                    }
                    // Two shallow battered courses express the collision toe.
                    var v=along*span;
                    var b=p+.74f*inward;
                    var t=p+.38f*inward+.26f*U;
                    FiredStone(b,b+v,t+v,t,coal);
                    var e=p+.036f*inward+.40f*U;
                    FiredStone(t,t+v,e+v,e,dusk);
                }
                Wall(CellarWest,CellarBack,CellarEast,CellarBack);
                Wall(CellarEast,CellarBack,CellarEast,8.8f);
                Wall(QuayJamb,8.8f,QuayJamb,CellarFront);
                Wall(QuayJamb,CellarFront,CellarWest,CellarFront);
                Wall(CellarWest,CellarFront,CellarWest,CellarBack);
                Wall(WindowEast,WindowFront,WindowEast,WindowBack);
                Wall(WindowWest,WindowBack,WindowWest,WindowFront);
            }

            // Omit spandrels concealed by a barrel. The room-facing sides
            // alone close the space above the arches at each end.
            enum Infill { Front, Back, Both, None }
            const int Bricks=11;
            void BrickRing(Vector3 foot,Vector3 across,float radius,Infill cap,bool entrance=false)
            {
                var n=Vector3.Cross(across,U);
                var centre=foot+Spring*U;
                float rise=entrance?1.94f:1.68f;
                Vector3 Edge(int index,float thickness)
                {
                    float t=index*Mathf.PI/Bricks;
                    return centre-across*((radius-thickness)*Mathf.Cos(t))+U*((rise-thickness)*Mathf.Sin(t));
                }
                for(int i=0;i<Bricks;i++)
                {
                    bool key=i==Bricks/2;
                    float lip=key?.37f:.29f;
                    var b0=Edge(i,lip);var b1=Edge(i+1,lip);
                    var p0=Edge(i,0);var p1=Edge(i+1,0);
                    var r0=Edge(i,.224f);var r1=Edge(i+1,.224f);
                    var h0=p0+(6.38f-p0.y)*U;var h1=p1+(6.38f-p1.y)*U;
                    var rim=entrance?stone:Color.Lerp(ashlar,copper,.37f);
                    var tint=key?(entrance?blue:copper):i%2==0?rim:Color.Lerp(rim,dusk,.31f);
                    var thickness=.16f*n;
                    // Same depth at both ends of every rib, including the
                    // key. A projecting key has closed radial end faces.
                    a.Quad(b0-thickness,b1-thickness,b1+thickness,b0+thickness,coal);
                    for(int side=-1;side<=1;side+=2)
                    {
                        var outer=.225f*side*n;var inner=thickness*side;
                        if(cap==Infill.Both||cap==(side>0?Infill.Front:Infill.Back))
                            Panel(p0+outer,p1+outer,h1+outer,h0+outer,side>0,
                                entrance&&side>0?shade:Color.Lerp(coal,dusk,i%2==0?.28f:.42f));
                        Panel(r0+outer,r1+outer,p1+outer,p0+outer,side>0,tint);
                        Panel(b0+inner,b1+inner,r1+outer,r0+outer,side>0,
                            entrance?gold:Color.Lerp(dusk,copper,i%2==0?.65f:.32f));
                    }
                    if(key)
                    {
                        var q0=Edge(i,.29f);var q1=Edge(i+1,.29f);
                        a.Quad(b0+thickness,q0+thickness,q0-thickness,b0-thickness,copper);
                        a.Quad(b1-thickness,q1-thickness,q1+thickness,b1+thickness,copper);
                    }
                }
                for(int s=-1;s<=1;s+=2)
                {
                    var root=foot+s*across*(radius-.154f);
                    var size=across*.29f+Vector3.Scale(n,n)*.45f;
                    a.Box(root+.5f*Spring*U,size+Spring*U,entrance?stone:ashlar);
                    a.Box(root+.245f*U,size+.49f*U+.096f*across+.11f*Vector3.Scale(n,n),dusk);
                    a.Box(root+(Spring-.092f)*U,size+.184f*U+.09f*across+.094f*Vector3.Scale(n,n),entrance?gold:copper);
                }
            }

            void BrickBarrel(Vector3 start,Vector3 end,Vector3 across,float radius,float rise)
            {
                var span=end-start;
                var a0=start-radius*across+Spring*U;
                for(int i=1;i<=Bricks;i++)
                {
                    float angle=i*Mathf.PI/Bricks;
                    var a1=start-(radius*Mathf.Cos(angle))*across+(Spring+rise*Mathf.Sin(angle))*U;
                    Panel(a0,a1,a1+span,a0+span,Vector3.Dot(span,Vector3.Cross(across,U))>0,
                        i%2==0?coal:Color.Lerp(coal,dusk,.34f));
                    a0=a1;
                }
            }

            void BrickWindows()
            {
                // Two deep grilles share a sill. Through them one can watch
                // the opposite run of warm stones pass behind the cold bars.
                const float mid=-27.2f,z=-.45f;
                a.Box(V(mid,.42f,z),V(8,.84f,2.2f),coal);
                a.Box(V(mid,4.53f,z),V(8,3.68f,2.2f),dusk);
                for(int i=-1;i<=1;i++)
                    a.Box(V(mid+i*3.59f,1.76f,z),V(.82f,1.91f,2.2f),ashlar);
                for(int s=-1;s<=1;s+=2)
                {
                    var edge=V(mid,0,z+1.1f*s);
                    a.Box(edge+.815f*U,V(8,.15f,.28f),copper);
                    a.Box(edge+2.67f*U,V(8,.14f,.22f),ashlar);
                    a.Box(edge+.122f*U+.33f*s*F,V(8,.244f,.80f),coal);
                    a.Box(edge+.32f*U+.12f*s*F,V(8,.16f,.49f),dusk);
                    for(int j=-1;j<=1;j+=2)
                    {
                        var e=edge+1.795f*j*R;
                        for(int k=-2;k<=2;k++)
                        {
                            var upright=e+.47f*k*R-.1f*s*F;
                            a.Box(upright+1.74f*U,V(.071f,1.78f,.084f),tile);
                            if(k==0)a.Box(upright+1.66f*U,V(.119f,.144f,.115f),gold);
                        }
                        var mark=e+1.66f*U-.035f*s*F;
                        for(int k=-1;k<=1;k+=2)
                        {
                            var tip=mark+k*.47f*R;
                            a.Beam(tip,mark+.61f*U,.064f,.066f,gold);
                            a.Beam(tip,mark-.49f*U,.064f,.066f,copper);
                        }
                    }
                }
            }

            void BrickFire(Vector3 p,int index)
            {
                // A low, three-lobed flame grows out of a wrought cup.
                var foot=p-U*.23f;
                a.Rod(V(p.x,.13f,p.z),foot,.091f,.067f,coal,5);
                a.Rod(foot,foot+.16f*U,.081f,.185f,copper,6);
                a.Rod(foot+.16f*U,foot+.215f*U,.199f,.187f,ink,6);
                var flick=Ray(index*2.44f);
                var core=p+.124f*U;
                a.Rod(p-.019f*U,core,.115f,.137f,kiln,5);
                a.Rod(core,p+(.454f+.074f*Mathf.Cos(index))*U+.09f*flick,.137f,0,wick,5);
                a.Rod(p-.064f*flick,p+.26f*U-.15f*flick,.089f,0,honey,4);
                a.Glow(core,.96f,kiln);
                a.Glow(core,.42f,wick);
            }

            void QuayFlower()
            {
                // Turquoise inlay unique to the return throat. From inside
                // the two petals repeat on the floor towards the blue quay.
                for(int side=-1;side<=1;side+=2)
                {
                    var centre=V(-20,5.68f,side>0?8.54f:5.65f);
                    var p=centre+side*.238f*F;
                    for(int k=0;k<6;k++)
                    {
                        float t=k*Mathf.PI/3;
                        var tip=R*Mathf.Cos(t)+U*Mathf.Sin(t);
                        var span=Vector3.Cross(F,tip);
                        var left=p+tip*.307f-span*.106f;
                        var right=p+tip*.307f+span*.106f;
                        Panel(p+tip*.058f,left,p+tip*.566f,right,side>0,k%2==0?glass:mint);
                    }
                    a.Rod(p-.023f*side*F,p+.036f*side*F,.125f,.094f,honey,6);
                }
                for(int i=0;i<5;i++)
                {
                    var c=V(-20,.034f,4.86f+.88f*i);
                    for(int s=-1;s<=1;s+=2)
                    {
                        var v=s*.63f*R-.38f*F;
                        var edge=s*.093f*R+.123f*F;
                        Panel(c,c+v*.51f+edge,c+v,c+v*.51f-edge,s>0,i%2==0?glass:mint);
                    }
                }
            }

            void Underpass()
            {
                VaultMasonry();
                BrickWindows();
                // Twin east-west galleries and a broad western turning bay.
                foreach(float z in new[]{3f,-3.9f})
                {
                    BrickBarrel(V(-31,0,z),V(-23.4f,0,z),F,2.35f,1.68f);
                    BrickRing(V(-31,0,z),F,2.35f,Infill.Front);
                    BrickRing(V(-27.2f,0,z),F,2.35f,Infill.None);
                    BrickRing(V(-23.4f,0,z),F,2.35f,Infill.Back);
                }
                BrickRing(V(-34.3f,0,-.45f),R,3.1f,Infill.Both);
                BrickRing(V(-20,0,-.45f),R,3.2f,Infill.Both);
                BrickBarrel(V(-20,0,5.65f),V(-20,0,8.54f),R,3.2f,1.94f);
                BrickRing(V(-20,0,8.54f),R,3.2f,Infill.Front,true);
                BrickRing(V(-20,0,5.65f),R,3.2f,Infill.Back,true);
                QuayFlower();
                for(int i=0;i<fires.Length;i++)BrickFire(fires[i],i);
            }
        }
    }
}
