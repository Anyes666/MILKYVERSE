using UnityEngine;

namespace Milk.Tide
{
    public sealed class PierGardenRotor : MonoBehaviour
    {
        Transform runner,feed;
        Quaternion start;
        double degrees;
        internal void Connect(Transform upperStone,Transform countershaft)
        {
            start=transform.localRotation;
            runner=upperStone;feed=countershaft;
        }
        void Update()
        {
            // The complete train repeats after two turns. Sampling one
            // bounded angle avoids accumulated phase drift between wheels.
            degrees=(degrees+13.0*Time.deltaTime)%720.0;
            float step=(float)degrees;
            transform.localRotation=start*Quaternion.Euler(0,0,-step);
            if(runner&&feed)
            {
                runner.localRotation=Quaternion.Euler(0,step*3f,0);
                feed.localRotation=Quaternion.Euler(0,-step*4.5f,0);
            }
        }
    }
}