using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideFx
    {
        void ContactLight(in Contact h)
        {
            var p=h.point;
            var m=h.dye;
            float flash=1-Ease(h.age/.132f);
            float fade=1-Ease(h.age/.238f);
            float magnitude=h.power;
            if (fade<=0) return;
            // A deflection still receives the incoming ray. Its endpoint is the
            // shield surface, with no detonation or outgoing fragment burst.
            if ((h.source-p).sqrMagnitude<28*28)
            {
                if (m.kind==Art.Prism) Refraction(h.source,p,m,fade,magnitude);
                if (m.kind==Art.Volt) Lightning(h.source,p,m,h.seed,fade,.086f*magnitude);
            }
            if (h.guard)
            {
                Vector3 tangent=Unit(Vector3.Cross(U,h.normal),eyeRight);
                Line(p-tangent*.18f,p+tangent*.35f,.072f,m.edge,fade,Brush.Spark);
                return;
            }
            float tilt=(Hash(h.seed+9)-.5f)*1.31f;
            float size=(.31f+.25f*Ease(h.age/.13f))*magnitude;
            if (!low)
            {
                Stamp(Brush.Wash,p,size*1.24f,m.ink,fade*.93f);
                var streak=eyeRight*Cos(tilt)+eyeUp*Sin(tilt);
                Line(p-streak*(size*.84f),p+streak*size,size*.122f,m.accent,flash*.82f,Brush.Spark);
            }
            Stamp(Brush.Star,p,size,m.edge,flash,tilt*.68f);
        }

        static Brush Mote(Art k,int i)
        {
            switch (k)
            {
                case Art.Frog: case Art.Brook: case Art.Sunny: case Art.Carp:
                    return i%3==0 ? Brush.Bubble : Brush.Dot;
                case Art.Mouse: case Art.Gale: case Art.Swan: return i%2==0 ? Brush.Plume:Brush.Spark;
                case Art.Ember: return i%3==0 ? Brush.Flame:Brush.Spark;
                case Art.Peony: case Art.Peach: case Art.Moss: case Art.Eve:
                    return i%4==0 ? Brush.Flower:Brush.Petal;
                case Art.Letter: return i%3==0 ? Brush.Seal:Brush.Shard;
                case Art.Luna: case Art.Aster: case Art.Beacon: return Brush.Star;
                case Art.Hammer: case Art.Volt: case Art.Night: case Art.Parasol: return Brush.Spark;
                default: return Brush.Shard;
            }
        }

        void Debris(in Contact h,Vector3 x,Vector3 y,bool full)
        {
            var m=h.dye;
            int count=full ? (low ? 4 : (int)(9*h.power)):3;
            bool heavy=m.kind==Art.Dune || m.kind==Art.Hammer;
            float g=heavy ? 8 : m.kind==Art.Ember ? -1.65f:3.2f;
            for (int i=0;i<count;i++)
            {
                int n=h.seed+i*17;
                float angle=i*2.39996f+Hash(n)*.49f;
                float duration=h.life*(.53f+.47f*Hash(n+1));
                float t=h.age/duration;
                if (t>=1) continue;
                var along=x*Cos(angle)+y*Sin(angle);
                var direction=along*(.51f+.44f*Hash(n+2))+h.normal*(.14f+.61f*Hash(n+3));
                float length=(.54f+.78f*Hash(n+4))*h.power;
                var delta=direction*(length*(.07f+.93f*Ease(t*1.38f)))+
                          U*(h.age*(.92f-h.age*g)*(heavy?1.09f:.68f));
                var p=h.point+delta;
                float radius=(.03f+.049f*Hash(n+5))*h.power*(1-t*.5f);
                float alpha=Clamp01((1-t)*1.84f)*Ease(t*6)*.91f;
                var color=i%3==0 ? m.edge : i%3==1 ? m.accent:m.ink;
                var brush=Mote(m.kind,i);
                if (brush==Brush.Spark)
                {
                    float extent=radius*(2.47f-t*1.41f);
                    Line(p-direction*extent,p+direction*extent,radius*.52f,color,alpha,brush);
                }
                else
                    Stamp(brush,p,radius,color,alpha,angle+t*(Hash(n+6)-.5f)*4.9f,brush==Brush.Shard?.61f:1);
                if (i%3==0 && !low && full)
                    Line(p-delta*.46f,p,radius*.44f,m.edge,alpha*(1-t)*.84f,Brush.Spark);
            }
        }

        void DrawContact(in Contact h,bool full)
        {
            var p=h.point;
            var m=h.dye;
            var n=h.normal;
            var x=Unit(Vector3.Cross(U,n),eyeRight);
            var y=Unit(Vector3.Cross(n,x),eyeUp);
            float t=h.age/h.life;
            float expand=Ease(t*1.98f);
            float r=(.19f+.47f*expand)*h.power;
            float a=Clamp01(1.12f-t*1.47f);
            if (h.guard)
            {
                // Scrape only along the struck plane. A block cannot bloom like a hit.
                for (int i=-1;i<=1;i++)
                {
                    var at=p+x*(.29f*(i+1)*expand)+y*(.25f*i*expand);
                    Line(at-x*.14f+y*.04f,at+x*.15f-y*.04f,.042f,m.edge,a,Brush.Spark);
                }
                Sweep(p-x*r,p+x*r,y*.11f,.046f,m.ink,m.edge,a);
                return;
            }
            if (full && a>.01f)
            {
                switch (m.kind)
                {
                    case Art.Frog:
                        if (h.move==5)
                        {
                            // Sound fronts open towards the normal. Offset the
                            // paired crests along depth rather than filling a disc.
                            for (int i=-1;i<=1;i+=2)
                                Crescent(p+n*r*.27f,x*r,y*(r*.72f),i<0?1.95f:-1.21f,2.31f,
                                         .12f,m.ink,m.edge,a,Brush.Foam);
                        }
                        else Stamp(Brush.Bubble,p,r,m.accent,a*.92f,t*1.2f);
                        break;
                    case Art.Mouse:
                        for (int i=-1;i<=1;i+=2)
                            Sweep(p-x*(i*r)+U*r*.31f,p+x*(i*r)-U*r*.23f,
                                  n*r*.34f+U*(i*r*.39f),.078f,m.ink,m.edge,a,Brush.Comet);
                        break;
                    case Art.Egg:
                        // The shell splits along a crooked seam. Each half rolls
                        // clear while a few warm chips continue out along the normal.
                        for (int i=-1;i<=1;i+=2)
                        {
                            var side=p+y*(i*r*.37f);
                            Crescent(side,x*r*.73f,y*r*.51f,expand*i*.25f,i*PI*.87f,
                                     r*.28f,m.accent,m.edge,a);
                            var edge=side-x*r*.65f;
                            for (int j=1;j<=5;j++)
                            {
                                var next=side+x*(r*(j*.26f-.65f))+y*((j%2==0 ? 1:-1)*.081f);
                                Line(edge,next,.038f,m.edge,a);
                                edge=next;
                            }
                        }
                        break;
                    case Art.Dune:
                        for (int i=0;i<5;i++)
                        {
                            var basePt=p+x*(i-2)*r*.41f-y*r*.53f;
                            var peak=basePt+y*(r*(.44f+.74f*Hash(h.seed+i)))+x*(i-2)*.08f;
                            var half=x*(r*.14f);
                            Fold(peak,basePt-half,basePt,m.edge,m.ink,a*.88f);
                            Fold(peak,basePt,basePt+half,m.accent,m.ink,a*.69f);
                            Line(basePt-half,peak,.038f,m.edge,a);
                            Line(peak,basePt+half,.027f,m.accent,a);
                        }
                        break;
                    case Art.Prism:
                        for (int i=0;i<3;i++)
                        {
                            float b=i*Tau/3+t;
                            var d=x*Cos(b)+y*Sin(b);
                            Card(Brush.Shard,p+d*(r*.68f),Across(d)*(r*.21f),d*(r*.46f),
                                 i==0?m.edge:i==1?m.ink:m.accent,a);
                        }
                        break;
                    case Art.Ember:
                        for (int i=-1;i<=1;i++)
                        {
                            var center=p+x*(i*r*.38f)+U*(.52f*r);
                            var flick=U*(.91f*r)+x*(i*.31f*r+.12f*Sin(6*t+i));
                            Card(Brush.Flame,center,x*.43f,flick,i==0?m.accent:m.ink,a);
                        }
                        if (h.move>=4) Lantern(p+U*(1.14f*expand),.27f,m,a);
                        break;
                    case Art.Brook:
                        if (h.move==4 && (h.source-p).sqrMagnitude<28*28)
                        {
                            var end=Vector3.Lerp(p,h.source,expand);
                            for (int i=-1;i<=1;i+=2)
                            {
                                Sweep(p,end,U*(.31f*i)+x*(.39f*i),.16f,m.ink,m.edge,a,Brush.Foam);
                                Stamp(Brush.Bubble,end+x*(i*.14f),.103f,m.accent,a);
                            }
                        }
                        else
                            Crescent(p,x*r,y*r,t*2,3.49f,.19f,m.ink,m.edge,a,Brush.Foam);
                        break;
                    case Art.Gale:
                        for (int i=0;i<3;i++)
                        {
                            float b=i*Tau/3+t*3;
                            var d=(x*Cos(b)+y*Sin(b))*r;
                            Sweep(p+d,p+n*r,Vector3.Cross(n,d)*.48f,.108f,m.ink,m.edge,a,Brush.Dry);
                            Card(Brush.Plume,p+d,Across(d)*.14f,d*.55f,m.accent,a);
                        }
                        break;
                    case Art.Moss:
                        Sprout(p,x,n,r,m,a);
                        break;
                    case Art.Volt:
                        Lightning(p+U*(r*2.18f)+x*.29f,p,m,h.seed+9,a,.099f);
                        if (h.move>=3 && !low)
                        {
                            for (int i=-1;i<=1;i+=2)
                                Sweep(p+x*(i*r*.78f),p+U*(r*1.41f),x*(i*.24f),.043f,
                                      m.accent,m.edge,a*.79f,Brush.Silk,6);
                        }
                        break;
                    case Art.Frost:
                        Fan(p-y*(r*.44f),x,y,r*1.22f,expand,m,a);
                        for (int i=0;i<6;i++)
                        {
                            float b=i*Tau/6;
                            var dir=x*Cos(b)+y*Sin(b);
                            Line(p,p+dir*r,.029f,m.edge,a*.77f);
                        }
                        break;
                    case Art.Luna:
                        Crescent(p,x*r,y*r,.62f+t,4.5f,r*.28f,m.ink,m.edge,a,Brush.Dry,20);
                        Jewel(p+x*r*.54f,.16f,m.edge,a,t);
                        break;
                    case Art.Sunny:
                        for (int i=-1;i<=1;i++)
                        {
                            var d=x*(r*i*.69f);
                            var point=p+d+U*(r*(i==0?1.37f:.84f));
                            Line(point-U*.31f,point,.038f,m.accent,a,Brush.Spark);
                            Stamp(Brush.Bubble,point,.14f,m.edge,a);
                        }
                        break;
                    case Art.Eve:
                        Dial(p,r,t,m,a);
                        break;
                    case Art.Night:
                        var blade=(y+x*(h.move==1 ? -.54f:.54f))*r;
                        Sweep(p-blade,p+blade,n*.27f,.122f,m.ink,m.accent,a,Brush.Dry);
                        Line(p-blade,p+blade,.067f,m.edge,a,Brush.Spark);
                        break;
                    case Art.Peach:
                        for (int i=0;i<3;i++)
                        {
                            float b=i*PI/3+t;
                            var d=(x*Cos(b)+y*Sin(b))*r;
                            Sweep(p-d,p+d,Vector3.Cross(n,d)*.64f,.031f,m.ink,m.edge,a);
                            Stamp(Brush.Flower,p+d,.101f,m.accent,a,b);
                        }
                        break;
                    case Art.Aster:
                        Claw(p+x*r*.24f,x,y,r*1.59f,m,a);
                        var pad=p+y*r*.64f-x*r*.39f;
                        Stamp(Brush.Dot,pad,.19f,m.edge,a,.3f,1.26f);
                        for (int i=-1;i<=1;i++)
                            Stamp(Brush.Dot,pad+x*(.16f*i)+y*(i==0?.23f:.17f),.09f,m.edge,a);
                        break;
                    case Art.Letter:
                        Stamp(Brush.Seal,p,r*.82f,m.ink,a,.79f+.12f*t);
                        Jewel(p,r*.29f,m.edge,a,.77f);
                        break;
                    case Art.Parasol:
                        for (int i=-1;i<=1;i+=2)
                        {
                            var edge=p+x*(i*r*.34f);
                            Sweep(edge+n*.59f,edge-n*.61f,U*(r*.27f),.047f,m.accent,m.edge,a);
                            Jewel(edge,.135f,m.edge,a,.2f);
                        }
                        break;
                    case Art.Beacon:
                        Lantern(p+U*(r*.58f),r*.54f,m,a);
                        break;
                    case Art.Swan:
                        Wings(p,x,r,expand,m,a);
                        break;
                    case Art.Hammer:
                        StarNail(p,x,y,r,t,m,a);
                        break;
                    case Art.Swift:
                        for (int i=-1;i<=1;i+=2)
                        {
                            var wind=(x*i+y*(i==1?.64f:.23f))*r;
                            Sweep(p,p+wind*1.22f,wind*.31f-U*.26f,.093f,m.ink,m.edge,a,Brush.Comet);
                            FoldedBird(p+wind,Unit(wind,x),Unit(Vector3.Cross(n,wind)+n*r*.61f,n),.225f,m,a);
                        }
                        break;
                    case Art.Peony:
                        if(h.move==5)
                        {
                            var lit=p+U*(.36f*expand);
                            LampFlower(lit,r*.57f,m,Rgb(0xffbf57),a);
                            for(int sign=-1;sign<=1;sign+=2)
                            {
                                var d=x*(sign*r*.81f);
                                Sweep(p,lit+d,d*.26f-U*(r*.32f),.062f,m.ink,m.edge,a,Brush.Comet,7);
                                Stamp(Brush.Petal,lit+d,r*.19f,m.accent,a,sign*expand);
                            }
                        }
                        else Flower(p,x,y,h.move==4?r*.74f:r,expand,m,a);
                        break;
                    case Art.Carp:
                        for (int i=-1;i<=1;i+=2)
                            Sweep(p,p+x*(i*r)+U*r*.31f,U*r*.71f,.116f,m.ink,m.edge,a,Brush.Foam);
                        Stamp(Brush.Bubble,p+U*(r*.42f),.19f*h.power,m.edge,a);
                        break;
                }
            }
            Debris(in h,x,y,full);
        }

        void StarNail(Vector3 p,Vector3 x,Vector3 y,float size,float t,Paint m,float a)
        {
            var prior=p;
            for (int i=0;i<=10;i++)
            {
                float angle=PI*.2f*i+t*.29f;
                var dir=x*Sin(angle)+y*Cos(angle);
                var end=p+dir*((i%2==0 ? .68f:.32f)*size);
                if (i>0)
                {
                    Fold(p,prior,end,m.ink,i%2==0?m.accent:m.edge,a*.61f);
                    Line(prior,end,.047f,m.edge,a);
                }
                if (i%2==1)
                    Line(p+dir*size*.54f,p+dir*size*1.68f,.061f,m.accent,a,Brush.Spark);
                prior=end;
            }
        }
    }
}
