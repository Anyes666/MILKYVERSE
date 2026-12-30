using System;
using System.Collections.Generic;
using UnityEngine;

namespace Milk.Tide
{
    public sealed partial class TideSound
    {
        private enum Material { Wood, Cloth, Water, Metal, Stone, Glass, Leaf, Paper, Spark }

        private sealed class Profile
        {
            public readonly Material material;
            public readonly float pitch;
            public readonly float weight;
            public readonly string signature;

            public Profile(Material material, float pitch, float weight, string signature = null)
            {
                this.material = material;
                this.pitch = pitch;
                this.weight = weight;
                this.signature = signature;
            }
        }

        private readonly struct Event
        {
            public readonly string file;
            public readonly float gain;
            public readonly Priority priority;
            public readonly float interval;
            public readonly float duck;

            public Event(string file, float gain, Priority priority, float interval, float duck = 0)
            {
                this.file = file;
                this.gain = gain;
                this.priority = priority;
                this.interval = interval;
                this.duck = duck;
            }
        }

        private static readonly string[] Materials =
        {
            "wood", "cloth", "water", "metal", "stone", "glass", "leaf", "paper", "spark"
        };
        private static readonly float[] MoveGain = { .328f, .35f, .388f, .41f, .4f, .47f };
        private static readonly float[] HitGain = { .34f, .36f, .45f, .50f, .46f, .52f };
        private static readonly float[] MovePitch = { 1.06f, 1.13f, .90f, .79f, .95f, .84f };
        private static readonly Profile Fallback = new Profile(Material.Wood, 1f, 1f);
        private static readonly Dictionary<string, Profile> Profiles = new Dictionary<string, Profile>(StringComparer.Ordinal)
        {
            ["frog"] = new Profile(Material.Water, .83f, 1.08f),
            ["mouse"] = new Profile(Material.Cloth, 1.22f, .84f),
            ["egg"] = new Profile(Material.Stone, 1.22f, 1.05f),
            ["aban"] = new Profile(Material.Glass, 1.04f, .91f),
            ["ember"] = new Profile(Material.Spark, .89f, .91f),
            ["brook"] = new Profile(Material.Water, .91f, 1.12f),
            ["gale"] = new Profile(Material.Paper, 1.18f, .96f),
            ["moss"] = new Profile(Material.Leaf, 1.07f, .93f),
            ["volt"] = new Profile(Material.Spark, 1.18f, 1f),
            ["frost"] = new Profile(Material.Glass, 1.21f, .94f),
            ["dune"] = new Profile(Material.Stone, .82f, 1.13f),
            ["luna"] = new Profile(Material.Cloth, .83f, .87f),
            ["sunny"] = new Profile(Material.Water, 1.14f, .93f),
            ["eve"] = new Profile(Material.Metal, 1.17f, .88f),
            ["verna"] = new Profile(Material.Metal, .91f, .99f),
            ["peach"] = new Profile(Material.Cloth, 1.09f, .90f),
            ["aster"] = new Profile(Material.Wood, 1.13f, .96f),
            ["shiori"] = new Profile(Material.Paper, .94f, .92f),
            ["mio"] = new Profile(Material.Wood, .97f, 1.01f),
            ["milu"] = new Profile(Material.Glass, .84f, .94f),
            ["serenna"] = new Profile(Material.Glass, .93f, 1.03f),
            ["tide_hammer"] = new Profile(Material.Metal, .78f, 1.16f, "hammer"),
            ["tide_swift"] = new Profile(Material.Paper, 1.03f, .98f, "swift"),
            ["tide_petal"] = new Profile(Material.Leaf, .88f, 1.05f, "petal"),
            ["tide_reel"] = new Profile(Material.Water, 1.02f, 1.05f, "reel"),
        };
        private static readonly Dictionary<string, Event> Events = new Dictionary<string, Event>(StringComparer.Ordinal)
        {
            ["click"] = new Event("click", .29f, Priority.Interface, .07f),
            ["swap"] = new Event("swap", .202f, Priority.Interface, .15f),
            ["portal"] = new Event("portal", .40f, Priority.Transition, .36f, .40f),
            ["leave"] = new Event("leave", .33f, Priority.Transition, .32f),
            ["loot"] = new Event("loot", .37f, Priority.Action, .12f),
            ["jump"] = new Event("jump", .28f, Priority.Movement, .12f),
            ["land"] = new Event("land", .37f, Priority.Action, .14f),
            ["dash"] = new Event("dash", .35f, Priority.Movement, .14f),
            ["glide"] = new Event("glide", .31f, Priority.Movement, .22f),
            ["hurt"] = new Event("hurt", .46f, Priority.Contact, .15f),
            ["dodge"] = new Event("dodge", .34f, Priority.Action, .14f),
            ["shield"] = new Event("shield", .40f, Priority.Contact, .15f),
            ["heal"] = new Event("heal", .32f, Priority.Action, .19f),
            ["whale"] = new Event("Music/whale", .47f, Priority.Transition, 3.5f, 2.8f),
            ["boat"] = new Event("boat", .34f, Priority.Action, .28f),
            ["wind"] = new Event("wind", .33f, Priority.Action, .27f),
            ["gadget"] = new Event("gadget", .37f, Priority.Action, .17f),
            ["warning"] = new Event("warning", .53f, Priority.Alert, .24f, .34f),
            ["boss"] = new Event("boss", .54f, Priority.Alert, .85f, .74f),
            ["victory"] = new Event("victory", .45f, Priority.Transition, .85f, .63f),
            ["break"] = new Event("break", .55f, Priority.Alert, .24f, .42f),
            ["discover"] = new Event("discover", .35f, Priority.Action, .30f),
        };

