using UnityEngine;

namespace Milk.Tide
{
    public static partial class CityGarden
    {
        sealed partial class Garden
        {
            // 063. An open ruin, with its arches springing from the existing
            // piers. Keep the approach and the combat floor clear. This pass
            // consumes no draws from the shared street layout generator.
            void CourtInlay(Vector3 foot,float height)
            {
                // The low band is narrow enough to stay inside the foot.
                Band(foot+.491f*U,.638f,.685f,.189f,blue,8);
                Band(foot+.68f*U,.685f,.627f,.043f,honey,8);
                Band(foot+2.83f*U,.573f,.724f,.116f,stone,8);
                Band(foot+2.946f*U,.724f,.732f,.145f,gold,8);
                Band(foot+3.091f*U,.732f,.735f,.22f,pearl,8);
                Band(foot+3.311f*U,.735f,.548f,.157f,chalk,8);
                float Surface(float y)=>.67f*(1-.24f*y/height)*Mathf.Cos(Turn/16)-.008f;
                for(int k=0;k<8;k++)
                {
                    var n=Ray((k+.5f)*Turn/8);
                    var side=Vector3.Cross(U,n);
                    var neck=foot+Surface(1.36f)*n+1.36f*U;
                    var brow=foot+Surface(2.6f)*n+U*2.6f;
                    var tip=foot+Surface(.879f)*n+.879f*U;
                    var wing=.157f*side;
                    var rib=neck+.081f*n;
                    a.Tri(tip,neck+wing,rib,k%2==0?gold:pearl);
                    a.Tri(tip,rib,neck-wing,k%2==0?honey:stone);
                    a.Tri(rib,neck+wing,brow,k%2==0?blue:stone);
                    a.Tri(neck-wing,rib,brow,k%2==0?glass:pearl);
                }
            }

            static Vector3 ArchFoot(int bay)=>V(0,0,Court)+15.03f*Ray((bay-2.75f)*Turn/12);
            static float ArchRise(int bay)=>bay==3?4.14f:bay%2==0?3.34f:3.71f;

            static readonly Vector3 CourtDrum=V(15,-2,107.38f);
            // Optical only. The actual Vault follows eight chords, not the
            // continuous design parabola. Sample those exact chords. An edge
            // point is within .31 m of the axis, plus at most .18 m along it.
            // Use the sum as a conservative bound at the sloping joints.
            static class Optics { internal static readonly Vector4[] Stops=ArchStops(); }
            static Vector4[] ArchStops()
            {
                var chain=new System.Collections.Generic.List<Vector4>(240);
                void Stop(Vector3 v,float r)=>chain.Add(new Vector4(v.x,v.y,v.z,r));
                void Trace(Vector3 p,Vector3 q,float rise)
                {
                    Vector3 last=p+3.15f*U;
                    Stop(last,.49f);
                    for(int i=1;i<=8;i++)
                    {
                        float t=i*.125f,u=2*t-1;
                        var end=Vector3.Lerp(p,q,t)+U*(3.15f+rise*(1-.14f*Mathf.Abs(u)-.86f*u*u));
                        int n=Mathf.CeilToInt(Vector3.Distance(last,end)/.36f);
                        for(int j=1;j<=n;j++)Stop(Vector3.Lerp(last,end,(float)j/n),.49f);
                        last=end;
                    }
                }
                for(int bay=1;bay<6;bay++)
                {
                    var p=ArchFoot(bay-1);var q=ArchFoot(bay);
                    float rise=ArchRise(bay);
                    Trace(p,q,rise);
                    Stop((p+q)*.5f+U*(3.15f+rise),.632f);
                    if(bay==3)
                    {
                        Vector3 d=Vector3.Cross(U,(q-p).normalized)*.32f;
                        Trace(p-d,q-d,rise-.76f);Trace(p+d,q+d,rise-.76f);
                    }
                }
                return chain.ToArray();
            }
            internal static float CourtEye(Vector3 focus,Vector3 axis,float distance,float pad)
            {
                float best=distance;
                var end=focus+distance*axis;
                if(end.z>103.12f-pad&&axis.z>.001f)
                    best=Mathf.Min(best,(103.12f-pad-focus.z)/axis.z-.105f);
                var span=CourtDrum-focus;
                float d=axis.x*axis.x+axis.z*axis.z;
                float v=axis.x*span.x+axis.z*span.z;
                if(v>0&&d>1e-7f)
                {
                    float r=8.03f+pad;
                    float disc=v*v-d*(span.x*span.x+span.z*span.z-r*r);
                    if(disc>0)best=Mathf.Min(best,(v-Mathf.Sqrt(disc))/d-.105f);
                }
                // The inner face lies well outside a 13 m radius. Low chase
                // views and turns inside that circle do not scan the ribs.
                float Radial(Vector3 p)=>p.x*p.x+(p.z-Court)*(p.z-Court);
                if(Mathf.Max(focus.y,end.y)<2.12f||
                   (Radial(focus)<169&&Radial(end)<169))return Mathf.Max(.58f,best);
                const float ease=.83f;
                foreach(var stop in Optics.Stops)
                {
                    var delta=new Vector3(stop.x,stop.y,stop.z)-focus;
                    float t=Vector3.Dot(axis,delta);
                    float radius=stop.w+pad;
                    if(t<=0||t>best+radius+.11f)continue;
                    float l2=delta.sqrMagnitude-t*t;
                    if(l2>(radius+ease)*(radius+ease))continue;
                    float hit=t-.105f;
                    if(l2<=radius*radius)hit-=Mathf.Sqrt(radius*radius-l2);
                    else hit=Mathf.SmoothStep(hit,distance,(Mathf.Sqrt(l2)-radius)/ease);
                    best=Mathf.Min(best,hit);
                }
                return Mathf.Max(.58f,best);
            }

