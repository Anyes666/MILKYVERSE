using UnityEngine;
using UnityEngine.Rendering;

namespace Milk.Tide
{
    // The rain shelter and the raised rock guard have no solid ceiling collider.
    // Evaluate in the prop's own coordinates immediately before camera culling:
    // both a tilted canopy and a turned gutter can be seen from either side.
    [DisallowMultipleComponent]
    public sealed class TideTrialDetailView : MonoBehaviour
    {
        Camera eye;
        Transform actor;
        Renderer[] surfaces;
        Bounds extent;
        bool cut, rearOnly;

        internal void Bind(Camera camera,Transform subject,bool rear=false)
        {
            eye=camera;actor=subject;rearOnly=rear;
            // TideArt batches live at the part origin, split only at cell edges.
            surfaces=GetComponentsInChildren<MeshRenderer>(true);
            extent=surfaces[0].localBounds;
            for(int i=1;i<surfaces.Length;i++)extent.Encapsulate(surfaces[i].localBounds);
        }
        void OnEnable()=>Camera.onPreCull+=Check;
        void OnDisable()
        {
            Camera.onPreCull-=Check;
            Display(false);
        }
        void Display(bool hide)
        {
            if(cut==hide||surfaces==null)return;
            cut=hide;
            var mode=cut?ShadowCastingMode.ShadowsOnly:ShadowCastingMode.On;
            foreach(var surface in surfaces)if(surface)surface.shadowCastingMode=mode;
        }
        static bool Between(Bounds bounds,Vector3 viewer,Vector3 subject)
        {
            var delta=subject-viewer;
            if(!bounds.IntersectRay(new Ray(viewer,delta),out float distance))return false;
            return distance*distance<=delta.sqrMagnitude;
        }
        void Check(Camera camera)
        {
            if(camera!=eye||!actor)return;
            if(rearOnly){
                // Keep an incoming sweep visible even as its tip reaches the
                // player's shoulders. Only a stand behind the player can fade.
                var forward=camera.transform.forward;forward.y=0;
                if(Vector3.Dot(transform.position-actor.position,forward)>=(cut?-.08f:-.21f)){
                    Display(false);return;
                }
            }
            var matrix=transform.worldToLocalMatrix;
            var viewer=matrix.MultiplyPoint3x4(camera.transform.position);
            var feet=matrix.MultiplyPoint3x4(actor.position);
            var up=matrix.MultiplyVector(Vector3.up);
            var b=extent;
            // Allow for the character's shoulders. After a cut, restore the
            // surface only when the line of sight has cleared another 14 cm.
            b.Expand(cut?.68f:.4f);
            Display(Between(b,viewer,feet+up*.37f)||Between(b,viewer,feet+up*.97f)||Between(b,viewer,feet+up*1.54f));
        }
    }
}
