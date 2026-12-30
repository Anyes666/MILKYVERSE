using System.Runtime.InteropServices;
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        const int Walkable=1<<8, Walls=1<<9;
        bool valleySoil;
        const float Leg=.38f,Radius=.285f;
        Vector3 velocity,lastGround,lastSafe,carry,impulse,focus,rolling,wish;
        Vector2 move;
        float vertical,pace,permitJump,offTime,stable,evade,evadeDelay,perfect,runFuel=100,
              cameraYaw,cameraTilt,cameraZoom=6.25f,boom,aisleLift,camPitch,camYaw,lastYaw,lean,shake,
              cameraIdle,fullSpeed,footTime,landing,controlLock;
        Vector3 previousPos;float previousYaw;
        float orbitDistance,orbitLift,orbitWeight,priorPitch,priorAzimuth;
        Foe orbitEnemy;
        bool orbitReady;
        float PoseFraction=>page==Page.Play&&(frameCap>60||Application.targetFrameRate<0)&&debt<Step&&
            (previousPos-pos).sqrMagnitude<.5f?Clamp01(debt/Step):1;
        bool grounded,gliding,waitRelease,walking,heldSprint,tapJump,tapDash,tapUse,showCompass,autoRun;
        float duelView,largeView,closeAngle,priorCloseAngle;
        string express="";
        float expressLeft,expressSpan;
        bool Low=>smallEffects||reduced;
        float TravelFactor=>rush>0?1.17f:railBoost>.0001f?1.15f:1;
        TideWings wings;
        static bool Ground(Vector3 p,float rise,float depth,out float top)
        {
            top=p.y;
            if (!Physics.Raycast(p+Up*rise,Vector3.down,out var hit,depth+rise,Walkable,QueryTriggerInteraction.Ignore)||hit.normal.y<.62f)
                return false;
            top=hit.point.y;return true;
        }
        static bool Occupied(Vector3 p)
        {
            return Physics.CheckCapsule(p+Up*.34f,p+Up*1.27f,Radius,Walls,QueryTriggerInteraction.Ignore);
        }
        // All logic follows the authored walk mesh in metres. Slide instead of sticking at a wall.
        static Vector3 Slide(Vector3 origin,Vector3 delta)
        {
            if(delta.sqrMagnitude<.000000001f)return origin;
            Vector3 t=origin+delta;
            if(!Occupied(t))return t;
            if(Physics.CapsuleCast(origin+Up*.34f,origin+Up*1.27f,Radius*.985f,
               delta.normalized,out var hit,delta.magnitude+.03f,Walls,QueryTriggerInteraction.Ignore)){
                Vector3 side=Vector3.ProjectOnPlane(delta,hit.normal);
                side.y=0; if(!Occupied(origin+side))return origin+side;
            }
            Vector3 x=origin+Vector3.right*delta.x;
            Vector3 z=origin+Vector3.forward*delta.z;
            bool ex=!Occupied(x),ez=!Occupied(z);
            if(ex&&(!ez||Abs(delta.x)>Abs(delta.z)))return x;
            return ez?z:origin;
        }

        void ResetPlace(Vector3 location,float heading)
        {
            ClearWade();valleySoil=false;
            pos=location;nextSearch=0;closest=null;atTable=markedTable=false;
            if(Ground(pos,.63f,1.12f,out float height))pos.y=height;
            lastGround=lastSafe=previousPos=pos;previousYaw=heading;
            grounded=true;gliding=waitRelease=false;
            yaw=lastYaw=camYaw=cameraYaw=heading;orbitReady=false;orbitEnemy=null;
            nearFocus=nearHeight=nearFov=0;camPitch=cameraTilt=11.5f;boom=cameraZoom;aisleLift=0;rimTime=-1;
            carry=velocity=impulse=wish=Vector3.zero;
            focus=pos+Up*1.18f;
            vertical=stable=evade=evadeDelay=perfect=landing=0;
            pace=lean=shake=offTime=footTime=fullSpeed=0;
            cameraIdle=duelView=largeView=closeAngle=priorCloseAngle=0;expressLeft=controlLock=0;runFuel=100;permitJump=.1f;
            pivot.SetPositionAndRotation(pos,Quaternion.Euler(0,yaw,0));
            if(wings)wings.Hide();
            pose?.Snap();
            ClearFightInput();
        }

        void Recover(bool manual)
        {
            if(TrialRecover(manual))return;
            if(manual){LeaveHearth();ResetWorkshop();}
            if(field.cast.Riding)field.cast.CancelRide();
            CancelAction();
            var point=manual?Area.spawn:lastSafe;
            if(Occupied(point)||!Ground(point,.5f,.7f,out _))point=Area.spawn;
            ResetPlace(point,manual?Area.yaw:cameraYaw);
            if(manual){ResetTrail();Calm();}else StopRace(false);
            immune=1.35f;
            sound.Cue("wind");
            Guard();fade=.29f;
            Note(manual?"已回到本区的起点":"在上一处落脚点站稳了");
        }

        // Preserve quick free-look steering, but never snap the movement
        // axis to an off-screen target while lock-on is still turning.
        float ControlHeading=>locked==null&&Abs(DeltaAngle(camYaw,cameraYaw))>72?cameraYaw:camYaw;

        // Resolve a same-step dodge before the hit at the end of a telegraph.
        void PrimeEvade()
        {
            if(!tapDash||evadeDelay>0||controlLock>0||stunned>0||act==5&&age<markTime)return;
            if(runFuel<15){Note("闪避还差 "+CeilToInt(15-runFuel)+" 点体力",1.3f);return;}
            float face=ControlHeading;
            var aim=Ahead(face)*move.y+Ahead(face+90)*move.x;
            CancelAction();expressLeft=0;autoRun=false;
            rolling=aim.sqrMagnitude>.02f?aim.normalized:Ahead(yaw);
            evade=.25f;evadeDelay=.43f;perfect=.17f;
            immune=Max(immune,.17f+Step);
            runFuel-=15;fullSpeed=.45f;
            OnDodgeStart();sound.Cue("dash");
            field.beacon.Pulse(pos+Up*.28f,Hero.Tint,.59f);
        }

        void Drive(float dt)
        {
            if(grounded)permitJump=.095f;else permitJump-=dt;
            evadeDelay-=dt;controlLock-=dt;perfect-=dt;landing-=dt;expressLeft-=dt;
            if(runFuel>=24)waitRelease=false;
            var before=pos;
            Vector2 input=Vector2.ClampMagnitude(move,1f);
            if(autoRun&&input.sqrMagnitude<.012f)input=Vector2.up;
            if(controlLock>0||stunned>0)input=Vector2.zero;
            float facing=ControlHeading;
            wish=Ahead(facing)*input.y+Ahead(facing+90)*input.x;
            if(autoRun&&tracked)FollowTrail(dt);
            else followTime=0;
            var drive=wish.sqrMagnitude>.02f;
            if(drive)expressLeft=0;

            if(tapJump&&stunned<=0&&controlLock<=0){
                if(permitJump>0&&evade<=0&&act<0){
                    permitJump=-1;vertical=6.65f;grounded=false;gliding=false;expressLeft=0;
                    sound.Cue("jump");
                }else if(!grounded&&offTime>.15f&&runFuel>6){
                    gliding=!gliding;if(gliding)sound.Cue("glide");
                }
            }
            bool dash=evade>0;
            bool sprint=drive&&(heldSprint||autoRun&&tracked)&&!walking&&!waitRelease&&act<0&&grounded&&!dash;
            float pressure=InverseLerp(.13f,1,input.magnitude);
            float speed=gliding?5.58f:sprint?6.38f:walking?1.6f*pressure:3.23f*pressure;
            speed*=TravelFactor;
            if(act>=0)speed*=age<markTime?.13f:.38f;
            if(stunned>0)speed=0;
            if(heldSprint&&!drive)fullSpeed=0;
            if(sprint||gliding){
                runFuel-=dt*(gliding?10f:12f)*(book.charm==1?.67f:1f);
                fullSpeed=.45f;
            }else if(!dash&&(fullSpeed-=dt)<=0&&grounded)runFuel=Min(100,runFuel+dt*18);
            if(runFuel<=0){runFuel=0;gliding=false;waitRelease=true;}
            Vector3 desired=(drive?wish.normalized:gliding?Ahead(yaw)*.58f:Vector3.zero)*speed;
            float accel=gliding?14f:!grounded?17f:drive?30f:27f;
            if(Vector3.Dot(velocity,desired)<0)accel=42;
            if(dash){velocity=rolling*(6.7f+3.2f*Clamp01(evade/.245f));evade-=dt;}
            else velocity=Vector3.MoveTowards(velocity,desired,accel*dt);
            if((drive||dash)&&act<0){
                float delta=DeltaAngle(yaw,Heading(dash?rolling:wish));
                yaw+=Clamp(delta,-940*dt,940*dt)*Min(1,Abs(delta)*.08f+.24f);
            }
            var horizontal=velocity+impulse+carry;
            carry=Vector3.MoveTowards(carry,Vector3.zero,38*dt);impulse=Vector3.MoveTowards(impulse,Vector3.zero,25*dt);
            Vector3 step=ClearLargeBodies(Slide(pos,horizontal*dt));
            if(TrialActive&&trial.room!=null)step=trial.room.RoundStands(pos,step);
            // Traverse an oblique ridge on its actual surface. A steep cross
            // slope can still be a level path in the direction of travel.
            if(grounded&&Physics.Raycast(step+Up*Leg,Vector3.down,out var terrain,Leg+.42f,Walkable,QueryTriggerInteraction.Ignore)){
                if(Zone==0)valleySoil=terrain.collider is MeshCollider;
                var lift=terrain.point.y-step.y;
                if(terrain.normal.y<.62f&&lift>Max(.03f,Range(step,pos)*1.18f))step=pos;
                else{
                    step.y=terrain.point.y;
                    // Slide tests the capsule before following the slope. At a
                    // low rail the lifted capsule can overlap on the same step.
                    if(Zone==0&&Abs(lift)>.00001f&&Occupied(step))step=pos;
                }
                vertical=0;offTime=0;
            }else{
                grounded=false;offTime+=dt;
                vertical=Max(gliding?-1.63f:-17,vertical-dt*(gliding?9:17.7f));
                float fall=vertical*dt;
                if(vertical<=0&&Ground(step,.061f,Max(.077f,-fall+.026f),out var surface)){
                    if(offTime>.2f){
                        var localStep=new Vector3(step.x,surface,step.z)-HomeValley.Offset;
                        bool waterLanding=Zone==0&&ValleyGround.WaterLevel(localStep)-localStep.y>.018f;
                        if(!waterLanding)sound.Cue("land");
                        landing=.23f;
                        if(!Low&&!waterLanding)field.beacon.Pulse(new Vector3(step.x,surface+.03f,step.z),Hero.Tint,Min(.91f,offTime*.69f));
                    }
                    step.y=surface;vertical=offTime=0;grounded=true;gliding=false;
                }else step.y+=fall;
                // A horizontal sweep alone cannot detect a descent into a
                // short jamb or the lip of a gallery, nor a rising head.
                bool upper=Zone==0&&Area.market!=null&&MarketBounds(lastSafe);
                bool court=Zone==2&&!TrialActive&&Area.petals!=null&&PetalBounds(lastSafe);
                bool balcony=Zone==1&&!TrialActive&&Area.press!=null&&lastSafe.y>9.15f&&
                    lastSafe.z>=73.38f&&lastSafe.z<89.24f&&lastSafe.x>=-19.94f&&lastSafe.x<=-7.12f;
                bool north=Zone==0&&Area.frost!=null&&FrostLanding.Here(lastSafe);
                if(upper||court||balcony||north){
                    float floor=north?FrostLanding.ExpectedFooting(step,lastSafe):balcony?10:court?(lastSafe.y>4?7:0):MarketFloor(step,lastSafe);
                    if(step.y<floor-1.14f){Recover(false);return;}
                    if(Occupied(step)){
                        if(fall>0){step.y=pos.y;vertical=0;}
                        else if(!DeflectFromLip(ref step)){Recover(false);return;}
                    }
                }
            }
            pos=step;
            if(pos.y<Area.voidY||offTime>8.5f){Recover(false);return;}
            if(grounded){
                stable+=dt;lastGround=pos;
                if(stable>.29f&&SafeEdge(pos)){lastSafe=pos;stable=0;}
            }else stable=0;
            // A portal is crossed only by deliberate grounded travel. A shove, spawn,
            // transport, loading callback or menu never counts as a world entrance.
            if(!Inside&&!autoRun&&move.sqrMagnitude>.02f&&grounded&&drive&&!dash&&act<0&&impulse.sqrMagnitude<.001f&&carry.sqrMagnitude<.001f){
                for(int i=0;i<3;i++){
                    var p=TideLayout.Gates[i];
                    if(before.z<p.z&&pos.z>=p.z&&wish.z>.05f&&Abs(pos.x-p.x)<2.03f&&Abs(pos.y-p.y)<.46f){
                        Through(i);return;
                    }
                }
                // The mountain pass is now continuous walkable ground.
            }
            pace=Range(before,pos)/dt;
            if(pace<.02f&&velocity.sqrMagnitude>.01f)velocity*=.35f;
            if(grounded&&!inShallows&&pace>4.6f&&!Low&&(footTime-=dt)<0){
                footTime=.13f;
                field.beacon.Pulse(pos-Up*.02f-Ahead(yaw)*.21f,Hero.Tint,.208f);
            }
        }
        static bool SafeEdge(Vector3 location)
        {
            return Ground(location+Vector3.left*.36f,.29f,.39f,out _)&&Ground(location+Vector3.right*.36f,.29f,.39f,out _)&&
                   Ground(location+Vector3.forward*.36f,.29f,.39f,out _)&&Ground(location+Vector3.back*.36f,.29f,.39f,out _)&&!Occupied(location);
        }
        void RenderPose(float dt)
        {
            if(!body)return;
            if(current>=12)pose.FieldDetail(smallEffects&&page==Page.Play);
            float heading=DeltaAngle(lastYaw,yaw);
            lastYaw=yaw;renderClock+=dt;
            float phase=PoseFraction;
            pivot.SetPositionAndRotation(Vector3.Lerp(previousPos,pos,phase),Quaternion.Euler(0,LerpAngle(previousYaw,yaw,phase),0));
            Vector3 v=velocity.sqrMagnitude<.000001f?Vector3.zero:velocity.normalized*pace;
            v.y=vertical;
            string anim="";float t=renderClock,span=0;
            if(vaulting){anim="Climb";t=vaultClock;span=VaultDuration;v=Vector3.zero;}
            else if(field.cast.Riding){anim=field.cast.Pose;v=Vector3.zero;}
            else if(stunned>0){anim="Hurt";span=.28f;t=span-stunned;}
            else if(act>=0){anim=actClip;t=age;span=actDuration;}
            else if(expressLeft>0){anim=express;t=expressSpan-expressLeft;}
            pose.Tick(dt,v,heading,grounded,gliding,anim,t,span);
            HearthPose(dt);WorkshopPose();
            if(!wings)wings=Child("风叶翼",pivot).AddComponent<TideWings>();
            wings.Present(body,Hero.id,dt,renderClock,!grounded&&!vaulting,gliding,field.cast.Riding,Low);
        }
        void Emote(string clip,float span)
        {
            if(act>=0||!grounded||field.cast.Riding)return;
            express=clip;expressLeft=expressSpan=span;
        }
        void RideTick(float dt,bool was)
        {
            var travel=field.cast;
            bool flying=travel.Pose=="Glide";
            grounded=!flying;gliding=flying;
            velocity=Vector3.zero;vertical=pace=0;
            yaw=travel.Yaw;pos=travel.Rider;
            if(tapUse||tapJump)travel.CancelRide();
            if(!travel.Riding){
                float heading=travel.Yaw;
                Vector3 point=travel.Rider;
                ResetPlace(point,heading);Guard();immune=.75f;
                sound.Cue("land");Note("平稳落地",1.4f);
            }else if(cameraIdle>1.6f)cameraYaw=LerpAngle(cameraYaw,yaw,Ease(1.72f,dt));
        }
        readonly RaycastHit[] viewStops=new RaycastHit[16];
        float CameraLength(Vector3 from,Vector3 axis,float distance)
        {
            const float radius=.21f;const int mask=Walls|Walkable;
            if(field?.zone==Shore.City)distance=CityGarden.GardenEye(from,axis,distance,radius);
            const QueryTriggerInteraction solid=QueryTriggerInteraction.Ignore;
            if(!Physics.SphereCast(from,radius,axis,out var wall,distance+.08f,mask,solid))
                return distance;
            float stop=wall.distance;
            if(TrialActive&&page==Page.Play&&trial.room.CameraThroughStand(wall.collider)){
                // Skip only the cutaway. An arch or wall behind it must still stop the eye.
                int n=Physics.SphereCastNonAlloc(from,radius,axis,viewStops,distance+.08f,mask,solid);
                if(n<viewStops.Length){
                    stop=distance+.11f;
                    for(int i=0;i<n;i++)
                        if(!trial.room.CameraThroughStand(viewStops[i].collider))
                            stop=Min(stop,viewStops[i].distance);
                }
            }
            return Min(distance,Max(.58f,stop-.105f));
        }
        // Steering, dodges and casts read camYaw on fixed ticks. Advance the
        // orbit on those same ticks, irrespective of how often we draw it.
        // Each interval marks a part of the orbit where a second combatant
        // stands between the lens and the player. Keep the stick independent:
        // only the rendered shoulder moves, on the same clock as the lock.
        readonly Vector2[] nearScreen=new Vector2[16];
        float ClearShoulder(float natural,float front,float reach,out bool raised)
        {
            raised=false;
            if(cameraIdle<=.71f||page!=Page.Play||HearthOpen||field.cast.Riding||
               TrialActive||vaulting||gliding||field.foes.Count==0)return natural;
            int n=0;
            bool rematch=false;
            if(locked==null&&!InBattle)
                foreach(var other in field.foes)
                    if(other.mind==Mind.Yield&&Abs(other.Feet.y-pos.y)<=1.65f&&Range(pos,other.Feet)<reach+1){
                        rematch=true;break;
                    }
            float lo=locked==null?-86:-51,hi=locked==null?86:51;
            foreach(var other in field.foes){
                if(other==locked||(!other.engaged&&other.mind!=Mind.Yield&&!(rematch&&other.active))||
                   Abs(other.Feet.y-pos.y)>1.65f)continue;
                var to=Flat(pos-other.Feet);
                float radius=.36f+other.radius*.88f;
                float d=to.magnitude;
                if(d<.04f||d>reach+radius)continue;
                float center=DeltaAngle(front,Heading(to));
                float half=Asin(Min(.99f,radius/d))*Rad2Deg;
                if(center+half<lo||center-half>hi)continue;
                nearScreen[n++]=new Vector2(center,half);
                if(n==nearScreen.Length)break;
            }
            if(n==0)return natural;
            // In a tight victory group a resting opponent can cover the
            // hero just as completely as the one offering a rematch.
            raised=rematch&&n>1;
            float best=float.MaxValue,goal=natural;
            // The edges of the occupied intervals and the ordinary shoulder
            // are sufficient candidates. Penalise a reversal more than a
            // small adjustment on the side already chosen.
            for(int j=-1;j<2*n;j++){
                var arc=nearScreen[Max(0,j/2)];
                float angle=j<0?natural:Clamp(arc.x+((j&1)==0?-1:1)*(arc.y+3f),lo,hi);
                float score=Abs(angle-natural)+Abs(angle-closeAngle)*.34f;
                if(locked!=null&&natural>0)score+=Max(0,natural-Abs(angle))*2.8f;
                for(int k=0;k<n;k++){
                    float blocked=nearScreen[k].y-Abs(angle-nearScreen[k].x);
                    if(blocked>0)score+=blocked*5.1f;
                    // On a rematch, two clear endpoints may have very different
                    // approaches. Charge only the extra overlap during a sweep
                    // across a second silhouette, above both endpoint depths.
                    if(rematch&&n>1){
                        float from=closeAngle-nearScreen[k].x,to=angle-nearScreen[k].x;
                        if(from*to<0)
                            score+=Min(nearScreen[k].y,Min(Abs(from),Abs(to)))*.34f;
                    }
                }
                if(score>=best)continue;
                best=score;goal=angle;
            }
            return goal;
        }
        float lookoutView;
        void AdvanceOrbit(float dt)
        {
            priorAzimuth=camYaw;priorPitch=camPitch;
            bool start=page==Page.Title;
            bool travel=field.cast.Riding;
            float distance=travel?field.cast.Vehicle==1896?9.7f:7.9f:cameraZoom;
            if(lookoutTime>0){
                if(Zone!=1||cameraIdle<.5f||move.sqrMagnitude>.02f||tracked||travel||page!=Page.Play)lookoutTime=0;
                else{
                    lookoutTime=Max(0,lookoutTime-dt);
                    cameraYaw=MoveTowardsAngle(cameraYaw,lookoutAngle,155*dt);
                    cameraTilt=MoveTowards(cameraTilt,-20,46*dt);
                }
            }
            float tilt=Clamp(cameraTilt,-24,64);
            float azimuth=cameraYaw;
            float lift=travel?1.2f:1.13f;
            // Over the lookout, place an upward-looking camera a little higher
            // so it can draw back from the cliff floor without losing the dragon.
            lookoutView=0;
            if(Zone==1&&!TrialActive&&!travel&&tilt<0&&page==Page.Play){
                foreach(var spot in Area.spots)if(spot.id==1855){
                    lookoutView=InverseLerp(-3,-19,tilt)*InverseLerp(5.5f,2.2f,(pos-spot.target).magnitude);
                    lift+=.76f*lookoutView;
                    break;
                }
            }
            Foe frame=locked;
            float weight=0;
            if(page==Page.Play&&!travel&&cameraIdle>.71f){
                if(frame==null){
                    // A short victory pose and the rematch prompt should not cut
                    // straight back to a close shot of the guardian's knees.
                    foreach(var a in field.foes){
                        if(a.clearance<=0||Abs(a.Feet.y-pos.y)>2)continue;
                        var offset=Flat(a.Feet-pos);
                        float range=offset.magnitude;
                        if(range>8||range<.1f)continue;
                        float ahead=Vector3.Dot(offset,Ahead(cameraYaw))/range;
                        float w=InverseLerp(.56f,.91f,ahead)*InverseLerp(8,4.6f,range);
                        if(w>weight){frame=a;weight=w;}
                    }
                }else if(frame.clearance>0)weight=1;
            }
            // A direct look over the player's head can hide a nearby, smaller
            // opponent. Offset only the lens so a forward stick still closes the
            // distance to the lock. Free looking and the larger boss orbit keep
            // their own controls. Sample this on the same clock as the lock.
            priorCloseAngle=closeAngle;
            float side=0;
            if(locked!=null&&locked.clearance<=0&&page==Page.Play&&!travel&&
               !TrialActive&&!HearthOpen&&cameraIdle>.71f){
                float gap=Range(locked.Feet,pos);
                side=Lerp(12,34,InverseLerp(4.35f,1.42f,gap))*InverseLerp(7.2f,4.3f,gap);
            }
            float natural=side;
            side=ClearShoulder(natural,azimuth+duelView*15,distance,out bool raised);
            float limit=Abs(side-natural)>.02f||Abs(closeAngle)>34.01f||closeAngle<0?(raised?203f:196f)*dt:180;
            closeAngle=MoveTowards(closeAngle,Lerp(closeAngle,side,Ease(Abs(side)>.02f?9.3f:7.7f,dt)),limit);
            float ease=Ease(weight>0?5.6f:4.35f,dt);
            duelView=Lerp(duelView,weight,ease);
            largeView=Lerp(largeView,frame!=null&&frame.id==1930?weight:0,ease);
            // Lift the lock-on view to frame both the head and the warning
            // on the ground. A manual camera drag always takes precedence.
            if(page==Page.Play&&!travel){
                distance=Lerp(distance,Max(distance,6.18f),duelView);
                distance=Lerp(distance,Max(distance,7.38f),largeView);
                lift+=duelView*.41f+largeView*.68f;
                tilt=Lerp(tilt,15.4f,duelView);
                tilt=Lerp(tilt,Max(tilt,19.4f),Abs(closeAngle)/34f);
                tilt=Lerp(tilt,Max(tilt,30f),InverseLerp(34,76,Abs(closeAngle)));
                if(raised)tilt=Max(tilt,20.5f);
                azimuth+=duelView*15f;
            }
            if(travel&&field.cast.Vehicle==1896&&cameraIdle>1.6f){
                tilt=Max(tilt,16.5f);azimuth+=16;
            }
            if(gliding){tilt=Max(tilt,13);distance=Max(distance,6);}
            if(start){
                azimuth=5+Sin(clock*.133f)*5;tilt=6f;distance=3.24f;lift=1.035f;
            }else if(page==Page.Photo){distance=Clamp(cameraZoom,1.05f,11);}
            else if(page==Page.Play&&locked!=null&&cameraIdle>.71f&&!travel){
                float lockDir=Heading(locked.Feet-pos);
                if(Range(locked.Feet,pos)>1.02f)cameraYaw=LerpAngle(cameraYaw,lockDir,Ease(5.7f,dt));
            }
            if(vaulting){azimuth=Heading(vaultGoal-vaultEdge);tilt=5;lift=.70f;distance=3.2f;}
            if(HearthOpen)HearthCamera(ref azimuth,ref tilt,ref lift,ref distance);
            float aimed=LerpAngle(camYaw,azimuth,Ease(22,dt));
            bool tracking=locked!=null&&page==Page.Play&&!travel&&cameraIdle>.71f;
            if(tracking){
                float previous=camYaw+priorCloseAngle;
                aimed=MoveTowardsAngle(previous,aimed+closeAngle,343*dt)-closeAngle;
            }
            camYaw=aimed;
            float pitch=Lerp(camPitch,tilt,Ease(22,dt));
            camPitch=raised||tracking?MoveTowards(camPitch,pitch,142*dt):pitch;
            orbitEnemy=frame;orbitWeight=weight;orbitDistance=distance;orbitLift=lift;orbitReady=true;
        }
        // The neighbouring rays sample fixed architecture. Reuse that
        // envelope for a stationary camera. The actual sweep and near-plane
        // clearance still run every frame, including while the lens extends.
        Vector3 rimFocus,rimAxis;
        float rimDistance,rimLength,rimTime=-1;
        Shore rimZone;
        float RestingOrbit(Shore zone,Vector3 at,Vector3 axis,float distance)
        {
            float now=clock;
            if(zone==rimZone&&now>=rimTime&&now-rimTime<.19f&&
                (at-rimFocus).sqrMagnitude<.00000004f&&(axis-rimAxis).sqrMagnitude<1e-9f&&
                Abs(distance-rimDistance)<.0001f)return Min(distance,rimLength);
            rimFocus=at;rimAxis=axis;rimDistance=distance;rimZone=zone;rimTime=now;
            rimLength=ValleyCraft.EdgeOrbit(zone,at,axis,distance);
            return rimLength;
        }
        void FollowCamera(float dt,bool fixedOrbit=false)
        {
            if(!fixedOrbit)AdvanceOrbit(dt);
            else if(!orbitReady)AdvanceOrbit(0);
            bool start=page==Page.Title,travel=field.cast.Riding;
            var frame=orbitEnemy;
            float weight=orbitWeight,distance=orbitDistance,lift=orbitLift;
            float phase=fixedOrbit?PoseFraction:1;
            float pitch=Lerp(priorPitch,camPitch,phase);
            float facing=LerpAngle(priorAzimuth,camYaw,phase)+Lerp(priorCloseAngle,closeAngle,phase);
            var rotation=Quaternion.Euler(pitch,facing,0);
            Vector3 axis=rotation*Vector3.back;
            Vector3 subject=pivot.position+Up*lift;
            if(start)subject-=rotation*Vector3.right*.78f;
            if(HearthOpen)subject=Vector3.Lerp(subject,TableCenter+Up*lift,HearthWeight*.84f);
            if(frame!=null&&page==Page.Play)
                subject+=Vector3.ClampMagnitude(Flat(frame.Feet-pos)*(.15f+.20f*duelView),.66f+.62f*duelView)*
                         (locked!=null?1:weight);
            // Tight lateral response, damp the height separately for stone steps.
            if((subject-focus).sqrMagnitude>20)focus=subject;
            focus.x=subject.x;focus.z=subject.z;
            focus.y=Lerp(focus.y,subject.y,Ease(grounded?19:12,dt));
            distance=CameraLength(focus,axis,distance);
            if(page==Page.Play&&!vaulting&&!TrialActive&&field!=null)
                distance=RestingOrbit(field.zone,focus,axis,distance);
            if(page==Page.Play&&!Inside&&!vaulting)distance=ValleyCraft.RoomOrbit(focus,axis,distance);
            boom=distance<boom?distance:Lerp(boom,distance,Ease(7.5f,dt));
            Vector3 eye=focus+axis*boom;
            // Looking up from below a deck must not snap the eye onto its top.
            if(Ground(eye,.32f,.62f,out var ground)&&(Inside||ground<=eye.y||ground<=focus.y+.05f))
                eye.y=Max(ground+.23f,eye.y);
            // A single-sided shore mesh can face the camera but escape the
            // outward sweep. Check the actual view ray before rendering.
            if(page==Page.Play&&!Inside&&!vaulting&&
               Physics.Linecast(eye,pivot.position+Up*lift,out var obstruction,Walkable,QueryTriggerInteraction.Ignore)){
                boom=Min(boom,Max(.58f,Vector3.Distance(obstruction.point,focus)-.24f));
                eye=focus+axis*boom;
            }
            if(!reduced&&shake>.003f&&page==Page.Play)
                eye+=rotation*new Vector3(Sin(197*clock),Cos(143*clock)*.60f,0)*shake;
            shake=MoveTowards(shake,0,dt*.45f);
            if(vaulting)FrameVault(ref eye,ref rotation);
            if(page==Page.Play&&!Inside&&!vaulting){
                float liftGoal=ValleyCraft.AisleLift(focus,boom,pitch);
                aisleLift=Lerp(aisleLift,liftGoal,Ease(14,dt));
                ValleyCraft.ClearView(ref eye,focus,ref rotation,boom,aisleLift);
            }else{
                aisleLift=0;
                if(page==Page.Play&&!vaulting&&!TrialActive&&field?.zone==Shore.City)
                    ValleyCraft.BridgeLens(ref eye,focus,ref rotation,boom,ValleyCraft.CityEdgeWeight(focus));
            }
            InspectAtHand(ref eye,ref rotation,dt,pitch);
            // Frame both seated faces above the dialogue band without lowering
            // the camera pivot into the tabletop.
            if(HearthOpen)rotation*=Quaternion.Euler(7.5f*HearthWeight,0,0);
            cam.transform.SetPositionAndRotation(eye,rotation);
            float fov=start?42:travel?54:48+(reduced?0:Max(0,pace-3)*.80f)+(page==Page.Play?4*duelView:0)+aisleLift*12+lookoutView*7+nearFov;
            cam.fieldOfView=Lerp(cam.fieldOfView,fov,Ease(5,dt));
        }
