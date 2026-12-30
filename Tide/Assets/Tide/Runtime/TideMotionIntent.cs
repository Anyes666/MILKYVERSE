using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    // Visual impulses on top of the authored clips. Never pull the motor, camera,
    // sole targets or attack clock. Angles below are in the actor's frame.
    internal sealed partial class TideMotionIntent
    {
        readonly struct Style
        {
            public readonly float mass, breath, glance, carry, lean;
            public Style(float mass,float breath,float glance,float carry,float lean)
            {
                this.mass=mass;this.breath=breath;this.glance=glance;this.carry=carry;this.lean=lean;
            }
        }
        static Style For(string id) => id switch
        {
            "sunny"       => new Style(.81f,2.93f, 11, .73f, 3.5f),
            "eve"         => new Style(.92f,3.88f, -7,-.53f, 2.6f),
            "verna"       => new Style(1.14f,4.57f,-8,-1f, 4.4f),
            "peach"       => new Style(.85f,3.35f,  8, .5f, 3.1f),
            "aster"       => new Style(.76f,2.61f,-13,-.67f, 5.3f),
            "shiori"      => new Style(.96f,4.27f,  6,-.56f, 3.4f),
            "mio"         => new Style(1.04f,4.13f, 7,1f, 2.3f),
            "milu"        => new Style(.71f,2.78f, 12, .85f, 4.1f),
            "serenna"     => new Style(1.16f,4.72f,-6,-.82f, 1.4f),
            "tide_hammer" => new Style(1.3f,3.24f, 10,1f, 4.2f),
            "tide_swift"  => new Style(.69f,2.71f,-11,-.67f, 5.6f),
            "tide_petal"  => new Style(.91f,4.24f,  8,-.72f, 1.9f),
            "tide_reel"   => new Style(1.02f,3.61f,-9, .94f, 2.8f),
            _=>default
        };
        readonly Style style;
        readonly string id;
        readonly Transform actor,spine,chest,head,neck,armL,armR,foreL,foreR,handL,handR,prop,tip,line,lineMid,lineFar,tail;
        Quaternion basis,inverse;
        readonly Vector3 lineRest;
        Vector4 stroke,previousStroke;
        int previousMove;
        float transition,wristLift;
        float time,quiet,brake,push,steer,follow,running,airborne,cruise,effort,settle;
        float stopLook,stopLife;
        public float Compression { get; private set; }
        public float RestShift { get; private set; }
        public float Wind { get; private set; }

        internal static bool HasProfile(string id)=>For(id).mass>0;

        internal static TideMotionIntent Create(string id,Transform actor,Dictionary<string,Transform> bones)
        {
            var traits=For(id);
            return traits.mass>0?new TideMotionIntent(id,traits,actor,bones):null;
        }

        TideMotionIntent(string id,Style style,Transform actor,Dictionary<string,Transform> bones)
        {
            this.actor=actor;this.id=id;this.style=style;
            Transform Find(string name)=>bones.TryGetValue(name,out var t)?t:null;
            spine=Find("Spine");chest=Find("Chest");head=Find("Head");neck=Find("Neck");
            armL=Find("UpperArm.L");armR=Find("UpperArm.R");handL=Find("Hand.L");handR=Find("Hand.R");
            foreL=Find("Forearm.L");foreR=Find("Forearm.R");
            prop=Find(id switch{
                "tide_hammer"=>"Hammer.R", "tide_swift"=>"Digits.R", "tide_petal"=>"Palm.L",
                "tide_reel"=>"RodMid.R", "mio"=>"Umbrella", "milu"=>"Lantern",
                "verna"=>"Scabbard.L", "aster"=>"Ahoge2.C","sunny"=>"Ahoge1.C",_=>""});
            tip=Find("RodTip.R");line=Find("Line1.C");lineMid=Find("Line2.C");lineFar=Find("Line3.C");tail=Find("Fish.C");
            if(line)lineRest=line.localPosition;
            BindGesture(bones);
            if(id=="aster")BindAsterHem(bones);
            if(id=="mio")BindMioHem(bones);
            BindMiluHem(bones);
            if(id=="shiori")BindShioriHem(bones);
            if(id=="serenna")BindSerennaHem(bones);
            Reset();
        }

        internal void Reset()
        {
            ResetGesture();
            ResetAsterHem();
            mioCoat?.Reset();
            time=quiet=brake=push=steer=follow=running=airborne=cruise=settle=0;
            stopLook=Compression=RestShift=Wind=0;
            effort=1;stopLife=10;
            previousMove=-1;stroke=previousStroke=Vector4.zero;transition=1;wristLift=0;
        }

        float Ease(float value,float target,float rate,float dt)=>Lerp(value,target,1-Exp(-rate*dt));

        internal void Advance(float dt,float speed,float delta,float yawRate,bool grounded,bool glide,
                              bool idle,bool action,bool stopping)
        {
            float inertia=style.mass;
            time+=dt;stopLife+=dt;
            if(stopping){stopLife=0;stopLook=Clamp01(Max(brake,-delta/5.5f)*1.7f);}
            AdvanceGesture(dt,speed,grounded,action,stopping);
            float decel=grounded&&!action?Max(0,-delta):0;
            brake=Clamp01(brake*Exp(-dt*7.7f/inertia)+decel/5.5f);
            push=Clamp01(push*Exp(-dt*10/inertia)+(grounded&&!action?Max(0,delta)/5.5f:0));
            settle=Ease(settle,brake,10/inertia,dt);
            steer=Ease(steer,Clamp(yawRate/750,-1,1),20,dt);
            follow=Ease(follow,steer,8/inertia,dt);
            running=Ease(running,grounded?InverseLerp(3.15f,6.38f,speed):0,14,dt);
            airborne=Ease(airborne,grounded?0:1,17,dt);
            cruise=Ease(cruise,glide?1:0,11,dt);
            quiet=Ease(quiet,idle?1:0,idle?4.6f:22,dt);
            effort=Ease(effort,action?0:1,action?36:11,dt);
            float cycle=2*PI*time/style.breath;
            RestShift=quiet*Sin(.5f*cycle+.2f)*.014f*style.carry;
            Compression=effort*Clamp01((.74f*brake+.27f*push+.52f*settle)*inertia+.24f*Abs(steer));
            Wind=effort*(.75f*running+.56f*airborne+.8f*cruise);
        }

        // Rotate ancestors only. A tool stays a child of the holding hand even
        // during a hard turn. The authored release and re-grip remain intact.
        void Rotate(Transform bone,float pitch,float yaw,float roll)
        {
            if(!bone)return;
            bone.rotation=basis*Quaternion.Euler(pitch,yaw,roll)*inverse*bone.rotation;
        }

        // PoseProfile order is left, right, finisher, skill, burst, charged.
        // The shoulder leads, wrist follows and the tip unloads after contact.
        // Carry the outgoing stroke across cancels without delaying a short jab.
        internal void Stroke(float dt,int move,float age,float mark,float duration)
        {
            if(move!=previousMove)
            {
                previousMove=move;previousStroke=stroke;transition=0;
            }
            transition+=dt;
            var next=Vector4.zero;
            if(move>=0&&mark>0&&duration>0)
            {
                float u=Clamp01(age/mark);
                float back=Clamp01((age-mark)/Max(.08f,Min(.52f,duration-mark)));
                float lift=Sin(PI*Clamp01(u/.81f));
                float thrust=SmoothStep(0,1,(u-.35f)/.65f)*(1-SmoothStep(0,1,back));
                float after=Sin(PI*Clamp01(back*1.55f));
                float power=move switch {0=>.57f,1=>.7f,2=>.94f,3=>.87f,4=>1,_=>.90f};
                float arc=move is 0 or 3?-1:1;
                next=new Vector4(thrust-.55f*lift,arc*(thrust-.63f*lift),after,
                    move==4?thrust:move==3?.5f*thrust:0)*power;
            }
            stroke=Vector4.Lerp(previousStroke,next,SmoothStep(0,1,transition/.076f));
        }

        // Lift the hand rather than translating a prop in its grip. Rotate
        // the forearm about the elbow at constant length, counter-rotate the
        // wrist, then let the wrist settle slowly once the obstacle clears.
        void ClearUmbrella(float dt,bool floor)
        {
            if(!prop||!foreR||!handR)return;
            var end=prop.TransformPoint(new Vector3(-.0007f,-.649f,.003f));
            float y=actor.position.y;
            if(floor&&end.y<y+.25f)
            {
                var from=new Vector3(end.x,y+.31f,end.z);
                if(Physics.Raycast(from,Vector3.down,out var hit,.58f,1<<8,QueryTriggerInteraction.Ignore)&&hit.normal.y>.58f)
                    y+=Clamp(hit.point.y-y,0,.1f);
            }
            float needed=Clamp(y+.007f-end.y,0,.125f);
            wristLift=Max(needed,wristLift*Exp(-dt*13));
            if(wristLift<.0002f)return;
            var span=handR.position-foreR.position;
            float rise=Min(span.magnitude*.94f,span.y+wristLift);
            var flat=new Vector3(span.x,0,span.z);
            if(rise<=span.y||flat.sqrMagnitude<.000001f)return;
            var aim=flat.normalized*Sqrt(Max(0,span.sqrMagnitude-rise*rise))+Vector3.up*rise;
            Quaternion wrist=handR.rotation;
            foreR.rotation=Quaternion.FromToRotation(span,aim)*foreR.rotation;
            handR.rotation=wrist;
        }

        internal void Apply(float phase,float landing,float dt,bool floor)
        {
            basis=actor.rotation;inverse=Quaternion.Inverse(basis);
            float cycle=2*PI*time/style.breath;
            float inhale=quiet*(Sin(cycle-.6f)+.18f*Sin(2*cycle-.1f));
            float scan=quiet*SmoothStep(0,1,Sin(cycle*.52f-.7f));
            float lookBack=stopLook*SmoothStep(0,1,(stopLife-.34f)/.39f)*(1-SmoothStep(0,1,(stopLife-1.1f)/.71f));
            float lag=effort*(steer-follow);
            float brakeLoad=effort*(brake-.62f*settle);
            float drive=effort*running;
            float bank=effort*(steer+follow)*.5f;
            float lift=effort*airborne;
            float sail=effort*cruise;
            float stride=Sin(2*PI*phase-.72f)*drive;
            float lean=effort*(style.lean*running+5.6f*push+4.2f*landing+2.5f*airborne+5.2f*cruise)
                       -8.2f*brakeLoad*style.mass;
            float inspect=style.glance*(scan+.89f*lookBack);
            float twist=style.carry*stride*1.8f;
            Rotate(spine,.56f*lean,-5*lag+twist,-4.1f*bank-1.3f*style.carry*drive);
            Rotate(chest,.44f*lean-1.08f*inhale,-3*lag+.24f*inspect,-2.1f*bank-.48f*inhale);
            // During the cap press, move head and holding hand together.
            float freeHead=id=="tide_swift"?1-drive:1;
            Rotate(neck,freeHead*(-.28f*lean+.38f*inhale),freeHead*(3*steer*effort+.28f*inspect),freeHead*1.5f*bank);
            Rotate(head,freeHead*(-.43f*lean+.72f*inhale+.82f*scan),freeHead*(5.6f*lag+.48f*inspect),freeHead*(2.6f*bank-.46f*inhale));
            LookOverShoulder();
            float trail=(settle-brake)*effort;
            float press=stroke.x, sweep=stroke.y, recoil=stroke.z, spread=stroke.w;
            if(stroke.sqrMagnitude>.000001f)
            {
                float tilt=(5.2f*press-3.5f*recoil)*style.mass;
                Rotate(spine,tilt,-5.6f*sweep,1.7f*sweep);
                Rotate(chest,1.8f*press,-4.6f*sweep,1.2f*sweep);
                Rotate(neck,-.45f*tilt,5.4f*sweep,0);
                Rotate(head,-.34f*tilt,2.2f*sweep,-1.3f*sweep);
            }
            switch(id)
            {
                case "tide_hammer":
                    Rotate(armL,-9*stride+6*brakeLoad,0,-7*lift-3*drive);
                    Rotate(armR,2*stride+6*trail,-4*lag,3*drive+3*brakeLoad);
                    Rotate(handR,11*trail-3*brakeLoad+8*press-6*recoil,3*bank,3*lag);
                    Rotate(armR,5*press,-6*sweep,4*recoil);
                    CarryHammer(phase,bank);
                    break;
                case "tide_swift":
                    Rotate(armL,-6*stride+5*trail,4*bank,-6*drive-9*lift);
                    Rotate(armR,-8*press,-6*sweep,5*recoil);
                    Rotate(foreR,12*press-9*recoil,-8*sweep,0);
                    Rotate(prop,-3.4f*inhale+17*press-13*recoil,0,0);
                    ShieldBrim(phase,bank);
                    break;
                case "tide_petal":
                    Rotate(armL,-3*stride,0,-2*drive-5*lift);
                    Rotate(armR,3*stride-5*brakeLoad,3*bank,4*lift);
                    Rotate(armL,-23*press-11*sweep,0,-14*press-29*spread);
                    Rotate(armR,-23*press+11*sweep,0,14*press+29*spread);
                    Rotate(foreL,-15*press+8*recoil,13*sweep,0);
                    Rotate(foreR,-15*press+8*recoil,13*sweep,0);
                    Rotate(prop,2*inhale-5*drive-12*recoil,0,2.5f*trail);
                    GatherPetals(phase,bank);
                    break;
                case "tide_reel":
                    // The root of the silk thread is parented to the chest in
                    // the source rig. Carry its root along with the live rod.
                    if(line)line.localPosition=lineRest;
                    var origin=tip&&line?tip.InverseTransformPoint(line.position):Vector3.zero;
                    Rotate(armR,-11*press+4*recoil,2*sweep,3*press);
                    Rotate(foreR,-9*press+7*recoil,-2*sweep,0);
                    Rotate(handR,24*press-15*recoil,-3*sweep,0);
                    Rotate(armL,-8*press,-5*sweep,-5*spread);
                    Rotate(foreL,10*press-8*recoil,0,5*sweep);
                    float flex=2.2f*stride+5.7f*trail+7*press-8*recoil;
                    Rotate(prop,flex,1.2f*bank,0);
                    Rotate(tip,-.52f*flex,-.6f*bank,0);
                    Rotate(line,-1.3f*trail,1.9f*bank,1.5f*stride);
                    // Keep the fish over the open hand, outside the eye line at
                    // three-quarter view. LineEnd is already a child of the fin.
                    // Swing the middle span toward it without scaling the filament.
                    if(tail&&line&&lineMid&&lineFar&&tip)
                    {
                        var orbit=new Vector3(-.100f-.019f*bank,-.057f-.014f*drive+.006f*inhale,-.058f-.024f*drive);
                        var shift=chest.TransformVector(orbit)+basis*new Vector3(.061f*sweep,.038f*recoil,.099f*press);
                        var oldSpan=tail.position-line.position;
                        line.position=tip.TransformPoint(origin);
                        line.rotation=Quaternion.FromToRotation(oldSpan,tail.position+shift-line.position)*line.rotation;
                        tail.position+=shift;
                        var span=lineFar.position-lineMid.position;
                        lineMid.rotation=Quaternion.FromToRotation(span,span+.38f*shift)*lineMid.rotation;
                    }
                    Rotate(tail,2*inhale,-4.7f*bank,-3*trail);
                    Rotate(handL,-4*stride,3.6f*inhale,-4*lift);
                    ReelIn(phase,bank);
                    break;
                case "mio":
                    Rotate(armL,-6*stride+6*press,0,-5*lift-10*spread);
                    Rotate(foreL,-8*press,4*sweep,0);
                    // Swing the ferrule away from the ankles about its real
                    // grip. Do not translate the handle to simulate a lift.
                    Rotate(prop,9*drive+3.5f*lift,2*bank,2.3f*drive);
                    ClearUmbrella(dt,floor);
                    break;
                case "milu":
                    // Both hands cup the lamp. Keep their relative spacing intact.
                    Rotate(chest,-6.5f*press+2.5f*recoil,4*sweep,0);
                    Rotate(prop,7*trail-2*stride+6*recoil,4*lag,2.7f*bank);
                    Rotate(armL,3*stride,0,-3*lift);
                    break;
                case "verna":
                    Rotate(prop,3.5f*trail+3*recoil,-4*lag,-1.6f*drive);
                    Rotate(armL,7*press,3*sweep,-8*press);
                    Rotate(handR,4*recoil,3*sweep,2*press);
                    Rotate(armR,-6*stride,0,4*drive+4*lift);
                    break;
                case "eve":
                    // Lead with the edge of the pointing hand, opening the orbit.
                    Rotate(armL,-18*press-8*sweep,6*sweep,-12*spread);
                    Rotate(foreL,-13*press+6*recoil,-8*sweep,-7*press);
                    Rotate(foreR,-7*press,8*sweep,12*spread);
                    Rotate(handL,5*inhale-4*stride,2*scan,-4*trail+13*sweep);
                    Rotate(armR,5*stride,1.7f*lag,4*lift);
                    break;
                case "shiori":
                    // A folded letter is held between the palms.
                    Rotate(chest,-3*press,7*recoil,-3*sweep);
                    Rotate(armL,-3*stride-6*press,4*lag,-3*lift);
                    Rotate(armR,-6*press,0,0);
                    Rotate(handR,4*trail,1.8f*inhale,2*bank);
                    break;
                case "sunny":
                    Rotate(prop,-8*trail+7*recoil,4*lag,2*inhale);
                    Rotate(armL,-14*press,0,-13*press-17*spread);
                    Rotate(armR,-14*press,0,13*press+17*spread);
                    Rotate(foreL,-10*press-7*sweep,0,5*recoil);
                    Rotate(foreR,-10*press+7*sweep,0,-5*recoil);
                    Rotate(armL,-5*stride,0,-6*lift);
                    Rotate(armR,5*stride,0,6*lift);
                    break;
                case "peach":
                    // Pull a thread between opposite hands before gathering it.
                    Rotate(armL,-14*press-9*sweep,0,-6*press-15*spread);
                    Rotate(armR,-14*press+9*sweep,0,6*press+15*spread);
                    Rotate(foreL,-16*press,11*sweep,6*recoil);
                    Rotate(foreR,-16*press,11*sweep,-6*recoil);
                    Rotate(handL,-5*stride,3*inhale,-5*trail-12*sweep);
                    Rotate(handR,6*stride,-3*inhale,5*trail);
                    break;
                case "aster":
                    Rotate(prop,-9*trail+11*recoil,3*lag,4*bank);
                    Rotate(armR,-24*press+7*recoil,-6*sweep,5*spread);
                    Rotate(foreR,-15*press,2*sweep,0);
                    Rotate(foreL,-8*press,0,-11*spread);
                    Rotate(armL,5*stride,0,-6*drive-5*lift);
                    Rotate(armR,-5*stride,0,6*drive+5*lift);
                    break;
                case "serenna":
                    // Protect the bird held in both hands by moving only the
                    // shoulder girdle. Both forearms keep their authored arc.
                    Rotate(chest,-1.1f*inhale+2.2f*trail-6.1f*press,-2*lag-4.8f*sweep,3.5f*recoil);
                    break;
            }
        }
    }
}