        private readonly AudioClip[,] steps = new AudioClip[Surfaces.Length, 3];
        private AudioClip bladePass,hammerPass;
        private readonly AudioClip[] swings = new AudioClip[Materials.Length];
        private readonly AudioClip[] releases = new AudioClip[Materials.Length];
        private readonly AudioClip[] contacts = new AudioClip[Materials.Length];
        private readonly Dictionary<string, AudioClip> eventClips = new Dictionary<string, AudioClip>();
        private sealed class Signature
        {
            public AudioClip prepare;
            public AudioClip release;
            public AudioClip contact;
        }

        private readonly Dictionary<string, Signature> signatures = new Dictionary<string, Signature>();
        private readonly Dictionary<string, double> nextCue = new Dictionary<string, double>();
        private AudioClip guard;
        private int readyMove = -1;
        private string readyId;
        private bool readyPreview;
        private double nextImpactDuck, lastContact = double.NegativeInfinity;
        private string lastHitter;
        private int lastMove;
        private bool lastWasGuard;
        private int contactVariant;

        private void LoadEffects()
        {
            for (int i = 0; i < Surfaces.Length; i++)
                for (int variant = 0; variant < steps.GetLength(1); variant++)
                    steps[i, variant] = Clip("Sound/Passes/boot_" + Surfaces[i] + "_" + variant);
            bladePass=Clip("Sound/Passes/blade");
            hammerPass=Clip("Sound/Passes/mallet");
            for (int i = 0; i < Materials.Length; i++)
            {
                swings[i] = Clip("Sound/Passes/" + Materials[i]);
                if(!swings[i])swings[i]=Clip("Sound/sw_"+Materials[i]);
                releases[i] = Clip("Sound/rel_" + Materials[i]);
                contacts[i] = (Material)i is Material.Wood or Material.Cloth or Material.Metal or Material.Stone or Material.Glass
                    ? Clip("Sound/Passes/impact_" + Materials[i]) : null;
                if(!contacts[i])contacts[i] = Clip("Sound/hit_" + Materials[i]);
            }
            foreach (var entry in Events)
            {
                string file = entry.Value.file;
                AudioClip fresh = entry.Key switch {
                    "swap" => Clip("Sound/Passes/satchel"),
                    "whale" => null,
                    _ => Clip("Sound/Passes/foley_"+entry.Key)
                };
                eventClips.Add(entry.Key,fresh?fresh:Clip(file.StartsWith("Music/",StringComparison.Ordinal)
                    ? file : "Sound/cue_"+file));
            }
            // Only a spell may draw from this bank. Charged physical swings
            // use the same air and contact routing as their lighter counterparts.
            void LoadCast(string key, string stem)
            {
                string path = Rework + stem;
                signatures.Add(key, new Signature {
                    prepare = Clip(path + "_prepare"),
                    release = Clip(path + "_release"),
                    contact = Clip(path + "_contact")
                });
            }
            foreach (string material in Materials) LoadCast(material, "cast_" + material);
            foreach (var card in Profiles.Values)
                if (card.signature != null) LoadCast(card.signature, card.signature);
            guard = Clip("Sound/Passes/foley_guard");
            callSource = Source(false);
            callSource.priority = 60;
            foreach (var pair in Profiles)
            {
                var id = pair.Key;
                var bank = new[] {
                    Clip("Calls/" + id + "_a"), Clip("Calls/" + id + "_b"), Clip("Calls/" + id + "_skill")
                };
                if (!bank[0] || !bank[1] || !bank[2]) Debug.LogError("TIDE missing action voice " + id);
                calls.Add(id, bank);
            }
        }