#if UNITY_WEBGL && !UNITY_EDITOR
        [DllImport("__Internal")] static extern void TideRememberJourney(int slot);
        [DllImport("__Internal")] static extern void TideConsumeRoad();
#endif
#if UNITY_ANDROID && !UNITY_EDITOR
        static int OldJourney()
        {
            try{
                using(var player=new AndroidJavaClass("com.unity3d.player.UnityPlayer"))
                using(var activity=player.GetStatic<AndroidJavaObject>("currentActivity"))
                using(var bridge=new AndroidJavaClass("game.milkwa.echovalley.OldValley")){
                    int n=bridge.CallStatic<int>("takeReturnedJourney",activity);
                    return n>=1&&n<=3?n:0;
                }
            }catch(System.Exception e){Debug.LogWarning("Old journey unavailable: "+e.GetType().Name);return 0;}
        }
#endif
        void GoWest()
        {
            Guard();
            if(!saveAllowed||!RecordHome(exact:true)||!Save()){Note("本次无法保存，已留在原地",4.5f);return;}
            if(!OpenLegacy(journey,pos-HomeValley.Offset,atTable?"camp":closest.id)){
#if UNITY_EDITOR
                Note("原旅程对话可在安卓和电脑同步版继续",4);
#else
                Note("暂时无法继续原旅程，已留在原地",4);
#endif
                return;
            }
            MeasureAddress("out",atTable?"camp":closest.id);
            sound.StopForTravel();west=true;nativeSkip=5;
        }
        void BackFromWest()
        {
            west=false;
#if UNITY_ANDROID && !UNITY_EDITOR
            int n=OldJourney();
            if(n>0&&n!=journey){Calm();SelectJourney(n);KeepSlot();}
#endif
            ResetTrail();ResetPlace(ReturnSpot(Area),0);RestoreGuide();
            Guard();fade=.38f;nextSearch=0;ScanValley();Announce("回响谷  ·  "+LocalName);
            if(enabledAudio){sound.StartMusic();sound.LandMusic(district);}
        }
    }
}
