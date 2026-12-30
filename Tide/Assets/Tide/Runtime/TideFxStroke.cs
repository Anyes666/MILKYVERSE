using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideFx
    {
        static bool Projectile(Art k,int move)
        {
            switch (k)
            {
                case Art.Frog: return move==4;
                case Art.Moss: case Art.Beacon: return move<4;
                case Art.Peach: return move!=4;
                case Art.Peony: return move<4;
                case Art.Swan: return move!=5;
                case Art.Ember: case Art.Gale: case Art.Frost: case Art.Luna:
                case Art.Sunny: case Art.Eve: case Art.Letter: case Art.Swift: case Art.Carp:
                    return true;
                default: return false;
            }
        }

        static bool BigSwing(Art k) => k==Art.Parasol || k==Art.Hammer || k==Art.Night ||
            k==Art.Dune || k==Art.Brook || k==Art.Swan || k==Art.Carp;

        // Hermite tangents from the two adjacent poses. The inner and outer
        // edges interpolate independently, so rotations do not shear the tip.
        static Vector3 Spline(Vector3 a,Vector3 b,Vector3 c,Vector3 d,float t)
        {
            float t2=t*t;
            return b+(c-b)*(t2*(3-2*t))+(c-a)*(.5f*t*(1-t)*(1-t))+(b-d)*(.5f*t2*(1-t));
        }

        void Trace(Strike s)
        {
            var h=s.history;
            var m=s.dye;
            bool blade=BigSwing(m.kind);
            float length=blade ? .157f : .118f;
            if (s.count<2 || s.age-h[s.count-1].time>=length) return;
            int first=0;
            while (first<s.count-2 && h[first+1].time<s.age-length) first++;
            float motion=0;
            for (int j=first+1;j<s.count;j++) motion+=Vector3.Distance(h[j].pose.tip,h[j-1].pose.tip);
            float alpha=Clamp01(motion*3.1f)*Clamp01((s.mark+.36f-s.age)*5);
            if (alpha<.015f) return;
            Nib ribbon=default, rim=default, glimmer=default;
            Vector3 prior=h[first].pose.tip;
            float distance=0;
            for (int j=first+1;j<s.count;j++)
            {
                var a=h[Max(0,j-2)].pose;
                var b=h[j-1].pose;
                var c=h[j].pose;
                var d=h[Min(j+1,s.count-1)].pose;
                float segment=Vector3.Distance(b.tip,c.tip);
                int n=low ? 1 : Clamp(CeilToInt(segment*6),1,5);
                for (int q=j==first+1 ? 0:1;q<=n;q++)
                {
                    float t=(float)q/n, f=(distance+segment*t)/motion;
                    float pressure=Clamp01(1-(s.age-Lerp(h[j-1].time,h[j].time,t))/length);
                    Vector3 p=Spline(a.tip,b.tip,c.tip,d.tip,t);
                    Vector3 grip=Spline(a.grip,b.grip,c.grip,d.grip,t);
                    Vector3 outDir=Unit(p-grip,eyeUp);
                    Vector3 side=Across(q==0 ? c.tip-b.tip : p-prior);
                    if (Vector3.Dot(side,outDir)<0) side=-side;
                    float taper=(.12f+.88f*Ease(f))*s.power;
                    var wide=blade ? Vector3.ClampMagnitude(p-grip,.33f)*(.48f*taper) : Vector3.zero;
                    var half=wide+side*((blade ? .041f : .081f)*taper);
                    Color col=Color.Lerp(m.ink,m.accent,.38f*f);
                    float a0=pressure*alpha;
                    Stroke(m.kind==Art.Brook || m.kind==Art.Sunny ? Brush.Foam : Brush.Dry,
                           ref ribbon,p-wide,half,col,a0*.74f,f);
                    Stroke(Brush.Silk,ref rim,p,side*(.048f*taper),m.edge,a0,f);
                    if (blade && !low)
                        Stroke(Brush.Silk,ref glimmer,p-wide*1.67f,side*(.024f*taper),m.accent,a0*.72f,f);
                    prior=p;
                }
                distance+=segment;
            }
        }

        void Blade(Pose pose,Paint m,float alpha)
        {
            var root=pose.grip;
            var axis=pose.tip-root;
            var normal=Across(axis);
            var shoulder=root+axis*.16f;
            var half=normal*.069f;
            Line(root-axis*.135f,shoulder,.05f,m.ink,alpha);
            Fold(pose.tip,shoulder-half,shoulder,m.accent,m.ink,alpha);
            Fold(pose.tip,shoulder,shoulder+half,m.edge,m.accent,alpha);
            Line(shoulder+half,pose.tip,.03f,m.edge,alpha);
            Line(shoulder-half,pose.tip,.036f,m.ink,alpha);
            Sweep(shoulder-half*2.8f,shoulder+half*2.8f,-axis*.086f,.041f,m.ink,m.edge,alpha,Brush.Dry,6);
            Jewel(shoulder,.12f,m.accent,alpha,.3f);
        }

        void DrawStrike(Strike s)
        {
            var m=s.dye;
            var p=s.pose;
            if(m.kind==Art.Peony && s.move>=4)
            {
                // Both arts originate at the caster, even with a distant aim.
                Trace(s);
                float tail=Clamp01((s.end-s.age)/.16f);
                if(s.move==4) CastCurtain(s,tail);
                else LightWicks(s,tail);
                return;
            }
            float since=s.age-s.mark;
            float before=Clamp01(s.age/Max(.001f,s.mark));
            float alpha=Clamp01((s.duration-s.age)*9);
            if (s.following)
            {
                if (m.kind==Art.Night) Blade(p,m,alpha);
                if (m.kind==Art.Swan)
                {
                    Line(p.grip-(p.tip-p.grip)*.77f,p.tip,.048f,m.ink,alpha);
                    Line(p.grip,p.tip,.025f,m.edge,alpha);
                    Stamp(Brush.Shard,p.tip,.23f,m.accent,alpha,.1f,.6f);
                    Jewel(p.extra,.094f,m.edge,alpha);
                }
                if (m.kind==Art.Carp)
                {
                    Line(p.grip,p.tip,.012f,m.edge,.38f*alpha);
                    // Fish.C and its filament already exist in the skinned
                    // model. The cast sends a hook, never a second fish.
                    if (s.released) CastLine(s);
                }
                if (m.kind==Art.Aster) Jewel(p.extra,.1f,m.edge,alpha);
                float charge=Clamp01(1-since*4.8f)*alpha;
                if (charge>0)
                {
                    float size=(.09f+.14f*before)*s.power;
                    Stamp(Brush.Wash,p.tip,size*1.48f,m.ink,charge*.81f);
                    Stamp(Brush.Star,p.tip,size,m.edge,charge,s.age*3);
                    if (!s.released || s.move>=4 && since<.22f)
                        HandWork(s,size,charge);
                }
            }
            Trace(s);
            if (!s.released) return;
            if (m.kind!=Art.Carp && Projectile(m.kind,s.move)) Missile(s);
            if (since>=-.055f && since<.46f)
                Recoil(s,since);
        }

        void HandWork(Strike s,float size,float visibility)
        {
            var m=s.dye;
            var p=s.pose;
            float t=Clamp01(s.age/Max(.09f,s.mark));
            var x=p.right;
            switch (m.kind)
            {
                case Art.Frog:
                    Stamp(Brush.Bubble,p.tip,size*1.12f,m.edge,.9f*visibility);
                    if (s.move>=2 && !low)
                    {
                        Stamp(Brush.Bubble,p.grip,size*.43f,m.accent,visibility);
                        Stamp(Brush.Bubble,p.other,size*.37f,m.edge,visibility);
                    }
                    break;
                case Art.Mouse:
                    if (s.move>=2)
                        for (int i=-1;i<=1;i+=2)
                            Sweep(p.tip-p.forward*.43f+x*(i*.12f),p.tip,U*(.11f*i),
                                  .063f,m.ink,m.edge,visibility,Brush.Comet,7);
                    break;
                case Art.Egg:
                    Crescent(p.tip-p.forward*.24f,x*.5f,U*.48f,
                             -2.61f+t,2.57f,.064f,m.accent,m.edge,visibility);
                    break;
                case Art.Prism:
                    Crescent(p.tip,x*size,U*size,t*4,4.6f,.046f,m.accent,m.edge,visibility,Brush.Silk);
                    break;
                case Art.Ember: case Art.Beacon:
                    Stamp(Brush.Flame,p.tip+U*size*.4f,size*1.14f,m.accent,visibility);
                    break;
                case Art.Brook:
                    Sweep(p.grip,p.tip,x*.14f,.091f,m.ink,m.edge,visibility,Brush.Foam);
                    Stamp(Brush.Bubble,p.tip+U*.087f-x*.08f,.083f,m.accent,visibility);
                    break;
                case Art.Volt:
                    for (int i=-1;i<=1;i++)
                    {
                        var offset=x*(i*.13f);
                        var pluck=U*(Sin(t*PI*2+i)*.061f)+p.forward*(.14f+.05f*i);
                        Sweep(p.extra-offset,p.tip+offset,pluck,.031f,
                              m.accent,m.edge,visibility*.91f,Brush.Silk,8);
                    }
                    break;
                case Art.Peach:
                    for (int i=0;i<3;i++)
                        Sweep(p.other,p.tip,p.forward*(.17f*t)+U*((i-1)*.07f),.017f,
                              m.ink,m.edge,visibility*.8f,Brush.Silk,6);
                    break;
                case Art.Dune:
                    for (int i=-1;i<=1;i+=2)
                    {
                        var apex=p.tip+U*(.13f*t);
                        var corner=p.tip+x*(i*.146f);
                        Line(apex,corner,.039f,m.accent,visibility);
                        Line(corner,p.tip-U*.15f,.029f,m.edge,visibility);
                    }
                    break;
                case Art.Aster:
                    if (!s.released && (s.target-p.tip).sqrMagnitude<14*14)
                    {
                        var to=Vector3.Lerp(p.tip,s.target,t*.84f);
                        Sweep(p.tip,to,U*.17f,.024f,m.ink,m.edge,visibility*.83f);
                        Stamp(Brush.Shard,to,.084f,m.edge,visibility,.3f,.69f);
                    }
                    break;
                case Art.Parasol:
                    var shaft=Unit(p.tip-p.grip,U);
                    var spoke=Across(shaft);
                    var rim=p.tip-shaft*.13f;
                    Crescent(rim,spoke*.39f,Vector3.Cross(shaft,spoke)*.39f,t*3,2.19f,
                             .053f,m.accent,m.edge,visibility,Brush.Silk);
                    break;
                case Art.Hammer:
                    var hot=Vector3.Lerp(p.grip,p.tip,Ease(t));
                    Line(p.grip,hot,.039f,m.accent,visibility*.91f);
                    for (int i=-1;i<=1;i+=2)
                        Sweep(hot-U*.27f-x*(i*.18f),p.tip,x*(i*.165f),
                              .068f,m.ink,m.edge,visibility,Brush.Comet,7);
                    Stamp(Brush.Wash,p.tip,size*1.96f,m.accent,visibility*.53f);
                    break;
                case Art.Letter:
                    Stamp(Brush.Seal,p.tip,size,m.accent,visibility,.6f*t);
                    break;
                case Art.Peony:
                    Flower(p.tip,eyeRight,eyeUp,size*1.11f,t,m,visibility);
                    if (s.move>=2) Stamp(Brush.Flower,p.other,size,m.accent,visibility,.5f*t);
                    break;
                case Art.Gale: case Art.Swan:
                    Stamp(Brush.Plume,p.tip,size*1.58f,m.accent,visibility,-.8f*t);
                    break;
                case Art.Eve:
                    Dial(p.tip,size*1.05f,t,m,visibility);
                    break;
                case Art.Frost:
                    Fan(p.tip,x,U,size*1.84f,t,m,visibility);
                    break;
                case Art.Swift:
                    if (!s.released) FoldedBird(p.tip,p.forward,x,size*.75f,m,visibility);
                    break;
            }
            if (s.move<3 || low) return;
            int rays=s.move==5 ? 7:4;
            for (int i=0;i<rays;i++)
            {
                float a=Tau*i/rays+t*1.9f;
                var offset=eyeRight*Cos(a)+eyeUp*Sin(a);
                float d=.13f+.48f*(1-t)+.09f*Sin(5*a);
                var spot=p.tip+offset*d;
                Stamp(Brush.Shard,spot,.046f,m.accent,visibility*.8f,a+PI*.5f,.52f);
                if (i%2==0) Line(spot,spot+offset*.15f,.022f,m.edge,visibility*.58f,Brush.Spark);
            }
        }

        // A miss still moves air and water. No shrapnel, contact star, impact
        // sound or second collision is inferred from an aim point.
        void Recoil(Strike s,float age)
        {
            var m=s.dye;
            float t=Clamp01((age+.055f)/.39f);
            float fall=(1-t)*(1-t), ease=Ease(t);
            float a=Min(1,t*8)*fall;
            float power=s.power;
            float side=s.move==1 ? -1:1;
            var f=s.axis;
            var x=Vector3.Cross(U,f);
            var p=s.launch;
            var pivot=s.foot+U*.75f;
            float arc=Lerp(1.25f,2.7f,ease);
            float radius=.48f+ease*power;
            switch (m.kind)
            {
                case Art.Frog:
                    if (s.move==4) break;
                    if (s.move==5)
                    {
                        for (int i=0;i<3;i++)
                        {
                            float d=.52f+ease*(1.3f+i*.39f);
                            var center=s.foot+U*(.15f+.27f*Sine(t));
                            Crescent(center,x*d,f*d,i*2.09f+t,1.82f,.13f,m.ink,m.edge,a,Brush.Foam);
                            Stamp(Brush.Bubble,center+(x*Cos(i*2)+f*Sin(i*2))*d,.13f,m.edge,a);
                            if (!low)
                            {
                                var wave=x*Cos(i*2+t)+f*Sin(i*2+t);
                                var foam=center+wave*d;
                                Sweep(foam,foam-wave*.26f+U*.41f,wave*.17f,
                                      .087f,m.ink,m.edge,a,Brush.Foam,7);
                                Stamp(Brush.Dot,foam-wave*.16f+U*.43f,.061f,m.edge,a);
                            }
                        }
                    }
                    else
                        Crescent(p+f*radius,x*radius*.75f,U*.47f,-1.1f*side,side*3.95f,
                                 .11f,m.accent,m.edge,a,Brush.Foam);
                    break;
                case Art.Mouse:
                    for (int i=0;i<2;i++)
                    {
                        float sign=i*2-1;
                        var start=pivot-f*(s.move==4?.97f:.3f)+x*(.21f*sign);
                        Sweep(start,p+f*(.44f+.68f*ease),x*sign*.44f+U*(.23f*sign),
                              .105f,m.ink,m.edge,a,Brush.Comet);
                    }
                    if (s.move==5)
                        Crescent(pivot,x*radius,f*radius+U*.84f,t*4,4.65f,.12f,m.ink,m.edge,a,Brush.Dry,20);
                    break;
                case Art.Egg:
                    if (s.move==4) break;
                    for (int i=0;i<2;i++)
                        Crescent(pivot+f*(.39f*ease)+x*(i==0?.36f:-.36f),U*.62f,f*.72f,
                                 t*4+i*PI,2.89f,.082f,m.accent,m.edge,a);
                    break;
                case Art.Prism:
                    if (!s.connected) Line(p,s.target,.032f,m.accent,a*.48f);
                    break;
                case Art.Brook:
                    if (s.move==4 && s.connected) break;
                    for (int i=0;i<(s.move==5?3:1);i++)
                    {
                        float d=radius+i*.23f;
                        var center=s.foot+U*(.2f+.36f*Sine(t));
                        Crescent(center,f*d,x*d+U*(.33f*side),i*2.1f-arc*.5f,arc,
                                 .24f,m.ink,m.edge,a,Brush.Foam);
                    }
                    break;
                case Art.Moss:
                    if (s.move>=4)
                        Sprout(pivot,x,f,radius,m,a);
                    break;
                case Art.Volt:
                    if (!s.connected && s.move<4)
                        Sweep(p,p+f*.75f,U*.16f,.032f,m.ink,m.edge,a*.52f);
                    break;
                case Art.Dune:
                    if (s.move!=4)
                        Crescent(s.foot+U*.18f,f*radius,x*radius,-arc*.5f,arc,
                                 .12f,m.ink,m.accent,a);
                    break;
                case Art.Night:
                    if (s.move==0)
                        Sweep(p-f*.99f,p+f*.41f,U*.13f,.083f,m.ink,m.edge,a,Brush.Dry);
                    else
                    {
                        int edges=s.move==5 ? 3:1;
                        for (int i=0;i<edges;i++)
                        {
                            float slope=s.move==5 ? .65f*(1-i) : s.move==1 ? -.49f:.36f;
                            var center=pivot+U*((i-1)*.12f);
                            var tilt=(x+U*slope)*side;
                            float r=1.1f+ease*.64f+i*.14f;
                            float start=-arc*.69f+.57f*t;
                            Crescent(center,f*r,tilt*r,start,arc,.145f,m.ink,m.accent,
                                     a*(i==0?1:.61f),Brush.Dry,18);
                            if (i==0)
                                Crescent(center,f*(r+.064f),tilt*(r+.064f),start+.08f,arc-.17f,.046f,
                                         m.accent,m.edge,a,Brush.Silk,18);
                        }
                    }
                    break;
                case Art.Aster:
                    Claw(p+f*(ease*.56f),x*side,U,power*.61f,m,a);
                    break;
                case Art.Parasol:
                    Canopy(pivot+f*.57f+U*.29f,x*side,f,radius,t,m,a);
                    break;
                case Art.Hammer:
                    if (s.move==1)
                        Crescent(pivot,f*radius,x*radius+U*.25f,-arc*.5f,arc,.115f,m.ink,m.accent,a);
                    else
                        Sweep(p-U*.33f,p+U*(.71f*ease)-f*.59f,f*.29f,.093f,m.accent,m.edge,a,Brush.Comet);
                    break;
                case Art.Beacon:
                    if (s.move>=4)
                    {
                        for (int i=0;i<3;i++)
                            Lantern(pivot+x*((i-1)*radius*.7f)+U*(ease*(i==1?.8f:.39f)),
                                    .11f*power,m,a);
                    }
                    break;
                case Art.Swan:
                    if (s.move==5)
                        Wings(pivot,x,radius,ease,m,a);
                    break;
            }
        }
    }
}
