using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        const int WadeSlots=5;
        const float WadeLifetime=1.08f;
        static readonly int WadeBounds=Shader.PropertyToID("_TideWadeBounds");
        static readonly int WadeFoot=Shader.PropertyToID("_TideWadeFoot");
        static readonly int WadeWaves=Shader.PropertyToID("_TideWadeWaves");
        readonly Vector4[] wadeWaves=new Vector4[WadeSlots];
        readonly float[] wadeTime=new float[WadeSlots],wadePower=new float[WadeSlots];
        bool inShallows,wadeStep,wadeVisible,wadeRight;
        PoseProfile wadeProfile;
        bool wadeResting;
        Vector3 wadeRest;
        float wadeStride;
        int wadeNext;

        void ClearWade()
        {
            inShallows=wadeStep=wadeVisible=wadeResting=wadeRight=false;
            wadeStride=0;wadeNext=0;
            System.Array.Clear(wadeTime,0,WadeSlots);
            System.Array.Clear(wadeWaves,0,WadeSlots);
            Shader.SetGlobalVector(WadeBounds,Vector4.zero);
        }

        // Run once after the fixed-step motor. Pace measures horizontal distance
        // actually travelled, so pushing into a wall cannot keep making waves.
        void TickWade(float dt)
        {
            wadeStep=false;
            bool wet=inShallows;
            Vector3 p=pos-HomeValley.Offset;
            float depth=Zone==0&&grounded&&!vaulting&&!field.cast.Riding
                ? ValleyGround.WaterLevel(p)-p.y : float.NegativeInfinity;
            inShallows=depth>(wet?.004f:.018f);
            if(!inShallows&&!wadeVisible)return;
            float speed=Clamp01(pace/6.4f);
            if(inShallows){
                if(wadeResting&&pace<.01f&&p.Equals(wadeRest))return;
                // Half of the authored gait cycle per footfall. Keep short
                // gaits and very fast dodges below five splashes per second.
                if(wadeProfile==null||wadeProfile.id!=Hero.id)wadeProfile=PoseProfile.Find(Hero.id);
                int gear=pace<1.9f?0:pace<4.1f?1:2;
                float stride=Max(.5f*wadeProfile.steps[gear].length,.21f*pace);
                if(pace>.02f)wadeStride+=pace*dt/Max(.2f,stride);
                if((!wet&&(pace>.02f||landing>0))||wadeStride>=1){
                    wadeStride=wet?wadeStride-1:0;
                    wadeStep=true;
                    int slot=wadeNext;
                    wadeNext=(slot+1)%WadeSlots;
                    Vector3 step=p;
                    if(wadeProfile.id!="egg")step+=Ahead(yaw+90)*(wadeRight?.092f:-.092f);
                    wadeRight=!wadeRight;
                    wadeWaves[slot]=new Vector4(step.x,step.z,0,0);
                    wadeTime[slot]=WadeLifetime;
                    wadePower[slot]=wet?.68f+.38f*speed:1.04f;
                }
            }else wadeStride=0;
            // Keep arithmetic in local metres. Only water pixels in this small
            // box evaluate the contact and trailing wavefronts.
            bool waves=false;
            Vector2 low=new Vector2(p.x-1.8f,p.z-1.8f),high=low+Vector2.one*3.6f;
            for(int n=0;n<WadeSlots;n++){
                if(wadeTime[n]<=0)continue;
                wadeTime[n]=Max(0,wadeTime[n]-dt);
                float life=wadeTime[n]/WadeLifetime;
                ref Vector4 wave=ref wadeWaves[n];
                // Advect in the same direction as the original flow texture.
                wave.y-=.19f*dt;
                wave.z=.16f+(1-life)*(1.28f+.44f*life);
                wave.w=wadePower[n]*SmoothStep(0,1,life);
                var center=new Vector2(wave.x,wave.y);
                var radius=Vector2.one*(wave.z+.24f);
                low=Vector2.Min(low,center-radius);high=Vector2.Max(high,center+radius);
                waves|=life>0;
            }
            if(!inShallows&&!waves){ClearWade();return;}
            wadeResting=!waves&&pace<.01f;wadeRest=p;
            wadeVisible=true;
            Shader.SetGlobalVector(WadeBounds,new Vector4(low.x,low.y,high.x,high.y));
            Shader.SetGlobalVector(WadeFoot,new Vector4(p.x,p.z,inShallows?1:0,waves?speed:-1));
            Shader.SetGlobalVectorArray(WadeWaves,wadeWaves);
        }
    }
}
