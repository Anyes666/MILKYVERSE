#if UNITY_EDITOR
using System;
using System.Linq;
using System.IO;
using System.Text;
using UnityEngine;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        // Conservative view estimate for tuning. Deliberately excludes overlay,
        // subpass count, occlusion, driver batching and shadow-map rendering.
        void InspectView()
        {
            var report=new StringBuilder("name,visible,vertices,triangles,submeshes,meters,skinned,diameter,shadow\n");
            var planes=GeometryUtility.CalculateFrustumPlanes(cam);
            long total=0;
            int parts=0;
            // Revisited shores have a shared scenery parent below the field.
            // Preserve each actual mesh owner, including its asset identity.
            var vistas=field.root.GetComponentsInChildren<TideVista>();
            Verify(vistas.Length==field.layout.views.Count&&field.layout.views.All(v=>
                vistas.Count(x=>x.name==$"Vista-{v.id:000}"&&x.GetComponent<MeshFilter>()?.sharedMesh&&
                    x.GetComponent<MeshRenderer>()?.sharedMaterial)==1),
                "all assigned vistas loaded once "+Area.zone);
            foreach(var n in field.root.GetComponentsInChildren<Renderer>().Concat(pivot.GetComponentsInChildren<Renderer>())){
                var skin=n as SkinnedMeshRenderer;
                var mesh=skin?skin.sharedMesh:n.GetComponent<MeshFilter>()?.sharedMesh;
                if(!mesh)continue;
                bool visible=n.enabled&&!n.forceRenderingOff&&GeometryUtility.TestPlanesAABB(planes,n.bounds);
                Transform owner=n.transform;
                while(owner.parent&&owner.parent!=field.root.transform&&owner.parent!=pivot&&
                    owner.parent!=field.layout.root)owner=owner.parent;
                int triangles=0;
                for(int sub=0;sub<mesh.subMeshCount;sub++)triangles+=(int)(mesh.GetIndexCount(sub)/3);
                if(visible){total+=triangles;parts+=mesh.subMeshCount;}
                var center=n.bounds.center;
                string id=owner.name.Replace(",","_");
                report.AppendLine(FormattableString.Invariant($"{id},{(visible?1:0)},{mesh.vertexCount},{triangles},{mesh.subMeshCount},{Vector3.Distance(center,cam.transform.position):F1},{(skin?1:0)},{n.bounds.size.magnitude:F1},{n.shadowCastingMode}"));
            }
            File.WriteAllText(Path.Combine(Proof,Area.zone+"-geometry.csv"),report.ToString());
            Debug.Log($"TIDE QA estimated visible {Area.zone} triangles={total} parts={parts}");
        }
    }
}
#endif
