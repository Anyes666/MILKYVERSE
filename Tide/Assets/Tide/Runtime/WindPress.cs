using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    internal sealed partial class WindPress
    {
        internal static Vector3 Gauge=>Mill+SunMillWalk.GaugeOffset-X*.035f;
        internal static Vector3 Wind=>Cove+P(.86f,2.91f,0);
        internal static Vector3 Look=>P(16,19.91f,75.6f);
        internal static readonly string[] Labels={"云纸压机","垂星石龛","微缩云谷","花下望塔"};
        internal static readonly Vector3[] Spots={
            P(-12.72f,Neck,77.05f),P(-16.30f,Top,85),P(-12.14f,Top,84.75f),P(-11.66f,Top,87.53f)};
        internal static readonly Vector3[] Walk={
            P(-17,10,66),P(-17,10,70),P(-14,10,72),P(-13.5f,Neck,74.01f),
            P(-13.5f,Neck,82),P(-13.5f,Top,85),P(-13.5f,Top,87.53f),Spots[3]};
        internal static readonly Vector3[] Side={Spots[1],P(-13.5f,Top,85),Spots[2]};
        internal static readonly Vector3[] Pipe={P(-13.5f,Neck,77.05f),Spots[0]};

        Transform Part(string id,Vector3 centre,System.Action<TideArt> draw)
        {
            var part=new GameObject(id);
            part.transform.SetParent(owner.root,false);
            part.transform.localPosition=centre;
            var pen=new TideArt(new TideLayout(owner.zone,part.transform),a);
            draw(pen);pen.Finish();
            return part.transform;
        }

        internal float charge,pressure;
        internal bool driving,primed,stars;
        internal int face;
        float fromAngle,toAngle,flourish;
        Transform dial,signals,pendants,relief;
        internal bool InBand=>pressure>=-64&&pressure<=48;
        internal bool Active=>driving||fromAngle!=toAngle||flourish>0;
        internal bool Crossed=>charge>0&&pressure>48;
        internal const float Period=2.72f;
        void Instruments()
        {
            dial=Part("Wind pressure",Gauge,k=>{
                k.Rod(-U(.047f),U(.171f),.02f,.009f,Cherry,8);
                k.Rod(-X*.042f,X*.041f,.031f,.034f,Brass,9);
                k.Rod(-X*.062f,-X*.041f,.019f,.019f,Dark,8);
            });
            signals=Part("Guide eyes",Gauge+U(.339f),k=>{
                k.Ball(Vector3.zero,P(.054f,.056f,.056f),Moss,8);
                k.Glow(-X*.05f,.333f,C("8affbbcb"));
                for(int i=0;i<4;i++){
                    for(int s=-1;s<=1;s+=2){
                        var p=P(-1.51f+s*1.43f,-1.788f,1.71f+1.029f*i);
                        k.Rod(p,p+U(.062f),.046f,.049f,Sun,6);
                        k.Glow(p+U(.049f),.18f,C("fff2ba8d"));
                    }
                }
            });
            pendants=Part("Five night lights",Wind,k=>{
                for(int j=-2;j<=2;j++){
                    var p=P(0,.806f,.495f*j);
                    var q=p-U(.672f+.182f*Cos(j*2.66f)-.115f*(j%2));
                    k.Rod(q,p,.008f,.009f,Brass,5);
                    k.Ball(q,P(.065f,.067f,.066f),Sun,7);
                    var p0=q-U(.118f);
                    for(int i=0;i<5;i++){
                        float t=PI*.4f*i;
                        var d=P(0,Cos(t),Sin(t));
                        var w=Vector3.Cross(X,d);
                        var end=p0+d*.158f;
                        k.Tri(p0-w*.054f,p0+w*.054f,end,Sun);
                        k.Tri(p0+w*.054f,p0-w*.054f,end,Brass);
                        k.Rod(p0,p0+d*.132f,.024f,.004f,Brass,5);
                    }
                    k.Glow(p0,.377f,C("ffde94d3"));
                }
            });
            relief=Part("Lakes and snowline",Model+U(.823f),LakeRelief.Model);
            Reset();
        }
        internal void Reset()
        {
            charge=fromAngle=toAngle=flourish=0;
            face=0;driving=primed=stars=false;pressure=-128;
            dial.localRotation=Quaternion.Euler(pressure,0,0);
            signals.gameObject.SetActive(false);
            pendants.gameObject.SetActive(false);
            pendants.localRotation=Quaternion.identity;
            relief.localRotation=Quaternion.identity;
        }
        internal void StartPress()
        {
            charge=0;pressure=-128;primed=false;
            signals.gameObject.SetActive(false);driving=true;
        }
        internal bool Catch()
        {
            driving=false;primed=InBand;
            signals.gameObject.SetActive(primed);return primed;
        }
        internal void Stars()
        {
            stars=!stars;pendants.gameObject.SetActive(stars);flourish=stars?2.08f:0;
            pendants.localRotation=Quaternion.identity;
        }
        internal void Turn()
        {
            if(toAngle!=fromAngle)return;
            face=(face+1)%4;toAngle+=90;
        }
        internal bool Advance(float dt,bool calm)
        {
            bool strike=false;
            if(driving){
                bool green=InBand;
                charge+=dt;
                float phase=Clamp01(charge/Period);
                pressure=256*phase-128;
                strike=InBand&&!green;
                dial.localRotation=Quaternion.Euler(pressure,0,0);
                if(phase>=1)driving=false;
            }
            if(fromAngle!=toAngle){
                fromAngle=calm?toAngle:MoveTowards(fromAngle,toAngle,dt*91);
                relief.localRotation=Quaternion.Euler(0,fromAngle,0);
                if(fromAngle>=360&&fromAngle==toAngle)fromAngle=toAngle=0;
            }
            if(flourish>0){
                flourish=calm?0:Max(0,flourish-dt);
                pendants.localRotation=Quaternion.Euler(0,4.73f*flourish*Sin((2.08f-flourish)*5.27f),0);
            }
            return strike;
        }
    }

    internal sealed class KeelGauge
    {
        static Vector3 P(float x,float y,float z)=>new Vector3(x,y,z);
        internal static readonly Vector3 At=P(39.45f,2.379f,32.88f),Valve=P(39.17f,3.73f,34.405f),
            Scanner=P(39.23f,5.94f,33.30f);
        internal const string Name="舱侧手轮";
        internal static readonly Vector3[] Walk={P(35,2.35f,31),P(37.81f,2.379f,31),P(40.26f,2.379f,31),At};
        readonly Transform wheel,glint;
        internal float effect;
        internal int stage;
        internal Vector3 Trace=>glint.localPosition;
        internal KeelGauge(TideLayout w,TideArt a)
        {
            Transform Part(string id,Vector3 p,System.Action<TideArt> draw){
                var go=new GameObject(id);
                go.transform.SetParent(w.root,false);go.transform.localPosition=p;
                var local=new TideArt(new TideLayout(w.zone,go.transform),a);
                draw(local);local.Finish();return go.transform;
            }
            wheel=Part("Flow control",Valve,k=>{
                KeelWalk.Valve(k,Vector3.zero);
                k.Ball(P(0,.207f,-.047f),P(.034f,.041f,.022f),C("f8c65a"),6);
            });
            glint=Part("Pressure line",Valve,k=>{
                var tone=C("b0fbd9");
                k.Glow(Vector3.zero,.362f,C("9cffeec6"));
                k.Rod(P(0,-.056f,0),P(0,.056f,0),.058f,.059f,tone,9);
                k.TrialHoop(Vector3.zero,P(.141f,0,0),P(0,0,.141f),.013f,tone,14);
            });
            Reset();
        }
        internal void Reset()
        {
            effect=stage=0;glint.gameObject.SetActive(false);
            wheel.localRotation=Quaternion.identity;
        }
        internal bool Turn()
        {
            if(effect>0)return false;
            stage=(stage+1)%3;effect=2.38f;
            glint.localPosition=Valve+P(0,0,-.108f);glint.gameObject.SetActive(true);return true;
        }
        internal void Tick(float dt,bool calm)
        {
            if(effect<=0)return;
            effect=Max(0,effect-dt);
            float t=Clamp01((2.38f-effect)/.89f);
            wheel.localRotation=Quaternion.Euler(0,0,-120*(stage-1+SmoothStep(0,1,calm?1:t)));
            float p=1-effect/2.38f;
            var start=Valve+P(0,0,-.137f);
            var target=Scanner+P(0,-.289f,0);
            var q=Vector3.Lerp(start,target,SmoothStep(0,1,p));
            glint.localPosition=q+P(.17f*Sin(2*PI*p),0,-.17f*Sin(p*PI));
            if(effect<=0)glint.gameObject.SetActive(false);
        }
    }
}