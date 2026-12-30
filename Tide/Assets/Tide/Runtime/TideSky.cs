using UnityEngine;
using UnityEngine.Rendering;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    // One shared cylindrical scattering map. The sky, the key light and the
    // water highlight use the same direction, including at the sea entrance.
    public sealed class TideSky : MonoBehaviour
    {
        static readonly int Weather = Shader.PropertyToID("_Weather");
        static readonly int Flow = Shader.PropertyToID("_Flow");
        Camera view;
        Material sky, pollen, previous;
        Texture2D billow;
        Mesh motes;
        Vector3 gate, speed, drift;
        Shore zone;
        float turns, phase;

        public void Set(TideLayout area, Camera view, Light sun)
        {
            this.view = view;
            zone = area.zone;
            gate = area.spawn;
            drift = Vector3.zero;
            phase = 0;
            if (!sky)
            {
                previous = RenderSettings.skybox;
                sky = new Material(Resources.Load<Shader>("SkyArt/Daylight"));
                pollen = new Material(Resources.Load<Shader>("SkyArt/Pollen"));
                billow = Resources.Load<Texture2D>("SkyArt/Billow");
                sky.SetTexture("_Billow",billow);
            }
            Vector3 key;
            switch (zone)
            {
                case Shore.Isles:
                    key = new Vector3(.49f,.82f,-.28f);
                    Palette(.152f,"1650c8","4bb5fc","6cace5","91c4f3","fffef7");
                    break;
                case Shore.City:
                    key = new Vector3(-.61f,.67f,.36f);
                    Palette(.725f,"574fc2","a8a7f7","a089cb","b691d5","fff2dc");
                    break;
                case Shore.Sea:
                    key = new Vector3(-.06f,.07f,1);
                    Palette(.5f,"232560","a776aa","514787","855289","ffd49b");
                    break;
                default:
                    key = new Vector3(-.47f,.76f,-.45f);
                    Palette(.332f,"1858c9","56bdfa","64bad4","9fc9f0","fffff7");
                    break;
            }
            bool sunset = zone == Shore.Sea;
            bool petals = zone == Shore.City;
            key.Normalize();
            sky.SetVector("_Disk",new Vector4(key.x,key.y,key.z,sunset ? .034f : .021f));
            sky.SetColor("_Haze", area.mist);
            view.clearFlags = CameraClearFlags.Skybox;
            view.backgroundColor = area.sky;
            sun.type = LightType.Directional;
            sun.transform.rotation = Quaternion.LookRotation(-key);
            sun.color = area.sun;
            sun.intensity = sunset ? 1.13f : 1.04f;
            RenderSettings.sun = sun;
            RenderSettings.skybox = sky;
            RenderSettings.ambientMode = AmbientMode.Flat;
            RenderSettings.ambientLight = area.ambient;
            RenderSettings.fogMode = FogMode.Linear;
            RenderSettings.fog = true;
            RenderSettings.fogColor = area.mist;
            RenderSettings.fogStartDistance = area.fogStart;
            RenderSettings.fogEndDistance = area.fogEnd;

            pollen.SetFloat("_Petals", petals ? 1 : 0);
            speed = petals ? new Vector3(.68f,-.49f,.24f) : new Vector3(.39f,.12f,.19f);
            if (motes) Release(motes);
            motes = Scatter(area.seed,petals ? 154 : 67,petals ? C("ff7699") :
                sunset ? C("ffb745") : zone == Shore.Isles ? C("a1ffff") : C("fff57e"));
            PaintSky();
        }

        void Palette(float azimuth, string zenith, string middle, string nadir, string shade, string light)
        {
            turns = azimuth;
            sky.SetColor("_Top",C(zenith));
            sky.SetColor("_Middle",C(middle));
            sky.SetColor("_Nadir",C(nadir));
            sky.SetColor("_Shadow",C(shade));
            sky.SetColor("_Cotton",C(light));
        }

        void PaintSky()
        {
            // Tie the rose gradient to distance from the arrival terrace.
            // Reversing the walk reverses the colour change without a timer.
            float rose = zone == Shore.City ? Mathf.SmoothStep(.14f,.84f,
                Mathf.InverseLerp(6,60,Vector3.Distance(gate,view.transform.position))) : 0;
            sky.SetVector(Weather,new Vector4(turns,zone == Shore.Isles ? 1 : 0,zone == Shore.Sea ? 1 : 0,rose));
        }

        public void Tick(float dt, bool reduced)
        {
            if (!sky || !view) return;
            if (!reduced && zone != Shore.Sea)
                turns = Mathf.Repeat(turns - dt*.00049f,1);
            PaintSky();
            if (reduced) return;
            phase = Mathf.Repeat(phase+dt*1.16f,Mathf.PI*2);
            drift.x = Mathf.Repeat(drift.x+dt*speed.x/22,1);
            drift.y = Mathf.Repeat(drift.y+dt*speed.y/11,1);
            drift.z = Mathf.Repeat(drift.z+dt*speed.z/22,1);
            pollen.SetVector(Flow,new Vector4(drift.x,drift.y,drift.z,phase));
            Graphics.DrawMesh(motes,Matrix4x4.Translate(view.transform.position),pollen,0,view,0,null,
                ShadowCastingMode.Off,false,null,LightProbeUsage.Off);
        }

        // A single static buffer per visit. No particle systems, per-mote
        // transforms, CPU simulation or per-frame mesh uploads.
        static Mesh Scatter(int seed, int n, Color tint)
        {
            var rng = new System.Random(seed);
            var points = new Vector3[n*4];
            var colors = new Color32[n*4];
            var uv = new Vector2[n*4];
            var faces = new int[n*6];
            float Rand() => (float)rng.NextDouble();
            for (int j = 0; j < n; j++)
            {
                int a = j*4, b = j*6;
                var p = new Vector3(Rand(),Rand(),Rand());
                Color color = Color.Lerp(tint,Color.white,.69f*Rand());
                color.a = .62f+.35f*Rand();
                for (int i = 0; i < 4; i++)
                {
                    points[a+i] = p;
                    colors[a+i] = color;
                    uv[a+i] = new Vector2(i%2*2-1,i/2*2-1);
                }
                faces[b] = a; faces[b+1] = a+2; faces[b+2] = a+1;
                faces[b+3] = a+1; faces[b+4] = a+2; faces[b+5] = a+3;
            }
            var mesh = new Mesh {name="Tide / Drift",vertices=points,uv=uv,colors32=colors,triangles=faces};
            mesh.bounds = new Bounds(Vector3.zero,new Vector3(23,12,23));
            mesh.UploadMeshData(true);
            return mesh;
        }

        static void Release(Object value)
        {
            if (!value) return;
            if (Application.isPlaying) Destroy(value);
            else DestroyImmediate(value);
        }

        void OnDestroy()
        {
            // The next area can already have taken ownership in the same frame.
            if (sky && RenderSettings.skybox == sky)
            {
                RenderSettings.skybox = previous;
                sky.SetTexture("_Billow",null);
                if (billow) Resources.UnloadAsset(billow);
            }
            Release(motes);
            Release(pollen);
            Release(sky);
        }
    }
}
