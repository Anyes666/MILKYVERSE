using System.Collections;
using System.Collections.Generic;
using UnityEngine;

namespace Milk.Tide
{
    // One instance per shore. The caller advances the clock, including embarkation,
    // so cancelling a crossing or unloading an area needs no coroutine cleanup.
    public sealed partial class TideCast : MonoBehaviour
    {
        sealed class Actor
        {
            public readonly Spot site;
            public readonly GameObject model;
            public readonly Transform root;
            public readonly Animation animation;
            public string clip;
            public float yaw, delay, remaining, duration;
            public bool close, aside, atEnd, invited;
            public Vector3 step;
            public Transform support;
            public Vector3 seat;

            public Actor(Spot s, GameObject body)
            {
                site = s;
                model = body;
                yaw = s.yaw;
                if (!body) return;
                root = body.transform;
                root.localScale = Vector3.one * s.scale;
                animation = body.GetComponent<Animation>();
            }

            public void Place(Vector3 position, float heading)
            {
                yaw = heading;
                if (root) root.SetPositionAndRotation(position, Quaternion.Euler(0, heading, 0));
            }

            public void Play(string name, bool once = false)
            {
                if (clip == name && !once) return;
                bool first = clip == null;
                clip = name;
                if (!animation) return;
                AnimationState state = animation[name];
                if (state == null) return;
                state.wrapMode = once ? WrapMode.ClampForever : WrapMode.Loop;
                if (first) animation.Play(name);
                else animation.CrossFade(name, .16f);
                if (first) state.normalizedTime = Mathf.Repeat(site.id * .618034f, 1);
                if (!once) return;
                state.time = 0;
                remaining = duration = state.length;
            }
        }

        readonly Dictionary<int, Actor> actors = new Dictionary<int, Actor>();
        readonly List<Actor> live = new List<Actor>();
        float clock;
        int tick;

        static bool Combat(Site type) =>
            type == Site.Enemy || type == Site.Boss || type == Site.Practice;

        // Park only scenery models. No old Actor, ride, collider, timer, enemy,
        // interaction or course state is referenced from this store. A seat
        // is the authored socket in bone space, measured before any clip plays.
        internal readonly struct Costume
        {
            public readonly GameObject model;
            public readonly Transform support;
            public readonly Vector3 seat;
            internal Costume(GameObject model,Transform support,Vector3 seat)
            {this.model=model;this.support=support;this.seat=seat;}
        }
        internal void ParkModels(TideLayout area)
        {
            if(area==null || !area.root || area.root.gameObject.activeInHierarchy || area.zone==Shore.Pier)return;
            foreach(var skin in skins)skin.Unstage();
            var store=new Dictionary<int,Costume>(live.Count);
            foreach(var a in live){
                if(!a.model || a.site.id<=0)continue;
                if(a.animation)a.animation.Stop();
                a.root.SetParent(area.root,false);
                store.Add(a.site.id,new Costume(a.model,a.support,a.seat));
            }
            area.parked=store;
        }

        internal int PreparedCount => actors.Count;

        public IEnumerator Load(TideLayout area)
        {
            int count = 0;
            var store=area.parked;
            // On a first Android trip, a cold model and its distance meshes
            // can already fill a loading frame. Keep cached crossings in pairs.
            bool stagger=Application.platform==RuntimePlatform.Android && area.zone!=Shore.Pier && store==null;
            area.parked=null;
            foreach (var s in area.spots)
            {
                if (!this || !area.root) yield break;
                GameObject body = null;
                Costume copy=default;
                bool warm=store!=null && store.TryGetValue(s.id,out copy) && copy.model && !Combat(s.type);
                if(warm){
                    body=copy.model;
                    body.transform.SetParent(transform,false);
                    body.transform.SetPositionAndRotation(s.pos,Quaternion.Euler(0,s.yaw,0));
                }
                else if (s.id > 0)
                {
                    var prefab = Resources.Load<GameObject>("Actors/" + s.id);
                    if (!prefab)
                    {
                        Debug.LogWarning("Missing Tide actor " + s.id);
                        continue;
                    }
                    body = Instantiate(prefab, s.pos, Quaternion.Euler(0, s.yaw, 0), transform);
                }
                var a = new Actor(s, body);
                actors.Add(s.id, a);
                if (!Combat(s.type))
                {
                    live.Add(a);
                    RegisterSkins(a);
                    if (Transport(s)){
                        if(warm){a.support=copy.support;a.seat=copy.seat;}
                        Dock(a);
                    }
                    if (a.animation)
                    {
                        a.animation.cullingType = AnimationCullingType.BasedOnRenderers;
                        a.Play("idle");
                        if(warm)a.animation.Sample();
                    }
                }
                if (body && !warm)
                {
                    count++;
                    if (stagger || count%2==0) yield return null;
                }
            }
        }

