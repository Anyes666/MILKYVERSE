#if UNITY_EDITOR
using UnityEngine;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        void VerifyWings()
        {
            var saved=book;
            var place=pos;
            float face=yaw,elapsed=worldTime,rendered=renderClock,now=clock;
            bool quiet=smallEffects,slow=walking;
            void Stowed(string label)=>Verify(!gliding&&!wings.Visible&&wings.Span==0&&wings.Glide==0,label);
            void Fall(){
                ResetPlace(Ridge.Launch,180);
                for(int n=0;n<40&&grounded;n++)TickQA(1,Vector2.up);
                TickQA(11,Vector2.up);
                Verify(!grounded&&vertical<0&&pos.y>4&&!GlidePrimed,"ridge free fall");
                Stowed("stowed before high tap");
            }
            try{
                book=new TideBook();Guard();walking=false;
                ResetPlace(place,face);TickQA(2);
                Verify(wings&&!wings.Visible&&grounded,"wing stowed on ground");
                tapJump=true;TickQA(1);
                Verify(!grounded&&vertical>0&&!GlidePrimed,"ground tap only jumps");
                Stowed("stowed on takeoff");
                Picture("wing-01-lift");
                for(int n=1;n<55&&!grounded;n++){
                    tapJump=n==10||n==16||n==30||n==36;
                    TickQA(1);
                    Stowed("level jump step "+n);
                    Verify(!GlidePrimed&&runFuel==100,"level repeated taps "+n);
                    if(n==21)Picture("wing-02-apex");
                }
                Verify(grounded,"level landing");Picture("wing-03-land");

                Fall();tapJump=true;TickQA(8,Vector2.up);
                Verify(GlidePrimed&&runFuel==100,"first tap waits");Stowed("single tap stays folded");
                Guard();Verify(!GlidePrimed,"focus guard clears first tap");
                tapJump=true;TickQA(1,Vector2.up);Stowed("guard blocks stale second tap");
                Verify(GlidePrimed,"new first tap");
                Dispatch(Key.Jump,0);PointerUp(47,true);
                Verify(!GlidePrimed&&!tapJump,"cancelled touch clears pending jump and first tap");
                TickQA(1,Vector2.up);Stowed("cancelled touch stays folded");
                Fall();tapJump=true;TickQA(GlideTapSteps+1,Vector2.up);
                Verify(!GlidePrimed,"tap expired");
                tapJump=true;TickQA(1,Vector2.up);Stowed("late second tap");
                TickQA(30,Vector2.up);
                Verify(grounded&&!GlidePrimed&&Mathf.Abs(pos.y+.65f)<.1f,"late tap lands on lower deck");
                Fall();runFuel=6;tapJump=true;TickQA(8,Vector2.up);
                tapJump=true;TickQA(1,Vector2.up);
                Verify(!GlidePrimed&&runFuel==6,"low fuel blocks both taps");Stowed("low fuel");
                Fall();tapJump=true;TickQA(GlideTapSteps,Vector2.up);
                tapJump=true;TickQA(1,Vector2.up);
                Verify(gliding&&wings.Visible&&!GlidePrimed,"last allowed double tap step");
                runFuel=.01f;TickQA(1);
                Verify(runFuel==0&&!grounded,"empty fuel in flight");Stowed("empty fuel folds");
                for(int i=12;i<roster.cards.Length;i++){
                    for(int j=0;j<4;j++)book.party[j]=12+(i-12+j)%13;
                    Equip(0,true);ResetPlace(place,face);
                    smallEffects=i%2==0;
                    tapJump=true;TickQA(16);
                    Verify(!grounded&&!GlidePrimed,"wing jump "+Hero.id);Stowed("jump "+Hero.id);
                    Picture("wing-jump-"+Hero.id,960,540);
                    Fall();tapJump=true;TickQA(8,Vector2.up);
                    Stowed("no auto sail "+Hero.id);
                    tapJump=true;TickQA(14,Vector2.up);
                    Verify(wings.Visible&&gliding&&wings.Glide==1&&runFuel<100,"wing glide "+Hero.id);
                    Picture("wing-glide-"+Hero.id,960,540);
                    if(i>=21||i==12||i==19){
                        var eye=cam.transform;
                        var origin=eye.position;
                        var facing=eye.rotation;
                        var side=Quaternion.Euler(4,yaw+74,0);
                        eye.SetPositionAndRotation(wings.transform.position+side*Vector3.back*3.8f,side);
                        Picture("wing-side-"+Hero.id,960,540);
                        eye.SetPositionAndRotation(origin,facing);
                    }
                    tapJump=true;TickQA(1);
                    Verify(!grounded&&!GlidePrimed,"manual release "+Hero.id);Stowed("manual fold "+Hero.id);
                }
            }finally{
                smallEffects=quiet;walking=slow;book=saved;Equip(saved.active,true);
                ResetPlace(place,face);Guard();Trim();
                worldTime=elapsed;renderClock=rendered;clock=now;
            }
            Verify(!wings.Visible,"wing reset on warp");
        }
    }
}
#endif
