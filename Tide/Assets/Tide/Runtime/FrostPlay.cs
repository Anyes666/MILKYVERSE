using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    internal sealed partial class FrostLanding
    {
        internal static readonly string[] Names={"雪栈汽阀","绿窗车厢","系灯雪杉","红木圆席","雪栈书房","格窗画室","石窟暖炉","月弧客舍","蓝窗小阁"};
        internal static readonly Vector3[] At={
            G(-13.86f,537.52f),Cab+P(0,.057f,.27f),Pine-P(0,0,3.05f),
            Maple+P(-1.48f,.02f,0),Cedar+P(-2.81f,.025f,-.91f),
            Canvas+P(-3.55f,.014f,1.63f),Stone+P(2.75f,.045f,3.45f),
            Crescent+P(-1.05f,.024f,2.04f),Canvas+P(3.75f,.014f,-.37f)};
        internal static readonly Vector3[] Look={
            Engine+P(.14f,1.86f,1.807f),Cab+P(0,1.24f,1.924f),Pine+P(0,2.52f,-2.066f),
            Maple+P(-2.986f,.859f,-.403f),Cedar+P(-4.28f,1.48f,.12f),Canvas+P(-3.55f,2.48f,3.39f),
            Stone+P(2.75f,1.61f,4.90f),Crescent+P(-1.05f,1.22f,2.87f),Canvas+P(4.96f,3.011f,4.11f)};
        internal static readonly Vector3[][] Spurs={
            new[]{G(-47,540),At[7]},
            new[]{G(-32,558.5f),Stone,Stone+P(0,0,3.45f),At[6]},
            new[]{G(-16.75f,540),G(-16.75f,558.5f),At[5]},
            new[]{G(-9.25f,540),G(-9.25f,558.5f),At[8],At[5]},
            new[]{G(0,540),G(0,558.5f)},
            new[]{G(-21,540),At[2]},
            new[]{G(18,540),Cedar,At[4]},
            new[]{G(-41,540),G(-41,534.18f),At[1],G(-29,534.18f),G(-29,540)}
        };
        internal int phase,streak,pressed;
        internal bool bright,repeat;
        int color;
        float angle,clock,steamTime;
        readonly float[] ages=new float[At.Length];
        internal bool FieldOn=>phase!=0||steamTime>0;
        internal bool Aligned=>phase!=0&&Abs(DeltaAngle(angle,0))<31.5f;
        internal int Signal=>color;
        internal float Pointer=>Repeat(angle+180,360)/360;
        internal void Reset()
        {
            phase=streak=pressed=0;color=-1;
            angle=145;clock=steamTime=0;bright=repeat=false;
            for(int i=0;i<At.Length;i++)ages[i]=0;
            UpdateProps(false);
        }
        internal void Step(float dt,bool calm)
        {
            clock+=dt;
            steamTime=Max(0,steamTime-dt);
            if(phase!=0){
                // Keep the hand and the accepted sector on the same fixed step.
                // Calm mode removes the flourish, never a cue or the timing window.
                angle=Repeat(angle+(91+phase*15)*dt,360);
            }
            for(int i=0;i<ages.Length;i++)ages[i]=Max(0,ages[i]-dt);
            UpdateProps(calm);
        }
        internal bool Busy(int i)=>ages[i]>(i==0?2.24f:i==4?.412f:.693f);
        internal string Verb(int i)
        {
            if(i==4)return phase==0?(repeat?"再对一次星":"转动星球仪"):Aligned?"现在对星":"等金星入环";
            if(i==0)return steamTime>0?"再放一阵蒸汽":"拧开汽阀";
            if(i==2)return bright?"放下灯串":"升起灯串";
            return Verbs[i];
        }
        static readonly string[] Verbs={"拧开汽阀","拨动车铃","升起灯串","转动果盘","转动星球仪",
            "给画添一笔","把烛火拨亮","温一盏茶","转动帆船摆件"};
        internal string Use(int i,bool calm)
        {
            if(Busy(i))return "";
            pressed|=1<<i;
            ages[i]=i==0?2.61f:i==4?.69f:1.07f;
            switch(i){
                case 0:steamTime=2.61f;return "白汽越过车顶。车厢两头都开着门。";
                case 1:return "车铃轻轻晃了两下，长窗外就是雪杉。";
                case 2:bright=!bright;return bright?"灯串绕上了树梢。移几步，就能在星尖和车头之间看见湖。":"灯串落回了枝头。";
                case 3:return "果盘转过半圈，把最甜的一瓣送到对面。";
                case 4:
                    if(phase==0){
                        phase=1;streak=0;angle=143;
                        return "等金星转进铜环再按一次。连续对准三次，点亮星球仪。";
                    }
                    if(!Aligned){
                        phase=1;streak=0;angle=143;
                        return "星星还没进环。看上面的指针，等它转到正中。";
                    }
                    if(++streak==3){
                        phase=0;repeat=true;angle=0;
                        return "三颗星排成一线。星球仪亮了，再碰它就能重来。";
                    }
                    phase++;angle=161;
                    return streak==1?"第一颗星就位了。再等一次。":"第二颗。最后一圈稍快。";
                case 5:
                    color=(color+1)%3;
                    return color==0?"添上晚霞的金色。":color==1?"星光换成了湖蓝。":"最后一笔落在珊瑚红里。";
                case 6:return "烛光照进帷帐。回身穿过石拱就是暖炉。";
                case 7:return "茶盏里腾起一缕热气。";
                default:return "书架上的小船摆了两下，帆影掠过蓝窗。";
            }
        }
    }

    public sealed partial class TideGame
    {
        FrostLanding Frost=>field!=null&&Zone==0?Area.frost:null;
        int FrostStop()
        {
            if(Frost==null||pos.z<197||!grounded||InBattle||field.cast.Riding||AtOriginal)return -1;
            for(int i=0;i<FrostLanding.At.Length;i++){
                var d=pos-FrostLanding.At[i];
                float r=i==1?1.48f:i==4?1.53f:1.72f;
                if(d.sqrMagnitude<=r*r&&Abs(d.y)<.64f)return i;
            }
            return -1;
        }
        string FrostVerb()
        {
            int i=FrostStop();
            return i<0?null:Frost.Verb(i);
        }
        bool FrostUse()
        {
            int i=FrostStop();
            if(i<0)return false;
            var m=Frost;
            var answer=m.Use(i,Low);
            if(answer.Length==0)return true;
            if(i==4)sound.Cue(m.streak>0?"discover":"gadget");
            else if(i==0)sound.Latch(1874,.78f);
            else if(i==1||i==2)sound.Latch(1874,i==1?1.16f:1.03f);
            else sound.Cue(i==5?"discover":"gadget");
            Emote("Offer",.59f);
            Note(answer,i==4?2.79f:2.23f);
            return true;
        }
        void FrostTick(float dt)
        {
            var m=Frost;
            if(m==null)return;
            if(!grounded&&lastSafe.y>-17&&FrostLanding.Here(lastSafe)&&pos.y<lastSafe.y-1.41f&&
                FrostLanding.Surface(lastSafe.x-HomeValley.Offset.x,lastSafe.z-HomeValley.Offset.z)>=27){
                Recover(false);return;
            }
            if((pos.z>188&&pos.x< -378)||m.FieldOn)m.Step(dt,Low);
        }
        void FrostTags()
        {
            var m=Frost;
            if(m==null||pos.z<199)return;
            int selected=FrostStop();
            for(int i=0;i<FrostLanding.At.Length;i++){
                if((pos-FrostLanding.At[i]).sqrMagnitude>81)continue;
                string title=i==4&&m.phase>0?m.Verb(i)+"  "+m.streak+"/3":FrostLanding.Names[i];
                Tag(FrostLanding.Look[i]+Up*(i==4?1.54f:1.16f),title,selected==i?Honey:Milk,16,"flag");
            }
        }
    }
}