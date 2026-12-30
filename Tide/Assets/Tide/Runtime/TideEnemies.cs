using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        enum Mind{ Rest, Follow, Tell, Strike, Recover, Break, Yield }
        sealed class Foe
        {
            public Spot site;
            public Transform root;
            public Animation anim;
            public Renderer[] renderers;
            bool distant,lit;
            static readonly int Tint=Shader.PropertyToID("_Tint");
            MaterialPropertyBlock light;
            Vector4[][] baseTint;

            // Enemies have several material slots. Preserve each baked tint and
            // its cutout alpha. Never instantiate materials or alter the asset.
            public void LightHit(bool reduced)
            {
                if(shine<=0&&!lit)return;
                if(baseTint==null){
                    light=new MaterialPropertyBlock();
                    baseTint=new Vector4[renderers.Length][];
                    for(int i=0;i<renderers.Length;i++){
                        var materials=renderers[i].sharedMaterials;
                        baseTint[i]=new Vector4[materials.Length];
                        for(int j=0;j<materials.Length;j++)
                            if(materials[j]&&materials[j].HasProperty(Tint))
                                baseTint[i][j]=materials[j].GetVector(Tint);
                    }
                }
                lit=shine>0;
                float k=Clamp01(shine/.13f)*(reduced?.42f:.79f);
                var gain=mind==Mind.Break?new Vector4(1.2f,.78f,.14f,0):
                    new Vector4(.95f,.48f,.29f,0);
                for(int i=0;i<renderers.Length;i++)
                    for(int j=0;j<baseTint[i].Length;j++){
                        var tint=baseTint[i][j];
                        if(tint==Vector4.zero)continue;
                        if(lit)light.SetVector(Tint,Vector4.Scale(tint,Vector4.one+gain*k));
                        renderers[i].SetPropertyBlock(lit?light:null,j);
                    }
            }
            public void Detail(bool canHide,float distance)
            {
                if(renderers==null)return;
                bool hidden=canHide&&distance>(distant?46:55);
                if(hidden==distant)return;
                distant=hidden;
                foreach(var renderer in renderers)renderer.forceRenderingOff=hidden;
            }
            public string clip="";
            public int id=>site.id;
            public bool boss=>site.type==Site.Boss;
            // Large bodies occupy space even at the end of a lunge. Keep
            // enough room to dodge into the inner safe circle (2.4 m).
            public float clearance=>boss||id==1878?radius+Radius+.14f:0;
            // A dodge or lunge should not end inside a second body in the
            // west pack. Keep hit tests and the lock-on framing independent.
            public bool westPack=>id==1911||id==1897||id==1924;
            public bool bowing=>mind==Mind.Yield&&age<=1.86f;
            public float hull=>westPack?radius+Radius:clearance;
            public bool trial=>site.type==Site.Practice;
            public bool post=>id==1874;
            public bool elite=>id==1878||id==1889||id==1865;
            public bool projectile=>shape==2&&(id==1929||id==1897||id==1911);
            public float defense=>boss?22:elite?20:post?0:8;
            public float sinceStagger,breakLock,chill,frostMemory;
            public long nailOrder,letterOrder,eventOrder;
            public bool lastInCombo,misled;
            public bool active=>mind!=Mind.Yield&&hp>0;
            public bool engaged=>active&&mind!=Mind.Rest;
            public Vector3 Feet=>root.position;
            public Vector3 Heart=>Feet+Up*height;
            public Mind mind;
            public float hp,maxHp,poise,maxPoise,radius,height,age,rest,yaw,cool,wet,tag,frost,nail,letter,bleed,shine,leash,dtBreak;
            public int pattern,shape;
            public long rejectThrough;
            public Vector3 center,dir,drift;
            public float reach,width,duration;
            public bool connected,phase2;
            public void Play(string next,float seconds=0)
            {
                if(clip==next&&seconds<=0)return;
                if(anim[next]==null)next=next=="stagger"?"respond":next=="strike"?"work":next=="windup"?"work":"idle";
                var state=anim[next];if(state==null)return;
                state.speed=seconds>0?state.length/seconds:1;
                state.wrapMode=seconds>0?WrapMode.ClampForever:WrapMode.Loop;
                if(clip=="")anim.Play(next);
                else if(next==clip)state.time=0;
                else anim.CrossFade(next,next=="strike"?.04f:.105f);
                if(seconds>0)state.time=0;
                clip=next;
            }
            public void Switch(Mind state)
            {
                mind=state;age=0;
                switch(state){
                    case Mind.Tell:Play("windup",duration);break;
                    case Mind.Strike:connected=false;Play("strike",.68f);break;
                    case Mind.Break:Play("stagger",Min(1.12f,dtBreak));break;
                    case Mind.Yield:Play("yield",1.7f);break;
                    case Mind.Follow:Play("walk");break;
                    default:Play("idle");break;
                }
            }
            public void Home(bool kept=false)
            {
                root.SetPositionAndRotation(site.pos,Quaternion.Euler(0,site.yaw,0));
                yaw=site.yaw;hp=maxHp;poise=maxPoise;
                drift=Vector3.zero;
                wet=tag=frost=nail=letter=bleed=shine=leash=dtBreak=0;
                sinceStagger=breakLock=chill=frostMemory=0;lastInCombo=misled=false;
                LightHit(false);
                cool=.65f;pattern=0;phase2=false;rest=kept?2:0;
                Switch(Mind.Rest);
            }
        }
        Foe locked,nearFoe,danger;
        float fightTime,sinceContact,immune,stunned,damageVignette;
        bool InBattle=>fightTime>0;
        static bool Target(Spot spot)=>spot.type==Site.Enemy||spot.type==Site.Practice||spot.type==Site.Boss;
        void RegisterFoes(Field f)
        {
            foreach(var s in f.layout.spots){
                if(!Target(s))continue;
                var enemy=f.cast.Model(s.id);
                if(!enemy)throw new MissingReferenceException(s.name);
                var a=new Foe{site=s,root=enemy.transform,anim=enemy.GetComponent<Animation>()};
                a.anim.cullingType=AnimationCullingType.BasedOnRenderers;
                a.renderers=enemy.GetComponentsInChildren<Renderer>(true);
                a.maxHp=a.boss?(s.id==1930?1120:1000):a.post?540:a.elite?360:110;
                a.maxPoise=a.boss?150:a.post||a.elite?84:34;
                a.radius=s.id==1930?1.46f:a.boss?1.15f:s.id==1924?.51f:s.id==1878?1.15f:.79f;
                a.height=s.id==1930?1.82f:s.id==1878?1.36f:s.id==1924?.60f:s.id==1897?1.18f:.86f;
                a.Home();f.foes.Add(a);
            }
        }
        void Calm()
        {
            locked=nearFoe=danger=null;fightTime=0;
            foreach(var a in field.foes)a.Home(true);
            ClearEffects();
        }
        bool Reachable(Foe a,Vector3 foot,float range,float height=2.32f)
        {
            return a.active&&Abs(a.Feet.y-foot.y)<=height&&Range(foot,a.Feet)<range+a.radius&&
              !Physics.Linecast(foot+Up*.88f,a.Heart,Walls,QueryTriggerInteraction.Ignore);
        }
        Foe Nearest(Vector3 center,float range,Foe skip=null,bool favorWet=false,Wave wave=null)
        {
            Foe chosen=null;float score=float.MaxValue;
            foreach(var a in field.foes){
                if(a==skip||(wave!=null&&!wave.CanHit(a))||!Reachable(a,center,range))continue;
                float rank=Range(center,a.Feet)-(favorWet&&a.wet>0?5.5f:0);
                if(rank<score){score=rank;chosen=a;}
            }
            return chosen;
        }
        void ToggleLock()
        {
            if(locked!=null){
                if(cameraIdle>.71f)cameraYaw=camYaw;
                locked=null;return;
            }
            locked=Nearest(pos,17);
            // A second tap during a skirmish should not turn the player
            // away from a nearby attacker to face an idle bystander. Keep
            // the nearest reachable lock when no threat is in front.
            if(locked!=null&&InBattle){
                var look=Ahead(camYaw+closeAngle);
                float best=Range(pos,locked.Feet)+3.5f;
                foreach(var opponent in field.foes){
                    if(!opponent.engaged||!Reachable(opponent,pos,17))continue;
                    var ray=Flat(opponent.Feet-pos);
                    float span=ray.magnitude;
                    if(span<.01f)continue;
                    float facing=Vector3.Dot(ray,look)/span;
                    if(facing<.36f)continue;
                    var screen=cam.WorldToViewportPoint(opponent.Heart);
                    if(screen.z<=cam.nearClipPlane||screen.x<.04f||screen.x>.96f||
                        screen.y<.06f||screen.y>.94f||Physics.Linecast(cam.transform.position,
                        opponent.Heart,Walls|Walkable,QueryTriggerInteraction.Ignore))continue;
                    float score=span+(1-facing)*2.8f;
                    if(score>=best)continue;
                    best=score;locked=opponent;
                }
            }
            if(locked==null){Note("附近没有可锁定的目标");return;}
            cameraYaw=Heading(locked.Feet-pos);cameraIdle=2;
        }
        void Wake(Foe a)
        {
            if(!a.active)return;
            if(a.mind==Mind.Rest){
                a.Switch(Mind.Follow);a.cool=.61f;
                if(a.boss){delayBanner=0;sound.Cue("boss");locked=a;}
            }
        }
        // Reset only this opponent. An existing field may keep healing the party or hitting its other targets.
        void RestartFoe(Foe a,bool rest=false)
        {
            a.Home(rest);a.rejectThrough=waveSerial;
        }
        void StartDuel(Foe a)
        {
            if(a.mind==Mind.Yield&&a.age<1.8f)return;
            if(!a.engaged){
                RestartFoe(a);Wake(a);locked=a;
                yaw=Heading(a.Feet-pos);cameraYaw=yaw;cameraIdle=2;
                ResetGuard();
                for(int j=0;j<4;j++)power[book.party[j]]=40;
                Note(a.post?"试刃开始  ·  普攻三次，按住再松开蓄力":"看准落点，闪避最后一拍",2.1f);
            }
        }
        const float LockSpan=12*Step;
        long attackSerial;
        bool ForecastAllowed(Foe actor)
        {
            int warnings=0;
            foreach(var a in field.foes){
                if(a==actor)continue;
                if(a.mind==Mind.Tell)return false;
                if(a.mind==Mind.Strike&&!a.connected&&++warnings>=2)return false;
            }
            return true;
        }
        void Telegraph(Foe a)
        {
            int beats=a.id==1910?(a.phase2?4:3):a.id==1930?4:a.id==1878?3:2;
            int cycle=a.pattern++%beats;
            a.eventOrder=++attackSerial;
            a.lastInCombo=cycle==beats-1;
            a.misled=false;
            a.shape=a.id switch{
                1910=>cycle<2?2:1,
                1930=>cycle<2?1:cycle==2?3:2,
                1865=>1,
                1878=>cycle<2?2:1,
                1929 or 1897 or 1911 or 1924 or 1889=>cycle==0?2:1,
                _=>cycle==0?1:0
            };
            a.duration=(a.id==1910&&cycle==3?.8f:a.boss?(cycle==0?1.1f:.97f):a.elite?1:.90f)-LockSpan;
            switch(a.shape){
                case 1:a.width=a.id==1930?2.77f:a.id==1878?2.5f:a.id==1865?2.2f:1.92f;
                    a.reach=a.boss?6.8f:a.id==1865?6.3f:4.15f;break;
                case 2:a.width=a.boss?3.1f:1.8f;a.reach=a.boss?10f:7.7f;break;
                case 3:a.width=2.4f;a.reach=9;break;
                default:a.width=0;a.reach=2.56f;break;
            }
            a.drift=Vector3.zero;fx.CheckLine(a.root);
            TrackWarning(a,0);
            a.Switch(Mind.Tell);
            sound.Warning(a.shape,a.boss,Vector3.Dot(cam.transform.right,(a.Heart-pos).normalized));
        }
        void TrackWarning(Foe a,float dt)
        {
            a.center=a.Feet;
            bool lured=decoy.Live&&a.shape==2&&!a.projectile&&Range(a.center,decoy.at)<a.reach;
            var v=Flat((lured?decoy.at:pos)-a.center);
            float aim=v.sqrMagnitude>.001f?Heading(v):a.yaw;
            if(dt<=0&&!SlowTurn(a))a.yaw=aim;
            else a.yaw=MoveTowardsAngle(a.yaw,aim,dt*210*TurnScale(a));
            a.dir=Ahead(a.yaw);a.root.rotation=Quaternion.Euler(0,a.yaw,0);
            a.misled=lured;
        }
        bool SlowTurn(Foe a)=>slowClock.Contains(a.Feet)&&(!a.boss||a.mind==Mind.Recover);
        float TurnScale(Foe a)=>SlowTurn(a)?a.boss?.85f:a.elite?.75f:.55f:1;
        void ResolveStrike(Foe a,bool playable)
        {
            a.connected=true;
            fx.WarningContact(a.center,a.dir,a.reach,a.width,a.shape);
            if(!playable||page!=Page.Play)return;
            bool stopped=GuardFoe(a);
            bool hit=InShape(a,pos),start=perfect>0&&InShape(a,evadeStart);
            var point=start?evadeStart:pos;
            if(!stopped&&(hit||start)&&!Physics.Linecast(a.Heart,point+Up*.67f,Walls,QueryTriggerInteraction.Ignore)){
                Vector3 dir=a.shape==2?a.dir:Flat(point-a.center).normalized;
                stopped=Receive(a,a.center,dir,a.boss?(a.phase2?35:30):a.elite?24:16,a.shape==1||a.shape==2,point);
            }
            if(!stopped&&a.active&&a.mind==Mind.Strike&&a.shape==2&&!a.projectile)
                a.drift=a.dir*(a.boss?13f:10.4f);
        }
        static bool InShape(Foe a,Vector3 point)
        {
            Vector3 delta=Flat(point-a.center);
            float d=delta.magnitude,t=Vector3.Dot(delta,a.dir);
            if(Abs(point.y-a.center.y)>1.8f)return false;
            switch(a.shape){
                case 1:return d<a.reach&&(d<.08f||t>=d*Cos(a.width*.5f));
                case 2:return t>=0&&t<a.reach&&Abs(Vector3.Cross(a.dir,delta).y)<a.width*.5f;
                case 3:return d<a.reach&&d>a.width;
                default:return d<a.reach;
            }
        }
        // Apply the same limit to the two moving roots. Preserve tangential
        // motion so a held diagonal or dash can slide around a large opponent.
        static Vector3 OutsideBody(Vector3 previous,Vector3 next,Vector3 center,float radius)
        {
            if(radius<=0||Abs(next.y-center.y)>1.88f)return next;
            var delta=Flat(next-center);
            if(delta.sqrMagnitude>=radius*radius)return next;
            var old=Flat(previous-center);
            float before=old.magnitude;
            // Restarting a challenge, landing or recovery can put an actor
            // inside a radius. Ease it out without a one-frame teleport.
            var normal=delta.sqrMagnitude>.000001f?delta.normalized:
                before>.001f?old/before:Vector3.back;
            var corrected=next+normal*Max(0,Min(radius,before+.08f)-delta.magnitude);
            return Occupied(corrected)?previous:corrected;
        }
        Vector3 ClearLargeBodies(Vector3 target)
        {
            bool adjusted=false;
            foreach(var a in field.foes){
                if(a.hull<=0)continue;
                var cleared=OutsideBody(pos,target,a.Feet,a.hull);
                if(cleared!=target)adjusted=true;
                target=cleared;
            }
            if(!adjusted)return target;
            // At a narrow gap the last slide can re-enter another opponent.
            // Reject that step without trapping actors already overlapping on
            // landing. Unobstructed retreats and single-body slides stay free.
            foreach(var a in field.foes){
                var radius=a.hull;
                if(radius<=0||Abs(target.y-a.Feet.y)>1.88f)continue;
                float d=Flat(target-a.Feet).sqrMagnitude;
                if(d+.00005f<radius*radius&&d+.00005f<Flat(pos-a.Feet).sqrMagnitude)return pos;
            }
            return target;
        }
        void MoveFoe(Foe a,Vector3 delta)
        {
            if(a.post||delta.sqrMagnitude<.00000001f)return;
            var to=Slide(a.Feet,delta);
            to=OutsideBody(a.Feet,to,pos,a.hull);
            if(a.westPack){
                // Separate the two guardians from each other as well as from
                // the hero. Keep the preceding position at a blocked corner.
                foreach(var b in field.foes)
                    if(b!=a&&b.westPack)to=OutsideBody(a.Feet,to,b.Feet,a.radius+b.radius);
                if(a.mind==Mind.Yield)to=Vector3.MoveTowards(a.Feet,to,delta.magnitude);
                if(Range(to,pos)+.0001f<Min(a.hull,Range(a.Feet,pos)))return;
                foreach(var b in field.foes)
                    if(b!=a&&b.westPack&&Range(to,b.Feet)+.0001f<Min(a.radius+b.radius,Range(a.Feet,b.Feet)))return;
            }
            if(Range(to,a.site.pos)>(a.boss?7.65f:6.6f))return;
            if(!Ground(to,.31f,.39f,out var y))return;
            to.y=y;a.root.position=to;
        }
        // After taking a bow, leave a walking lane through the group. Only
        // react to actual travel. Standing near a rematch never nudges anyone.
        bool GiveWay(Foe a,float dt)
        {
            if(!a.westPack||page!=Page.Play||!grounded||act>=0||wish.sqrMagnitude<.02f||
               (!autoRun&&move.sqrMagnitude<.02f))return false;
            var aim=wish.normalized;
            var delta=Flat(a.Feet-pos);
            float forward=Vector3.Dot(aim,delta);
            if(forward<-.08f||forward>a.hull+1.3f)return false;
            var side=Vector3.Cross(Up,aim);
            float lateral=Vector3.Dot(delta,side);
            float left=a.hull+.42f-Abs(lateral);
            if(left<=.002f)return false;
            float sign=Abs(lateral)>.03f?Sign(lateral):Sign(Vector3.Dot(a.site.pos-a.Feet,side));
            var from=a.Feet;
            var direction=side*sign;
            MoveFoe(a,direction*Min(dt*2.23f,left));
            if((a.Feet-from).sqrMagnitude<.0000005f)return false;
            a.yaw=MoveTowardsAngle(a.yaw,Heading(direction),dt*495);
            a.root.rotation=Quaternion.Euler(0,a.yaw,0);
            a.Play("walk");
            return true;
        }
        void BreakGuard(Foe a,float span,bool ice=false)
        {
            if(!a.active)return;
            if(ice)a.frost=Max(span,a.frost);
            a.dtBreak=Max(a.dtBreak-a.age,span);
            a.Switch(Mind.Break);
        }
        void Fall(Foe a)
        {
            a.hp=0;a.Switch(Mind.Yield);fx.CheckLine(a.root);
            if(a==locked)locked=null;
            if(a==danger)danger=null;
            if(!book.victories.Contains(a.id)){book.victories.Add(a.id);Remember();}
            runFuel=100;field.beacon.Pulse(a.Feet+Up*.3f,Hero.Tint,a.boss?3.5f:1.45f);
            if(a.boss){sound.Cue("victory");Announce(a.site.name+"  ·  挑战完成",2.7f);}
            else {sound.Cue("discover");Note(a.post?"试刃完成  ·  可以再来一次":a.site.name+"  ·  已得胜",2);}
        }
        void StepEnemies(float dt,bool playable)
        {
            Foe first=null,second=null;
            nearFoe=null;danger=null;float prime=99,closest=80;
            if(locked!=null&&(!locked.active||Range(pos,locked.Feet)>20))locked=null;
            foreach(var a in field.foes){
                float dist=Range(pos,a.Feet);
                a.Detail(a.site.type==Site.Enemy&&smallEffects&&a.mind==Mind.Rest&&a!=locked&&(!HasPoint||Range(AimPoint,a.Feet)>3.5f),dist);
                a.age+=dt;a.rest-=dt;a.shine-=dt;
                a.wet-=dt;a.tag-=dt;a.frost-=dt;a.nail-=dt;a.letter-=dt;a.bleed-=dt;
                a.chill-=dt;a.frostMemory-=dt;a.breakLock-=dt;a.sinceStagger+=dt;
                if(a.mind!=Mind.Break&&a.sinceStagger>=3)a.poise=Min(a.maxPoise,a.poise+a.maxPoise*.15f*dt);
                bool same=Abs(pos.y-a.Feet.y)<1.85f;
                if(!a.engaged&&playable&&same&&dist<closest&&dist<(a.boss?7.2f:4.7f)){
                    if((a.trial||a.boss||a.mind==Mind.Yield)&& (a.mind!=Mind.Yield||a.age>1.85f)){
                        closest=dist;nearFoe=a;
                    }
                }
                if(a.mind==Mind.Yield){
                    if(!a.bowing&&!(playable&&same&&GiveWay(a,dt)))a.Play("idle");
                    if(!a.boss&&a.age>(a.trial?9:19)&&dist>7&&
                       (!a.westPack||Range(pos,a.site.pos)>8))RestartFoe(a);
                    continue;
                }
                if(a.mind==Mind.Rest){
                    if(!a.trial&&!a.boss&&playable&&a.rest<=0&&same&&dist<7.6f&&Reachable(a,pos,7.6f))Wake(a);
                    else continue;
                }
                if(!same||!playable||Range(pos,a.site.pos)>(a.boss?14f:12f))a.leash+=dt;else a.leash=0;
                if(a.leash>2.15f){RestartFoe(a,true);if(a==locked)locked=null;continue;}
                fightTime=1.25f;
                if(a.boss&&a.hp<=a.maxHp*.50f&&!a.phase2){
                    a.phase2=true;a.pattern=0;
                    Note(a.id==1930?"潮环内侧  ·  靠近避开":"回身扑咬  ·  向侧面闪",1.65f);
                    field.beacon.Pulse(a.Feet+Up*.32f,new Color(1,.37f,.34f),2.38f);
                }
                if(a.drift.sqrMagnitude>.001f){
                    var beforeMove=a.Feet;
                    MoveFoe(a,a.drift*dt);
                    if((a.Feet-beforeMove).sqrMagnitude<.000001f)fx.CheckLine(a.root);
                    if(a.misled&&decoy.Live&&Range(a.Feet,decoy.at)<=a.radius+.75f){
                        decoy.Stop();a.misled=false;
                        FloatText("背切",a.Heart+Up,roster.cards[14].Tint,2);
                    }
                    a.drift=Vector3.MoveTowards(a.drift,Vector3.zero,26*dt);
                }
                if(a.mind==Mind.Break){
                    if(a.age+.0001f>=a.dtBreak){a.dtBreak=0;a.breakLock=a.boss?2:0;a.poise=a.maxPoise;a.cool=1;a.Switch(Mind.Follow);}
                    continue;
                }
                if(a.frost>0&&a.mind==Mind.Follow)continue;
                if(a.post){if(a.age>1.5f)a.Play("idle");continue;}
                if(a.mind==Mind.Follow){
                    a.cool-=dt;
                    var dir=Flat(pos-a.Feet).normalized;
                    if(dist>.35f){
                        a.yaw=MoveTowardsAngle(a.yaw,Heading(dir),dt*300*TurnScale(a));
                        a.root.rotation=Quaternion.Euler(0,a.yaw,0);
                    }
                    float range=a.boss?5.2f:a.id==1865||a.id==1929?5.6f:2.83f;
                    if(dist>range-.45f){
                        a.Play("walk");
                        MoveFoe(a,dir*dt*(a.chill>0?.75f:1)*(a.phase2?3.25f:a.id==1924?3.42f:2.23f));
                    }else a.Play("idle");
                    if(a.cool<=0&&dist<range+1f&&playable&&same&&ForecastAllowed(a)&&Reachable(a,pos,range+1))Telegraph(a);
                }else if(a.mind==Mind.Tell){
                    TrackWarning(a,dt);
                    if(a.age+.0001f>=a.duration){
                        a.Switch(Mind.Strike);
                        sound.Cue("warning");
                    }
                }else if(a.mind==Mind.Strike){
                    if(!a.connected&&a.age+.0001f>=LockSpan){
                        if(first==null||first.eventOrder>a.eventOrder){second=first;first=a;}
                        else second=a;
                    }
                    if(a.age>=(a.lastInCombo?.64f:.43f))a.Switch(Mind.Recover);
                }else if(a.mind==Mind.Recover){
                    a.yaw=MoveTowardsAngle(a.yaw,Heading(pos-a.Feet),dt*130*TurnScale(a));
                    a.root.rotation=Quaternion.Euler(0,a.yaw,0);
                    if(a.age>=(a.lastInCombo?(a.boss?1.08f:.82f):a.id==1865?1.02f:.24f)){
                        a.cool=a.lastInCombo?.32f:0;a.Switch(Mind.Follow);
                    }
                }
                if(a.mind==Mind.Tell||(a.mind==Mind.Strike&&!a.connected)){
                    float left=a.mind==Mind.Tell?a.duration-a.age+LockSpan:LockSpan-a.age;
                    if(left<prime){prime=left;danger=a;}
                }
            }
            if(first!=null)ResolveStrike(first,playable);
            if(second!=null&&second.active&&second.mind==Mind.Strike)ResolveStrike(second,playable);
            if(danger!=null&&danger.connected&&danger.mind==Mind.Strike)danger=null;
        }
        void RenderFight(float dt)
        {
            RenderRelay();
            foreach(var a in field.foes){
                a.LightHit(smallEffects||reduced);
                if(a.mind!=Mind.Tell&&(a.mind!=Mind.Strike||a.connected))continue;
                float age=a.mind==Mind.Tell?a.age:a.duration+a.age;
                if(a.mind==Mind.Strike)fx.LockLine(a.center,a.dir,a.reach,a.width,a.shape);
                field.beacon.Danger(a.id,a.center,a.dir,a.shape,a.reach,a.width,Clamp01(age/(a.duration+LockSpan)));
            }
        }
    }
}

