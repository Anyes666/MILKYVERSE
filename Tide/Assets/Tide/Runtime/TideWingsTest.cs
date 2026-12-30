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
            bool quiet=smallEffects;
            try{
                book=new TideBook();Guard();
                ResetPlace(place,face);TickQA(2);
                Verify(wings&&!wings.Visible&&grounded,"wing stowed on ground");
                tapJump=true;TickQA(1);
                Verify(!grounded&&!gliding&&wings.Visible&&wings.Span>0,"wing visible on jump frame");
                Picture("wing-01-lift");
                TickQA(6);Picture("wing-02-unfurl");
                TickQA(14);Picture("wing-03-apex");
                Verify(!gliding&&wings.Span==1&&runFuel==100,"ordinary jump keeps fuel");
                for(int i=0;i<55&&!grounded;i++)TickQA(1);
                Verify(grounded&&wings.Visible&&wings.Span<1,"wing folding at touchdown");
                TickQA(3);Picture("wing-04-fold");
                TickQA(9);Picture("wing-05-land");
                Verify(!wings.Visible,"wing hidden after landing");
                for(int i=12;i<roster.cards.Length;i++){
                    for(int j=0;j<4;j++)book.party[j]=12+(i-12+j)%13;
                    Equip(0,true);ResetPlace(place,face);
                    smallEffects=i%2==0;
                    tapJump=true;TickQA(16);
                    Verify(wings.Visible&&!grounded&&!gliding&&wings.Span==1,"wing jump "+Hero.id);
                    Picture("wing-jump-"+Hero.id,960,540);
                    tapJump=true;TickQA(14);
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
                    Verify(wings.Visible&&!gliding&&wings.Glide<1,"wing manual glide release "+Hero.id);
                }
            }finally{
                smallEffects=quiet;book=saved;Equip(saved.active,true);
                ResetPlace(place,face);Guard();Trim();
                worldTime=elapsed;renderClock=rendered;clock=now;
            }
            Verify(!wings.Visible,"wing reset on warp");
        }
    }
}
#endif