            void CourtArches()
            {
                Vector3 last=Vector3.zero;
                for(int bay=0;bay<6;bay++)
                {
                    var foot=ArchFoot(bay);
                    if(bay!=0)
                    {
                        var mid=(last+foot)*.5f;
                        var along=(foot-last).normalized;
                        var n=Vector3.Cross(U,along);
                        float rise=ArchRise(bay);
                        float peak=3.15f+rise;
                        Vault(last,foot,peak,rise,pearl,false);
                        // Short projecting keystones catch the sun, with
                        // loose tendrils only on the broken outer bays.
                        var key=mid+U*peak;
                        a.Rod(key-.415f*U,key+.31f*U,.264f,.455f,stone,6);
                        a.Rod(key+.31f*U,key+.396f*U,.465f,.471f,gold,6);
                        if(bay==3)
                        {
                            for(int s=-1;s<=1;s+=2)
                                Vault(last+.32f*n*s,foot+.32f*n*s,peak-.76f,rise-.76f,stone,false);
                            a.CityBloom(key+.373f*n,n,.36f,peach,.25f,true);
                        }
                        if(bay==1||bay==4)
                        {
                            var anchor=foot-.29f*along+3.273f*U+.575f*n;
                            for(int j=0;j<3;j++)
                            {
                                Vector3 prev=anchor+along*(j*.211f);
                                for(int k=1;k<=4;k++)
                                {
                                    var end=prev+U*(-.18f-.074f*j)+n*(k==1?.223f:.048f)+along*(.086f*Mathf.Sin(j+2.6f*k));
                                    var half=.022f*along;
                                    a.Sail(prev-half,prev+half,end+half,end-half,leaf,0,0,0,0);
                                    float sign=(j+k)%2==0?1:-1;
                                    a.CityLeaf(end,end+.29f*sign*along-.22f*U+.05f*n,
                                               .1f*(along+sign*U),.042f*n,sign<0?leaf:jade,k<3);
                                    if(k==2||k==4)a.CityBloom(end+.052f*n,n,.14f,k==2?pink:peach,j,false);
                                    prev=end;
                                }
                            }
                        }
                    }
                    last=foot;
                }
            }

