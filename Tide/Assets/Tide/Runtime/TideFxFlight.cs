using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideFx
    {
        void CastCurtain(Strike s,float tail)
        {
            var p=s.pose;
            var m=s.dye;
            float t=s.age/Max(.04f,s.launchAt);
            float after=Max(0,s.age-s.launchAt);
            float opacity=tail*(1-Ease(after/.45f));
            if(opacity<.01f) return;
            for(int sign=-1;sign<=1;sign+=2)
            {
                var palm=sign>0?p.tip:p.other;
                var side=p.right*sign;
                float u=Clamp01((t-(sign>0?.18f:.28f))/.72f);
                float flight=u*u*(3-2*u);
                var end=p.foot+side*(1.03f+.35f*after)+p.forward*.18f+U*(1.23f-.59f*after);
                var bow=U*.29f+p.forward*.34f;
                var head=Vector3.Lerp(palm,end,flight)+bow*(4*flight*(1-flight));
                float open=Ease(t*1.4f);
                if(flight>.01f)
                    Sweep(palm,head,bow*(flight*flight),.05f,m.ink,m.edge,
                          opacity*.86f,Brush.Comet,8);
                Flower(head,eyeRight,eyeUp,.17f+.072f*open,open,m,opacity);
                if(!low && flight>.24f)
                {
                    for(int i=1;i<=3;i++)
                    {
                        float q=flight*(1-.18f*i);
                        var drift=Vector3.Lerp(palm,end,q)+bow*(4*q*(1-q));
                        drift+=side*(.07f*Sin(i*4+u*3))-U*(i*(.041f+after*.51f));
                        Stamp(Brush.Petal,drift,.083f,m.accent,opacity*flight,sign*(i+u*3));
                    }
                }
            }
        }

        // Only the starter lights follow the palms. The field itself is
        // emitted from Pulse, even when a different actor is now on stage.
        void LightWicks(Strike s,float tail)
        {
            var p=s.pose;
            float wind=Clamp01(s.age/Max(.04f,s.launchAt));
            float fade=tail*(1-Ease((s.age-s.launchAt)/.21f));
            if(fade<=.01f)return;
            for(int sign=-1;sign<=1;sign+=2)
            {
                var hand=sign>0?p.tip:p.other;
                var side=p.right*sign;
                var point=p.foot+side*.84f+p.forward*.45f+U*.22f;
                float q=SmoothStep(0,1,(wind-.14f)/.86f);
                var arch=side*.23f+U*.33f;
                var wick=Vector3.Lerp(hand,point,q)+arch*(4*q*(1-q));
                if(q>.01f)Sweep(hand,wick,arch*(q*q),.046f,s.dye.ink,s.dye.edge,fade,Brush.Comet,7);
                LampFlower(wick,.096f+.105f*q,s.dye,Rgb(0xffbf57),fade);
            }
        }

        void CastLine(Strike s)
        {
            var tip=s.pose.tip;
            float t=Clamp01((s.age-s.releasedAt)/Max(.001f,s.mark-s.releasedAt));
            float since=s.age-s.mark;
            float tail=Max(.06f,s.duration-s.mark);
            // A miss never takes tension. A resisting target gives one
            // short check. Pulls last for the motor's actual deceleration.
            float hold=s.hook?Clamp(s.pullTime,.082f,tail):s.connected?.084f:0;
            float back=SmoothStep(0,1,(since-hold)/Max(.05f,Min(.23f,tail-hold)));
            if(back>=1)return;
            float load=s.connected?1-back:0;
            var x=Unit(Vector3.Cross(U,s.target-tip),s.pose.right);
            var point=Vector3.Lerp(PathPoint(s,x,t,0),tip,back)+U*(.27f*Sine(back));
            float sag=(1-load)*Min(.36f,(point-tip).magnitude*.061f);
            var bow=-U*sag+x*(.079f*Sin(17*s.age)*(1-load));
            float alpha=1-back*back;
            Sweep(tip,point,bow,.035f,s.dye.ink,s.dye.accent,alpha,Brush.Silk,12);
            Sweep(tip,point,bow,.016f,s.dye.edge,s.dye.edge,alpha,Brush.Silk,12);
            Stamp(Brush.Bubble,point,.101f,s.dye.accent,alpha);
            if(load>.01f)
            {
                float q=Clamp01(since/Max(.12f,hold));
                var ripple=Vector3.Lerp(point,tip,q);
                Stamp(Brush.Spark,ripple,.182f,s.dye.edge,Sine(q),.62f);
            }
        }

        static float Departure(Art kind,int move)
        {
            if (!Projectile(kind,move)) return 1;
            // Swallow.R is still a visible held prop up to the authored marker.
            // A full instant line carries that beat. A paper echo then follows.
            if (kind==Art.Swift) return 1;
            if (kind==Art.Carp) return move==4?.43f:.63f;
            if (kind==Art.Sunny) return .8f;
            return .62f;
        }

        // Flight time comes from the rule mark. Departure and arrival are both
        // world-space samples. Freely moving joints cannot drag a shot in flight.
        static Vector3 PathPoint(Strike s,Vector3 side,float u,float lane)
        {
            u=Clamp01(u);
            float arc=4*u*(1-u);
            float sign=s.move==1 ? -1:1;
            var p=Vector3.Lerp(s.launch,s.target,u);
            var offset=side*(lane*arc*.39f);
            float scale=s.power;
            switch (s.dye.kind)
            {
                case Art.Swift:
                    float bend=u<.61f ? u/.61f : (1-u)/.39f;
                    return p+offset+(side*(sign*(s.move>=3?.94f:.37f))+U*(s.move==1?.81f:.21f))*bend;
                case Art.Carp:
                    return p+offset+U*(.42f*arc*scale)+side*(Sin(u*Tau)*arc*.49f);
                case Art.Frog:
                    return p+offset+U*(arc*.17f);
                case Art.Sunny: case Art.Moss:
                    return p+offset+U*(arc*(s.move==1?1.11f:.76f)*scale);
                case Art.Frost: case Art.Swan: case Art.Gale:
                    return p+offset+U*(arc*.27f*lane)+side*(.14f*arc*sign);
                case Art.Luna: case Art.Eve: case Art.Peony:
                    return p+offset+side*(arc*sign*.47f*scale)+U*(arc*.43f*scale);
                case Art.Letter:
                    return p+offset+U*(arc*(.41f+.16f*Cos(u*Tau)))+side*(.3f*arc*sign);
                case Art.Peach:
                    return p+offset+U*(arc*lane*.23f*Cos(u*Tau))+side*(arc*lane*.21f*Sin(u*Tau));
                default:
                    return p+offset+U*(arc*.28f);
            }
        }

        void Missile(Strike s)
        {
            var m=s.dye;
            float flight=s.mark-s.releasedAt;
            float past=s.age-s.mark;
            if (past>.225f) return;
            float progress=flight<=.001f ? 1 : Clamp01((s.age-s.releasedAt)/flight);
            float fade=1-Ease(past/.225f);
            float head=Clamp01(1-past/.053f);
            var x=Unit(Vector3.Cross(U,s.target-s.launch),Vector3.Cross(U,s.axis));
            int count=1;
            if (!low && s.move>=2)
            {
                if (m.kind==Art.Frost || m.kind==Art.Gale || m.kind==Art.Swift || m.kind==Art.Peony) count=3;
                if (m.kind==Art.Gale && s.move==5) count=6;
                if (m.kind==Art.Peach || m.kind==Art.Luna) count=2;
            }
            float radius=.205f*s.power;
            float start=Clamp01(progress-.76f+Max(0,past)*2.3f);
            if (flight<.055f || m.kind==Art.Peach) start=0;
            for (int k=0;k<count;k++)
            {
                float lane=k-(count-1)*.5f;
                float opacity=fade*(count>1?.73f:1);
                var end=PathPoint(s,x,progress,lane);
                var tangent=Unit(PathPoint(s,x,progress+.021f,lane)-PathPoint(s,x,progress-.021f,lane),s.axis);
                Nib wash=default, tip=default;
                int samples=low ? 7:15;
                for (int i=0;i<=samples;i++)
                {
                    float q=(float)i/samples;
                    float t=Lerp(start,progress,q);
                    var p=PathPoint(s,x,t,lane);
                    var d=PathPoint(s,x,t+.018f,lane)-PathPoint(s,x,t-.018f,lane);
                    var across=Across(d);
                    var tone=Color.Lerp(m.ink,m.accent,q*.69f);
                    bool silk=m.kind==Art.Peach;
                    bool fold=m.kind==Art.Swift;
                    float thick=silk ? .035f : (fold ? .053f+.042f*q : .011f+.095f*q)*s.power;
                    Stroke(silk?Brush.Silk:fold?Brush.Dry:Brush.Comet,ref wash,p,across*thick,tone,
                           opacity*(.37f+.57f*q),q);
                    if (!silk && !low && Abs(lane)<=.51f)
                        Stroke(Brush.Silk,ref tip,p,across*(.032f*s.power),m.edge,opacity*q,q);
                }
                if (m.kind==Art.Swift)
                {
                    float echo=Clamp01(past/.178f);
                    float q=.1f+.79f*Ease(echo);
                    var flutter=PathPoint(s,x,q,lane);
                    var forward=Unit(PathPoint(s,x,q+.025f,lane)-flutter,s.axis);
                    float flicker=Clamp01((1-echo)*1.56f);
                    FoldedBird(flutter,forward,Unit(Vector3.Cross(U,forward),x),
                               radius*(count>1?.73f:1),m,flicker);
                    if (q>.5f && q<.84f)
                        Stamp(Brush.Shard,PathPoint(s,x,.61f,lane),radius,m.edge,flicker,.77f);
                    continue;
                }
                if (head<.004f || (Abs(lane)>.51f && progress>.96f)) continue;
                float r=radius*(count==1?1:.71f);
                if (!low) Stamp(Brush.Wash,end,r*1.34f,m.ink,head*.77f);
                float turn=progress*Tau;
                switch (m.kind)
                {
                    case Art.Frog:
                        Stamp(Brush.Bubble,end,r*1.57f,m.accent,head,-.62f*progress);
                        Stamp(Brush.Dot,end+x*r*.38f+U*r*.58f,r*.3f,m.edge,head);
                        break;
                    case Art.Ember:
                        Card(Brush.Flame,end,Across(tangent)*r,-tangent*r*1.66f,m.ink,head);
                        Jewel(end,.73f*r,m.edge,head,.35f);
                        break;
                    case Art.Sunny: case Art.Moss: case Art.Beacon:
                        Stamp(m.kind==Art.Sunny ? Brush.Bubble : Brush.Dot,end,r,m.edge,head,turn);
                        Stamp(m.kind==Art.Moss ? Brush.Petal : Brush.Star,end+U*(r*.43f),r*.86f,m.accent,head,turn);
                        break;
                    case Art.Gale: case Art.Swan:
                        Card(Brush.Plume,end,Across(tangent)*r,tangent*r*2,m.edge,head);
                        Line(end-tangent*r,end+tangent*r*1.68f,r*.09f,m.accent,head);
                        break;
                    case Art.Frost:
                        Card(Brush.Shard,end,Across(tangent)*r,tangent*r*1.89f,m.edge,head);
                        break;
                    case Art.Luna:
                        Crescent(end,eyeRight*r,eyeUp*r,turn,3.68f,r*.41f,m.ink,m.edge,head);
                        break;
                    case Art.Eve:
                        Dial(end,r,progress,m,head);
                        break;
                    case Art.Peach:
                        Stamp(Brush.Flower,end,r*.88f,m.edge,head,turn);
                        break;
                    case Art.Letter:
                        var side=Unit(Vector3.Cross(tangent,eyeUp),x);
                        var up=eyeUp+side*(.23f*Sin(turn));
                        Card(Brush.Seal,end,side*r*1.49f,up*r*1.08f,m.accent,head);
                        break;
                    case Art.Peony:
                        Flower(end,eyeRight,eyeUp,r,progress,m,head);
                        break;

                }
            }
        }

        void Lightning(Vector3 from,Vector3 to,Paint m,int seed,float alpha,float thickness)
        {
            var d=to-from;
            float length=d.magnitude;
            int n=Clamp(CeilToInt(length*3),5,low?9:19);
            Vector3 side=Across(d), prev=from;
            for (int i=1;i<=n;i++)
            {
                float q=(float)i/n;
                float hash=Hash(i+seed)-.5f;
                var v=Vector3.Lerp(from,to,q)+side*(hash*Min(.58f,length*.24f)*Sine(q));
                Line(prev,v,thickness,m.ink,alpha*.88f);
                Line(prev,v,thickness*.29f,m.edge,alpha);
                if (!low && i%4==0 && i<n-1)
                {
                    var branch=prev+side*(Sign(hash)*.31f)+d*.054f;
                    Line(prev,branch,thickness*.33f,m.accent,.82f*alpha);
                    Line(branch,branch+d*.11f-side*(.07f*Sign(hash)),thickness*.24f,m.edge,.68f*alpha);
                }
                prev=v;
            }
        }

        void Refraction(Vector3 from,Vector3 to,Paint m,float alpha,float power)
        {
            var side=Across(to-from);
            // The straight white filament arrives immediately. The two
            // chromatic fringes bow outward but meet at the same endpoints.
            Line(from,to,.091f*power,m.ink,alpha*.75f);
            Line(from,to,.031f*power,m.edge,alpha);
            if (low) return;
            for (int i=-1;i<=1;i+=2)
                Sweep(from,to,side*(i*.105f*power),.029f,m.ink,i>0?m.accent:m.edge,alpha*.89f);
        }
    }
}
