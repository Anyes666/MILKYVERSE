#if UNITY_EDITOR
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        // Called once at each shore's spawn in the editor batch survey. Never write the survey's book.
        void VerifyCombat()
        {
            Verify(Checking&&page==Page.Play&&!loading&&!field.cast.Riding,"combat fixture");
            var saved=book;
            var health=(float[])hp.Clone();var energy=(float[])power.Clone();
            var e=(float[])coolE.Clone();var q=(float[])coolQ.Clone();
            var place=pos;float face=yaw,look=cameraYaw,tilt=cameraTilt,fuel=runFuel;
            float elapsed=worldTime,rendered=renderClock,now=clock,saveDelay=autosave;
            var dirty=changed;var previousArea=lastArea;
            string oldBanner=banner,oldNotice=notice;float noteLeft=delayNote,bannerLeft=delayBanner;
            try{
                book=new TideBook();Guard();ResetTrail();
                if(Zone==0){
                    var post=field.foes.Find(a=>a.post);
                    Verify(post!=null,"training post");
                    VerifyTravelDetail(post);
                    VerifyMoves(post);
                    VerifyPost(post);
                }
                if(Zone==2)VerifyPack();
                foreach(var foe in field.foes)VerifyChallenge(foe);
                Debug.Log($"TIDE QA combat {Area.zone} foes={field.foes.Count} victories={book.victories.Count}");
            }finally{
                Calm();book=saved;page=Page.Play;
                health.CopyTo(hp,0);energy.CopyTo(power,0);e.CopyTo(coolE,0);q.CopyTo(coolQ,0);
                Equip(saved.active,true);ResetPlace(place,face);ResetTrail();Guard();
                cameraYaw=camYaw=look;cameraTilt=camPitch=tilt;runFuel=fuel;
                worldTime=elapsed;renderClock=rendered;clock=now;lastArea=previousArea;
                changed=dirty;autosave=saveDelay;notice=oldNotice;banner=oldBanner;
                delayNote=noteLeft;delayBanner=bannerLeft;Trim();
            }
        }

        void CombatSetup(Foe foe,int hero,float distance=1.42f)
        {
            Calm();FreshParty();Guard();
            for(int i=0;i<4;i++)book.party[i]=hero>=12?12+(hero-12+i)%13:(hero+i)%25;
            Equip(0,true);
            var offset=foe.post?Vector3.left:Vector3.back;
            var start=foe.site.pos+offset*distance;
            Verify(!Occupied(start)&&Ground(start,.42f,.68f,out _),"clear approach "+foe.id);
            ResetPlace(start,Heading(-offset));
            foe.Home();
            TickQA(1);
            Verify(Reachable(foe,pos,distance+.2f),"visible "+foe.id);
            if((foe.trial||foe.boss)&&distance<4.6f){
                Verify(nearFoe==foe,"challenge prompt "+foe.id);
                tapUse=true;TickQA(1);
                Verify(foe.engaged&&locked==foe,"challenge input "+foe.id);
            }
        }

        void VerifyTravelDetail(Foe post)
        {
            bool before=smallEffects;
            try{
                for(int who=12;who<25;who++){
                    smallEffects=false;
                    CombatSetup(post,who,4);
                    var surface=body.GetComponentInChildren<SkinnedMeshRenderer>();
                    var original=surface.sharedMesh;
                    var bounds=surface.localBounds;
                    var reference=Picture(who==23?"travel-original":null,960,540,true);
                    smallEffects=true;RenderPose(0);
                    var alt=surface.transform.Find("Travel").GetComponent<SkinnedMeshRenderer>();
                    var light=alt.sharedMesh;
                    Verify(!surface.enabled&&alt.enabled&&light!=original&&light.vertexCount<original.vertexCount&&
                          light.bindposeCount==original.bindposeCount&&light.subMeshCount==original.subMeshCount&&
                          alt.localBounds==bounds&&light.HasVertexAttribute(UnityEngine.Rendering.VertexAttribute.BlendWeight),
                          "travel rig "+who);
                    var fieldView=Picture(who==23?"travel-light":null,960,540,true);
                    alt.enabled=false;
                    var background=Picture(null,960,540,true);
                    alt.enabled=true;
                    int count=0,overlap=0,added=0;
                    for(int i=0;i<reference.Length;i++){
                        bool a=PixelDelta(reference[i],background[i])>40;
                        bool b=PixelDelta(fieldView[i],background[i])>40;
                        if(a)count++;
                        if(a&&b)overlap++;
                        if(b&&!a)added++;
                    }
                    float ratio=(float)overlap/Max(1,count+added);
                    Debug.Log($"TIDE QA travel pixels {who} union={count+added} overlap={ratio:F4}");
                    Verify(count>1000&&ratio>.88f,"visible on detail swap "+who);
                    TickQA(3);Panel(Page.Photo);TickQA(1);
                    Verify(page==Page.Photo&&surface.enabled&&!alt.enabled,"photo detail "+who);
                    Panel(Page.Play);TickQA(1);
                    Verify(!surface.enabled&&alt.enabled,"field detail "+who);
                    smallEffects=false;RenderPose(0);
                    Verify(surface.enabled&&!alt.enabled,"fine detail "+who);
                }
                Debug.Log("TIDE QA travel 13 rigs / field, photo, return, fine");
            }finally{
                if(page==Page.Photo)Panel(Page.Play);
                smallEffects=before;
            }
        }

        static int PixelDelta(Color32 a,Color32 b)=>Abs(a.r-b.r)+Abs(a.g-b.g)+Abs(a.b-b.b);

        // Independent deadlines from the combat sheet, rounded up to rule frames.
        static int ExpectedMark(int who,int code)
        {
            if(code==5)return 18;
            if(code==4)return who switch {12=>24,18=>16,21=>23,23=>6,_=>17};
            if(code==3)return 21;
            if(who==21)return code==0?12:code==1?15:22;
            if(who==14||who==22)return code==0?8:code==1?11:14;
            return code==0?10:code==1?13:18;
        }
        void VerifyMoves(Foe post)
        {
            int[] hits={1,5,1,1,3,4,6,5,5,3,3,5,4,3,3,2,3,2,2,3,2,2,2,2,2};
            for(int who=0;who<25;who++){
                for(int code=0;code<6;code++){
                    if(code==0||code>=3)CombatSetup(post,who);
                    if(code==4)power[who]=10;
                    if(code==5){
                        power[who]=100;
                        if(who==16||who==19){
                            AskMove(5);TickQA(1);
                            Verify(act<0&&power[who]==100&&coolQ[who]==0,"missing anchor "+who);
                            AskMove(4);TickQA(38,default,false);
                            Verify(who==16?sentry.Live:lamp.Live,"deployed anchor "+who);
                            power[who]=100;
                        }
                    }
                    float before=post.hp;
                    int prior=contactsLanded;
                    string label=Hero.id+" move "+code;
                    if(code<=2){PressStrike();ReleaseStrike();}
                    else AskMove(code);
                    TickQA(1);
                    Verify(act==code&&post.hp==before,label+" startup");
                    if(code==4){
                        Verify(coolE[who]>0,label+" cooldown");
                        if(who==2||who==10)Verify(ward>0,label+" immediate guard");
                        if(who==15||who==19||who==23)Verify(ward==0&&!threadStart.Live&&!lamp.Live&&!curtain.Live,label+" guard windup");
                    }
                    if(code==5)Verify(coolQ[who]>0&&Abs(power[who]-(100-Hero.cost))<.01f,label+" cost");
                    int mark=who>=12?ExpectedMark(who,code):CeilToInt((code==3?.34f:Hero.Move(code).hit/24f)*60-.0001f);
                    TickQA(mark-1,default,false);
                    Verify(!fired&&post.hp==before,label+" windup");
                    TickQA(1);
                    bool defensive=code==4&&(who==2||who==15||who==16||who==19||who==23)||code==5&&who==20;
                    if(code==4&&defensive&&who>=12)
                        Verify(who==15?threadStart.Live:who==16?sentry.Live:who==19?lamp.Live:curtain.Live,label+" anchored");
                    if(code==5&&who==20)Verify(wingGuard.Live,label+" wing guard");
                    Verify(fired&&(defensive?post.hp==before:post.hp<before),label+" contact");
                    if(!defensive)Verify(fx.ContactCount>0,label+" impact");
                    if(code==4)Verify(Abs(power[who]-(who<12?27:defensive?10:26))<.01f,label+" single charge");
                    if(who>=12&&code<=3)Verify(Abs(power[who]-(code==0?46:code==1?52:code==2?60:48))<.01f,label+" basic energy");
                    if(code<=2)TickQA(11,default,false);
                    if(code==5||code==4&&who==16){
                        int count=code==5?hits[who]:1;
                        if(count>1||who==16)AskSeat(1);
                        TickQA(284,default,false);
                        Verify(contactsLanded-prior==count&&waves.Count==0,label+" complete sequence "+(contactsLanded-prior)+"/"+count);
                        if(count>1||who==16)Verify(book.active==1,label+" persists after swap");
                    }
                }
            }
            Debug.Log("TIDE QA 25 actors x 6 moves: combo, charged, skills and bursts");
        }

        void VerifyPost(Foe post)
        {
            CombatSetup(post,21,9);power[current]=12;
            AskMove(4);TickQA(36,default,false);
            Verify(fired&&post.hp==post.maxHp&&power[current]==12,"no charge for ranged hammer miss");
            CombatSetup(post,15,9);
            power[current]=100;AskMove(5);TickQA(120,default,false);
            Verify(post.hp==post.maxHp&&ward==0,"empty flower net");
            CombatSetup(post,2,6.5f);
            int start=contactsLanded;
            power[current]=100;AskMove(5);TickQA(11,default,false);
            Verify(shellRolling&&post.hp==post.maxHp,"roll waits for collision");
            TickQA(43,default,false);
            Verify(!shellRolling&&contactsLanded-start==1&&post.hp<post.maxHp,"roll single contact");
            CombatSetup(post,7);
            post.hp=1;
            power[current]=100;AskMove(5);TickQA(150,default,false);
            Verify(post.mind==Mind.Yield&&nearFoe==post&&waves.Count>0,"field active after victory");
            tapUse=true;TickQA(1);
            Verify(post.engaged&&post.hp==post.maxHp,"rematch");
            TickQA(162,default,false);
            Verify(post.hp==post.maxHp&&waves.Count==0,"old field excludes new duel");
            PressStrike();TickQA(26,default,false);ReleaseStrike();TickQA(35,default,false);
            Verify(act==3&&fired&&post.hp<post.maxHp,"hold release after rematch");
        }

        void VerifyPack()
        {
            var near=field.foes.Find(a=>a.id==1924);
            var mid=field.foes.Find(a=>a.id==1897);
            var far=field.foes.Find(a=>a.id==1911);
            Verify(near!=null&&mid!=null&&far!=null,"city pack");
            CombatSetup(near,22);power[current]=10;
            AskMove(4);TickQA(18,default,false);
            Verify(near.hp<near.maxHp&&mid.hp==mid.maxHp&&far.hp==far.maxHp&&corner.Live,"single first landing");
            Verify(Abs(power[current]-26)<.01f,"pack charges once");
            TickQA(10,default,false);AskMove(3);TickQA(23,default,false);
            Verify(!corner.Live&&mid.hp<mid.maxHp&&far.hp==far.maxHp,"one turn at landing");
            CombatSetup(near,21);
            AskMove(4);TickQA(36,default,false);
            Verify(near.nail>0&&mid.hp==mid.maxHp,"plant nail");
            AskMove(0);TickQA(21,default,false);
            Verify(near.nail<=0&&mid.hp<mid.maxHp,"nail splash");
        }

        void VerifyChallenge(Foe foe)
        {
            string label="foe "+foe.id;
            if(foe.boss)VerifyBossSpacing(foe);
            if(foe.id==1878){
                CombatSetup(foe,22,2);
                foe.nail=5;foe.poise=30;
                float baseHealth=foe.hp;
                Hurt(foe,22,2,18,9,0);
                Verify(Abs(baseHealth-foe.hp-39.8f)<.001f&&foe.mind==Mind.Break&&foe.nail==0,"elite owner scaling before break");
                Verify(power[22]==50&&power[23]==44&&power[24]==44,"break energy split");
                baseHealth=foe.hp;
                Hurt(foe,22,2,18,9,0);
                Verify(Abs(baseHealth-foe.hp-21.06f)<.001f&&foe.poise==0,"exposure after break");
                TickQA(108,default,false);
                Verify(foe.poise==84&&foe.mind!=Mind.Break,"elite break window ends");
            }
            CombatSetup(foe,23,foe.boss||foe.id==1878?1.98f:1.42f);
            book.party[1]=22;book.party[2]=21;book.party[3]=24;
            Verify(foe.engaged,label+" awake");
            if(!foe.post){
                // Let the first telegraphed attack reach its contact frame naturally.
                for(int i=0;i<160&&foe.mind!=Mind.Strike;i++)TickQA(1,default,false);
                Verify(foe.mind==Mind.Strike&&InShape(foe,pos),label+" warning");
                TickQA(5,default,false);
                if(foe.boss){
                    tapDash=true;TickQA(8,Vector2.right,false);
                    Verify(GuardReady&&hp[current]==Hero.hp,label+" perfect evade");
                }else{
                    AskMove(4);TickQA(8,default,false);
                    Verify(GuardReady&&!curtain.Live&&hp[current]==Hero.hp,label+" blocked");
                }
            }
            // No direct damage, forced HP or cooldown overrides for the full fight.
            for(int i=0;i<600&&foe.active&&page==Page.Play;i++){
                if(danger!=null&&danger.mind==Mind.Strike&&!danger.connected&&evadeDelay<=0&&runFuel>=15&&
                   InShape(danger,pos)&&(act!=5||fired))tapDash=true;
                else if(CanCut)AskMove(coolQ[current]<=0&&power[current]>=Hero.cost?5:coolE[current]<=0?4:0);
                TickQA(6,default,false);
            }
            Verify(page==Page.Play&&foe.mind==Mind.Yield&&book.victories.Contains(foe.id),label+" victory");
            if(foe.boss)Verify(foe.phase2,label+" second phase");
            if(foe.boss||foe.trial){
                TickQA(120,default,false);
                Verify(nearFoe==foe,label+" rematch prompt");
                tapUse=true;TickQA(1);
                Verify(foe.engaged&&foe.hp==foe.maxHp&&!foe.phase2,label+" reset");
            }
        }
    }
}
#endif