            void CourtTower(Vector3 root,float radius)
            {
                // Set the glass in each flat of the 16-sided drum and
                // turn its reveals back into the wall.
                float apothem=radius*Mathf.Cos(Turn/32);
                Band(root+1.62f*U,radius+.24f,radius+.07f,.83f,slate,16);
                Band(root+2.45f*U,radius+.07f,radius+.06f,.127f,gold,16);
                Band(root+11.19f*U,radius+.02f,radius+.31f,.4f,stone,16);
                Band(root+11.59f*U,radius+.31f,radius+.06f,.192f,honey,16);
                for(int j=6;j<13;j++)
                {
                    float angle=(j+.5f)*360/16;
                    var n=Ray(angle*Mathf.Deg2Rad);
                    Window(root+3.19f*U+apothem*n,2.12f,7.26f,angle+180,false);
                    var seam=root+Ray(j*Turn/16)*radius;
                    a.Rod(seam+2.55f*U,seam+11.26f*U,.169f,.111f,pearl,6);
                }
            }

            void CourtCypress(Vector3 basePoint,float height,int i,int j)
            {
                var p=basePoint+.79f*U-.986f*F;
                float twist=1.93f*i+.91f*j;
                var lean=Ray(twist)*.22f;
                float crown=height-1.54f;
                var low=p+.78f*U;
                var tint=j==0?leaf:Color.Lerp(leaf,jade,.47f+.17f*Mathf.Sin(twist));
                a.Rod(p,low+crown*.52f*U+lean*.5f,.138f,.082f,wood,5);
                a.CityCrown(low,lean,crown,j==0?1.04f:.829f,twist,tint);
                for(int k=0;k<3;k++)
                {
                    var dir=Ray(twist+Turn*k/3);
                    var loc=low+U*crown*(.16f+.147f*k);
                    a.CityLeaf(loc,loc+1.15f*dir+.38f*U,Vector3.Cross(U,dir)*.343f,
                               U*.16f,k==1?leaf:tint,false);
                }
            }
        }
    }

    public sealed partial class TideArt
    {
        // Continuous shadowed skirts, lobes and a soft leaning tip.
        // The ring profile folds back twice. Vertices share normals along
        // each belt, with a darker colour below each overhang.
        internal void CityCrown(Vector3 root,Vector3 lean,float height,float width,float twist,Color c)
        {
            const int sides=7;
            var b=At(root);
            var up=Vector3.up;
            var dark=Color.Lerp(c,new Color(.067f,.153f,.254f),.55f);
            var lit=Color.Lerp(c,new Color(.925f,.946f,.565f),.28f);
            int start=b.Add(root-.108f*height*up,-up,dark);
            void Ring(float t,float r,float pitch,Color tint)
            {
                int at=b.points.Count;
                var mid=root+height*t*up+t*t*lean;
                for(int k=0;k<sides;k++)
                {
                    float theta=Tau*k/sides+twist+.372f*t;
                    float varLobe=Mathf.Sin(k*4.79f+5.31f*t+twist);
                    var ray=new Vector3(Mathf.Sin(theta),0,Mathf.Cos(theta));
                    var p=mid+width*r*((1+.138f*varLobe)*ray+.08f*varLobe*up);
                    b.Add(p,(ray+pitch*up).normalized,Color.Lerp(tint,lit,.103f*(1+varLobe)));
                }
                if(at==start+1)Fan(b,at,start,sides,false);
                else Belt(b,at-sides,at,sides);
            }
            Ring(0,.624f,-.64f,dark);
            Ring(.22f,1,.14f,c);
            Ring(.43f,.63f,.6f,lit);
            Ring(.444f,.84f,-.55f,dark);
            Ring(.716f,.407f,.73f,c);
            Ring(.743f,.51f,-.46f,FootShade(c));
            Ring(.901f,.24f,.74f,lit);
            int end=b.Add(root+lean+height*up,up,lit);
            Fan(b,end-sides,end,sides,true);
        }
    }
}
