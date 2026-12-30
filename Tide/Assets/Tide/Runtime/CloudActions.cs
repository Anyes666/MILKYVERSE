using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        bool OnWorkshopTour=>field!=null&&Inside&&!TrialActive&&!raceOn&&!InBattle&&
            !field.cast.Riding&&!drill&&(Zone==1||Zone==3);
        int CloudStop()
        {
            if(!OnWorkshopTour||!grounded||nearFoe!=null)return -1;
            if(Zone==3)return Area.keel!=null&&(pos-KeelGauge.At).sqrMagnitude<1.13f*1.13f?4:-1;
            if(Area.press==null||pos.z<75.21f||pos.x< -20||pos.x> -7)return -1;
            for(int i=0;i<WindPress.Spots.Length;i++){
                var delta=WindPress.Spots[i]-pos;
                float range=i==0?1.5f:i==1?1.37f:i==2?1.43f:1.25f;
                if(delta.sqrMagnitude<=range*range&&Abs(delta.y)<.69f)return i;
            }
            return -1;
        }
        string CloudVerb()
        {
            int i=CloudStop();
            if(i<0)return null;
            if(i==4)return Area.keel.effect>0?"压力正往上走":"转动手轮";
            var c=Area.press;
            if(i==0){
                if(!c.driving)return c.primed?"再压一张纸":"启动压机";
                return c.InBand?"停在绿格内":c.Crossed?"过了 · 停机":"等绿格 · 停机";
            }
            if(i==1)return c.stars?"收起垂星":"点亮垂星";
            return i==2?"转一转沙盘":"看花间的塔";
        }
        void CloudStep(float dt)
        {
            if(Zone==3){Area.keel?.Tick(dt,Low);return;}
            var c=Area.press;
            if(c==null||!c.Active)return;
            bool moving=c.driving;
            bool reached=c.Advance(dt,Low);
            if(moving&&CloudStop()==0){
                if(reached)sound.Cue("discover");
                if(!c.driving)Note("指针到底了。再启动一次，听到声音就停。",3.2f);
            }
        }
        bool CloudUse()
        {
            int i=CloudStop();
            if(i<0)return false;
            if(i==4){
                var k=Area.keel;
                if(!k.Turn())return true;
                yaw=Heading(KeelGauge.Valve-pos);
                Emote("Offer",.87f);
                sound.Cue("gadget");
                Note(k.stage==1?"一格。沿着手轮上方的管子，能看见光点往舱顶走。":
                    k.stage==2?"两格。光点停在两只吊爪之间。":"手轮回到起点了。",3.7f);
                return true;
            }
            var c=Area.press;
            if(i==0){
                yaw=Heading(WindPress.Gauge-pos);
                Emote("Offer",.68f);sound.Cue("gadget");
                if(!c.driving){
                    c.StartPress();Note("看表针，移入绿格后再按一次。",1.89f);
                }else if(c.Catch()){
                    field.beacon.Pulse(WindPress.Gauge,Aqua,.44f);
                    sound.Cue("heal");Note("压好了。顺着廊灯，去看看石龛里垂下来的星星。",3.5f);
                }else Note(c.Crossed?"迟了一点。下一次听到声音就停。":"收得太早了，等指针靠近正上方。",2.76f);
            }else if(i==1){
                yaw=Heading(WindPress.Wind-pos);Emote("Offer",.94f);
                c.Stars();sound.Cue(c.stars?"discover":"gadget");
                Note(c.stars?"五颗小星贴着帷幕亮起来了。":"帷幕里只剩下两点烛光。",2.6f);
            }else if(i==2){
                yaw=Heading(WindPress.Model-pos);Emote("Offer",.95f);
                c.Turn();sound.Cue("gadget");
                Note(c.face==0?"从花坡一直望到远山。":c.face==1?"换一面看，湖湾绕到了前头。":
                     c.face==2?"从雪峰这边看，两岸的高低差得很远。":"再转一次，就能看到最初的花坡。",2.66f);
            }else{
                yaw=Heading(WindPress.Look-pos);
                if(!reduced){lookoutAngle=yaw;cameraIdle=1;lookoutTime=1.22f;}
                sound.Cue("wind");Note("两枝花中间，就是望云台的塔。",2.65f);
            }
            return true;
        }
        void CloudTags()
        {
            if(!OnWorkshopTour)return;
            int selected=CloudStop();
            if(Zone==3){
                if(Area.keel!=null&&Range(KeelGauge.At,pos)<4.6f)
                    Tag(KeelGauge.Valve+Up*.82f,KeelGauge.Name,selected==4?Honey:Milk,15,"flag");
                return;
            }
            if(Area.press==null||pos.z<67)return;
            for(int i=0;i<WindPress.Spots.Length;i++){
                var p=WindPress.Spots[i];
                if((pos-p).sqrMagnitude>(i==0?81:45))continue;
                var name=WindPress.Labels[i];
                if(i==0&&Area.press.driving&&selected==0)name=Area.press.InBand?"现在停机":"看表针";
                if(i==0)p=WindPress.Gauge+Up*.86f;
                else if(i==1)p=WindPress.Wind-Up*.94f;
                else if(i==2)p=WindPress.Model+Up*2.13f;
                else p+=Up*1.38f;
                Tag(p,name,selected==i?Honey:Milk,15,"flag");
            }
        }
    }
}