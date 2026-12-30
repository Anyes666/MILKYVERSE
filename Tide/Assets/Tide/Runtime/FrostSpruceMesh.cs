using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideArt
    {
        // One indexed batch in the existing wind-capable paint material. All
        // positions are relative to the fir so unrelated scenery stays batched.
        internal sealed class SpruceMesh
        {
            readonly TideArt art;
            readonly Batch model;

            internal SpruceMesh(TideArt a)
            {
                art = a;
                model = a.At(Vector3.zero,Kind.Silk);
                model.padding = .20f;
            }

            static float Wind(Vector3 p)
            {
                float height = Clamp01((p.y-1.23f)/8.2f);
                float arm = Clamp01((p.x*p.x+p.z*p.z)/8f);
                return height*(.066f+.021f*height)+arm*.119f*Clamp01(p.y-1.23f);
            }

            int Put(Vector3 p,Vector3 n,Color tint,float foliage)
                =>model.Add(p,n,tint,Wind(p),foliage);

            // Branch tubes keep a common seam datum even where growth bends.
            int Ring(Vector3 p,Vector3 axis,Vector3 datum,float width,float height,int sides,
                Color tint,float foliage,float seed,float roughness)
            {
                Vector3 x=Vector3.Cross(axis,datum).normalized;
                Vector3 y=Vector3.Cross(axis,x);
                int start=model.points.Count;
                for(int i=0;i<sides;i++)
                {
                    float angle=Tau*i/sides;
                    float u=Cos(angle),v=Sin(angle);
                    float ripple=Sin(2.13f*i+seed)*.65f+Cos(i*5.17f-seed*.34f)*.35f;
                    Vector3 n=(x*(u/width)+y*(v/height)).normalized;
                    Vector3 sample=p+(x*(u*width)+y*(v*height))*(1+roughness*ripple);
                    float light=.93f+.095f*n.y+.074f*ripple;
                    Put(sample,n,Dye(tint,light),foliage);
                }
                return start;
            }

            internal void Wood(Vector3 a,Vector3 b,Vector3 c,Vector3 d,
                float r0,float r1,float r2,float r3,int sides,Color tint,float seed,bool upright=false)
            {
                Vector3 datum=upright?Vector3.forward:Vector3.up;
                Vector3 entry=(b-a).normalized,exit=(d-c).normalized;
                int ia=Ring(a,entry,datum,r0,r0,sides,tint,0,seed,.23f);
                int ib=Ring(b,(c-a).normalized,datum,r1,r1,sides,tint,0,seed+.28f,.19f);
                int ic=Ring(c,(d-b).normalized,datum,r2,r2,sides,tint,0,seed+.49f,.17f);
                int id=Ring(d,exit,datum,r3,r3,sides,tint,0,seed+.83f,.12f);
                Belt(model,ia,ib,sides);
                Belt(model,ib,ic,sides);
                Belt(model,ic,id,sides);
                Fan(model,id,Put(d,exit,tint,0),sides,true);
                if(upright)Fan(model,ia,Put(a,-entry,tint,0),sides,false);
            }

            internal void Stem(Vector3 a,Vector3 b,Vector3 c,float radius,Color bark,Color tip)
            {
                const int sides=3;
                Vector3 axis=(c-a).normalized;
                Vector3 datum=Abs(axis.y)>.90f?Vector3.forward:Vector3.up;
                int first=Ring(a,axis,datum,radius,radius,sides,bark,.18f,0,.1f);
                int middle=Ring(b,axis,datum,radius*.60f,radius*.68f,sides,tip,.5f,0,.1f);
                Belt(model,first,middle,sides);
                Fan(model,middle,Put(c,axis,tip,.70f),sides,true);
            }

            // Each needle has a triangular cross-section and enclosed tip.
            internal void Needle(Vector3 foot,Vector3 end,float radius,Color dark,Color light)
            {
                Vector3 axis=(end-foot).normalized;
                Vector3 datum=Abs(axis.y)>.90f?Vector3.forward:Vector3.up;
                Vector3 x=Vector3.Cross(axis,datum).normalized;
                Vector3 y=Vector3.Cross(axis,x);
                Vector3 u=-x*.5f+y*.86603f,v=-x*.5f-y*.86603f;
                int a=Put(foot+x*radius,x,dark,.71f);
                int b=Put(foot+u*radius,u,dark,.71f);
                int c=Put(foot+v*radius,v,dark,.71f);
                int d=Put(end,(axis+Vector3.up*.6f).normalized,light,.87f);
                model.Face(b,a,c);
                model.Face(a,b,d);
                model.Face(b,c,d);
                model.Face(c,a,d);
            }

            internal void Snow(Vector3 a,Vector3 b,Vector3 c,float radius,float rise,Color shade,Color white,float seed)
            {
                const int sides=5;
                Vector3 axis=(c-a).normalized;
                // The underside nests in the greenery. Cross sections flatten
                // towards the ends and wrinkle slightly across the top.
                int head=Ring(a,axis,Vector3.up,radius*.37f,rise*.35f,sides,shade,0,seed,.23f);
                int belly=Ring(b,axis,Vector3.up,radius,rise,sides,white,0,seed+.63f,.31f);
                int tail=Ring(c,axis,Vector3.up,radius*.36f,rise*.29f,sides,shade,0,seed+1.27f,.30f);
                Belt(model,head,belly,sides);
                Belt(model,belly,tail,sides);
                Fan(model,head,Put(a,-axis,shade,0),sides,false);
                Fan(model,tail,Put(c,axis,shade,0),sides,true);
            }

            internal void Wire(Vector3 a,Vector3 b,float radius,Color tint)
            {
                const int sides=3;
                Vector3 axis=(b-a).normalized;
                Vector3 datum=Abs(axis.y)>.90f?Vector3.forward:Vector3.up;
                int start=Ring(a,axis,datum,radius,radius,sides,tint,0,0,0);
                int end=Ring(b,axis,datum,radius,radius,sides,tint,0,0,0);
                Belt(model,start,end,sides);
            }

            internal void Bulb(Vector3 p,float width,float height,Color tint,bool lit)
            {
                const int sides=6;
                Vector3 lower=p-Vector3.up*(height*.27f),upper=p+Vector3.up*(height*.35f);
                int a=Ring(lower,Vector3.up,Vector3.forward,width,width,sides,tint,0,0,0);
                int b=Ring(upper,Vector3.up,Vector3.forward,width*.81f,width*.81f,sides,tint,0,0,0);
                Belt(model,a,b,sides);
                Fan(model,a,Put(p-Vector3.up*(height*.63f),Vector3.down,Dye(tint,.72f),0),sides,false);
                Fan(model,b,Put(p+Vector3.up*(height*.60f),Vector3.up,tint,0),sides,true);
                if(!lit)return;

                // Encoding wind in the unused lantern normal leaves the same
                // glow material available for the rest of the scene.
                float radius=width*2.94f;
                Vector3 motion=new Vector3(Wind(p),0,1);
                var glow=art.At(p,Kind.Glow);
                int start=glow.Add(p,motion,tint,-radius,-radius);
                glow.Add(p,motion,tint,radius,-radius);
                glow.Add(p,motion,tint,radius,radius);
                glow.Add(p,motion,tint,-radius,radius);
                glow.Panel(start,start+1,start+2,start+3);
                glow.padding=Max(glow.padding,radius*1.5f+.20f);
            }
        }
    }
}
