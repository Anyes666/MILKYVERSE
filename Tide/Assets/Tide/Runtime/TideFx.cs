using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    /// <summary>One instance per playfield. Combat owns hit timing and samples animation before Tick.</summary>
    public sealed partial class TideFx : MonoBehaviour
    {
        enum Art
        {
            Frog, Mouse, Egg, Prism, Ember, Brook, Gale, Moss, Volt, Frost, Dune, Luna,
            Sunny, Eve, Night, Peach, Aster, Letter, Parasol, Beacon, Swan, Hammer, Swift, Peony, Carp
        }
        readonly struct Paint
        {
            public readonly Art kind;
            public readonly Color ink, edge, accent;
            public Paint(Art kind,int ink,int edge,int accent)
            {
                this.kind=kind; this.ink=Rgb(ink); this.edge=Rgb(edge); this.accent=Rgb(accent);
            }
        }
        static Paint PaintFor(string id)
        {
            switch (id)
            {
                case "mouse":       return new Paint(Art.Mouse,  0x56b885,0xdbffca,0xffc369);
                case "egg":         return new Paint(Art.Egg,    0xe88242,0xfff3db,0xffcd5a);
                case "aban":        return new Paint(Art.Prism,  0xb470fc,0xadf6ff,0xffabbb);
                case "ember":       return new Paint(Art.Ember,  0xff4828,0xffeda1,0xff9423);
                case "brook":       return new Paint(Art.Brook,  0x207dea,0xbaffff,0x2ce8e4);
                case "gale":        return new Paint(Art.Gale,   0x16b293,0xa6ffdf,0xf5ffbb);
                case "moss":        return new Paint(Art.Moss,   0x58af46,0xe2ff88,0xffaf48);
                case "volt":        return new Paint(Art.Volt,   0x9647fb,0xffdaff,0x7393fd);
                case "frost":       return new Paint(Art.Frost,  0x39bdf9,0xd9ffff,0x698bfc);
                case "dune":        return new Paint(Art.Dune,   0xc2783b,0xffec88,0xffb122);
                case "luna":        return new Paint(Art.Luna,   0x6258cb,0xffedad,0xb599ff);
                case "sunny":       return new Paint(Art.Sunny,  0x209aec,0xc0fbff,0xffdc49);
                case "eve":         return new Paint(Art.Eve,    0xe78732,0xffe7a8,0xff97af);
                case "verna":       return new Paint(Art.Night,  0x6134cf,0xeed3ff,0xeb6fe6);
                case "peach":       return new Paint(Art.Peach,  0xe4508f,0xffdcd7,0xff9cbc);
                case "aster":       return new Paint(Art.Aster,  0x4957d7,0xffed9a,0x86cafa);
                case "shiori":      return new Paint(Art.Letter, 0xde5428,0xffedc3,0xffae37);
                case "mio":         return new Paint(Art.Parasol,0x13978e,0xd1ffec,0x67f4d8);
                case "milu":        return new Paint(Art.Beacon, 0x73b754,0xfffab9,0xffcb54);
                case "serenna":     return new Paint(Art.Swan,   0x5691db,0xeaffff,0x75e9fa);
                case "tide_hammer": return new Paint(Art.Hammer, 0xf45131,0xffedaa,0xff9621);
                case "tide_swift":  return new Paint(Art.Swift,  0x20abae,0xdcffff,0xfeae57);
                case "tide_petal":  return new Paint(Art.Peony,  0xc94679,0xffe6d7,0xff92ba);
                case "tide_reel":   return new Paint(Art.Carp,   0x258dd8,0xbcfffa,0xff8d29);
                case "frog":
                default:            return new Paint(Art.Frog,   0x15b7ac,0xc3fff0,0x5ad2fb);
            }
        }

        struct Mounts
        {
            public Transform body, left, right, tool, extra;
            public Vector3 offset;
        }
        struct Pose
        {
            public Vector3 foot, forward, right, grip, other, tip, extra;
        }
        struct Cut
        {
            public Pose pose;
            public float time;
        }
        sealed class Strike
        {
            public Mounts rig;
            public Paint dye;
            public Pose pose;
            public int move, count;
            public float age, duration, mark, launchAt, releasedAt, end, power;
            public bool released, following, connected, live;
            public Transform hook;
            public Vector3 hookOffset;
            public float pullTime;
            public bool pullsFoe;
            public Vector3 target, launch, axis, foot;
            public readonly Cut[] history = new Cut[32];
        }
        struct Contact
        {
            public Paint dye;
            public int move,seed;
            public bool guard,fresh;
            public Vector3 source, point, normal;
            public float age,life,power;
            public Strike attacker;
        }
        readonly Mounts[] bindings = new Mounts[25];
        readonly Strike[] strokes = { new Strike(), new Strike(), new Strike(), new Strike() };
        readonly Contact[] impacts = new Contact[32];
        int cursor, total, salt;
        Strike active;
        Transform wardBody;
        Paint wardDye;
        float wardAge, wardLeft;
        public int VertexCount => used;
        public int ContactCount => total;

        static Transform Bone(Transform parent,string name)
        {
            if (parent.name==name) return parent;
            for (int i=0;i<parent.childCount;i++)
            {
                var bone=Bone(parent.GetChild(i),name);
                if (bone) return bone;
            }
            return null;
        }

        Mounts Bind(Transform body,Art kind)
        {
            var rig=bindings[(int)kind];
            if (rig.body==body) return rig;
            rig=new Mounts { body=body };
            string left="Hand.L", right="Hand.R", extra=null;
            string tool=kind>=Art.Ember && kind<=Art.Luna ? "Keepsake" : null;
            // These are GLB joint offsets with X mirrored once by the Unity importer.
            switch (kind)
            {
                case Art.Mouse: extra="Tail.06"; break;
                case Art.Egg: left=right="Body"; tool="Belly"; break;
                case Art.Prism: tool="Hand.R"; rig.offset=new Vector3(.0058f,-.504f,-.265f); break;
                case Art.Ember: rig.offset=U*.225f; break;
                case Art.Brook: rig.offset=U*.445f; break;
                case Art.Gale: rig.offset=Z*.027f; break;
                case Art.Moss: rig.offset=new Vector3(-.002f,.115f,.003f); break;
                case Art.Volt: rig.offset=new Vector3(-.049f,.119f,0); break;
                case Art.Frost: rig.offset=U*.119f; break;
                case Art.Dune: rig.offset=new Vector3(.169f,.175f,0); break;
                case Art.Sunny: left="Toe.L"; right="Toe.R"; break;
                case Art.Aster: extra="Kitten.C"; break;
                case Art.Parasol: tool="Umbrella"; rig.offset=new Vector3(-.0007f,-.649f,.003f); break;
                case Art.Beacon: tool="Lantern"; rig.offset=new Vector3(0,-.117f,.003f); break;
                case Art.Swan: extra="Robin"; break;
                case Art.Hammer: tool="HammerTip.R"; break;
                case Art.Swift: tool="Swallow.R"; break;
                case Art.Peony: left="Palm.L"; right="Palm.R"; break;
                case Art.Carp: tool="RodTip.R"; extra="Fish.C"; break;
            }
            rig.left=Bone(body,left); rig.right=Bone(body,right);
            if (tool!=null) rig.tool=Bone(body,tool);
            if (extra!=null) rig.extra=Bone(body,extra);
            bindings[(int)kind]=rig;
            return rig;
        }

        static Pose ReadPose(Strike s)
        {
            var r=s.rig;
            var foot=r.body.position;
            var f=Unit(Vector3.ProjectOnPlane(r.body.forward,U),Z);
            var x=Vector3.Cross(U,f);
            var kind=s.dye.kind;
            var right=r.right ? r.right.position : foot+U*.94f+x*.28f;
            var left=r.left ? r.left.position : foot+U*.94f-x*.28f;
            bool useL=s.move==0 && !r.tool && kind!=Art.Night && kind!=Art.Swan;
            if (kind>=Art.Ember && kind<=Art.Luna)
                useL=kind!=Art.Brook && kind!=Art.Dune && kind!=Art.Gale;
            var grip=useL ? left : right;
            var other=useL ? right : left;
            var tip=r.tool ? r.tool.TransformPoint(r.offset) : grip;
            var extra=r.extra ? r.extra.position : other;
            // Keepsake is parented to the chest and independently keyed. Use the
            // prop's root for the inside of its trail, not the opposite wrist.
            if (r.tool && kind>=Art.Ember && kind<=Art.Luna) grip=r.tool.position;
            if (r.tool && kind==Art.Volt) extra=r.tool.TransformPoint(new Vector3(.049f,-.035f,0));
            if (kind==Art.Mouse && (s.move==2 || s.move==3)) tip=extra;
            if (kind==Art.Egg) tip+=f*.31f;
            if (kind==Art.Frog && s.move>=2) tip=(left+right)*.5f+f*.05f;
            if (kind==Art.Night || kind==Art.Swan)
            {
                // These rigs carry the scabbard / bird. Build the drawn edge / staff
                // from the live grip, the same point used to lay down the stroke.
                if (r.right) grip=r.right.TransformPoint(new Vector3(.003f,-.041f,.013f));
                float b=Clamp01(s.age/Max(s.mark,.001f)), a=Ease((s.age-s.mark)/Max(.06f,s.duration-s.mark));
                if (kind==Art.Night)
                {
                    float swing=b*b-1+a, side=s.move==1?-1:1;
                    float yaw=s.move==0 ? .17f-.48f*b : s.move==5 ? .28f*(1-b) : -side*swing*(s.move==3?2.61f:1.85f);
                    float pitch=s.move==5 ? 1.32f-1.55f*b*b*b-.17f*a : .1f-side*swing*(s.move<=1?.58f:.22f);
                    float len=(s.move>=3?1.68f:1.39f)*(.38f+.62f*Ease(2*b))*(1-.57f*a*a*a);
                    tip=grip+((f*Cos(yaw)+x*Sin(yaw))*Cos(pitch)+U*Sin(pitch))*len;
                }
                else tip=grip+U*(.71f+.12f*b)+x*.16f+f*(.31f*b-.09f*a);
            }
            return new Pose {foot=foot,forward=f,right=x,grip=grip,other=other,tip=tip,extra=extra};
        }

        static float Force(int move) => move==5 ? 1.52f : move>=3 ? 1.26f : move==2 ? 1.12f : .84f;

        public void Begin(string id,int move,Transform body,float duration,float hit,Vector3 target)
        {
            EndStrike();
            if (!body) return;
            var s=strokes[cursor];
            cursor=(cursor+1)%strokes.Length;
            s.live=s.following=true;
            s.released=s.connected=false;
            s.hook=null; s.pullTime=0;
            s.dye=PaintFor(id);
            s.rig=Bind(body,s.dye.kind);
            s.move=Clamp(move,0,5);
            s.power=Force(s.move);
            s.age=0; s.count=0;
            s.duration=Max(.04f,duration);
            s.mark=Clamp(hit,0,s.duration);
            s.launchAt=s.mark*Departure(s.dye.kind,s.move);
            s.end=s.duration+.18f;
            s.target=target;
            s.pose=ReadPose(s);
            s.foot=s.pose.foot;
            Record(s);
            active=s;
        }

        // The fixed-step motor can stop briefly on heavy hits. A render
        // frame may contain zero, one or several rule steps.
        public void ActionClock(float seconds,Vector3? aim=null)
        {
            if(active==null)return;
            active.age=Max(0,seconds);
            if(aim.HasValue&&!active.connected)active.target=aim.Value;
        }

        public void Hook(Transform target,Vector3 point,float pull,bool pullsFoe)
        {
            if(active==null||active.dye.kind!=Art.Carp||active.move!=4)return;
            active.hook=target;
            active.hookOffset=point-target.position;
            active.pullTime=pull;
            active.pullsFoe=pullsFoe;
        }
        // A light target can plant its feet for a tell, or snag on a ledge.
        // Start paying out slack from the current endpoint rather than snapping
        // the hook back to a point on its old flight. Heavy anchors are driven
        // by the player's movement, independent of the enemy's own velocity.
        public void CheckLine(Transform stopped)
        {
            if(active==null||!active.pullsFoe||active.hook!=stopped)return;
            active.pullTime=Min(active.pullTime,Max(.082f,active.age-active.mark));
        }

        public void EndStrike()
        {
            if (active==null) return;
            active.following=false;
            active.hook=null;
            // Never complete an unconfirmed cast on the next actor or on a dash.
            if(active.dye.kind==Art.Carp||active.age<active.mark&&!active.connected)
                active.live=false;
            // A short tail stays in world space. No later vertex can refer to the next actor.
            active.end=Min(active.end,Max(active.age+.16f,active.released ? active.mark+.12f : 0));
            active=null;
        }

        /// <summary>Immediately discard even detached tails at a world boundary.</summary>
        public void Clear()
        {
            active=null;
            wardBody=null;
            wardAge=wardLeft=0;
            cursor=total=salt=used=markCount=0;
            foreach (var s in strokes)
            {
                s.live=s.following=false;
                s.rig=default;
                s.hook=null;
                s.count=0;
            }
            System.Array.Clear(impacts,0,impacts.Length);
            System.Array.Clear(bindings,0,bindings.Length);
            for(int i=0;i<beats.Length;i++)beats[i].live=false;
            if (surface) surface.enabled=false;
        }

        public void Ward(string id,Transform body,float seconds)
        {
            var dye=PaintFor(id);
            if (wardLeft<=0 || dye.kind!=wardDye.kind) wardAge=0;
            wardBody=body; wardDye=dye; wardLeft=Max(0,seconds);
        }

        public void Impact(string id,int move,Vector3 origin,Vector3 contact,Vector3 normal,bool guarded=false,bool fromStrike=true)
        {
            var dye=PaintFor(id);
            // Suppress only duplicate reports in the same frame and on the same surface.
            for (int i=total-1;i>=0 && impacts[i].fresh;i--)
            {
                ref var h=ref impacts[i];
                if (h.dye.kind==dye.kind && h.move==move && h.guard==guarded &&
                    (h.point-contact).sqrMagnitude<.0016f) return;
            }
            if (total==impacts.Length)
            {
                System.Array.Copy(impacts,1,impacts,0,--total);
            }
            // Resolve a first impact against the sampled pose in Tick. Subsequent
            // hits (reflections, fields, counters) keep the supplied world source.
            var s=fromStrike&&!guarded?active:null;
            if (s!=null && (s.dye.kind!=dye.kind || s.move!=move || s.connected)) s=null;
            if (s!=null) s.connected=true;
            impacts[total++]=new Contact
            {
                fresh=true,dye=dye,move=move,seed=(++salt)*187,guard=guarded,attacker=s,
                point=contact,source=origin,normal=Unit(normal,Unit(origin-contact,-Z)),
                power=Force(move),life=guarded ? .28f : move>=4 ? .67f : .46f
            };
        }

        static void Record(Strike s)
        {
            var h=s.history;
            if (s.count>0)
            {
                var old=h[s.count-1];
                if ((s.pose.foot-old.pose.foot).sqrMagnitude>1.44f || (s.pose.tip-old.pose.tip).sqrMagnitude>8 ||
                    Vector3.Dot(s.pose.forward,old.pose.forward)<-.1f || s.age-old.time>.115f) s.count=0;
                else if (s.age-old.time<.004f) --s.count;
            }
            if (s.count==h.Length)
                System.Array.Copy(h,1,h,0,--s.count);
            h[s.count++]=new Cut { time=s.age, pose=s.pose };
        }

        static void Release(Strike s)
        {
            s.released=true;
            s.launch=s.pose.tip;
            s.releasedAt=Min(s.launchAt,s.age);
            s.foot=s.pose.foot;
            s.axis=s.pose.forward;
            if ((s.target-s.launch).sqrMagnitude>28*28 || (s.target-s.launch).sqrMagnitude<.0025f)
                s.target=s.launch+s.axis*(Projectile(s.dye.kind,s.move)?5:1);
        }

        public void Tick(float dt,Camera camera,bool reduced)
        {
            if (!surface) return;
            if (!camera) { surface.enabled=false; return; }
            dt=Max(dt,0);
            Prepare(camera,reduced);
            DrawRelay(dt);
            foreach (var s in strokes)
            {
                if (!s.live) continue;
                if(!s.following)s.age+=dt;
                if (s.following)
                {
                    if (!s.rig.body || !s.rig.body.gameObject.activeInHierarchy)
                    {
                        EndStrike();
                    }
                    else
                    {
                        s.pose=ReadPose(s);
                        if(s.hook)s.target=s.hook.position+s.hookOffset;
                        Record(s);
                        if (!s.released && (s.age>=s.launchAt || s.connected)) Release(s);
                        if (s.age>=s.duration) EndStrike();
                    }
                }
                if (s.age>=s.end) s.live=false;
            }
            int count=0;
            for (int i=0;i<total;i++)
            {
                var hit=impacts[i];
                if (hit.fresh)
                {
                    var s=hit.attacker;
                    if (s!=null && s.dye.kind==hit.dye.kind && s.move==hit.move)
                    {
                        if (!s.released) Release(s);
                        s.target=s.hook?s.hook.position+s.hookOffset:hit.point;
                        // Preserve the rule marker when a slow render frame
                        // spans the contact and part of the recoil.
                        s.mark=Min(s.age,s.mark);
                        hit.source=s.launch;
                    }
                    hit.fresh=false;
                    hit.attacker=null;
                }
                else hit.age+=dt;
                if (hit.age<hit.life) impacts[count++]=hit;
            }
            total=count;
            if (wardLeft>0 && wardBody)
            {
                DrawWard(wardBody.position,wardDye,wardAge,wardLeft);
                wardLeft-=dt; wardAge+=dt;
            }
            foreach (var s in strokes) if (s.live) DrawStrike(s);
            DrawBeats(dt);
            // Reserve a legible first-frame core for every contact before adding debris.
            for (int i=total-1;i>=0;i--) ContactLight(in impacts[i]);
            for (int i=total-1;i>=0;i--)
                DrawContact(in impacts[i],total-1-i<(low ? 2 : 5));
            Flush();
        }
    }
}
