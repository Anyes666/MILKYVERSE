using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        // The optional bell route starts off the station footprint. It only
        // sets the existing guide and returns stamina at physical waypoints.
        // No event, dispatch, achievement or new inventory is granted.
        int soundedBells;
        bool NearMailBell=>ridge!=null&&field!=null&&Zone==0&&!InBattle&&!raceOn&&
            grounded&&!field.cast.Riding&&!AtOriginal&&(pos-ridge.callBell).sqrMagnitude<2.31f*2.31f;
        bool BellTrack=>tracked&&ridge.mailStop!=null&&(mark-ridge.mailStop.Point).sqrMagnitude<.01f;

        bool StartBells()
        {
            if(!NearMailBell||ridge.mailStop==null)return false;
            soundedBells=0;
            SetPoint(ridge.mailStop.Point,SiteName(ridge.mailStop));
            autoRun=true;guideReady=false;runFuel=100;
            sound.Cue("discover");field.beacon.Pulse(ridge.callBell+Up*1.6f,Honey,.64f);
            Note("沿风铃去碎云街。经过铃下能歇脚，推方向就能停下。",4);
            return true;
        }
        void RingBells()
        {
            if(!BellTrack){soundedBells=0;return;}
            if(!grounded||InBattle||raceOn||pos.x< -418||pos.x> -372)return;
            for(int i=0;i<ridge.bells.Length;i++){
                var p=ridge.bells[i];
                if(p==Vector3.zero||(soundedBells&(1<<i))!=0||(p-pos).sqrMagnitude>5.6f*5.6f)continue;
                soundedBells|=1<<i;runFuel=100;rush=3.7f;
                sound.Cue("gadget");field.beacon.Pulse(p+Up*1.65f,Honey,.75f);
                if(i==3||i==8||i==12||i==14)
                    Note(i==3?"铃声过了山脊。前面是下坡。":i==8?"风铃转向了，继续往南。":
                        i==12?"越过这片低地，就能看见街灯。":"最后一串风铃。前面是碎云街。",2.6f);
            }
        }

        sealed partial class Ridge
        {
            public HomeValley.Address mailStop;
            public Vector3 callBell;
            public readonly Vector3[] bells=new Vector3[15];
            void Bell(Vector3 foot,int index,bool first)
            {
                bool red=first||index%3==0;
                float h=first?3.17f:2.46f;
                var arm=foot+Y(h-.36f);
                var color=red?Vermilion:Teal;
                art.Rod(foot-Y(.34f),foot+Y(.27f),.27f,.20f,Shade,8);
                art.Rod(foot+Y(.19f),foot+Y(h),.082f,.06f,Oak);
                art.Block(foot+Y(h*.5f),P(.32f,h,.32f));
                art.Rod(foot+Y(.21f),foot+Y(.31f),.149f,.121f,Gold);
                art.Joinery(arm,P(1.31f,.11f,.13f),.027f,Oak,I);
                for(int s=-1;s<=1;s+=2){
                    var hook=arm+X*s*.53f;
                    var clapper=hook-Y(.23f+(s==1?.16f:0));
                    art.Rod(hook,clapper,.017f,.017f,Pine,5);
                    art.Rod(clapper,clapper-Y(.17f),.065f,.133f,color);
                    art.Rod(clapper-Y(.16f),clapper-Y(.21f),.133f,.154f,Gold);
                    art.Ball(clapper-Y(.22f),P(.05f,.07f,.05f),Cream);
                    var top=clapper-Y(.26f);
                    art.Sail(top-X*.07f,top+X*.07f,top+P(.075f,-.32f,-.06f),top+P(-.075f,-.32f,-.06f),
                        s>0?Cream:color,0,0,.134f,.134f);
                }
                if(first){
                    Beacon(art,foot+Y(h),true);
                    art.Joinery(foot+Y(1.27f),P(1.14f,.44f,.12f),.052f,Teal,I);
                    art.Block(foot+Y(1.27f),P(1.14f,.44f,.12f));
                    for(int s=-1;s<=1;s+=2)
                        art.Beam(foot+P(.44f*s,1.36f,.082f),foot+P(0,1.18f,.082f),.056f,.056f,Cream);
                }else art.Ball(foot+Y(h),P(.101f,.148f,.101f),Torch,6);
                art.Grass(foot,.45f,6,Leaf,42+index);
            }
            void Bells()
            {
                foreach(var address in area.valley.data.sites)
                    if(address.kind=="story"&&address.number==45){mailStop=address;break;}
                callBell=HomeValley.Point(90.39f,532.43f);
                if(Ground(callBell,1.3f,1.6f,out float top))callBell.y=top;
                Bell(callBell,-1,true);
                // Surveyed against the legacy atlas. A post sits on the
                // shoulder, never on a station or on the tracked centreline.
                for(int i=0;i<bells.Length;i++){
                    float x=i==0?104:i==9?115:116;
                    float z=499-39*i+(i>=3?1:0);
                    for(int j=0;j<6;j++){
                        float side=((i+j)%2==0?1:-1)*(2.69f+j/2*.59f);
                        var p=HomeValley.Point(x+side,z);
                        if(!Ground(p,1.2f,1.7f,out var height))continue;
                        p.y=height;
                        bool other=false;
                        foreach(var site in area.valley.data.sites)
                            if(Range(p,site.Point)<4.4f){other=true;break;}
                        if(other||!SafeEdge(p))continue;
                        bells[i]=p;
                        Bell(p,i,false);break;
                    }
                }
            }
        }
    }
}
