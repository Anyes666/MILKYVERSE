using System;
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        // Coordinates below are metres from the south lip of the current deck.
        // All pieces use the existing shore shaders, physics layers and mesh leases.
        sealed partial class TrialRoom
        {
            static readonly Vector3 X=Vector3.right,Z=Vector3.forward,O=Vector3.zero;
            static Vector3 P(float x,float z,float h=0)=>new Vector3(x,h,z);
            static readonly Color Teal=TideArt.C("177d82"),Mint=TideArt.C("72ead7"),Navy=TideArt.C("35324f"),
                Brass=TideArt.C("e8a049"),Gold=TideArt.C("ffdc6e"),Red=TideArt.C("d8424d"),Berry=TideArt.C("a63164"),
                Cream=TideArt.C("fff3cf"),Pale=TideArt.C("f3ccb1"),Wood=TideArt.C("8b5051"),Sea=TideArt.C("3a99b4"),
                Leaf=TideArt.C("459461"),Pink=TideArt.C("f8939c");
            static Color Banner(int i)=>i%4==0?Teal:i%4==1?Berry:i%4==2?Sea:Red;
            static Vector3 One(float n)=>Vector3.one*n;
            public readonly GameObject root;
            readonly Course run;
            readonly TideGame g;
            readonly TideArt art;
            readonly int level,flip;
            readonly Stop[] stops=new Stop[30];
            readonly Transform[] unit=new Transform[40];
            readonly Vector3 home;
            public Vector3 dry=P(0,.34f);
            Vector3 feet;
            float time;
            int turns,made,flags,step;
            bool held;
            int nudge;
            int pendingClasp=-1,pendingTicks;
            Transform prize,bridge;
            public bool EchoHeld=>shadow!=null;
            public bool Hostile=>engaged&&!stall&&!lampsSafe&&(flags!=3||level==9||level==4);
            const int Reset=29;
            static readonly Vector3 RetryAnchor=P(2.68f,.56f);
            public Vector3 RetryFlag=>home+RetryAnchor;
            public bool Ashore=>!onboard;
            sealed class Stop
            {
                public string label;
                public Vector3 p;
                public float radius,bodyRadius;
                public Transform model;
                public bool used;
            }
            enum Kind { Handle, Lamp, Plinth, Parcel, Bowl, Wheel, Mirror, Plate, Anchor, Flower, Flag, Knot, Bell, Drop }
            public TrialRoom(Course stage)
            {
                run=stage;g=stage.g;home=run.origin;level=run.stage;flip=run.layout==0?1:-1;
                root=Child(TrialStage[level],run.root.transform);root.transform.position=home;
                art=g.TrialArt(root,g.trialPaint);
                Deck();Dress();
                if(level==2||level==4||level==9||level==18)BuildDuel();
                else if(level<7)BuildPaper();
                else if(level<14)BuildFlower();
                else BuildSea();
                Add(Reset,"本关重试",RetryAnchor,Kind.Flag,1,.88f);
                if(level==run.first&&run.resume>0)
                    Icon(art,P(-2.6f,.57f),Kind.Flag,2,Mint);
                art.Finish();
            }
            public void Finish()
            {
                if(prize)prize.gameObject.SetActive(false);
                if(hazard)hazard.gameObject.SetActive(false);
                if(unit[22])unit[22].gameObject.SetActive(false);
                if(shadow)shadow.SetActive(false);
                if(bridge)bridge.gameObject.SetActive(true);
                Physics.SyncTransforms();
            }
            public void Retire()
            {
                // Leave only the low boardwalk behind the checkpoint. A tall
                // windmill or lantern arch here would be between eye and player.
                var back=Child("已过栈道",run.root.transform);
                back.transform.position=home+Z*13;
                var a=g.TrialArt(back,g.trialPaint);
                a.Floor(O,new Vector2(4.36f,10.05f),.31f,Teal);
                for(int i=-4;i<5;i++)a.Box(Z*i,P(4.28f,.045f,.043f),Gold);
                for(int s=-1;s<=1;s+=2)a.Box(X*(s*2.06f),P(.106f,10,.21f),Brass);
                a.Finish();TrialDrop(root);
            }
            public void Dry()
            {
                pendingClasp=-1;
                if(level>=14&&level<=16)DryWater();
                if(level==10||level==20)DropCargo();
            }
            public void Signs()
            {
                if(onboard){
                    var target=Buoy(made);
                    g.Tag(home+target+Up*1.78f,made==goalCount?"靠岸":made==0?"第一标":made==1?"第二标":"第三标",Honey,17,"flag");
                    return;
                }
                for(int i=0;i<stops.Length;i++){
                    var s=stops[i];
                    if(s==null||s.used||!s.model.gameObject.activeSelf||Range(home+s.p,g.pos)>11.2f)continue;
                    if(i==Reset&&!run.RetryHint&&Range(home+s.p,g.pos)>3.2f)continue;
                    if(g.goName==s.label)continue;
                    g.Tag(home+s.p+Up*1.32f,s.label,Milk,16);
                }
                if(level==run.first&&run.resume>0&&feet.z<3)
                    g.Tag(home+P(-2.6f,.57f,1.3f),"继续练习",Honey,17);
            }
            Transform Part(string label,Vector3 point,Action<TideArt> draw)
            {
                var obj=Child(label,root.transform);obj.transform.localPosition=point;
                var a=g.TrialArt(obj,g.trialPaint);draw(a);a.Finish();
                return obj.transform;
            }
            void Cutaway(Transform part,bool rear=false)
                =>part.gameObject.AddComponent<TideTrialDetailView>().Bind(g.cam,g.pivot,rear);
            Transform Add(int id,string label,Vector3 point,Kind shape=Kind.Handle,int marks=1,float radius=1.35f)
            {
                var model=Part(label,point,a=>Icon(a,O,shape,marks,Banner(id)));
                // Interaction radius and solid centre are independent. Plates
                // are load bearing and must remain walkable across the mark.
                float body=shape==Kind.Plate?0:shape==Kind.Plinth?.79f:shape==Kind.Flag?.42f:
                    shape==Kind.Knot?.57f:shape==Kind.Mirror||shape==Kind.Wheel?.71f:.64f;
                stops[id]=new Stop{label=label,p=point,model=model,radius=radius,bodyRadius=Min(body,radius-.12f)};
                return model;
            }
            void Show(int id,bool visible)=>stops[id].model.gameObject.SetActive(visible);
            void Set(int id,string label)=>stops[id].label=label;
            void Seal(int id)
            {
                var slot=stops[id];slot.used=true;
                slot.model.localScale=One(.68f);
                Pulse(slot.p);
            }
            void Pulse(Vector3 p)
            {
                g.field.beacon.Pulse(home+p+Up*.38f,Mint,.93f);
                g.sound.Cue("gadget");
            }
            bool Near(Vector3 point,float r=1.35f)=>Range(feet,point)<=r&&Abs(feet.y-point.y)<1.18f;
            int Nearest()
            {
                int best=-1;float radius=100;
                for(int id=0;id<stops.Length;id++){
                    var s=stops[id];
                    if(s==null||s.used||!s.model.gameObject.activeSelf||!Near(s.p,s.radius))continue;
                    float distance=Range(feet,s.p);
                    if(distance<radius){radius=distance;best=id;}
                }
                return best;
            }
            // Resolve the motor on the same sixty fixed steps as the puzzle.
            // A straight run can graze and round a post. No extra distance is
            // gained, and a prop carried away from its socket is not a wall.
            public Vector3 RoundStands(Vector3 from,Vector3 step)
            {
                if(onboard)return step;
                var motion=Flat(step-from);
                float speed=motion.magnitude;
                if(speed<.00001f)return step;
                var local=step-home;
                foreach(var s in stops){
                    if(s==null||s.bodyRadius<=0)continue;
                    float radius=s.bodyRadius;
                    var rel=local-s.p;
                    if(rel.y<-.42f||rel.y>.82f||rel.x*rel.x+rel.z*rel.z>=radius*radius)continue;
                    if(!s.model.gameObject.activeSelf||(s.model.localPosition-s.p).sqrMagnitude>.005f)continue;
                    if(s.used)radius*=.78f;
                    var offset=Flat(from-(home+s.p));
                    float range=offset.magnitude;
                    if(rel.x*rel.x+rel.z*rel.z>=radius*radius||range<.0001f)continue;
                    var normal=offset/range;
                    var tangent=Vector3.Cross(Up,normal);
                    var delta=Flat(step-from);
                    float across=Vector3.Dot(tangent,delta);
                    if(Vector3.Dot(delta,normal)<0&&Abs(across)<speed*.66f)
                        across=(across<-.0001f?-1f:1f)*speed*.66f;
                    var slide=normal*Max(0,Vector3.Dot(delta,normal))+tangent*across;
                    var candidate=(offset+slide).normalized*radius-offset;
                    var next=from+Vector3.ClampMagnitude(candidate,speed);
                    if(Occupied(next))next=from;
                    step=next;local=step-home;
                }
                return step;
            }
#if UNITY_EDITOR
            public float ApproachRange(Vector3 spot,float tolerance)
            {
                foreach(var s in stops)
                    if(s!=null&&s.bodyRadius>0&&s.model.gameObject.activeSelf&&Range(spot,home+s.p)<.045f)
                        return Max(tolerance,s.bodyRadius+.055f);
                return tolerance;
            }
#endif
            void Guide(string label)=>run.guide=label;
            void Fail(string why){nudge++;run.Error(why);}
            void Win(int total,int path=0,bool safe=true,int help=0)=>run.Win(total,path,safe,help);
            public void Tick(Vector3 local,float dt)
            {
                feet=local;time+=dt;
                if(rotor&&!g.Low)rotor.Rotate(0,0,dt*19*flip);
                int key=-1,near=Nearest();
                // Preserve one press on the same handle through a 250 ms
                // stagger. Never transfer it to another control or room.
                if(pendingTicks>0)pendingTicks--;
                if(near!=pendingClasp||!g.grounded||g.act>=0||trapped||pendingTicks==0)
                    pendingClasp=-1;
                if(g.grounded&&near>=0){
                    g.goName=stops[near].label;
                    if(g.tapUse&&g.act<0&&g.stunned>0&&engaged&&!trapped&&
                       (near==1||near==2||(level==4&&near>=3&&near<=6))){
                        pendingClasp=near;pendingTicks=18;
                    }
                    if((g.tapUse||pendingClasp==near)&&g.act<0&&g.stunned<=0){
                        pendingClasp=-1;
                        if(near==Reset){run.Retry();return;}
                        key=near;
                        if(Range(feet,stops[key].p)>.3f)g.yaw=Heading(stops[key].p-feet);
                        g.Emote("Offer",.82f);g.sound.Cue("gadget");
                    }
                }
                if(level==2||level==4||level==9||level==18)Duel(key,dt);
                else if(level<7)Paper(key,dt);
                else if(level<14)Flower(key,dt);
                else Ocean(key,dt);
            }

            static void Ring(TideArt a,Vector3 p,float r,Color c,int sides=18,float width=.055f)
            {
                a.TrialHoop(p,X*r,Z*r,width*.57f,c,sides);
            }
            static void Stripe(TideArt a,Vector3 p,int count,Color c)
            {
                for(int i=0;i<count;i++)a.Box(p+X*(i-(count-1)*.5f)*.145f,new Vector3(.075f,.31f,.045f),c);
            }
            static void Pointer(TideArt a,Vector3 p,Vector3 f,Color color,float span=1)
            {
                f=f.normalized;
                var x=Vector3.Cross(Up,f);
                a.Beam(p-f*(span*.48f),p+f*(span*.43f),.117f,.039f,color);
                for(int s=-1;s<=1;s+=2)a.Beam(p+f*(span*.45f),p+(f*.08f+x*s*.32f)*span,.13f,.04f,color);
            }
            static void Rope(TideArt a,Vector3 p,Vector3 q,Color c,float slack=.19f,float thickness=.025f)
            {
                a.TrialCord(p,(p+q)*.5f-Up*(slack*2),q,thickness,thickness,c,8);
            }
            static void Post(TideArt a,Vector3 foot,float h,Color c)
            {
                a.Rod(foot,foot+Up*.17f,.16f,.14f,Wood);
                a.Rod(foot+Up*.16f,foot+Up*h,.094f,.071f,c);
                a.Rod(foot+Up*(h-.09f),foot+Up*(h+.035f),.105f,.105f,Brass);
                a.Ball(foot+Up*(h+.063f),One(.095f),Gold);
            }
            static void Icon(TideArt a,Vector3 foot,Kind shape,int marks,Color c)
            {
                var p=foot+Up*.66f;
                Ring(a,foot+Up*.048f,.66f,Gold,16,.043f);
                a.TrialTurn(foot,12,(.018f,.48f,Navy),(.07f,.46f,Navy),(.081f,.44f,Gold),(.1f,.43f,c),(.133f,.388f,c));
                if(shape==Kind.Plate){
                    for(int i=-1;i<=1;i+=2)a.Ball(foot+P(i*.12f,.014f,.146f),P(.059f,.146f,.035f),Cream);
                    return;
                }
                if(shape==Kind.Knot){
                    a.TrialTurn(foot,10,(.125f,.21f,Brass),(.21f,.148f,Gold),(.54f,.11f,Wood),(.63f,.16f,Brass));
                    for(int s=-1;s<=1;s+=2){
                        a.TrialHoop(p+X*s*.178f,X*.169f+Up*(s*.076f),Up*.123f,.047f,Gold,12);
                        a.TrialCord(p,p+P(.11f*s,-.21f,-.36f),p+P(.34f*s,-.18f,-.25f),.045f,.029f,Brass);
                    }
                    a.Ball(p,One(.13f),Red);return;
                }
                float height=shape==Kind.Plinth||shape==Kind.Bowl||shape==Kind.Flower?.325f:.52f;
                Post(a,foot+Up*.125f,height,Wood);
                switch(shape){
                    case Kind.Lamp:Lamp(a,p+Up*.32f,Gold);break;
                    case Kind.Parcel:Package(a,p+Up*.14f,marks);return;
                    case Kind.Mirror:
                        Vanity(a,p+Up*.49f,.99f);break;
                    case Kind.Flower:
                        a.TrialTurn(p,12,(-.23f,.22f,Berry),(-.16f,.32f,Wood),(.07f,.385f,Red),(.11f,.42f,Brass),(.17f,.414f,Gold),(.15f,.33f,Wood));
                        a.Rod(p+Up*.118f,p+Up*.464f,.034f,.021f,Leaf,6);
                        for(int s=-1;s<=1;s+=2)a.TrialPetal(p+Up*.18f,p+P(s*.398f,.024f,.337f),Up*.094f,-Z*.057f,Leaf,Lime);
                        Rosette(a,p+Up*.53f,Pink,marks+3,.382f);break;
                    case Kind.Wheel:Wheel(a,p+Up*.21f,.448f,c);break;
                    case Kind.Flag:
                        Post(a,p,.88f,Teal);
                        Pennant(a,p+Up*.74f,c);
                        Stripe(a,p+P(.255f,-.078f,.52f),marks,Cream);break;
                    case Kind.Drop:
                        Dew(a,p+Up*.28f);break;
                    case Kind.Bell:
                        Chime(a,p+Up*.24f,1);break;
                    case Kind.Anchor:
                        Anchor(a,p+Up*.23f,.98f);break;
                    case Kind.Bowl:
                        Basin(a,p);break;
                    case Kind.Plinth:
                        a.TrialTurn(p,12,(-.26f,.135f,Brass),(-.16f,.24f,Teal),(-.081f,.49f,Teal),(-.03f,.51f,Gold),(.075f,.54f,Teal),(.09f,.43f,Brass));
                        Ring(a,p+Up*.097f,.39f,Gold,14,.034f);break;
                    default:
                        a.TrialTurn(p,9,(-.28f,.137f,Wood),(-.15f,.24f,Brass),(.01f,.203f,c),(.063f,.093f,Gold));
                        a.Rod(p,p+P(.19f,0,.35f),.075f,.054f,Brass);
                        a.Ball(p+P(.19f,0,.35f),One(.175f),c,10);
                        a.Rod(p+P(.19f,0,.45f),p+P(.19f,0,.51f),.142f,.095f,Gold);break;
                }
                if(marks>0){
                    Plaque(a,foot+P(0,-.27f,.35f),.34f,.199f,Cream);
                    Stripe(a,foot+P(0,-.322f,.35f),marks,Navy);
                }
            }
            public static void Signpost(TideArt a,Vector3 foot,Vector3 p,int n)
            {
                var c=Banner(n);
                Ring(a,foot+Up*.052f,.774f,c,20,.074f);
                Ring(a,foot+Up*.052f,.627f,Gold,20,.031f);
                // Leave the entire lit landing ring open. Keep the solid lectern behind it.
                a.Block(p+Up*.665f,new Vector3(.93f,1.33f,.39f));
                a.TrialTurn(p,10,(0,.31f,Navy),(.095f,.294f,Brass),(.165f,.193f,c),(.23f,.119f,Gold),(.25f,.112f,Wood),(.602f,.091f,Wood),(.64f,.116f,Brass));
                var top=p+Up*.86f-Z*.067f;
                Plaque(a,top,.557f,.223f,c);
                for(int s=-1;s<=1;s+=2)
                    a.TrialCord(p+Up*.292f,p+P(.225f*s,0,.58f),top+P(.476f*s,0,-.203f),.034f,.019f,Brass);
                a.Beam(top+P(-.471f,0,.243f),top+P(.471f,0,.243f),.281f,.063f,Wood);
                Stripe(a,top-Z*.064f,n%4+1,Cream);
                Emblem(a,top+Up*.57f,n);
            }
            public static void Approach(TideArt a,Vector3 from,Vector3 to,int zone)
            {
                Color c=zone==1?Pale:zone==2?Cream:Wood;
                a.Path(from,to,4.44f,.31f,c);
                for(int j=0;j<=32;j++){
                    var p=Vector3.Lerp(from,to,j/32f);
                    a.Beam(p-X*2.14f,p+X*2.14f,.034f,.046f,Brass);
                    if(j%5==2)Pointer(a,p+Up*.077f,to-from,Teal,1.55f);
                }
                for(int s=-1;s<=1;s+=2){
                    var x=X*(s*2.12f);
                    for(int j=0;j<=6;j++)Post(a,Vector3.Lerp(from,to,j/6f)+x,.95f,Teal);
                    a.Beam(from+x+Up*.85f,to+x+Up*.85f,.12f,.14f,Gold);
                    a.Beam(from+x+Up*.25f,to+x+Up*.25f,.1f,.11f,Teal);
                    int lengths=CeilToInt(Range(from,to));
                    for(int j=0;j<lengths;j++)a.Block(Vector3.Lerp(from,to,(j+.5f)/lengths)+x+Up*.52f,P(.18f,1.03f,1.7f));
                }
            }
            static void Inlay(TideArt a,Vector3 p,Vector3 q,float width,Color tint)
            {
                var x=Vector3.Cross(Up,q-p).normalized*(width*.5f);
                a.Quad(p-x,q-x,q+x,p+x,tint);
            }
            void Deck()
            {
                bool boat=level>=14&&level<=16;
                bool slope=level==20;
                Color floor=g.Zone==1?TideArt.C("e6aa73"):g.Zone==2?Pale:TideArt.C("b57b60");
                Color accent=g.Zone==1?Teal:g.Zone==2?Berry:Navy;
                if(boat){
                    art.Floor(P(0,1.46f),new Vector2(15,3.02f),.54f,floor);
                    art.Floor(P(0,14.96f),new Vector2(15,2.16f),.54f,floor);
                    art.Water(P(0,8.42f,-.18f),new Vector2(15,11.43f),Sea);
                }else if(slope){
                    art.Floor(P(0,3.99f),new Vector2(15,8.06f),.52f,floor);
                    art.Path(P(0,8),P(0,12,1.02f),15,.45f,floor);
                    art.Floor(P(0,14,1.02f),new Vector2(15,4.04f),.5f,floor);
                }else art.Floor(P(0,8),new Vector2(15,16.04f),.52f,floor);
                for(int j=0;j<32;j++){
                    float z=.25f+j*.5f;
                    if(boat&&z>3&&z<14)continue;
                    var center=P(0,z,.012f+(slope?Ramp(z):0));
                    if(g.Zone!=2)Inlay(art,center-X*7.47f,center+X*7.47f,.015f,Color.Lerp(floor,Wood,.67f));
                    if(g.Zone==2&&j%3==0){
                        var seam=Color.Lerp(floor,Bronze,.24f);
                        Inlay(art,center-X*7.479f,center+X*7.479f,.019f,seam);
                        for(int k=-3;k<=3;k++){
                            var p=center+X*(2.063f*k+(j%2==0?.441f:-.441f));
                            art.Box(p,P(.119f,.119f,.019f),Cream,45);
                            Inlay(art,p,p+Z*Min(1.499f,15.971f-z),.016f,seam);
                        }
                    }else if(g.Zone!=2){
                        for(int k=-1;k<=1;k++){
                            var p=center+X*(3.67f*k+Sin(j*13.2f+k)*1.51f);
                            var h=Z*.249f+(slope?Up*(Ramp(z+.249f)-Ramp(z)):O);
                            if(j==31||boat&&j==5)h*=.45f;
                            Inlay(art,p,p+h*2,.017f,Color.Lerp(floor,Wood,.7f));
                            if(j%3==0)
                                art.TrialCord(p+X*.093f+h,p+X*.438f+h*.515f,p+X*.852f+h*1.164f,.008f,.003f,Color.Lerp(floor,Cream,.29f),3);
                        }
                    }
                }
                for(int s=-1;s<=1;s+=2){
                    for(int j=0;j<=4;j++){
                        float z=j*4;
                        var p=P(s*7.29f,z,slope?Ramp(z):0);
                        Post(art,p,1.17f,accent);
                        if(j%2==1)Lamp(art,p+Up*1.51f,Gold);
                        if(j==4)continue;
                        var q=p+P(0,4,slope?Ramp(z+4)-Ramp(z):0);
                        art.Beam(p+Up*.12f,q+Up*.12f,.22f,.23f,accent);
                        Rope(art,p+Up*.93f,q+Up*.93f,Brass,.24f,.047f);
                        art.Block((p+q)*.5f+Up*.55f,P(.18f,4,1.22f));
                    }
                }
                var canopy=Part("出口门楣",O,a=>FinishArch(a,P(0,15.76f,slope?1.02f:0),accent));
                Cutaway(canopy);
                if(level<run.end-1){
                    bridge=Part("接力桥",P(0,17),a=>{
                        a.Floor(O,new Vector2(4,2.08f),.32f,Teal);
                        Pointer(a,Up*.072f,Z,Gold,1.56f);
                    });bridge.gameObject.SetActive(false);
                }
                // An inlaid approach line is visible without colour discrimination.
                for(int j=-1;j<=1;j++)Pointer(art,P(j*1.24f,.92f,.06f),Z,Cream,.79f);
            }
        }
    }
}
