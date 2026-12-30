using UnityEngine;

namespace Milk.Tide
{
    // Only a small child batch rotates. The shaft, shadows and masonry stay put.
    public sealed class IslesGardenRotor : MonoBehaviour
    {
        public float degreesPerSecond;
        void Update() => transform.Rotate(Vector3.forward,degreesPerSecond*Time.deltaTime,Space.Self);
    }
}