        public GameObject Model(int id) => actors.TryGetValue(id, out var a) ? a.model : null;

        public void Tick(float dt, Vector3 player, bool reduced)
        {
            if (dt <= 0) return;
            tick++;
            clock += dt;
            foreach (var a in live)
            {
                if (a == ride)
                {
                    Advance(dt);
                    continue;
                }
                if (a == returningWing)
                {
                    ReturnWing(dt);
                    continue;
                }
                Spot s = a.site;
                if (!a.root) continue;
                a.remaining = Mathf.Max(0, a.remaining - dt);
                if (Transport(s))
                {
                    if (s.type == Site.Whale && (s.target - player).sqrMagnitude > 100)
                        a.invited = false;
                    if (a.remaining <= 0) a.Play("idle");
                    continue;
                }
                // Stagger background work without altering nearby response times.
                float distance2 = (player - s.pos).sqrMagnitude;
                a.delay += dt;
                if (distance2 > 900 && ((tick + s.id) & (reduced ? 7 : 3)) != 0) continue;
                if (s.type == Site.Resident) Neighbour(a, player);
                else if (s.type == Site.Wildlife) Creature(a, player);
                else ObjectMotion(a, reduced);
                a.delay = 0;
            }
        }

        public Vector3 Contact(Spot s)
        {
            if (s == null) return Vector3.zero;
            actors.TryGetValue(s.id, out var a);
            if (Transport(s)) return Landing(s, a != null && a.atEnd);
            // The diving bell is moored below the walking ledge on the west shore.
            if (s.id == 1902) return new Vector3(-18.4f, 1.15f, -2.55f);
            if (a != null && a.root && s.type == Site.Resident) return a.root.position;
            return s.pos;
        }

        static bool Interactive(Spot s) => s.type != Site.Wildlife &&
            (s.type != Site.Scenic || !string.IsNullOrEmpty(s.action)) && !Combat(s.type);

        float Distance(Spot s, Vector3 player)
        {
            Vector3 d = player - Contact(s);
            float reach = Transport(s) ? 2.45f : 2.25f;
            return Mathf.Abs(d.y) <= 1.15f && d.sqrMagnitude <= reach * reach
                ? d.sqrMagnitude : float.PositiveInfinity;
        }

        public Spot Near(Vector3 player)
        {
            if (Riding) return null;
            Spot best = null;
            float min = float.PositiveInfinity;
            foreach (var a in live)
            {
                Spot s = a.site;
                if (!Interactive(s)) continue;
                float d = Distance(s, player);
                if (d >= min) continue;
                min = d;
                best = s;
            }
            return best;
        }

        public string Verb(Spot s)
        {
            if (s == null) return "";
            if (actors.TryGetValue(s.id, out var a))
            {
                if (s.type == Site.Whale && a.invited)
                    return a.remaining > 0 ? "等鲸回应" : "登上鲸背";
                if (s.id == 1862) return a.atEnd ? "乘座下楼" : "乘座上桥";
                if (s.type == Site.Boat && a.atEnd) return "返航";
            }
            return string.IsNullOrEmpty(s.action) && s.type == Site.Resident ? "招手" : s.action;
        }

        public void Use(Spot s, Vector3 player)
        {
            if (Riding || s == null || !actors.TryGetValue(s.id, out var a) ||
                a.site != s || !Interactive(s) || float.IsInfinity(Distance(s, player))) return;
            if (s.type == Site.Whale)
            {
                if (a.remaining > 0) return;
                if (!a.invited)
                {
                    a.invited = true;
                    a.Play("respond", true);
                    return;
                }
                a.invited = false;
            }
            if (Transport(s)) Begin(a, player);
            else a.Play("respond", true);
        }
    }
}
