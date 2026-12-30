using UnityEngine;
using static UnityEngine.Mathf;
namespace Milk.Tide
{
    // A second sight line for tall companions and side-on views.  It reads
    // the interactable's live angle. It has no clock or catch rule of its own.
    public sealed partial class TideGame
    {
        void WorkshopDial()
        {
            if(raceOn||InBattle||field.cast.Riding||goName.Length==0)return;
            float value,lo,hi;bool live;
            string hint;
            if(Zone==1&&Area.press!=null&&Area.press.driving&&CloudStop()==0){
                var p=Area.press;
                live=p.InBand;
                value=(p.pressure+128)/256;lo=.25f;hi=.6875f;
                hint=live?"现在停机":p.Crossed?"错过绿格，等待复位":"指针移入绿格时停机";
            }else if(Zone==0&&Frost!=null&&Frost.phase>0&&FrostStop()==4){
                var s=Frost;
                live=s.Aligned;
                value=s.Pointer;lo=.4125f;hi=.5875f;
                hint=(s.streak==0?"第一颗星":s.streak==1?"第二颗星":"最后一颗星")
                    +(live?"  ·  现在对星":"  ·  等指针进入金环");
            }else return;
            float x=W*.5f,y=50;
            var place=Mid(x,y,318,69);
            var ink=Zone==1?Aqua:Honey;
            ColorRect(place,Dark(.84f),21);
            Center(x,y-13,hint,18,live?ink:Milk);
            float left=x-136;
            ColorRect(Box(left,y+9,272,9),Alpha(Milk,.23f),4.5f);
            ColorRect(Box(left+272*lo,y+9,272*(hi-lo),9),ink,4.5f);
            for(int i=0;i<2;i++)
                ColorRect(Mid(left+(i==0?lo:hi)*272,y+13,2,15),ink,1);
            ColorRect(Mid(left+value*272,y+13,9,26),Night,4);
            ColorRect(Mid(left+value*272,y+13,5,22),Milk,2.5f);
        }
    }
}