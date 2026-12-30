#if UNITY_EDITOR
using System;
using System.Globalization;
using System.IO;
using UnityEngine;
using UnityEngine.Rendering;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        const int WardWidth = 640, WardHeight = 360;
        const string WardPixelHeader = "id,plot,mesh,player,eye,rotation,frame,hud,control,casting,left,top,right,bottom";

        // Called after the normal roadmap arrival, orbit and near-mesh check.
        // This capture has no yield, input, simulation tick or position write.
        bool RoadWardPixels(HomeValley.Address site, MeshRenderer draw)
        {
            if (Environment.GetEnvironmentVariable("TIDE_WARD_PIXELS") != "1") return false;
            Verify(GraphicsSettings.currentRenderPipeline == null &&
                SystemInfo.graphicsDeviceType != GraphicsDeviceType.Null &&
                (cam.clearFlags == CameraClearFlags.Skybox || cam.clearFlags == CameraClearFlags.SolidColor),
                "ward pixels need the built-in pipeline and a graphics device with color clearing");
            Verify(!studio && cam.enabled && (pos - road.stop).sqrMagnitude < .000025f,
                "ward pixels require the stationary live road camera at " + site.id);

            var frame = Time.frameCount;
            var player = pos;
            var actorMatrix = pivot.localToWorldMatrix;
            var eye = cam.transform.position;
            var eyeRotation = cam.transform.rotation;
            var view = cam.worldToCameraMatrix;
            var wardMatrix = draw ? draw.localToWorldMatrix : default;
            var mesh = draw ? draw.GetComponent<MeshFilter>()?.sharedMesh : null;
            var cast = draw ? draw.shadowCastingMode : ShadowCastingMode.Off;
            bool forcedOff = draw && draw.forceRenderingOff;
            bool control = draw && mesh && draw.enabled && draw.gameObject.activeInHierarchy &&
                !forcedOff && cast != ShadowCastingMode.ShadowsOnly &&
                (cam.cullingMask & (1 << draw.gameObject.layer)) != 0;

            var priorTarget = cam.targetTexture;
            var priorActive = RenderTexture.active;
            float priorAspect = cam.aspect;
            bool priorInspect = inspectBatch;
            int priorHudFrame = hudFrame;
            var priorMetrics = (scale, offsetX, offsetY, W, H, uiDensity, densityWidth, densityHeight);
            var priorTargets = targets.ToArray();
            var priorLabels = busyTags.ToArray();
            RenderTexture buffer = null;
            Texture2D readback = null;
            var images = new byte[5][];
            bool hud = false;
            RectInt bounds = default;

            try
            {
                buffer = RenderTexture.GetTemporary(WardWidth, WardHeight, 24,
                    RenderTextureFormat.ARGB32, RenderTextureReadWrite.Default, 1);
                readback = new Texture2D(WardWidth, WardHeight, TextureFormat.RGB24, false);
                cam.targetTexture = buffer;
                cam.aspect = (float)WardWidth / WardHeight;
                var projection = cam.projectionMatrix;
                void Render()
                {
                    cam.Render();
                    if (Time.frameCount != frame || pos != player || pivot.localToWorldMatrix != actorMatrix ||
                        cam.worldToCameraMatrix != view || cam.projectionMatrix != projection ||
                        (draw && (draw.localToWorldMatrix != wardMatrix || draw.GetComponent<MeshFilter>()?.sharedMesh != mesh)))
                        throw new InvalidOperationException("Ward render changed the arrival pose or mesh at " + site.id);
                }
                byte[] Capture()
                {
                    Render();
                    RenderTexture.active = buffer;
                    readback.ReadPixels(new Rect(0, 0, WardWidth, WardHeight), 0, 0, false);
                    readback.Apply(false, false);
                    return readback.EncodeToPNG();
                }

                // Normal world rendering, including this ward's original shadows and the real HUD.
                inspectBatch = true;
                Render();
                hudFrame = -1;
                images[0] = Capture();
                hud = hudFrame == frame && playBatch != null && playBatch.Draws > 0;

                if (control)
                {
                    bounds = RoadWardBounds(cam, draw.bounds);
                    inspectBatch = false; // FinishHud skips this camera while it owns the RT.
                    draw.shadowCastingMode = ShadowCastingMode.Off;
                    // Turn off only the ward geometry for the absent passes. Its cast shadow
                    // is absent from both states. A warm render precedes each saved readback.
                    for (int pass = 0; pass < 4; pass++)
                    {
                        draw.forceRenderingOff = pass % 2 == 1;
                        Render();
                        images[pass + 1] = Capture();
                    }
                    if(Environment.GetEnvironmentVariable("TIDE_WARD_SIGHT")=="1")
                    {
                        draw.forceRenderingOff=forcedOff;
                        string sight=Path.Combine(roadDir,"sight");
                        Directory.CreateDirectory(sight);
                        var actors=Array.FindAll(pivot.GetComponentsInChildren<Renderer>(),
                            body=>body.enabled&&!body.forceRenderingOff&&body.shadowCastingMode!=ShadowCastingMode.ShadowsOnly);
                        Verify(actors.Length>0,"actor drawn at "+site.id);
                        var casting=Array.ConvertAll(actors,r=>r.shadowCastingMode);
                        try
                        {
                            foreach(var r in actors)r.shadowCastingMode=ShadowCastingMode.Off;
                            // Same frame and lighting, no avatar shadow. Third pair removes
                            // trees and brush only to measure the avatar's reference silhouette.
                            foreach(var variant in new[]{"live","before","clear"})
                            {
                                ValleyProps.sightComparison=variant=="live"?0:variant=="before"?1:2;
                                for(int absent=0;absent<2;++absent){
                                    foreach(var r in actors)r.forceRenderingOff=absent==1;
                                    Render();
                                    var picture=Capture();
                                    string file=site.number.ToString("D2",CultureInfo.InvariantCulture)+"-"+variant+"-"+absent+".png";
                                    File.WriteAllBytes(Path.Combine(sight,file),picture);
                                }
                            }
                        }
                        finally
                        {
                            ValleyProps.sightComparison=0;
                            for(int i=0;i<actors.Length;i++){
                                actors[i].forceRenderingOff=false;actors[i].shadowCastingMode=casting[i];
                            }
                        }
                    }
                }
            }
            finally
            {
                if (draw)
                {
                    draw.forceRenderingOff = forcedOff;
                    draw.shadowCastingMode = cast;
                }
                inspectBatch = priorInspect;
                hudFrame = priorHudFrame;
                (scale, offsetX, offsetY, W, H, uiDensity, densityWidth, densityHeight) = priorMetrics;
                targets.Clear();
                targets.AddRange(priorTargets);
                busyTags.Clear();
                busyTags.AddRange(priorLabels);
                cam.targetTexture = priorTarget;
                cam.ResetAspect();
                if (!Mathf.Approximately(cam.aspect, priorAspect)) cam.aspect = priorAspect;
                RenderTexture.active = priorActive;
                if (buffer) RenderTexture.ReleaseTemporary(buffer);
                if (readback) Destroy(readback);
            }

            var folder = Path.Combine(roadDir, "ward-pixels");
            Directory.CreateDirectory(folder);
            var prefix = "ward-" + site.number.ToString("D2", CultureInfo.InvariantCulture);
            var suffixes = new[] { "", "-present-1", "-absent-1", "-present-2", "-absent-2" };
            for (int i = 0; i < images.Length; i++)
                if (images[i] != null) File.WriteAllBytes(Path.Combine(folder, prefix + suffixes[i] + ".png"), images[i]);

            var table = Path.Combine(folder, "captures.csv");
            bool fresh = !File.Exists(table);
            using var log = new StreamWriter(table, true, new System.Text.UTF8Encoding(true));
            if (fresh) log.WriteLine(WardPixelHeader);
            var rotation = FormattableString.Invariant($"{eyeRotation.x:R} {eyeRotation.y:R} {eyeRotation.z:R} {eyeRotation.w:R}");
            RoadRow(log, site.id, site.name, mesh ? mesh.name : "", player, eye, rotation, frame, hud, control,
                cast, bounds.xMin, bounds.yMin, bounds.xMax, bounds.yMax);
            return true;
        }

        // Conservative screen rectangle for the world-space AABB, in PNG coordinates.
        // Corners behind the near plane require a full-frame fallback.
        static RectInt RoadWardBounds(Camera camera, Bounds box)
        {
            var low = box.min;
            var high = box.max;
            var min = new Vector2(float.PositiveInfinity, float.PositiveInfinity);
            var max = new Vector2(float.NegativeInfinity, float.NegativeInfinity);
            for (int i = 0; i < 8; i++)
            {
                var uv = camera.WorldToViewportPoint(new Vector3((i & 1) == 0 ? low.x : high.x,
                    (i & 2) == 0 ? low.y : high.y, (i & 4) == 0 ? low.z : high.z));
                if (uv.z <= camera.nearClipPlane) return new RectInt(0, 0, WardWidth, WardHeight);
                var pixel = new Vector2(uv.x * WardWidth, (1 - uv.y) * WardHeight);
                min = Vector2.Min(min, pixel);
                max = Vector2.Max(max, pixel);
            }
            int left = Mathf.Clamp(Mathf.FloorToInt(min.x) - 3, 0, WardWidth);
            int top = Mathf.Clamp(Mathf.FloorToInt(min.y) - 3, 0, WardHeight);
            int right = Mathf.Clamp(Mathf.CeilToInt(max.x) + 3, 0, WardWidth);
            int bottom = Mathf.Clamp(Mathf.CeilToInt(max.y) + 3, 0, WardHeight);
            return new RectInt(left, top, right - left, bottom - top);
        }
    }
}
#endif
