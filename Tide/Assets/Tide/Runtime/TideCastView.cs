using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace Milk.Tide
{
    public sealed partial class TideCast
    {
        // Borrow the imported mesh without instantiating its carrier. Both
        // variants must fit the same material slots and animated skeleton.
        static Mesh DistantMesh(Actor actor, Mesh original)
        {
            var carrier = Resources.Load<GameObject>("Distant/" + actor.site.id);
            var reduced = carrier ? carrier.GetComponentInChildren<SkinnedMeshRenderer>() : null;
            var mesh = reduced ? reduced.sharedMesh : null;
            return mesh && mesh.vertexCount < original.vertexCount &&
                mesh.subMeshCount == original.subMeshCount && mesh.bindposeCount == original.bindposeCount &&
                mesh.name == original.name ? mesh : null;
        }

        // A GPU skin can still hold the previous vertex stride when the
        // second mesh is drawn via a camera in this very frame. Detach the
        // old geometry before reconnecting the new buffers.
        static void ReplaceView(SkinnedMeshRenderer skin, Mesh next, Bounds bounds)
        {
            bool show=skin.enabled;
            if(show)skin.enabled=false;
            skin.sharedMesh=null;
            skin.sharedMesh=next;
            skin.localBounds=bounds;
            if(show)skin.enabled=true;
        }

        // The large entrance decks are solid and convex. Project the expanded
        // bounding cube's top onto the deck. Every lower corner projects between
        // that footprint and the eye's vertical projection, both strictly inside.
        static bool BelowDeck(Shore zone, Vector3 eye, Vector3 center, float radius)
        {
            if (zone != Shore.City && zone != Shore.Sea) return false;
            float top = zone == Shore.City ? CityGarden.PromenadeY : SeaGarden.HeadY;
            radius += .12f; // room for the ink pass
            if (eye.y < top + .25f || center.y + radius >= top) return false;
            float t = (eye.y - top) / (eye.y - center.y - radius);
            var p = Vector3.Lerp(eye,center,t);
            float r = radius * t;
            if (zone == Shore.City)
                return Mathf.Max(Mathf.Abs(eye.x),Mathf.Abs(p.x) + r) < CityGarden.PromenadeHalfWidth - .08f &&
                    Mathf.Min(eye.z,p.z - r) > CityGarden.PromenadeStart + .08f &&
                    Mathf.Max(eye.z,p.z + r) < CityGarden.PromenadeEnd - .08f;
            float x = Mathf.Abs(p.x) + r, z = Mathf.Abs(p.z) + r;
            const float inner = SeaGarden.HeadRadius - .08f;
            return Mathf.Max(x*x + z*z,eye.x*eye.x + eye.z*eye.z) < inner*inner;
        }

        // Gameplay still owns each actor, its transform, clips and interaction.
        sealed class BackgroundSkin
        {
            readonly SkinnedMeshRenderer skin;
            readonly Actor owner;
            readonly SkinQuality quality;
            readonly ShadowCastingMode shadows;
            readonly Material[] full;
            readonly Mesh original, distant;
            readonly Bounds localBounds;
            readonly float diameter;
            readonly Transform root;
            readonly Vector3 center;
            readonly float boundsRadius;
            Material[] far;
            TideSail sail;
            internal bool SailEnabled=>sail!=null;
            bool simplified, hidden;
            ShadowCastingMode casting;

            internal BackgroundSkin(Actor actor, SkinnedMeshRenderer renderer)
            {
                owner = actor;
                skin = renderer;
                skin.updateWhenOffscreen = false;
                quality = skin.quality;
                shadows = skin.shadowCastingMode;
                casting = shadows;
                full = skin.sharedMaterials;
                original = skin.sharedMesh;
                localBounds = skin.localBounds;
                diameter = original.bounds.size.magnitude * Mathf.Abs(actor.site.scale);
                distant = DistantMesh(actor,original);
                root = skin.rootBone ? skin.rootBone : skin.transform;
                center = skin.localBounds.center;
                boundsRadius = Vector3.Scale(skin.localBounds.extents,root.lossyScale).magnitude;
                sail = TideSail.Attach(actor.site.id, actor.root, skin, distant, full);
            }

            void SyncSail()
            {
                if (sail == null || sail.Sync(skin, hidden, simplified)) return;
                sail.Release();
                sail = null;
                skin.enabled = !hidden;
                Debug.LogWarning("TIDE SAIL switched back " + owner.site.id);
            }

            internal void Update(Plane[] planes, Vector3 eye, Vector3 forward, float focalLength,
                                 float fogDepth, float shadowRange, Actor vehicle, bool fullDetail, Shore deck)
            {
                if (!skin) return;
                // rootBone is the model root in TideModelImporter. Its expanded
                // localBounds enclose moving hands, wings and accessories.
                // A disabled renderer may retain its last world bounds. Scenic
                // actors still move while hidden, so follow the root until visible.
                var bounds = new Bounds(root.TransformPoint(center),Vector3.one*(2*boundsRadius));
                Vector3 delta = bounds.center - eye;
                float depth = Vector3.Dot(forward,delta);
                float radius = boundsRadius;
                bool protect = vehicle == owner || owner.close || owner.remaining > 0 || fullDetail;
                bool inShadowRange = shadows != ShadowCastingMode.Off && shadowRange > 0 &&
                    delta.sqrMagnitude <= (shadowRange + radius + 2) * (shadowRange + radius + 2);
                bool covered = !protect && BelowDeck(deck,eye,bounds.center,radius);
                var mode = !inShadowRange ? ShadowCastingMode.Off :
                    covered ? ShadowCastingMode.ShadowsOnly : shadows;
                if (mode != casting) skin.shadowCastingMode = casting = mode;
                // A caster just outside the view can still have a visible shadow.
                // Keep an extra metre around the frustum to warm up animation.
                bounds.Expand(2);
                bool skip = !protect && !inShadowRange &&
                    (covered || depth - radius > fogDepth || !GeometryUtility.TestPlanesAABB(planes,bounds));
                if (skip != hidden)
                {
                    hidden = skip;
                    skin.enabled = !hidden && sail == null;
                }
                if (hidden) { SyncSail(); return; }
                // Hysteresis in both depth and projected size. Large scenic
                // objects stay full resolution longer than small residents.
                bool small = !protect && depth > (simplified ? 21 : 25) &&
                    diameter * focalLength < depth * (simplified ? 118 : 98);
                if (small == simplified) { SyncSail(); return; }
                simplified = small;
                if (small && far == null)
                {
                    far = new Material[full.Length];
                    for (int i = 0; i < full.Length; i++)
                    {
                        if (!full[i]) continue;
                        far[i] = new Material(full[i]);
                        far[i].SetShaderPassEnabled("Always",false);
                    }
                }
                if (distant)
                {
                    ReplaceView(skin,small ? distant : original,localBounds);
                }
                skin.sharedMaterials = small ? far : full;
                skin.quality = small ? SkinQuality.Bone2 : quality;
                SyncSail();
            }

#if UNITY_EDITOR
            internal bool HasDistanceMesh => distant && original != distant && distant.vertexCount < original.vertexCount;
#endif
            internal void Unstage()
            {
                if(!skin)return;
                if (sail != null)
                {
                    sail.Release();
                    sail = null;
                    skin.enabled = true;
                }
                if(hidden)skin.enabled=true;
                if(casting!=shadows)skin.shadowCastingMode=shadows;
                if(!simplified)return;
                skin.sharedMaterials=full;
                skin.quality=quality;
                if(distant)ReplaceView(skin,original,localBounds);
            }

            internal void Release()
            {
                sail?.Release();
                if (far == null) return;
                foreach (var material in far) if (material) Object.Destroy(material);
            }
        }

        // The combat controller owns visibility, hit flashes and animation.
        // Only swap mesh references on distant, idle actors. Keep the original
        // outline, weights, materials, shadow settings and expanded local bounds.
        sealed class FoeSkin
        {
            readonly SkinnedMeshRenderer skin;
            readonly Transform root;
            readonly Mesh original, distant;
            readonly Bounds bounds;
            readonly float diameter, radius;
            bool simplified;

            internal FoeSkin(Actor actor, SkinnedMeshRenderer renderer)
            {
                skin = renderer;
                original = skin.sharedMesh;
                distant = DistantMesh(actor,original);
                root = skin.rootBone ? skin.rootBone : skin.transform;
                bounds = skin.localBounds;
                radius = Vector3.Scale(bounds.extents,root.lossyScale).magnitude;
                diameter = original.bounds.size.magnitude * Mathf.Abs(actor.site.scale);
            }

            internal void Update(Vector3 eye, Vector3 forward, float focal, float shadows, bool allowed)
            {
                if (!skin || !distant) return;
                float depth = Vector3.Dot(root.TransformPoint(bounds.center) - eye,forward);
                bool small = allowed && depth - radius > shadows + 2 &&
                    depth > (simplified ? 33 : 39) && diameter * focal < depth * (simplified ? 94 : 80);
                if (small == simplified) return;
                simplified = small;
                ReplaceView(skin,small ? distant : original,bounds);
            }
        }

        TideGame game;
        List<FoeSkin> foes;
        readonly List<BackgroundSkin> skins = new List<BackgroundSkin>();
        readonly Plane[] planes = new Plane[6];
        internal int SailCount {
            get {
                int count=0;
                foreach(var skin in skins)if(skin.SailEnabled)count++;
                return count;
            }
        }
#if UNITY_EDITOR
        internal bool CheckDistanceMeshes(Shore zone)
        {
            int ready=0;
            foreach(var skin in skins)if(skin.HasDistanceMesh)ready++;
            Debug.Log($"TIDE LOD {zone} ready={ready} skins={skins.Count}");
            return ready>0 && ready==skins.Count;
        }
#endif
        void RegisterSkins(Actor actor)
        {
            if (!actor.root) return;
            foreach (var skin in actor.model.GetComponentsInChildren<SkinnedMeshRenderer>())
                if (skin.enabled && skin.sharedMesh) skins.Add(new BackgroundSkin(actor,skin));
        }
        internal void PrepareView(Camera camera, bool fullDetail)
        {
            GeometryUtility.CalculateFrustumPlanes(camera,planes);
            Vector3 eye = camera.transform.position, forward = camera.transform.forward;
            float focal = camera.pixelHeight * .5f * Mathf.Abs(camera.projectionMatrix.m11);
            float fogDepth = RenderSettings.fog && RenderSettings.fogMode == FogMode.Linear ?
                RenderSettings.fogEndDistance : camera.farClipPlane;
            float shadows = RenderSettings.sun && RenderSettings.sun.shadows != LightShadows.None ?
                QualitySettings.shadowDistance : 0;
            if (!game) game = camera.GetComponentInParent<TideGame>();
            Shore zone = Shore.Pier;
            bool distant = game && game.DistantView(this,out zone) && !fullDetail && !camera.orthographic && focal > 0;
            Shore deck = camera.orthographic ? Shore.Pier : zone;
            foreach (var skin in skins) skin.Update(planes,eye,forward,focal,fogDepth,shadows,ride,fullDetail,deck);
            if (!game) return;
            if (foes == null)
            {
                foes = new List<FoeSkin>();
                foreach (var actor in actors.Values)
                {
                    if (!Combat(actor.site.type) || !actor.root) continue;
                    foreach (var skin in actor.model.GetComponentsInChildren<SkinnedMeshRenderer>(true))
                        if (skin.sharedMesh) foes.Add(new FoeSkin(actor,skin));
                }
            }
            foreach (var skin in foes) skin.Update(eye,forward,focal,shadows,distant);
        }
        void OnDestroy()
        {
            foreach (var skin in skins) skin.Release();
        }
    }

    public sealed partial class TideGame
    {
        internal bool DistantView(TideCast cast, out Shore zone)
        {
            zone = Shore.Pier;
            if (field == null || field.cast != cast) return false;
            zone = field.zone;
            if (page != Page.Play || TrialActive || TrainingBattle ||
                InBattle || locked != null || danger != null) return false;
            foreach (var foe in field.foes)
                if (foe.engaged || foe.mind == Mind.Yield && foe.age < 1.86f) return false;
            return true;
        }
    }
}
