using System.Collections.Generic;
using UnityEngine;

namespace Milk.Tide
{
    // A zone owns its generated meshes and GPU resources. A scene exit or
    // cancelled build destroys the owner along with the rest of the zone.
    [DisallowMultipleComponent]
    public sealed class TideArtLease : MonoBehaviour
    {
        // Created once for the shared zone lifetime, never retained globally.
        internal Texture2D brush;
        internal Mesh hearthMesh;
        internal Material hearthMaterial;
        readonly List<Object> owned = new List<Object>();
        internal void Keep(Object value) { owned.Add(value); }
        internal void Give(Object value,TideArtLease target)
        {
            if(target&&target!=this&&owned.Remove(value))target.Keep(value);
        }

        void OnDestroy()
        {
            for (int i = owned.Count - 1; i >= 0; --i)
            {
                Object value = owned[i];
                if (!value) continue;
                if (Application.isPlaying) Destroy(value);
                else DestroyImmediate(value);
            }
            owned.Clear();
        }
    }
}
