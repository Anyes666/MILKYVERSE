using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        static bool InArc(Vector3 from,Vector3 dir,Foe a,float angle)
        {
            var v=Flat(a.Feet-from);
            return v.sqrMagnitude<=a.radius*a.radius||Vector3.Dot(dir,v.normalized)>=Cos(angle*.5f);
        }
        Foe FirstAlong(Vector3 from,Vector3 dir,float reach,float arc,Foe skip=null)
        {
            float best=float.MaxValue;Foe target=null;
            foreach(var a in field.foes){
                if(a==skip||!Reachable(a,from,reach)||!InArc(from,dir,a,arc))continue;
                float distance=Range(from,a.Feet);
                if(distance<best){best=distance;target=a;}
            }
            return target;
        }
        void RelayBasic(float reach,float arc)
        {
            var b=attacks[current-12,Min(act,2)];
            bool end=act>=2;
            var origin=pos;
            var dir=Ahead(yaw);
            if(current==24&&end&&bobber.Live&&Range(pos,bobber.at)<reach+1&&!Physics.Linecast(pos+Up,bobber.at+Up,Walls)){
                origin=bobber.at;dir=Flat(pos-origin).normalized;
                reach=Range(pos,origin)+.4f;bobber.Stop();
            }
            var first=FirstAlong(origin,dir,reach,arc);
            if(current==12&&end)pool=Place(pos,4,1.6f);
            if(current==19&&end)fx.Trace("milu",pos+dir*1.5f-Vector3.Cross(Up,dir)*.68f,
                pos+dir*1.5f+Vector3.Cross(Up,dir)*.68f,false);
            if(current==16&&end)fx.StripBeat(Hero.id,pos,dir,reach,1.14f,0);
            if(current==24&&act==1)bobber=Place(first?.Feet??(origin+dir*reach),2,.3f);
            Foe bend=null;
            if(current==22&&end&&corner.Live&&Range(pos,corner.at)<=reach&&
               !Physics.Linecast(pos+Up,corner.at+Up,Walls,QueryTriggerInteraction.Ignore)){
                bend=Nearest(corner.at,7,first);
                if(bend==null&&first!=null&&Reachable(first,corner.at,7))bend=first;
                if(bend!=null)fx.Bend(pos+Up,corner.at+Up,bend.Heart);
                corner.Stop();
            }
            int before=contactsLanded;
            bool single=current==22||current==24||current==21&&act!=1||current==17&&act!=1||current==16&&!end;
            foreach(var a in field.foes){
                if(!a.active||single&&a!=first&&a!=bend)continue;
                if(a!=bend&&(!Reachable(a,origin,reach)||!InArc(origin,dir,a,arc)))continue;
                if(current==16&&end&&Abs(Vector3.Cross(dir,a.Feet-origin).y)>1.14f+a.radius)continue;
                float strike=b.hit*(act==3?1.2f:1),poise=b.poise*(act==3?1.5f:1);
                string label="";
                if(end){
                    float rear=Vector3.Dot(Flat(pos-a.Feet).normalized,Ahead(a.yaw));
                    if(current==12)a.wet=4;
                    if(current==13&&slowClock.Contains(a.Feet)&&rear<=.12f){poise+=8;label="迟针";}
                    if(current==14&&rear<-.5f){strike+=12;label="背切";}
                    if(current==16&&sentryFollow>0&&a==sentryFoe&&Vector3.Dot(pos-a.Feet,sentry.at-a.Feet)<=0){
                        sentryFollow=0;poise+=10;label="夹击";
                    }
                    if(current==19)field.beacon.Pulse(pos+dir*1.5f,Hero.Tint,.83f);
                }
                if(a==bend){
                    if(a!=first||strike<20){strike=20;poise=8;}
                    label="折角";
                }
                Hurt(a,current,act,strike,poise,0,label,a==bend?corner.at+Up:origin+Up);
            }
            if(contactsLanded>before)Replenish(current,end?8:6);
        }

        void RelaySkill(float reach,float arc)
        {
            Vector3 dir=castAxis,side=Vector3.Cross(Up,dir);
            if(Vector3.Dot(wish,side)<0)side=-side;
            var target=FirstAlong(pos,dir,reach,arc);
            int before=contactsLanded;
            switch(current){
                case 12:{
                    bool old=pool.Live;
                    foreach(var f in field.foes){
                        bool atOld=old&&pool.Contains(f.Feet)&&Reachable(f,pool.at,1.6f);
                        bool atNew=Range(pos,f.Feet)<=1.6f&&Reachable(f,pos,1.6f);
                        if(!atNew&&!atOld)continue;
                        f.wet=4;
                        if(atOld)Hurt(f,12,4,22,12,0,origin:pool.at+Up*.23f);
                        if(atNew)Hurt(f,12,4,22,atOld?24:12,0,atOld?"夹雨":"");
                    }
                    if(old)fx.FieldBeat(Hero.id,pool.at,1.6f,0);
                    pool=Place(pos,4,1.6f);fx.FieldBeat(Hero.id,pos,1.6f,1);break;
                }
                case 13:{
                    var p=DrySegment(pos,pos+dir*Min(7,Range(castPoint,pos)));
                    slowClock=Place(p,4,2.75f);
                    RelayArea(p,2.75f,24,8);break;
                }
                case 14:{
                    decoy=Place(pos,2.5f,.7f);
                    if(target!=null)Hurt(target,14,4,27,12,0,"留影");
                    var q=DrySegment(pos,pos+side*1.8f);
                    carry=side*Max(0,Sqrt(76*Range(q,pos))-.32f);break;
                }
                case 15:
                    threadStart=Place(pos,1.6f,.28f);
                    Note("顺预览线再点战技，碰壁会缩短",1.5f);break;
                case 16:{
                    var p=DrySegment(pos,pos+dir*Min(7,Range(castPoint,pos)));
                    sentry=Place(p,4,1.5f,dir);sentryHit=false;
                    sound.Cue("shield");break;
                }
                case 17:
                    sealPaper.Stop();
                    foreach(var f in field.foes)f.letter=0;
                    if(placeSeal||target==null)sealPaper=Place(DrySegment(pos,castPoint),4,.7f);
                    else{
                        Hurt(target,17,4,24,10,0,"封缄");
                        if(target.active){target.letter=4;target.letterOrder=++markSerial;}
                    }
                    break;
                case 18:{
                    var q=DrySegment(pos,pos+side*4);
                    if(Range(q,pos)<.3f){Note("横轨遇阻",1);break;}
                    rail=Place(pos,4,.45f,q-pos);railUsed=railGift=false;
                    fx.StripBeat(Hero.id,pos,side,Range(q,pos),.45f,0);
                    foreach(var a in field.foes)if(SegmentDistance(pos,q,a.Feet)<=1.6f&&Reachable(a,pos,5.6f))
                        Hurt(a,18,4,26,15,a.elite?0:.7f,"换轨");
                    break;
                }
                case 19:
                    lamp=Place(pos,5,3);lampLife=24;lampSpent=false;
                    sound.Cue("shield");fx.FieldBeat(Hero.id,pos,3,0);break;
                case 20:
                    frostEdge=Place(pos,2.5f,4.5f,dir);canPivotFrost=true;
                    foreach(var f in field.foes)if(Reachable(f,pos,reach)&&InArc(pos,dir,f,arc)){
                        Hurt(f,20,4,30,18,0);
                        if(!f.active||f.boss||f.post)continue;
                        if(f.wet>0){
                            f.frost=(f.elite?.6f:1.2f)*(f.frostMemory>0?.5f:1);
                            f.frostMemory=4;f.wet=0;
                            if(f.mind==Mind.Tell){f.cool=.25f;f.Switch(Mind.Follow);}
                        }else f.chill=2;
                    }
                    frostCharged=before!=contactsLanded;break;
                case 21:
                    if(target!=null){
                        Hurt(target,21,4,38,24,0,"落钉");
                        if(target.active){target.nail=5;target.nailOrder=++markSerial;}
                    }
                    break;
                case 22:{
                    Vector3 p=target!=null?target.Feet:DrySegment(pos,pos+dir*reach);
                    if(target!=null)Hurt(target,22,4,26,12,0,"折角");
                    corner=Place(p,6,.55f,dir);break;
                }
                case 23:
                    curtain=Place(pos,.75f,1.3f,dir);
                    sound.Cue("shield");break;
                case 24:
                    if(target!=null){
                        float d=Max(0,Range(pos,target.Feet)-target.radius-.75f);
                        bool fixedEnd=target.post||target.elite||target.boss;
                        float pull=0;
                        Hurt(target,24,4,28,14,0,fixedEnd?"借锚":"收线");
                        if(fixedEnd&&target.active){
                            tetherEnd=DrySegment(pos,pos+dir*Min(4,d));
                            carry=dir*Max(0,Sqrt(76*Range(tetherEnd,pos))-.32f);
                            tetherActive=carry.sqrMagnitude>.1f;
                            if(tetherActive)pull=carry.magnitude/38;
                        }else if(target.active&&target.mind!=Mind.Strike){
                            if(target.mind==Mind.Tell){target.cool=.25f;target.Switch(Mind.Follow);}
                            target.drift=-dir*Max(0,Sqrt(52*Min(2.5f,d))-.22f);
                            pull=target.drift.magnitude/26;
                        }
                        var point=target.Heart-dir*(target.radius*.6f);
                        fx.Hook(target.root,point,pull,!fixedEnd);
                    }break;
            }
            if(contactsLanded!=before)Replenish(current,16);
        }
        void RelayArea(Vector3 point,float radius,float damage,float stagger)
        {
            foreach(var f in field.foes)
                if(Reachable(f,point,radius)&&Range(f.Feet,point)<=radius)
                    Hurt(f,current,4,damage,stagger,0,origin:point+Up*.35f);
            fx.FieldBeat(Hero.id,point,radius,0);
        }
    }
}