        // A separate speech bus prevents hits stealing a syllable. Skills may
        // replace a short exertion, but rapid hits and multi-target damage never
        // restart a line. A team change clears the previous actor immediately.
        private readonly Dictionary<string, AudioClip[]> calls = new Dictionary<string, AudioClip[]>();
        private AudioSource callSource;
        private double spokenUntil, nextBreath, nextLine;
        // The skill and burst share one recording per character. During a
        // quick follow-up, leave room for impact and use a shorter exertion.
        private double repeatLine;
        private string speaker;
        private bool rehearsalCall;
        private float callGain=.36f;
        private int breathIndex;

        private void StopCall()
        {
            if (callSource) { callSource.Stop(); callSource.clip = null; }
            speaker = null;
            spokenUntil = nextBreath = nextLine = repeatLine = 0;
            rehearsalCall = false;
        }

        private void BattleCry(string id, int move, bool preview, double now)
        {
            if (id == null || callVolume <= 0f || !calls.TryGetValue(id, out var bank)) return;
            if (speaker != id) StopCall();
            bool skill = move >= 4 &&
                (preview || now >= repeatLine);
            if (skill ? now < nextLine : now < nextBreath) return;
            int index = skill ? 2 : breathIndex++ & 1;
            var line = bank[index];
            if (!line) return;
            speaker = id;
            rehearsalCall = preview;
            callSource.Stop();
            callSource.clip = line;
            callSource.pitch = skill ? 1f : (move == 3 ? .96f : move == 2 ? 1.035f : 1f);
            // The very short effort was routinely buried under coincident clangs.
            // Keep alerts and skill lines unchanged. A 3 dB lift is confined to the effort.
            callGain=skill?.325f:.345f;
            callSource.volume=callGain*callVolume;
            callSource.Play();
            double end = now + line.length / callSource.pitch;
            nextBreath = System.Math.Max(now + .43, end + .075);
            if (skill) {
                spokenUntil = end; nextLine = end + .13;
                if(!preview) repeatLine=end+3.25;
            }
        }

#if UNITY_EDITOR
        internal void CheckSkillLines(System.Action<bool,string> verify)
        {
            StopCall();
            try{
                foreach(var row in calls){
                    var bank=row.Value;var id=row.Key;
                    const double t=8;
                    BattleCry(id,4,false,t);
                    verify(callSource.clip==bank[2]&&speaker==id,"opening line "+id);
                    double end=spokenUntil;
                    BattleCry(id,5,false,end-.02);
                    verify(spokenUntil==end&&callSource.clip==bank[2],"no interruption "+id);
                    BattleCry(id,5,false,end+.28);
                    verify(callSource.clip==bank[0]||callSource.clip==bank[1],"linked skill uses effort "+id);
                    BattleCry(id,5,false,end+3.26);
                    verify(callSource.clip==bank[2],"line returns "+id);
                    StopCall();
                    BattleCry(id,4,true,end+3.39);
                    verify(callSource.clip==bank[2],"preview audition "+id);
                    StopCall();
                    BattleCry(id,5,false,end+3.50);
                    verify(callSource.clip==bank[2],"first cast after swap "+id);
                    StopCall();
                }
                Debug.Log("TIDE CALLS checked "+calls.Count+" voice banks and linked actions");
            }finally{StopCall();breathIndex=0;}
        }
#endif

