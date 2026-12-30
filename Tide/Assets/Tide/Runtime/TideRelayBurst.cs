using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        void RelayBurst()
        {
            var origin=pos;
            var axis=castAxis;
            if(current==16){origin=sentry.at;axis=sentry.axis;}
            if(current==19)origin=lamp.at;
            if(current==13||current==23)origin=DrySegment(pos,castPoint);
            int beats=current switch {12 or 13=>4,22 or 24=>2,_=>3};
            var w=new Wave{
                serial=++waveSerial,who=current,code=5,axis=axis,center=origin,
                count=beats,interval=current==12?.7f:.4f,
                side=Vector3.Dot(Vector3.Cross(Up,axis),wish)<0?-1:1
            };
            PulseRelay(w);
            if(w.count>0)waves.Add(w);
        }
        void PulseRelay(Wave w)
        {
            int i=w.beat++;
            w.count--;
            w.rest+=w.who==20&&i==0?.90f:w.interval;
            string id=roster.cards[w.who].id;
            var center=w.center;
            var axis=w.axis;
            var side=Vector3.Cross(Up,axis);
            float amount=0,stagger=0,radius=0,length=0,width=0,arc=0;
            int cap=3;
            switch(w.who){
                case 12:
                    center=pos;radius=3.5f;amount=16;stagger=5;cap=4;break;
                case 13:
                    center+=Ahead(Heading(axis)+i*90)*1.1f;radius=2.15f;amount=24;stagger=9;
                    if(i==3)slowClock=Place(center,2,1.85f);break;
                case 14:
                    if(i<2){center+=side*(i==0?-.7f:.7f);width=1.65f;length=4.2f;amount=25;stagger=8;}
                    else{width=1.18f;length=5.6f;amount=38;stagger=16;}break;
                case 15:
                    center+=axis*1.5f+side*(i-1)*1.25f;radius=1.64f;amount=21;stagger=9;cap=2;
                    if(i==0){
                        var p=DrySegment(w.center,w.center+axis*1.2f);
                        var a=DrySegment(p,p-side*2);var b=DrySegment(p,p+side*2);
                        if(Range(a,b)>.5f){threadStart.Stop();thread=Place(a,5,0,b-a);threadSkill=false;}
                    }
                    break;
                case 16:
                    radius=8;arc=2.3f;amount=28;stagger=11;break;
                case 17:
                    axis=Ahead(Heading(axis)+(i-1)*22);length=10;width=1.17f;amount=24;stagger=8;cap=2;break;
                case 18:
                    center+=side*(i==0?0:i==1?-1.45f:1.45f);
                    length=10;width=1.05f;amount=31;stagger=13;cap=2;break;
                case 19:
                    if(i==0)foreach(int k in book.party)if(hp[k]>0)Heal(k,12);
                    radius=3+i;amount=12;stagger=6;break;
                case 20:
                    if(i==0){
                        wingGuard=Place(pos,.9f,1,axis);sound.Cue("shield");return;
                    }
                    if(i==1){radius=5;arc=2.1f;amount=30;stagger=15;}
                    else{
                        radius=4.2f;amount=42;stagger=20;
                        frostEdge=Place(center,2.5f,4.2f,axis);canPivotFrost=true;frostCharged=true;
                    }
                    break;
                case 21:
                    length=4.4f+i*2;width=2.25f;amount=20;stagger=14;cap=2;break;
                case 22:
                    length=12;width=i==0?2.15f:1.27f;
                    amount=i==0?30:42;stagger=i==0?10:18;cap=2;break;
                case 23:
                    center+=side*(i-1)*1.65f;radius=2.05f;amount=28;stagger=10;cap=2;break;
                case 24:
                    length=10;width=1.91f;amount=32;stagger=12;
                    if(i==1)axis=Ahead(Heading(axis)+w.side*14);break;
            }
            if(length>0)fx.StripBeat(id,center,axis,length,width,i);
            else if(arc>0)fx.FanBeat(id,center,axis,radius,arc);
            else fx.FieldBeat(id,center,radius,i);
            int count=0;
            bool priority=w.who==16&&i==2;
            for(int pass=0;pass<=(priority?1:0);pass++){
                for(int n=0;n<field.foes.Count;n++){
                    var a=field.foes[n];
                    if(!a.active||!w.CanHit(a)||w.CountAt(n)>=cap)continue;
                    if(priority&&((!a.boss&&!a.elite&&w.CountAt(n)==0)!=(pass==0)))continue;
                    var offset=Flat(a.Feet-center);
                    float ahead=Vector3.Dot(axis,offset),across=Abs(Vector3.Cross(axis,offset).y);
                    if(length>0){
                        if(ahead<-.35f||ahead>length+a.radius||across>width+a.radius||
                           !Reachable(a,center,length+width))continue;
                    }else if(!Reachable(a,center,radius)||arc>0&&!InArc(center,axis,a,arc))continue;
                    bool core=w.who==21&&across<.92f;
                    float push=w.who==24&&i==1&&!a.elite?.85f:0;
                    Hurt(a,w.who,5,core?54:amount,core?34:stagger,push,
                        core?"震心":"",center+Up*.54f,w,direct:false);
                    w.Register(n);count++;
                    if(w.who==17&&i==0&&count==1&&a.active){a.letter=4;a.letterOrder=++markSerial;}
                    if(w.who==16&&count>=3)break;
                }
                if(count>=3)break;
            }
            if(w.who==12&&count>0&&w.heals<2){Heal(current,6);w.heals++;}
        }
    }
}
