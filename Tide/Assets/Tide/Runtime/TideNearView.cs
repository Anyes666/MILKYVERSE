using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        float nearFocus,nearHeight,nearFov;

        bool HandPoint(out Vector3 look)
        {
            look=Vector3.zero;
            if(Zone==0){
                int i=MarketStop();
                if(i==0)look=HillMarket.Mouth;
                else if(i==1)look=HillMarket.Album;
                else if(i>=5)look=CottageFocus(i);
                else{
                    i=FrostStop();
                    if(i<0)return false;
                    look=FrostLanding.Look[i];
                }
                return true;
            }
            if(Zone==2){
                int i=RoseStop();
                if(i>=0){look=RoseDistrict.Aim[i];return true;}
                int k=PetalStop();
                if(k==3){look=CityPetals.At[k]+Vector3.forward*1.95f+Up*1.47f;return true;}
                if(k==5){look=CityPetals.At[k]+Vector3.right*1.6f+Up*.86f;return true;}
            }
            return false;
        }
        // The orbit, movement axes and the user's pitch/zoom stay independent of
        // the final shoulder correction. Only the drawn view can move.
        void InspectAtHand(ref Vector3 eye,ref Quaternion rotation,float dt,float pitch)
        {
            nearFov=0;
            if(page!=Page.Play||field==null||TrialActive||vaulting||gliding||HearthOpen||
               field.cast.Riding||InBattle||locked!=null||raceOn||duelView>.04f){
                nearFocus=nearHeight=0;return;
            }
            bool near=Zone==0?(HillMarket.Here(pos)||FrostLanding.Here(pos)):
                Zone==2?(pos.z< -22||pos.x>40||pos.z>49&&pos.z<69&&pos.x>4&&pos.x<20):Zone==1;
            if((!near||boom>=3.55f)&&nearHeight<.001f&&nearFocus<.001f)return;
            float allow=near?SmoothStep(0,1,InverseLerp(1.35f,2.24f,cameraZoom))*InverseLerp(59,31,Abs(pitch)):0;
            float tight=SmoothStep(0,1,InverseLerp(2.34f,.60f,boom));
            Vector3 forward=Flat(rotation*Vector3.forward).normalized;
            Vector3 right=Vector3.Cross(Up,forward);
            float facing=0;
            if(allow>0&&boom<3.55f&&HandPoint(out Vector3 point)){
                Vector3 offset=Flat(point-pivot.position);
                facing=SmoothStep(0,1,InverseLerp(.58f,.935f,Vector3.Dot(forward,offset.normalized)))*
                    InverseLerp(3.55f,2.06f,boom)*InverseLerp(3.55f,2.46f,offset.magnitude);
            }
            float response=Ease(13.5f,dt);
            nearFocus=Lerp(nearFocus,facing*allow,response);
            nearHeight=Lerp(nearHeight,Max(tight,facing*.71f)*allow,response);
            if(nearHeight+nearFocus<.002f)return;
            float weight=Max(nearFocus,nearHeight);
            const float r=.147f;
            const int mask=Walkable|Walls;
            Vector3 chest=pivot.position+Up*1.16f;
            Vector3 goal=eye+Up*(nearHeight*1.312f+nearFocus*.30f)+right*(.493f*nearHeight+.636f*nearFocus);
            Vector3 delta=goal-chest;
            float len=delta.magnitude;
            if(len<.08f)return;
            var ray=delta/len;
            if(Physics.SphereCast(chest,r,ray,out var stop,len+.04f,mask,QueryTriggerInteraction.Ignore)){
                if(stop.distance<.21f)return;
                goal=chest+ray*(stop.distance-.036f);
            }
            if(Physics.CheckSphere(goal,.11f,mask,QueryTriggerInteraction.Ignore))return;
            Vector3 framed=Vector3.Lerp(focus,chest,weight)+forward*(.61f*nearHeight+.36f*nearFocus)+
                right*(.09f*nearHeight+.13f*nearFocus)+Up*(.08f*nearFocus-.16f*nearHeight);
            if((framed-goal).sqrMagnitude<.08f)return;
            eye=goal;
            rotation=Quaternion.Slerp(rotation,Quaternion.LookRotation(framed-eye,Up),SmoothStep(0,1,weight*1.81f));
            nearFov=nearHeight*12.7f+nearFocus*3.8f;
        }
    }
}