        AudioClip PassBy(string id,Profile profile) =>
            (id=="verna"||id=="eve")&&bladePass?bladePass:
            id=="tide_hammer"&&hammerPass?hammerPass:swings[(int)profile.material];

        // The actor owns the attack clock. Audio never predicts if shots or swings land.
        public void Swing(string id, int move, float duration, float hit, bool preview = false)
        {
            if (!started || (menuOpen && !preview) || (uint)move >= MoveGain.Length) return;
            CancelSwing();
            BattleCry(id, move, preview, Time.unscaledTimeAsDouble);
            readyId = id;
            readyMove = move;
            readyPreview = preview;
            var profile = For(id);
            float span = float.IsNaN(duration) ? .33f : Mathf.Clamp(duration, .04f, 3f);
            float contactAt = float.IsNaN(hit) ? span * .42f : Mathf.Clamp(hit, 0f, span);
            float pace = Mathf.Lerp(1.18f, .78f, Mathf.InverseLerp(.04f, .36f, contactAt));
            float pitch = Mathf.Clamp(profile.pitch * MovePitch[move] * pace, .55f, 1.6f);
            var signature = SignatureFor(profile, move);
            AudioClip clip = signature?.prepare;
            float pan = move == 1 ? -.15f : move == 0 || move == 2 ? .13f : 0f;
            Play(clip ? clip : PassBy(id,profile), MoveGain[move] * profile.weight,
                clip ? Mathf.Clamp(pace, .8f, 1.16f) : pitch, Priority.Movement,
                pan: pan, cutWithSwing: true, rehearsal: preview);
        }

        public void Release(string id, int move, bool preview = false)
        {
            if (readyMove != move || readyId != id || readyPreview != preview) return;
            readyMove = -1;
            var profile = For(id);
            var signature = SignatureFor(profile, move);
            if (signature?.release)
            {
                // The cast is already in the world. A natural recovery or a
                // follow-up strike may end the windup, never its emitted tail.
                Play(signature.release, move == 5 ? .334f : .269f, move == 5 ? .88f : 1f,
                    Priority.Action, rehearsal: preview);
            }
            else
            {
                float pitch = Mathf.Clamp(profile.pitch * MovePitch[move], .75f, 1.35f);
                Play(releases[(int)profile.material], (move < 2 ? .165f : .183f) * profile.weight,
                    pitch, Priority.Action, pan: move == 1 ? .125f : -.1f, rehearsal: preview);
            }
        }

        public void CancelSwing()
        {
            readyMove = -1;
            foreach (var voice in voices)
                if (voice != null && voice.cutWithSwing && voice.ends > 0) StopVoice(voice);
        }

        public void EndRehearsal()
        {
            if (readyPreview) readyMove = -1;
            if (rehearsalCall) StopCall();
            foreach (var voice in voices)
                if (voice != null && voice.rehearsal && voice.ends > 0) StopVoice(voice);
        }

        // The contact layer is dispatched by the hit rules, so misses and ward casts stay clear.
        public void Impact(string id, int move, bool guarded, float pan = 0f, int surface = 0)
        {
            if (!started || menuOpen || (uint)move >= HitGain.Length) return;
            double now = Time.unscaledTimeAsDouble;
            if (id == lastHitter && move == lastMove && guarded == lastWasGuard && now - lastContact < .065)
                return;
            lastHitter = id;
            lastMove = move;
            lastWasGuard = guarded;
            lastContact = now;
            // Only an audible, confirmed skill hit makes space in the score.
            // A multi-target cast cannot keep ducking the music on every tick.
            if (!guarded && move >= 4 && fxVolume > 0 && now >= nextImpactDuck)
            {
                nextImpactDuck = now + .45;
                duckUntil = Math.Max(duckUntil,now + (move == 5 ? .19 : .13));
            }
            var profile = For(id);
            int variation = (contactVariant++ & 3) - 1;
            var signature = SignatureFor(profile, move);
            AudioClip clip = signature?.contact;
            if (!clip) clip = contacts[(int)profile.material];
            // One collision transient per contact. A free swing never calls Impact.
            if (move < 4 && surface != 0) clip = ContactClip(surface, profile.material);
            float pitch = signature != null ? (move == 5 ? .90f : 1f) : profile.pitch * MovePitch[move];
            Play(guarded ? guard : clip, guarded ? .44f : HitGain[move] * profile.weight,
                Mathf.Clamp(pitch + variation * .024f, .57f, 1.55f), Priority.Contact, pan: pan * .55f);
        }

