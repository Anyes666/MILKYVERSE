using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        static bool MarketBounds(Vector3 p)=>
            p.y>-.75f&&(HillMarket.Here(p)||p.z< -38&&p.z>=-59&&p.x> -29.7f&&p.x<8.3f);
        static float MarketFloor(Vector3 p,Vector3 prior)
        {
            if(!HillMarket.Here(prior))return -.74f;
            if(p.z<=-72)return HillMarket.Rise(p.x);
            if(p.x>=2.16f&&p.x<=7.9f&&p.z<=-45.205f)
                return HillMarket.East*InverseLerp(-45.205f,-72,p.z);
            if(p.x> -21&&p.x< -15&&p.z<=-58.2f)
                return Lerp(.806f,HillMarket.West,InverseLerp(-58.2f,-72,p.z));
            return -.41f;
        }
        static bool PetalBounds(Vector3 p)=>
            p.z< -20.23f&&p.z> -83.5f&&p.y>=6.66f&&p.x>=-27.4f&&p.x<=42.46f||
            p.y>6.7f&&p.x>=35&&p.x<58&&p.z>2&&p.z<37||
            p.y>-.25f&&p.y<2.2f&&p.x>=4&&p.x<19&&p.z>=48&&p.z<65;
        bool DeflectFromLip(ref Vector3 p)
        {
            // Stay on the approach side and keep descending. Only nudge
            // outward when the sole brushes a corner on this frame.
            var towards=Flat(lastSafe-p).normalized;
            if(towards.sqrMagnitude<.01f)return false;
            for(int j=1;j<=5;j++)for(int k=0;k<3;k++){
                var d=k==0?towards:Quaternion.Euler(0,k==1?-42:42,0)*towards;
                var test=p+d*(.065f*j);
                if(Occupied(test))continue;
                if(grounded){
                    if(!Ground(test,.21f,.23f,out test.y)||Occupied(test))continue;
                }
                p=test;return true;
            }
            return false;
        }
    }
}