        AudioClip ContactClip(int id, Material fallback)
        {
            var medium = id switch {
                1874 => Material.Wood,
                1878 or 1911 or 1930 => Material.Metal,
                1889 => Material.Glass,
                1865 or 1929 => Material.Cloth,
                1910 or 1924 => Material.Stone,
                _ => fallback
            };
            return contacts[(int)medium];
        }

        public void Latch(int surface, float pitch=1f)
        {
            if (!started || menuOpen) return;
            Play(ContactClip(surface,Material.Wood),.35f,Mathf.Clamp(pitch,.68f,1.42f),Priority.Contact);
        }

        public void Guard(string wardId, float pan = 0f)
        {
            if (menuOpen) return;
            var profile = For(wardId);
            Play(guard, .46f, Mathf.Lerp(.96f, 1.12f, Mathf.InverseLerp(.8f, 1.2f, profile.pitch)),
                Priority.Contact, pan: pan * .4f);
        }

        public void Warning(int shape, bool boss, float pan = 0f)
        {
            float pitch = (shape switch { 1 => 1.07f, 2 => 1.21f, 3 => .86f, _ => .97f }) *
                (boss ? .94f : 1f);
            DispatchCue("warning", pitch, pan * .65f);
        }

        public void Cue(string name)
        {
            if (!started || name == null) return;
            double now = Time.unscaledTimeAsDouble;
            switch (name)
            {
                case "step":
                    if (!menuOpen) Step(now, 3f);
                    return;
                case "land":
                    walking = false;
                    nextFoot = now + .14;
                    break;
                case "swap":
                    CancelSwing();StopCall();
                    break;
            }
            DispatchCue(name);
        }

        private void DispatchCue(string name, float pitch = 1f, float pan = 0f)
        {
            if (!started || !isActiveAndEnabled) return;
            if (!Events.TryGetValue(name, out var cue) || fxVolume <= 0f) return;
            double now = Time.unscaledTimeAsDouble;
            if (nextCue.TryGetValue(name, out double available) && now < available) return;
            nextCue[name] = now + cue.interval;
            if (cue.duck > 0) duckUntil = Math.Max(duckUntil, now + cue.duck);
            bool keepOnTravel = cue.priority == Priority.Interface || name == "portal" || name == "leave";
            Play(eventClips[name], cue.gain, pitch, cue.priority, keepOnTravel, pan);
        }

#if UNITY_EDITOR
        internal bool CheckStroke(string id, int move, int phase)
        {
            var actor = For(id);
            int i = (int)actor.material;
            var cast = signatures[actor.signature ?? Materials[i]];
            var target = move < 4 ? (phase == 0 ? PassBy(id,actor) : phase == 1 ? releases[i] : contacts[i])
                                  : (phase == 0 ? cast.prepare : phase == 1 ? cast.release : cast.contact);
            bool found = false;
            foreach (var v in voices)
            {
                if (v == null || v.ends <= Time.unscaledTimeAsDouble || !v.source.clip) continue;
                if (v.source.clip == target && v.source.volume > 0) found = true;
                if (phase < 2 && (v.source.clip == contacts[i] || v.source.clip == cast.contact)) return false;
            }
            return found;
        }
#endif

        private Signature SignatureFor(Profile profile, int move) =>
            move >= 4 && signatures.TryGetValue(profile.signature ?? Materials[(int)profile.material], out var signature)
                ? signature : null;

        private static Profile For(string id) =>
            id != null && Profiles.TryGetValue(id, out var profile) ? profile : Fallback;
    }
}
